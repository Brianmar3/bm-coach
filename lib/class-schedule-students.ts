import type { Student } from "@/types/gestion";

export type ScheduleStudentFilter = "todos" | "activos" | "inactivos" | "asignados";

export function filterScheduleStudents(students: Student[], selectedIds: string[], query: string, filter: ScheduleStudentFilter): Student[] {
  const selected = new Set(selectedIds);
  const term = query.trim().toLocaleLowerCase("es");
  return students.filter(student => {
    if (filter === "asignados" && !selected.has(student.id)) return false;
    if (filter === "activos" && student.status !== "activo") return false;
    if (filter === "inactivos" && student.status === "activo") return false;
    return !term || `${student.firstName} ${student.lastName} ${student.phone ?? ""}`.toLocaleLowerCase("es").includes(term);
  }).sort((a, b) => Number(selected.has(b.id)) - Number(selected.has(a.id))
    || `${a.firstName} ${a.lastName}`.localeCompare(`${b.firstName} ${b.lastName}`, "es", { sensitivity: "base" }));
}
