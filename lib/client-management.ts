import type { Student } from "@/types/gestion";

export type ClientFocus = "todos" | "nuevos" | "vencimientos" | "actividad";
export type ClientFollowup = { today: string; newStudentIds: string[]; dueSoonStudentIds: string[]; lowActivityStudentIds: string[] };
export function clientFocus(value: string | null): ClientFocus {
  return value === "nuevos" || value === "vencimientos" || value === "actividad" ? value : "todos";
}
export function clientIndicators(items: Pick<Student, "id" | "status">[], followup: ClientFollowup | null) {
  const total = items.length, active = items.filter(item => item.status === "activo").length, inactive = items.filter(item => item.status === "inactivo").length;
  const current = new Set(items.map(item => item.id)), activeIds = new Set(items.filter(item => item.status === "activo").map(item => item.id));
  const count = (ids: string[], eligible: Set<string>) => new Set(ids.filter(id => eligible.has(id))).size;
  return { total, active, inactive, activePercentage: total ? Math.round(active / total * 100) : 0, inactivePercentage: total ? Math.round(inactive / total * 100) : 0,
    newCount: followup ? count(followup.newStudentIds, current) : null,
    dueCount: followup ? count(followup.dueSoonStudentIds, activeIds) : null,
    lowCount: followup ? count(followup.lowActivityStudentIds, activeIds) : null };
}
export function clientFocusIds(focus: ClientFocus, followup: ClientFollowup | null) {
  return focus === "todos" ? null : new Set(!followup ? [] : focus === "nuevos" ? followup.newStudentIds : focus === "vencimientos" ? followup.dueSoonStudentIds : followup.lowActivityStudentIds);
}
