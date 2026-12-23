"use client";
import { useComboboxNavigation } from "@/componentes/use-combobox-navigation";

import { Suspense, useCallback, useEffect, useMemo, useRef, useState, type KeyboardEvent as ReactKeyboardEvent } from "react";
import Link from "next/link";
import { MotionValue } from "@/componentes/motion-value";
import { useSearchParams } from "next/navigation";
import { classPlanningHref } from "@/lib/classes-agenda";
import { attendanceEntryKey, classesView } from "@/lib/classes-navigation";
import { ModuleShell, inputClass } from "@/componentes/module-shell";
import { BmMedalIcon } from "@/componentes/icons";
import { SearchWithFilters } from "@/componentes/search-with-filters";
import { WeeklyAttendanceHistory } from "@/componentes/weekly-attendance-history";
import { AttendancePeriodReport } from "@/componentes/attendance-period-report";
import { studentAttendanceHref } from "@/lib/student-attendance-history";
import { normalizeStudentSearch } from "@/lib/student-search";
import { attendanceBulkCandidates, attendanceRosterCounts, filterAttendanceRoster, requiresAttendanceOverwrite, type RosterFilter } from "@/lib/attendance-roster-view";
import { toggledAttendanceStatus } from "@/lib/attendance-state";
import { automaticAttendanceSchedule, attendanceScheduleSelection } from "@/lib/attendance-schedule-selection";
import { isKeyboardEditable, portalKeyboardIsOpen } from "@/lib/portal-keyboard";
import { nextRosterIndex, rosterStatusForKey } from "@/lib/trainer-keyboard-interactions";
import { apiRequest } from "@/lib/client-api";
import type { AttendanceGeneralSummary, AttendanceRoster, AttendanceRosterStudent, AttendanceStatus, Student, WeeklyClassDay, WeeklyClassSchedule } from "@/types/gestion";
import type { DashboardData, DashboardLowActivityStudent } from "@/types/dashboard";

const DAY_FROM_JS: Partial<Record<number, WeeklyClassDay>> = { 0: "SUNDAY", 1: "MONDAY", 2: "TUESDAY", 3: "WEDNESDAY", 4: "THURSDAY", 5: "FRIDAY", 6: "SATURDAY" };
const DAY_LABEL: Record<WeeklyClassDay, string> = { MONDAY: "Lunes", TUESDAY: "Martes", WEDNESDAY: "Miércoles", THURSDAY: "Jueves", FRIDAY: "Viernes", SATURDAY: "Sábado", SUNDAY: "Domingo" };
const STATUS_LABEL: Record<AttendanceStatus, string> = { presente: "Presente", ausente: "Ausente", justificado: "Justificado" };
const STATUS_OPTIONS: AttendanceStatus[] = ["presente", "ausente", "justificado"];
const CONFIRMATION_LABEL = {
  GOING: "Confirmó",
  NOT_GOING: "No asistirá",
  NONE: "Sin respuesta",
} as const;

function todayKey() { return new Intl.DateTimeFormat("en-CA", { timeZone: "America/Argentina/Buenos_Aires" }).format(new Date()); }
function dateDay(value: string) { return DAY_FROM_JS[new Date(`${value}T12:00:00Z`).getUTCDay()] ?? null; }
function scheduleLabel(schedule: WeeklyClassSchedule) { return `${DAY_LABEL[schedule.dayOfWeek]} ${schedule.startTime}–${schedule.endTime} · ${schedule.classType}${schedule.active ? "" : " (inactivo)"}`; }
async function responseError(response: Response, fallback: string) { try { return ((await response.json()) as { error?: string }).error ?? fallback; } catch { return fallback; } }

export default function AsistenciasPage() {
  return <Suspense fallback={<p className="p-10 text-center text-zinc-500">Cargando asistencias…</p>}><AttendanceEntry /></Suspense>;
}

function AttendanceEntry() {
  const searchParams = useSearchParams();
  return <AttendancePageContent key={attendanceEntryKey(searchParams)} />;
}

function AttendancePageContent() {
  const searchParams = useSearchParams();
  const entryScheduleId = searchParams.get("scheduleId") ?? "";
  const targetStudentId = searchParams.get("studentId") ?? "";
  const calendarMode = Boolean(entryScheduleId);
  const view = classesView("/asistencias", searchParams);
  const historyMode = view === "history";
  useEffect(() => { if (historyMode) window.setTimeout(() => document.getElementById("historial-asistencias")?.scrollIntoView({ block: "start" }), 0); }, [historyMode]);
  const lowActivityMode = view === "low-activity";
  const historyTab = searchParams.get("mode") ?? "records";
  const periodHistoryMode = historyMode && (historyTab === "records" || historyTab === "stats");
  const weeklyHistoryMode = historyMode && !periodHistoryMode && searchParams.get("mode") !== "day";
  const [date, setDate] = useState(searchParams.get("date") || todayKey());
  const [schedules, setSchedules] = useState<WeeklyClassSchedule[]>([]);
  const [students, setStudents] = useState<Student[]>([]);
  const [scheduleId, setScheduleId] = useState<string | null>(entryScheduleId || null);
  const [roster, setRoster] = useState<AttendanceRosterStudent[]>([]);
  const [summary, setSummary] = useState<AttendanceGeneralSummary | null>(null);
  const [lowActivityStudents, setLowActivityStudents] = useState<DashboardLowActivityStudent[]>([]);
  const [studentQuery, setStudentQuery] = useState(searchParams.get("q") ?? "");
  const [rosterFilter, setRosterFilter] = useState<RosterFilter>("todos");
  const [confirmMarkAll, setConfirmMarkAll] = useState(false);
  const [addingStudent, setAddingStudent] = useState(false);
  const [addStudentQuery, setAddStudentQuery] = useState("");
  const [ready, setReady] = useState(false);
  const [loadingRoster, setLoadingRoster] = useState(true);
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [indicators, setIndicators] = useState<Record<string, { level: string; monthlyPresent: number }>>({});
  const [indicatorsRefresh, setIndicatorsRefresh] = useState(0);
  const [refreshWarning, setRefreshWarning] = useState("");
  const [error, setError] = useState("");
  const savingLock = useRef(false);
  const rosterRefs = useRef(new Map<string, HTMLElement>());
  const [activeRosterIndex, setActiveRosterIndex] = useState(-1);
  const rosterIds = useMemo(() => [...new Set(roster.map(student => student.id))].sort().join(","), [roster]);
  useEffect(() => {
    if (!rosterIds) { const frame = window.requestAnimationFrame(() => setIndicators({})); return () => window.cancelAnimationFrame(frame); }
    const controller = new AbortController();
    fetch("/api/asistencias/indicadores", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ studentIds: rosterIds.split(",") }), cache: "no-store", signal: controller.signal })
      .then(response => { if (!response.ok) throw new Error("Indicadores no disponibles"); return response.json() as Promise<Record<string, { level: string; monthlyPresent: number }>>; })
      .then(setIndicators).catch(() => { if (!controller.signal.aborted) setIndicators({}); });
    return () => controller.abort();
  }, [rosterIds, indicatorsRefresh]);
  useEffect(() => {
    const root = document.documentElement;
    const viewport = window.visualViewport;
    const media = window.matchMedia("(max-width: 1023px) and (any-pointer: coarse)");
    let baseline = Math.max(window.innerHeight, root.clientHeight);
    let open = false;
    let frame = 0;
    const update = () => {
      frame = 0;
      const focused = document.activeElement;
      const editable = Boolean(focused?.closest(".attendance-main") && isKeyboardEditable(focused));
      const height = viewport?.height ?? window.innerHeight;
      if (!editable && !open) baseline = Math.max(window.innerHeight, root.clientHeight);
      else baseline = Math.max(baseline, window.innerHeight, root.clientHeight);
      open = portalKeyboardIsOpen({ mobile: media.matches, editable, wasOpen: open, baselineHeight: baseline, viewportHeight: height, layoutHeight: window.innerHeight, scale: viewport?.scale ?? 1 });
      if (open) root.dataset.attendanceKeyboard = "open";
      else delete root.dataset.attendanceKeyboard;
      if (open && editable && focused instanceof HTMLElement) {
        const rect = focused.getBoundingClientRect();
        const bottom = (viewport?.offsetTop ?? 0) + height;
        const results = focused.closest("[data-attendance-add-search]")?.querySelector('[role="listbox"]')?.getBoundingClientRect();
        const desiredBottom = Math.min(rect.bottom + (results ? Math.min(160, results.height) : 0) + 12, rect.bottom + height / 3);
        if (desiredBottom > bottom) window.scrollBy({ top: desiredBottom - bottom, behavior: "auto" });
        else if (rect.top < (viewport?.offsetTop ?? 0) + 12) window.scrollBy({ top: rect.top - (viewport?.offsetTop ?? 0) - 12, behavior: "auto" });
      }
    };
    const schedule = () => { if (!frame) frame = window.requestAnimationFrame(update); };
    viewport?.addEventListener("resize", schedule); viewport?.addEventListener("scroll", schedule);
    window.addEventListener("resize", schedule); window.addEventListener("orientationchange", schedule);
    document.addEventListener("focusin", schedule); document.addEventListener("focusout", schedule); document.addEventListener("input", schedule);
    schedule();
    return () => { window.cancelAnimationFrame(frame); viewport?.removeEventListener("resize", schedule); viewport?.removeEventListener("scroll", schedule); window.removeEventListener("resize", schedule); window.removeEventListener("orientationchange", schedule); document.removeEventListener("focusin", schedule); document.removeEventListener("focusout", schedule); document.removeEventListener("input", schedule); delete root.dataset.attendanceKeyboard; };
  }, []);
  useEffect(() => { if (!saved) return; const timer = window.setTimeout(() => setSaved(false), 3000); return () => window.clearTimeout(timer); }, [saved]);

  useEffect(() => {
    if (lowActivityMode) return;
    const controller = new AbortController();
    Promise.all([
      fetch("/api/clases", { cache: "no-store", signal: controller.signal }).then(async (response) => { if (!response.ok) throw new Error(await responseError(response, "No se pudieron cargar los horarios.")); return response.json() as Promise<WeeklyClassSchedule[]>; }),
      fetch("/api/alumnos", { cache: "no-store", signal: controller.signal }).then(async (response) => { if (!response.ok) throw new Error(await responseError(response, "No se pudieron cargar los alumnos.")); return response.json() as Promise<Student[]>; }),
    ]).then(([weeklySchedules, realStudents]) => { setSchedules(weeklySchedules); setStudents(realStudents); }).catch((loadError: unknown) => { if (loadError instanceof Error && loadError.name !== "AbortError") setError(loadError.message); }).finally(() => setReady(true));
    return () => controller.abort();
  }, [lowActivityMode]);

  useEffect(() => {
    if (!lowActivityMode) return;
    const controller = new AbortController();
    fetch("/api/dashboard", { cache: "no-store", signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error(await responseError(response, "No se pudieron cargar los alumnos con baja actividad.")); return response.json() as Promise<DashboardData>; })
      .then((result) => setLowActivityStudents(result.attentionToday.lowActivityStudents))
      .catch((loadError: unknown) => { if (loadError instanceof Error && loadError.name !== "AbortError") setError(loadError.message); })
      .finally(() => setReady(true));
    return () => controller.abort();
  }, [lowActivityMode]);

  const dateSchedules = useMemo(() => {
    const day = dateDay(date);
    return schedules.filter((schedule) => schedule.dayOfWeek === day).sort((left, right) => left.startTime.localeCompare(right.startTime));
  }, [date, schedules]);
  const automaticScheduleId = useMemo(() => automaticAttendanceSchedule(dateSchedules, date), [dateSchedules, date]);
  const effectiveScheduleId = attendanceScheduleSelection(scheduleId, automaticScheduleId);
  const selectedSchedule = schedules.find((schedule) => schedule.id === effectiveScheduleId) ?? null;

  useEffect(() => {
    if (weeklyHistoryMode || periodHistoryMode || lowActivityMode) return;
    const controller = new AbortController();
    fetch(`/api/asistencias/resumen?date=${date}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error(await responseError(response, "No se pudo cargar el resumen.")); return response.json() as Promise<AttendanceGeneralSummary>; })
      .then(setSummary).catch((summaryError: unknown) => { if (summaryError instanceof Error && summaryError.name !== "AbortError") setError(summaryError.message); });
    return () => controller.abort();
  }, [date, lowActivityMode, weeklyHistoryMode, periodHistoryMode]);

  useEffect(() => {
    if (lowActivityMode) return;
    const url = new URL(window.location.href);
    if (studentQuery) url.searchParams.set("q", studentQuery); else url.searchParams.delete("q");
    window.history.replaceState(window.history.state, "", url.pathname + url.search);
  }, [studentQuery, historyMode, lowActivityMode]);

  const dailyContext = "/asistencias?" + new URLSearchParams({ view: "attendance", date, scheduleId: effectiveScheduleId, q: studentQuery, ...(targetStudentId ? { studentId: targetStudentId } : {}) });
  function rememberDailyContext() { window.history.replaceState(window.history.state, "", dailyContext); }

  const loadRoster = useCallback((targetScheduleId: string, targetDate = date) => {
    const controller = new AbortController();
    if (!targetScheduleId) {
      fetch(`/api/asistencias?date=${targetDate}&scheduleId=`, { cache: "no-store", signal: controller.signal })
        .then(async (response) => { if (!response.ok) throw new Error(await responseError(response, "No se pudo cargar la asistencia.")); return response.json() as Promise<AttendanceRoster>; })
        .then((result) => { setRoster(result.students); })
        .catch((rosterError: unknown) => { if (rosterError instanceof Error && rosterError.name !== "AbortError") { setRoster([]); setError(rosterError.message); } })
        .finally(() => setLoadingRoster(false));
      return controller;
    }
    fetch(`/api/asistencias?date=${targetDate}&scheduleId=${encodeURIComponent(targetScheduleId)}`, { cache: "no-store", signal: controller.signal })
      .then(async (response) => { if (!response.ok) throw new Error(await responseError(response, "No se pudo cargar la asistencia.")); return response.json() as Promise<AttendanceRoster>; })
      .then((result) => { setRoster(result.students); })
      .catch((rosterError: unknown) => { if (rosterError instanceof Error && rosterError.name !== "AbortError") { setRoster([]); setError(rosterError.message); } })
      .finally(() => setLoadingRoster(false));
    return controller;
  }, [date]);

  useEffect(() => {
    if (lowActivityMode) return;
    const controller = loadRoster(effectiveScheduleId || "", date);
    return () => controller.abort();
  }, [date, effectiveScheduleId, historyMode, loadRoster, lowActivityMode]);

  const counts = attendanceRosterCounts(roster);
  const studentPhotos = useMemo(() => new Map(students.map(student => [student.id, student.profileImageUrl])), [students]);
  const rosterStudents = (() => {
    const available = targetStudentId
      ? [...roster].sort(
          (left, right) =>
            Number(right.id === targetStudentId) -
            Number(left.id === targetStudentId),
        )
      : roster;
    return filterAttendanceRoster(available, studentQuery, rosterFilter, normalizeStudentSearch);
  })();

  const addableStudents = useMemo(() => {
    const existing = new Set(roster.map((student) => student.id));
    const normalized = addStudentQuery.trim().toLocaleLowerCase("es");
    if (!normalized) return [];
    return students.filter((student) => student.status === "activo" && !existing.has(student.id) && `${student.firstName} ${student.lastName} ${student.phone}`.toLocaleLowerCase("es").includes(normalized)).slice(0, 10);
  }, [addStudentQuery, roster, students]);

  const addStudentTriggerRef = useRef<HTMLButtonElement>(null);
  const { attachRoot, attachList, attachInput, ...addNavigation } = useComboboxNavigation({ items: ready ? addableStudents : [], itemKey: student => student.id, queryKey: addStudentQuery, onSelect: addExceptional, enabled: addingStudent && Boolean(addStudentQuery.trim()), closeOnSelect: false });

  async function persist(records: Array<{ studentId: string; status: AttendanceStatus | null }>, previousRoster: AttendanceRosterStudent[]) {
    if (!records.length || savingLock.current) return;
    savingLock.current = true;
    setSaving(true); setError(""); setRefreshWarning(""); setSaved(false);
    try {
      try {
        await apiRequest<unknown>("/api/asistencias", { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ date, scheduleId: effectiveScheduleId, records }) }, { fallback: "No se pudo guardar la asistencia.", scope: "admin" });
      } catch (saveError) {
        setError(saveError instanceof Error ? saveError.message : "No se pudo guardar la asistencia.");
        setRoster(previousRoster);
        return;
      }
      setSaved(true);
      setIndicatorsRefresh(value => value + 1);
      try {
        const updatedSummary = await apiRequest<AttendanceGeneralSummary>(`/api/asistencias/resumen?date=${date}`, { cache: "no-store" }, { fallback: "No se pudo actualizar el resumen.", scope: "admin" });
        setSummary(updatedSummary);
      } catch (summaryError) {
        if (!(summaryError instanceof Error && summaryError.name === "AbortError")) setRefreshWarning("La asistencia se guardó, pero no pudimos actualizar el resumen.");
      }
    } finally {
      savingLock.current = false;
      setSaving(false);
    }
  }
  function setStatus(studentId: string, status: AttendanceStatus) {
    if (savingLock.current) return;
    const previousRoster = roster;
    const currentStatus = roster.find((student) => student.id === studentId)?.status ?? null;
    const nextStatus = toggledAttendanceStatus(currentStatus, status);
    setRoster((current) => current.map((student) => student.id === studentId ? { ...student, status: nextStatus } : student));
    void persist([{ studentId, status: nextStatus }], previousRoster);
  }
  function markAllPresent() {
    if (savingLock.current) return;
    const assignedStudents = attendanceBulkCandidates(roster);
    if (requiresAttendanceOverwrite(roster) && !confirmMarkAll) {
      setConfirmMarkAll(true);
      return;
    }
    setConfirmMarkAll(false);
    if (!assignedStudents.length) return;
    const previousRoster = roster;
    setRoster((current) =>
      current.map((student) =>
        student.status !== "presente" ? { ...student, status: "presente" } : student,
      ),
    );
    void persist(
      assignedStudents.map((student) => ({
        studentId: student.id,
        status: "presente" as const,
      })), previousRoster,
    );
  }
  function addExceptional(student: Student) {
    setRoster((current) =>
      [
        ...current,
        {
          id: student.id,
          name: `${student.firstName} ${student.lastName}`.trim(),
          phone: student.phone,
          assigned: false,
          confirmation: null,
          status: null,
          attendanceId: null,
        },
      ].sort((left, right) => left.name.localeCompare(right.name, "es")),
    );
    setAddStudentQuery("");
    setAddingStudent(false);
    setSaved(false);
  }
  function changeDate(value: string) { if (value === date) return; setDate(value); setScheduleId(null); setRoster([]); setError(""); setSaved(false); setConfirmMarkAll(false); setLoadingRoster(true); }
  function changeSchedule(value: string) { setScheduleId(value); setRoster([]); setError(""); setSaved(false); setConfirmMarkAll(false); setLoadingRoster(true); }
  function handleRosterKey(index: number, event: ReactKeyboardEvent<HTMLElement>) {
    if (event.target !== event.currentTarget || event.altKey || event.ctrlKey || event.metaKey || event.shiftKey || savingLock.current) return;
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const nextIndex = nextRosterIndex(index, event.key, rosterStudents.length);
      setActiveRosterIndex(nextIndex);
      rosterRefs.current.get(rosterStudents[nextIndex]?.id ?? "")?.focus();
      return;
    }
    const status = rosterStatusForKey(event.key);
    if (!status) return;
    event.preventDefault();
    setStatus(rosterStudents[index].id, status);
  }

  return (
    <ModuleShell title="" subtitle="" hideHeader flushTop>
      <div className={!lowActivityMode && !historyMode ? "attendance-page-content" : undefined}>
      {error && <p role="alert" className="mb-5 rounded-xl border border-red-400/30 bg-red-400/10 p-4 text-sm text-red-200">{error}</p>}
      {refreshWarning && <p role="status" className="mb-4 rounded-xl border border-amber-400/30 bg-amber-400/10 p-3 text-sm text-amber-100">{refreshWarning}</p>}
      {lowActivityMode && <LowActivityView students={lowActivityStudents} ready={ready} />}
      {!lowActivityMode && !historyMode && <section className="attendance-class-header"><span aria-hidden="true" className="attendance-class-icon">⌁</span><div className="min-w-0 flex-1">{selectedSchedule ? <><p className="text-xs font-bold uppercase tracking-wide text-[var(--brand-text)]">{DAY_LABEL[selectedSchedule.dayOfWeek]} · {selectedSchedule.startTime}–{selectedSchedule.endTime}</p><h2 className="mt-1 text-lg font-bold">{selectedSchedule.classType}</h2><p className="text-sm text-[var(--foreground-muted)]">{selectedSchedule.students.length} alumnos asignados</p></> : <h2 className="font-bold">Sin horario fijo</h2>}{!calendarMode && <label className="mt-2 block text-xs text-[var(--foreground-muted)]">Cambiar horario<select value={effectiveScheduleId} onChange={event => changeSchedule(event.target.value)} className={`${inputClass} mt-1`}><option value="">Sin horario fijo</option>{dateSchedules.map(schedule => <option key={schedule.id} value={schedule.id}>{scheduleLabel(schedule)}</option>)}</select></label>}</div></section>}
      {!lowActivityMode && !historyMode && <div className="classes-attendance-links"><Link href={`/clases?date=${date}`}>← Agenda del día</Link><Link href={classPlanningHref(date)}>Planificación</Link><Link href="/asistencias?view=history&mode=records">Historial</Link><small>Confirmaciones: {roster.filter(student=>student.confirmation === "GOING").length} asistirán · {roster.filter(student=>student.confirmation === "NOT_GOING").length} no asistirán. No registran presencia.</small></div>}
      <section className={`${lowActivityMode || historyMode ? "hidden " : ""}attendance-main`}>
        <div className="attendance-date-row"><label className="flex min-w-0 flex-1 items-center gap-3 text-sm"><span className="shrink-0 text-[var(--foreground-muted)]">Fecha</span><input aria-label="Fecha de asistencia" type="date" value={date} onChange={(event) => changeDate(event.target.value)} className={`${inputClass} min-w-0`} /></label></div>
        <div className="attendance-counts" aria-label="Resumen de la clase"><AttendanceCount label="Presentes" value={counts.presentes} tone="present" active={rosterFilter === "presentes"} onSelect={() => setRosterFilter(rosterFilter === "presentes" ? "todos" : "presentes")} /><AttendanceCount label="Ausentes" value={counts.ausentes} tone="absent" active={rosterFilter === "ausentes"} onSelect={() => setRosterFilter(rosterFilter === "ausentes" ? "todos" : "ausentes")} /><AttendanceCount label="Justificados" value={counts.justificados} tone="justified" active={rosterFilter === "justificados"} onSelect={() => setRosterFilter(rosterFilter === "justificados" ? "todos" : "justificados")} /><AttendanceCount label="Pendientes" value={counts.pendientes} tone="pending" active={rosterFilter === "pendientes"} onSelect={() => setRosterFilter(rosterFilter === "pendientes" ? "todos" : "pendientes")} /></div>
        <button disabled={saving || !roster.some(student => student.status !== "presente")} onClick={markAllPresent} className="attendance-mark-all">✓✓ <span>Marcar todos presentes</span></button>
        {confirmMarkAll && <div role="alertdialog" aria-label="Confirmar asistencia masiva" className="attendance-confirm-all"><p>Hay alumnos marcados como ausentes o justificados. ¿Querés cambiarlos a presentes?</p><div><button type="button" onClick={() => setConfirmMarkAll(false)}>Cancelar</button><button type="button" onClick={markAllPresent}>Confirmar</button></div></div>}
        <div className="attendance-search-row"><SearchWithFilters search={<input data-attendance-input type="search" value={studentQuery} onChange={event => setStudentQuery(event.target.value)} aria-label="Buscar alumno" placeholder="Buscar alumno" />} activeCount={rosterFilter === "todos" ? 0 : 1} floating className="attendance-search"><div className="attendance-filter-menu" role="group" aria-label="Filtrar asistencia">{([ ["todos", "Todos", counts.total], ["presentes", "Presentes", counts.presentes], ["ausentes", "Ausentes", counts.ausentes], ["justificados", "Justificados", counts.justificados], ["pendientes", "Pendientes de registrar", counts.pendientes] ] as const).map(([value, label, count]) => <button key={value} type="button" data-close-filters aria-pressed={rosterFilter === value} onClick={() => setRosterFilter(value)}><span>{label} ({count})</span><span aria-hidden="true">{rosterFilter === value ? "✓" : ""}</span></button>)}</div></SearchWithFilters><button ref={addStudentTriggerRef} type="button" aria-label="Agregar alumno a esta clase" title="Agregar alumno" aria-expanded={addingStudent} onClick={() => setAddingStudent(value => !value)} className="attendance-add-student">＋</button></div>
        {addingStudent && <div data-attendance-add-search ref={attachRoot} {...addNavigation.rootProps} onKeyDown={event => { if (!event.defaultPrevented && !event.nativeEvent.isComposing && event.key === "Escape") { event.preventDefault(); event.stopPropagation(); setAddingStudent(false); addStudentTriggerRef.current?.focus(); } }} className="m-3 rounded-xl border border-[var(--border-soft)] bg-[var(--surface)] p-3"><label className="text-xs text-[var(--foreground-muted)]">Buscar alumno activo<input data-attendance-input autoFocus ref={attachInput} {...addNavigation.inputProps} value={addStudentQuery} onChange={(event) => { setAddStudentQuery(event.target.value); addNavigation.changed(); }} placeholder="Nombre, apellido o teléfono" className={`${inputClass} mt-1`} /></label>{addNavigation.open && <div ref={attachList} {...addNavigation.listProps} aria-label="Alumnos activos para agregar" className="mt-2 overflow-hidden rounded-lg border border-[var(--border-soft)]">{!ready ? <p className="p-3 text-sm">Buscando alumnos…</p> : addableStudents.length ? addableStudents.map(student => <button key={student.id} type="button" {...addNavigation.optionProps(student)} className="flex min-h-11 w-full items-center justify-between gap-3 border-b border-[var(--border-soft)] px-3 py-2 text-left text-sm last:border-0"><span>{student.firstName} {student.lastName}</span><span className="text-xs text-[var(--foreground-muted)]">{student.phone}</span></button>) : <p className="p-3 text-sm text-[var(--foreground-muted)]">No se encontraron alumnos activos.</p>}</div>}</div>}
        {!ready || loadingRoster ? <p className="p-8 text-center text-[var(--foreground-muted)]">Cargando alumnos…</p> : rosterStudents.length === 0 ? <p className="p-8 text-center text-[var(--foreground-muted)]">No hay alumnos para esta búsqueda o filtro.</p> : <div className="attendance-roster" aria-label="Lista de asistencia">{rosterStudents.map((student, index) => <AttendanceStudentCard key={student.id} indicators={indicators[student.id]} profileImageUrl={studentPhotos.get(student.id)} historyHref={studentAttendanceHref(student.id, dailyContext)} onHistoryNavigate={rememberDailyContext} student={student} highlighted={student.id === targetStudentId} keyboardActive={index === activeRosterIndex} saving={saving} setRef={(node) => { if (node) rosterRefs.current.set(student.id, node); else rosterRefs.current.delete(student.id); }} onFocus={() => setActiveRosterIndex(index)} onKeyDown={(event) => handleRosterKey(index, event)} setStatus={(status) => setStatus(student.id, status)} />)}</div>}
      </section>
      {!lowActivityMode && historyMode && <div id="historial-asistencias" className="mt-5 scroll-mt-28">
        <div className="mb-3 flex items-center justify-between gap-2"><h2 className="text-lg font-bold">Historial y estadísticas</h2>{!historyMode && <Link href="/asistencias?view=history&mode=records#historial-asistencias" className="min-h-10 rounded-lg border border-zinc-700 px-3 py-2 text-sm text-yellow-300">Consultar historial</Link>}</div>
        {historyMode && <>
        <div className="mb-5 flex w-full flex-wrap rounded-xl border border-zinc-800 bg-zinc-900 p-1" role="tablist" aria-label="Período del historial">
          <Link href="/asistencias?view=history&mode=records" role="tab" aria-selected={periodHistoryMode && historyTab === "records"} className={`rounded-lg px-4 py-2 text-sm font-bold ${periodHistoryMode && historyTab === "records" ? "bg-yellow-400 text-zinc-950" : "text-zinc-400"}`}>Historial</Link>
          <Link href="/asistencias?view=history&mode=stats" role="tab" aria-selected={historyTab === "stats"} className={`rounded-lg px-4 py-2 text-sm font-bold ${historyTab === "stats" ? "bg-yellow-400 text-zinc-950" : "text-zinc-400"}`}>Estadísticas</Link>
          <Link href="/asistencias?view=history&mode=day" role="tab" aria-selected={!weeklyHistoryMode && !periodHistoryMode} className={`rounded-lg px-4 py-2 text-sm font-bold ${!weeklyHistoryMode && !periodHistoryMode ? "bg-yellow-400 text-zinc-950" : "text-zinc-400"}`}>Día</Link>
          <Link href="/asistencias?view=history&mode=week" role="tab" aria-selected={weeklyHistoryMode} className={`rounded-lg px-4 py-2 text-sm font-bold ${weeklyHistoryMode ? "bg-yellow-400 text-zinc-950" : "text-zinc-400"}`}>Semana</Link>
        </div>
        {periodHistoryMode ? <AttendancePeriodReport statistics={historyTab === "stats"}/> : weeklyHistoryMode ? <WeeklyAttendanceHistory /> : <AttendanceHistory summary={summary} />}
        </>}
      </div>}
      {!lowActivityMode && !historyMode && <div className="attendance-fixed-count" role="status"><span>Presentes: <strong>{counts.presentes}</strong> de {counts.total}</span><span className="text-xs text-[var(--foreground-muted)]">{saving ? "Guardando…" : saved ? "Guardado ✓" : "Guardado automático"}</span></div>}
      </div>
    </ModuleShell>
  );
}

function LowActivityView({ students, ready }: { students: DashboardLowActivityStudent[]; ready: boolean }) {
  return (
    <section className="rounded-2xl border border-zinc-800 bg-zinc-900/80 p-4 sm:p-5">
      <div className="flex flex-wrap items-start justify-between gap-3 border-b border-zinc-800 pb-4">
        <div>
          <p className="text-xs font-bold uppercase tracking-[0.18em] text-yellow-400">Atención hoy</p>
          <h1 className="mt-1 text-2xl font-bold">Alumnos con baja actividad</h1>
          <p className="mt-1 max-w-2xl text-sm text-zinc-400">Alumnos activos de clases sin asistencias presentes en los últimos 7 días.</p>
        </div>
        <Link href="/clases" replace className="min-h-11 rounded-xl border border-zinc-700 px-3 py-2 text-sm font-bold text-zinc-300">Volver</Link>
      </div>
      {!ready ? <p className="py-10 text-center text-zinc-500">Cargando alumnos…</p> : students.length === 0 ? <p className="py-10 text-center text-zinc-400">No hay alumnos con baja actividad.</p> : <div className="mt-4 grid gap-3">{students.map((student) => (
        <article key={student.studentId} className="rounded-xl border border-zinc-800 bg-zinc-950/70 p-4">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="truncate font-bold text-zinc-100">{student.studentName}</h2>
              <p className="mt-0.5 text-xs font-bold text-yellow-400">{student.serviceType}</p>
            </div>
            {student.phoneState === "valid" ? <a href={`https://wa.me/${student.phoneNormalized}`} target="_blank" rel="noreferrer" className="shrink-0 rounded-lg border border-emerald-500/40 px-3 py-2 text-sm font-bold text-emerald-300">Contactar</a> : <span className="shrink-0 text-xs text-zinc-500">{student.phoneState === "invalid" ? "Revisar teléfono" : "Sin teléfono"}</span>}
          </div>
          <dl className="mt-3 grid gap-2 text-sm sm:grid-cols-3">
            <div><dt className="text-xs text-zinc-500">Última asistencia</dt><dd className="mt-0.5 font-medium">{student.lastAttendanceDate ? new Intl.DateTimeFormat("es-AR", { day: "2-digit", month: "2-digit", year: "numeric", timeZone: "UTC" }).format(new Date(`${student.lastAttendanceDate}T12:00:00Z`)) : "Sin asistencias registradas"}</dd></div>
            <div><dt className="text-xs text-zinc-500">Días desde última asistencia</dt><dd className="mt-0.5 font-medium">{student.daysSinceLastAttendance === null ? "Más de 7 días" : `${student.daysSinceLastAttendance} días sin venir`}</dd></div>
            <div><dt className="text-xs text-zinc-500">Frecuencia semanal</dt><dd className="mt-0.5 font-medium">Plan: {student.weeklyFrequency} {student.weeklyFrequency === 1 ? "día" : "días"}/semana</dd></div>
          </dl>
        </article>
      ))}</div>}
    </section>
  );
}

function SummaryCard({ label, value, tone = "yellow" }: { label: string; value: string | number; tone?: "yellow" | "red" }) { return <div className="rounded-xl border border-zinc-800 bg-zinc-900 p-3"><p className="text-[10px] uppercase tracking-wide text-zinc-500">{label}</p><p className={`mt-1 text-lg font-bold ${tone === "red" ? "text-red-300" : "text-yellow-400"}`}>{value}</p></div>; }

function AttendanceCount({ label, value, tone, active, onSelect }: { label: string; value: number; tone: "present" | "absent" | "justified" | "pending"; active?: boolean; onSelect?: () => void }) {
  return <button type="button" onClick={onSelect} aria-pressed={active} aria-label={`Filtrar ${label}: ${value}`} className={`attendance-count attendance-count-${tone}`}><span>{label}</span><strong><MotionValue value={value} /></strong></button>;
}

function AttendanceHistory({ summary }: { summary: AttendanceGeneralSummary | null }) {
  return <section className="rounded-2xl border border-zinc-800 bg-zinc-900 p-5"><div className="grid gap-3 sm:grid-cols-2 lg:grid-cols-4"><SummaryCard label="Presentes hoy" value={`${summary?.today.present ?? 0}/${summary?.today.total ?? 0}`} /><SummaryCard label="Ausentes hoy" value={summary?.today.absent ?? 0} tone="red" /><SummaryCard label="Justificados hoy" value={summary?.today.justified ?? 0} /><SummaryCard label="Asistencia mensual" value={`${summary?.monthlyPercentage ?? 0}%`} /></div><div className="mt-5 border-t border-zinc-800 pt-5"><h2 className="font-semibold">Alumnos con ausencias recientes</h2><p className="mt-1 text-xs text-zinc-500">Dos o más ausencias durante los últimos 30 días.</p>{summary?.recentAbsences.length ? <div className="mt-4 grid gap-2 sm:grid-cols-2 lg:grid-cols-3">{summary.recentAbsences.map((student) => <div key={student.studentId} className="flex items-center justify-between rounded-xl bg-zinc-950 px-4 py-3 text-sm"><span>{student.studentName}</span><span className="font-bold text-red-300">{student.count} ausencias</span></div>)}</div> : <p className="mt-4 text-sm text-zinc-500">No hay alertas recientes.</p>}</div></section>;
}

function AttendanceStudentCard({
  student,
  indicators,
  profileImageUrl,
  highlighted,
  keyboardActive,
  saving,
  setRef,
  onFocus,
  onKeyDown,
  setStatus,
  historyHref,
  onHistoryNavigate,
}: {
  student: AttendanceRosterStudent;
  indicators?: { level: string; monthlyPresent: number };
  profileImageUrl?: string;
  highlighted: boolean;
  keyboardActive: boolean;
  saving: boolean;
  setRef: (node: HTMLElement | null) => void;
  onFocus: () => void;
  onKeyDown: (event: ReactKeyboardEvent<HTMLElement>) => void;
  setStatus: (status: AttendanceStatus) => void;
  historyHref: string;
  onHistoryNavigate: () => void;
}) {
  const confirmation = student.confirmation
    ? CONFIRMATION_LABEL[student.confirmation]
    : CONFIRMATION_LABEL.NONE;
  const initials = student.name.split(/\s+/).slice(0, 2).map(part => part[0]).join("").toLocaleUpperCase("es");

  return (
    <article
      ref={setRef}
      tabIndex={0}
      onFocus={onFocus}
      onKeyDown={onKeyDown}
      aria-label={`${student.name}. ${student.status ? STATUS_LABEL[student.status] : "Sin registrar"}`}
      className={`attendance-student-card attendance-student-${student.status ?? "pending"} ${highlighted || keyboardActive ? "attendance-student-highlight" : ""}`}
    >
      <div className="attendance-student-identity"><span className="attendance-student-avatar" aria-hidden="true">{profileImageUrl ? <img src={profileImageUrl} alt="" className="size-full rounded-full object-cover" /> : initials}</span><div className="min-w-0"><div className="flex items-center gap-1"><Link href={historyHref} onClick={onHistoryNavigate} className="font-semibold hover:text-[var(--brand-text)]">{student.name}</Link>{!student.assigned && <span title="Fuera de su horario habitual" aria-label="Fuera de su horario habitual" className="attendance-exception-icon">↗</span>}</div>{indicators && <p className="attendance-student-progress"><span className="attendance-rank"><BmMedalIcon size={13} />{indicators.level}</span><span aria-hidden="true">·</span><span>{indicators.monthlyPresent} asistencias este mes</span></p>}{student.confirmation && <p className="text-[11px] text-[var(--foreground-muted)]">Respuesta: {confirmation}</p>}</div></div>
      <div className="attendance-student-actions" role="group" aria-label={`Asistencia de ${student.name}`}>
        {STATUS_OPTIONS.map((status) => (
          <button
            key={status}
            type="button"
            disabled={saving}
            onClick={() => setStatus(status)}
            className={`attendance-status-button ${
              student.status === status
                ? status === "presente"
                  ? "attendance-status-present"
                  : status === "ausente"
                    ? "attendance-status-absent"
                    : "attendance-status-justified"
                : ""
            }`}
          >
            {STATUS_LABEL[status]}
          </button>
        ))}
      </div>
    </article>
  );
}
