import { addDateDays, type WeeklyAttendanceStudent } from "./weekly-attendance.ts";
export type ConstancyState = "CONSTANT" | "FOLLOW_UP" | "RISK" | "UNASSESSED";
export type ConstancyWeek = { start: string; target: number; present: number; reason: string | null };
export type ConstancyStudent = { id: string; name: string; state: ConstancyState; weeks: ConstancyWeek[]; modality?: "CLASSES" | "PERSONALIZED"; classWeeks?: ConstancyWeek[]; routineWeeks?: ConstancyWeek[] };
export function constancyThreshold(target: number) { return Math.floor(target * .6); }
export function constancyWeek(start: string, student: WeeklyAttendanceStudent | undefined, eligible: boolean): ConstancyWeek {
  const target = student?.expected ?? 0;
  const present = new Set(student?.entries.filter(e => e.status === "PRESENT").map(e => e.date) ?? []).size;
  let reason: string | null = null;
  if (!eligible || !target || !student?.weekClosed) reason = "Sin plan histórico estable para una semana completa";
  else if (student.entries.some(e => ["JUSTIFIED", "CANCELLED"].includes(e.status))) reason = "Semana con excepción registrada";
  else if (student.entries.some(e => e.status === "NO_RECORD") || new Set(student.entries.map(e => e.date)).size < target) reason = "Asistencias u oportunidades incompletas";
  return { start, target, present, reason };
}
export function constancyState(weeks: ConstancyWeek[]): ConstancyState {
  const [latest, previous] = weeks;
  if (!latest || latest.reason) return "UNASSESSED";
  const low = (week: ConstancyWeek) => !week.reason && week.present <= constancyThreshold(week.target);
  if (latest.present === 0 || (low(latest) && previous && addDateDays(previous.start, 7) === latest.start && previous.target === latest.target && low(previous))) return "RISK";
  return low(latest) ? "FOLLOW_UP" : "CONSTANT";
}
export function constancyMessage(week: ConstancyWeek) {
  return `¡Cada paso cuenta! 💪 La semana del ${week.start} completaste ${week.present} de tus ${week.target} entrenamientos. Cuando puedas, retomá tu rutina: estamos para acompañarte.`;
}
export function constancyEventKey(workspaceId: string, recipient: string, deliveryWeek: string) {
  return `consistency:${workspaceId}:${recipient}:${deliveryWeek}`;
}

export function combinedConstancy(classWeeks: ConstancyWeek[], routineWeeks: ConstancyWeek[]) {
  const classes = constancyState(classWeeks), routine = constancyState(routineWeeks);
  const severity = { RISK: 3, FOLLOW_UP: 2, UNASSESSED: 1, CONSTANT: 0 };
  const personal = severity[routine] > severity[classes];
  return { state: personal ? routine : classes, weeks: personal ? routineWeeks : classWeeks,
    modality: personal ? "PERSONALIZED" as const : "CLASSES" as const, classWeeks, routineWeeks };
}
