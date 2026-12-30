
import { argentinaDateKey } from "./payment-dates.ts";
import { effectivePointDate, type ValidPointEvent } from "./point-event-rules.ts";
import { weekRange } from "./weekly-attendance.ts";
import { isPersistentPlanId, normalizePlanName } from "./coach-plans.ts";
import type { StudentServiceType } from "@/types/gestion";

export const SPORTS_WEEKLY_BONUS = 5;

export function pointPolicyStart(value = process.env.BM_POINTS_POLICY_START) {
  if (!value || !/^\d{4}-\d{2}-01$/.test(value)) return "";
  const date = new Date(value + "T12:00:00Z");
  return Number.isFinite(date.getTime()) && date.toISOString().slice(0, 10) === value ? value : "";
}

export function activeSportsPointStart(today = argentinaDateKey()) {
  const start = pointPolicyStart();
  return start && start <= today ? start : "";
}

export function contractualFrequency(value: unknown): 2 | 3 | 4 | 5 | null {
  return value === 2 || value === 3 || value === 4 || value === 5 ? value : null;
}

export function validTrainingWeight(value: unknown) {
  const weight = Number(value);
  return Number.isFinite(weight) && weight > 0;
}

export type SportsContract = {
  start: string;
  end: string | null;
  serviceType: StudentServiceType;
  active: boolean;
  frequencyDays: number | null;
  planName?: string;
  workspaceId?: string;
  /** Populated only after matching the profile's planId against this workspace's configured plans. */
  verifiedPlanId?: string;
};

export type SportsActivity = {
  id: string;
  date: string;
  kind: "class" | "routine";
  hasWeight: boolean;
};

function contractOn(contracts: SportsContract[], day: string) {
  return contracts.find(contract => contract.start <= day && (!contract.end || day < contract.end));
}

export function sportsTrainingDays(
  activities: SportsActivity[],
  contracts: SportsContract[],
  serviceType: StudentServiceType,
) {
  const days = new Map<string, SportsActivity>();
  for (const activity of activities) {
    const contract = contractOn(contracts, activity.date);
    if (contracts.length && !contract?.active) continue;
    const service = contract?.serviceType ?? serviceType;
    if ((service === "CLASSES" && activity.kind !== "class") ||
        (service === "PERSONALIZED" && activity.kind !== "routine")) continue;
    const previous = days.get(activity.date);
    if (!previous || (!previous.hasWeight && activity.hasWeight)) days.set(activity.date, activity);
  }
  return [...days.values()].sort((a, b) => a.date.localeCompare(b.date));
}

function weeklyContract(weekStart: string, contracts: SportsContract[], today: string) {
  const week = weekRange(weekStart);
  if (!week || week.start > today) return null;
  // A midweek plan change does not move the goal. A new enrolment can use its first contract.
  return contractOn(contracts, week.start) ??
    contracts.findLast(item => item.start < week.endExclusive && item.start >= week.start && item.start <= today && item.active &&
      (!item.end || item.start < item.end));
}

export function hasUnconfiguredWeeklyContract(weekStart: string, contracts: SportsContract[], today: string) {
  const contract = weeklyContract(weekStart, contracts, today);
  return Boolean(contract?.active && contract.frequencyDays === null && !contract.planName?.trim());
}

/** Recovery requires the same verifiable plan/tenant and a contract already effective on the reference day. */
export function recoveredWeeklyFrequency(weekStart: string, contracts: SportsContract[], today: string) {
  const contract = weeklyContract(weekStart, contracts, today);
  if (!contract?.active || contract.frequencyDays !== null || contract.serviceType === "PERSONALIZED") return null;
  const current = contractOn(contracts, today);
  if (!current?.active || current.start <= contract.start || current.serviceType !== contract.serviceType ||
      !contract.workspaceId || current.workspaceId !== contract.workspaceId ||
      !current.planName?.trim()) return null;
  const name = normalizePlanName(current.planName);
  const week = weekRange(weekStart)!;
  if (contract.planName?.trim()) {
    if (normalizePlanName(contract.planName) !== name) return null;
  } else {
    if (week.start !== weekRange(today)?.start || !isPersistentPlanId(current.verifiedPlanId)) return null;
    if (contracts.some(item => item.start > contract.start && item.start <= today &&
        (!item.end || (item.start < item.end && item.end > week.start)) && item.planName?.trim() &&
        normalizePlanName(item.planName) !== name)) return null;
  }
  return contractualFrequency(current.frequencyDays);
}

export function sportsWeeklyGoal(weekStart: string, days: SportsActivity[], contracts: SportsContract[], today = argentinaDateKey()) {
  const week = weekRange(weekStart);
  if (!week || week.start > today) return null;
  const contract = weeklyContract(weekStart, contracts, today);
  // Never introduce recovery-based bonuses into closed weeks during reconciliation.
  const target = (contract?.active ? contractualFrequency(contract.frequencyDays) : null) ??
    (week.start === weekRange(today)?.start ? recoveredWeeklyFrequency(weekStart, contracts, today) : null);
  if (!target) return null;
  const eligible = days.filter(day => day.date >= week.start && day.date < week.endExclusive && day.date <= today);
  return { weekStart: week.start, weekEnd: week.end, target, progress: eligible.length, completedAt: eligible[target - 1]?.date ?? null };
}

export function sportsWeeklyBonusKey(weekStart: string) {
  return "sports:weekly:" + weekStart;
}

export function buildSportsPointEvents(input: {
  start: string;
  today: string;
  days: SportsActivity[];
  contracts: SportsContract[];
  achievements: Array<{ id: string; date: string; name: string }>;
}) {
  const { start, today, days, contracts, achievements } = input;
  const valid = (date: string) => /^\d{4}-\d{2}-\d{2}$/.test(date) && date >= start && date <= today;
  const events: ValidPointEvent[] = [];
  const weeks = new Set<string>();
  for (const day of days) {
    if (!valid(day.date)) continue;
    const week = weekRange(day.date);
    if (week) weeks.add(week.start);
    const sourceType = day.kind === "class" ? "CLASS_OCCURRENCE_ATTENDANCE" : "WORKOUT_SESSION";
    const occurredAt = effectivePointDate(day.date);
    events.push({ eventKey: "sports:training:" + day.date, eventType: day.kind === "class" ? "ATTENDANCE" : "RECORD",
      sourceType, sourceId: day.id, occurredAt, points: 2, description: day.kind === "class" ? "Asistencia confirmada" : "Rutina completada" });
    if (day.hasWeight) events.push({ eventKey: "sports:load:" + day.date, eventType: "RECORD",
      sourceType, sourceId: day.id, occurredAt, points: 1, description: "Pesos registrados en el entrenamiento" });
  }
  for (const week of weeks) {
    const goal = sportsWeeklyGoal(week, days, contracts, today);
    if (!goal?.completedAt || !valid(goal.completedAt)) continue;
    events.push({ eventKey: sportsWeeklyBonusKey(week), eventType: "WEEKLY_MISSION", sourceType: "WEEKLY_MISSION",
      sourceId: week, occurredAt: effectivePointDate(goal.completedAt), points: SPORTS_WEEKLY_BONUS, description: "Objetivo semanal completado" });
  }
  const awarded = new Set<string>();
  for (const item of [...achievements].sort((a, b) => a.date.localeCompare(b.date))) {
    if (awarded.has(item.id)) continue;
    awarded.add(item.id);
    if (!valid(item.date)) continue;
    const contract = contractOn(contracts, item.date);
    if (contracts.length && !contract?.active) continue;
    events.push({ eventKey: "achievement:" + item.id, eventType: "ACHIEVEMENT", sourceType: "ACHIEVEMENT",
      sourceId: item.id, occurredAt: effectivePointDate(item.date), points: 3, description: item.name });
  }
  return events;
}

