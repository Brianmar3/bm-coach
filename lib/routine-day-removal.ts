type NumberedDay = { clientId: string; dayNumber: number; name: string };

/** Remove a placement from the draft only. Database/history policy stays on the server. */
export function removeRoutineDay<T extends NumberedDay>(days: T[], removedId: string, selectedId: string) {
  const index = days.findIndex(day => day.clientId === removedId);
  if (days.length <= 1 || index < 0) return { days, selectedDayNumber: days.find(day => day.clientId === selectedId)?.dayNumber ?? 1, removed: undefined };
  const remaining = days.filter(day => day.clientId !== removedId).map((day, i) => ({ ...day,
    dayNumber: i + 1, name: day.name === `Día ${day.dayNumber}` ? `Día ${i + 1}` : day.name,
  }));
  const selected = remaining.find(day => day.clientId === selectedId) ?? remaining[Math.min(index, remaining.length - 1)];
  return { days: remaining, selectedDayNumber: selected.dayNumber, removed: days[index] };
}

export function routineDayHasContent(day: { dayNumber: number; name: string; objective?: string; warmup?: string; observations?: string; estimatedMinutes?: number | null; blocks?: unknown[]; exercises?: unknown[] }) {
  return Boolean(day.blocks?.length || day.exercises?.length || day.objective?.trim() || day.warmup?.trim()
    || day.observations?.trim() || day.estimatedMinutes != null
    || (day.name.trim() && day.name !== `Día ${day.dayNumber}`));
}
