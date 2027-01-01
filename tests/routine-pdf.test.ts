import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument, PDFName } from "pdf-lib";
import { createRoutinePdf, PRINT_HEIGHT, PRINT_WIDTH, wrapPrintText } from "../lib/routine-pdf.ts";
import { blockPrintMetrics, exercisePrintMetrics, routinePrintData } from "../lib/routine-pdf-model.ts";
import { printExerciseFixture, printPayloadFixture, printRoutineFixture } from "./routine-pdf-fixtures.ts";

const font = new Uint8Array(readFileSync("public/fonts/routine-pdf/NotoSans-Regular.ttf"));
test("PDF A4 real, numerado, con todos los formatos y sin información privada", async () => {
  const payload = printPayloadFixture();
  const result = await createRoutinePdf(payload, "Lucía Pérez", font);
  const pdf = await PDFDocument.load(result.bytes);
  assert.equal(pdf.getPageCount(), result.pages.length);
  assert.ok(result.pages.length > 1);
  for (const page of pdf.getPages()) { assert.equal(page.getWidth(), PRINT_WIDTH); assert.equal(page.getHeight(), PRINT_HEIGHT); }
  const text = result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
  for (const expected of ["Lucía Pérez", "Fuerza", "Circuito", "Intervalos / Tabata", "EMOM", "AMRAP", "Por tiempo", "Bloque libre", "Movilidad", "RIR: 2", "Carga: 25 kg", "Descanso: 90 s", "Trabajo: 20 s", "Pausa: 10 s", "Objetivo: 5 rondas", "Cargas / registro", "Generado con ArezGES"]) assert.ok(text.includes(expected), expected);
  assert.doesNotMatch(text, /private.invalid|student-a/);
  assert.equal(result.warning, "");
  mkdirSync(".vercel/pdf-qa", { recursive: true }); writeFileSync(".vercel/pdf-qa/formats.pdf", result.bytes);
});
test("rutina genérica corta sin alumno ni páginas vacías", async () => {
  const payload = printPayloadFixture(1); payload.routine.days = payload.routine.days.slice(0, 1);
  const result = await createRoutinePdf(payload, "", font);
  assert.equal(result.pages.length, 1);
  assert.doesNotMatch(result.pages[0].lines.map(line => line.text).join("\n"), /Alumno:/);
  writeFileSync(".vercel/pdf-qa/short.pdf", result.bytes);
});
test("rutina extensa, notas enormes y palabras sin espacios quedan dentro del área imprimible", async () => {
  const payload = printPayloadFixture(12);
  payload.routine.days[0].blocks[0].exercises[0].observations = "Ágil y estable. ".repeat(300) + "L".repeat(400);
  const result = await createRoutinePdf(payload, "Lucía Pérez", font);
  assert.ok(result.pages.length > 10);
  for (const [index, page] of result.pages.entries()) {
    assert.ok(page.lines.some(line => line.y >= 83 && line.y < PRINT_HEIGHT - 43), `Página ${index + 1} vacía`);
    for (const line of page.lines) { assert.ok(line.y >= 0); assert.ok(line.y + line.size < PRINT_HEIGHT); }
    assert.ok(page.lines.at(-1)?.text.includes(`${index + 1} / ${result.pages.length}`));
  }
  writeFileSync(".vercel/pdf-qa/long.pdf", result.bytes);
});
test("cada ejercicio normal se mantiene completo y con su encabezado de bloque", async () => {
  const payload = printPayloadFixture(5);
  const result = await createRoutinePdf(payload, "", font);
  for (const page of result.pages) {
    const body = page.lines.filter(line => line.y >= 83 && line.y < PRINT_HEIGHT - 43).map(line => line.text);
    for (let index = 0; index < body.length; index++) {
      if (/^\d+\. /.test(body[index])) assert.ok(body.slice(index).some(line => line.startsWith("Cargas / registro")), body.join("\n"));
    }
  }
});
test("métricas respetan tiempo, distancia, descanso, valores cero y formatos", () => {
  const exercise = printExerciseFixture();
  assert.match(exercisePrintMetrics({ ...exercise, targetType: "DISTANCE", targetDistance: "200 m", weight: 0, effortValue: 0 }, "ROUNDS"), /200 m.*Carga: 0 kg.*RIR: 0/);
  assert.match(exercisePrintMetrics({ ...exercise, targetType: "REST", targetSeconds: 30 }, "EMOM"), /Descanso: 30 s/);
  assert.match(blockPrintMetrics(printPayloadFixture().routine.days[2].blocks[0]), /8 rondas.*Trabajo: 20 s.*Pausa: 10 s/);
});
test("proyección elimina históricos, alumnos y enlaces de video; mantiene orden y legacy", async () => {
  const routine = printRoutineFixture(1);
  const data = routinePrintData(routine);
  assert.deepEqual(Object.keys(data).sort(), ["id", "name", "objective", "description", "durationWeeks", "startDate", "days"].sort());
  assert.doesNotMatch(JSON.stringify(data), /student-a|private.invalid/);
  data.days = data.days.slice(0, 1); data.days[0].exercises = data.days[0].blocks[0].exercises; data.days[0].blocks = [];
  const result = await createRoutinePdf({ ...printPayloadFixture(), routine: data }, "", font);
  assert.match(result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n"), /Sentadilla búlgara/);
});
test("ajuste de texto no desborda, incluso con cadenas sin espacios", () => {
  const fakeFont = { widthOfTextAtSize: (text: string) => text.length * 5 };
  const lines = wrapPrintText("palabra ".repeat(40) + "X".repeat(200), fakeFont, 10, 80);
  assert.ok(lines.every(line => fakeFont.widthOfTextAtSize(line) <= 80));
});

test("marca personalizada conserva nombre y logo y adapta colores claros al papel blanco", async () => {
  const payload = printPayloadFixture(1); payload.routine.days = payload.routine.days.slice(0, 1);
  payload.brand = { ...payload.brand, name: "Centro Ágil", color: "#ffd700" };
  const logo = new Uint8Array(readFileSync("public/brand/arezges/ArezGES-logo-negro.png"));
  const result = await createRoutinePdf(payload, "", font, logo);
  const pdf = await PDFDocument.load(result.bytes);
  assert.ok(pdf.getPage(0).node.Resources()?.get(PDFName.of("XObject")));
  assert.ok(result.pages[0].lines.some(line => line.text === "Centro Ágil"));
  assert.notEqual(result.color, "#ffd700");
  assert.equal(result.color.slice(-2), "00");
  writeFileSync(".vercel/pdf-qa/brand.pdf", result.bytes);
});

test("símbolos sin glifo generan aviso y no impiden descargar el documento", async () => {
  const payload = printPayloadFixture(1); payload.routine.days = payload.routine.days.slice(0, 1);
  payload.routine.description = "Indicaciones 🏋️";
  const result = await createRoutinePdf(payload, "", font);
  assert.ok(result.warning);
  assert.ok((await PDFDocument.load(result.bytes)).getPageCount() > 0);
});
