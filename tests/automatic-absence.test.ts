import test from "node:test";
import assert from "node:assert/strict";
import { automaticAbsenceEnabled, automaticAbsenceStart, evaluateAutomaticAbsence, type AbsenceWeek, type AbsenceFact } from "../lib/automatic-absence.ts";
import { weeklyAttendanceCsv, type WeeklyAttendanceResponse } from "../lib/weekly-attendance.ts";

const fact = (date: string, status = "PRESENT", key = date): AbsenceFact => ({ key, date, status, held: true, assigned: true });
const week = (changes: Partial<AbsenceWeek> = {}): AbsenceWeek => ({ start: "2026-12-07", today: "2026-12-14", expected: 3,
  mode: "FLEXIBLE", eligible: true, exception: null, facts: [fact("2026-12-07"), fact("2026-12-09")], ...changes });

test("plan de tres días con dos presentes produce una inasistencia sin inventar fecha", () => {
  const result = evaluateAutomaticAbsence(week());
  assert.equal(result.absences.length, 1); assert.equal(result.absences[0].date, null);
});
test("plan de cinco días con tres presentes produce dos inasistencias", () => {
  assert.equal(evaluateAutomaticAbsence(week({ expected: 5, facts: [...week().facts, fact("2026-12-11")] })).absences.length, 2);
});
test("una semana abierta no genera faltas aunque no haya asistencias", () => {
  assert.equal(evaluateAutomaticAbsence(week({ today: "2026-12-13", facts: [] })).absences.length, 0);
});
test("solo los hechos reales cuentan: confirmaciones no sustituyen presentes", () => {
  assert.equal(evaluateAutomaticAbsence(week({ facts: [fact("2026-12-07", "GOING")] })).present, 0);
});
test("horario fijo exige clase realizada, asignación y ausencia de estado manual", () => {
  const pending = fact("2026-12-11", "NO_RECORD", "occurrence-friday");
  assert.deepEqual(evaluateAutomaticAbsence(week({ mode: "FIXED", facts: [...week().facts, pending] })).absences, [{ key: pending.key, date: pending.date }]);
  for (const change of [{ held: false }, { assigned: false }]) {
    assert.equal(evaluateAutomaticAbsence(week({ mode: "FIXED", facts: [...week().facts, { ...pending, ...change }] })).absences.length, 0);
  }
});
test("justificadas, ausentes manuales y cancelaciones no duplican faltas", () => {
  for (const status of ["JUSTIFIED", "ABSENT", "CANCELLED"]) assert.equal(evaluateAutomaticAbsence(week({ facts: [...week().facts, fact("2026-12-11", status)] })).absences.length, 0);
});
test("suspensiones, feriados, licencias, altas y planes inestables pueden excluir la semana", () => {
  assert.equal(evaluateAutomaticAbsence(week({ exception: "Feriado registrado" })).absences.length, 0);
  assert.equal(evaluateAutomaticAbsence(week({ eligible: false })).absences.length, 0);
});
test("presentes tardíos y correcciones manuales eliminan el faltante sin inventar presencia", () => {
  const before = week();
  const result = evaluateAutomaticAbsence(before);
  assert.equal(evaluateAutomaticAbsence(before, result.absences.map(item => item.key)).absences.length, 0);
  assert.equal(evaluateAutomaticAbsence(week({ facts: [...before.facts, fact("2026-12-11")] })).absences.length, 0);
  assert.equal(evaluateAutomaticAbsence(before).present, 2);
});
test("duplicados de fuente, doble sesión diaria y reejecuciones son estables", () => {
  const facts = [...week().facts, ...week().facts, fact("2026-12-07", "PRESENT", "second-session")];
  const first = evaluateAutomaticAbsence(week({ facts }));
  assert.equal(first.present, 2); assert.equal(first.absences.length, 1);
  assert.deepEqual(evaluateAutomaticAbsence(week({ facts })), first);
  const manual = [fact("2026-12-07"), fact("2026-12-09", "ABSENT", "legacy"), fact("2026-12-09", "ABSENT", "occurrence")];
  assert.equal(evaluateAutomaticAbsence(week({ facts: manual })).absences.length, 1);
});
test("cruce de mes conserva la semana y excluye registros de otras semanas", () => {
  const result = evaluateAutomaticAbsence(week({ start: "2026-11-30", today: "2026-12-07", facts: [fact("2026-11-30"), fact("2026-12-02"), fact("2026-12-07")] }));
  assert.equal(result.present, 2); assert.equal(result.weekEnd, "2026-12-06"); assert.equal(result.absences.length, 1);
});
test("activación requiere permiso explícito del espacio y fecha de inicio en lunes", () => {
  const env = { AUTOMATIC_ABSENCES_ENABLED: "true", AUTOMATIC_ABSENCES_WORKSPACE_IDS: "workspace-a", AUTOMATIC_ABSENCES_START_WEEK: "2026-12-07" };
  assert.equal(automaticAbsenceEnabled("workspace-a", env), true);
  assert.equal(automaticAbsenceEnabled("workspace-b", env), false);
  assert.equal(automaticAbsenceEnabled("workspace-a", {}), false);
  assert.equal(automaticAbsenceStart(env), "2026-12-07");
  assert.equal(automaticAbsenceStart({ AUTOMATIC_ABSENCES_START_WEEK: "2026-12-08" }), null);
});

test("CSV no duplica faltas fijas automáticas y expresa faltantes flexibles como semana", () => {
  const fixed = { id: "ana", name: "Ana", service: "Clases", percentage: 0, automaticAbsent: 1,
    entries: [{ discipline: "Funcional", date: "2026-12-11", startTime: "08:00", endTime: "09:00", status: "ABSENT", method: "AUTOMATIC" }] };
  const data = { metadata: { label: "7 al 13", start: "2026-12-07", end: "2026-12-13" }, students: [fixed] } as unknown as WeeklyAttendanceResponse;
  assert.equal(weeklyAttendanceCsv(data).split("\r\n").length, 2);
  const flexible = weeklyAttendanceCsv({ ...data, students: [{ ...data.students[0], entries: [] }] });
  assert.match(flexible, /2026-12-07 al 2026-12-13/);
});
