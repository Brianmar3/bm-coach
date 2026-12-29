"use client";

import Link from "next/link";
import { useFinancialPeriodRefresh } from "@/componentes/use-financial-period-refresh";
import { StudentConsistencyCard } from "@/componentes/student-consistency-card";
import { DashboardClassActions } from "@/componentes/dashboard-class-actions";
import { DashboardLayoutSections } from "@/componentes/dashboard-layout-sections";
import { useDashboardLayout } from "@/componentes/use-dashboard-layout";
import type { DashboardLayout } from "@/lib/dashboard-layout";
import { DashboardMotion, DashboardCounter, DashboardWeatherIcon } from "@/componentes/dashboard-motion";
import { dashboardProgress } from "@/lib/dashboard-presentation";
import styles from "@/componentes/trainer-dashboard.module.css";
import { MotionValue } from "@/componentes/motion-value";
import { useEffect, useRef, useState, type ReactNode } from "react";
import { DashboardFloatingActions } from "@/componentes/dashboard-floating-actions";
import { MoneyVisibilityButton, useMoneyVisibility } from "@/componentes/money-visibility";
import { useBrowserStore } from "@/lib/browser-store";
import { RANKING_PAGE_HREF } from "@/lib/ranking-navigation";
import type { DashboardData } from "@/types/dashboard";
import type { CoachSettings, PaymentAccountStatus } from "@/types/gestion";
import type { CurrentWeather } from "@/lib/weather";
import { BmStudentsIcon, BmWalletIcon, BmInfoIcon, BmCalendarIcon, BmAttendanceIcon, BmCheckIcon, BmChevronRightIcon, BmPaymentIcon, BmProgressIcon, BmRoutineIcon } from "@/componentes/icons";
import { completedWorkoutPriorityHref, completedWorkoutPrioritySubtitle } from "@/lib/dashboard-workout-priority";

const accountStyle: Record<PaymentAccountStatus, { label: string; className: string }> = {
  VENCIDA: { label: "Vencida", className: "bm-status bm-status-danger" },
  VENCE_PRONTO: { label: "Vence pronto", className: "bm-status bm-status-warning" },
  AL_DIA: { label: "Al día", className: "bm-status bm-status-success" },
  SIN_PAGOS: { label: "Sin pagos", className: "bm-status bm-status-warning" },
  SIN_CONFIGURAR: { label: "Sin configurar", className: "trainer-neutral-status bm-status bm-status-neutral" },
};

function money(value: number) {
  return new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);
}

function showDate(value: string, long = false) {
  if (!value) return "Sin definir";
  return new Date(`${value}T12:00:00`).toLocaleDateString("es-AR", long
    ? { weekday: "long", day: "numeric", month: "long", year: "numeric" }
    : { day: "2-digit", month: "short" });
}

async function responseError(response: Response) {
  try { return ((await response.json()) as { error?: string }).error ?? "No se pudo cargar el Dashboard."; }
  catch { return "No se pudo cargar el Dashboard."; }
}

export default function Home() {
  const dashboardLayout = useDashboardLayout();
  const [data, setData] = useState<DashboardData | null>(null);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);
  useFinancialPeriodRefresh(data?.financialAsOf ?? "", data?.financialTimeZone, Boolean(data), () => setReload(value => value + 1));
  const [weather, setWeather] = useState<CurrentWeather | null | undefined>(undefined);
  const { items: settings } = useBrowserStore<CoachSettings>("bm-coach-settings", []);
  const coachName = settings[0]?.coachName?.trim() || "Profe";

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/dashboard", { cache: "no-store", signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error(await responseError(response));
        return response.json() as Promise<DashboardData>;
      })
      .then((result) => { setData(result); setError(""); })
      .catch((loadError: unknown) => {
        if (loadError instanceof Error && loadError.name !== "AbortError") setError(loadError.message);
      })
      .finally(() => { if (!controller.signal.aborted) setLoading(false); });
    return () => controller.abort();
  }, [reload]);

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/weather", { signal: controller.signal })
      .then(async (response) => {
        if (!response.ok) throw new Error("WEATHER_UNAVAILABLE");
        return response.json() as Promise<{ weather: CurrentWeather | null }>;
      })
      .then((result) => setWeather(result.weather))
      .catch((loadError: unknown) => {
        if (!(loadError instanceof Error && loadError.name === "AbortError")) setWeather(null);
      });
    return () => controller.abort();
  }, []);

  return <main className="admin-page min-h-screen overflow-x-clip px-4 pb-24 pt-6 text-white sm:px-6 md:px-8 md:pt-9 md:pb-10 xl:px-10">
    <div className="mx-auto min-w-0 max-w-[1440px]">
      <DashboardMotion><Hero data={data} coachName={coachName} weather={weather} />
      {error && <section role="alert" className="mb-4 flex flex-col gap-3 rounded-2xl border border-red-400/30 bg-red-400/10 p-4 sm:flex-row sm:items-center sm:justify-between"><p className="text-sm text-red-200">{error}</p><button onClick={() => { setLoading(true); setError(""); setReload((value) => value + 1); }} className="rounded-lg bg-red-300 px-3 py-2 text-sm font-bold text-zinc-950">Reintentar</button></section>}
      {(loading && !data) || !dashboardLayout.ready ? <DashboardSkeleton /> : data && <DashboardContent data={data} layout={dashboardLayout.layout} />}</DashboardMotion>
    </div>
    <DashboardFloatingActions />
  </main>;
}

function Hero({ data, coachName, weather }: { data: DashboardData | null; coachName: string; weather: CurrentWeather | null | undefined }) {
  return <header className={styles.hero}>
    <div className={styles.heroCopy}>
      <p className={styles.eyebrow}>Tu centro de control</p>
      <h1>¡Hola, <span>{coachName}</span>!</h1>
      <p className={styles.date}><DashboardIcon name="calendar" />{data ? <time dateTime={data.today}>{showDate(data.today, true)}</time> : <span>Preparando tu jornada…</span>}</p>
    </div>
    <WeatherLine weather={weather} />
  </header>;
}

function WeatherLine({ weather }: { weather: CurrentWeather | null | undefined }) {
  if (weather === undefined) return <span aria-label="Cargando clima" className={styles.weatherLoading}>Consultando clima…</span>;
  if (!weather) return <span className={styles.weatherUnavailable}>Clima no disponible</span>;
  return <div className={styles.weather}><DashboardWeatherIcon condition={weather.condition} /><span><strong>{weather.temperatureC}°<small>C</small></strong><span>{weather.condition}</span></span></div>;
}

function DashboardContent({ data, layout = null }: { data: DashboardData; layout?: DashboardLayout | null }) {
  const metrics = data.metrics;
  const visibility = useMoneyVisibility();
  return <div className="space-y-3">
    {metrics.activeStudents === 0 && <section className={styles.onboarding}><p className="text-xs font-bold uppercase tracking-[.2em] text-[var(--brand-text)]">Primeros pasos</p><h2 className="mt-2 text-xl font-black">Tu espacio está listo</h2><p className="mt-1 text-sm text-[var(--foreground-muted)]">Agregá tu primer cliente para empezar a gestionar entrenamientos y seguimiento.</p><Link href="/alumnos?accion=nuevo" className="bm-button bm-button-primary mt-4 inline-flex min-h-11 items-center rounded-xl bg-yellow-400 px-4 font-black text-zinc-950">Agregar primer cliente</Link></section>}
    <section aria-label="Resumen general" className="grid grid-cols-2 gap-2.5">
      <MetricCard label="Clientes activos" value={<DashboardCounter value={metrics.activeStudents} />} href="/alumnos?estado=activo" icon={<DashboardIcon name="students" />} />
      <MetricCard
        label="Asistencia hoy"
        value={<><DashboardCounter value={metrics.attendanceToday} /><span className={styles.metricDenominator}> / {metrics.attendanceExpectedToday}</span></>}
        progress={metrics.attendanceClassesToday > 0 ? metrics.attendanceTodayPercentage : undefined}
        subtitle={metrics.attendanceClassesToday > 0 ? `${metrics.attendanceTodayPercentage}% completado` : "Sin clases programadas"}
        href="/asistencias?view=attendance"
        icon={<BmAttendanceIcon size={20} />}
        tone="green"
      />
    </section>

    {layout ? <DashboardLayoutSections layout={layout} cards={{
      attention: <AttentionToday data={data.attentionToday} visibility={visibility} />,
      agenda: <TodayClasses items={data.todayClasses} total={metrics.classesToday} />,
      payments: <PaymentsPanel data={data.income} metrics={metrics} visibility={visibility} />,
      activity: <AttendancePanel data={data.weeklyAttendance} summary={data.attendanceSummary} />,
      recent: <RecentStudents items={data.recentStudents} />,
      consistency: <StudentConsistencyCard />,
      ranking: <RankingPanel items={data.ranking} />,
      events: <EventsPanel events={data.upcomingEvents} />,
    }} /> : <>
    <AttentionToday data={data.attentionToday} visibility={visibility} />

    <section className="grid items-start gap-3 lg:grid-cols-[minmax(0,0.9fr)_minmax(0,1.1fr)]">
      <TodayClasses items={data.todayClasses} total={metrics.classesToday} />
      <PaymentsPanel data={data.income} metrics={metrics} visibility={visibility} />
    </section>

    <section className="grid gap-3 lg:grid-cols-2">
      <AttendancePanel data={data.weeklyAttendance} summary={data.attendanceSummary} />
      <RecentStudents items={data.recentStudents} />
    </section>

    <section className="grid gap-3 lg:grid-cols-[minmax(0,0.85fr)_minmax(0,1.15fr)]">
      <div className="min-w-0 space-y-3"><StudentConsistencyCard /><RankingPanel items={data.ranking} /></div>
      <EventsPanel events={data.upcomingEvents} />
    </section>
    </>}
  </div>;
}

function MetricCard({ label, value, subtitle, href, icon, progress, tone = "yellow" }: { label: string; value: ReactNode; subtitle?: string; href: string; icon: ReactNode; progress?: number; tone?: "yellow" | "green" | "red" }) {
  const colors = { yellow: "bg-yellow-400/10 text-[var(--brand-text)]", green: "bg-emerald-400/10 text-emerald-300", red: "bg-red-400/10 text-red-300" }[tone];
  return <Link href={href} data-dashboard-reveal className={styles.metric}>
    <span className={`${styles.metricIcon} ${colors}`}>{icon}</span>
    <span className={styles.metricCopy}><span className={styles.metricLabel}>{label}</span><strong className={styles.metricValue}>{value}</strong>{subtitle && <small>{subtitle}</small>}</span>
    {progress !== undefined && <span className={styles.progress} role="progressbar" aria-label={label} aria-valuemin={0} aria-valuemax={100} aria-valuenow={dashboardProgress(progress)}><span style={{ width: `${dashboardProgress(progress)}%` }} /></span>}
  </Link>;
}

function Panel({ title, subtitle, action, children, className = "", id }: { title: string; subtitle?: string; action?: ReactNode; children: ReactNode; className?: string; id?: string }) {
  return <article id={id} data-dashboard-reveal className={`${styles.panel} ${className}`}>
    <div className="flex items-start justify-between gap-3"><div><h2 className="text-base font-bold sm:text-lg">{title}</h2>{subtitle && <p className="mt-0.5 text-xs text-[var(--foreground-muted)] sm:text-sm">{subtitle}</p>}</div>{action}</div>
    {children}
  </article>;
}

function SectionLink({ href, children }: { href: string; children: ReactNode }) {
  return <Link href={href} className="inline-flex min-h-10 shrink-0 items-center text-xs font-bold text-[var(--brand-text)]/80 transition hover:text-[var(--brand-text)] focus-visible:text-[var(--brand-text)]">{children} →</Link>;
}

function AttentionToday({ data, visibility }: { data: DashboardData["attentionToday"]; visibility: ReturnType<typeof useMoneyVisibility> }) {
  const quotaCount = data.attentionCount;
  const quotaTitle = data.overdueCount && data.dueSoonCount ? `${quotaCount} cuotas requieren atención` : data.overdueCount ? `${data.overdueCount} ${data.overdueCount === 1 ? "cuota vencida" : "cuotas vencidas"}` : `${data.dueSoonCount} ${data.dueSoonCount === 1 ? "cuota por vencer" : "cuotas por vencer"}`;
  const quotaSubtitle = [data.overdueCount ? `${data.overdueCount} vencida${data.overdueCount === 1 ? "" : "s"}` : "", data.dueSoonCount ? `${data.dueSoonCount} por vencer` : ""].filter(Boolean).join(" · ");
  const opinions = data.opinionsToday;
  const rows = [
    opinions?.total ? { id: "opinions", title: `${opinions.total} opiniones recibidas hoy`, subtitle: "Ver opiniones de clases", href: "/clases?opiniones=hoy#opiniones", tone: "warning", icon: <span aria-hidden>💬</span> } : null,
    quotaCount ? { id: "quotas", title: quotaTitle, subtitle: quotaSubtitle, href: "/pagos", tone: data.overdueCount ? "danger" : "warning", icon: <BmPaymentIcon size={18}/> } : null,
    data.lowActivityStudentCount ? { id: "activity", title: `${data.lowActivityStudentCount} ${data.lowActivityStudentCount === 1 ? "cliente con baja actividad" : "clientes con baja actividad"}`, subtitle: "Sin asistencias en los últimos 7 días", href: "/asistencias?view=low-activity", tone: "warning", icon: <BmProgressIcon size={18}/> } : null,
    data.completedWorkoutCount ? { id: "workouts", title: `${data.completedWorkoutCount} ${data.completedWorkoutCount === 1 ? "entrenamiento completado" : "entrenamientos completados"}`, subtitle: completedWorkoutPrioritySubtitle(data.completedWorkouts), href: completedWorkoutPriorityHref(data.completedWorkouts), tone: "gold", icon: <BmRoutineIcon size={18}/> } : null,
    data.registeredPaymentCount ? { id: "payments", title: `${visibility.amount(money(data.registeredPaymentTotal))} registrados hoy`, subtitle: `${data.registeredPaymentCount} ${data.registeredPaymentCount === 1 ? "pago" : "pagos"}`, href: "/resumen-mensual", tone: "positive", icon: <BmCheckIcon size={18}/> } : null,
    ...data.birthdays.map((birthday) => ({ id: `birthday-${birthday.studentId}`, title: `Cumpleaños de ${birthday.studentName}`, subtitle: `${birthday.studentName} cumple años hoy.`, href: `/alumnos?studentId=${encodeURIComponent(birthday.studentId)}`, tone: "gold", icon: <span aria-hidden>🎂</span> })),
  ].filter((row): row is NonNullable<typeof row> => Boolean(row));
  const hasPriority = (opinions?.total ?? 0) > 0 || quotaCount > 0 || data.lowActivityStudentCount > 0 || data.completedWorkoutCount > 0 || data.birthdayCount > 0;
  const visibleRows = rows.filter((row) => hasPriority || row.id === "payments");
  const tones: Record<string, string> = { danger: "bg-red-400/10 text-red-300", warning: "bg-orange-400/10 text-orange-300", gold: "bg-yellow-400/10 text-[var(--brand-text)]", positive: "bg-emerald-400/10 text-emerald-300" };
  return <Panel title="ATENCIÓN HOY" subtitle="Prioridades de gestión" className={styles.attention}>
    {!hasPriority && <div className="mt-2.5 flex min-h-12 items-center gap-3 rounded-xl border border-emerald-400/15 bg-emerald-400/[.04] px-3 py-2"><span className="grid size-8 shrink-0 place-items-center rounded-full bg-emerald-400/10 text-emerald-300"><BmCheckIcon size={18}/></span><span><strong className="block text-sm text-emerald-200">Todo al día por hoy</strong><small className="text-xs text-[var(--foreground-muted)]">No hay prioridades pendientes.</small></span></div>}
    {visibleRows.length > 0 && <div className={styles.priorityList}>{visibleRows.map((row) => <Link key={row.id} href={row.href} data-tone={row.tone} className={styles.priorityRow}><span className={`grid size-8 shrink-0 place-items-center rounded-full ${tones[row.tone]}`}>{row.icon}</span><span className="min-w-0 flex-1"><strong className={styles.priorityTitle}>{row.title}</strong><small className={styles.prioritySubtitle}>{row.subtitle}</small></span><BmChevronRightIcon size={16} className="shrink-0 text-[var(--foreground-muted)]"/></Link>)}</div>}
  </Panel>;
}

function TodayClasses({ items, total }: { items: DashboardData["todayClasses"]; total: number }) {
  return <Panel title="Agenda de hoy" subtitle={total ? `${total} ${total === 1 ? "clase programada" : "clases programadas"}` : "Tu jornada de clases"} action={<SectionLink href="/clases">Ver agenda</SectionLink>}>
    <DashboardClassActions />
    <div className={styles.timeline}>{items.length ? items.map((item) => <Link href="/clases" key={item.id} className={styles.classRow}>
      <div className={styles.classTime}><p className="text-sm font-bold text-[var(--brand-text)]">{item.startTime}</p><p className="text-[11px] text-[var(--foreground-muted)]">{item.endTime}</p></div>
      <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{item.name}</p><p className={styles.classCounts}><span>{item.confirmed} confirmados</span><span>{item.attendance} presentes</span></p></div><span className="text-[var(--foreground-muted)]"><BmChevronRightIcon size={16} /></span>
    </Link>) : <EmptyState text="No hay clases programadas para hoy." href="/clases" action="Crear clase" />}</div>
    {total > items.length && <p className="mt-2 text-right text-[11px] text-[var(--foreground-muted)]">+{total - items.length} más en la agenda</p>}
  </Panel>;
}

function PaymentsPanel({ data, metrics, visibility }: { data: DashboardData["income"]; metrics: DashboardData["metrics"]; visibility: ReturnType<typeof useMoneyVisibility> }) {
  const max = Math.max(...data.map((item) => item.amount), 1);
  const [selectedDate, setSelectedDate] = useState("");
  const selected = data.find(day => day.date === selectedDate);
  const detail = useRef<HTMLDetailsElement>(null);
  function selectDay(date: string) { setSelectedDate(date); if (detail.current) detail.current.open = true; }
  return <Panel title="Cobros" subtitle="Mes actual · fecha efectiva de cobro" action={<SectionLink href="/pagos">Ver pagos</SectionLink>}>
    <div className="mt-2 flex flex-wrap items-center gap-x-2 gap-y-1"><strong className={styles.moneyValue}><MotionValue value={visibility.amount(money(metrics.monthIncome))} /></strong><MoneyVisibilityButton {...visibility} /><span className="text-xs text-[var(--foreground-muted)]">{metrics.monthPaymentCount} pagos registrados</span></div>
    <p className="mt-2 text-xs text-[var(--foreground-muted)]">Pendiente del mes: <strong className="text-[var(--brand-text)]">{metrics.pendingThisMonth == null ? "No disponible" : visibility.amount(money(metrics.pendingThisMonth))}</strong>{Boolean(metrics.pendingMissingCount) && " · Información mensual incompleta"}</p>
    <div className={`${styles.chart} mt-3 flex h-28 items-end gap-1`} data-empty={data.length === 0} role="group" aria-label="Cobros diarios del mes">{data.length === 0 && <p className={styles.emptyChart}>Sin cobros registrados en este período.</p>}{data.map(item => <button key={item.date} type="button" aria-label={`${showDate(item.date)}: ${visibility.amount(money(item.amount))}`} aria-pressed={selectedDate === item.date} title={`${showDate(item.date)}: ${visibility.amount(money(item.amount))}`} onClick={() => selectDay(item.date)} className="group flex h-full min-w-0 flex-1 flex-col justify-end rounded-sm focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--brand-text)]"><span className={`block w-full rounded-t-sm bg-gradient-to-t from-yellow-600/40 to-yellow-400 ${selectedDate === item.date ? "ring-1 ring-[var(--brand-text)]" : "group-hover:brightness-125"}`} data-motion-chart-bar style={{ height: `${item.amount ? Math.max(6, (item.amount / max) * 100) : 2}%` }}/></button>)}</div>
    <div aria-hidden className="mt-1 flex justify-between text-[10px] text-[var(--foreground-muted)]"><span>{data[0]?.label}</span><span>Día del mes</span><span>{data.at(-1)?.label}</span></div>
    <details ref={detail} className="mt-3 border-t border-[var(--input-border)] pt-2">
      <summary className="cursor-pointer py-1 text-xs font-semibold text-[var(--foreground-muted)]">Detalle de cobros{selected ? ` · ${showDate(selected.date)}` : " por día"}</summary>
      <label className="mt-2 flex items-center justify-between gap-2 text-xs text-[var(--foreground-muted)]">Día<select aria-label="Día de cobro" value={selectedDate} onChange={event => setSelectedDate(event.target.value)} className="min-h-9 min-w-0 rounded-lg border border-[var(--input-border)] bg-[var(--input-bg)] px-2 text-[var(--foreground)]"><option value="">Seleccionar día</option>{data.map(day => <option key={day.date} value={day.date}>{showDate(day.date)} · {visibility.amount(money(day.amount))}</option>)}</select></label>
      {selected && <><p className="mt-2 text-xs font-semibold text-[var(--brand-text)]">{visibility.amount(money(selected.amount))} · {selected.payments?.length ?? 0} pagos</p>{selected.payments?.length ? <ul aria-label="Pagos del día seleccionado" tabIndex={0} className="mt-1 max-h-48 overflow-x-hidden overflow-y-auto overscroll-contain divide-y divide-[var(--input-border)] [scrollbar-gutter:stable] focus-visible:outline-2 focus-visible:outline-[var(--brand-text)]">{selected.payments.map(payment => <li key={payment.id} className="py-2 text-xs"><div className="flex items-baseline justify-between gap-3"><strong className="min-w-0 break-words text-[var(--foreground)]">{payment.studentName}</strong><span className="shrink-0 font-semibold text-[var(--brand-text)]">{visibility.amount(money(payment.amount))}</span></div><p className="mt-0.5 text-[var(--foreground-muted)]">Cobro: {showDate(payment.paidDate)} · Cuota: {payment.billingPeriod ? new Date(`${payment.billingPeriod}-01T12:00:00Z`).toLocaleDateString("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }) : "Sin período registrado"}</p></li>)}</ul> : <p role="status" className="py-2 text-xs text-[var(--foreground-muted)]">Sin cobros en este día.</p>}</>}
    </details>
  </Panel>;
}

function RankingPanel({ items }: { items: DashboardData["ranking"] }) {
  return <Panel id="ranking" title="Ranking mensual" subtitle="Top 3 del mes" action={<SectionLink href={RANKING_PAGE_HREF}>Ver ranking</SectionLink>}>
    <ol className={styles.podium}>{items.length ? items.map((item, index) => <li key={item.studentId} data-place={index + 1} className={styles.podiumPlace}>
      <span className={styles.podiumMedal} aria-label={`Puesto ${index + 1}`}>{index === 0 && <BmCheckIcon size={14} />}{index + 1}</span>
      <span className={styles.podiumAvatar}>{initials(item.studentName)}</span>
      <span className={styles.podiumName} title={item.studentName}>{item.studentName}</span>
      <strong className={styles.podiumPoints}><DashboardCounter value={item.points} /> <small>pts</small></strong>
    </li>) : <li className={styles.emptyRanking}>Todavía no hay puntos registrados este mes.</li>}</ol>
  </Panel>;
}

function RecentStudents({ items }: { items: DashboardData["recentStudents"] }) {
  return <Panel title="Clientes recientes" subtitle="Últimas altas activas" action={<div className="flex items-center gap-2 sm:gap-3"><SectionLink href="/alumnos">Ver todos</SectionLink><Link href="/alumnos?accion=nuevo" aria-label="Agregar cliente" className="inline-flex min-h-10 items-center text-xs font-semibold text-[var(--foreground-muted)] transition hover:text-[var(--brand-text)]">+ Agregar</Link></div>}>
    <div className="mt-3 divide-y divide-zinc-800">{items.length ? items.map((item) => <Link href="/alumnos" key={item.id} className={`${styles.studentRow} flex items-center gap-3 py-2.5 first:pt-0 last:pb-0`}>
      <span className="grid h-9 w-9 shrink-0 place-items-center rounded-full bg-yellow-400/10 text-xs font-bold text-[var(--brand-text)]">{initials(item.studentName)}</span><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{item.studentName}</strong><span className="block truncate text-xs text-[var(--foreground-muted)]">{item.plan || "Plan sin configurar"}</span></span><span className={`shrink-0 rounded-full px-2 py-1 text-[11px] font-bold ${accountStyle[item.status].className}`}>{accountStyle[item.status].label}</span><span className="text-[var(--foreground-muted)]"><BmChevronRightIcon size={16} /></span>
    </Link>) : <p className="py-4 text-sm text-[var(--foreground-muted)]">Todavía no hay clientes activos.</p>}</div>
  </Panel>;
}

function AttendancePanel({ data, summary }: { data: DashboardData["weeklyAttendance"]; summary: DashboardData["attendanceSummary"] }) {
  const max = Math.max(...data.map((item) => item.present), 1);
  return <Panel title="Actividad semanal" subtitle="Asistencias de lunes a domingo" action={<SectionLink href="/asistencias?view=attendance">Ver detalle</SectionLink>}>
    <div className="mt-2 flex flex-wrap items-baseline gap-x-3 gap-y-1"><strong className={styles.activityValue}><DashboardCounter value={summary.totalAttendance} /> <small>asistencias</small></strong><span className="text-xs text-[var(--foreground-muted)]">{summary.weeklyAverage}% sobre registros · Mejor día: {summary.bestDay}</span></div>
    <div className={`${styles.chart} mt-3 flex h-28 items-end gap-2`} data-empty={data.length === 0} role="img" aria-label={`Asistencias de la semana: ${data.map(day => `${day.label} ${day.present}`).join(", ")}`}>{data.length === 0 && <p className={styles.emptyChart}>Sin asistencias registradas esta semana.</p>}{data.map(day => <div key={day.date} className="flex h-full min-w-0 flex-1 flex-col items-center justify-end"><span className="mb-1 text-[11px] font-semibold text-[var(--foreground-muted)]">{day.present}</span><div className="flex min-h-0 w-full flex-1 items-end justify-center"><span className="block w-full max-w-10 rounded-t-sm bg-gradient-to-t from-yellow-600/40 to-yellow-400" data-motion-chart-bar style={{ height: `${day.present ? Math.max(6, (day.present / max) * 100) : 2}%` }}/></div></div>)}</div>
    <div aria-hidden className="mt-1 flex gap-2 text-[10px] text-[var(--foreground-muted)]">{data.map(day => <span key={day.date} className="min-w-0 flex-1 text-center">{day.label}</span>)}</div>
  </Panel>;
}

function EventsPanel({ events }: { events: DashboardData["upcomingEvents"] }) {
  return <Panel title="Próximos eventos" subtitle="Hasta 3 eventos pendientes" action={<SectionLink href="/eventos">Ver agenda</SectionLink>}>
    <div className="mt-2.5 grid gap-2 sm:grid-cols-3">{events.length ? events.map((event) => <Link key={event.id} href="/eventos" className={`${styles.eventRow} bm-button bm-button-secondary flex min-h-14 items-center gap-3 rounded-xl border border-zinc-800 bg-black/20 px-3 py-2 transition hover:border-yellow-400/30`}>
      <span className="h-10 w-1 shrink-0 rounded-full" style={{ backgroundColor: event.color }} /><span className="min-w-0 flex-1"><strong className="block truncate text-sm">{event.title}</strong><span className="mt-0.5 block truncate text-xs capitalize text-[var(--foreground-muted)]">{showDate(event.date)} · {event.time}</span></span><span className="text-[var(--foreground-muted)]"><BmChevronRightIcon size={16} /></span>
    </Link>) : <div className="sm:col-span-3"><EmptyState text="No hay eventos programados." href="/eventos" action="Agregar evento" /></div>}</div>
  </Panel>;
}


function EmptyState({ text, href, action }: { text: string; href: string; action: string }) {
  return <div className={styles.empty}><p className="text-sm text-[var(--foreground-muted)]">{text}</p><Link href={href} className="mt-2 inline-block text-xs font-bold text-[var(--brand-text)]">{action} →</Link></div>;
}

function initials(name: string) {
  return name.split(/\s+/).filter(Boolean).slice(0, 2).map((part) => part[0]).join("").toUpperCase();
}

type IconName = "students" | "money" | "warning" | "calendar";

function DashboardIcon({ name }: { name: IconName }) {
  const icons = { students: BmStudentsIcon, money: BmWalletIcon, warning: BmInfoIcon, calendar: BmCalendarIcon };
  const Icon = icons[name];
  return <Icon size={20} />;
}

function DashboardSkeleton() {
  return <div className="animate-pulse space-y-3"><section className="grid grid-cols-2 gap-2.5">{Array.from({ length: 2 }, (_, index) => <div key={index} className="h-20 rounded-2xl bg-zinc-900" />)}</section><div className="h-36 rounded-2xl bg-zinc-900" /><section className="grid gap-3 lg:grid-cols-2">{Array.from({ length: 6 }, (_, index) => <div key={index} className="h-56 rounded-2xl bg-zinc-900" />)}</section></div>;
}
