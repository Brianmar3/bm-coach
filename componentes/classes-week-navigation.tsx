"use client";
import { CLASS_WEEK_DAYS, classToday, classWeekDates, shiftClassDate } from "@/lib/classes-agenda";
import styles from "./classes-agenda.module.css";
export function ClassesWeekNavigation({ date, onChange, counts = {}, suspended = [], planning = false, loading = false }: {date:string;onChange:(date:string)=>void;counts?:Record<string,number>;suspended?:string[];planning?:boolean;loading?:boolean}) {
  const days=classWeekDates(date),today=classToday();
  const label=(value:string)=>new Intl.DateTimeFormat("es-AR",{day:"numeric",month:"short",timeZone:"UTC"}).format(new Date(value+"T12:00:00Z"));
  return <section className={styles.week} aria-label={planning?"Semana de planificación":"Semana de clases"}>
    <div className={styles.weekTools}><button type="button" aria-label="Semana anterior" onClick={()=>onChange(shiftClassDate(date,-7))}>←</button><strong>{label(days[0].date)} – {label(days[6].date)}</strong><button type="button" aria-label="Semana siguiente" onClick={()=>onChange(shiftClassDate(date,7))}>→</button><button type="button" className={styles.today} onClick={()=>onChange(today)}>{planning?"Esta semana":"Hoy"}</button></div>
    <div className={styles.days}>{days.map((day,index)=>{const count=counts[day.date]??0,closed=suspended.includes(day.date);return <button type="button" key={day.date} aria-pressed={day.date===date} aria-current={day.date===today?"date":undefined} aria-label={`${CLASS_WEEK_DAYS[index].label} ${label(day.date)}${loading?", cargando":closed?", suspendido":`, ${count} ${planning?"planificaciones":"clases"}`}`} className={styles.day} onClick={()=>onChange(day.date)}><span>{day.short}</span><strong>{Number(day.date.slice(-2))}</strong><small>{loading?"…":closed?"—":count>0?`${count} ${planning?"plan.":"cl."}`:planning?"Pend.":"·"}</small></button>;})}</div>
  </section>;
}
