import test from "node:test";
import assert from "node:assert/strict";
import { readFileSync, mkdirSync, writeFileSync } from "node:fs";
import { PDFDocument } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { createRoutinePdf as generatePdf } from "../lib/routine-pdf.ts";
import { DEFAULT_ROUTINE_PDF_OPTIONS, type RoutinePdfOptions } from "../lib/routine-pdf-model.ts";
import { printPayloadFixture } from "./routine-pdf-fixtures.ts";

const bold = new Uint8Array(readFileSync("public/fonts/routine-pdf/NotoSans-Bold.ttf"));
const createRoutinePdf = (...args: Parameters<typeof generatePdf>) => generatePdf(args[0], args[1], args[2], args[3], args[4], bold);
const font = new Uint8Array(readFileSync("public/fonts/routine-pdf/NotoSans-Regular.ttf"));
const folder = ".vercel/pdf-sheet-qa";
mkdirSync(folder, { recursive: true });

test("planillas de 2, 3, 4 y 5 días conservan datos y filas completas en A4", async () => {
  const measuring = await PDFDocument.create(); measuring.registerFontkit(fontkit);
  const measure = await measuring.embedFont(font);
  const boldMeasure = await measuring.embedFont(bold);
  for (const count of [2, 3, 4, 5]) {
    const payload = printPayloadFixture(3);
    payload.routine.days = payload.routine.days.slice(0, count);
    payload.routine.durationWeeks = 4; payload.routine.startDate = "2027-01-04";
    const result = await createRoutinePdf(payload, "Lucía Pérez", font, undefined, DEFAULT_ROUTINE_PDF_OPTIONS);
    const pdf = await PDFDocument.load(result.bytes);
    assert.equal(pdf.getPageCount(), result.pages.length);
    const texts = result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
    for (const value of ["04/01/2027", "4 semanas", "Lucía Pérez", "Ejercicio", "Series", "Sem.", "Observaciones", "Observaciones generales"]) assert.ok(texts.includes(value), value);
    for (let day = 1; day <= count; day++) assert.match(texts, new RegExp(`DÍA ${day} ·`));
    assert.equal(result.pages.flatMap(page => page.rows ?? []).length, count * 3);
    result.pages.forEach((page, index) => {
      assert.ok(page.lines.some(line => line.y >= 83 && line.y < result.height - 43), "Página sin contenido");
      for (const line of page.lines) {
        assert.ok(line.y + line.size < result.height - 15);
        assert.ok(line.x + (line.bold ? boldMeasure : measure).widthOfTextAtSize(line.text, line.size) <= result.width - 35, `Texto desbordado: ${line.text}`);
      }
      for (const row of page.rows ?? []) assert.ok(row.y + row.height <= result.height - 43, "Fila dividida");
      assert.ok(page.lines.at(-1)!.text.includes(`${index + 1} / ${result.pages.length}`));
    });
    writeFileSync(`${folder}/${count}-days.pdf`, result.bytes);
  }
});

test("seguimiento de programas extensos cubre todas las semanas sin columnas diminutas", async () => {
  const payload = printPayloadFixture(8); payload.routine.days = payload.routine.days.slice(0, 2); payload.routine.durationWeeks = 13;
  const result = await createRoutinePdf(payload, "", font, undefined, DEFAULT_ROUTINE_PDF_OPTIONS);
  const text = result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
  for (const band of ["SEMANAS 1–6 DE 13", "SEMANAS 7–12 DE 13", "SEMANAS 13 DE 13"]) assert.ok(text.includes(band), band);
  assert.equal(result.pages.flatMap(page => page.rows ?? []).length, 2 * 8 * 3);
  for (const page of result.pages) {
    if (page.rows?.length) assert.ok(page.lines.some(line => line.text === "Ejercicio"), "Falta encabezado repetido");
    for (const row of page.rows ?? []) assert.ok(row.y + row.height <= result.height - 43);
  }
  writeFileSync(`${folder}/extended.pdf`, result.bytes);
});

test("orientación, blanco y negro y selección de días se aplican a ambos formatos", async () => {
  const payload = printPayloadFixture(1); payload.routine.durationWeeks = 6;
  for (const format of ["sheet", "detailed"] as const) {
    const options: RoutinePdfOptions = { format, color: "monochrome", orientation: "landscape", dayIds: [payload.routine.days[2].id] };
    const result = await createRoutinePdf(payload, "", font, undefined, options);
    const pdf = await PDFDocument.load(result.bytes);
    assert.ok(pdf.getPage(0).getWidth() > pdf.getPage(0).getHeight());
    assert.equal(result.color, "#1f1f1f");
    const text = result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
    assert.match(text, /DÍA 3/i); assert.doesNotMatch(text, /DÍA 1|DÍA 2/i);
    assert.match(text, /Trabajo: 20 s/); assert.match(text, /Pausa: 10 s/);
    if (format === "sheet") assert.equal(result.pages.flatMap(page => page.rows ?? []).length, 1);
    else for (const value of ["Alternativa:", "Material:", "Tempo:"]) assert.ok(text.includes(value));
    writeFileSync(`${folder}/${format}-landscape-bw.pdf`, result.bytes);
  }
  await assert.rejects(createRoutinePdf(payload, "", font, undefined, { ...DEFAULT_ROUTINE_PDF_OPTIONS, dayIds: [] }), /Seleccioná/);
});

test("observaciones enormes se conservan en notas sin dividir filas; duración ausente no inventa semanas", async () => {
  for (const length of [150, 300, 600]) {
  const payload = printPayloadFixture(1); payload.routine.days = payload.routine.days.slice(0, 1); payload.routine.durationWeeks = null;
  payload.routine.days[0].blocks[0].exercises[0].observations = "Control y estabilidad. ".repeat(length) + "FIN DE INDICACIONES";
  const result = await createRoutinePdf(payload, "", font, undefined, DEFAULT_ROUTINE_PDF_OPTIONS);
  const text = result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
  assert.match(text, /Ver nota 1/); assert.match(text, /Indicaciones ampliadas/); assert.match(text, /FIN DE INDICACIONES/);
  assert.match(text, /libre/); assert.doesNotMatch(text, /Semanas 1/);
  assert.equal(result.pages.flatMap(page => page.rows ?? []).length, 1);
  for (const page of result.pages) {
    if (page.lines.some(line => line.text === "Indicaciones ampliadas")) assert.ok(page.lines.some(line => line.text.startsWith("Nota 1.")), "Encabezado de notas aislado");
  }
  writeFileSync(`${folder}/long-notes.pdf`, result.bytes);
  }
});

test("duración máxima de 104 semanas se conserva con casilleros de tamaño estable", async () => {
  const payload = printPayloadFixture(1); payload.routine.days = payload.routine.days.slice(0, 1); payload.routine.durationWeeks = 104;
  const result = await createRoutinePdf(payload, "", font, undefined, { ...DEFAULT_ROUTINE_PDF_OPTIONS, orientation: "landscape" });
  const text = result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
  assert.ok(text.includes("SEMANAS 97–104 DE 104"));
  assert.equal(result.pages.flatMap(page => page.rows ?? []).length, 13);
  assert.ok(result.pages.every(page => page.lines.some(line => line.y >= 83 && line.y < result.height - 43)));
});

test("planilla conserva los ocho tipos de bloques y orden de ejercicios sin columnas opcionales vacías", async () => {
  const payload = printPayloadFixture(2); payload.routine.durationWeeks = 1;
  for (const day of payload.routine.days) for (const exercise of day.blocks[0].exercises) { exercise.weight = null; exercise.observations = ""; }
  const result = await createRoutinePdf(payload, "", font, undefined, DEFAULT_ROUTINE_PDF_OPTIONS);
  const text = result.pages.flatMap(page => page.lines.map(line => line.text)).join("\n");
  for (const label of ["Fuerza", "Circuito", "Intervalos / Tabata", "EMOM", "AMRAP", "Por tiempo", "Bloque libre", "Movilidad"]) assert.ok(text.includes(label), label);
  assert.doesNotMatch(text, /Carga\n\(kg\)/);
  const rows = result.pages.flatMap(page => page.rows ?? []);
  assert.equal(rows.length, 16);
  assert.equal(rows[0].exercise, "Sentadilla búlgara"); assert.equal(rows[1].exercise, "Ejercicio 2");
});
