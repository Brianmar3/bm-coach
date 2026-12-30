import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { argentinaDateKey, databaseDateKey, dateKeyToDatabase } from "@/lib/payment-dates";
import { addDateDays, assignmentCoversDateKeys, studentIsActiveOnDate, weekDays, weekRange } from "@/lib/weekly-attendance";
import { loadWeeklyAttendance } from "@/lib/weekly-attendance-data";
import { automaticAbsenceEnabled, automaticAbsenceStart, evaluateAutomaticAbsence } from "@/lib/automatic-absence";
import type { AbsenceEvaluation } from "@/lib/automatic-absence";
import type { Student } from "@/types/gestion";
import type { WeeklyAttendanceResponse } from "@/lib/weekly-attendance";
import { attendancePercentage } from "@/lib/monthly-calculations";

export type AutomaticAbsenceView = AbsenceEvaluation & {
  id: string; studentId: string; dismissed: string[]; correctionReason: string | null; updatedAt: string;
};

/** Same actual attendance read model as the trainer's weekly report; never uses bookings as presence. */
export async function evaluateAbsenceWeek(workspaceId: string, start: string, today = argentinaDateKey(), db: Prisma.TransactionClient = prisma) {
  const week = weekRange(start);
  if (!week || week.start !== start) throw new Error("INVALID_WEEK");
  const dates = { gte: dateKeyToDatabase(start), lt: dateKeyToDatabase(week.endExclusive) };
  const [report, students, occurrences, suspensions] = await Promise.all([
    loadWeeklyAttendance(start, workspaceId, db),
    db.studentRecord.findMany({ where: { workspaceId, AND: [coachedStudentsWhere] }, select: {
      id: true, data: true, createdAt: true,
      membershipHistory: { where: { startDate: { lt: dates.lt }, OR: [{ endDate: null }, { endDate: { gte: dates.gte } }] },
        select: { startDate: true, endDate: true, status: true, frequencyDays: true, serviceType: true } },
      statusEvents: { where: { eventDate: { lt: dates.lt } }, select: { type: true, eventDate: true }, orderBy: { eventDate: "asc" } },
      weeklyClasses: { where: { assignedAt: { lt: dates.lt }, OR: [{ endedAt: null }, { endedAt: { gte: dates.gte } }] },
        select: { scheduleId: true, assignedAt: true, endedAt: true } },
    } }),
    db.classOccurrence.findMany({ where: { workspaceId, date: dates }, select: { id: true, status: true, taughtAt: true,
      responses: { where: { actualAttendance: { in: ["PRESENT", "ABSENT"] } }, select: { id: true } } } }),
    db.classDaySuspension.count({ where: { workspaceId, date: dates } }),
  ]);
  const held = new Set(occurrences.filter(item => item.status !== "CANCELLED" &&
    (item.status === "COMPLETED" || item.taughtAt || item.responses.length > 0)).map(item => item.id));
  const cancelled = new Set(occurrences.filter(item => item.status === "CANCELLED").map(item => item.id));
  for (const row of report.students) for (const entry of row.entries) {
    if (entry.occurrenceId && !cancelled.has(entry.occurrenceId) && ["PRESENT", "ABSENT"].includes(entry.status)) held.add(entry.occurrenceId);
  }
  const rows = new Map(report.students.map(row => [row.id, row]));
  return students.map(student => {
    const data = student.data as unknown as Partial<Student>;
    const membership = student.membershipHistory[0];
    const joined = data.joinedAt || argentinaDateKey(student.createdAt);
    const changed = student.statusEvents.some(event => databaseDateKey(event.eventDate) >= start);
    const events = student.statusEvents.map(event => ({ type: event.type, date: databaseDateKey(event.eventDate) }));
    const eligible = data.status === "activo" && !["inactivo", "suspendido"].includes(data.lifecycleStatus ?? "") &&
      joined <= start && !changed && student.membershipHistory.length === 1 && membership?.status === "ACTIVE" &&
      membership.serviceType !== "PERSONALIZED" && databaseDateKey(membership.startDate) <= start &&
      (!membership.endDate || databaseDateKey(membership.endDate) >= week.endExclusive) &&
      weekDays(start).every(day => studentIsActiveOnDate(joined, events, day.date));
    const row = rows.get(student.id);
    // A flexible schedule must be explicitly registered. Missing assignments are not inferred as flexible.
    const mode = data.flexibleSchedule?.trim() ? "FLEXIBLE" as const : "FIXED" as const;
    const facts = (row?.entries ?? []).map(entry => ({ key: entry.occurrenceId ?? entry.id, date: entry.date,
      status: entry.occurrenceId && cancelled.has(entry.occurrenceId) ? "CANCELLED" : entry.status,
      held: Boolean(entry.occurrenceId && held.has(entry.occurrenceId)),
      assigned: student.weeklyClasses.some(assignment => assignment.scheduleId === entry.scheduleId &&
        assignmentCoversDateKeys(argentinaDateKey(assignment.assignedAt), assignment.endedAt ? argentinaDateKey(assignment.endedAt) : null, entry.date)) }));
    return { studentId: student.id, input: { start, today, mode, expected: membership?.frequencyDays ?? 0,
      eligible: Boolean(eligible), exception: suspensions ? "Semana con suspensión o feriado registrado; requiere revisión" : null, facts } };
  });
}

/** Evaluate only the last completed week. Repeated runs do not overwrite manual corrections. */
export async function closeAutomaticAbsenceWeek(workspaceId: string, today = argentinaDateKey(), db: Prisma.TransactionClient = prisma) {
  const enabledFrom = automaticAbsenceStart();
  const start = weekRange(addDateDays(weekRange(today)!.start, -7))!.start;
  if (!automaticAbsenceEnabled(workspaceId) || !enabledFrom || start < enabledFrom) return 0;
  const evaluations = await evaluateAbsenceWeek(workspaceId, start, today, db);
  let evaluated = 0;
  for (const { studentId, input } of evaluations) {
    if (evaluateAutomaticAbsence(input).reason) continue;
    await db.studentAttendanceClosure.upsert({
      where: { workspaceId_studentId_weekStart: { workspaceId, studentId, weekStart: dateKeyToDatabase(start) } },
      create: { workspaceId, studentId, weekStart: dateKeyToDatabase(start), mode: input.mode }, update: {},
    });
    evaluated++;
  }
  return evaluated;
}

export async function loadAutomaticAbsences(workspaceId: string, studentId: string | null, from: string, endExclusive: string, today = argentinaDateKey(), db: Prisma.TransactionClient = prisma): Promise<AutomaticAbsenceView[]> {
  const enabledFrom = automaticAbsenceStart();
  if (!automaticAbsenceEnabled(workspaceId) || !enabledFrom) return [];
  const earliest = weekRange(from)?.start ?? from;
  const closures = await db.studentAttendanceClosure.findMany({ where: {
    workspaceId, ...(studentId ? { studentId } : {}), student: { workspaceId, AND: [coachedStudentsWhere] },
    weekStart: { gte: dateKeyToDatabase(earliest > enabledFrom ? earliest : enabledFrom), lt: dateKeyToDatabase(endExclusive) },
  }, orderBy: [{ weekStart: "asc" }, { studentId: "asc" }] });
  const evaluations = new Map<string, Awaited<ReturnType<typeof evaluateAbsenceWeek>>>();
  const results: AutomaticAbsenceView[] = [];
  for (const closure of closures) {
    const start = databaseDateKey(closure.weekStart);
    if (!evaluations.has(start)) evaluations.set(start, await evaluateAbsenceWeek(workspaceId, start, today, db));
    const current = evaluations.get(start)!.find(item => item.studentId === closure.studentId);
    if (!current) continue;
    // Preserve the original fixed/flexible classification; current preferences cannot rewrite it.
    const mode = closure.mode === "FLEXIBLE" ? "FLEXIBLE" as const : "FIXED" as const;
    const evaluation = evaluateAutomaticAbsence({ ...current.input, mode }, closure.dismissed);
    results.push({ ...evaluation, id: closure.id, studentId: closure.studentId, dismissed: closure.dismissed,
      correctionReason: closure.correctionReason, updatedAt: closure.updatedAt.toISOString() });
  }
  return results;
}

export async function applyAutomaticAbsencesToReport(report: WeeklyAttendanceResponse, workspaceId: string) {
  const start = automaticAbsenceStart();
  if (!automaticAbsenceEnabled(workspaceId) || !start || report.metadata.start < start) return report;
  const closures = await loadAutomaticAbsences(workspaceId, null, report.metadata.start, report.metadata.endExclusive);
  const students = report.students.map(student => {
    const closure = closures.find(item => item.studentId === student.id);
    const automaticAbsent = closure?.absences.length ?? 0;
    const manual = student.entries.filter(entry => entry.status === "ABSENT").length;
    const absent = manual + automaticAbsent;
    const entries = student.entries.map(entry => closure?.absences.some(item => item.key === (entry.occurrenceId ?? entry.id))
      ? { ...entry, status: "ABSENT" as const, method: "AUTOMATIC", observation: "Automático por cierre semanal; corregible desde la ficha del cliente" } : entry);
    return { ...student, entries, absent, automaticAbsent, percentage: attendancePercentage(student.present, absent, student.justified) };
  });
  const absent = students.reduce((total, student) => total + student.absent, 0);
  return { ...report, students, summary: { ...report.summary, absent,
    attendancePercentage: attendancePercentage(report.summary.present, absent, report.summary.justified) },
    warnings: [...report.warnings.filter(message => !message.includes("faltantes se derivan")), "Cierres automáticos identificados por semana; se actualizan al cargar asistencias y no modifican puntos."] };
}
