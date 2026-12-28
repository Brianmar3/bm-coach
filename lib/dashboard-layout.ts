export const DASHBOARD_SECTIONS = [
  { id: "attention", label: "Atención hoy" },
  { id: "agenda", label: "Agenda de hoy" },
  { id: "payments", label: "Cobros" },
  { id: "activity", label: "Actividad semanal" },
  { id: "recent", label: "Clientes recientes" },
  { id: "consistency", label: "Seguimiento de constancia" },
  { id: "ranking", label: "Ranking mensual" },
  { id: "events", label: "Próximos eventos" },
] as const;
export type DashboardSectionId = typeof DASHBOARD_SECTIONS[number]["id"];
export type DashboardLayout = { version: 1; sections: Array<{ id: DashboardSectionId; visible: boolean }> };
export type DashboardLayoutPreference = { canCustomize: boolean; layout: DashboardLayout | null; effectiveLayout: DashboardLayout | null; revision: number };

export function defaultDashboardLayout(): DashboardLayout {
  return { version: 1, sections: DASHBOARD_SECTIONS.map(section => ({ id: section.id, visible: true })) };
}
export function parseDashboardLayout(value: unknown): DashboardLayout | null {
  if (!value || typeof value !== "object" || Array.isArray(value)) return null;
  const input = value as Record<string, unknown>;
  if (Object.keys(input).some(key => key !== "version" && key !== "sections") || input.version !== 1 || !Array.isArray(input.sections) || input.sections.length !== DASHBOARD_SECTIONS.length) return null;
  const seen = new Set<string>();
  const sections: DashboardLayout["sections"] = [];
  for (const item of input.sections) {
    if (!item || typeof item !== "object" || Array.isArray(item) || Object.keys(item).some(key => key !== "id" && key !== "visible") || !DASHBOARD_SECTIONS.some(section => section.id === item.id) || typeof item.visible !== "boolean" || seen.has(item.id)) return null;
    seen.add(item.id); sections.push({ id: item.id, visible: item.visible });
  }
  return { version: 1, sections };
}
export function sameDashboardLayout(left: DashboardLayout, right: DashboardLayout) {
  return left.sections.every((section, index) => section.id === right.sections[index]?.id && section.visible === right.sections[index]?.visible);
}
export function canonicalDashboardLayout(layout: DashboardLayout): DashboardLayout | null {
  return sameDashboardLayout(layout, defaultDashboardLayout()) ? null : layout;
}
export function moveDashboardSection(layout: DashboardLayout, id: DashboardSectionId, index: number): DashboardLayout {
  const from = layout.sections.findIndex(section => section.id === id);
  if (from < 0 || !Number.isInteger(index) || index < 0 || index >= layout.sections.length || index === from) return layout;
  const sections = layout.sections.map(section => ({ ...section })); const [section] = sections.splice(from, 1); sections.splice(index, 0, section);
  return { version: 1, sections };
}
export function dashboardLayoutPreference(value: unknown, revision: number, canCustomize: boolean): DashboardLayoutPreference {
  const parsed = parseDashboardLayout(value);
  const layout = parsed ? canonicalDashboardLayout(parsed) : null;
  return { canCustomize, layout, effectiveLayout: canCustomize ? layout : null, revision };
}
