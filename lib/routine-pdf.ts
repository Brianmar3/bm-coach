import { PDFDocument, rgb, type PDFFont, type PDFImage } from "pdf-lib";
import fontkit from "@pdf-lib/fontkit";
import { printFill, blockPrintMetrics, exercisePrintMetrics, printBlockNames, type RoutinePrintPayload, type RoutinePdfOptions } from "./routine-pdf-model.ts";

import { buildRoutineSheet } from "./routine-pdf-sheet.ts";

export const PRINT_WIDTH = 595.28;
export const PRINT_HEIGHT = 841.89;
const MARGIN = 36;

export type PrintLine = { text: string; x: number; y: number; size: number; accent?: boolean; bold?: boolean; tone?: "white" | "muted" };
export type PrintRule = { x1: number; y1: number; x2: number; y2: number };
export type PrintShade = { x: number; y: number; width: number; height: number; fill?: "ink" | "brand" | "tint" };
export type PrintPage = { lines: PrintLine[]; rules?: PrintRule[]; shades?: PrintShade[]; rows?: { y: number; height: number; exercise: string }[] };
export type RoutinePdfResult = { bytes: Uint8Array; pages: PrintPage[]; width: number; height: number; color: string; decorColor: string; logoBox?: { x: number; y: number; width: number; height: number }; warning: string };

const pdfColor = (hex: string) => rgb(...[1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255) as [number, number, number]);

/** One measured layout drives both the PDF and the SVG preview/print document. */
export async function createRoutinePdf(payload: RoutinePrintPayload, studentName: string, fontBytes: Uint8Array, logo?: Uint8Array, options: RoutinePdfOptions = { format: "detailed", color: "brand", orientation: "portrait" }, boldFontBytes?: Uint8Array): Promise<RoutinePdfResult> {
  const width = options.orientation === "landscape" ? PRINT_HEIGHT : PRINT_WIDTH;
  const pageHeight = options.orientation === "landscape" ? PRINT_WIDTH : PRINT_HEIGHT;
  const BOTTOM = pageHeight - 43;
  const days = payload.routine.days.filter(day => !options.dayIds || options.dayIds.includes(day.id));
  if (!days.length) throw new Error("Seleccioná al menos un día.");
  const document = await PDFDocument.create();
  document.registerFontkit(fontkit);
  const font = await document.embedFont(fontBytes, { subset: true });
  const boldFont = options.format === "sheet" && boldFontBytes ? await document.embedFont(boldFontBytes, { subset: true }) : font;
  const characters = new Set(font.getCharacterSet());
  let substituted = false;
  const clean = (value: string) => Array.from(value.normalize("NFC").replace(/\t/g, "  ").replace(/[\u0000-\u0008\u000B-\u001F]/g, ""))
    .map(c => c === "\n" || characters.has(c.codePointAt(0)!) ? c : (substituted = true, "?")).join("");
  const pages: PrintPage[] = [];
  let current: PrintPage;
  let y = 0;
  const wrap = (value: string, size = 10) => wrapPrintText(clean(value), font, size, width - MARGIN * 2);
  const newPage = () => {
    current = { lines: [] }; pages.push(current); y = 83;
    if (options.format === "sheet") {
      const brand = wrapPrintText(clean(payload.brand.name), boldFont, 10, width - MARGIN - (logo ? 80 : MARGIN));
      brand.slice(0, 2).forEach((text, index) => current.lines.push({ text, x: logo ? 80 : MARGIN, y: 19 + index * 13, size: 10, bold: true, accent: true }));
      current.lines.push({ text: "PLANILLA DE", x: MARGIN, y: 47, size: 18, bold: true });
      current.lines.push({ text: "ENTRENAMIENTO", x: MARGIN + boldFont.widthOfTextAtSize("PLANILLA DE ", 18), y: 47, size: 18, bold: true, accent: true });
      return;
    }
    const brandLines = wrapPrintText(clean(payload.brand.name), font, 11, width - MARGIN - (logo ? 88 : MARGIN));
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
  if (options.format === "sheet") {
    buildRoutineSheet({ payload, days, studentName, width, pageHeight, newPage: () => { newPage(); return current; }, wrap: (text, size, available, bold) => wrapPrintText(clean(text), bold ? boldFont : font, size, available) });
  } else {
  newPage();
  add(payload.routine.name || "Rutina", 19, true);
  if (studentName) add(`Alumno: ${studentName}`, 11);
  if (payload.routine.startDate) add(`Inicio: ${payload.routine.startDate.split("-").reverse().join("/")}`);
  add([payload.routine.objective && `Objetivo: ${payload.routine.objective}`,
    payload.routine.durationWeeks != null && `Duración: ${payload.routine.durationWeeks} semanas`,
    `${payload.routine.days.length} días programados`, "Frecuencia semanal: a definir"].filter(Boolean).join(" · "));
  add(payload.routine.description);
  for (const day of days) {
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
  }
  const hex = /^#[0-9a-f]{6}$/i.test(payload.brand.color) ? payload.brand.color : "#68501c";
  // Keep the coach's hue, with enough contrast for small text on white paper.
  const channels = [1, 3, 5].map(index => parseInt(hex.slice(index, index + 2), 16) / 255);
  if (options.color === "monochrome") channels.fill(.12);
  while (channels.reduce((sum, value, index) => sum + value * [.2126, .7152, .0722][index], 0) > .45) channels.forEach((value, index) => { channels[index] = value * .9; });
  const color = "#" + channels.map(value => Math.round(value * 255).toString(16).padStart(2, "0")).join("");
  const decorColor = options.color === "monochrome" ? color : hex;
  const accent = rgb(...channels as [number, number, number]);
  let embeddedLogo: PDFImage | undefined;
  if (logo) { try { embeddedLogo = await document.embedPng(logo); } catch { /* Name remains visible if the logo is unavailable. */ } }
  const logoScale = embeddedLogo ? Math.min((options.format === "sheet" ? 34 : 42) / embeddedLogo.width, (options.format === "sheet" ? 25 : 36) / embeddedLogo.height) : 0;
  const logoBox = embeddedLogo ? { x: MARGIN, y: options.format === "sheet" ? 19 : 61 - embeddedLogo.height * logoScale, width: embeddedLogo.width * logoScale, height: embeddedLogo.height * logoScale } : undefined;
  pages.forEach((layout, index) => {
    const page = document.addPage([width, pageHeight]);
    page.drawLine({ start: { x: MARGIN, y: pageHeight - 70 }, end: { x: width - MARGIN, y: pageHeight - 70 }, thickness: 1, color: accent });
    if (embeddedLogo && logoBox) {
      page.drawImage(embeddedLogo, { x: logoBox.x, y: pageHeight - logoBox.y - logoBox.height, width: logoBox.width, height: logoBox.height });
    }
    layout.shades?.forEach(box => page.drawRectangle({ x: box.x, y: pageHeight - box.y - box.height, width: box.width, height: box.height, color: pdfColor(printFill(box.fill, decorColor)) }));
    layout.rules?.forEach(rule => page.drawLine({ start: { x: rule.x1, y: pageHeight - rule.y1 }, end: { x: rule.x2, y: pageHeight - rule.y2 }, thickness: .4, color: rgb(.55, .55, .55) }));
    layout.lines.forEach(line => page.drawText(line.text, { x: line.x, y: pageHeight - line.y - line.size, size: line.size, font: line.bold ? boldFont : font, color: line.tone === "white" ? rgb(1, 1, 1) : line.accent ? accent : rgb(.12, .12, .12) }));
    const footer = `Generado con ArezGES · ${index + 1} / ${pages.length}`;
    layout.lines.push({ text: footer, x: MARGIN, y: pageHeight - 28, size: 8 });
    page.drawText(footer, { x: MARGIN, y: 20, size: 8, font, color: rgb(.4, .4, .4) });
  });
  document.setTitle(clean(payload.routine.name)); document.setCreator("ArezGES"); document.setProducer("ArezGES");
  return { bytes: await document.save(), pages, width, height: pageHeight, color, decorColor, logoBox, warning: substituted ? "Algunos símbolos sin representación en la tipografía se muestran como ?. Revisá el documento antes de entregarlo." : "" };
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
