const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const ts = require("typescript");

const source = readFileSync("lib/attendance-roster-view.ts", "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
const exported = {};
new Function("exports", compiled)(exported);
const { attendanceRosterCounts, filterAttendanceRoster, attendanceBulkCandidates, requiresAttendanceOverwrite } = exported;
const normalize = value => value.trim().toLocaleLowerCase("es");
const students = [
  { id: "1", name: "Ana Paz", status: "presente", assigned: true },
  { id: "2", name: "Beto Sol", status: "ausente", assigned: true },
  { id: "3", name: "Cami Rey", status: "justificado", assigned: true },
  { id: "4", name: "Dani Luz", status: null, assigned: false },
];

test("los contadores consideran alumnos únicos, incluso excepcionales", () => {
  assert.deepEqual(attendanceRosterCounts([...students, students[3]]), { total: 4, presentes: 1, ausentes: 1, justificados: 1, pendientes: 1 });
  const changed = students.map(student => student.id === "4" ? { ...student, status: "presente" } : student);
  assert.equal(attendanceRosterCounts(changed).presentes, 2);
  assert.equal(attendanceRosterCounts(changed).pendientes, 0);
});

test("búsqueda y filtros no alteran el total de la clase", () => {
  assert.deepEqual(filterAttendanceRoster(students, "beto", "ausentes", normalize).map(item => item.id), ["2"]);
  assert.deepEqual(filterAttendanceRoster(students, "beto", "presentes", normalize), []);
  assert.deepEqual(filterAttendanceRoster(students, "", "pendientes", normalize).map(item => item.id), ["4"]);
  assert.equal(attendanceRosterCounts(students).total, 4);
});

test("registro masivo omite presentes y pide confirmación antes de sobrescribir ausentes o justificados", () => {
  assert.deepEqual(attendanceBulkCandidates(students).map(item => item.id), ["2", "3", "4"]);
  assert.equal(requiresAttendanceOverwrite(students), true);
  assert.equal(requiresAttendanceOverwrite(students.filter(item => item.status === null || item.status === "presente")), false);
  assert.deepEqual(attendanceBulkCandidates([...students, students[3]]).map(item => item.id), ["2", "3", "4"]);
});
