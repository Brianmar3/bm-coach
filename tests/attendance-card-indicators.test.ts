import assert from "node:assert/strict";
import test from "node:test";
import { attendanceCardIndicators, monthlyPresentByStudent } from "../lib/attendance-card-indicators.ts";
import { pointLevel } from "../lib/point-level.ts";
import type { PortalAttendanceRecord } from "../lib/portal-attendance.ts";

type RecordWithStudent = PortalAttendanceRecord & { studentId: string };
const attendance = (studentId: string, id: string, status: PortalAttendanceRecord["status"], source: PortalAttendanceRecord["source"], scheduleId: string | null = "schedule-1"): RecordWithStudent => ({
  studentId, id, status, source, scheduleId, date: "2026-12-14", className: "Funcional", startTime: "07:00", endTime: "08:00",
});

test("el registro actual prevalece sobre el legado y cada clase presente se cuenta una vez", () => {
  const result = monthlyPresentByStudent([
    attendance("one", "current", "ABSENT", "current"),
    attendance("one", "second", "PRESENT", "current", "schedule-2"),
    attendance("one", "second-copy", "PRESENT", "current", "schedule-2"),
    attendance("two", "other", "PRESENT", "current"),
  ], [
    attendance("one", "legacy", "PRESENT", "legacy"),
    attendance("one", "justified", "JUSTIFIED", "legacy", "schedule-3"),
  ]);
  assert.deepEqual(result, { one: 1, two: 1 });
});

test("reutiliza los umbrales históricos de rangos y deja en cero las asistencias sin registrar", () => {
  assert.deepEqual([0, 100, 250, 500].map(pointLevel), ["Inicio", "Constancia", "Progreso", "Hito"]);
  assert.deepEqual(attendanceCardIndicators(["one", "two"], new Map([["one", 250]]), { one: 3 }), {
    one: { level: "Progreso", monthlyPresent: 3 },
    two: { level: "Inicio", monthlyPresent: 0 },
  });
});
