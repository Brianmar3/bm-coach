"use client";
import { RoutineWeeklyProgress } from "@/componentes/routine-management-overview";
import type { RoutineManagementOverview } from "@/lib/routine-management-overview";
import managementStyles from "./routine-management-overview.module.css";
import { KeyboardDialog } from "@/componentes/keyboard-dialog";
import { useMenuNavigation } from "@/componentes/use-result-navigation";

import { useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import type { RoutineStatusSection } from "@/lib/routine-list-organization";
import { actionMenuPosition } from "@/lib/action-menu-position";
import type { TrainingRoutine } from "@/types/gestion";
import { BmBookIcon, BmCalendarIcon, BmCopyIcon, BmDeleteIcon, BmEditIcon, BmFocusIcon, BmHistoryIcon, BmRoutineIcon } from "@/componentes/icons";

type Mode = "rutinas" | "plantillas" | "asignaciones";
type Actions = {
  exportPdf?: (routine: TrainingRoutine) => void;
  openPlan: (routine: TrainingRoutine) => void;
  openTracking: (routine: TrainingRoutine) => void;
  edit: (routine: TrainingRoutine) => void;
  editArchived: (routine: TrainingRoutine) => void;
  duplicate: (routine: TrainingRoutine) => void;
  saveAsTemplate: (routine: TrainingRoutine) => void;
  useAsBase: (routine: TrainingRoutine) => void;
  useTemplate: (routine: TrainingRoutine) => void;
  manageAssignments: (routine: TrainingRoutine) => void;
  archive: (routine: TrainingRoutine) => void;
  restore: (routine: TrainingRoutine) => void;
  history: (routine: TrainingRoutine) => void;
  remove: (routine: TrainingRoutine) => Promise<boolean>;
};

const showDate = (value: string) => value ? new Date(value.length === 10 ? `${value}T12:00:00` : value).toLocaleDateString("es-AR") : "Sin registros";
const exerciseCount = (routine: TrainingRoutine) => routine.days.reduce((total, day) => total + day.exercises.length, 0);
const students = (routine: TrainingRoutine) => (routine.status === "archivada" ? routine.historicalStudents : routine.students);
const studentNames = (routine: TrainingRoutine) => {
  const assigned = students(routine);
  if (!assigned.length) return "Sin asignar";
  return assigned.length === 1 ? assigned[0].name : `${assigned[0].name} +${assigned.length - 1}`;
};

function relativeDate(value: string) {
  if (!value) return "Sin registros";
  const date = new Date(value.length === 10 ? `${value}T12:00:00` : value); const today = new Date();
  const days = Math.round((new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime() - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime()) / 86_400_000);
  return days === 0 ? "Hoy" : days === 1 ? "Ayer" : days > 1 ? `Hace ${days} días` : showDate(value);
}

function StatusBadge({ routine }: { routine: TrainingRoutine }) {
  const tone = routine.status === "activa" ? "border-emerald-400/15 bg-emerald-400/10 text-emerald-300" : routine.status === "borrador" ? "border-sky-400/15 bg-sky-400/10 text-sky-300" : "border-zinc-600/30 bg-zinc-700/30 text-zinc-300";
  return <span className={`routine-list-status inline-flex rounded-full border px-2 py-1 text-[10px] font-bold capitalize ${tone}`}>{routine.status}</span>;
}

function Progress({ routine }: { routine: TrainingRoutine }) {
  const value = routine.managementSummary?.progressPercentage;
  if (typeof value !== "number") return <span className="text-xs text-zinc-500">Sin métrica</span>;
  return <div className="min-w-20"><strong className="text-xs text-zinc-200">{value}%</strong><div className="mt-1 h-1.5 overflow-hidden rounded-full bg-zinc-800"><span className="block h-full rounded-full bg-yellow-400" style={{ width: `${Math.max(0, Math.min(100, value))}%` }} /></div></div>;
}

function Trend({ values = [] }: { values?: number[] }) {
  const maximum = Math.max(1, ...values);
  return <div className="flex h-20 items-end gap-2" aria-label="Sesiones completadas durante las últimas cuatro semanas">{values.map((value, index) => <div key={index} className="flex flex-1 flex-col items-center gap-1"><span className="text-[10px] text-zinc-500">{value}</span><span className="w-full rounded-t bg-gradient-to-t from-amber-700 to-yellow-300" style={{ height: `${Math.max(5, (value / maximum) * 48)}px` }} /><span className="text-[9px] text-zinc-600">S{index + 1}</span></div>)}</div>;
}

function Preview({ routine, close, tracking, management = false, entry, overviewLoading = false, overviewFailed = false }: { overviewLoading?: boolean; overviewFailed?: boolean; routine: TrainingRoutine; close: () => void; tracking: () => void; management?: boolean; entry?: RoutineManagementOverview["routines"][string] }) {
  const summary = routine.managementSummary;
  const person = students(routine)[0];
  return <aside className="h-full border border-white/[.07] bg-[var(--surface-elevated)] p-4 shadow-2xl xl:rounded-2xl">
    <div className="flex items-start justify-between gap-3"><div className="min-w-0"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-yellow-400">Vista rápida</p><h2 className="mt-2 truncate text-lg font-black">{person?.name ?? "Sin cliente asignado"}</h2><p className="mt-1 truncate text-sm text-yellow-300">{routine.name}</p></div><button type="button" onClick={close} aria-label="Cerrar panel" className="grid size-10 shrink-0 place-items-center rounded-xl border border-zinc-700 text-zinc-400">×</button></div>
    {management ? <div className="mt-4 space-y-3"><Metric label="Programación" value={`${routine.days.length} días · ${exerciseCount(routine)} ejercicios`} />{routine.status === "activa" && <section><p className="mb-2 text-xs text-[var(--foreground-muted)]">Objetivo semanal personalizado</p><RoutineWeeklyProgress entry={entry} loading={overviewLoading} failed={overviewFailed} /></section>}</div> : <><div className="mt-4 grid grid-cols-2 gap-2"><Metric label="Sesiones completadas" value={summary ? String(summary.completedSessions) : "Sin registros"} /><Metric label="Última sesión" value={relativeDate(summary?.latestSessionDate ?? "")} /><Metric label="Duración promedio" value={summary?.averageDurationMinutes ? `${summary.averageDurationMinutes} min` : "Sin registros"} /><Metric label="Progreso general" value={typeof summary?.progressPercentage === "number" ? `${summary.progressPercentage}%` : "Sin métrica válida"} /></div>
    <section className="mt-3 rounded-xl border border-zinc-800 bg-black/30 p-3"><div className="flex items-center justify-between"><p className="text-xs font-bold">Progreso reciente</p><span className="text-[10px] text-zinc-500">4 semanas</span></div>{summary?.recentWeeklySessions.some(Boolean) ? <Trend values={summary.recentWeeklySessions} /> : <p className="py-7 text-center text-xs text-zinc-500">Todavía no hay suficiente historial.</p>}</section>
    {summary?.latestPainReport && <section className="mt-3 rounded-xl border border-red-400/20 bg-red-400/10 p-3 text-red-100"><p className="text-xs font-black">⚠ Molestia reportada</p><p className="mt-1 text-[10px] text-red-200/70">{showDate(summary.latestPainReport.date)}</p><p className="mt-2 line-clamp-3 text-xs">{summary.latestPainReport.details || "Sin detalle informado."}</p></section>}
    </>}
    <button type="button" onClick={tracking} className="mt-5 min-h-11 w-full rounded-xl bg-yellow-400 px-4 text-sm font-black text-zinc-950">Abrir seguimiento completo</button>
  </aside>;
}

function Metric({ label, value }: { label: string; value: string }) { return <div className="rounded-xl border border-zinc-800 bg-black/25 p-3"><p className="text-[10px] text-zinc-500">{label}</p><p className="mt-1 text-sm font-bold text-zinc-100">{value}</p></div>; }

function DeleteDialog({ routine, busy, cancel, confirm }: { routine: TrainingRoutine; busy: boolean; cancel: () => void; confirm: () => void }) {
  const assigned = students(routine);

  return <div className="fixed inset-0 z-[80] flex items-end bg-black/80 sm:items-center sm:justify-center sm:p-4" onPointerDown={(event) => { if (event.target === event.currentTarget && !busy) cancel(); }}><KeyboardDialog as="section" onClose={cancel} dismissible={!busy} role="dialog" aria-modal="true" aria-labelledby="delete-routine-title" className="w-full rounded-t-3xl border border-red-400/20 bg-[#121212] p-5 shadow-2xl sm:max-w-lg sm:rounded-2xl sm:p-6"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-red-300">Acción permanente</p><h2 id="delete-routine-title" className="mt-2 text-xl font-black">Eliminar rutina</h2><p className="mt-3 text-sm text-zinc-300">¿Querés eliminar “{routine.name}”?</p><p className="mt-2 text-sm leading-relaxed text-zinc-500">Se retirarán el plan editable y {assigned.length ? `${assigned.length} asignación${assigned.length === 1 ? "" : "es"}` : "sus asignaciones"}. Las sesiones realizadas, cargas, marcas, puntos y datos del cliente se conservarán mediante sus snapshots históricos.</p><div className="mt-6 flex justify-end gap-3"><button type="button" disabled={busy} onClick={cancel} className="min-h-11 rounded-xl border border-zinc-700 px-4 text-sm font-bold text-zinc-300 disabled:opacity-50">Cancelar</button><button type="button" disabled={busy} onClick={confirm} className="min-h-11 rounded-xl border border-red-400/30 bg-red-400/10 px-4 text-sm font-black text-red-200 disabled:opacity-50">{busy ? "Eliminando…" : "Eliminar rutina"}</button></div></KeyboardDialog></div>;
}

export function RoutineManagementPanel({ routines, mode, routineSection, ready, busyId, duplicatingId, actions, overview, overviewLoading = false, overviewFailed = false, filtered = false }: { filtered?: boolean; overviewFailed?: boolean; overview?: RoutineManagementOverview | null; overviewLoading?: boolean; routines: TrainingRoutine[]; mode: Mode; routineSection?: RoutineStatusSection; ready: boolean; busyId: string; duplicatingId: string; actions: Actions }) {
  const management = mode === "rutinas" && overview !== undefined;
  const showFollowUp = !management || routineSection === "activas";
  const [selectedId, setSelectedId] = useState(""); const [menuId, setMenuId] = useState(""); const [deleteTarget, setDeleteTarget] = useState<TrainingRoutine | null>(null); const [page, setPage] = useState(1);
  const pageSize = 10; const pages = Math.max(1, Math.ceil(routines.length / pageSize)); const currentPage = Math.min(page, pages); const visible = useMemo(() => routines.slice((currentPage - 1) * pageSize, currentPage * pageSize), [currentPage, routines]);
  const selected = routines.find((routine) => routine.id === selectedId) ?? null;
  async function confirmDelete() { if (!deleteTarget || busyId) return; const removed = await actions.remove(deleteTarget); if (removed) { setSelectedId(""); setDeleteTarget(null); } }
  if (!ready) return <p className="rounded-2xl border border-zinc-800 bg-zinc-900 p-12 text-center text-zinc-500">Cargando rutinas…</p>;
  if (!routines.length) {
    const emptyMessage = filtered ? "No hay rutinas que coincidan con los filtros." : mode === "plantillas" ? "No hay plantillas que coincidan con los filtros." : routineSection === "activas" ? "No hay rutinas activas." : routineSection === "borradores" ? "No tenés borradores pendientes." : routineSection === "archivadas" ? "No hay rutinas archivadas." : "No hay rutinas que coincidan con los filtros.";
    return <p className="rounded-2xl border border-dashed border-zinc-700 p-12 text-center text-zinc-500">{emptyMessage}</p>;
  }
  return <div data-follow-up={showFollowUp} className={`${management ? managementStyles.panel : ""} routine-management-panel grid min-w-0 gap-3 ${selected ? "xl:grid-cols-[minmax(0,1fr)_340px]" : "grid-cols-1"}`}>
    <section className="min-w-0 overflow-visible">
      <div className="routine-list-desktop-heading hidden grid-cols-[minmax(140px,1.35fr)_minmax(100px,.9fr)_minmax(80px,.7fr)_70px_80px_90px_75px_280px] gap-3 border-b border-zinc-800 px-4 py-3 text-[10px] font-bold uppercase tracking-wider text-zinc-500 lg:grid"><span>{mode === "plantillas" ? "Plantilla" : "Rutina"}</span><span>Cliente</span><span>Objetivo</span><span>Estado</span><span>Volumen</span>{showFollowUp && <><span>{management ? "Último entrenamiento" : "Última sesión"}</span><span>{management ? "Objetivo semanal" : "Progreso"}</span></>}<span className="text-center">Acciones</span></div>
      <div className="space-y-2">{visible.map((routine) => <RoutineRow key={routine.id} management={management} entry={overview?.routines[routine.id]} overviewLoading={overviewLoading} overviewFailed={overviewFailed} routine={routine} mode={mode} selected={selectedId === routine.id} menuOpen={menuId === routine.id} busy={busyId === routine.id} duplicating={duplicatingId === routine.id} select={() => setSelectedId(routine.id)} toggleMenu={() => setMenuId((value) => value === routine.id ? "" : routine.id)} requestDelete={() => { setMenuId(""); setDeleteTarget(routine); }} actions={actions} />)}</div>
      <footer className="flex flex-wrap items-center justify-between gap-3 border-t border-zinc-800 px-4 py-3 text-xs text-zinc-500"><span>Mostrando {(currentPage - 1) * pageSize + 1}–{Math.min(currentPage * pageSize, routines.length)} de {routines.length}</span><div className="flex items-center gap-1"><button type="button" disabled={currentPage === 1} onClick={() => setPage(currentPage - 1)} className="size-9 rounded-lg border border-zinc-800 disabled:opacity-30">‹</button>{Array.from({ length: pages }, (_, index) => index + 1).slice(Math.max(0, currentPage - 3), currentPage + 2).map((value) => <button type="button" key={value} onClick={() => setPage(value)} className={`size-9 rounded-lg border ${value === currentPage ? "border-yellow-400/50 text-yellow-300" : "border-zinc-800"}`}>{value}</button>)}<button type="button" disabled={currentPage === pages} onClick={() => setPage(currentPage + 1)} className="size-9 rounded-lg border border-zinc-800 disabled:opacity-30">›</button></div></footer>
    </section>
    {selected && <div className="hidden xl:block"><div className="sticky top-24"><Preview overviewLoading={overviewLoading} overviewFailed={overviewFailed} management={management} entry={overview?.routines[selected.id]} routine={selected} close={() => setSelectedId("")} tracking={() => actions.openTracking(selected)} /></div></div>}
    {selected && <div className="fixed inset-0 z-[65] overflow-y-auto bg-black/75 pt-16 xl:hidden" onPointerDown={(event) => event.target === event.currentTarget && setSelectedId("")}><div className="ml-auto min-h-full w-full max-w-sm"><Preview routine={selected} close={() => setSelectedId("")} tracking={() => actions.openTracking(selected)} /></div></div>}
    {deleteTarget && <DeleteDialog routine={deleteTarget} busy={busyId === deleteTarget.id} cancel={() => setDeleteTarget(null)} confirm={() => void confirmDelete()} />}
  </div>;
}

function RoutineRow({ management, entry, overviewLoading, overviewFailed, routine, mode, selected, menuOpen, busy, duplicating, select, toggleMenu, requestDelete, actions }: { management: boolean; entry?: RoutineManagementOverview["routines"][string]; overviewLoading: boolean; overviewFailed: boolean; routine: TrainingRoutine; mode: Mode; selected: boolean; menuOpen: boolean; busy: boolean; duplicating: boolean; select: () => void; toggleMenu: () => void; requestDelete: () => void; actions: Actions }) {
  const summary = routine.managementSummary;
  const showFollowUp = !management || routine.status === "activa";
  const lastDate = management ? (entry?.clients.reduce((latest, client) => client.latestSessionDate > latest ? client.latestSessionDate : latest, "") ?? "") : summary?.latestSessionDate ?? "";
  const progress = management ? <RoutineWeeklyProgress entry={entry} loading={overviewLoading} failed={overviewFailed} /> : <Progress routine={routine} />;
  return <article onClick={select} data-selected={selected} className="routine-list-row relative transition">
    <div className="routine-list-desktop min-h-[76px] grid-cols-[minmax(140px,1.35fr)_minmax(100px,.9fr)_minmax(80px,.7fr)_70px_80px_90px_75px_280px] items-center gap-3 px-4 py-3"><Name routine={routine} primary={mode === "asignaciones" ? studentNames(routine) : routine.name} secondary={mode === "asignaciones" ? routine.name : management ? `${routine.days.length} días programados` : `ID: ${routine.id.slice(-10).toUpperCase()}`} /><span className="truncate text-xs text-zinc-300">{mode === "asignaciones" ? routine.name : studentNames(routine)}</span><span className="truncate text-xs text-zinc-400">{routine.objective || "Sin definir"}</span><StatusBadge routine={routine} /><span className="text-xs text-zinc-300">{exerciseCount(routine)} ejercicios<br/><span className="text-zinc-500">{routine.days.length} días</span></span>{showFollowUp && <><span className="text-xs text-zinc-300">{overviewFailed ? "No disponible" : overviewLoading ? "Actualizando…" : showDate(lastDate)}</span>{progress}</>}<VisibleActions variant="desktop" routine={routine} mode={mode} menuOpen={menuOpen} busy={busy} duplicating={duplicating} toggleMenu={toggleMenu} requestDelete={requestDelete} actions={actions} /></div>
    <div className="routine-list-mobile p-4"><div className="flex items-start justify-between gap-3"><Name routine={routine} primary={mode === "asignaciones" ? studentNames(routine) : routine.name} secondary={mode === "asignaciones" ? routine.name : studentNames(routine)} /><StatusBadge routine={routine} /></div><p className="mt-3 flex flex-wrap items-center gap-x-3 gap-y-1 text-xs text-[var(--foreground-muted)]"><span className="inline-flex items-center gap-1"><BmFocusIcon className="size-4" />{routine.objective || "Sin definir"}</span><span className="inline-flex items-center gap-1"><BmCalendarIcon className="size-4" />{routine.days.length} {routine.days.length === 1 ? "día" : "días"}</span><span className="inline-flex items-center gap-1"><BmRoutineIcon className="size-4" />{exerciseCount(routine)} ejercicios</span></p>{showFollowUp && <div className="mt-3 grid grid-cols-2 gap-3 border-t border-[var(--border-soft)] pt-3"><div><p className="text-[10px] text-[var(--foreground-muted)]">{management ? "Último entrenamiento" : "Última sesión"}</p><p className="mt-1 text-xs">{overviewFailed ? "No disponible" : overviewLoading ? "Actualizando…" : management ? showDate(lastDate) : relativeDate(lastDate)}</p></div><div><p className="mb-1 text-[10px] text-[var(--foreground-muted)]">{management ? "Objetivo semanal" : "Métrica"}</p>{progress}</div></div>}<div className="mt-4"><VisibleActions variant="mobile" routine={routine} mode={mode} menuOpen={menuOpen} busy={busy} duplicating={duplicating} toggleMenu={toggleMenu} requestDelete={requestDelete} actions={actions} /></div></div>
  </article>;
}

function Name({ primary, secondary }: { routine: TrainingRoutine; primary: string; secondary: string }) { return <div className="flex min-w-0 items-center gap-3"><span className="routine-list-icon"><BmRoutineIcon className="size-5" /></span><span className="min-w-0"><strong className="block truncate text-sm text-[var(--foreground)]">{primary}</strong><span className="mt-1 block truncate text-[10px] text-[var(--foreground-muted)]">{secondary}</span></span></div>; }

function VisibleActions({ variant, routine, mode, menuOpen, busy, duplicating, toggleMenu, requestDelete, actions }: { variant: "desktop" | "mobile"; routine: TrainingRoutine; mode: Mode; menuOpen: boolean; busy: boolean; duplicating: boolean; toggleMenu: () => void; requestDelete: () => void; actions: Actions }) {
  const isDraft = mode !== "plantillas" && routine.status === "borrador";
  const reusableCompleteClass = mode === "plantillas" && routine.days.length === 1;
  const primaryLabel = mode === "plantillas" ? reusableCompleteClass ? "Usar como base" : "Usar plantilla" : isDraft ? "Continuar editando" : "Abrir plan";
  const primaryAction = mode === "plantillas" ? reusableCompleteClass ? () => actions.useAsBase(routine) : () => actions.useTemplate(routine) : isDraft ? () => actions.edit(routine) : () => actions.openPlan(routine);
  const triggerRef = useRef<HTMLButtonElement>(null);
  const menuRef = useRef<HTMLDivElement>(null);
  const [position, setPosition] = useState<ReturnType<typeof actionMenuPosition> | null>(null);
  const menuId = `routine-actions-${routine.id}-${variant}`;

  useLayoutEffect(() => {
    if (!menuOpen || !triggerRef.current || !menuRef.current) return;
    const anchor = triggerRef.current.getBoundingClientRect();
    if (!anchor.width || !anchor.height) { setPosition(null); return; }
    const menu = menuRef.current;
    setPosition(actionMenuPosition(anchor, { width: menu.getBoundingClientRect().width, height: menu.scrollHeight + 2 }, { width: window.innerWidth, height: window.innerHeight }));
  }, [menuOpen, mode, routine.kind, routine.status]);

  useEffect(() => {
    if (!menuOpen || !position) return;
    const outside = (event: PointerEvent) => {
      const target = event.target;
      if (target instanceof Node && (triggerRef.current?.contains(target) || menuRef.current?.contains(target))) return;
      toggleMenu();
    };
    const scroll = (event: Event) => {
      if (event.target instanceof Node && menuRef.current?.contains(event.target)) return;
      toggleMenu();
    };
    document.addEventListener("pointerdown", outside);
    window.addEventListener("scroll", scroll, true);
    window.addEventListener("resize", toggleMenu);
    return () => {
      document.removeEventListener("pointerdown", outside);
      window.removeEventListener("scroll", scroll, true);
      window.removeEventListener("resize", toggleMenu);
    };
  }, [menuOpen, position, toggleMenu]);

  const menuKeyboard = useMenuNavigation(menuRef, triggerRef, menuOpen, toggleMenu, Boolean(position));
  const closeAndRun = (action: () => void) => () => { toggleMenu(); action(); };
  return <div className={`relative flex items-center justify-end gap-2 ${variant === "mobile" ? "routine-list-mobile-actions" : "routine-list-desktop-actions"}`} onClick={(event) => event.stopPropagation()}>
    <button type="button" data-keyboard-result onClick={primaryAction} className="routine-list-primary inline-flex min-h-9 items-center justify-center gap-1 rounded-lg px-3 text-xs"><BmBookIcon size={16} />{primaryLabel}</button>
    {routine.kind === "assigned" && <button type="button" onClick={() => actions.openTracking(routine)} aria-label="Abrir seguimiento" className="routine-list-icon-action grid size-9 place-items-center rounded-lg">↗</button>}
    <button ref={triggerRef} type="button" aria-haspopup="menu" onKeyDown={event => { if ((event.key === "ArrowDown" || event.key === "ArrowUp") && !menuOpen) { event.preventDefault(); toggleMenu(); } }} onClick={() => { setPosition(null); toggleMenu(); }} aria-label="Más acciones" aria-expanded={menuOpen} aria-controls={menuId} className="grid size-9 place-items-center rounded-lg border border-[var(--border-soft)] text-lg text-[var(--foreground)]">⋮</button>
    {menuOpen && createPortal(<div ref={menuRef} role="menu" aria-label="Acciones de rutina" onKeyDown={menuKeyboard} id={menuId} style={{ top: position?.top ?? 0, left: position?.left ?? 0, width: position?.width ?? 208, maxHeight: position?.maxHeight ?? "calc(100dvh - 16px)", visibility: position ? "visible" : "hidden" }} className="fixed z-[70] w-52 overflow-y-auto overscroll-contain rounded-xl border border-zinc-700 bg-[#171717] p-1 text-left text-xs shadow-2xl theme-popover">
      <MenuItem label={routine.status === "archivada" ? "Editar una copia" : "Editar"} disabled={duplicating} action={closeAndRun(() => routine.status === "archivada" ? actions.editArchived(routine) : actions.edit(routine))} />
      {!reusableCompleteClass && <MenuItem label={duplicating ? "Duplicando…" : "Duplicar"} disabled={duplicating} action={closeAndRun(() => actions.duplicate(routine))} />}
      {routine.kind === "assigned" && <><MenuItem label="Usar como plantilla" action={closeAndRun(() => actions.saveAsTemplate(routine))} />{routine.status !== "archivada" && <MenuItem label="Asignar clientes" action={closeAndRun(() => actions.manageAssignments(routine))} />}</>}
      {actions.exportPdf && <MenuItem label="Exportar PDF" action={closeAndRun(() => actions.exportPdf?.(routine))} />}
      <MenuItem label="Historial de versiones" action={closeAndRun(() => actions.history(routine))} />
      {routine.status === "archivada" ? <MenuItem label="Restaurar" disabled={busy} action={closeAndRun(() => actions.restore(routine))} /> : <MenuItem label="Archivar" disabled={busy} action={closeAndRun(() => actions.archive(routine))} />}
      <div className="my-1 border-t border-zinc-800" />
      <MenuItem label="Eliminar rutina" danger disabled={busy} action={closeAndRun(requestDelete)} />
    </div>, document.body)}
  </div>;
}

function MenuItem({ label, action, disabled = false, danger = false }: { label: string; action: () => void; disabled?: boolean; danger?: boolean }) {
  const Icon = danger ? BmDeleteIcon : label.startsWith("Editar") ? BmEditIcon : label.startsWith("Duplic") ? BmCopyIcon : label.includes("plantilla") ? BmRoutineIcon : label.includes("Historial") ? BmHistoryIcon : (label.includes("clientes") || label.includes("alumnos")) ? BmCalendarIcon : BmHistoryIcon;
  return <button type="button" role="menuitem" disabled={disabled} onClick={action} className={`flex min-h-10 w-full items-center gap-2 rounded-lg px-3 text-left font-semibold disabled:opacity-40 ${danger ? "text-red-300 hover:bg-red-400/10" : "text-[var(--foreground)] hover:bg-[var(--surface-elevated)]"}`}><Icon size={17} />{label}</button>;
}
