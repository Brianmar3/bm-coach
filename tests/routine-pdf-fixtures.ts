import type { TrainingRoutine, TrainingRoutineBlock, TrainingExercise } from "../types/gestion.ts";
import { routinePrintData, type RoutinePrintPayload } from "../lib/routine-pdf-model.ts";

export function printExerciseFixture(index = 0): TrainingExercise {
  return { id: `ex-${index}`, name: index === 0 ? "Sentadilla búlgara" : `Ejercicio ${index + 1}`,
    muscleGroup: "Piernas", sets: 3, repetitions: "8–12", weight: 25, effortType: "RIR", effortValue: 2,
    restSeconds: 90, observations: "Controlá la bajada y mantené el tronco estable.", videoUrl: "https://private.invalid/video",
    tempo: "3-1-1", alternativeExercise: "Sentadilla goblet", equipment: "Mancuernas", optional: false,
    blockId: "block", targetType: "REPS", targetSeconds: null, targetRepetitions: "8–12", targetDistance: "", targetSide: "Por lado", order: index };
}
export function printRoutineFixture(exercises = 2): TrainingRoutine {
  const types: TrainingRoutineBlock["type"][] = ["STRENGTH", "ROUNDS", "INTERVAL", "EMOM", "AMRAP", "FOR_TIME", "FREE", "MOBILITY"];
  return { id: "routine-qa", name: "Plan de fuerza y acondicionamiento", objective: "Mejorar fuerza y movilidad", description: "Progresá de forma gradual. Respetá los descansos indicados.",
    durationWeeks: 6, kind: "assigned", status: "activa", level: "intermedio", startDate: "", priorityMuscles: [], location: "Gimnasio", equipment: [], tags: [],
    createdAt: "", updatedAt: "", archivedAt: "", studentIds: ["student-a"], students: [{ id: "student-a", name: "Lucía Pérez" }], historicalStudents: [],
    days: types.map((type, index) => ({ id: `day-${index}`, dayNumber: index + 1, name: `${type === "INTERVAL" ? "Tabata 20/10" : "Entrenamiento " + (index + 1)}`,
      objective: "Técnica y constancia", warmup: "5 minutos de movilidad y activación.", observations: "Hidratate entre bloques.", estimatedMinutes: 45,
      blocks: [{ id: `block-${index}`, type, name: type === "INTERVAL" ? "Tabata" : "Bloque principal", order: 0,
        rounds: type === "ROUNDS" || type === "INTERVAL" ? 8 : null, durationSeconds: ["EMOM", "AMRAP", "FOR_TIME"].includes(type) ? 600 : null,
        workSeconds: type === "INTERVAL" ? 20 : null, restSeconds: type === "INTERVAL" ? 10 : null, restBetweenRoundsSeconds: type === "ROUNDS" ? 60 : null,
        targetRounds: type === "AMRAP" ? 5 : null, instructions: "Completá los ejercicios en el orden indicado, priorizando la técnica.",
        exercises: Array.from({ length: exercises }, (_, exercise) => ({ ...printExerciseFixture(exercise),
          ...(type === "STRENGTH" ? {} : { sets: 1, targetType: "TIME" as const, targetSeconds: 40, weight: null }) })) }], exercises: [],
    })) };
}
export function printPayloadFixture(exercises = 2): RoutinePrintPayload {
  const routine = printRoutineFixture(exercises);
  return { routine: routinePrintData(routine), students: routine.students, brand: { name: "Súper Fitness", color: "#f44343", logo: "/brand/arezges/ArezGES-logo-negro.png" } };
}
