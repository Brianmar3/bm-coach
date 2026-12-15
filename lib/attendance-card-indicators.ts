import { mergePortalAttendanceRecords, type PortalAttendanceRecord } from "./portal-attendance.ts";
import { pointLevel } from "./point-level.ts";

export function monthlyPresentByStudent(current: Array<PortalAttendanceRecord & { studentId: string }>, legacy: Array<PortalAttendanceRecord & { studentId: string }>) {
  const grouped = (rows: Array<PortalAttendanceRecord & { studentId: string }>) => {
    const byStudent = new Map<string, Array<PortalAttendanceRecord & { studentId: string }>>();
    for (const row of rows) {
      const studentRows = byStudent.get(row.studentId) ?? [];
      studentRows.push(row);
      byStudent.set(row.studentId, studentRows);
    }
    return byStudent;
  };
  const currentByStudent = grouped(current);
  const legacyByStudent = grouped(legacy);
  const ids = new Set([...currentByStudent.keys(), ...legacyByStudent.keys()]);
  const result: Record<string, number> = {};
  for (const id of ids) {
    const merged = mergePortalAttendanceRecords(currentByStudent.get(id) ?? [], legacyByStudent.get(id) ?? []);
    const unique = new Set<string>();
    for (const row of merged) if (row.status === "PRESENT") unique.add(row.scheduleId ? `${row.scheduleId}:${row.date}` : `${row.date}:${row.startTime}:${row.className.trim().toLocaleLowerCase("es")}`);
    result[id] = unique.size;
  }
  return result;
}

export function attendanceCardIndicators(ids: string[], historicalPoints: Map<string, number>, monthlyPresent: Record<string, number>) {
  return Object.fromEntries(ids.map(id => [id, { level: pointLevel(historicalPoints.get(id) ?? 0), monthlyPresent: monthlyPresent[id] ?? 0 }]));
}
