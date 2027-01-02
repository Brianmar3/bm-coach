import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync } from "node:fs";
import { removeRoutineDay, routineDayHasContent } from "../lib/routine-day-removal.ts";
import { DraftHistory } from "../lib/routine-editor-state.ts";
import { routineSeriesMetrics } from "../lib/routine-metrics.ts";
import { createRoutinePdf } from "../lib/routine-pdf.ts";
import { printPayloadFixture } from "./routine-pdf-fixtures.ts";

function days() { return [1, 2, 3].map(dayNumber => ({ id: `saved-${dayNumber}`, clientId: `day-${dayNumber}`, dayNumber, name: dayNumber === 2 ? "Piernas · técnica" : `Día ${dayNumber}`, objective: "", warmup: "", observations: "", estimatedMinutes: null, blocks: [], exercises: [] })); }

test("eliminar primer día, intermedio y último renumera y conserva identidades y nombres personalizados", () => {
  for (const id of ["day-1", "day-2", "day-3"]) {
    const before = days(), copy = structuredClone(before), result = removeRoutineDay(before, id, id);
    assert.deepEqual(before, copy);
    assert.equal(result.days.length, 2); assert.deepEqual(result.days.map(day => day.dayNumber), [1, 2]);
    assert.ok(result.days.some(day => day.dayNumber === result.selectedDayNumber));
    for (const day of result.days) {
      assert.equal(day.id, copy.find(item => item.clientId === day.clientId)!.id);
      if (day.clientId === "day-2") assert.equal(day.name, "Piernas · técnica");
      else assert.equal(day.name, `Día ${day.dayNumber}`);
    }
  }
});

test("eliminar otro día conserva la selección por identidad; último día y objetivo inexistente no cambian el borrador", () => {
  const source = days();
  assert.equal(removeRoutineDay(source, "day-1", "day-3").selectedDayNumber, 2);
  assert.equal(removeRoutineDay(source, "day-3", "day-1").selectedDayNumber, 1);
  assert.equal(removeRoutineDay(source, "missing", "day-2").days, source);
  const only = source.slice(0, 1); assert.equal(removeRoutineDay(only, "day-1", "day-1").days, only);
});

test("confirmación distingue vacío de bloques, ejercicios legacy, nombre personalizado y notas", () => {
  const empty = days()[0]; assert.equal(routineDayHasContent(empty), false);
  for (const patch of [{ blocks: [{}] }, { exercises: [{}] }, { name: "Movilidad" }, { objective: "Fuerza" }, { warmup: "Activación" }, { observations: "Técnica" }, { estimatedMinutes: 20 }]) assert.equal(routineDayHasContent({ ...empty, ...patch }), true);
});

test("Deshacer/Rehacer restaura contenido e IDs; métricas y PDF excluyen el día retirado", async () => {
  const payload = printPayloadFixture(2); payload.routine.days = payload.routine.days.slice(0, 3);
  const source = payload.routine.days.map(day => ({ ...day, clientId: day.id }));
  const history = new DraftHistory({ ...payload.routine, days: source });
  const result = removeRoutineDay(source, source[1].clientId, source[1].clientId);
  history.record({ ...history.present, days: result.days });
  assert.equal(routineSeriesMetrics(history.present).totalDays, 2);
  assert.equal(routineSeriesMetrics(history.present).totalExercises, 4);
  assert.deepEqual(history.undo().days, source); assert.deepEqual(history.redo().days, result.days);
  const font = new Uint8Array(readFileSync("public/fonts/routine-pdf/NotoSans-Regular.ttf"));
  for (const format of ["sheet", "detailed"] as const) {
    const pdf = await createRoutinePdf({ ...payload, routine: history.present }, "", font, undefined, { format, color: "brand", orientation: "portrait" });
    const text = pdf.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
    assert.doesNotMatch(text, /Entrenamiento 2/i); assert.match(text, /Tabata 20\/10/i); assert.doesNotMatch(text, /DÍA 3|Día 3/);
  }
});
