"use client";
import Link from "next/link";
import {useRouter} from "next/navigation";
import {useEffect,useRef,useState,type MouseEvent} from "react";
import type {DashboardLowActivityStudent} from "@/types/dashboard";
import {studentServiceLabel} from "@/lib/student-service";
import {deactivateClient} from "@/lib/client-deactivation";
import {lowActivityClientHref} from "@/lib/low-activity-navigation";
export function LowActivityView({ students, ready, changed }: { students: DashboardLowActivityStudent[]; ready: boolean; changed: (id: string) => void }) {
  const router = useRouter();
  const [pending, setPending] = useState<string | null>(null), [error, setError] = useState("");
  const lock = useRef(false);
  useEffect(() => { if (!ready) return; const position = Number(new URLSearchParams(window.location.search).get("scroll")); const frame = requestAnimationFrame(() => { if (position > 0) window.scrollTo(0, position); }); return () => cancelAnimationFrame(frame); }, [ready]);
  function visit(event: MouseEvent<HTMLAnchorElement>, id: string, edit = false) { if (event.button !== 0 || event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return; event.preventDefault(); router.push(lowActivityClientHref(id, edit, window.scrollY)); }
  async function remove(student: DashboardLowActivityStudent) { if (lock.current) return; lock.current = true; setError(""); setPending(student.studentId); try { const saved = await deactivateClient(student.studentId, student.studentName); if (saved) changed(student.studentId); } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo dar de baja al cliente."); } finally { lock.current = false; setPending(null); } }

  return (
    <section className="rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-[var(--border-soft)] pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-yellow-400">Atención hoy</p>
          <h1 className="mt-1 text-2xl font-bold">Clientes con baja actividad</h1>
          <p className="mt-1 max-w-2xl text-sm text-[var(--foreground-muted)]">Clientes activos de clases sin asistencias presentes en los últimos 7 días.</p>
        </div>
        <Link href="/clases" replace className="min-h-11 rounded-xl border border-[var(--border-soft)] px-3 py-2 text-sm font-bold text-[var(--foreground)]">Volver</Link>
      </div>
      {error && <p role="alert" className="my-3 text-sm text-[var(--danger)]">{error}</p>}
      {!ready ? <p className="py-10 text-center text-[var(--foreground-muted)]">Cargando clientes…</p> : students.length === 0 ? <p className="py-10 text-center text-[var(--foreground-muted)]">No hay clientes con baja actividad.</p> : <div className="mt-4 grid gap-3">{students.map((student) => (
        <article key={student.studentId} className="relative rounded-xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] p-4">
          <Link href={lowActivityClientHref(student.studentId)} onClick={event => visit(event, student.studentId)} aria-label={`Ver ficha de ${student.studentName}`} className="absolute inset-0 z-0 rounded-xl focus-visible:outline-2 focus-visible:outline-[var(--brand-text)]"><span className="sr-only">Ver ficha</span></Link>
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div className="pointer-events-none min-w-36 flex-1">
              <h2 className="break-words font-bold text-[var(--foreground)]">{student.studentName}</h2>
              <p className="mt-0.5 text-xs font-bold text-yellow-400">{studentServiceLabel(student.serviceType)}</p><span className="text-[11px] text-[var(--brand-text)]">Ver ficha ›</span>
            </div>
            <div className="relative z-10 ml-auto flex shrink-0 items-start gap-2">{student.phoneState === "valid" ? <a href={`https://wa.me/${student.phoneNormalized}`} target="_blank" rel="noreferrer" className="inline-flex min-h-11 shrink-0 items-center rounded-lg border border-emerald-500/40 px-3 py-2 text-sm font-bold text-[var(--success)]">Contactar</a> : <span className="shrink-0 text-xs text-[var(--foreground-muted)]">{student.phoneState === "invalid" ? "Revisar teléfono" : "Sin teléfono"}</span>}
            <details className="relative"><summary aria-label={`Acciones de ${student.studentName}`} className="grid min-h-11 min-w-11 cursor-pointer list-none place-items-center rounded-lg border border-[var(--border-soft)] font-bold">⋯</summary><div className="absolute right-0 top-full z-20 mt-1 grid min-w-44 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-1 shadow-xl"><Link className="min-h-11 px-3 py-2 text-sm" href={lowActivityClientHref(student.studentId)} onClick={event => visit(event, student.studentId)}>Ver ficha</Link><Link className="min-h-11 px-3 py-2 text-sm" href={lowActivityClientHref(student.studentId, true)} onClick={event => visit(event, student.studentId, true)}>Editar cliente</Link><button type="button" disabled={pending !== null} onClick={() => void remove(student)} className="min-h-11 px-3 py-2 text-left text-sm text-[var(--danger)]">{pending === student.studentId ? "Procesando…" : "Dar de baja"}</button></div></details></div>
          </div>
          <dl className="pointer-events-none mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-[var(--foreground-muted)]">Última asistencia</dt><dd className="mt-0.5 font-medium">{student.lastAttendanceDate ? new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${student.lastAttendanceDate}T12:00:00Z`)) : "Sin asistencias registradas"}</dd></div>
            <div><dt className="text-xs text-[var(--foreground-muted)]">Días desde última asistencia</dt><dd className="mt-0.5 font-medium">{student.daysSinceLastAttendance === null ? "Más de 7 días" : `${student.daysSinceLastAttendance} días sin venir`}</dd></div>
            <div><dt className="text-xs text-[var(--foreground-muted)]">Frecuencia semanal</dt><dd className="mt-0.5 font-medium">Plan: {student.weeklyFrequency} {student.weeklyFrequency === 1 ? "día" : "días"}/semana</dd></div>
          </dl>
        </article>
      ))}</div>}
    </section>
  );
}
