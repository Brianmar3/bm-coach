import { canAttendGroupClasses } from "@/lib/student-service";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { apiAttendanceStatus, attendanceDate, attendanceStatus, classDayForDate, databaseAttendanceStatus, studentName } from "@/lib/attendance";
import { ensureClassOccurrences } from "@/lib/class-occurrences";
import { classDayIsSuspended, lockClassDay } from "@/lib/class-day-suspensions";
import { databaseDateKey } from "@/lib/payment-dates";
import { weeklyScheduleLabel } from "@/lib/student-enrollment";
import type { AttendanceRoster, AttendanceStatus, Student } from "@/types/gestion";
import { achievementCelebrationPayload, notifyNewAchievements } from "@/lib/push-notifications";
import { reconcileStudentPointsAfterMutation } from "@/lib/student-points";
import { effectiveOccurrenceId, effectiveSessionForStudentsOnDate } from "@/lib/effective-class-session";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

function databaseUnavailable(error: unknown) {
  return error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Prisma.PrismaClientKnownRequestError && ["P1001", "P1002", "P1017"].includes(error.code));
}

function occurrenceAttendanceStatus(value: string) {
  if (value === "PRESENT") return "presente" as const;
  if (value === "ABSENT") return "ausente" as const;
  if (value === "CANCELLED") return "justificado" as const;
  return null;
}

function databaseOccurrenceAttendanceStatus(value: AttendanceStatus) {
  if (value === "presente") return "PRESENT" as const;
  if (value === "ausente") return "ABSENT" as const;
  return "CANCELLED" as const;
}

export async function GET(request: Request) {
  try {
    const { workspaceId } = await requireTrainerWorkspace();
    await ensureClassOccurrences(35, workspaceId);
    const url = new URL(request.url);
    const scheduleId = url.searchParams.get("scheduleId") ?? "";
    const dateValue = url.searchParams.get("date") ?? "";
    const date = attendanceDate(dateValue);
    if (!date) return Response.json({ error: "Seleccioná una fecha válida." }, { status: 400 });
    if (await prisma.classDaySuspension.findUnique({ where: { workspaceId_date: { workspaceId, date } }, select: { date: true } })) {
      return Response.json({ error: "Las clases de este día están suspendidas. El historial se conserva." }, { status: 409 });
    }

    if (!scheduleId) {
      const students = await prisma.studentRecord.findMany({ where: { workspaceId, AND: [coachedStudentsWhere] }, include: { primarySchedule: true }, orderBy: { updatedAt: "desc" } });
      const activeStudents = students.filter((student) =>
        canAttendGroupClasses(student.serviceType, student.data as unknown as Partial<Student>)
      );
      const attendanceRecords = await prisma.classAttendance.findMany({ where: { student: { workspaceId }, date, scheduleId: null }, include: { student: true }, orderBy: { updatedAt: "desc" } });
      const attendanceByStudent = new Map(attendanceRecords.map((attendance) => [attendance.studentId, attendance]));
      const rosterStudents = activeStudents.map((student) => {
        const data = student.data as unknown as Partial<Student>;
        const attendance = attendanceByStudent.get(student.id);
        return { id: student.id, name: studentName(student.data), phone: data.phone ?? "", assigned: false, confirmation: null, status: attendance ? apiAttendanceStatus(attendance.status) : null, attendanceId: attendance?.id ?? null };
      }).sort((left, right) => left.name.localeCompare(right.name, "es"));
      const roster: AttendanceRoster = {
        date: dateValue,
        schedule: { id: "", label: "Sin horario", startTime: "", endTime: "" },
        students: rosterStudents,
      };
      return Response.json(roster);
    }

    const schedule = await prisma.weeklyClassSchedule.findUnique({
      where: { id: scheduleId, workspaceId },
      include: {
        assignments: { where: { active: true }, include: { student: true } },
        attendances: { where: { date }, include: { student: true } },
      },
    });
    if (!schedule) return Response.json({ error: "Horario no encontrado." }, { status: 404 });
    if (classDayForDate(date) !== schedule.dayOfWeek) return Response.json({ error: "La fecha elegida no corresponde al día semanal de este horario." }, { status: 400 });

    const attendanceByStudent = new Map(schedule.attendances.map((attendance) => [attendance.studentId, attendance]));
    const dateOccurrences = await prisma.classOccurrence.findMany({
      where: { workspaceId, date, suppressedBySchedule: false },
      include: {
        responses: { include: { student: true } },
        schedule: { include: { assignments: { where: { active: true }, include: { student: true } } } },
      },
      orderBy: { startTime: "asc" },
    });
    const occurrence = dateOccurrences.find((item) => item.scheduleId === schedule.id) ?? null;
    const dateKey = dateValue;
    const effectiveSessions = effectiveSessionForStudentsOnDate(dateOccurrences.map((item) => ({
      id: item.id,
      scheduleId: item.scheduleId,
      date: dateKey,
      startTime: item.startTime,
      assignments: item.schedule?.assignments.map((assignment) => ({ studentId: assignment.studentId, primaryScheduleId: assignment.student.primaryScheduleId })) ?? [],
      responses: item.responses,
    })));
    const occurrenceByStudent = new Map(
      (occurrence?.responses ?? [])
        .filter((response) => effectiveOccurrenceId(effectiveSessions, response.studentId, dateKey) === occurrence?.id)
        .map((response) => [response.studentId, response]),
    );
    const assignedIds = new Set(schedule.assignments.map((assignment) => assignment.studentId));
    const assigned = schedule.assignments
      .filter((assignment) => (!occurrence || effectiveOccurrenceId(effectiveSessions, assignment.studentId, dateKey) === occurrence.id)
        && (canAttendGroupClasses(assignment.student.serviceType, assignment.student.data as unknown as Partial<Student>) || attendanceByStudent.has(assignment.studentId)))
      .map((assignment) => {
        const attendance = attendanceByStudent.get(assignment.studentId);
        const occurrenceAttendance = occurrenceByStudent.get(assignment.studentId);
        const data = assignment.student.data as unknown as Partial<Student>;
        return {
          id: assignment.studentId,
          name: studentName(assignment.student.data),
          phone: data.phone ?? "",
          assigned: true,
          confirmation: occurrenceAttendance?.response ?? null,
          status: attendance
            ? apiAttendanceStatus(attendance.status)
            : occurrenceAttendanceStatus(occurrenceAttendance?.actualAttendance ?? "UNKNOWN"),
          attendanceId: attendance?.id ?? null,
        };
      });
    const exceptionalStudents = new Map<string, typeof schedule.assignments[number]["student"]>();
    schedule.attendances
      .filter((attendance) => !assignedIds.has(attendance.studentId))
      .forEach((attendance) =>
        exceptionalStudents.set(attendance.studentId, attendance.student),
      );
    (occurrence?.responses ?? [])
      .filter((response) => !assignedIds.has(response.studentId) && effectiveOccurrenceId(effectiveSessions, response.studentId, dateKey) === occurrence?.id)
      .forEach((response) =>
        exceptionalStudents.set(response.studentId, response.student),
      );
    const exceptional = [...exceptionalStudents].filter(([id, student]) => canAttendGroupClasses(student.serviceType, student.data as unknown as Partial<Student>) || attendanceByStudent.has(id) || occurrenceByStudent.get(id)?.actualAttendance !== "UNKNOWN" && Boolean(occurrenceByStudent.get(id))).map(([studentId, student]) => {
      const attendance = attendanceByStudent.get(studentId);
      const occurrenceAttendance = occurrenceByStudent.get(studentId);
      const data = student.data as unknown as Partial<Student>;
      return {
        id: studentId,
        name: studentName(student.data),
        phone: data.phone ?? "",
        assigned: false,
        confirmation: occurrenceAttendance?.response ?? null,
        status: attendance
          ? apiAttendanceStatus(attendance.status)
          : occurrenceAttendanceStatus(occurrenceAttendance?.actualAttendance ?? "UNKNOWN"),
        attendanceId: attendance?.id ?? null,
      };
    });
    const roster: AttendanceRoster = {
      date: dateValue,
      schedule: { id: schedule.id, label: weeklyScheduleLabel(schedule), startTime: schedule.startTime, endTime: schedule.endTime },
      students: [...assigned, ...exceptional].sort((left, right) => left.name.localeCompare(right.name, "es")),
    };
    return Response.json(roster);
  } catch (error) {
    console.error("Error al cargar asistencia", error);
    return Response.json({ error: databaseUnavailable(error) ? "Neon no está disponible temporalmente." : "No se pudo cargar la asistencia." }, { status: databaseUnavailable(error) ? 503 : 500 });
  }
}

export async function PUT(request: Request) {
  try {
    const { workspaceId } = await requireTrainerWorkspace();
    const body = await request.json() as { date?: string; scheduleId?: string | null; records?: Array<{ studentId?: string; status?: unknown }> };
    const date = attendanceDate(body.date ?? "");
    if (!date || !Array.isArray(body.records) || body.records.length === 0) return Response.json({ error: "Seleccioná fecha y al menos una asistencia." }, { status: 400 });
    const parsedRecords = body.records.map((record) => ({ studentId: record.studentId?.trim() ?? "", status: record.status === null ? null : attendanceStatus(record.status), clear: record.status === null }));
    if (parsedRecords.some((record) => !record.studentId || (!record.clear && !record.status))) return Response.json({ error: "Todos los registros deben tener cliente y estado válido." }, { status: 400 });
    if (new Set(parsedRecords.map((record) => record.studentId)).size !== parsedRecords.length) return Response.json({ error: "Un cliente no puede repetirse en la misma clase y fecha." }, { status: 400 });

    const result = await prisma.$transaction(async (transaction) => {
      if (parsedRecords.some((record) => record.status !== null)) {
        const dateKey = databaseDateKey(date);
        await lockClassDay(transaction, workspaceId, dateKey);
        if (await classDayIsSuspended(transaction, workspaceId, dateKey)) throw new Error("DAY_SUSPENDED");
      }
      const schedule = body.scheduleId
        ? await transaction.weeklyClassSchedule.findUnique({ where: { id: body.scheduleId, workspaceId }, select: { id: true, dayOfWeek: true, startTime: true, endTime: true, classType: true } })
        : null;
      if (body.scheduleId && !schedule) throw new Error("SCHEDULE_NOT_FOUND");
      if (body.scheduleId && schedule && classDayForDate(date) !== schedule.dayOfWeek) throw new Error("DAY_MISMATCH");
      const students = await transaction.studentRecord.findMany({ where: { workspaceId, AND: [coachedStudentsWhere], id: { in: parsedRecords.map((record) => record.studentId) } }, select: { id: true, serviceType: true, data: true } });
      if (students.length !== parsedRecords.length) throw new Error("STUDENT_NOT_FOUND");
      const label = schedule ? weeklyScheduleLabel(schedule) : "Sin horario";
      const startTime = schedule?.startTime ?? "";
      const occurrence = schedule
        ? await transaction.classOccurrence.findFirst({
            where: { workspaceId, scheduleId: schedule.id, date },
            select: { id: true },
          })
        : null;
      for (const record of parsedRecords) {
        const student = students.find(item => item.id === record.studentId)!;
        if (record.status !== null && !canAttendGroupClasses(student.serviceType, student.data as unknown as Partial<Student>)) {
          const historical = await transaction.classAttendance.findFirst({ where: { studentId: record.studentId, date, scheduleId: body.scheduleId || null }, select: { id: true } });
          if (!historical) throw new Error("STUDENT_SERVICE");
        }
        if (body.scheduleId) {
          if (record.status === null) {
            await transaction.classAttendance.deleteMany({ where: { scheduleId: body.scheduleId, studentId: record.studentId, date } });
            if (occurrence) {
              await transaction.classOccurrenceAttendance.updateMany({
                where: { occurrenceId: occurrence.id, studentId: record.studentId },
                data: { actualAttendance: "UNKNOWN", checkedInAt: null },
              });
            }
            continue;
          }
          await transaction.classAttendance.upsert({
            where: { scheduleId_studentId_date: { scheduleId: body.scheduleId, studentId: record.studentId, date } },
            create: { scheduleId: body.scheduleId, studentId: record.studentId, date, status: databaseAttendanceStatus(record.status!), scheduleLabel: label, scheduleStartTime: startTime },
            update: { status: databaseAttendanceStatus(record.status!), scheduleLabel: label, scheduleStartTime: startTime },
          });
          if (occurrence) {
            await transaction.classOccurrenceAttendance.upsert({
              where: {
                occurrenceId_studentId: {
                  occurrenceId: occurrence.id,
                  studentId: record.studentId,
                },
              },
              create: {
                occurrenceId: occurrence.id,
                studentId: record.studentId,
                actualAttendance: databaseOccurrenceAttendanceStatus(record.status!),
                checkedInAt: new Date(),
              },
              update: {
                actualAttendance: databaseOccurrenceAttendanceStatus(record.status!),
                checkedInAt: new Date(),
              },
            });
          }
          continue;
        }
        if (record.status === null) {
          await transaction.classAttendance.deleteMany({ where: { studentId: record.studentId, date, scheduleId: null } });
          continue;
        }
        const existingAttendance = await transaction.classAttendance.findFirst({
          where: {
            studentId: record.studentId,
            date,
            ...(body.scheduleId ? { scheduleId: body.scheduleId } : { scheduleId: null }),
          },
        });
        if (existingAttendance) {
          await transaction.classAttendance.update({
            where: { id: existingAttendance.id },
            data: { status: databaseAttendanceStatus(record.status!), scheduleLabel: label, scheduleStartTime: startTime },
          });
        } else {
          await transaction.classAttendance.create({
            data: { scheduleId: body.scheduleId ?? null, studentId: record.studentId, date, status: databaseAttendanceStatus(record.status!), scheduleLabel: label, scheduleStartTime: startTime },
          });
        }
      }
      return parsedRecords.length;
    });
    const claimedByStudent = new Map(
      await Promise.all(parsedRecords
        .filter((record) => record.status === "presente")
        .map(async (record) => [record.studentId, await notifyNewAchievements(record.studentId)] as const)),
    );
    const pointResults = new Map(
      await Promise.all(parsedRecords.map(async (record) => [
        record.studentId,
        await reconcileStudentPointsAfterMutation(record.studentId, date.toISOString().slice(0, 10)),
      ] as const)),
    );
    const achievementResults = await Promise.all([...claimedByStudent].map(async ([studentId, claimed]) => {
      const newAchievements = await achievementCelebrationPayload(studentId, claimed);
      return {
        studentId,
        newAchievements,
        pointsAwarded: pointResults.get(studentId)?.gained.reduce((sum, item) => sum + item.points, 0) ?? 0,
      };
    }));
    return Response.json({ ok: true, saved: result, achievementResults });
  } catch (error) {
    console.error("Error al guardar asistencia", error);
    if (error instanceof Error && error.message === "STUDENT_SERVICE") return Response.json({ error: "El cliente no está habilitado para nuevas asistencias de clases grupales." }, { status: 403 });
    if (error instanceof SyntaxError) return Response.json({ error: "Los datos enviados no son válidos." }, { status: 400 });
    if (error instanceof Error && error.message === "SCHEDULE_NOT_FOUND") return Response.json({ error: "El horario seleccionado ya no existe." }, { status: 404 });
    if (error instanceof Error && error.message === "DAY_MISMATCH") return Response.json({ error: "La fecha no corresponde al día semanal del horario." }, { status: 400 });
    if (error instanceof Error && error.message === "DAY_SUSPENDED") return Response.json({ error: "Las clases de este día están suspendidas." }, { status: 409 });
    if (error instanceof Error && error.message === "STUDENT_NOT_FOUND") return Response.json({ error: "Uno o más clientes ya no existen." }, { status: 400 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2002") return Response.json({ error: "Ya existe una asistencia para ese cliente, horario y fecha." }, { status: 409 });
    return Response.json({ error: databaseUnavailable(error) ? "Neon no está disponible temporalmente." : "No se pudieron guardar las asistencias." }, { status: databaseUnavailable(error) ? 503 : 500 });
  }
}

export async function POST(request: Request) {
  return PUT(request);
}
