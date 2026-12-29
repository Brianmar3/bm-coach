import { canAttendGroupClasses } from "@/lib/student-service";
import { databaseDateKey, dateKeyToDatabase, isDateKey } from "@/lib/payment-dates";
import { ensureClassOccurrences, occurrenceClassName, occurrenceHasEnded, occurrenceHasStarted, occurrenceStatusLabel } from "@/lib/class-occurrences";
import { effectiveOccurrenceId, effectiveSessionForStudentsOnDate } from "@/lib/effective-class-session";
import { prisma } from "@/lib/prisma";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function studentName(data: unknown) {
  const value = data && typeof data === "object" ? data as Record<string, unknown> : {};
  return [value.firstName, value.lastName].filter((part): part is string => typeof part === "string" && Boolean(part.trim())).join(" ") || "Cliente";
}

export async function GET(request: Request) {
  try {
    const { workspaceId } = await requireTrainerWorkspace();
    await ensureClassOccurrences(35, workspaceId);
    const url = new URL(request.url);
    const date = url.searchParams.get("date");
    const where = { workspaceId, suppressedBySchedule: false, ...(date && isDateKey(date) ? { date: dateKeyToDatabase(date) } : {}) };
    const occurrences = await prisma.classOccurrence.findMany({
      where,
      include: {
        responses: { include: { student: { select: { id: true, data: true, serviceType: true, primaryScheduleId: true } } } },
        schedule: { include: { assignments: { where: { active: true }, include: { student: { select: { id: true, data: true, serviceType: true, primaryScheduleId: true } } } } } },
        strengthBlock: { include: { exercises: { orderBy: { order: "asc" } } } },
        workoutLogs: { select: { id: true, studentId: true, status: true } },
      },
      orderBy: [{ date: "asc" }, { startTime: "asc" }],
      take: date ? 50 : 250,
    });
    const suspensions = await prisma.classDaySuspension.findMany({
      where: { workspaceId, date: { in: occurrences.map((item) => item.date) } },
      select: { date: true },
    });
    const suspendedDates = new Set(suspensions.map((item) => databaseDateKey(item.date)));
    const effectiveSessions = effectiveSessionForStudentsOnDate(occurrences.map((occurrence) => ({
      id: occurrence.id,
      scheduleId: occurrence.scheduleId,
      date: databaseDateKey(occurrence.date),
      startTime: occurrence.startTime,
      assignments: occurrence.schedule?.assignments.map((assignment) => ({ studentId: assignment.studentId, primaryScheduleId: assignment.student.primaryScheduleId })) ?? [],
      responses: occurrence.responses,
    })));
    return Response.json(occurrences.map((occurrence) => {
      const occurrenceDate = databaseDateKey(occurrence.date);
      const daySuspended = suspendedDates.has(occurrenceDate);
      const effectiveResponses = occurrence.responses.filter((item) => canAttendGroupClasses(item.student.serviceType, item.student.data as { status?: string; lifecycleStatus?: string }) && effectiveOccurrenceId(effectiveSessions, item.studentId, occurrenceDate) === occurrence.id);
      const responses = new Map(effectiveResponses.map((item) => [item.studentId, item]));
      const assigned = occurrence.schedule?.assignments
        .filter((item) => canAttendGroupClasses(item.student.serviceType, item.student.data as { status?: string; lifecycleStatus?: string }) && effectiveOccurrenceId(effectiveSessions, item.studentId, occurrenceDate) === occurrence.id)
        .map((item) => item.student) ?? [];
      const allStudents = new Map(assigned.map((student) => [student.id, student]));
      effectiveResponses.forEach((item) => allStudents.set(item.student.id, item.student));
      const students = [...allStudents.values()].map((student) => {
        const attendance = responses.get(student.id);
        return { id: student.id, name: studentName(student.data), response: attendance?.response ?? null, actualAttendance: attendance?.actualAttendance ?? "UNKNOWN" };
      });
      const started = occurrenceHasStarted(occurrence.date, occurrence.startTime);
      const ended = occurrenceHasEnded(occurrence.date, occurrence.endTime);
      return {
        id: occurrence.id,
        scheduleId: occurrence.scheduleId,
        date: databaseDateKey(occurrence.date),
        startTime: occurrence.startTime,
        endTime: occurrence.endTime,
        name: occurrenceClassName(occurrence),
        category: occurrenceClassName(occurrence),
        status: daySuspended ? "CANCELLED" : occurrence.status,
        statusLabel: daySuspended ? "Clases suspendidas" : occurrenceStatusLabel(occurrence.status, started, ended),
        capacity: occurrence.capacityOverride,
        confirmedCount: effectiveResponses.filter((item) => item.response === "GOING").length,
        response: null,
        canRespond: false,
        strengthAvailable: occurrence.strengthEnabled || started,
        strengthEnabled: occurrence.strengthEnabled,
        internalNotes: occurrence.internalNotes,
        strengthBlock: occurrence.strengthBlock,
        workoutLog: null,
        students,
        noResponse: students.filter((student) => student.response === null),
        workoutLogCount: occurrence.workoutLogs.length,
      };
    }));
  } catch (error) {
    console.error("No se pudieron consultar las ocurrencias de clases", error);
    return Response.json({ error: "No se pudieron cargar las clases concretas." }, { status: 500 });
  }
}
