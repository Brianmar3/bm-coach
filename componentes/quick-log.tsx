"use client";
import { usePortalTourRetry } from "@/componentes/use-portal-tour-retry";
import { PortalSectionHeading } from "@/componentes/portal-section-heading";
import { StudentPhoto } from "@/componentes/student-photo";
/* eslint-disable @next/next/no-img-element -- Blob URLs are validated uploads */

import { FormEvent, useCallback, useEffect, useMemo, useRef, useState } from "react";
import { OFFLINE_EXERCISES_CHANGED } from "@/lib/offline-classes";
import Link from "next/link";
import { usePathname } from "next/navigation";
import type { QuickLog, QuickLogType } from "@/types/quick-log";
import { normalizeExerciseName } from "@/lib/exercise-name";
import { announceNewAchievements, type CelebrationAchievement } from "@/componentes/achievement-celebration";
import {
  EMPTY_QUICK_LOG_DRAFT,
  exerciseSuggestions,
  normalizeExerciseSearch,
  quickLogPayload,
  quickLogSummary,
  validateQuickLogDraft,
  type ExerciseSuggestion,
  type QuickLogDraft,
  type QuickLogKind,
} from "@/lib/quick-log-flow";
import { BmBarbellIcon, BmBackIcon, BmCheckIcon, BmClipboardIcon, BmDeleteIcon, BmEditIcon, BmFilterIcon, BmPlusIcon, BmProgressIcon, BmSearchIcon } from "@/componentes/icons";

const labels: Record<QuickLogType, { title: string }> = {
  WORKOUT: { title: "Entrenamiento" },
  NOTE: { title: "Nota" },
  PROGRESS: { title: "Progreso" },
  PHOTO: { title: "Foto" },
};

function QuickLogTypeIcon({ type }: { type: QuickLogType }) {
  if (type === "WORKOUT") return <BmCheckIcon size={16} />;
  if (type === "NOTE") return <BmClipboardIcon size={16} />;
  if (type === "PROGRESS") return <BmProgressIcon size={16} />;
  // BM Icons V1 does not include a photo/camera concept yet.
  return <span aria-hidden="true">▣</span>;
}
const today = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

export function QuickNoteButton({ placement }: { placement: "navigation" | "inline" }) {
  const active = usePathname().startsWith("/portal/registro");
  const className = placement === "navigation"
    ? "group relative grid h-14 w-14 aspect-square shrink-0 -translate-y-2 place-items-center self-center justify-self-center rounded-full border border-yellow-400/45 bg-zinc-950 text-xl font-black text-yellow-300 shadow-[0_8px_22px_rgba(250,204,21,.08),0_10px_28px_rgba(0,0,0,.55)] transition-[color,background-color,border-color,transform,box-shadow] duration-150 hover:border-yellow-300/70 hover:bg-yellow-400/[.06] active:-translate-y-1 active:scale-95 active:shadow-[0_0_18px_rgba(250,204,21,.18),0_8px_20px_rgba(0,0,0,.5)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300 focus-visible:ring-offset-2 focus-visible:ring-offset-black"
    : "inline-flex min-h-11 shrink-0 items-center justify-center gap-1.5 rounded-xl border border-yellow-400/30 bg-yellow-400/[.05] px-3 text-xs font-black text-yellow-300 transition hover:border-yellow-400/50 hover:bg-yellow-400/[.09] active:scale-[.98] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300";
  return <Link data-portal-tour="quick-button" aria-current={active ? "page" : undefined} data-active={active || undefined} href="/portal/registro?new=1" onClick={(event) => {
    if (event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
    if (window.location.pathname === "/portal/registro") {
      event.preventDefault();
      window.dispatchEvent(new Event("quick-log:create"));
    }
  }} aria-label="Abrir registro rápido" className={`${className} ${active ? "ring-2 ring-yellow-400 bg-yellow-400/10" : ""}`}><BmPlusIcon size={placement === "navigation" ? 24 : 16} /><span className={placement === "navigation" ? "sr-only" : ""}>Registro rápido</span></Link>;
}

const KIND_LABEL: Record<QuickLogKind, string> = { strength: "Ejercicio de fuerza", time: "Tiempo", rounds: "Vueltas", amrap: "AMRAP", emom: "EMOM", cardio: "Cardio", intervals: "Intervalos", note: "Nota libre" };

function GuidedQuickLogForm({ close, saved }: { close: () => void; saved: (keepOpen: boolean) => void | Promise<void> }) {
  const [typesOpen, setTypesOpen] = useState(false);
  const [draft, setDraft] = useState<QuickLogDraft>({ ...EMPTY_QUICK_LOG_DRAFT, kind: "strength" });
  const [options, setOptions] = useState<Array<ExerciseSuggestion & { reference?: { load: number | null; unit: string; sets: number | null; repetitions: number | null } | null }>>([]);
  const [suggestionRevision, setSuggestionRevision] = useState(0);
  const [advanced, setAdvanced] = useState(false);
  const [circuitDetails, setCircuitDetails] = useState(false);
  const [suggestionsOpen, setSuggestionsOpen] = useState(false);
  const inputRef = useRef<HTMLInputElement | null>(null);
  const [selectedExerciseKey, setSelectedExerciseKey] = useState<string | null>(null);
  const [errors, setErrors] = useState<Partial<Record<keyof QuickLogDraft, string>>>({});
  const [error, setError] = useState("");
  const [saving, setSaving] = useState(false);
  const savingLock = useRef(false);
  const requestKey = useRef("");
  const suggestions = useMemo(() => draft.exercise.trim() ? exerciseSuggestions(options, draft.exercise) : [], [draft.exercise, options]);
  const recentExercises = options.filter((option) => option.recent).slice(0, 5);
  const reference = options.find((option) => normalizeExerciseSearch(option.name) === normalizeExerciseSearch(draft.exercise))?.reference;
  const isCircuit = ["time", "rounds", "amrap", "emom"].includes(draft.kind ?? "");
  const exactSuggestion = suggestions.some((option) => normalizeExerciseSearch(option.name) === normalizeExerciseSearch(draft.exercise));
  const set = <K extends keyof QuickLogDraft>(key: K, value: QuickLogDraft[K]) => { setDraft((current) => ({ ...current, [key]: value })); setErrors((current) => ({ ...current, [key]: undefined })); };

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/portal/quick-logs/exercises", { cache: "no-store", signal: controller.signal })
      .then(async (response) => { const body = await response.json() as { options?: typeof options }; if (response.ok) setOptions(body.options ?? []); })
      .catch(() => undefined);
    return () => controller.abort();
  }, [suggestionRevision]);

  function chooseKind(kind: QuickLogKind) {
    set("kind", kind);
    setErrors({});
    setError("");
    setTypesOpen(false);
  }

  async function save(addAnother: boolean) {
    if (savingLock.current) return;
    const validation = validateQuickLogDraft(draft);
    if (Object.keys(validation).length) { setErrors(validation); return; }
    savingLock.current = true;
    setSaving(true);
    setError("");
    try {
      const form = new FormData();
      for (const [key, value] of Object.entries(quickLogPayload(draft, today()))) form.set(key, value);
      if (!requestKey.current) requestKey.current = window.crypto.randomUUID();
      form.set("idempotencyKey", requestKey.current);
      const response = await fetch("/api/portal/quick-logs", { method: "POST", body: form });
      const body = await response.json() as { error?: string; newAchievements?: CelebrationAchievement[] };
      if (!response.ok) throw new Error(body.error ?? "No se pudo guardar el registro.");
      announceNewAchievements(body.newAchievements);
      await saved(addAnother);
      if (addAnother) {
        setTypesOpen(false);
        setDraft({ ...EMPTY_QUICK_LOG_DRAFT, kind: "strength" });
        setAdvanced(false);
        setCircuitDetails(false);
        setSuggestionsOpen(false);
        setSelectedExerciseKey(null);
        setSuggestionRevision((revision) => revision + 1);
        setErrors({});
        requestKey.current = "";
      } else close();
    } catch (reason) {
      setError(reason instanceof Error ? reason.message : "No se pudo guardar el registro.");
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  }

  const fieldError = (key: keyof QuickLogDraft) => errors[key] ? <span className="mt-1 block text-xs text-red-300">{errors[key]}</span> : null;
  const numberInput = (key: keyof QuickLogDraft, placeholder: string, optional = false) => <><input type="number" min="0" inputMode="numeric" value={String(draft[key] ?? "")} onChange={(event) => set(key, event.target.value as never)} placeholder={placeholder} className="input min-h-12" />{optional ? null : fieldError(key)}</>;

  return <form onSubmit={(event) => { event.preventDefault(); void save(false); }} className="quick-log-create mt-5 [&_label]:min-w-0 [&_label]:text-xs sm:[&_label]:text-sm [&_input]:min-w-0 overflow-hidden rounded-3xl border border-yellow-400/15 bg-[#111] shadow-[0_18px_48px_rgba(0,0,0,.45)]">
    <header className="flex items-start gap-3 border-b border-zinc-800 p-4"><button type="button" onClick={close} disabled={saving} className="grid h-11 w-11 shrink-0 place-items-center rounded-xl border border-zinc-800 bg-zinc-950/70 text-zinc-300 transition hover:border-yellow-400/30 hover:text-yellow-300 active:scale-95 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-300" aria-label="Volver"><BmBackIcon size={22} /></button><div className="min-w-0 pt-0.5"><p className="text-[10px] font-bold uppercase tracking-[.18em] text-yellow-400">Registro rápido</p><h2 className="mt-0.5 text-lg font-black leading-tight sm:text-xl">{isCircuit ? "Circuito o desafío" : KIND_LABEL[draft.kind ?? "strength"]}</h2></div></header>
    <div className="space-y-4 p-4">
      {error && <p role="alert" className="rounded-xl bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}
      {isCircuit && <fieldset><legend className="text-sm font-semibold">Tipo de resultado</legend><div className="mt-2 flex flex-wrap gap-2">{([ ["time", "Tiempo"], ["rounds", "Vueltas"], ["amrap", "AMRAP / EMOM"] ] as const).map(([kind, label]) => <button type="button" key={kind} disabled={saving} aria-pressed={kind === draft.kind || (kind === "amrap" && draft.kind === "emom")} onClick={() => chooseKind(kind)} className="min-h-11 rounded-xl border border-zinc-800 px-3 text-sm aria-pressed:border-yellow-400/50 aria-pressed:bg-yellow-400/10 aria-pressed:text-yellow-300">{label}</button>)}</div>{(draft.kind === "amrap" || draft.kind === "emom") && <div className="mt-2 flex gap-2">{(["amrap", "emom"] as const).map((kind) => <button key={kind} type="button" disabled={saving} aria-pressed={draft.kind === kind} onClick={() => chooseKind(kind)} className="min-h-11 rounded-xl border border-zinc-800 px-3 text-sm aria-pressed:border-yellow-400/50 aria-pressed:text-yellow-300">{kind.toUpperCase()}</button>)}</div>}</fieldset>}
      {draft.kind === "strength" && <div className="space-y-4"><Field label="¿Qué ejercicio hiciste?"><div className="relative"><input ref={inputRef} aria-label="¿Qué ejercicio hiciste?" autoFocus value={draft.exercise} onFocus={() => setSuggestionsOpen(true)} onChange={(event) => { const value = event.target.value; set("exercise", value); setSuggestionsOpen(true); const normalized = normalizeExerciseSearch(value); if (selectedExerciseKey && normalized !== selectedExerciseKey) setSelectedExerciseKey(null); }} maxLength={120} autoComplete="off" placeholder="Empezá a escribir" className="input min-h-12" />{fieldError("exercise")}{draft.exercise.trim() && suggestionsOpen && <div className="mt-2 overflow-hidden rounded-xl border border-zinc-800 bg-zinc-950">{suggestions.map((option) => <button key={normalizeExerciseName(option.name)} type="button" onClick={() => { set("exercise", option.name); setSelectedExerciseKey(normalizeExerciseSearch(option.name)); setSuggestionsOpen(false); inputRef.current?.focus(); }} className="flex min-h-12 w-full items-center justify-between gap-3 border-b border-zinc-800 px-3 text-left text-sm last:border-0"><strong>{option.name}</strong>{option.muscleGroup && <span className="text-xs text-zinc-500">{option.muscleGroup}</span>}</button>)}{!exactSuggestion && <button type="button" onClick={() => { set("exercise", draft.exercise.trim()); setSelectedExerciseKey(null); setSuggestionsOpen(false); inputRef.current?.focus(); }} className="min-h-11 w-full px-3 text-left text-sm font-semibold text-yellow-300">Usar “{draft.exercise.trim()}”</button>}</div>}</div></Field>{!draft.exercise.trim() && recentExercises.length > 0 && <div><p className="text-xs text-zinc-400">Recientes</p><div className="mt-1 flex flex-wrap gap-2">{recentExercises.map((option) => <button key={normalizeExerciseName(option.name)} type="button" onClick={() => { set("exercise", option.name); setSelectedExerciseKey(normalizeExerciseSearch(option.name)); setSuggestionsOpen(false); }} className="min-h-11 max-w-full rounded-xl border border-zinc-800 px-3 text-left text-sm break-words hover:border-yellow-400/40">{option.name}</button>)}</div></div>}{reference && <p className="text-xs text-zinc-400">Última: {[reference.load === null ? null : reference.load.toLocaleString("es-AR") + " " + reference.unit, reference.sets && reference.repetitions ? reference.sets + " × " + reference.repetitions : null].filter(Boolean).join(" · ") || "Sin carga registrada"}</p>}<div className="grid grid-cols-3 gap-2"><Field label="Peso (kg)"><input type="number" min="0" step="0.01" inputMode="decimal" value={draft.weight} onChange={(event) => set("weight", event.target.value)} placeholder="Opcional" className="input min-h-12" />{fieldError("weight")}</Field><Field label="Repeticiones">{numberInput("repetitions", "8")}</Field><Field label="Series">{numberInput("sets", "4")}</Field></div><button type="button" onClick={() => setAdvanced((value) => !value)} aria-expanded={advanced} className="min-h-11 text-sm font-bold text-yellow-300">{advanced ? "Ocultar detalles" : "Agregar más detalles"}</button>{advanced && <div className="grid gap-3 rounded-xl border border-zinc-800 p-3 sm:grid-cols-2"><Field label="Esfuerzo"><div className="flex gap-2"><select value={draft.effortType} onChange={(event) => set("effortType", event.target.value as "RIR" | "RPE")} className="input w-24"><option>RPE</option><option>RIR</option></select><input type="number" min="0" max="10" step="0.5" value={draft.effort} onChange={(event) => set("effort", event.target.value)} className="input min-w-0 flex-1" /></div></Field><Field label="Descanso (segundos)">{numberInput("restSeconds", "90", true)}</Field><Field label="Observación" wide><textarea value={draft.note} onChange={(event) => set("note", event.target.value)} rows={2} className="input resize-none" /></Field></div>}</div>}
      {draft.kind === "time" && <div className="space-y-4"><TextField label="Nombre del circuito o desafío" value={draft.title} setValue={(value) => set("title", value)} error={errors.title} /><TextField label="Tiempo final" value={draft.finalTime} setValue={(value) => set("finalTime", value)} error={errors.finalTime} placeholder="12:45" inputMode="numeric" /><TextArea label="Observación opcional" value={draft.note} setValue={(value) => set("note", value)} /></div>}
      {draft.kind === "rounds" && <div className="space-y-4"><TextField label="Nombre del circuito" value={draft.title} setValue={(value) => set("title", value)} error={errors.title} /><div className="grid grid-cols-2 gap-3"><Field label="Vueltas completadas">{numberInput("rounds", "5")}</Field><Field label="Repeticiones adicionales">{numberInput("extraRepetitions", "8", true)}</Field></div><Field label="Duración opcional (min)">{numberInput("durationMinutes", "15", true)}</Field></div>}
      {draft.kind === "amrap" && <div className="space-y-4"><TextField label="Nombre del circuito" value={draft.title} setValue={(value) => set("title", value)} error={errors.title} /><div className="grid grid-cols-3 gap-2"><Field label="Duración">{numberInput("durationMinutes", "12")}</Field><Field label="Vueltas">{numberInput("rounds", "5")}</Field><Field label="Reps. extra">{numberInput("extraRepetitions", "8", true)}</Field></div></div>}
      {draft.kind === "emom" && <div className="space-y-4"><TextField label="Nombre del circuito" value={draft.title} setValue={(value) => set("title", value)} /><div className="grid grid-cols-2 gap-3"><Field label="Duración total (min)">{numberInput("durationMinutes", "10")}</Field><Field label="Minutos completados">{numberInput("completedMinutes", "10")}</Field></div></div>}
      {["time", "rounds", "amrap", "emom"].includes(draft.kind ?? "") && <div><button type="button" onClick={() => setCircuitDetails((value) => !value)} className="text-sm font-bold text-yellow-300">{circuitDetails ? "Ocultar ejercicios" : "Agregar ejercicios del circuito"}</button>{circuitDetails && <TextArea label="Ejercicios del circuito" value={draft.circuitExercises} setValue={(value) => set("circuitExercises", value)} />}</div>}
      {draft.kind === "cardio" && <div className="space-y-4"><TextField label="Actividad" value={draft.activity} setValue={(value) => set("activity", value)} error={errors.activity} placeholder="Caminata" /><div className="grid grid-cols-2 gap-3"><Field label="Duración (min)">{numberInput("durationMinutes", "35")}</Field><Field label="Distancia opcional (km)"><input type="number" min="0" step="0.01" inputMode="decimal" value={draft.distance} onChange={(event) => set("distance", event.target.value)} className="input min-h-12" /></Field></div></div>}
      {draft.kind === "intervals" && <div className="space-y-4"><TextField label="Actividad" value={draft.activity} setValue={(value) => set("activity", value)} error={errors.activity} /><div className="grid grid-cols-3 gap-2"><Field label="Rondas">{numberInput("rounds", "8")}</Field><Field label="Trabajo (s)">{numberInput("workSeconds", "30")}</Field><Field label="Descanso (s)">{numberInput("restSeconds", "30")}</Field></div></div>}
      {draft.kind === "note" && <TextArea label="¿Qué querés anotar?" value={draft.note} setValue={(value) => set("note", value)} error={errors.note} />}
      <div>
        <button type="button" disabled={saving} aria-expanded={typesOpen} onClick={() => setTypesOpen((open) => !open)} className="min-h-11 text-sm font-semibold text-zinc-400 hover:text-yellow-300">Otro tipo de registro</button>
        {typesOpen && <div className="flex flex-wrap gap-2" aria-label="Tipos de registro">{([
          ["strength", "Ejercicio de fuerza"], ["time", "Circuito / desafío"], ["cardio", "Cardio"], ["intervals", "Intervalos"], ["note", "Nota libre"],
        ] as const).filter(([kind]) => kind !== draft.kind && !(kind === "time" && isCircuit)).map(([kind, label]) => <button key={kind} type="button" onClick={() => chooseKind(kind)} className="min-h-11 rounded-xl border border-zinc-800 px-3 text-sm hover:border-yellow-400/40">{label}</button>)}</div>}
      </div>
    </div>
    {draft.kind && <footer className="border-t border-zinc-800 p-3"><button type="submit" disabled={saving} className="min-h-12 w-full rounded-xl bg-yellow-400 px-4 font-black text-zinc-950 disabled:opacity-50">{saving ? "Guardando…" : "Guardar"}</button><div className="mt-2 flex items-center justify-between gap-3"><button type="button" disabled={saving} onClick={() => void save(true)} className="min-h-10 text-sm font-semibold text-yellow-300 disabled:opacity-50">Guardar y agregar otro</button><button type="button" disabled={saving} onClick={close} className="min-h-10 text-sm text-zinc-500 disabled:opacity-50">Cancelar</button></div></footer>}
  </form>;
}

function TextField({ label, value, setValue, error, placeholder, inputMode }: { label: string; value: string; setValue: (value: string) => void; error?: string; placeholder?: string; inputMode?: "text" | "numeric" }) { return <Field label={label}><input value={value} onChange={(event) => setValue(event.target.value)} placeholder={placeholder} inputMode={inputMode} className="input min-h-12" />{error && <span className="mt-1 block text-xs text-red-300">{error}</span>}</Field>; }
function TextArea({ label, value, setValue, error }: { label: string; value: string; setValue: (value: string) => void; error?: string }) { return <Field label={label}><textarea value={value} onChange={(event) => setValue(event.target.value)} rows={3} maxLength={1000} className="input resize-none" />{error && <span className="mt-1 block text-xs text-red-300">{error}</span>}</Field>; }

export function QuickLogHistory({ startCreating = false }: { startCreating?: boolean }) {
  const [logs, setLogs] = useState<QuickLog[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [type, setType] = useState<QuickLogType | "">("");
  const [query, setQuery] = useState("");
  const [from, setFrom] = useState("");
  const [to, setTo] = useState("");
  const [creating, setCreating] = useState(startCreating);

  useEffect(() => {
    const open = () => setCreating(true);
    window.addEventListener("quick-log:create", open);
    return () => window.removeEventListener("quick-log:create", open);
  }, []);
  const [editing, setEditing] = useState<QuickLog | null>(null);
  const [view, setView] = useState<"chronological" | "exercises">("chronological");
  useEffect(() => {
    const preview = () => {
      if (document.documentElement.dataset.portalTour !== "active") return;
      const step = document.documentElement.dataset.portalTourStep;
      if (step === "loads") setView(document.documentElement.dataset.portalTourPreview === "loads" ? "exercises" : "chronological");
      else if (step === "records" || step === "record-history") setView("chronological");
    };
    const timer = window.setTimeout(preview, 0);
    window.addEventListener("arez:tour:target", preview);
    return () => { window.clearTimeout(timer); window.removeEventListener("arez:tour:target", preview); };
  }, []);
  const [selectedExercise, setSelectedExercise] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    const params = new URLSearchParams(); if (type) params.set("type", type); if (query.trim()) params.set("query", query.trim()); if (from) params.set("from", from); if (to) params.set("to", to);
    try { const response = await fetch(`/api/portal/quick-logs?${params}`, { cache: "no-store" }); const body = await response.json() as { logs?: QuickLog[]; error?: string }; if (!response.ok) throw new Error(body.error); setLogs(body.logs ?? []); }
    catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudieron cargar los registros."); }
    finally { setLoading(false); }
  }, [from, query, to, type]);
  usePortalTourRetry(() => { void load(); });
  useEffect(() => { const timeout = window.setTimeout(load, 250); return () => window.clearTimeout(timeout); }, [load]);
  useEffect(() => {
    if (loading || !window.location.hash.startsWith("#registro-")) return;
    window.setTimeout(() => document.querySelector(window.location.hash)?.scrollIntoView({ behavior: "smooth", block: "center" }), 80);
  }, [loading, logs]);
  const exerciseGroups = useMemo(() => {
    const groups = new Map<string, QuickLog[]>();
    for (const log of logs) {
      if (log.type !== "PROGRESS" || log.metricType !== "carga" || !log.exerciseName.trim()) continue;
      const key = log.exerciseKey || normalizeExerciseName(log.exerciseName);
      groups.set(key, [...(groups.get(key) ?? []), log]);
    }
    return [...groups.entries()].map(([key, items]) => ({
      key,
      name: items[0].exerciseName,
      logs: items,
      latest: items[0],
      maximum: Math.max(...items.map((item) => item.currentValue ?? 0)),
    })).sort((left, right) => right.latest.createdAt.localeCompare(left.latest.createdAt));
  }, [logs]);
  const distinctExercises = useMemo(() => new Set(logs.map((log) => log.exerciseKey || normalizeExerciseName(log.exerciseName)).filter(Boolean)).size, [logs]);
  async function remove(log: QuickLog) {
    if (!window.confirm(`¿Eliminar “${log.title || labels[log.type].title}”? Esta acción no se puede deshacer.`)) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/portal/quick-logs/${log.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: "{}" });
      const body = await response.json() as { error?: string; message?: string }; if (!response.ok) { setError(body.error ?? "No se pudo eliminar."); return; }
      window.dispatchEvent(new Event(OFFLINE_EXERCISES_CHANGED));
      setNotice(body.message ?? "Registro eliminado correctamente."); await load();
    } catch {
      setError("No se pudo confirmar la eliminación. Revisá tu conexión y actualizá los registros antes de reintentar.");
    }
  }
  async function removePhoto(log: QuickLog, photoId: string) {
    if (!window.confirm("¿Eliminar esta foto del registro?")) return;
    setError("");
    setNotice("");
    try {
      const response = await fetch(`/api/portal/quick-logs/${log.id}`, { method: "DELETE", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ photoId }) });
      const body = await response.json() as { error?: string; message?: string }; if (!response.ok) { setError(body.error ?? "No se pudo eliminar la foto."); return; }
      setNotice(body.message ?? "Foto eliminada correctamente."); await load();
    } catch {
      setError("No se pudo confirmar la eliminación de la foto. Revisá tu conexión y actualizá los registros antes de reintentar.");
    }
  }
  return <div><div className="portal-home-class-row"><PortalSectionHeading icon={BmBarbellIcon} kicker="Registro personal" title="Mis registros" subtitle={`${logs.length} ${logs.length === 1 ? "registro" : "registros"} · ${distinctExercises} ${distinctExercises === 1 ? "ejercicio" : "ejercicios"}`} />{!creating && <button data-portal-tour={!loading && !error ? "records" : undefined} onClick={() => setCreating(true)} className="mt-4 inline-flex min-h-11 items-center gap-2 rounded-xl bg-gradient-to-r from-amber-400 to-yellow-300 px-4 py-2.5 text-sm font-black text-zinc-950 shadow-[0_10px_28px_rgba(250,204,21,.14)] transition active:scale-[.98]"><BmPlusIcon size={17} />Nuevo registro</button>}</div>
    {error && <p role="alert" className="mt-4 rounded-xl bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}{notice && <p role="status" className="mt-4 rounded-xl bg-emerald-400/10 p-3 text-sm text-emerald-200">{notice}</p>}
    {creating ? <GuidedQuickLogForm close={() => setCreating(false)} saved={async () => { window.dispatchEvent(new Event(OFFLINE_EXERCISES_CHANGED)); setNotice("Registro guardado correctamente."); await load(); }} /> : <>
    <div className="portal-home-class-row mt-5 grid grid-cols-2 rounded-xl border border-zinc-800 bg-zinc-950 p-1" style={{ animationDelay: "65ms" }} data-portal-tour="record-history" role="tablist" aria-label="Vista de registros"><button type="button" role="tab" aria-selected={view === "chronological"} onClick={() => setView("chronological")} className={`min-h-10 rounded-lg border text-sm font-semibold transition ${view === "chronological" ? "border-yellow-400/55 bg-yellow-400/[.08] text-yellow-300" : "border-transparent text-zinc-400"}`}>Cronológico</button><button data-portal-tour="loads-access" type="button" role="tab" aria-selected={view === "exercises"} onClick={() => setView("exercises")} className={`min-h-10 rounded-lg border text-sm font-semibold transition ${view === "exercises" ? "border-yellow-400/55 bg-yellow-400/[.08] text-yellow-300" : "border-transparent text-zinc-400"}`}>Por ejercicio</button></div>
    <section className="portal-record-filters portal-home-class-row mt-3 rounded-2xl border border-zinc-800 bg-zinc-900/80 p-3" style={{ animationDelay: "130ms" }}><div className="flex gap-2"><label className="flex min-h-11 min-w-0 flex-1 items-center gap-2 rounded-xl border border-zinc-700 bg-zinc-950 px-3 text-zinc-500 focus-within:border-yellow-400"><BmSearchIcon size={18} className="shrink-0" /><input value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Buscar en mis registros" className="min-w-0 flex-1 bg-transparent text-sm text-zinc-100 outline-none" /></label><span className="grid size-11 shrink-0 place-items-center rounded-xl border border-zinc-700 bg-zinc-950 text-zinc-400"><BmFilterIcon size={18} /></span></div><div className="mt-2 grid grid-cols-1 gap-2 min-[390px]:grid-cols-3"><select value={type} onChange={(event) => setType(event.target.value as QuickLogType | "")} className="min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs"><option value="">Todos los tipos</option>{(Object.keys(labels) as QuickLogType[]).map((value) => <option key={value} value={value}>{labels[value].title}</option>)}</select><input type="date" value={from} onChange={(event) => setFrom(event.target.value)} aria-label="Desde" className="min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs" /><input type="date" value={to} onChange={(event) => setTo(event.target.value)} aria-label="Hasta" className="min-w-0 rounded-lg border border-zinc-700 bg-zinc-950 px-2 py-2 text-xs" /></div></section>
    <div className="mt-4 space-y-3">{loading ? <p className="rounded-xl bg-zinc-900 p-8 text-center text-zinc-500">Cargando registros…</p> : view === "chronological" ? logs.length ? logs.map((log, index) => <QuickLogCard key={log.id} log={log} index={index} edit={() => setEditing(log)} remove={() => remove(log)} removePhoto={(photoId) => removePhoto(log, photoId)} />) : <p className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-zinc-500">Todavía no hay registros personales.</p> : exerciseGroups.length ? exerciseGroups.map((group) => <section key={group.key} className="portal-record-group portal-home-class-row rounded-2xl border border-yellow-400/10 bg-gradient-to-br from-zinc-900 to-[#0b0b0b] p-4"><div className="flex flex-wrap items-start justify-between gap-3"><div><h2 className="font-bold text-zinc-100">{group.name}</h2><p className="mt-1 text-xs text-zinc-500">{group.logs.length} registro{group.logs.length === 1 ? "" : "s"} · Último: {new Date(`${group.latest.date}T12:00:00`).toLocaleDateString("es-AR")}</p></div><button type="button" onClick={() => setSelectedExercise((value) => value === group.key ? "" : group.key)} className="min-h-10 rounded-lg border border-yellow-400/20 px-3 text-xs font-bold text-yellow-300">{selectedExercise === group.key ? "Ocultar historial" : "Ver historial"}</button></div><div data-portal-tour="loads" className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4"><Metric label="Última carga" value={group.latest.currentValue === null ? "Sin carga" : `${group.latest.currentValue.toLocaleString("es-AR")} ${group.latest.unit || "kg"}`} /><Metric label="Máxima histórica" value={`${group.maximum.toLocaleString("es-AR")} ${group.latest.unit || "kg"}`} /><Metric label="Último trabajo" value={group.latest.sets !== null && group.latest.repetitions !== null ? `${group.latest.sets} × ${group.latest.repetitions}` : "Sin datos"} /><Metric label="Última fecha" value={new Date(`${group.latest.date}T12:00:00`).toLocaleDateString("es-AR")} /></div>{selectedExercise === group.key && <div className="mt-4 space-y-3 border-t border-zinc-800 pt-4">{group.logs.map((log, index) => <QuickLogCard key={log.id} log={log} index={index} edit={() => setEditing(log)} remove={() => remove(log)} removePhoto={(photoId) => removePhoto(log, photoId)} />)}</div>}</section>) : <p data-portal-tour="loads" className="rounded-xl border border-dashed border-zinc-800 p-8 text-center text-zinc-500">Todavía no hay ejercicios registrados.</p>}</div>
    </>}
    {editing && <QuickLogForm type={editing.type} initial={editing} close={() => setEditing(null)} saved={async () => { window.dispatchEvent(new Event(OFFLINE_EXERCISES_CHANGED)); setEditing(null); setNotice("Registro actualizado correctamente."); await load(); }} />}
  </div>;
}

function Metric({ label, value }: { label: string; value: string }) {
  return <div className="min-w-0 rounded-xl bg-black/55 p-3"><p className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</p><p className="mt-1 break-words text-sm font-semibold text-zinc-200">{value}</p></div>;
}

function QuickLogCard({ log, index, edit, remove, removePhoto }: { log: QuickLog; index: number; edit: () => void; remove: () => void; removePhoto: (photoId: string) => void }) {
  const strength = log.type === "PROGRESS" && log.metricType === "carga" && log.sets !== null && log.repetitions !== null;
  const difference = strength && log.previousValue !== null && log.currentValue !== null ? log.currentValue - log.previousValue : null;
  const summary = quickLogSummary(log);
  const createdAt = new Date(log.createdAt);
  const time = Number.isNaN(createdAt.getTime()) ? "" : createdAt.toLocaleTimeString("es-AR", { hour: "2-digit", minute: "2-digit" });
  const title = strength ? log.exerciseName : (log.title || labels[log.type].title);
  return <article id={`registro-${log.id}`} className="portal-home-class-row min-w-0 scroll-mt-24 overflow-hidden rounded-2xl border border-yellow-400/15 bg-[radial-gradient(circle_at_top_right,rgba(250,204,21,.08),transparent_34%),linear-gradient(145deg,#171717,#0a0a0a)] p-4 shadow-[0_12px_34px_rgba(0,0,0,.24)]" style={{ animationDelay: `${Math.min(index, 8) * 65 + 195}ms` }}><div className="flex items-start justify-between gap-3"><div className="flex min-w-0 gap-3"><span className="grid size-10 shrink-0 place-items-center rounded-xl border border-yellow-400/25 bg-yellow-400/[.07] text-yellow-300"><QuickLogTypeIcon type={log.type} /></span><div className="min-w-0"><h2 className="line-clamp-2 break-words font-black text-zinc-100">{title}</h2><p className="mt-1 text-xs text-zinc-500">{new Date(`${log.date}T12:00:00`).toLocaleDateString("es-AR")}{time ? ` · ${time}` : ""}</p></div></div><div className="flex shrink-0 gap-2 text-[11px]"><button onClick={edit} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-1.5 text-yellow-300 focus:outline-none focus:ring-2 focus:ring-yellow-300"><BmEditIcon size={14} />Editar</button><button onClick={remove} className="inline-flex min-h-9 items-center gap-1 rounded-lg px-1.5 text-red-300 focus:outline-none focus:ring-2 focus:ring-red-300"><BmDeleteIcon size={14} />Eliminar</button></div></div>
    {strength && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-3"><div className="rounded-xl border border-white/[.06] bg-black/55 p-3"><p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Series × reps</p><p className="mt-1 font-black text-zinc-100">{log.sets} × {log.repetitions}</p></div><div className="rounded-xl border border-white/[.06] bg-black/55 p-3"><p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Carga</p><p className="mt-1 font-black text-yellow-300">{log.currentValue === null ? "Peso corporal" : `${log.currentValue.toLocaleString("es-AR")} ${log.unit || "kg"}`}</p></div><div className="col-span-2 rounded-xl border border-white/[.06] bg-black/55 p-3 sm:col-span-1"><p className="text-[9px] font-bold uppercase tracking-wide text-zinc-500">Registro anterior</p><p className="mt-1 text-sm">{log.previousValue === null ? "Sin carga anterior" : `${log.previousSets ?? "—"} × ${log.previousRepetitions ?? "—"} · ${log.previousValue.toLocaleString("es-AR")} ${log.unit || "kg"}`}{difference !== null && <span className="ml-2 text-zinc-500">{difference === 0 ? "Sin cambios" : `${difference > 0 ? "+" : ""}${difference.toLocaleString("es-AR")} ${log.unit || "kg"}`}</span>}</p></div></div>}
    {log.achievements.length > 0 && <div className="mt-3 flex flex-wrap gap-2">{log.achievements.map((achievement) => <span key={achievement.id} className="rounded-full border border-yellow-400/20 bg-yellow-400/[.06] px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-yellow-200">{achievement.type === "FIRST_MARK" ? "Primera marca" : achievement.type === "MAX_LOAD" ? "Nueva carga máxima" : achievement.type === "REPETITION_PR" ? "Récord de repeticiones" : `${achievement.recordCount} registros`}</span>)}</div>}{log.content && log.content !== summary && <p className="mt-3 whitespace-pre-wrap break-words text-sm text-zinc-300">{log.content}</p>}{log.feedback && <div className="mt-3 rounded-xl border border-yellow-400/15 bg-yellow-400/[.04] p-3"><p className="text-[10px] font-bold uppercase tracking-wider text-yellow-400">Devolución de {log.feedback.trainerName}</p><p className="mt-1 text-sm text-zinc-200">{log.feedback.text}</p><p className="mt-2 text-[10px] text-zinc-500">{new Date(log.feedback.updatedAt).toLocaleString("es-AR")}</p></div>}{log.mood && <p className="mt-2 text-xs text-zinc-500">Sensación: {log.mood}</p>}{log.hasPain && <p className="mt-2 rounded-lg bg-red-400/10 p-2 text-xs text-red-200">Molestia: {log.painDetails || "Sin detalle"}</p>}{log.photos.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{log.photos.map((photo) => <div key={photo.id} className="relative min-w-0 overflow-hidden rounded-xl bg-black"><a href={photo.blobUrl} target="_blank" rel="noreferrer" aria-label="Abrir fotografía en tamaño completo" className="group block focus:outline-none focus:ring-2 focus:ring-yellow-300"><StudentPhoto src={photo.blobUrl} alt="Foto adjunta al registro" loading="lazy" className="aspect-square w-full object-cover transition group-hover:opacity-80" /><span className="absolute inset-x-1 bottom-1 rounded bg-black/75 px-2 py-1 text-center text-[10px] text-zinc-200">Ver completa</span></a><button onClick={() => removePhoto(photo.id)} aria-label="Eliminar foto" className="absolute right-1 top-1 rounded-full bg-black/85 px-2 py-1 text-xs text-red-200 focus:outline-none focus:ring-2 focus:ring-red-300">×</button></div>)}</div>}</article>;
}

function QuickLogForm({ type, initial, close, saved }: { type: QuickLogType; initial?: QuickLog; close: () => void; saved: () => void | Promise<void> }) {
  const [form, setForm] = useState({ title: initial?.title ?? "", content: initial?.content ?? "", category: initial?.category ?? "", date: initial?.date ?? today(), durationMinutes: initial?.durationMinutes?.toString() ?? "", exerciseName: initial?.exerciseName ?? "", metricType: initial?.metricType ?? "peso", previousValue: initial?.previousValue?.toString() ?? "", currentValue: initial?.currentValue?.toString() ?? "", unit: initial?.unit ?? "kg", mood: initial?.mood ?? "", hasPain: initial?.hasPain ?? false, painDetails: initial?.painDetails ?? "" });
  const [files, setFiles] = useState<File[]>([]); const [error, setError] = useState(""); const [saving, setSaving] = useState(false); const fileInput = useRef<HTMLInputElement>(null); const requestKey = useRef("");
  const previews = useMemo(() => files.map((file) => URL.createObjectURL(file)), [files]);
  useEffect(() => () => previews.forEach(URL.revokeObjectURL), [previews]);
  const set = (key: keyof typeof form, value: string | boolean) => setForm((current) => ({ ...current, [key]: value }));
  async function submit(event: FormEvent) {
    event.preventDefault(); setSaving(true); setError("");
    try {
      const response = initial ? await fetch(`/api/portal/quick-logs/${initial.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, type }) }) : await fetch("/api/portal/quick-logs", { method: "POST", body: (() => { const body = new FormData(); body.set("type", type); if (!requestKey.current) requestKey.current = window.crypto.randomUUID(); body.set("idempotencyKey", requestKey.current); Object.entries(form).forEach(([key, value]) => body.set(key, String(value))); files.forEach((file) => body.append("photos", file)); return body; })() });
      const body = await response.json() as { error?: string; newAchievements?: CelebrationAchievement[] }; if (!response.ok) throw new Error(body.error ?? "No se pudo guardar."); announceNewAchievements(body.newAchievements); await saved();
    } catch (reason) { setError(reason instanceof Error ? reason.message : "No se pudo guardar."); } finally { setSaving(false); }
  }
  return <div className="fixed inset-0 z-50 overflow-y-auto bg-black/85 p-2 sm:p-5" onMouseDown={(event) => event.target === event.currentTarget && close()}><form onSubmit={submit} className="mx-auto my-2 w-full max-w-xl rounded-2xl border border-zinc-800 bg-zinc-900 p-4 sm:my-8 sm:p-5"><div className="flex justify-between gap-3"><div><p className="text-xs font-bold uppercase tracking-wider text-yellow-400">Registro rápido</p><h2 className="mt-1 text-xl font-bold">{initial ? "Editar" : "Nuevo"} {labels[type].title.toLowerCase()}</h2></div><button type="button" onClick={close} disabled={saving} className="text-sm text-zinc-400">Cerrar</button></div>{error && <p role="alert" className="mt-3 rounded-lg bg-red-400/10 p-3 text-sm text-red-200">{error}</p>}<div className="mt-4 grid gap-3 sm:grid-cols-2"><Field label="Título opcional"><input value={form.title} onChange={(event) => set("title", event.target.value)} maxLength={120} className="input" /></Field><Field label="Fecha"><input required type="date" value={form.date} onChange={(event) => set("date", event.target.value)} className="input" /></Field>
      {type === "WORKOUT" && <><Field label="Tipo de entrenamiento"><input value={form.category} onChange={(event) => set("category", event.target.value)} placeholder="Fuerza, movilidad…" className="input" /></Field><Field label="Duración (min)"><input type="number" min="1" max="1440" inputMode="numeric" value={form.durationMinutes} onChange={(event) => set("durationMinutes", event.target.value)} className="input" /></Field></>}
      {type === "NOTE" && <Field label="Categoría"><select value={form.category} onChange={(event) => set("category", event.target.value)} className="input"><option value="">Sin categoría</option>{["técnica", "energía", "molestia", "alimentación", "descanso", "recordatorio", "general"].map((item) => <option key={item}>{item}</option>)}</select></Field>}
      {type === "PROGRESS" && <><Field label="Ejercicio"><input required value={form.exerciseName} onChange={(event) => set("exerciseName", event.target.value)} className="input" /></Field><Field label="Tipo de progreso"><select value={form.metricType} onChange={(event) => set("metricType", event.target.value)} className="input">{["carga", "peso", "repeticiones", "series", "tiempo", "distancia", "técnica", "percepción personal"].map((item) => <option key={item}>{item === "carga" ? "Carga" : item}</option>)}</select></Field><Field label="Valor anterior opcional"><input type="number" min="0" step="any" inputMode="decimal" value={form.previousValue} onChange={(event) => set("previousValue", event.target.value)} className="input" /></Field><Field label={form.metricType === "carga" ? "Carga opcional" : "Nuevo valor"}><input required={form.metricType !== "carga"} type="number" min="0" step="any" inputMode="decimal" value={form.currentValue} onChange={(event) => set("currentValue", event.target.value)} className="input" /></Field><Field label="Unidad"><input value={form.unit} onChange={(event) => set("unit", event.target.value)} className="input" /></Field></>}
      {type === "PHOTO" && <Field label="Categoría"><select value={form.category} onChange={(event) => set("category", event.target.value)} className="input">{["progreso físico", "técnica", "ejercicio", "clase", "postura", "otra"].map((item) => <option key={item}>{item}</option>)}</select></Field>}
      <Field label={type === "WORKOUT" ? "Ejercicios y comentario" : "Comentario"} wide><textarea required={type === "NOTE"} value={form.content} onChange={(event) => set("content", event.target.value)} maxLength={5000} rows={4} className="input resize-y" /></Field><Field label="Sensación general"><select value={form.mood} onChange={(event) => set("mood", event.target.value)} className="input"><option value="">Sin indicar</option>{["Muy buena", "Buena", "Normal", "Difícil", "Muy difícil"].map((item) => <option key={item}>{item}</option>)}</select></Field><label className="flex min-h-11 items-center gap-2 rounded-lg border border-zinc-700 bg-zinc-950 px-3 text-sm"><input type="checkbox" checked={form.hasPain} onChange={(event) => set("hasPain", event.target.checked)} className="accent-yellow-400" /> Dolor o molestias</label>{form.hasPain && <Field label="Detalle de la molestia" wide><textarea value={form.painDetails} onChange={(event) => set("painDetails", event.target.value)} maxLength={1000} rows={2} className="input" /></Field>}
      {!initial && <div className="sm:col-span-2"><input ref={fileInput} type="file" accept="image/jpeg,image/png,image/webp" capture="environment" multiple onChange={(event) => setFiles(Array.from(event.target.files ?? []).slice(0, 4))} className="sr-only" /><button type="button" onClick={() => fileInput.current?.click()} className={`rounded-lg px-3 py-2 text-sm text-yellow-300 ${type === "PHOTO" ? "border border-dashed border-yellow-400/40" : "border border-zinc-700"}`}>{type === "PHOTO" ? "Tomar o elegir hasta 4 fotos" : "Adjuntar foto opcional"}</button>{previews.length > 0 && <div className="mt-3 grid grid-cols-2 gap-2 sm:grid-cols-4">{previews.map((preview) => <img key={preview} src={preview} alt="Vista previa" className="aspect-square rounded-xl object-cover" />)}</div>}</div>}
    </div><button disabled={saving} className="mt-5 w-full rounded-xl bg-yellow-400 px-4 py-3 font-bold text-zinc-950 disabled:opacity-50">{saving ? "Guardando…" : "Guardar registro"}</button></form></div>;
}

function Field({ label, wide = false, children }: { label: string; wide?: boolean; children: React.ReactNode }) { return <label className={`text-sm ${wide ? "sm:col-span-2" : ""}`}>{label}<span className="mt-1 block [&_.input]:w-full [&_.input]:rounded-lg [&_.input]:border [&_.input]:border-zinc-700 [&_.input]:bg-zinc-950 [&_.input]:px-3 [&_.input]:py-2.5 [&_.input]:text-white [&_.input]:outline-none [&_.input]:focus:border-yellow-400">{children}</span></label>; }
