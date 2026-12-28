import Link from "next/link";
import { BmAttendanceIcon, BmCalendarIcon } from "@/componentes/icons";
import styles from "./trainer-dashboard.module.css";

export function DashboardClassActions() {
  return <div className={styles.agendaQuickActions}>
    <Link href="/asistencias?view=attendance" className={styles.agendaQuickAction} data-variant="primary"><BmAttendanceIcon size={17}/><span>Tomar asistencia</span></Link>
    <Link href="/clases/planificacion" className={styles.agendaQuickAction} data-variant="secondary"><BmCalendarIcon size={17}/><span>Planificar clases</span></Link>
  </div>;
}
