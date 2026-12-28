"use client";
import { BmStudentsIcon, BmUserIcon, BmUserPlusIcon, BmCheckIcon, BmCloseIcon, BmCalendarIcon, BmProgressIcon, BmChevronRightIcon } from "@/componentes/icons";
import type { clientIndicators, ClientFocus } from "@/lib/client-management";
import styles from "./client-indicators.module.css";

export function ClientIndicators({ stats, selected, select }: { stats: ReturnType<typeof clientIndicators>; selected: string; select: (value: "todos" | "activo" | "inactivo" | "nuevos") => void }) {
  const cards = [
    { id: "todos", label: "Total", value: stats.total, icon: BmStudentsIcon, tone: "brand" },
    { id: "activo", label: "Activos", value: stats.active, percentage: stats.activePercentage, icon: BmUserIcon, tone: "success" },
    { id: "inactivo", label: "Inactivos", value: stats.inactive, percentage: stats.inactivePercentage, icon: BmUserIcon, tone: "danger" },
    { id: "nuevos", label: "Nuevos este mes", value: stats.newCount, icon: BmUserPlusIcon, tone: "brand" },
  ] as const;
  return <section aria-label="Resumen de clientes" className={styles.stats}>{cards.map(card => <button key={card.id} type="button" data-tone={card.tone} aria-pressed={selected === card.id} disabled={card.value === null} onClick={() => select(card.id)} className={styles.stat}><span className={styles.icon}><card.icon size={23}/>{card.id === "activo" ? <BmCheckIcon size={12}/> : card.id === "inactivo" ? <BmCloseIcon size={12}/> : null}</span><span className={styles.label}>{card.label}</span><strong>{card.value ?? "—"}</strong>{"percentage" in card && <small>{card.percentage}% del total</small>}</button>)}</section>;
}
export function ClientFollowupLinks({ stats, focus, pending, error, select, retry }: { stats: ReturnType<typeof clientIndicators>; focus: ClientFocus; pending: boolean; error: string; select: (focus: ClientFocus) => void; retry: () => void }) {
  return <div className={styles.followup} aria-busy={pending}>{error ? <div role="alert" className={styles.failure}>{error}<button type="button" onClick={retry}>Reintentar</button></div> : <>{[
    { id: "vencimientos", label: "Próximos vencimientos", count: stats.dueCount, detail: "próximos 3 días", icon: BmCalendarIcon },
    { id: "actividad", label: "Baja actividad", count: stats.lowCount, detail: "sin asistencia reciente", icon: BmProgressIcon },
  ].map(item => <button key={item.id} type="button" disabled={item.count === null} aria-pressed={focus === item.id} onClick={() => select(item.id as ClientFocus)}><item.icon size={22}/><span><strong>{item.label}</strong><small>{item.count ?? "—"} {item.count === 1 ? "cliente" : "clientes"} · {item.detail}</small></span><BmChevronRightIcon size={16}/></button>)}</>}</div>;
}
