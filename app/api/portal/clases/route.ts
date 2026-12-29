import { Prisma } from "@prisma/client";
import { offlineScope } from "@/lib/offline-training-types";
import { after } from "next/server";
import { argentinaClock, ensureClassOccurrences, occurrenceClassName, occurrenceHasEnded, occurrenceHasStarted, occurrenceStatusLabel } from "@/lib/class-occurrences";
import { databaseDateKey, dateKeyToDatabase } from "@/lib/payment-dates";
import { getPortalSession, validRequestOrigin } from "@/lib/portal-auth";
import { prisma } from "@/lib/prisma";
import { weeklyScheduleLabel } from "@/lib/student-enrollment";
import {
  createAttendanceTrainerNotification,
  dispatchTrainerPush,
} from "@/lib/trainer-notifications";
import type { Student } from "@/types/gestion";
import { canAttendGroupClasses, hasGroupClasses } from "@/lib/student-service";
import { effectiveOccurrenceId, effectiveSessionForStudentsOnDate } from "@/lib/effective-class-session";
import { classDayIsSuspended, lockClassDay } from "@/lib/class-day-suspensions";
import {
  classIsEligibleForStudent,
  excludeSuspendedClassDays,
  PORTAL_CLASS_SEARCH_DAYS,
  selectActivePortalSchedules,
  selectPortalClassAgenda,
  studentClassAvailability,
} from "@/lib/portal-class-schedule";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

const occurrenceInclude = {
  schedule: { select: { classType: true } },
  responses: { where: { student: { serviceType: { in: ["CLASSES", "MIXED"] }, data: { path: ["status"], equals: "activo" } } }, select: { studentId: true, response: true, actualAttendance: true, respondedAt: true, checkedInAt: true, updatedAt: true, createdAt: true } },
} satisfies Prisma.ClassOccurrenceInclude;

function serializeOccurrence(occurrence: Prisma.ClassOccurrenceGetPayload<{ include: typeof occurrenceInclude }>, studentId: string, effectiveSessions: ReadonlyMap<string, string>) {
  const started = occurrenceHasStarted(occurrence.date, occurrence.startTime);
  const ended = occurrenceHasEnded(occurrence.date, occurrence.endTime);
  const date = databaseDateKey(occurrence.date);
  const ownResponse = occurrence.responses.find((item) => item.studentId === studentId)?.response ?? null;
  const response = ownResponse === "GOING" && effectiveOccurrenceId(effectiveSessions, studentId, date) !== occurrence.id ? null : ownResponse;
  const confirmedCount = occurrence.responses.filter((item) => item.response === "GOING" && effectiveOccurrenceId(effectiveSessions, item.studentId, date) === occurrence.id).length;
  const full = occurrence.capacityOverride !== null && confirmedCount >= occurrence.capacityOverride;
  return {
    id: occurrence.id,
    scheduleId: occurrence.scheduleId,
    date,
    startTime: occurrence.startTime,
    endTime: occurrence.endTime,
    name: occurrenceClassName(occurrence),
    category: occurrenceClassName(occurrence),
    status: occurrence.status,
    statusLabel: full && response !== "GOING" ? "Cupo completo" : occurrenceStatusLabel(occurrence.status, started, ended),
    capacity: occurrence.capacityOverride,
    confirmedCount,
    response: ownResponse,
    canRespond: occurrence.status === "SCHEDULED" && !started && (!full || response === "GOING"),
    strengthAvailable: false,
    strengthBlock: null,
    workoutLog: null,
  };
}

export async function GET() {
  const session = await getPortalSession();
  if (!session) return Response.json({ error: "Sesión vencida." }, { status: 401 });
  if (!hasGroupClasses(session.credential.student.serviceType)) return Response.json({ error: "Las clases grupales no están disponibles para tu servicio." }, { status: 403 });
  if (session.credential.mustChangePassword) return Response.json({ error: "Primero cambiá tu contraseña.", code: "PASSWORD_CHANGE_REQUIRED" }, { status: 403 });
  try {
    const workspaceId = session.credential.student.workspaceId;
    if (!workspaceId) return Response.json({ error: "Workspace pendiente de configurar." }, { status: 403 });
    const headers = new Headers({ "Cache-Control": "private, no-store" });
    if (session.credential.student.serviceType === "CLASSES") {
      headers.set("X-BM-Offline-Scope", offlineScope(session.studentId, workspaceId, session.id));
    }
    const student = session.credential.student.data as unknown as Student;
    const assignments = await prisma.weeklyClassAssignment.findMany({
      where: { studentId: session.studentId, schedule: { workspaceId } },
      include: { schedule: true },
    });
    const schedules = selectActivePortalSchedules(assignments);
    const scheduleLabels = schedules.map((item) => `${weeklyScheduleLabel(item.schedule)} · Vigente`);
    const availability = studentClassAvailability(student.status, student.lifecycleStatus);
    if (!availability.eligible) {
      const agenda = selectPortalClassAgenda([], student.studentType);
      return Response.json({
        availability,
        scheduleLabels,
        flexibleSchedule: student.flexibleSchedule ?? "",
        occurrences: [],
        focus: { ...agenda.focus, subtitle: availability.message ?? agenda.focus.subtitle },
        upcoming: agenda.upcoming,
        summary: agenda.summary,
      }, { headers });
    }
    const range = await ensureClassOccurrences(PORTAL_CLASS_SEARCH_DAYS, workspaceId);
    const suspensions = await prisma.classDaySuspension.findMany({ where: { workspaceId, date: { gte: dateKeyToDatabase(range.from), lte: dateKeyToDatabase(range.to) } }, select: { date: true } });
    const suspendedDates = new Set(suspensions.map((item) => databaseDateKey(item.date)));
    const occurrences = await prisma.classOccurrence.findMany({
      where: {
        workspaceId,
        date: { gte: dateKeyToDatabase(range.from), lte: dateKeyToDatabase(range.to) },
        schedule: { active: true, archivedAt: null },
      },
      include: occurrenceInclude,
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
    });
    const availableOccurrences = excludeSuspendedClassDays(occurrences, suspendedDates);
    const effectiveSessions = effectiveSessionForStudentsOnDate(availableOccurrences.map((occurrence) => ({
      id: occurrence.id,
      scheduleId: occurrence.scheduleId,
      date: databaseDateKey(occurrence.date),
      startTime: occurrence.startTime,
      responses: occurrence.responses,
    })));
    const agenda = selectPortalClassAgenda(availableOccurrences.map((occurrence) => serializeOccurrence(occurrence, session.studentId, effectiveSessions)), student.studentType);
    return Response.json({
      availability,
      scheduleLabels,
      flexibleSchedule: student.flexibleSchedule ?? "",
      occurrences: agenda.occurrences,
      focus: agenda.focus,
      upcoming: agenda.upcoming,
      summary: agenda.summary,
    }, { headers });
  } catch (error) {
    console.error("No se pudieron cargar las clases del portal", error);
    return Response.json({ error: "No se pudieron cargar las clases y horarios." }, { status: 500 });
  }
}

export async function POST(request: Request) {
  if (!validRequestOrigin(request)) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  const session = await getPortalSession();
  if (!session) return Response.json({ error: "Sesión vencida." }, { status: 401 });
  if (!hasGroupClasses(session.credential.student.serviceType)) return Response.json({ error: "Las clases grupales no están disponibles para tu servicio." }, { status: 403 });
  const student = session.credential.student.data as unknown as Student;
  if (!studentClassAvailability(student.status, student.lifecycleStatus).eligible) return Response.json({ error: "Tu cuenta no tiene clases activas." }, { status: 403 });
  try {
    const workspaceId = session.credential.student.workspaceId;
    if (!workspaceId) return Response.json({ error: "Workspace pendiente de configurar." }, { status: 403 });
    const input = await request.json() as { occurrenceId?: unknown; response?: unknown };
    if (typeof input.occurrenceId !== "string" || !["GOING", "NOT_GOING"].includes(String(input.response))) {
      return Response.json({ error: "La clase o la respuesta no son válidas." }, { status: 400 });
    }
    const occurrenceId = input.occurrenceId;
    const requestedResponse = input.response === "GOING" ? "GOING" : "NOT_GOING";
    const result = await prisma.$transaction(async (transaction) => {
      const target = await transaction.classOccurrence.findUnique({ where: { id: occurrenceId, workspaceId }, select: { date: true } });
      if (!target) throw new Error("NOT_FOUND");
      const freshStudent = await transaction.studentRecord.findUnique({ where: { id: session.studentId, workspaceId }, select: { serviceType: true, data: true } });
      if (!freshStudent || !canAttendGroupClasses(freshStudent.serviceType, freshStudent.data as unknown as Partial<Student>)) throw new Error("SERVICE_UNAVAILABLE");
      const targetDate = databaseDateKey(target.date);
      await lockClassDay(transaction, workspaceId, targetDate);
      if (await classDayIsSuspended(transaction, workspaceId, targetDate)) throw new Error("SUSPENDED");
      const occurrence = await transaction.classOccurrence.findUnique({
        where: { id: occurrenceId, workspaceId },
        include: {
          schedule: {
            select: {
              classType: true,
              active: true,
              archivedAt: true,
            },
          },
          responses: { where: { studentId: session.studentId } },
        },
      });
      if (!occurrence) throw new Error("NOT_FOUND");
      if (!occurrence.schedule?.active || occurrence.schedule.archivedAt || !classIsEligibleForStudent(occurrence.schedule.classType, student.studentType)) throw new Error("NOT_FOUND");
      if (occurrence.status !== "SCHEDULED" || occurrenceHasStarted(occurrence.date, occurrence.startTime)) throw new Error("CLOSED");
      const dateOccurrences = await transaction.classOccurrence.findMany({
        where: { workspaceId, date: occurrence.date, suppressedBySchedule: false },
        select: {
          id: true,
          scheduleId: true,
          date: true,
          startTime: true,
          responses: { where: { student: { serviceType: { in: ["CLASSES", "MIXED"] }, data: { path: ["status"], equals: "activo" } } }, select: { studentId: true, response: true, actualAttendance: true, respondedAt: true, checkedInAt: true, updatedAt: true, createdAt: true } },
        },
      });
      const occurrenceDate = databaseDateKey(occurrence.date);
      const effectiveSessions = effectiveSessionForStudentsOnDate(dateOccurrences.map((item) => ({ ...item, date: occurrenceDate })));
      const effectiveOccurrence = effectiveOccurrenceId(effectiveSessions, session.studentId, occurrenceDate);
      const previousResponse = occurrence.responses[0]?.response ?? null;
      const alreadyGoing = effectiveOccurrence === occurrence.id && previousResponse === "GOING";
      const effectiveConfirmedCount = dateOccurrences
        .find((item) => item.id === occurrence.id)?.responses
        .filter((item) => item.response === "GOING" && effectiveOccurrenceId(effectiveSessions, item.studentId, occurrenceDate) === occurrence.id).length ?? 0;
      if (requestedResponse === "GOING" && !alreadyGoing && occurrence.capacityOverride !== null && effectiveConfirmedCount >= occurrence.capacityOverride) throw new Error("FULL");
      const otherGoingOccurrenceIds = dateOccurrences
        .filter((item) => item.id !== occurrence.id && item.responses.some((response) => response.studentId === session.studentId && response.response === "GOING"))
        .map((item) => item.id);
      const shouldClearOtherGoing = requestedResponse === "GOING" || requestedResponse === "NOT_GOING" && alreadyGoing;
      const responseChanged = requestedResponse === "GOING" ? !alreadyGoing : previousResponse !== requestedResponse;
      if (!responseChanged && (!shouldClearOtherGoing || otherGoingOccurrenceIds.length === 0)) {
        return { occurrence, changed: false, responseUpdatedAt: null };
      }
      if (shouldClearOtherGoing && otherGoingOccurrenceIds.length > 0) {
        await transaction.classOccurrenceAttendance.updateMany({
          where: { occurrenceId: { in: otherGoingOccurrenceIds }, studentId: session.studentId, response: "GOING" },
          data: { response: null },
        });
      }
      const savedResponse = await transaction.classOccurrenceAttendance.upsert({
        where: { occurrenceId_studentId: { occurrenceId: occurrence.id, studentId: session.studentId } },
        create: { occurrenceId: occurrence.id, studentId: session.studentId, response: requestedResponse, respondedAt: new Date() },
        update: { response: requestedResponse, respondedAt: new Date() },
      });
      return { occurrence, changed: responseChanged, responseUpdatedAt: savedResponse.updatedAt };
    }, { isolationLevel: "Serializable" });
    const occurrence = result.occurrence;
    const className = occurrenceClassName(occurrence);
    if (result.changed && result.responseUpdatedAt) {
      const notificationInput = {
        eventKey: `class-response:${occurrence.id}:${session.studentId}:${requestedResponse}:${result.responseUpdatedAt.toISOString()}`,
        studentId: session.studentId,
        studentName: `${student.firstName} ${student.lastName}`.trim(),
        occurrenceId: occurrence.id,
        scheduleId: occurrence.scheduleId,
        className,
        classDateKey: databaseDateKey(occurrence.date),
        startTime: occurrence.startTime,
        response: requestedResponse,
      } as const;
      const queuedNotification =
        await createAttendanceTrainerNotification(notificationInput, workspaceId);
      if (queuedNotification) {
        after(async () => {
          await dispatchTrainerPush(
            queuedNotification.notification.id,
            queuedNotification.payload,
            workspaceId,
          );
        });
      }
    }
    const day = new Date(`${databaseDateKey(occurrence.date)}T12:00:00Z`).toLocaleDateString("es-AR", { weekday: "long", timeZone: "UTC" });
    return Response.json({
      message: requestedResponse === "GOING"
        ? `Asistencia confirmada para ${className} · ${day} ${occurrence.startTime}`
        : "Tu asistencia fue cancelada.",
      savedAt: argentinaClock(),
    });
  } catch (error) {
    const message = error instanceof Error ? error.message : "";
    if (message === "SERVICE_UNAVAILABLE") return Response.json({ error: "Tu servicio no permite confirmar clases grupales." }, { status: 403 });
    if (message === "NOT_FOUND") return Response.json({ error: "La clase ya no existe." }, { status: 404 });
    if (message === "CLOSED") return Response.json({ error: "La respuesta ya no puede modificarse porque la clase comenzó o finalizó." }, { status: 409 });
    if (message === "SUSPENDED") return Response.json({ error: "Las clases de este día están suspendidas." }, { status: 409 });
    if (message === "FULL") return Response.json({ error: "La clase ya alcanzó el cupo disponible." }, { status: 409 });
    console.error("No se pudo guardar la confirmación de clase", error);
    return Response.json({ error: "No se pudo guardar tu respuesta." }, { status: 500 });
  }
}
