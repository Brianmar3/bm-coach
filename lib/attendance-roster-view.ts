import type { AttendanceRosterStudent } from "@/types/gestion";

export type RosterFilter = "todos" | "presentes" | "ausentes" | "justificados" | "pendientes";

export function attendanceRosterCounts(roster: AttendanceRosterStudent[]) {
  const unique = new Map(roster.map(student => [student.id, student]));
  const students = [...unique.values()];
  return {
    total: students.length,
    presentes: students.filter(student => student.status === "presente").length,
    ausentes: students.filter(student => student.status === "ausente").length,
    justificados: students.filter(student => student.status === "justificado").length,
    pendientes: students.filter(student => student.status === null).length,
  };
}

export function filterAttendanceRoster(roster: AttendanceRosterStudent[], query: string, filter: RosterFilter, normalize: (value: string) => string) {
  const term = normalize(query);
  return roster.filter(student => (!term || normalize(student.name).includes(term))
    && (filter === "todos" || (filter === "pendientes" ? student.status === null : student.status === filter.slice(0, -1))));
}

export function attendanceBulkCandidates(roster: AttendanceRosterStudent[]) {
  return [...new Map(roster.map(student => [student.id, student])).values()].filter(student => student.status !== "presente");
}

export function requiresAttendanceOverwrite(roster: AttendanceRosterStudent[]) {
  return attendanceBulkCandidates(roster).some(student => student.status === "ausente" || student.status === "justificado");
}
