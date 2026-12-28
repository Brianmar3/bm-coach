"use client";
import { KeyboardDialog } from "@/componentes/keyboard-dialog";

import { useEffect, useState } from "react";
import Link from "next/link";
import { chronologicalClasses, classPlanningHref, classTypeVariant, validClassDate } from "@/lib/classes-agenda";
import styles from "./classes-agenda.module.css";
import type { AdminClassOccurrence } from "@/types/classes";

const todayKey = () => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date());

export function ClassOccurrenceAdmin({ date: selectedDate, onDateChange, onDetailChange }: { date?: string; onDateChange?: (date: string) => void; onDetailChange?: (open: boolean) => void } = {}) {
  const [localDate, setLocalDate] = useState(todayKey());
  const date = selectedDate ?? localDate;
  function changeDate(next: string) { if (!validClassDate(next)) return; setLoading(true); setError(""); setNotice(""); setSelectedId(""); if (onDateChange) onDateChange(next); else setLocalDate(next); }
  const [items, setItems] = useState<AdminClassOccurrence[]>([]);
  const [selectedId, setSelectedId] = useState("");
  function openOccurrence(id: string) { setSelectedId(id); onDetailChange?.(true); }
  function closeOccurrence() { setSelectedId(""); onDetailChange?.(false); }
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);

  async function load() {
    setLoading(true);
    try {
      const response = await fetch(`/api/clases/ocurrencias?date=${date}`, { cache: "no-store" });
      const body = await response.json() as AdminClassOccurrence[] & { error?: string };
      if (!response.ok) throw new Error(body.error ?? "No se pudieron cargar las clases.");
      setItems(chronologicalClasses(body));
    } catch (value) { setError(value instanceof Error ? value.message : "No se pudieron cargar las clases."); } finally { setLoading(false); }
  }
  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/clases/ocurrencias?date=${date}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        const body = await response.json() as AdminClassOccurrence[] & { error?: string };
        if (!response.ok) throw new Error(body.error ?? "No se pudieron cargar las clases.");
        return body;
      })
      .then((body) => {
        setItems(chronologicalClasses(body));
        const occurrenceId = new URLSearchParams(window.location.search).get("occurrenceId");
        if (occurrenceId && body.some((item) => item.id === occurrenceId)) { setSelectedId(occurrenceId); onDetailChange?.(true); }
        setLoading(false);
      })
      .catch((value: unknown) => { if (value instanceof Error && value.name !== "AbortError") { setError(value.message); setLoading(false); } });
    return () => controller.abort();
  }, [date, onDetailChange]);
  const selected = items.find((item) => item.id === selectedId) ?? null;

  async function patch(payload: Record<string, unknown>) {
    if (!selected) return;
    setSaving(true); setError(""); setNotice("");
    try {
      const response = await fetch(`/api/clases/ocurrencias/${selected.id}`, { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify(payload) });
      const body = await response.json() as { error?: string; message?: string };
      if (!response.ok) throw new Error(body.error ?? "No se pudo actualizar.");
      setNotice(body.message ?? "Clase actualizada."); await load();
    } catch (value) { setError(value instanceof Error ? value.message : "No se pudo actualizar."); } finally { setSaving(false); }
  }

  return <section className={styles.daily}>
    <div className={styles.dailyHeading}><div><h2>{date === todayKey() ? "Clases de hoy" : "Clases del día"}</h2><p>{new Intl.DateTimeFormat("es-AR",{weekday:"long",day:"numeric",month:"long",timeZone:"UTC"}).format(new Date(date+"T12:00:00Z"))}</p></div><input aria-label="Fecha de clases" type="date" value={date} onChange={event => changeDate(event.target.value)} /></div>
    {(error || notice) && <p className={`m-4 rounded-xl p-3 text-sm ${error ? "bg-red-400/10 text-red-200" : "bg-emerald-400/10 text-emerald-200"}`}>{error || notice}</p>}
    {loading ? <p className="p-8 text-center text-zinc-500">Cargando clases…</p> : items.length ? <div className={styles.cards}>{items.map((item) => <OccurrenceCard key={item.id} item={item} open={() => openOccurrence(item.id)} />)}</div> : <p className="p-8 text-center text-zinc-500">No hay clases programadas para esta fecha.</p>}
    {selected && <div className="fixed inset-0 z-[90] overflow-y-auto bg-black/90 p-3 pb-[max(1rem,env(safe-area-inset-bottom))]"><KeyboardDialog as="section" onClose={closeOccurrence} dismissible={!saving} aria-label={`Clase ${selected.name}`} className="mx-auto my-4 max-w-3xl rounded-2xl border border-zinc-800 bg-zinc-900 p-5"><div className="flex items-start justify-between gap-3"><div><p className="text-xs text-yellow-400">{selected.date} · {selected.startTime}</p><h2 className="text-2xl font-bold">{selected.name}</h2><p className="mt-1 text-zinc-400">{selected.statusLabel} · cupo {selected.capacity ?? "sin límite"}</p></div><button onClick={closeOccurrence}>Cerrar</button></div>
      <div className="mt-5 grid gap-3 sm:grid-cols-3"><StudentGroup title="Asistirán" students={selected.students.filter((student) => student.response === "GOING")} /><StudentGroup title="No asistirán" students={selected.students.filter((student) => student.response === "NOT_GOING")} /><StudentGroup title="Sin respuesta" students={selected.noResponse} /></div>
      <section className="mt-5 rounded-xl border border-yellow-400/20 bg-yellow-400/5 p-4">
        <h3 className="font-bold">Asistencia real</h3>
        <p className="mt-1 text-sm leading-relaxed text-zinc-400">
          Las respuestas de los clientes son informativas. La presencia real se
          registra únicamente desde la vista rápida de Asistencias.
        </p>
        {selected.scheduleId ? (
          <Link
            href={`/asistencias?view=attendance&scheduleId=${encodeURIComponent(selected.scheduleId)}&date=${selected.date}`}
            className="mt-4 inline-flex min-h-11 items-center justify-center rounded-xl bg-yellow-400 px-4 py-2.5 text-sm font-bold text-zinc-950"
          >
            Tomar asistencia
          </Link>
        ) : (
          <p className="mt-3 text-xs text-zinc-500">
            Esta ocurrencia no tiene un horario asociado.
          </p>
        )}
      </section>
      <OccurrenceSettings occurrence={selected} saving={saving} patch={patch} />
    </KeyboardDialog></div>}
  </section>;
}

export function OccurrenceCard({ item, open }: { item: AdminClassOccurrence; open: () => void }) {
  const attendanceHref = item.scheduleId ? `/asistencias?view=attendance&scheduleId=${encodeURIComponent(item.scheduleId)}&date=${item.date}` : "";
  return <article className={styles.card} data-variant={classTypeVariant(item.category || item.name)}>
    <div className={styles.cardHeading}><div><time>{item.startTime}–{item.endTime}</time><h3>{item.name}</h3></div><button type="button" onClick={open} aria-label={`Detalle y acciones de ${item.name}`}>⋯</button></div>
    <div className={styles.meta}><strong>{item.statusLabel}</strong>{item.category && item.category !== item.name && <span>{item.category}</span>}<span>{item.capacity === null ? "Sin límite de cupo" : `Cupo ${item.capacity}`}</span></div>
    <p className={styles.meta}>Confirmaciones: {item.confirmedCount} asistirán · {item.students.filter(student=>student.response === "NOT_GOING").length} no asistirán · {item.noResponse.length} sin respuesta</p>
    <div className={styles.actions}>{attendanceHref && <Link href={attendanceHref} className={styles.primary}>Tomar asistencia</Link>}<Link href={classPlanningHref(item.date)}>Planificación</Link></div>
  </article>;
}

function StudentGroup({ title, students }: { title: string; students: AdminClassOccurrence["students"] }) {
  return <div className="rounded-xl bg-zinc-950 p-3"><p className="text-xs uppercase text-zinc-500">{title} · {students.length}</p><div className="mt-2 space-y-1">{students.length ? students.map((student) => <p key={student.id} className="text-sm">{student.name}</p>) : <p className="text-sm text-zinc-600">Ninguno</p>}</div></div>;
}

function OccurrenceSettings({ occurrence, saving, patch }: { occurrence: AdminClassOccurrence; saving: boolean; patch: (payload: Record<string, unknown>) => Promise<void> }) {
  const [startTime, setStartTime] = useState(occurrence.startTime);
  const [endTime, setEndTime] = useState(occurrence.endTime);
  const [capacity, setCapacity] = useState(occurrence.capacity === null ? "" : String(occurrence.capacity));
  const [notes, setNotes] = useState(occurrence.internalNotes);
  return <details className="mt-5 rounded-xl border border-zinc-800 p-4"><summary className="cursor-pointer font-bold">Acciones y configuración puntual</summary><div className="mt-4 grid gap-3 sm:grid-cols-2"><label className="text-sm">Inicio<input type="time" value={startTime} onChange={(event) => setStartTime(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3" /></label><label className="text-sm">Fin<input type="time" value={endTime} onChange={(event) => setEndTime(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3" /></label><label className="text-sm sm:col-span-2">Cupo para esta fecha<input type="number" min="1" value={capacity} onChange={(event) => setCapacity(event.target.value)} placeholder="Sin límite" className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3" /></label><label className="text-sm sm:col-span-2">Observaciones internas<textarea value={notes} onChange={(event) => setNotes(event.target.value)} className="mt-1 w-full rounded-lg border border-zinc-700 bg-zinc-950 p-3" /></label><button disabled={saving || endTime <= startTime} onClick={() => patch({ startTime, endTime, capacity: capacity ? Number(capacity) : null, internalNotes: notes })} className="rounded-xl bg-yellow-400 p-3 font-bold text-zinc-950 sm:col-span-2">Guardar cambios puntuales</button><button disabled={saving || occurrence.status === "CANCELLED"} onClick={() => confirm("¿Cancelar solamente esta fecha?") && patch({ status: "CANCELLED" })} className="rounded-xl border border-red-400/30 p-3 font-semibold text-red-300">Cancelar fecha</button><button disabled={saving} onClick={() => patch({ status: "COMPLETED" })} className="rounded-xl border border-zinc-700 p-3 font-semibold">Cerrar clase (no confirma que se dictó)</button></div></details>;
}
