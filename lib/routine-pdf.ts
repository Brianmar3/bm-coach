import { PDFDocument, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { blockPrintMetrics, exercisePrintMetrics, printBlockNames, type RoutinePrintPayload } from "./routine-pdf-model.ts";

export const PRINT_WIDTH = 595.28;
export const PRINT_HEIGHT = 841.89;
const MARGIN = 36;
const BOTTOM = PRINT_HEIGHT - 43;
export type PrintLine = { text: string; x: number; y: number; size: number; accent?: boolean };
export type PrintPage = { lines: PrintLine[] };
export type RoutinePdfResult = { bytes: Uint8Array; pages: PrintPage[]; color: string; warning: string };

/** One measured layout drives both the PDF and the SVG preview/print document. */
export async function createRoutinePdf(payload: RoutinePrintPayload, studentName: string, fontBytes: Uint8Array, logo?: Uint8Array): Promise<RoutinePdfResult> {
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const font = await document.embedFont(fontBytes, { subset: true });
  const characters = new Set(font.getCharacterSet());
  let substituted = false;
  const clean = (value: string) => Array.from(value.normalize("NFC").replace(/\t/g, "  ").replace(/[\u0000-\u0008\u000B-\u001F]/g, ""))
    .map(c => c === "\n" || characters.has(c.codePointAt(0)!) ? c : (substituted = true, "?")).join("");
  const pages: PrintPage[] = [];
  let current: PrintPage;
  let y = 0;
  const wrap = (value: string, size = 10) => wrapPrintText(clean(value), font, size, PRINT_WIDTH - MARGIN * 2);
  const newPage = () => {
    current = { lines: [] }; pages.push(current); y = 83;
    const brandLines = wrapPrintText(clean(payload.brand.name), font, 11, PRINT_WIDTH - MARGIN - (logo ? 88 : MARGIN));
    brandLines.slice(0, 2).forEach((text, index) => current.lines.push({ text: index === 1 && brandLines.length > 2 ? text.slice(0, -3) + "..." : text, x: logo ? 88 : MARGIN, y: 27 + index * 15, size: 11, accent: true }));
    current.lines.push({ text: "PLAN DE ENTRENAMIENTO", x: logo ? 88 : MARGIN, y: 59, size: 7 });
  };
  const height = (lines: string[], size: number) => lines.length * (size + 5) + 8;
  const add = (value: string, size = 10, accent = false, reserve = 0) => {
    if (!value.trim()) return;
    const lines = wrap(value, size);
    const total = height(lines, size);
    if (y + total + reserve > BOTTOM && total + reserve <= BOTTOM - 83) newPage();
    for (const text of lines) {
      if (y + size + 5 > BOTTOM) { newPage(); current.lines.push({ text: "Continuación", x: MARGIN, y, size: 8 }); y += 18; }
      current.lines.push({ text, x: MARGIN, y, size, accent }); y += size + 5;
    }
    y += 8;
  };
  newPage();
  add(payload.routine.name || "Rutina", 19, true);
  if (studentName) add(`Alumno: ${studentName}`, 11);
  add([payload.routine.objective && `Objetivo: ${payload.routine.objective}`,
    payload.routine.durationWeeks != null && `Duración: ${payload.routine.durationWeeks} semanas`,
    `${payload.routine.days.length} días programados`, "Frecuencia semanal: a definir"].filter(Boolean).join(" · "));
  add(payload.routine.description);
  for (const day of payload.routine.days) {
    const blocks = day.blocks.length ? [...day.blocks].sort((a, b) => a.order - b.order) : [{
      id: day.id, type: "STRENGTH" as const, name: "Ejercicios", order: 0, rounds: null,
      durationSeconds: null, workSeconds: null, restSeconds: null, restBetweenRoundsSeconds: null,
      targetRounds: null, instructions: "", exercises: day.exercises,
    }];
    const dayTitle = `Día ${day.dayNumber} · ${day.name}`;
    add(dayTitle, 15, true, 80);
    add([day.objective, day.estimatedMinutes != null && `${day.estimatedMinutes} min aprox.`].filter(Boolean).join(" · "));
    if (day.warmup) add(`Entrada en calor: ${day.warmup}`);
    for (const block of blocks) {
      const title = `${printBlockNames[block.type]}${block.name ? ` · ${block.name}` : ""}`;
      const header = [title, blockPrintMetrics(block), block.instructions].filter(Boolean).join("\n");
      const exercises = [...block.exercises].sort((a, b) => a.order - b.order);
      const exerciseText = (exercise: typeof exercises[number], index: number) => [
        `${index + 1}. ${exercise.name}`, exercisePrintMetrics(exercise, block.type),
        exercise.equipment && `Material: ${exercise.equipment}`,
        exercise.observations && `Indicaciones: ${exercise.observations}`,
        exercise.alternativeExercise && `Alternativa: ${exercise.alternativeExercise}`,
        "Cargas / registro: _________________________________",
      ].filter(Boolean).join("\n");
      const fullFirstHeight = exercises.length ? height(wrap(exerciseText(exercises[0], 0)), 10) : 22;
      const firstHeight = height(wrap(header, 11), 11) + fullFirstHeight <= BOTTOM - 83 ? fullFirstHeight : 60;
      add(header, 11, true, firstHeight);
      if (!exercises.length) add("Sin ejercicios cargados.");
      exercises.forEach((exercise, index) => add(exerciseText(exercise, index)));
    }
    if (day.observations) add(`Observaciones: ${day.observations}`);
  }
  const hex = /^#[0-9a-f]{6}$/i.test(payload.brand.color) ? payload.brand.color : "#68501c";
  // Keep the coach's hue, with enough contrast for small text on white paper.
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  while (channels.reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0) > .45) channels.forEach((value, index) => { channels[index] = value * .9; });
  const color = "#" + channels.map(value => Math.round(value * 255).toString(16).padStart(2, "0")).join("");
  const accent = rgb(...channels as [number, number, number]);
  let embeddedLogo: PDFImage | undefined;
  if (logo) { try { embeddedLogo = await document.embedPng(logo); } catch { /* Name remains visible if the logo is unavailable. */ } }
  pages.forEach((layout, index) => {
    const page = document.addPage([PRINT_WIDTH, PRINT_HEIGHT]);
    page.drawLine({ start: { x: MARGIN, y: PRINT_HEIGHT - 70 }, end: { x: PRINT_WIDTH - MARGIN, y: PRINT_HEIGHT - 70 }, thickness: 1, color: accent });
    if (embeddedLogo) {
      const scale = Math.min(42 / embeddedLogo.width, 36 / embeddedLogo.height);
      page.drawImage(embeddedLogo, { x: MARGIN, y: PRINT_HEIGHT - 61, width: embeddedLogo.width * scale, height: embeddedLogo.height * scale });
    }
    layout.lines.forEach(line => page.drawText(line.text, { x: line.x, y: PRINT_HEIGHT - line.y - line.size, size: line.size, font, color: line.accent ? accent : rgb(.12, .12, .12) }));
    const footer = `Generado con ArezGES · ${index + 1} / ${pages.length}`;
    layout.lines.push({ text: footer, x: MARGIN, y: PRINT_HEIGHT - 28, size: 8 });
    page.drawText(footer, { x: MARGIN, y: 20, size: 8, font, color: rgb(.4, .4, .4) });
  });
  document.setTitle(clean(payload.routine.name)); document.setCreator("ArezGES"); document.setProducer("ArezGES");
  return { bytes: await document.save(), pages, color, warning: substituted ? "Algunos símbolos sin representación en la tipografía se muestran como ?. Revisá el documento antes de entregarlo." : "" };
}

export function wrapPrintText(text: string, font: Pick<PDFFont, "widthOfTextAtSize">, size: number, width: number): string[] {
  const lines: string[] = [];
  for (const paragraph of text.split(/\r?\n/)) {
    let line = "";
    for (const word of paragraph.split(/\s+/)) {
      if (!word) continue;
      const candidate = line ? `${line} ${word}` : word;
      if (font.widthOfTextAtSize(candidate, size) <= width) { line = candidate; continue; }
      if (line) { lines.push(line); line = ""; }
      if (font.widthOfTextAtSize(word, size) <= width) { line = word; continue; }
      for (const character of word) {
        if (line && font.widthOfTextAtSize(line + character, size) > width) { lines.push(line); line = ""; }
        line += character;
      }
    }
    lines.push(line.trimEnd());
  }
  return lines;
}
