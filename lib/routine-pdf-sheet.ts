import type { TrainingRoutineBlock, TrainingExercise } from "../types/gestion.ts";
import type { PrintPage } from "./routine-pdf.ts";
import { blockPrintMetrics, printBlockNames, type RoutinePrintData, type RoutinePrintPayload } from "./routine-pdf-model.ts";

type SheetContext = {
  payload: RoutinePrintPayload; days: RoutinePrintData["days"]; studentName: string;
  width: number; pageHeight: number; newPage: () => PrintPage;
  wrap: (text: string, size: number, width: number, bold?: boolean) => string[];
};
type Column = { label: string; width: number; value: (exercise: TrainingExercise, index: number, block: TrainingRoutineBlock) => string };

export function buildRoutineSheet({ payload, days, studentName, width, pageHeight, newPage, wrap }: SheetContext) {
  const margin = 36, available = width - margin * 2, bottom = pageHeight - 43;
  const size = 8.5, leading = 10;
  let page = newPage(), y = 83;
  const notes = new Map<string, number>();
  const next = () => { page = newPage(); y = 83; };
  const text = (value: string, x: number, top: number, fontSize = size, accent = false, bold = false, tone?: "white") => page.lines.push({ text: value, x, y: top, size: fontSize, accent, bold, tone });
  const shade = (top: number, height: number, fill?: "ink" | "brand" | "tint", x = margin, boxWidth = available) => (page.shades ??= []).push({ x, y: top, width: boxWidth, height, fill });
  const rule = (x1: number, y1: number, x2: number, y2: number) => (page.rules ??= []).push({ x1, y1, x2, y2 });
  const paragraph = (value: string, fontSize = 9, accent = false, reserve = 0, continueUnderHeading = false) => {
    if (!value.trim()) return;
    const lines = wrap(value, fontSize, available);
    const height = lines.length * (fontSize + 3) + 5;
    if (!continueUnderHeading && y + height + reserve > bottom && height + reserve <= bottom - 83) next();
    for (const line of lines) {
      if (y + fontSize + 3 > bottom) next();
      text(line, margin, y, fontSize, accent); y += fontSize + 3;
    }
    y += 5;
  };
  // An exercise row must never split. Exceptional prose is preserved in numbered notes.
  const compact = (value: string, cellWidth: number, label: string, limit = 6) => {
    const lines = wrap(value, size, cellWidth - 8);
    if (lines.length <= limit) return value;
    const full = `${label}: ${value}`;
    if (!notes.has(full)) notes.set(full, notes.size + 1);
    return [...lines.slice(0, Math.max(1, limit - 2)), `Ver nota ${notes.get(full)}`].join("\n");
  };
  const date = /^\d{4}-\d{2}-\d{2}$/.test(payload.routine.startDate ?? "") ? payload.routine.startDate.split("-").reverse().join("/") : "____ / ____ / ______";
  paragraph(payload.routine.name || "Rutina", 11, true, 90);
  const leftWidth = available * .56 - 20, rightX = margin + available * .56 + 12;
  const studentLines = wrap(studentName || "________________________", 9, leftWidth);
  const goal = compact(payload.routine.objective || "________________________", leftWidth + 8, "Objetivo", 4);
  const goalLines = wrap(goal, 9, leftWidth);
  const boxHeight = Math.max(72, 38 + studentLines.length * 12 + goalLines.length * 12);
  if (y + boxHeight + 80 > bottom) next();
  shade(y, boxHeight);
  const split = margin + available * .56;
  rule(split, y + 8, split, y + boxHeight - 8);
  text("ALUMNO", margin + 10, y + 6, 7, false, true);
  studentLines.forEach((line, index) => text(line, margin + 10, y + 17 + index * 12, 9));
  const goalY = y + 22 + studentLines.length * 12;
  text("OBJETIVO", margin + 10, goalY, 7, false, true);
  goalLines.forEach((line, index) => text(line, margin + 10, goalY + 11 + index * 12, 9));
  for (const [index, field] of [["INICIO", date], ["DURACIÓN", payload.routine.durationWeeks == null ? "____ semanas" : `${payload.routine.durationWeeks} semanas`], ["FRECUENCIA", "____ días por semana"]].entries()) {
    text(field[0], rightX, y + 6 + index * 22, 7, false, true);
    text(field[1], rightX, y + 16 + index * 22, 9);
  }
  y += boxHeight + 12;

  const duration = payload.routine.durationWeeks;
  const totalWeeks = duration != null && Number.isInteger(duration) && duration >= 1 && duration <= 104 ? duration : null;
  const technicalLabel = (exercise: TrainingExercise) => [
    exercise.effortValue != null && `${exercise.effortType}: ${exercise.effortValue}`,
    exercise.tempo && `Tempo: ${exercise.tempo}`, exercise.optional && "Opcional"].filter(Boolean).join(" · ");
  for (const day of days) {
    const blocks: TrainingRoutineBlock[] = day.blocks.length ? [...day.blocks].sort((a, b) => a.order - b.order) : [{
      id: day.id, type: "STRENGTH", name: "Ejercicios", order: 0, rounds: null, durationSeconds: null,
      workSeconds: null, restSeconds: null, restBetweenRoundsSeconds: null, targetRounds: null, instructions: "", exercises: day.exercises,
    }];
    const exercises = blocks.flatMap(block => [...block.exercises].sort((a, b) => a.order - b.order));
    const hasLoad = exercises.some(exercise => exercise.weight != null);
    const hasSeries = blocks.some(block => block.type === "STRENGTH") || exercises.some(exercise => exercise.sets > 1);
    const commonEffort = (block: TrainingRoutineBlock) => block.exercises.length && block.exercises.every(exercise => exercise.effortValue === block.exercises[0].effortValue && exercise.effortType === block.exercises[0].effortType) ? block.exercises[0].effortValue : null;
    const commonTempo = (block: TrainingRoutineBlock) => block.exercises.length && block.exercises.every(exercise => exercise.tempo === block.exercises[0].tempo) ? block.exercises[0].tempo : "";
    const base: Column[] = [
      { label: "Nº", width: 20, value: (_exercise, index) => String(index + 1) },
      { label: "Ejercicio", width: width > pageHeight ? 150 : 105, value: (exercise, _index, block) => [exercise.name, technicalLabel({ ...exercise, effortValue: exercise.effortValue === commonEffort(block) ? null : exercise.effortValue, tempo: exercise.tempo === commonTempo(block) ? "" : exercise.tempo })].filter(Boolean).join("\n") },
      { label: "Series", width: 32, value: (exercise, _index, block) => block.type === "STRENGTH" || exercise.sets > 1 ? String(exercise.sets || "—") : "—" },
      { label: "Reps. /\ntiempo", width: 58, value: exercise => [(exercise.targetType === "TIME" || exercise.targetType === "REST"
        ? exercise.targetSeconds != null ? `${exercise.targetSeconds} s${exercise.targetType === "REST" ? " pausa" : ""}` : "—"
        : exercise.targetType === "DISTANCE" ? exercise.targetDistance || "—" : exercise.targetRepetitions || exercise.repetitions || "—"), exercise.targetSide].filter(Boolean).join("\n") },
      { label: "Desc.\n(s)", width: 38, value: exercise => exercise.restSeconds != null ? String(exercise.restSeconds) : "—" },
    ];
    if (!hasSeries) base.splice(2, 1);
    if (hasLoad) base.push({ label: "Carga\n(kg)", width: 43, value: exercise => exercise.weight != null ? String(exercise.weight) : "—" });
    const capacity = Math.max(1, Math.min(width > pageHeight ? 8 : 6, Math.floor((available - base.reduce((sum, column) => sum + column.width, 0)) / 30)));
    const bands = totalWeeks == null ? [null] : Array.from({ length: Math.ceil(totalWeeks / capacity) }, (_, band) => Array.from({ length: Math.min(capacity, totalWeeks - band * capacity) }, (_, week) => band * capacity + week + 1));
    for (const weeks of bands) {
      const columns = base.map(column => ({ ...column }));
      const registers: Column[] = (weeks ?? [null]).map(week => ({ label: week == null ? "Carga\nlibre" : `Sem.\n${week}`, width: 30, value: () => "" }));
      const excess = available - [...columns, ...registers].reduce((sum, column) => sum + column.width, 0);
      columns[1].width += excess;
      columns.push(...registers);
      const dayTitle = `Día ${day.dayNumber} · ${day.name}${weeks ? ` · Semanas ${weeks[0]}${weeks.length > 1 ? `–${weeks.at(-1)}` : ""} de ${totalWeeks}` : ""}`;
      const headerLines = columns.map(column => wrap(column.label, 7.5, column.width - 8, true));
      const headerHeight = Math.max(26, ...headerLines.map(lines => lines.length * 10 + 8));
      const drawRow = (values: string[][], height: number, header = false) => {
        if (header) {
          shade(y, height, "ink"); let cellX = margin;
          columns.forEach(column => { if (column.label.startsWith("Sem.") || column.label.startsWith("Carga\nlibre")) shade(y, height, "tint", cellX, column.width); cellX += column.width; });
        }
        rule(margin, y, width - margin, y); rule(margin, y + height, width - margin, y + height);
        let x = margin;
        columns.forEach((column, index) => {
          rule(x, y, x, y + height);
          values[index].forEach((line, row) => text(line, x + 4, y + 4 + row * (header ? 10 : leading), header ? 7.5 : size, false, header, header && !column.label.startsWith("Sem.") && !column.label.startsWith("Carga\nlibre") ? "white" : undefined));
          x += column.width;
        });
        rule(x, y, x, y + height); y += height;
      };
      const tableHeader = (continued = false) => {
        const lines = wrap(dayTitle.toUpperCase() + (continued ? " · CONTINUACIÓN" : ""), 10, available - 24, true);
        const height = lines.length * 13 + 12;
        shade(y, height, "ink"); shade(y, height, "brand", margin, 5);
        lines.forEach((line, index) => text(line, margin + 12, y + 5 + index * 13, 10, false, true, "white"));
        y += height + 7;
        drawRow(headerLines, headerHeight, true);
      };
      const fullRow = (value: string, accent = false) => {
        const lines = wrap(value, size, available - 10, accent), height = lines.length * leading + 8;
        rule(margin, y, width - margin, y); rule(margin, y + height, width - margin, y + height);
        rule(margin, y, margin, y + height); rule(width - margin, y, width - margin, y + height);
        if (accent) shade(y, height, "tint");
        lines.forEach((line, index) => text(line, margin + 5, y + 4 + index * leading, size, accent, accent)); y += height;
      };
      const dayInfo = [day.objective, day.estimatedMinutes != null && `${day.estimatedMinutes} min`, day.warmup && `Entrada en calor: ${day.warmup}`].filter(Boolean).join(" · ");
      const intro = compact(dayInfo, available, `Día ${day.dayNumber}, preparación`, 3);
      const introHeight = intro ? wrap(intro, size, available - 10).length * leading + 8 : 0;
      const grouped = new Map<string, number[]>();
      exercises.forEach((exercise, index) => { if (exercise.observations.trim()) grouped.set(exercise.observations.trim(), [...(grouped.get(exercise.observations.trim()) ?? []), index + 1]); });
      const observations = compact([day.observations, ...Array.from(grouped, ([note, indices]) => `Ej. ${indices.join(", ")}: ${note}`)].filter(Boolean).join(" · "), available, `${day.name}, observaciones`, 4);
      const observationHeight = observations ? wrap(observations, size, available - 10).length * leading + 8 : 0;
      const finalReserve = observationHeight + (day === days.at(-1) ? 60 : 10);
      const blockSummary = (block: TrainingRoutineBlock) => compact([
        `${printBlockNames[block.type]}${block.name ? ` · ${block.name}` : ""}`,
        blockPrintMetrics(block), [commonEffort(block) != null && `${block.exercises[0].effortType}: ${commonEffort(block)}`, commonTempo(block) && `Tempo: ${commonTempo(block)}`].filter(Boolean).join(" · "), block.instructions,
      ].filter(Boolean).join("\n"), available, `${day.name}, ${block.name}`, 4);
      const makeRow = (exercise: TrainingExercise, index: number, block: TrainingRoutineBlock) => {
        const values = columns.map(column => wrap(compact(column.value(exercise, index, block), column.width, `${day.name}, ${exercise.name}, ${column.label.replace(/\n/g, " ")}`), size, column.width - 8));
        return { values, height: Math.max(24, ...values.map(lines => lines.length * leading + 8)), exercise };
      };
      const firstBlock = blocks[0], firstExercise = [...firstBlock.exercises].sort((a, b) => a.order - b.order)[0];
      const firstHeight = firstExercise ? makeRow(firstExercise, 0, firstBlock).height : 26;
      const firstGroup = wrap(dayTitle.toUpperCase(), 10, available - 24, true).length * 13 + 19 + headerHeight + introHeight
        + wrap(blockSummary(firstBlock), size, available - 10, true).length * leading + 8 + firstHeight
        + (blocks.length === 1 && firstBlock.exercises.length <= 1 ? finalReserve : 0);
      if (y + firstGroup > bottom) next();
      tableHeader();
      if (intro) fullRow(intro);
      let exerciseNumber = 0;
      for (const [blockIndex, block] of blocks.entries()) {
        const blockTitle = `${printBlockNames[block.type]}${block.name ? ` · ${block.name}` : ""}`;
        const blockHeader = blockSummary(block);
        const blockHeight = wrap(blockHeader, size, available - 10, true).length * leading + 8;
        const ordered = [...block.exercises].sort((a, b) => a.order - b.order);
        const rows = ordered.map((exercise, index) => makeRow(exercise, exerciseNumber + index, block));
        if (y + blockHeight + (rows[0]?.height ?? 26) + (blockIndex === blocks.length - 1 && rows.length <= 1 ? finalReserve : 0) > bottom) { next(); tableHeader(true); }
        fullRow(blockHeader, true);
        if (!rows.length) fullRow("Sin ejercicios cargados.");
        for (const [rowIndex, row] of rows.entries()) {
          const last = blockIndex === blocks.length - 1 && rowIndex === rows.length - 1;
          const reserve = last ? finalReserve : 0;
          if (y + row.height + reserve > bottom) { next(); tableHeader(true); fullRow(`${blockTitle} · continuación`, true); }
          (page.rows ??= []).push({ y, height: row.height, exercise: row.exercise.name });
          drawRow(row.values, row.height);
        }
        exerciseNumber += rows.length;
      }
      if (observations) {
        if (y + observationHeight + 34 > bottom) { next(); tableHeader(true); }
        fullRow(observations);
      }
      y += 12;
    }
  }
  if (y + 48 > bottom) next();
  text("Observaciones generales", margin + 7, y + 5, 9, false, true);
  rule(margin, y, width - margin, y); rule(margin, y + 46, width - margin, y + 46);
  rule(margin, y, margin, y + 46); rule(width - margin, y, width - margin, y + 46);
  rule(margin + 7, y + 27, width - margin - 7, y + 27); y += 56;
  if (notes.size) {
    const first = notes.entries().next().value!;
    const firstHeight = wrap(`Nota ${first[1]}. ${first[0]}`, 9, available).length * 12 + 5;
    paragraph("Indicaciones ampliadas", 12, true, Math.min(firstHeight, bottom - 83 - 20));
    for (const [value, number] of notes) paragraph(`Nota ${number}. ${value}`, 9, false, 0, number === 1);
  }
}
