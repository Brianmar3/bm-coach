"use client";

import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import { useRoutineEditorImmersive } from "@/componentes/use-routine-editor-immersive";
import { useDialogKeyboard } from "@/componentes/keyboard-dialog";
import { useResultNavigation } from "@/componentes/use-result-navigation";
import { inputClass } from "@/componentes/module-shell";
import { routineCreationClasses, routineCreationSources } from "@/lib/routine-creation";
import type { TrainingRoutine, TrainingRoutineLevel } from "@/types/gestion";
import { routineDayAsBlocks, type RoutineAssemblyDayDetails } from "@/lib/routine-block-builder";
import type { TrainingLibraryBlock } from "@/types/training-library";
import type { SuggestedTrainingBlock } from "@/lib/suggested-training-blocks";
import { editableBlockToLibrarySnapshot } from "@/lib/training-library-block-draft";
import type { ClassBaseRoutineDraft } from "@/lib/class-template-base";
import { removeRoutineDay, routineDayHasContent } from "@/lib/routine-day-removal";
import { RoutineDayActions, ConfirmRoutineDayRemoval } from "@/componentes/routine-day-controls";
import { useRoutineAssemblyHistory } from "@/componentes/use-routine-assembly-history";
import styles from "./routine-creation-dialog.module.css";
import { TRAINING_BLOCK_LABELS } from "@/lib/training-blocks";
import { BmRoutineIcon, BmCopyIcon, BmPlusIcon, BmClassesIcon, BmDumbbellIcon, BmTimerIcon, BmTargetIcon, BmFocusIcon, BmSearchIcon, BmChevronRightIcon, BmEditIcon, BmCloseIcon, BmMoreIcon } from "@/componentes/icons";
import { previousRoutineCreationStep, type RoutineCreationStep } from "@/lib/routine-creation-stage";

type Step = RoutineCreationStep;
export type NewRoutineBasics = { name: string; objective: string; level: TrainingRoutineLevel; dayCount: number };

function exerciseCount(routine: TrainingRoutine) {
  return routine.days.reduce((total, day) => total + (day.blocks.length ? day.blocks.reduce((sum, block) => sum + block.exercises.length, 0) : day.exercises.length), 0);
}
function duration(routine: TrainingRoutine) {
  const minutes = routine.days.reduce((total, day) => total + (day.estimatedMinutes ?? 0), 0);
  return minutes ? `${minutes} min` : "Sin duración";
}
function studentCount(routine: TrainingRoutine) {
  return new Set([...routine.studentIds, ...routine.historicalStudents.map((student) => student.id)]).size;
}

function BlockVisual({ block, position, expanded = false }: { block: TrainingLibraryBlock; position?: number; expanded?: boolean }) {
  const Icon = block.type === "STRENGTH" ? BmDumbbellIcon : block.type === "EMOM" || block.type === "INTERVAL" || block.type === "FOR_TIME" ? BmTimerIcon : block.type === "AMRAP" ? BmTargetIcon : block.type === "MOBILITY" ? BmFocusIcon : BmRoutineIcon;
  return <div className={styles.blockIdentity}>
    <span className={styles.blockIcon}><Icon size={22} /></span>
    <div className={styles.blockText}>
      <h4>{position != null && <span className={styles.blockPosition}>{String(position).padStart(2, "0")}</span>}{block.name}</h4>
      <div className={styles.blockMeta}><span>{block.content.exercises.length} ejercicios</span>{(block as SuggestedTrainingBlock).level && <span>{(block as SuggestedTrainingBlock).level}</span>}<span>{(block as SuggestedTrainingBlock).category ?? block.tags[0] ?? TRAINING_BLOCK_LABELS[block.type]}</span></div>
      {expanded ? <ol className={styles.exerciseList}>{block.content.exercises.map((exercise, index) => <li key={index}><span>{String(index + 1).padStart(2, "0")}</span>{exercise.name}</li>)}</ol> : <p className={styles.exercisePreview}>{block.content.exercises.map(exercise => exercise.name).join(" · ")}</p>}
    </div>
  </div>;
}

export function RoutineCreationDialog({ routines, blocks, suggestedBlocks, libraryReady, libraryError, busyId, close, createFromScratch, createWithBlocks, createFromClass, copyRoutine, onNewBlock, onManageBlocks, hidden = false, returnDraft, returnRevision = 0 }: {
  routines: TrainingRoutine[]; busyId: string; close: () => void; createFromScratch: (basics: NewRoutineBasics) => void;
  blocks: TrainingLibraryBlock[]; suggestedBlocks: SuggestedTrainingBlock[]; libraryReady: boolean; libraryError: string;
  createWithBlocks: (basics: NewRoutineBasics, days: TrainingLibraryBlock[][], details: RoutineAssemblyDayDetails[]) => void; onNewBlock: () => void; onManageBlocks: () => void;
  createFromClass: (routine: TrainingRoutine) => void; copyRoutine: (routine: TrainingRoutine) => Promise<void>;
  hidden?: boolean; returnDraft?: ClassBaseRoutineDraft | null; returnRevision?: number;
}) {
  useRoutineEditorImmersive();
  const [step, setStep] = useState<Step>("origin");
  const [search, setSearch] = useState("");
  const [objective, setObjective] = useState("todos");
  const [name, setName] = useState("");
  const [newObjective, setNewObjective] = useState("Hipertrofia");
  const [level, setLevel] = useState<TrainingRoutineLevel>("principiante");
  const [dayCount, setDayCount] = useState(3);
  const [blockTab, setBlockTab] = useState<"suggested" | "mine">("suggested");
  const [blockQuery, setBlockQuery] = useState("");
  const [dayBlocks, setDayBlocks] = useState<TrainingLibraryBlock[][]>([[]]);
  const [dayDetails, setDayDetails] = useState<RoutineAssemblyDayDetails[]>([{ name: "Día 1", objective: "", warmup: "", observations: "", estimatedMinutes: null }]);
  const [activeDay, setActiveDay] = useState(0);
  const [dayRemoval, setDayRemoval] = useState<number | null>(null);
  const assemblyHistory = useRoutineAssemblyHistory({ dayBlocks, dayDetails, activeDay }, snapshot => { setDayBlocks(snapshot.dayBlocks); setDayDetails(snapshot.dayDetails); setActiveDay(snapshot.activeDay); });
  const [replaceIndex, setReplaceIndex] = useState<number | null>(null);
  const [preview, setPreview] = useState<TrainingLibraryBlock | null>(null);
  const [confirmExit, setConfirmExit] = useState(false);
  const [recovery, setRecovery] = useState<string | null>(null);
  const [storageReady, setStorageReady] = useState(false);
  const storageKey = useRef("");
  const navigatingBack = useRef(false);
  const dialogRef = useRef<HTMLElement>(null);
  const firstActionRef = useRef<HTMLButtonElement>(null);
  const searchRef = useRef<HTMLInputElement>(null);
  const actionInFlight = useRef(false);
  const objectives = useMemo(() => [...new Set(routines.map((routine) => routine.objective).filter(Boolean))].sort((a, b) => a.localeCompare(b, "es")), [routines]);
  const options = step === "class" ? routineCreationClasses(routines, search, objective) : routineCreationSources(routines, search, objective);
  function goTo(nextStep: Step) { setSearch(""); setObjective("todos"); setStep(nextStep); }
  const requestClose = useCallback(() => { if (preview) { setPreview(null); return; } if (dayBlocks.some(day => day.length)) setConfirmExit(true); else close(); }, [preview, dayBlocks, close]);
  const availableBlocks = (blockTab === "suggested" ? suggestedBlocks : blocks.filter(block => block.status === "active"))
    .filter(block => `${block.name} ${block.content.exercises.map(exercise => exercise.name).join(" ")} ${block.tags.join(" ")}`.toLocaleLowerCase("es").includes(blockQuery.trim().toLocaleLowerCase("es")));
  function addBlock(block: TrainingLibraryBlock) {
    setDayBlocks(current => current.map((day, index) => index !== activeDay ? day : replaceIndex === null
      ? [...day, block] : day.map((item, itemIndex) => itemIndex === replaceIndex ? block : item)));
    setReplaceIndex(null); setStep("assembly");
  }
  function removeBlock(index: number) { setDayBlocks(current => current.map((day, dayIndex) => dayIndex === activeDay ? day.filter((_, itemIndex) => itemIndex !== index) : day)); }
  function moveBlock(index: number, direction: -1 | 1) { setDayBlocks(current => current.map((day, dayIndex) => {
    if (dayIndex !== activeDay || index + direction < 0 || index + direction >= day.length) return day;
    const reordered = [...day]; [reordered[index], reordered[index + direction]] = [reordered[index + direction], reordered[index]]; return reordered;
  })); }
  function copyDay() { if (dayBlocks.length < 14) { setDayBlocks(current => [...current.slice(0, activeDay + 1), [...current[activeDay]], ...current.slice(activeDay + 1)]); setDayDetails(current => [...current.slice(0, activeDay + 1), { ...current[activeDay], name: `${current[activeDay].name} (copia)` }, ...current.slice(activeDay + 1)]); setActiveDay(activeDay + 1); } }
  function copyExistingDay(value: string) {
    const [routineId, dayId] = value.split(":");
    const day = routines.find(routine => routine.id === routineId)?.days.find(item => item.id === dayId);
    if (!day) return;
    setDayBlocks(current => current.map((blocks, index) => index === activeDay ? routineDayAsBlocks(day) : blocks));
    setDayDetails(current => current.map((details, index) => index === activeDay ? { name: day.name, objective: day.objective, warmup: day.warmup, observations: day.observations, estimatedMinutes: day.estimatedMinutes } : details));
  }
  function removeAssemblyDay(index: number) {
    const numbered = dayDetails.map((day, i) => ({ ...day, clientId: String(i), dayNumber: i + 1 }));
    const result = removeRoutineDay(numbered, String(index), String(activeDay));
    if (result.removed) {
      setDayBlocks(current => current.filter((_, i) => i !== index));
      setDayDetails(result.days.map(day => ({ name: day.name, objective: day.objective, warmup: day.warmup, observations: day.observations, estimatedMinutes: day.estimatedMinutes })));
      setActiveDay(result.selectedDayNumber - 1); setReplaceIndex(null);
    }
    setDayRemoval(null);
  }
  function requestRemoveAssemblyDay(index: number) {
    if (dayBlocks.length <= 1) return;
    if (routineDayHasContent({ ...dayDetails[index], dayNumber: index + 1, blocks: dayBlocks[index] })) setDayRemoval(index);
    else removeAssemblyDay(index);
  }
  function beginBlocks() { setBlockTab("suggested"); setReplaceIndex(null); goTo("blocks"); }

  const dialogKeyboard = useDialogKeyboard(dialogRef, !hidden, requestClose, { priority: 90, dismissible: !busyId, history: false });
  const resultKeyboard = useResultNavigation(dialogRef, searchRef);

  useEffect(() => { requestAnimationFrame(() => step === "origin" ? firstActionRef.current?.focus() : searchRef.current?.focus()); }, [step]);
  useEffect(() => {
    if (hidden) return;
    if (navigatingBack.current) { navigatingBack.current = false; return; }
    window.history.pushState({ ...window.history.state, bmRoutineStage: step }, "");
  }, [step, hidden]);
  useEffect(() => {
    if (hidden) return;
    const back = () => {
      if (dayRemoval !== null) { setDayRemoval(null); window.history.pushState({ ...window.history.state, bmRoutineStage: step }, ""); return; }
      if (preview) { setPreview(null); window.history.pushState({ ...window.history.state, bmRoutineStage: step }, ""); return; }
      if (confirmExit || recovery) return;
      navigatingBack.current = true;
      const previous = previousRoutineCreationStep(step);
      if (previous) setStep(previous);
      else { navigatingBack.current = false; requestClose(); window.history.pushState({ ...window.history.state, bmRoutineStage: "origin" }, ""); }
    };
    window.addEventListener("popstate", back);
    return () => window.removeEventListener("popstate", back);
  }, [step, hidden, preview, confirmExit, recovery, requestClose, dayRemoval]);

  useEffect(() => {
    let cancelled = false;
    fetch("/api/admin/auth/session", { cache: "no-store" }).then(response => response.json()).then(identity => {
      if (cancelled || !identity.authenticated || !identity.workspaceId || !identity.userId) return;
      storageKey.current = `bm:routine-block-builder:${identity.workspaceId}:${identity.userId}`;
      try { setRecovery(localStorage.getItem(storageKey.current)); } catch { /* Storage may be unavailable. */ }
      setStorageReady(true);
    }).catch(() => { /* The editor retains its existing local copy. */ });
    return () => { cancelled = true; };
  }, []);
  useEffect(() => {
    if (!storageReady || recovery || !dayBlocks.some(day => day.length)) return;
    const payload = JSON.stringify({ dayBlocks, dayDetails, activeDay, name, newObjective, level });
    try { localStorage.setItem(storageKey.current, payload); } catch { /* Storage may be unavailable. */ }
  }, [dayBlocks, dayDetails, activeDay, name, newObjective, level, recovery, storageReady]);
  useEffect(() => {
    const saved = () => { try { if (storageKey.current) localStorage.removeItem(storageKey.current); } catch { /* Server already saved the routine. */ } };
    window.addEventListener("bm:routine-saved", saved);
    return () => window.removeEventListener("bm:routine-saved", saved);
  }, []);
  useEffect(() => {
    if (!returnDraft?.days.length || !returnRevision) return;
    queueMicrotask(() => { setDayBlocks(returnDraft.days.map(day => day.blocks.map(block => ({
      id: `working:${day.clientId}:${block.clientId}`, name: block.name, type: block.type,
      content: editableBlockToLibrarySnapshot(block), folder: null, tags: [], status: "active" as const,
      isFavorite: false, lastUsedAt: "", archivedAt: "", createdAt: "", updatedAt: "",
    }))));
    setDayDetails(returnDraft.days.map(day => ({ name: day.name, objective: day.objective, warmup: day.warmup, observations: day.observations, estimatedMinutes: day.estimatedMinutes })));
    setName(returnDraft.name); setNewObjective(returnDraft.objective); setLevel(returnDraft.level);
    setActiveDay(current => Math.min(current, returnDraft.days.length - 1)); setStep("assembly"); });
  }, [returnRevision, returnDraft]);

  function restoreBuilder() {
    if (!recovery) return;
    try {
      const saved = JSON.parse(recovery);
      if (!Array.isArray(saved.dayBlocks) || !saved.dayBlocks.some((day: unknown) => Array.isArray(day) && day.length)) return;
      setDayBlocks(saved.dayBlocks); setDayDetails(saved.dayDetails); setActiveDay(saved.activeDay ?? 0);
      setName(saved.name ?? ""); setNewObjective(saved.newObjective ?? "Hipertrofia"); setLevel(saved.level ?? "principiante"); setStep("assembly");
    } catch { try { localStorage.removeItem(storageKey.current); } catch { /* Storage may be unavailable. */ } }
    finally { setRecovery(null); }
  }

  return <div className={`${hidden ? "hidden" : "flex"} fixed inset-0 z-[90] items-end bg-black/80 sm:items-center sm:justify-center sm:p-4`} onPointerDown={(event) => { if (event.target === event.currentTarget && !busyId) requestClose(); }}>
    <section ref={dialogRef} tabIndex={-1} onKeyDown={event => { if (step === "class" || step === "routine") resultKeyboard(event); dialogKeyboard(event); }} role="dialog" aria-modal="true" aria-labelledby="routine-creation-title" className={`${styles.dialog} max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-[var(--foreground)] shadow-2xl sm:max-w-2xl sm:rounded-2xl sm:p-6`}>
      <header className={`${styles.header} flex items-start justify-between gap-4`}><div><p className="text-[10px] font-black uppercase tracking-[.2em] text-[var(--brand-text)]">Rutinas</p><h2 id="routine-creation-title" className="mt-2 text-xl font-black">{step === "origin" || step === "blocks" ? "Crear rutina" : step === "assembly" ? "Rutina en armado" : step === "scratch" || step === "blockBasics" ? "Nueva rutina" : step === "class" ? "Desde clase completa" : "Copiar rutina"}</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">{step === "origin" ? "Elegí cómo armar la rutina." : step === "blocks" ? "Elegí bloques listos para combinarlos." : step === "assembly" ? "Construí tu rutina combinando bloques." : step === "scratch" || step === "blockBasics" ? "Definí lo esencial. Podrás armarla sin asignar clientes." : "Seleccioná una base para abrirla en el editor."}</p></div><button type="button" onClick={requestClose} disabled={Boolean(busyId)} aria-label="Cerrar creación de rutina" className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--border-soft)] text-lg text-[var(--foreground-muted)] disabled:opacity-50"><BmCloseIcon size={18} /></button></header>
      {step === "origin" ? <><div className={styles.origins}>
        <button ref={firstActionRef} type="button" onClick={beginBlocks} className={`${styles.originCard} ${styles.recommended}`}><span className={styles.originIcon}><BmRoutineIcon /></span><strong className="mt-2 block text-sm">Con bloques</strong><span className="mt-1 block text-xs text-[var(--foreground-muted)]">Usá bloques listos y armá más rápido</span></button>
        <button type="button" onClick={() => goTo("routine")} className={styles.originCard}><span className={styles.originIcon}><BmCopyIcon /></span><strong className="mt-2 block text-sm">Copiar rutina</strong><span className="mt-1 block text-xs text-[var(--foreground-muted)]">Partí de una rutina existente</span></button>
        <button type="button" onClick={() => goTo("scratch")} className={styles.originCard}><span className={styles.originIcon}><BmPlusIcon /></span><strong className="mt-2 block text-sm">Desde cero</strong><span className="mt-1 block text-xs text-[var(--foreground-muted)]">Armá la rutina manualmente</span></button>
      </div><button type="button" onClick={() => goTo("class")} className={styles.classAccess}><BmClassesIcon size={21} /><span><strong>Desde clase completa</strong><small>Usá una clase guardada como punto de partida.</small></span><BmChevronRightIcon size={18} /></button><div className={styles.librarySection}><h3 className="font-bold">Biblioteca de bloques</h3><p className="text-xs text-[var(--foreground-muted)]">Bloques reutilizables para armar rutinas en segundos.</p><nav aria-label="Biblioteca de bloques" className={styles.tabs}>{([ ["suggested", "Sugeridos por la app"], ["mine", "Mis bloques"] ] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setBlockTab(value)} aria-current={blockTab === value ? "page" : undefined} className={`min-h-10 rounded-lg text-xs ${blockTab === value ? "bg-[var(--bm-accent-soft)] font-bold text-[var(--brand-text)]" : "text-[var(--foreground-muted)]"}`}>{label}</button>)}</nav>{blockTab === "mine" && <button type="button" onClick={onManageBlocks} className={styles.libraryAction}><BmEditIcon size={16} />Crear, editar o gestionar mis bloques<BmChevronRightIcon size={16} /></button>}<div className={styles.libraryGrid}>{!libraryReady ? <p className="text-sm text-[var(--foreground-muted)]">Cargando bloques…</p> : availableBlocks.length ? availableBlocks.slice(0, 6).map(block => <article key={block.id} onClick={() => setPreview(block)} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setPreview(block); } }} tabIndex={0} role="button" aria-label={`Ver contenido de ${block.name}`} className={styles.libraryCard}><BlockVisual block={block} /><button type="button" onClick={event => { event.stopPropagation(); addBlock(block); }} className={styles.addButton}><BmPlusIcon size={17} />Agregar</button></article>) : <p className="text-sm text-[var(--foreground-muted)]">Todavía no hay bloques en esta sección.</p>}</div><button type="button" onClick={beginBlocks} className={styles.libraryAction}>Ver toda la biblioteca<BmChevronRightIcon size={16} /></button></div></> : step === "blocks" || step === "assembly" ? <div className="mt-5">
        <nav aria-label="Origen de bloques" className={styles.tabs}>{([ ["suggested", "Sugeridos por la app"], ["mine", "Mis bloques"] ] as const).map(([value, label]) => <button key={value} type="button" onClick={() => setBlockTab(value)} aria-current={blockTab === value ? "page" : undefined} className={`min-h-10 rounded-lg text-xs sm:text-sm ${blockTab === value ? "bg-[var(--bm-accent-soft)] font-bold text-[var(--brand-text)]" : "text-[var(--foreground-muted)]"}`}>{label}</button>)}</nav>
        {step === "assembly" && <div className={styles.assemblyLayout}><nav aria-label="Días en armado" className={styles.days}>{dayBlocks.map((day, index) => <div key={index} className={styles.dayItem} data-selected={activeDay === index}><button type="button" onClick={() => setActiveDay(index)} aria-current={activeDay === index ? "step" : undefined} className={`min-h-10 shrink-0 rounded-xl border px-3 text-sm ${activeDay === index ? "border-[var(--bm-accent)] text-[var(--brand-text)]" : "border-[var(--border-soft)]"}`}><span>Día {index + 1}</span><small>{day.length} bloques</small></button><RoutineDayActions label={`Acciones del día ${index + 1} en armado`} lastDay={dayBlocks.length <= 1} remove={() => requestRemoveAssemblyDay(index)}/></div>)}<button type="button" disabled={dayBlocks.length >= 14} onClick={() => { setDayBlocks(current => [...current, []]); setDayDetails(current => [...current, { name: `Día ${current.length + 1}`, objective: "", warmup: "", observations: "", estimatedMinutes: null }]); setActiveDay(dayBlocks.length); }} className="min-h-10 shrink-0 rounded-xl border border-dashed border-[var(--border-soft)] px-3 text-sm"><BmPlusIcon size={16} />Día</button></nav><div className={styles.assemblyMain}><section className={styles.dayPanel}><div className="flex items-center justify-between gap-2"><h3 className="font-bold text-[var(--brand-text)]">Editando: {dayDetails[activeDay].name}</h3><span className="text-xs text-[var(--foreground-muted)]">{dayBlocks[activeDay].length} bloques · {dayBlocks[activeDay].reduce((sum, block) => sum + block.content.exercises.length, 0)} ejercicios</span></div><div className="mt-3 space-y-2">{dayBlocks[activeDay].length === 0 && <div className={styles.emptyDay}><BmRoutineIcon size={28} /><strong>Tu próximo entrenamiento empieza acá</strong><p>Agregá un bloque o copiá un día de una rutina anterior.</p></div>}{dayBlocks[activeDay].map((block, index) => <article key={`${block.id}-${index}`} className={styles.assembledCard}><div className="flex items-start gap-3"><BlockVisual block={block} position={index + 1} expanded /></div><div className={styles.blockActions}><button type="button" onClick={() => createWithBlocks({ name: name.trim() || "Nueva rutina", objective: newObjective, level, dayCount: dayBlocks.length }, dayBlocks, dayDetails)} className="min-h-10 flex-1 rounded-lg border border-[var(--bm-accent)] text-xs font-bold text-[var(--brand-text)]">Editar en editor</button><button type="button" onClick={() => { setReplaceIndex(index); setStep("blocks"); }} className="min-h-10 flex-1 rounded-lg border border-[var(--border-soft)] text-xs">Cambiar</button><details className="relative"><summary className="grid min-h-10 min-w-10 cursor-pointer place-items-center rounded-lg border border-[var(--border-soft)] text-lg" aria-label={`Más acciones para ${block.name}`}><BmMoreIcon size={18} /></summary><div className="absolute right-0 z-10 mt-1 grid min-w-44 gap-1 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-2 shadow-xl"><button type="button" onClick={() => { setDayBlocks(current => current.map((day, dayIndex) => dayIndex === activeDay ? [...day, block] : day)); }} className="min-h-9 text-left text-xs">Duplicar bloque</button><button type="button" disabled={index === 0} onClick={() => moveBlock(index, -1)} className="min-h-9 text-left text-xs disabled:opacity-30">↑ Subir</button><button type="button" disabled={index === dayBlocks[activeDay].length - 1} onClick={() => moveBlock(index, 1)} className="min-h-9 text-left text-xs disabled:opacity-30">↓ Bajar</button><button type="button" onClick={() => removeBlock(index)} className="min-h-9 text-left text-xs text-red-300">Quitar</button></div></details></div>{dayBlocks.length > 1 && <select aria-label={`Copiar ${block.name} a otro día`} value="" onChange={event => { const target = Number(event.target.value); if (Number.isInteger(target)) setDayBlocks(current => current.map((day, dayIndex) => dayIndex === target ? [...day, block] : day)); }} className="mt-2 min-h-9 w-full rounded-lg border border-[var(--border-soft)] bg-[var(--surface)] px-2 text-xs"><option value="">Copiar bloque a otro día…</option>{dayBlocks.map((_, dayIndex) => dayIndex === activeDay ? null : <option key={dayIndex} value={dayIndex}>Día {dayIndex + 1}</option>)}</select>}</article>)}</div><button type="button" onClick={() => { setReplaceIndex(null); setStep("blocks"); }} className={styles.addBlock}><BmPlusIcon size={18} />Agregar otro bloque</button></section><div className={styles.copyDay}><button type="button" disabled={dayBlocks.length >= 14} onClick={copyDay} className="min-h-10 text-xs text-[var(--foreground-muted)] disabled:opacity-40"><BmCopyIcon size={16} />Copiar este día</button><select aria-label="Copiar día de una rutina anterior" value="" onChange={event => copyExistingDay(event.target.value)} className="min-h-10 min-w-0 flex-1 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] px-2 text-xs"><option value="">Copiar día de una rutina anterior…</option>{routines.flatMap(routine => routine.days.map(day => <option key={day.id} value={`${routine.id}:${day.id}`}>{routine.name} · {day.name}</option>))}</select></div></div></div>}
        {step === "blocks" && <><div className="mt-4 flex items-center justify-between"><h3 className="font-bold">Biblioteca de bloques</h3><button type="button" onClick={() => setStep(dayBlocks.some(day => day.length) ? "assembly" : "origin")} className="min-h-10 text-xs text-[var(--foreground-muted)]">← Volver</button></div><p className="text-xs text-[var(--foreground-muted)]">Puntos de partida editables: ajustá nivel, objetivo, equipamiento y limitaciones.</p><div className={styles.search}><BmSearchIcon size={19} /><input ref={searchRef} type="search" value={blockQuery} onChange={event => setBlockQuery(event.target.value)} placeholder="Buscar bloques o ejercicios" aria-label="Buscar bloques" className={inputClass} /></div>{blockTab === "mine" && <div className="flex flex-wrap gap-3"><button type="button" onClick={onNewBlock} className={styles.libraryAction}><BmPlusIcon size={16} />Crear mi bloque</button><button type="button" onClick={onManageBlocks} className={styles.libraryAction}><BmEditIcon size={16} />Gestionar mis bloques</button></div>}</>}
        {step === "assembly" && blockTab === "mine" && <div className="mt-4"><h3 className="font-bold">Tus bloques guardados</h3><p className="text-xs text-[var(--foreground-muted)]">Listos para reutilizar en otro día.</p></div>}{(step === "blocks" || blockTab === "mine") && <div className={styles.libraryGrid}>{libraryError && <p role="alert" className="text-sm text-red-300">{libraryError}</p>}{!libraryReady ? <p className="text-sm text-[var(--foreground-muted)]">Cargando bloques…</p> : availableBlocks.length === 0 ? <p className="rounded-xl border border-dashed border-[var(--border-soft)] p-4 text-sm text-[var(--foreground-muted)]">No hay bloques que coincidan.</p> : availableBlocks.map(block => <article key={block.id} onClick={() => setPreview(block)} onKeyDown={event => { if (event.target === event.currentTarget && (event.key === "Enter" || event.key === " ")) { event.preventDefault(); setPreview(block); } }} tabIndex={0} role="button" aria-label={`Ver contenido de ${block.name}`} className={styles.libraryCard}><BlockVisual block={block} /><button type="button" onClick={event => { event.stopPropagation(); addBlock(block); }} className={styles.addButton}><BmPlusIcon size={17} />Agregar</button></article>)}</div>}
        {step === "assembly" && <><nav aria-label="Historial del armado" className={styles.history}><button type="button" disabled={!assemblyHistory.canUndo} onClick={assemblyHistory.undo}>Deshacer</button><button type="button" disabled={!assemblyHistory.canRedo} onClick={assemblyHistory.redo}>Rehacer</button></nav><button type="button" disabled={!dayBlocks.some(day => day.length)} onClick={() => goTo("blockBasics")} className={styles.continueButton}>Continuar al editor<BmChevronRightIcon size={19} /></button><p className="mt-2 text-center text-xs text-[var(--foreground-muted)]">Allí podés ajustar ejercicios, series y descansos antes de guardar o asignar.</p></>}
      </div> : step === "scratch" || step === "blockBasics" ? <form className="mt-5 grid gap-4" onSubmit={(event) => { event.preventDefault(); if (name.trim() && newObjective.trim()) { const basics = { name: name.trim(), objective: newObjective.trim(), level, dayCount }; if (step === "blockBasics") createWithBlocks(basics, dayBlocks, dayDetails); else createFromScratch(basics); } }}><label>Nombre<input ref={searchRef} required maxLength={120} value={name} onChange={(event) => setName(event.target.value)} className={`${inputClass} mt-1`} /></label><label>Objetivo<input required maxLength={100} value={newObjective} onChange={(event) => setNewObjective(event.target.value)} className={`${inputClass} mt-1`} /></label><div className="grid grid-cols-2 gap-3"><label>Nivel<select value={level} onChange={(event) => setLevel(event.target.value as TrainingRoutineLevel)} className={`${inputClass} mt-1`}><option value="principiante">Principiante</option><option value="intermedio">Intermedio</option><option value="avanzado">Avanzado</option></select></label>{step === "scratch" && <label>Cantidad de días<select value={dayCount} onChange={(event) => setDayCount(Number(event.target.value))} className={`${inputClass} mt-1`}>{Array.from({ length: 14 }, (_, index) => <option key={index + 1} value={index + 1}>{index + 1}</option>)}</select></label>}</div><div className="flex justify-between gap-3"><button type="button" onClick={() => goTo(step === "blockBasics" ? "assembly" : "origin")} className="min-h-11 px-3 text-sm text-[var(--foreground-muted)]">← Volver</button><button type="submit" className="min-h-11 rounded-xl bg-[var(--bm-accent)] px-4 text-sm font-black text-[var(--bm-accent-contrast)]">Crear y empezar a armar</button></div></form> : <>
        <div className="mt-5 grid gap-2 sm:grid-cols-[minmax(0,1fr)_220px]"><input ref={searchRef} type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder={step === "class" ? "Buscar clase…" : "Buscar rutina o cliente…"} aria-label={step === "class" ? "Buscar clase completa" : "Buscar rutina existente"} className={inputClass}/><select value={objective} onChange={(event) => setObjective(event.target.value)} aria-label="Filtrar por objetivo" className={inputClass}><option value="todos">Todos los objetivos</option>{objectives.map((item) => <option key={item}>{item}</option>)}</select></div>
        <div className="mt-4 grid max-h-[48dvh] gap-2 overflow-y-auto pr-1">{options.length ? options.map((routine) => <article key={routine.id} className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-4"><div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between"><div className="min-w-0"><strong className="block truncate text-sm text-[var(--foreground)]">{routine.name}</strong><p className="mt-1 text-xs text-[var(--foreground-muted)]">{routine.objective || "Sin objetivo"} · {step === "class" ? `${duration(routine)} · ${exerciseCount(routine)} ejercicios` : `${routine.status === "archivada" ? "Archivada" : "Activa"} · ${routine.days.length} días · ${studentCount(routine)} clientes`}</p></div><button type="button" data-keyboard-result disabled={Boolean(busyId)} onClick={() => { if (actionInFlight.current) return; actionInFlight.current = true; if (step === "class") createFromClass(routine); else void copyRoutine(routine).finally(() => { actionInFlight.current = false; }); }} className="min-h-10 shrink-0 rounded-xl border border-yellow-400/30 px-3 text-xs font-black text-[var(--brand-text)] disabled:opacity-50">{busyId === routine.id ? "Creando…" : step === "class" ? "Usar esta clase" : "Crear copia"}</button></div></article>) : <p className="rounded-2xl border border-dashed border-zinc-700 px-4 py-10 text-center text-sm text-zinc-500">No hay opciones que coincidan con los filtros.</p>}</div>
        <button type="button" onClick={() => goTo("origin")} disabled={Boolean(busyId)} className="mt-4 min-h-11 rounded-xl px-4 text-sm font-bold text-[var(--foreground-muted)] hover:bg-white/[.03] disabled:opacity-50">← Volver</button>
      </>}
    </section>
    {preview && <div className="absolute inset-0 z-10 flex items-end bg-black/80 sm:items-center sm:justify-center sm:p-4" onPointerDown={event => { if (event.target === event.currentTarget) setPreview(null); }}><section role="dialog" aria-modal="true" aria-label={`Vista previa de ${preview.name}`} className="max-h-[90dvh] w-full overflow-y-auto rounded-t-3xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-5 pb-[calc(env(safe-area-inset-bottom)+1.25rem)] text-[var(--foreground)] sm:max-w-xl sm:rounded-2xl"><div className="flex items-start justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-widest text-[var(--brand-text)]">Vista previa · solo consulta</p><h3 className="mt-2 text-xl font-black">{preview.name}</h3><p className="text-sm text-[var(--foreground-muted)]">{(preview as SuggestedTrainingBlock).category ?? preview.tags[0] ?? "Bloque personal"} · {(preview as SuggestedTrainingBlock).level ?? "Nivel personal"}</p></div><button type="button" onClick={() => setPreview(null)} aria-label="Cerrar vista previa" className="grid size-10 shrink-0 place-items-center rounded-xl border border-[var(--border-soft)]">×</button></div><ol className="mt-5 space-y-2">{preview.content.exercises.map((exercise, index) => <li key={index} className="rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-3"><strong className="text-sm">{index + 1}. {exercise.name}</strong><p className="mt-1 text-xs text-[var(--foreground-muted)]">{exercise.sets ?? "—"} series · {exercise.repetitions || "—"} repeticiones · {exercise.restSeconds ?? "—"} s descanso</p>{exercise.observations && <p className="mt-1 text-xs">{exercise.observations}</p>}</li>)}</ol>{preview.content.instructions && <p className="mt-4 text-sm text-[var(--foreground-muted)]">{preview.content.instructions}</p>}<button type="button" onClick={() => { addBlock(preview); setPreview(null); }} className="mt-5 min-h-11 w-full rounded-xl bg-[var(--bm-accent)] px-4 font-bold text-[var(--bm-accent-contrast)]">Agregar al Día {activeDay + 1}</button></section></div>}
    {dayRemoval !== null && <ConfirmRoutineDayRemoval name={dayDetails[dayRemoval]?.name || "este día"} cancel={() => setDayRemoval(null)} confirm={() => removeAssemblyDay(dayRemoval)}/>}
    {recovery && !hidden && <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 p-4"><section role="alertdialog" aria-modal="true" aria-label="Recuperar rutina en armado" className="w-full max-w-md rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-5 text-[var(--foreground)]"><h3 className="text-lg font-bold">Rutina en armado recuperable</h3><p className="mt-2 text-sm text-[var(--foreground-muted)]">Hay una copia local de tu armado anterior.</p><div className="mt-5 flex gap-2"><button type="button" onClick={restoreBuilder} className="min-h-11 flex-1 rounded-xl bg-[var(--bm-accent)] px-3 font-bold text-[var(--bm-accent-contrast)]">Recuperar</button><button type="button" onClick={() => { try { localStorage.removeItem(storageKey.current); } catch {} setRecovery(null); }} className="min-h-11 rounded-xl border border-[var(--border-soft)] px-3">Descartar</button></div></section></div>}
    {confirmExit && <div className="absolute inset-0 z-20 flex items-center justify-center bg-black/80 p-4"><section role="alertdialog" aria-modal="true" aria-label="Salir del armado" className="w-full max-w-md rounded-2xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-5 text-[var(--foreground)]"><h3 className="text-lg font-bold">¿Salir del armado?</h3><p className="mt-2 text-sm text-[var(--foreground-muted)]">Podés conservar la copia local para continuar después o descartarla.</p><div className="mt-5 grid gap-2"><button type="button" onClick={() => { setConfirmExit(false); close(); }} className="min-h-11 rounded-xl bg-[var(--bm-accent)] px-3 font-bold text-[var(--bm-accent-contrast)]">Conservar borrador y salir</button><button type="button" onClick={() => { try { localStorage.removeItem(storageKey.current); } catch {} setConfirmExit(false); close(); }} className="min-h-11 rounded-xl border border-red-400/30 px-3 text-red-300">Descartar cambios</button><button type="button" onClick={() => setConfirmExit(false)} className="min-h-10 text-sm">Seguir armando</button></div></section></div>}
  </div>;
}
