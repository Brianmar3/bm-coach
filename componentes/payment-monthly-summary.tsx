"use client";
import { BmCalendarIcon, BmHistoryIcon, BmCheckIcon, BmUserIcon, BmWalletIcon, BmSettingsIcon } from "@/componentes/icons";
import { MoneyVisibilityButton, type useMoneyVisibility } from "@/componentes/money-visibility";
import type { PaymentDashboard } from "@/types/gestion";
import styles from "./payment-monthly-summary.module.css";

export type MonthlyOverviewFilter = "TODOS" | "VENCIDA" | "VENCE_MES" | "AL_DIA" | "SIN_PAGOS" | "SIN_CONFIGURAR" | "PAGADOS_MES" | "PENDIENTES_MES";
const money = (value: number) => new Intl.NumberFormat("es-AR", { style: "currency", currency: "ARS", maximumFractionDigits: 0 }).format(value);
export function PaymentMonthlySummary({ data, ready, filter, select, visibility }: { data: PaymentDashboard; ready: boolean; filter: string; select: (filter: MonthlyOverviewFilter) => void; visibility: ReturnType<typeof useMoneyVisibility> }) {
  const { summary } = data;
  const partial = Boolean(summary.pendingMissingCount);
  const month = data.asOf ? new Intl.DateTimeFormat("es-AR", { month: "long", year: "numeric", timeZone: "UTC" }).format(new Date(data.asOf + "T12:00:00Z")) : "Mes actual";
  const cards = [
    { id: "VENCIDA", label: "Vencidos", value: summary.overdueCount, icon: BmHistoryIcon, tone: "danger" },
    { id: "VENCE_MES", label: "Por vencer este mes", value: summary.dueSoonCount, icon: BmCalendarIcon, tone: "warning" },
    { id: "AL_DIA", label: "Al día", value: summary.currentCount, icon: BmCheckIcon, tone: "success" },
    { id: "SIN_PAGOS", label: "Sin pagos", value: summary.noPaymentCount, icon: BmUserIcon, tone: "brand" },
    { id: "SIN_CONFIGURAR", label: "Sin configurar", value: summary.unconfiguredCount, icon: BmSettingsIcon, tone: "neutral" },
  ] as const;
  return <section className={styles.overview} aria-label="Resumen financiero mensual" aria-busy={!ready}>
    <p className={styles.month}>{month}</p>
    <div className={styles.collected}><button type="button" disabled={!ready} aria-pressed={filter === "PAGADOS_MES"} onClick={() => select("PAGADOS_MES")}><span>Cobrado este mes</span><strong>{ready ? visibility.amount(money(summary.collectedThisMonth)) : "…"}</strong><small>{ready ? summary.paymentCountThisMonth ?? 0 : "—"} pagos registrados este mes</small></button><MoneyVisibilityButton {...visibility}/></div>
    <div className={styles.cards}>{cards.map(card => <button key={card.id} type="button" disabled={!ready} data-tone={card.tone} aria-pressed={filter === card.id} onClick={() => select(card.id)}><card.icon size={20}/><span>{card.label}<strong>{ready ? card.value : "—"}</strong></span></button>)}</div>
    <p className={styles.hint}>Estados por cliente activo. Por vencer: próximos 5 días, hasta el último día del mes.</p>
    <button type="button" className={styles.pending} disabled={!ready || summary.pendingThisMonth == null} aria-pressed={filter === "PENDIENTES_MES"} onClick={() => select("PENDIENTES_MES")}><span>Pendiente del mes{partial && summary.pendingThisMonth != null ? " · Cálculo parcial" : ""}<strong>{!ready ? "…" : summary.pendingThisMonth == null ? "No disponible" : visibility.amount(money(summary.pendingThisMonth))}</strong></span><BmWalletIcon size={24}/></button>
    {ready && partial && <div className={styles.hint}>
      {summary.pendingExclusions ? (Object.entries(summary.pendingExclusions) as [keyof NonNullable<typeof summary.pendingExclusions>, number][]).filter(([, count]) => count > 0).map(([reason, count]) => <p key={reason}>{count} {count === 1 ? "cliente" : "clientes"} {({ unconfigured: "sin configuración de pago", missingObligation: "sin obligación registrada para el mes", invalidAmount: "con importe de obligación inválido", invalidDate: "con fecha de obligación inválida" })[reason]} {count === 1 ? "no incluido" : "no incluidos"} en el cálculo.</p>) : <p>{summary.pendingMissingCount} clientes con información mensual incompleta no incluidos en el cálculo.</p>}
      {summary.pendingThisMonth == null && <p>No hay obligaciones calculables del mes. Revisá los registros en Resumen mensual.</p>}
    </div>}
  </section>;
}
