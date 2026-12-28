"use client";
import Link from "next/link";
import {usePathname,useSearchParams} from "next/navigation";
import {classesView} from "@/lib/classes-navigation";
import styles from "./classes-agenda.module.css";
export function ClassesSecondaryNav(){
 const pathname = usePathname();
 const searchParams = useSearchParams();
 const current = classesView(pathname, searchParams);
 return <nav aria-label="Navegación de Clases" className={styles.tabs}>
 <Link href="/clases" onNavigate={()=>window.scrollTo({top:0,behavior:"instant"})} aria-current={current==="calendar"?"page":undefined}>Agenda</Link>
 <Link href="/clases/planificacion" onNavigate={()=>window.scrollTo({top:0,behavior:"instant"})} aria-label="Planificación semanal" aria-current={current==="planning"?"page":undefined}>Planificación</Link>
 <Link href="/asistencias?view=attendance" onNavigate={()=>window.scrollTo({top:0,behavior:"instant"})} aria-current={current==="attendance"||current==="history"?"page":undefined}>Asistencias</Link>
 </nav>;
}
