import { weeklyCompliance } from "./weekly-compliance.ts";
import { weekRange } from "./weekly-attendance.ts";

export type AbsenceFact = {
  key: string; date: string; status: string; held: boolean; assigned: boolean;
};
export type AbsenceWeek = {
  start: string; today: string; expected: number; mode: "FIXED" | "FLEXIBLE";
  eligible: boolean; exception: string | null; facts: AbsenceFact[];
};
export type AutomaticAbsence = { key: string; date: string | null };
export type AbsenceEvaluation = {
  weekStart: string; weekEnd: string; expected: number; present: number;
  mode: "FIXED" | "FLEXIBLE"; absences: AutomaticAbsence[]; reason: string | null;
};

/** No guessed dates, confirmed bookings, negative points, or writes to actual attendance. */
export function evaluateAutomaticAbsence(input: AbsenceWeek, dismissed: string[] = []): AbsenceEvaluation {
  const week = weekRange(input.start);
  if (!week || week.start !== input.start) throw new Error("INVALID_WEEK");
  const facts = [...new Map(input.facts.filter(fact => fact.date >= week.start && fact.date < week.endExclusive)
    .map(fact => [fact.key, fact])).values()];
  // The contractual frequency counts days, including when two sources describe the same manual state.
  const priority: Record<string, number> = { PRESENT: 3, JUSTIFIED: 2, ABSENT: 1 };
  const daily = new Map<string, AbsenceFact>();
  for (const fact of facts) if ((priority[fact.status] ?? 0) > (priority[daily.get(fact.date)?.status ?? ""] ?? 0)) daily.set(fact.date, fact);
  const resolvedDays = [...daily.values()];
  const compliance = weeklyCompliance(input.expected, resolvedDays, week.endExclusive <= input.today);
  const result: AbsenceEvaluation = { weekStart: week.start, weekEnd: week.end, expected: compliance.expected,
    present: compliance.presentDays, mode: input.mode, absences: [], reason: null };
  if (!compliance.closed) return { ...result, reason: "Semana en curso" };
  if (!input.eligible || input.exception || !Number.isSafeInteger(input.expected) || input.expected < 1) {
    return { ...result, reason: input.exception || "Sin plan histórico estable para una semana completa" };
  }
  // A cancellation removes an opportunity; it never becomes an absence.
  const cancellations = new Set(facts.filter(fact => fact.assigned && fact.status === "CANCELLED" &&
    !facts.some(other => other.date === fact.date && other.held && other.status !== "CANCELLED")).map(fact => fact.date)).size;
  const target = Math.max(0, input.expected - cancellations);
  const remaining = weeklyCompliance(target, resolvedDays, true).automaticAbsent;
  const presentDates = new Set(facts.filter(fact => ["PRESENT", "JUSTIFIED", "ABSENT"].includes(fact.status)).map(fact => fact.date));
  const candidates = input.mode === "FLEXIBLE"
    ? Array.from({ length: remaining }, (_, index) => ({ key: `weekly:${index + 1}`, date: null }))
    : [...new Map(facts.filter(fact => fact.held && fact.assigned && fact.status === "NO_RECORD" && !presentDates.has(fact.date))
      .sort((a, b) => a.date.localeCompare(b.date) || a.key.localeCompare(b.key))
      .map(fact => [fact.date, { key: fact.key, date: fact.date }])).values()].slice(0, remaining);
  return { ...result, absences: candidates.filter(item => !dismissed.includes(item.key)),
    reason: input.mode === "FIXED" && candidates.length < remaining ? "Clases realizadas o asignaciones insuficientes para cerrar la semana" : null };
}

export function automaticAbsenceEnabled(workspaceId: string, env = process.env) {
  return env.AUTOMATIC_ABSENCES_ENABLED === "true" &&
    (env.AUTOMATIC_ABSENCES_WORKSPACE_IDS ?? "").split(",").map(id => id.trim()).filter(Boolean).includes(workspaceId);
}

export function automaticAbsenceStart(env = process.env) {
  const start = env.AUTOMATIC_ABSENCES_START_WEEK ?? "";
  return weekRange(start)?.start === start ? start : null;
}
