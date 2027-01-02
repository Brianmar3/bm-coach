"use client";
import { useEffect, useRef, useState } from "react";
import { DraftHistory } from "@/lib/routine-editor-state";
import type { RoutineAssemblyDayDetails } from "@/lib/routine-block-builder";
import type { TrainingLibraryBlock } from "@/types/training-library";

type Snapshot = { dayBlocks: TrainingLibraryBlock[][]; dayDetails: RoutineAssemblyDayDetails[]; activeDay: number };
export function useRoutineAssemblyHistory(snapshot: Snapshot, apply: (snapshot: Snapshot) => void) {
  const history = useRef(new DraftHistory(snapshot));
  const replaying = useRef(false);
  const [controls, setControls] = useState({ canUndo: false, canRedo: false });
  const { dayBlocks, dayDetails, activeDay } = snapshot;
  useEffect(() => {
    const next = { dayBlocks, dayDetails, activeDay };
    if (replaying.current) replaying.current = false;
    else if (history.current.present.dayBlocks !== dayBlocks || history.current.present.dayDetails !== dayDetails) history.current.record(next);
    else history.current.present = next;
    queueMicrotask(() => setControls({ canUndo: history.current.past.length > 0, canRedo: history.current.future.length > 0 }));
  }, [dayBlocks, dayDetails, activeDay]);
  return {
    ...controls,
    undo: () => { if (history.current.past.length) { replaying.current = true; apply(history.current.undo()); } },
    redo: () => { if (history.current.future.length) { replaying.current = true; apply(history.current.redo()); } },
  };
}
