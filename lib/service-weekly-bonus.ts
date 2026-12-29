import { effectivePointDate, type ValidPointEvent } from "./point-event-rules.ts";
import { sportsWeeklyBonusKey, SPORTS_WEEKLY_BONUS, type SportsContract } from "./sports-point-policy.ts";
import { weekRange } from "./weekly-attendance.ts";
import type { PersonalizedWeeklyGoal } from "./personalized-weekly-goal.ts";
import type { StudentServiceType } from "../types/gestion.ts";

/** Only the personalized weekly target changes. Mixed retains its existing single combined-day bonus. */
export function serviceWeeklyBonus(events: ValidPointEvent[], input: {
  today: string; start: string; serviceType: StudentServiceType; contracts: SportsContract[]; goal: PersonalizedWeeklyGoal | null;
  previous: { eventKey: string; active: boolean }[];
}) {
  const currentWeek = weekRange(input.today)!.start;
  const personalizedWeek = (week: string) => {
    if (week === currentWeek) return input.serviceType === "PERSONALIZED";
    return (input.contracts.find(period => period.start <= week && (!period.end || period.end > week))?.serviceType ?? input.serviceType) === "PERSONALIZED";
  };
  const adjusted = events.filter(event => !event.eventKey.startsWith("sports:weekly:") || !personalizedWeek(event.eventKey.slice("sports:weekly:".length)));
  const goal = input.goal;
  if (input.serviceType === "PERSONALIZED" && goal?.completedAt && goal.weekStart === currentWeek && goal.target > 0 && goal.progress >= goal.target && goal.completedAt <= input.today && goal.completedAt >= input.start) adjusted.push({
    eventKey: sportsWeeklyBonusKey(currentWeek), eventType: "WEEKLY_MISSION", sourceType: "WEEKLY_MISSION", sourceId: currentWeek,
    occurredAt: effectivePointDate(goal.completedAt), points: SPORTS_WEEKLY_BONUS, description: "Objetivo semanal completado",
  });
  // Closed-week rewards are historical facts; do not replace them with today's routine or commercial plan.
  const preserved = input.previous.filter(row => row.active && row.eventKey.startsWith("sports:weekly:") &&
    row.eventKey.slice("sports:weekly:".length) < currentWeek && personalizedWeek(row.eventKey.slice("sports:weekly:".length))).map(row => row.eventKey);
  return { events: adjusted, preserved };
}
