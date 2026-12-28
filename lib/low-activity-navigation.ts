export function lowActivityReturn(value: string | null): string | null {
  if (!value || !value.startsWith("/asistencias?") || value.includes("\\")) return null;
  try { const url = new URL(value, "https://local.invalid"); if (url.pathname !== "/asistencias" || url.searchParams.get("view") !== "low-activity") return null;
    const scroll = Number(url.searchParams.get("scroll"));
    return "/asistencias?" + new URLSearchParams({ view: "low-activity", scroll: String(Number.isFinite(scroll) ? Math.max(0, Math.min(1000000, Math.round(scroll))) : 0) });
  } catch { return null; }
}
export function lowActivityClientHref(id: string, edit = false, scroll = 0) {
  const returnTo = lowActivityReturn(`/asistencias?view=low-activity&scroll=${scroll}`)!;
  return "/alumnos?" + new URLSearchParams({ studentId: id, ...(edit ? { editar: "datos" } : {}), returnTo });
}
