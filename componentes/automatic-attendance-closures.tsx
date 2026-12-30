"use client";

import Link from "next/link";
import { useState } from "react";
import { inputClass } from "@/componentes/module-shell";
import type { AttendanceClosureView } from "@/lib/student-attendance-history";

const date = (value: string) => new Date(`${value}T12:00:00`).toLocaleDateString("es-AR");

export function AutomaticAttendanceClosures({ closures, studentId, onSaved }: {
  closures: AttendanceClosureView[]; studentId: string; onSaved: () => void;
}) {
  const visible = closures.filter(item => item.absences.length || item.correctionReason || item.reason);
  if (!visible.length) return null;
  return <section aria-label="Cierres automáticos de asistencia" className="mb-5 space-y-3">
    <h2 className="text-lg font-bold">Inasistencias automáticas</h2>
    {visible.map(closure =>
      <Closure key={closure.id + closure.updatedAt} closure={closure} studentId={studentId} onSaved={onSaved} />)}
  </section>;
}

function Closure({ closure, studentId, onSaved }: { closure: AttendanceClosureView; studentId: string; onSaved: () => void }) {
  const [editing, setEditing] = useState(false);
  const [reason, setReason] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  async function save(restore: boolean) {
    setBusy(true); setError("");
    try {
      const response = await fetch(`/api/admin/alumnos/${encodeURIComponent(studentId)}/attendance-history`, {
        method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ closureId: closure.id,
          reason, dismissed: restore ? [] : [...closure.dismissed, ...closure.absences.map(item => item.key)] }),
      });
      const result = await response.json();
      if (!response.ok) throw new Error(result.error ?? "No se pudo guardar la corrección.");
      onSaved();
    } catch (failure) { setError(failure instanceof Error ? failure.message : "No se pudo guardar."); }
    finally { setBusy(false); }
  }
  return <article className="bm-surface rounded-xl border border-zinc-800 p-4">
    <div className="flex flex-wrap items-center justify-between gap-2">
      <h3 className="font-semibold">Semana del {date(closure.weekStart)} al {date(closure.weekEnd)}</h3>
      <span className="rounded-full bg-red-400/10 px-3 py-1 text-xs font-bold text-red-400">Automático · {closure.absences.length} {closure.absences.length === 1 ? "inasistencia" : "inasistencias"}</span>
    </div>
    <p className="mt-2 text-sm text-zinc-400">{closure.present} de {closure.expected} entrenamientos registrados</p>
    {closure.mode === "FLEXIBLE" && <p className="mt-1 text-sm text-zinc-400">Incumplimiento semanal sin fecha de clase asignada.</p>}
    {closure.absences.some(item => item.date) && <ul className="mt-2 flex flex-wrap gap-3 text-sm">{closure.absences.map(item => item.date &&
      <li key={item.key}><Link href={`/asistencias?date=${item.date}`} className="bm-button min-h-11 inline-flex items-center font-semibold text-yellow-300">{date(item.date)} · Revisar asistencia</Link></li>)}</ul>}
    {closure.reason && <p className="mt-2 text-sm text-zinc-400">{closure.reason}</p>}
    {closure.correctionReason && <p className="mt-2 break-words text-sm text-zinc-400">Corrección manual: {closure.correctionReason}</p>}
    <button type="button" className="bm-button bm-button-secondary mt-2 min-h-11 rounded-xl px-3 text-sm font-semibold" onClick={() => setEditing(!editing)}>{editing ? "Cancelar" : "Corregir cierre"}</button>
    {editing && <form className="mt-3 space-y-3" onSubmit={event => { event.preventDefault(); void save(false); }}>
      <label className="block text-sm">Motivo de la corrección<input required maxLength={300} className={`${inputClass} mt-1`} value={reason} onChange={event => setReason(event.target.value)} /></label>
      <p className="text-xs text-zinc-400">Justificar el cierre no agrega presentes ni modifica puntos. Los presentes cargados posteriormente actualizan el cierre automáticamente.</p>
      <div className="flex flex-wrap gap-2">
        <button disabled={busy || !reason.trim() || !closure.absences.length} className="bm-button bm-button-primary min-h-11 rounded-xl px-3 text-sm font-bold">{busy ? "Guardando…" : "Justificar inasistencias del cierre"}</button>
        {!!closure.dismissed.length && <button type="button" disabled={busy || !reason.trim()} onClick={() => void save(true)} className="bm-button bm-button-secondary min-h-11 rounded-xl px-3 text-sm">Restaurar evaluación automática</button>}
      </div>
    </form>}
    {error && <p role="alert" className="mt-2 text-sm text-red-400">{error}</p>}
  </article>;
}
