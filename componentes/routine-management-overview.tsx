"use client";

import Link from "next/link";
import { BmRoutineIcon, BmFocusIcon, BmEditIcon, BmHistoryIcon } from "@/componentes/icons";
import type { RoutineManagementOverview } from "@/lib/routine-management-overview";
import type { RoutineStatusSection } from "@/lib/routine-list-organization";
import type { Student } from "@/types/gestion";
import styles from "./routine-management-overview.module.css";

export type RoutineManagementFilter = RoutineStatusSection | "sin-rutina";
export const routineManagementLabels: Record<RoutineManagementFilter, string> = {
  activas: "Rutinas activas", "sin-rutina": "Clientes sin rutina", borradores: "Borradores", archivadas: "Archivadas",
};

export function RoutineManagementIndicators({ counts, overview, ready, selected, select }: {
  counts: Record<RoutineStatusSection, number>; overview: RoutineManagementOverview | null; ready: boolean;
  selected: RoutineManagementFilter; select: (filter: RoutineManagementFilter) => void;
}) {
  return <nav aria-label="Indicadores de rutinas" className={styles.indicators}>
    {([ ["activas", BmRoutineIcon], ["sin-rutina", BmFocusIcon], ["borradores", BmEditIcon], ["archivadas", BmHistoryIcon] ] as const).map(([key, Icon]) =>
      <button type="button" key={key} aria-pressed={selected === key} onClick={() => select(key)} className={styles.indicator}>
        <Icon size={21} /><span>{routineManagementLabels[key]}</span>
        <strong>{!ready || (key === "sin-rutina" && !overview) ? "—" : key === "sin-rutina" ? overview!.clientsWithoutRoutine.length : counts[key]}</strong>
      </button>)}
  </nav>;
}

export function ClientsWithoutRoutine({ students, ready, failed = false }: { students: Student[]; ready: boolean; failed?: boolean }) {
  if (failed) return null;
  if (!ready) return <p role="status" className={styles.empty}>Cargando clientes sin rutina…</p>;
  if (!students.length) return <p className={styles.empty}>No hay clientes sin rutina que coincidan con los filtros.</p>;
  return <ul className={styles.clients}>{students.map(student => <li key={student.id}>
    <div><strong>{student.firstName} {student.lastName}</strong>
      <small>{student.serviceType === "MIXED" ? "Mixto" : "Personalizado"} · Sin rutina vigente</small></div>
    <Link href={`/alumnos?studentId=${encodeURIComponent(student.id)}`}>Ver ficha →</Link>
  </li>)}</ul>;
}

export function RoutineWeeklyProgress({ entry, loading = false, failed = false }: { entry?: RoutineManagementOverview["routines"][string]; loading?: boolean; failed?: boolean }) {
  if (failed) return <span className={styles.muted}>No disponible</span>;
  if (loading) return <span className={styles.muted}>Actualizando…</span>;
  if (!entry?.clients.length) return <span className={styles.muted}>Sin planificación vigente</span>;
  const render = (client: NonNullable<typeof entry>["clients"][number]) => <div key={client.studentId} className={styles.progress}>
    {entry.clients.length > 1 && <span>{client.name}</span>}
    <strong>{client.goal.progress}/{client.goal.target} días</strong>
    <span className={styles.track} role="progressbar" aria-label={`Objetivo semanal de ${client.name}`} aria-valuemin={0} aria-valuemax={client.goal.target} aria-valuenow={client.goal.progress}>
      <span style={{ width: `${client.goal.target ? client.goal.progress / client.goal.target * 100 : 0}%` }} />
    </span>
  </div>;
  return entry.clients.length === 1 ? render(entry.clients[0]) : <details className={styles.multi}><summary>{entry.clients.length} clientes</summary>{entry.clients.map(render)}</details>;
}
