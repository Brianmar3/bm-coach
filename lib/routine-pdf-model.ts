import type { TrainingRoutine, TrainingRoutineBlock, TrainingExercise } from "../types/gestion.ts";

export type RoutinePrintData = Pick<TrainingRoutine, "id" | "name" | "objective" | "description" | "durationWeeks" | "startDate" | "days">;
export type RoutinePdfOptions = {
  format: "sheet" | "detailed";
  color: "brand" | "monochrome";
  orientation: "portrait" | "landscape";
  dayIds?: string[];
};
export const DEFAULT_ROUTINE_PDF_OPTIONS: RoutinePdfOptions = { format: "sheet", color: "brand", orientation: "portrait" };
export type RoutinePrintPayload = {
  routine: RoutinePrintData;
  students: { id: string; name: string }[];
  brand: { name: string; color: string; logo: string };
};

/** Explicit projection: never export follow-up, health, contact or session data. */
export function routinePrintData(routine: TrainingRoutine): RoutinePrintData {
  return {
    id: routine.id, name: routine.name, objective: routine.objective,
    description: routine.description, durationWeeks: routine.durationWeeks, startDate: routine.startDate,
    days: routine.days.map(day => ({
      id: day.id, dayNumber: day.dayNumber, name: day.name, objective: day.objective,
      warmup: day.warmup, observations: day.observations, estimatedMinutes: day.estimatedMinutes,
      blocks: day.blocks.map(block => ({ ...block, exercises: block.exercises.map(printExercise) })),
      exercises: day.blocks.length ? [] : day.exercises.map(printExercise),
    })),
  };
}

function printExercise(exercise: TrainingExercise): TrainingExercise {
  // Video links are intentionally absent from the printed handout.
  return { id: exercise.id, blockId: exercise.blockId, name: exercise.name,
    muscleGroup: exercise.muscleGroup, sets: exercise.sets, repetitions: exercise.repetitions,
    weight: exercise.weight, effortType: exercise.effortType, effortValue: exercise.effortValue,
    restSeconds: exercise.restSeconds, observations: exercise.observations, videoUrl: "",
    tempo: exercise.tempo, alternativeExercise: exercise.alternativeExercise, equipment: exercise.equipment,
    optional: exercise.optional, targetType: exercise.targetType, targetSeconds: exercise.targetSeconds,
    targetRepetitions: exercise.targetRepetitions, targetDistance: exercise.targetDistance,
    targetSide: exercise.targetSide, order: exercise.order };
}

export const printBlockNames: Record<TrainingRoutineBlock["type"], string> = {
  STRENGTH: "Fuerza", ROUNDS: "Circuito", INTERVAL: "Intervalos / Tabata", EMOM: "EMOM",
  AMRAP: "AMRAP", FOR_TIME: "Por tiempo", FREE: "Bloque libre", MOBILITY: "Movilidad",
};
export function blockPrintMetrics(block: TrainingRoutineBlock): string {
  return [block.rounds != null && `${block.rounds} rondas`,
    block.durationSeconds != null && `Duración: ${block.durationSeconds} s`,
    block.workSeconds != null && `Trabajo: ${block.workSeconds} s`,
    block.restSeconds != null && `Pausa: ${block.restSeconds} s`,
    block.restBetweenRoundsSeconds != null && `Entre rondas: ${block.restBetweenRoundsSeconds} s`,
    block.targetRounds != null && `Objetivo: ${block.targetRounds} rondas`].filter(Boolean).join(" · ");
}
export function exercisePrintMetrics(exercise: TrainingExercise, type: TrainingRoutineBlock["type"]): string {
  const target = exercise.targetType === "TIME" || exercise.targetType === "REST"
    ? exercise.targetSeconds != null ? `${exercise.targetType === "REST" ? "Descanso" : "Tiempo"}: ${exercise.targetSeconds} s` : ""
    : exercise.targetType === "DISTANCE" ? exercise.targetDistance
    : exercise.targetType === "REPS" ? exercise.targetRepetitions : "";
  return [(type === "STRENGTH" || exercise.sets > 1) && exercise.sets > 0 && `${exercise.sets} series`,
    target || (exercise.repetitions && `${exercise.repetitions} rep.`),
    exercise.targetSide, exercise.weight != null && `Carga: ${exercise.weight} kg`,
    exercise.effortValue != null && `${exercise.effortType}: ${exercise.effortValue}`,
    exercise.restSeconds != null && `Descanso: ${exercise.restSeconds} s`,
    exercise.tempo && `Tempo: ${exercise.tempo}`, exercise.optional && "Opcional"].filter(Boolean).join(" · ");
}

export function printFill(fill: "ink" | "brand" | "tint" | undefined, brand: string) {
  if (fill === "ink") return "#202020";
  if (fill === "brand") return brand;
  if (fill === "tint") return "#" + [1, 3, 5].map(index => Math.round(parseInt(brand.slice(index, index + 2), 16) * .12 + 255 * .88).toString(16).padStart(2, "0")).join("");
  return "#f5f5f5";
}
