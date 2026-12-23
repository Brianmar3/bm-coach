/** Presentation only: uses the provider's existing condition labels. */
export function dashboardWeatherKind(condition: string) {
  const label = condition.toLocaleLowerCase("es");
  if (/tormenta/.test(label)) return "storm";
  if (/lluv|llov|chaparr/.test(label)) return "rain";
  if (/nieve/.test(label)) return "snow";
  if (/niebla/.test(label)) return "fog";
  if (/parcial|mayormente/.test(label)) return "mixed";
  if (/nublado/.test(label)) return "cloud";
  if (/despejado/.test(label)) return "sun";
  return "variable";
}

export function dashboardProgress(value: number) {
  return Number.isFinite(value) ? Math.max(0, Math.min(100, value)) : 0;
}

export function dashboardCounterFrame(from: number, to: number, elapsed: number, duration = 420) {
  const progress = Math.max(0, Math.min(1, elapsed / duration));
  return progress === 1 ? to : Math.round(from + (to - from) * (1 - (1 - progress) ** 3));
}
