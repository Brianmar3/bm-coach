import { weekRange } from "./weekly-attendance.ts";
import { getWeeklyMissionProgress } from "./weekly-mission.ts";

export type PersonalizedWeeklyGoal = {
  weekStart: string; weekEnd: string; routineId: string | null; target: number;
  progress: number; completedAt: string | null; unavailable: string | null;
};

export function personalizedMissionView(goal: PersonalizedWeeklyGoal, bonus: number) {
  const mission = getWeeklyMissionProgress({ id: `sports:weekly:${goal.weekStart}`, weekStart: goal.weekStart, weekEnd: goal.weekEnd,
    target: goal.target || 1, progress: goal.progress, state: goal.completedAt ? "COMPLETED" : "ACTIVE", rewardPoints: bonus,
    completedAt: goal.completedAt && `${goal.completedAt}T12:00:00Z` });
  return { ...mission, modality: "PERSONALIZED" as const, target: goal.target, remaining: Math.max(0, goal.target - goal.progress),
    percentage: goal.target ? Math.min(100, Math.round(goal.progress / goal.target * 100)) : 0,
    unavailable: goal.unavailable, pointsPerSession: 0, completionBonus: goal.target ? bonus : 0, maximumReward: goal.target ? bonus : 0,
    message: goal.unavailable ?? (goal.completedAt ? "¡Misión completada!" : goal.progress ? `Te faltan ${Math.max(0, goal.target - goal.progress)} entrenamientos.` : "Tu semana recién empieza.") };
}

export function personalizedWeeklyGoal(today: string, routine: { id: string; days: { id: string; dayNumber: number }[] } | null,
  sessions: { id: string; routineId: string | null; dayId: string | null; routineDayNumberSnapshot: number; date: string; status: string }[]): PersonalizedWeeklyGoal {
  const week = weekRange(today)!;
  const days = new Map(routine?.days.map(day => [day.id, day]) ?? []);
  if (!routine || !days.size) return { weekStart: week.start, weekEnd: week.end, routineId: null, target: 0, progress: 0, completedAt: null,
    unavailable: "Tu entrenador todavía no definió una planificación semanal vigente." };
  const completed = new Map<string, string>();
  for (const session of [...sessions].sort((a, b) => a.date.localeCompare(b.date))) {
    if (session.status !== "COMPLETED" || session.routineId !== routine.id || session.date < week.start || session.date >= week.endExclusive || session.date > today) continue;
    const day = session.dayId ? days.get(session.dayId) : [...days.values()].find(item => item.dayNumber === session.routineDayNumberSnapshot);
    if (day && !completed.has(day.id)) completed.set(day.id, session.date);
  }
  const dates = [...completed.values()].sort();
  return { weekStart: week.start, weekEnd: week.end, routineId: routine.id, target: days.size, progress: dates.length,
    completedAt: dates[days.size - 1] ?? null, unavailable: null };
}
