"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { RoutineDayActions } from "@/componentes/routine-day-controls";
import { RoutineFloatingActions } from "@/componentes/routine-floating-actions";
import { useDialogKeyboard } from "@/componentes/keyboard-dialog";
import { BmMenuIcon, BmPlusIcon, BmHistoryIcon, BmEyeIcon, BmChartIcon, BmBookmarkIcon } from "@/componentes/icons";
import { routineSeriesMetrics } from "@/lib/routine-metrics";
import { reorderItems } from "@/lib/routine-editor-state";
import type { ClassBaseRoutineDraft as Draft } from "@/lib/class-template-base";

export function RoutineDayNavigator({ draft, selected, select, change, add, remove, rename, duplicate, disabled = false }: { draft: Draft; selected: number; select: (day: number) => void; change: (draft: Draft) => void; add: () => void; remove?: (clientId: string) => void; rename?: (clientId: string) => void; duplicate?: (clientId: string) => void; disabled?: boolean }) {
  const dragging = useRef<number | null>(null);
  const list = useRef<HTMLDivElement>(null);
  useEffect(() => {
    let frame = 0;
    const reveal = () => {
      const container = list.current, item = container?.querySelector<HTMLElement>('[data-selected="true"]');
      if (!item || !container || !window.matchMedia('(max-width:767px)').matches) return;
      const viewport = container.getBoundingClientRect(), selected = item.getBoundingClientRect();
      if (selected.left < viewport.left) container.scrollLeft -= viewport.left - selected.left;
      else if (selected.right > viewport.right - 72) container.scrollLeft += selected.right - viewport.right + 72;
    };
    const resize = () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(reveal); };
    reveal(); window.addEventListener('resize', resize);
    return () => { cancelAnimationFrame(frame); window.removeEventListener('resize',resize); };
  }, [selected, draft.days.length]);
  function move(from: number, to: number) {
    if (disabled || to < 0 || to >= draft.days.length) return;
    const active = draft.days.find(day => day.dayNumber === selected)?.clientId;
    const days = reorderItems(draft.days, from, to).map((day, index) => ({ ...day, dayNumber: index + 1 }));
    change({ ...draft, days }); select(days.find(day => day.clientId === active)?.dayNumber ?? 1);
  }
  return <nav className="routine-workspace-days" aria-label="Días de la rutina"><p className="routine-workspace-eyebrow">DÍAS DE LA RUTINA</p><div ref={list} className="routine-workspace-day-list">{draft.days.map((day, index) => <div key={day.clientId} className="routine-workspace-day" data-selected={selected === day.dayNumber} onDragOver={event => { if (dragging.current !== null) { event.preventDefault(); event.currentTarget.dataset.drop = "true"; } }} onDragLeave={event => { delete event.currentTarget.dataset.drop; }} onDrop={event => { event.preventDefault(); delete event.currentTarget.dataset.drop; if (dragging.current !== null) move(dragging.current, index); dragging.current = null; }}>
    <button type="button" className="routine-day-grip" draggable aria-label={`Arrastrar día ${day.dayNumber}; flechas para reordenar`} onDragStart={event => { dragging.current = index; event.dataTransfer.effectAllowed = "move"; event.dataTransfer.setData("text/plain", day.clientId); }} onDragEnd={() => { dragging.current = null; }} onKeyDown={event => { if (["ArrowUp", "ArrowDown", "ArrowLeft", "ArrowRight"].includes(event.key)) { event.preventDefault(); move(index, index + (["ArrowUp", "ArrowLeft"].includes(event.key) ? -1 : 1)); } }}><BmMenuIcon size={16}/></button>
    <button type="button" aria-current={selected === day.dayNumber ? "step" : undefined} onClick={() => select(day.dayNumber)}><span>Día {day.dayNumber}</span>{day.name.trim() && day.name.trim().toLocaleLowerCase('es') !== `día ${day.dayNumber}` && <strong>{day.name}</strong>}</button>
    {remove && <RoutineDayActions label={`Acciones del día ${day.dayNumber}`} lastDay={draft.days.length <= 1} disabled={disabled} remove={() => remove(day.clientId)}>
      {rename && <button type="button" disabled={disabled} onClick={() => rename(day.clientId)}>Editar nombre y objetivo</button>}
      {duplicate && <button type="button" disabled={disabled || draft.days.length >= 14} onClick={() => duplicate(day.clientId)}>Duplicar día</button>}
      <button type="button" disabled={disabled || index === 0} onClick={() => move(index, index - 1)}>Mover antes</button>
      <button type="button" disabled={disabled || index === draft.days.length - 1} onClick={() => move(index, index + 1)}>Mover después</button>
    </RoutineDayActions>}
  </div>)}<button type="button" className="routine-workspace-add-day" disabled={draft.days.length >= 14} onClick={add}><BmPlusIcon size={17}/>Agregar día</button></div></nav>;
}

export function RoutineLiveSummary({ draft }: { draft: Draft }) {
  const metrics = routineSeriesMetrics(draft);
  return <aside className="routine-workspace-summary" aria-label="Resumen de programación"><p className="routine-workspace-eyebrow">PROGRAMA EN VIVO</p><dl>{[["Días", metrics.totalDays], ["Bloques", metrics.totalBlocks], ["Ejercicios", metrics.totalExercises], ["Series de fuerza", metrics.totalSeries]].map(([title, number]) => <div key={title}><dt>{title}</dt><dd>{number}</dd></div>)}</dl>{metrics.programmedMinutes > 0 && <p className="routine-workspace-muted">{metrics.programmedMinutes} min de bloques cronometrados</p>}{metrics.weeklyDistribution.length > 0 && <><h3>Distribución de series</h3>{metrics.weeklyDistribution.map(item => <div className="routine-workspace-distribution" key={item.muscleGroup}><span>{item.muscleGroup}</span><strong>{item.series}</strong><meter min={0} max={100} value={item.percentage} aria-label={`${item.muscleGroup}: ${item.series} series`}/></div>)}</>}<p className="routine-workspace-muted">El resumen cuenta lo programado. Los minutos no estiman la duración de las series de fuerza.</p></aside>;
}

function exerciseTarget(exercise: Draft["days"][number]["blocks"][number]["exercises"][number]) {
  if (exercise.targetType === "TIME" && exercise.targetSeconds) return `${exercise.targetSeconds} s`;
  if (exercise.targetType === "DISTANCE" && exercise.targetDistance) return exercise.targetDistance;
  if (exercise.repetitions) return exercise.repetitions;
  if (exercise.targetRepetitions) return exercise.targetRepetitions;
  return "—";
}

export function RoutinePlanPreview({ draft }: { draft: Draft }) {
  return <div className="routine-plan-preview" aria-label="Vista previa de la rutina">
    {draft.days.map(day => <section key={day.clientId} className="routine-preview-day">
      <header><strong>DÍA {day.dayNumber}{day.name.trim() && day.name.trim().toLocaleLowerCase("es") !== `día ${day.dayNumber}` ? ` — ${day.name}` : ""}</strong>{day.objective && <p>{day.objective}</p>}</header>
      {day.warmup.trim() && <div className="routine-preview-warmup"><h4>ENTRADA EN CALOR</h4><p>{day.warmup}</p></div>}
      {[...day.blocks].sort((a, b) => a.order - b.order).map((block, blockIndex) => <section key={block.clientId} className="routine-preview-block"><div className="routine-preview-block-title"><div><strong>BLOQUE {blockIndex + 1} — {block.name || "Bloque sin nombre"}</strong>{block.instructions && <p>{block.instructions}</p>}</div><span>{block.exercises.length} ejercicios</span></div>
        <div className="routine-preview-table-wrap"><table><thead><tr><th>#</th><th>Ejercicio</th><th>Series</th><th>Reps</th><th>Descanso</th></tr></thead><tbody>{[...block.exercises].sort((a, b) => a.order - b.order).map((exercise, index) => <tr key={exercise.clientId}><td>{index + 1}</td><td><strong>{exercise.name || "Ejercicio sin nombre"}</strong>{exercise.observations && <small>{exercise.observations}</small>}</td><td data-label="Series">{block.type === "STRENGTH" ? exercise.sets || "—" : "—"}</td><td data-label="Reps / tiempo">{exerciseTarget(exercise)}</td><td data-label="Descanso">{exercise.restSeconds === null ? "—" : `${exercise.restSeconds} s`}</td></tr>)}</tbody></table></div>
      </section>)}
      {!day.blocks.length && <p className="routine-preview-empty">Todavía no hay bloques en este día.</p>}
      {day.observations && <p className="routine-preview-observations">{day.observations}</p>}
    </section>)}
  </div>;
}

export function RoutineEditorDialog({ title, children, close, preview = false }: { title: string; children: ReactNode; close: () => void; preview?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const keyboard = useDialogKeyboard(ref, true, close, { priority: 120 });
  useEffect(() => {
    const previous = document.activeElement as HTMLElement | null;
    ref.current?.querySelector<HTMLElement>("button")?.focus();
    return () => previous?.focus();
  }, []);
  return <div className={`routine-editor-confirm${preview ? " routine-editor-preview-dialog" : ""}`} onKeyDown={event => {
    keyboard(event); if (event.defaultPrevented) return;
    if (event.key === "Escape") { event.preventDefault(); event.stopPropagation(); close(); }
    if (event.key === "Tab") {
      const targets = [...(ref.current?.querySelectorAll<HTMLElement>('button:not([disabled]),input,select,[tabindex="0"]') ?? [])];
      if (event.shiftKey && document.activeElement === targets[0]) { event.preventDefault(); targets.at(-1)?.focus(); }
      else if (!event.shiftKey && document.activeElement === targets.at(-1)) { event.preventDefault(); targets[0]?.focus(); }
    }
  }}><section ref={ref} role="dialog" aria-modal="true" aria-label={title}><h2>{title}</h2>{preview && <button type="button" className="routine-preview-close" aria-label="Cerrar vista previa" onClick={close}>×</button>}{children}</section></div>;
}

export function RoutineEditorMobileBar({ undo, canUndo, saving, save, preview, summary, children }: { undo: () => void; canUndo: boolean; saving: boolean; save: () => void; preview: () => void; summary: () => void; children: ReactNode }) {
  return <nav className="routine-mobile-bar" aria-label="Acciones del editor de rutinas">
    <div className="routine-mobile-bar-actions"><button type="button" disabled={!canUndo || saving} onClick={undo}><BmHistoryIcon size={21}/><span>Deshacer</span></button>
      <button type="button" onClick={preview}><BmEyeIcon size={22}/><span>Vista previa</span></button>
      <button type="button" onClick={summary}><BmChartIcon size={21}/><span>Resumen</span></button>
      <RoutineFloatingActions label="Más opciones del editor" buttonClassName="routine-mobile-more">{children}</RoutineFloatingActions>
    </div><button type="button" className="routine-mobile-save" disabled={saving} onClick={save}><BmBookmarkIcon size={19}/>{saving ? 'Guardando…' : 'Guardar rutina'}</button>
  </nav>;
}

export function RoutineDayInformation({ id, name, objective, children }: { id: string; name: string; objective: string; children: ReactNode }) {
  const ref = useRef<HTMLDetailsElement>(null);
  useEffect(() => {
    const media = window.matchMedia('(min-width:768px)');
    const sync = () => { if (ref.current) ref.current.open = media.matches; };
    sync(); media.addEventListener('change', sync); return () => media.removeEventListener('change', sync);
  }, [id]);
  return <details ref={ref} className="routine-day-information" open><summary><span><strong>{name}</strong>{objective && <small>{objective}</small>}</span><span>Editar</span></summary><div>{children}</div></details>;
}
