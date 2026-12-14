const { test } = require("node:test");
const assert = require("node:assert/strict");
const { readFileSync } = require("node:fs");
const ts = require("typescript");

const source = readFileSync("lib/class-schedule-students.ts", "utf8");
const compiled = ts.transpileModule(source, { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
const moduleExports = {};
new Function("exports", compiled)(moduleExports);
const { filterScheduleStudents } = moduleExports;

const students = [
  { id: "1", firstName: "Zoe", lastName: "Rojas", phone: "111", status: "activo" },
  { id: "2", firstName: "Ana", lastName: "Paz", phone: "222", status: "inactivo" },
  { id: "3", firstName: "Beto", lastName: "Luna", phone: "333", status: "activo" },
  { id: "4", firstName: "Abel", lastName: "Sosa", phone: "444", status: "suspendido" },
];
const ids = (items) => items.map(item => item.id);

test("filtros y búsqueda conservan asignados ocultos y ordenan seleccionados primero", () => {
  const selected = ["1", "2"];
  assert.deepEqual(ids(filterScheduleStudents(students, selected, "", "activos")), ["1", "3"]);
  assert.deepEqual(ids(filterScheduleStudents(students, selected, "", "todos")), ["2", "1", "4", "3"]);
  assert.deepEqual(ids(filterScheduleStudents(students, selected, "", "asignados")), ["2", "1"]);
  assert.deepEqual(ids(filterScheduleStudents(students, selected, "", "inactivos")), ["2", "4"]);
  assert.deepEqual(ids(filterScheduleStudents(students, selected, "333", "activos")), ["3"]);
  assert.deepEqual(ids(filterScheduleStudents(students, selected, "222", "asignados")), ["2"]);
  assert.deepEqual(selected, ["1", "2"]);
});
