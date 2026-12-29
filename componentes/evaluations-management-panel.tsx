"use client";

import { useEffect, useMemo, useState } from "react";
import { SearchWithFilters } from "@/componentes/search-with-filters";
import { BmBookIcon, BmHistoryIcon, BmEditIcon, BmCalendarIcon } from "@/componentes/icons";
import { buildEvaluationManagement, evaluationManagementCounts, filterEvaluationManagement, validEvaluationReminderDays,
  type EvaluationManagementFilter, type EvaluationReminderDays, type EvaluationManagementStudent } from "@/lib/evaluation-management";
import type { EvaluationListItem } from "@/lib/evaluation-workspace";
import type { EvaluationServiceFilter, EvaluationStudentStatusFilter } from "@/lib/evaluation-student-filter";
import type { EvaluationStudentSummary } from "@/types/evaluation-progress";
import { argentinaDateKey } from "@/lib/payment-dates";
import styles from "./evaluations-management-panel.module.css";

const labels = { ALL: "Todos los clientes", COMPLETED: "Clientes evaluados", NONE: "Sin evaluación", IN_PROGRESS: "En curso", SUGGESTED: "Reevaluación sugerida" };
const serviceLabels = { CLASSES: "Clases", PERSONALIZED: "Personalizado", MIXED: "Mixto" };
const dateLabel = (date: string) => date ? new Date(`${date}T12:00:00Z`).toLocaleDateString("es-AR", { timeZone: "UTC" }) : "Sin evaluación completada";

export function EvaluationsManagementPanel({ students, evaluations, onChoose, onCreate, onHistory }: {
  students: EvaluationStudentSummary[]; evaluations: EvaluationListItem[];
  onChoose: (id: string) => void; onCreate: (id: string) => void; onHistory: (id: string) => void;
}) {
  const [query, setQuery] = useState("");
  const [service, setService] = useState<EvaluationServiceFilter>("ALL");
  const [studentStatus, setStudentStatus] = useState<EvaluationStudentStatusFilter>("ACTIVE");
  const [scheduleId, setScheduleId] = useState("");
  const [status, setStatus] = useState<EvaluationManagementFilter>("ALL");
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [days, setDays] = useState<EvaluationReminderDays>(0);
  const [draftDays, setDraftDays] = useState<EvaluationReminderDays>(0);
  const [preferenceReady, setPreferenceReady] = useState(false);
  const [preferenceError, setPreferenceError] = useState("");
  const [saved, setSaved] = useState(false); const [saving, setSaving] = useState(false);
  const [reload, setReload] = useState(0);
  const [page, setPage] = useState(1);
  useEffect(() => {
    const controller = new AbortController();
    void fetch("/api/admin/evaluaciones/preferencias", { cache: "no-store", signal: controller.signal }).then(async response => {
      if (!response.ok) throw new Error("No se pudo cargar el recordatorio de reevaluación.");
      const result = await response.json();
      if (!validEvaluationReminderDays(result.days)) throw new Error("Configuración no disponible.");
      if (!controller.signal.aborted) { setDays(result.days); setDraftDays(result.days); setPreferenceReady(true); setPreferenceError(""); }
    }).catch(error => { if (!controller.signal.aborted) setPreferenceError(error instanceof Error ? error.message : "No se pudo cargar el recordatorio."); });
    return () => controller.abort();
  }, [reload]);
  async function saveReminder() {
    if (saving || !preferenceReady) return;
    setSaving(true); setSaved(false); setPreferenceError("");
    try {
      const response = await fetch("/api/admin/evaluaciones/preferencias", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ days: draftDays }) });
      const result = await response.json();
      if (!response.ok || !validEvaluationReminderDays(result.days)) throw new Error(result.error || "No se pudo guardar el recordatorio.");
      setDays(result.days); setDraftDays(result.days); setSaved(true);
    } catch (error) { setPreferenceError(error instanceof Error ? error.message : "No se pudo guardar el recordatorio."); }
    finally { setSaving(false); }
  }
  const currentDate = argentinaDateKey();
  const rows = useMemo(() => buildEvaluationManagement(students, evaluations, currentDate, days), [students, evaluations, currentDate, days]);
  const base = useMemo(() => filterEvaluationManagement(rows, { query, service, studentStatus, scheduleId, status: "ALL", from, to }), [rows, query, service, studentStatus, scheduleId, from, to]);
  const counts = evaluationManagementCounts(base);
  const matches = filterEvaluationManagement(base, { query: "", service: "ALL", studentStatus: "ALL", scheduleId: "", status, from: "", to: "" });
  const schedules = [...new Map(rows.flatMap(row => row.schedules ?? []).map(schedule => [schedule.id, schedule])).values()];
  const pages = Math.max(1, Math.ceil(matches.length / 12)); const currentPage = Math.min(page, pages);
  const visible = matches.slice((currentPage - 1) * 12, currentPage * 12);
  const datesInvalid = Boolean(from && to && from > to);
  function reset() { setQuery(""); setService("ALL"); setStudentStatus("ACTIVE"); setScheduleId(""); setStatus("ALL"); setFrom(""); setTo(""); setPage(1); }
  const filterCount = Number(service !== "ALL") + Number(studentStatus !== "ACTIVE") + Number(status !== "ALL") + Number(Boolean(scheduleId)) + Number(Boolean(from)) + Number(Boolean(to));
  return <div className={styles.panel}>
    <nav aria-label="Indicadores de evaluaciones" className={styles.indicators}>
      {([["COMPLETED", BmBookIcon], ["NONE", BmHistoryIcon], ["IN_PROGRESS", BmEditIcon], ["SUGGESTED", BmCalendarIcon]] as const).map(([key, Icon]) =>
        <button key={key} type="button" disabled={key === "SUGGESTED" && !preferenceReady} onClick={() => { setStatus(key); setPage(1); }} aria-pressed={status === key} title={key === "NONE" ? "Clientes sin evaluación completada, incluidos aquellos con una evaluación en curso" : labels[key]}>
          <Icon size={21} /><span>{labels[key]}</span><strong>{key === "SUGGESTED" && !preferenceReady ? "—" : counts[key]}</strong>
        </button>)}
    </nav>
    <SearchWithFilters activeCount={filterCount} search={<input aria-label="Buscar cliente" data-keyboard-results-search type="search" value={query} onChange={event => { setQuery(event.target.value); setPage(1); }} placeholder="Buscar cliente…" />}>
      <div className={styles.filters}>
        <label>Estado de evaluación<select value={status} onChange={event => { setStatus(event.target.value as EvaluationManagementFilter); setPage(1); }}>{Object.entries(labels).map(([value, label]) => <option key={value} value={value} disabled={value === "SUGGESTED" && !preferenceReady}>{label}</option>)}</select></label>
        <label>Tipo de servicio<select value={service} onChange={event => { setService(event.target.value as EvaluationServiceFilter); setScheduleId(""); setPage(1); }}><option value="ALL">Todos los servicios</option>{Object.entries(serviceLabels).map(([value, label]) => <option key={value} value={value}>{label}</option>)}</select></label>
        <label>Estado del cliente<select value={studentStatus} onChange={event => { setStudentStatus(event.target.value as EvaluationStudentStatusFilter); setPage(1); }}><option value="ACTIVE">Activos</option><option value="INACTIVE">Inactivos</option><option value="ALL">Todos</option></select></label>
        {service === "CLASSES" && <label>Horario / grupo<select value={scheduleId} onChange={event => { setScheduleId(event.target.value); setPage(1); }}><option value="">Todos los horarios</option>{schedules.map(schedule => <option key={schedule.id} value={schedule.id}>{schedule.label}</option>)}</select></label>}
        <label>Última completada desde<input type="date" value={from} onChange={event => { setFrom(event.target.value); setPage(1); }} /></label>
        <label>Última completada hasta<input type="date" value={to} onChange={event => { setTo(event.target.value); setPage(1); }} /></label>
        <button type="button" onClick={reset} className="trainer-filter-clear">Limpiar filtros</button>
      </div>
      <section className={styles.reminder} aria-label="Recordatorio de reevaluación">
        <label>Recordatorio de reevaluación<select disabled={!preferenceReady || saving} value={draftDays} onChange={event => { setDraftDays(Number(event.target.value) as EvaluationReminderDays); setSaved(false); }}><option value={0}>Desactivado</option>{[30, 60, 90].map(value => <option key={value} value={value}>Cada {value} días</option>)}</select></label>
        <button type="button" disabled={!preferenceReady || saving || days === draftDays} onClick={() => void saveReminder()}>{saving ? "Guardando…" : "Guardar recordatorio"}</button>
        <p>Desde la última evaluación completada. Es una sugerencia, no un vencimiento. No envía notificaciones.</p>
        {saved && <p role="status">Recordatorio guardado.</p>}
      </section>
    </SearchWithFilters>
    {preferenceError && <p role="alert" className={styles.message}>{preferenceError} <button type="button" onClick={() => setReload(value => value + 1)}>Reintentar</button></p>}
    <div className={styles.resultHeading}><span>{labels[status]} · {matches.length} {matches.length === 1 ? "cliente" : "clientes"}</span>{filterCount > 0 && <button type="button" onClick={reset}>Quitar filtros</button>}</div>
    {datesInvalid ? <p role="alert" className={styles.message}>La fecha desde debe ser anterior o igual a la fecha hasta.</p> : !matches.length ? <p className={styles.empty}>No hay clientes que coincidan con los filtros.</p> : <>
      <table className={styles.table}><thead><tr><th>Cliente</th><th>Servicio</th><th>Evaluación</th><th>Objetivo</th><th>Última completada</th><th>Realizadas</th><th>Acciones</th></tr></thead><tbody>{visible.map(student => <ManagementRow key={student.id} student={student} onChoose={() => onChoose(student.id)} onCreate={() => onCreate(student.id)} onHistory={() => onHistory(student.id)} />)}</tbody></table>
      <footer className={styles.pagination}><span>{matches.length} {matches.length === 1 ? "cliente" : "clientes"} · Página {currentPage} de {pages}</span><div><button type="button" disabled={currentPage === 1} aria-label="Página anterior" onClick={() => setPage(currentPage - 1)}>‹</button><button type="button" disabled={currentPage === pages} aria-label="Página siguiente" onClick={() => setPage(currentPage + 1)}>›</button></div></footer>
    </>}
  </div>;
}

function ManagementRow({ student, onChoose, onCreate, onHistory }: { student: EvaluationManagementStudent; onChoose: () => void; onCreate: () => void; onHistory: () => void }) {
  const state = student.hasDraft ? "En curso" : student.suggested ? "Reevaluación sugerida" : student.completedCount ? "Completada" : "Sin evaluación";
  return <tr>
    <td className={styles.identity}><strong>{student.firstName} {student.lastName}</strong>{student.studentStatus === "INACTIVE" && <small>Cliente inactivo</small>}</td>
    <td className={styles.service}>{serviceLabels[student.serviceType]}</td>
    <td className={styles.state}><span data-state={student.hasDraft ? "draft" : student.suggested ? "suggested" : student.completedCount ? "complete" : "none"}>{state}</span></td>
    <td className={styles.goal}>{student.latestGoal || "Objetivo sin registrar"}</td>
    <td className={styles.date}><small>Última completada</small>{dateLabel(student.lastCompletedDate)}</td>
    <td className={styles.count}><small>Realizadas</small>{student.completedCount} {student.completedCount === 1 ? "evaluación" : "evaluaciones"}</td>
    <td className={styles.actions}><button type="button" data-keyboard-result onClick={student.inProgressId || !student.evaluationCount ? onCreate : onChoose}>{student.inProgressId ? "Continuar evaluación" : student.evaluationCount ? "Abrir ficha" : "Iniciar evaluación"}</button><button type="button" onClick={onHistory} aria-label={`Historial de ${student.firstName} ${student.lastName}`} title="Historial"><BmHistoryIcon size={19} /></button></td>
  </tr>;
}
