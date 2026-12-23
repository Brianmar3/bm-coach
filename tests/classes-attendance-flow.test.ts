import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import test from "node:test";
import { toggledAttendanceStatus } from "../lib/attendance-state.ts";

const classes = readFileSync(new URL("../app/clases/page.tsx", import.meta.url), "utf8");
const occurrences = readFileSync(new URL("../componentes/class-occurrence-admin.tsx", import.meta.url), "utf8");
const attendance = readFileSync(new URL("../app/asistencias/page.tsx", import.meta.url), "utf8");
const api = readFileSync(new URL("../app/api/asistencias/route.ts", import.meta.url), "utf8");
const tabs = readFileSync(new URL("../componentes/classes-secondary-nav.tsx", import.meta.url), "utf8");

test("Ver detalle y Tomar asistencia navegan a la clase seleccionada", () => {
  assert.match(occurrences, /Detalle y acciones de/);
  assert.match(occurrences, /scheduleId=.*date=/);
  assert.match(classes, /Tomar asistencia/);
  assert.match(classes, /scheduleId=.*date=/);
  assert.match(attendance, /useState<string \| null>\(entryScheduleId \|\| null\)/);
});

test("cada estado alterna con Sin registro y reemplaza a los demás", () => {
  for (const status of ["presente", "ausente", "justificado"] as const) {
    assert.equal(toggledAttendanceStatus(null, status), status);
    assert.equal(toggledAttendanceStatus(status, status), null);
  }
  assert.equal(toggledAttendanceStatus("presente", "ausente"), "ausente");
  assert.equal(toggledAttendanceStatus("ausente", "justificado"), "justificado");
});

test("Sin registro se persiste eliminando asistencia y conservando confirmación", () => {
  assert.match(api, /record\.status === null/);
  assert.match(api, /classAttendance\.deleteMany/);
  assert.match(api, /actualAttendance: "UNKNOWN"/);
  assert.match(api, /checkedInAt: null/);
  assert.doesNotMatch(api, /classOccurrenceAttendance\.delete/);
});

test("la UI revierte ante error y bloquea doble interacción mientras guarda", () => {
  assert.match(attendance, /setRoster\(previousRoster\)/);
  assert.match(attendance, /savingLock\.current/);
  assert.match(attendance, /disabled=\{saving\}/);
});

test("agenda diaria y tabs reducen desplazamientos sin ocultar la gestión semanal", () => {
  assert.ok(classes.indexOf("<ClassesWeekNavigation date") < classes.indexOf("<ClassOccurrenceAdmin key"));
  assert.match(classes, /Horarios semanales/);
  assert.doesNotMatch(classes, /<Metric/);
  assert.match(classes, /<TrainerFloatingActions/);
  assert.match(classes, /label: "Crear horario"/);
  assert.match(tabs, /Agenda/);
  assert.match(tabs, /Planificación/);
  assert.match(tabs, /Asistencias/);
  assert.doesNotMatch(tabs, /overflow-x-auto/);
  const primaryCard = occurrences.slice(occurrences.indexOf("export function OccurrenceCard"), occurrences.indexOf("function StudentGroup"));
  assert.match(primaryCard, /Confirmaciones:/);
  assert.doesNotMatch(primaryCard, /Asistencia real/);
});
