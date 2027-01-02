import type { BMExercise } from "../types/exercise-library";

// Imported muscleGroup is the first secondary muscle, not a primary group.
// Resolve only at insertion: never reclassify saved routines or personal blocks.
const primaryGroups: Record<string, string> = {
  abs: "Core", lats: "Espalda", "upper back": "Espalda", pectorals: "Pecho",
  delts: "Hombros", hamstrings: "Isquiotibiales", quads: "Cuádriceps",
  biceps: "Bíceps", triceps: "Tríceps", glutes: "Glúteos", calves: "Gemelos",
  forearms: "Antebrazos", traps: "Espalda", spine: "Espalda", adductors: "Aductores",
  abductors: "Abductores", "levator scapulae": "Espalda", "serratus anterior": "Serrato anterior",
  "cardiovascular system": "Cuerpo completo",
};
// Exact source identities for the two conventional Romanian deadlifts identified
// in the audit. No fuzzy/name-based rewriting of variants or existing data.
const reviewedPrimary: Record<string, string> = {
  "dataset:0085": "Isquiotibiales", "dataset:1459": "Isquiotibiales",
};
export function primaryRoutineMuscleGroup(exercise: Pick<BMExercise, "id" | "source" | "targetMuscle" | "targetMuscleLabelEs" | "muscleGroupLabelEs">) {
  if (exercise.source === "EXERCISES_DATASET") {
    return reviewedPrimary[exercise.id] ?? primaryGroups[exercise.targetMuscle] ?? exercise.targetMuscleLabelEs;
  }
  return exercise.targetMuscleLabelEs || exercise.muscleGroupLabelEs;
}
