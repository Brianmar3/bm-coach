import type { WeeklyClassDay } from "../types/gestion.ts";
export const CLASS_WEEK_DAYS: { value: WeeklyClassDay; label: string; short: string }[] = [
  {value:"MONDAY",label:"Lunes",short:"Lun"},{value:"TUESDAY",label:"Martes",short:"Mar"},{value:"WEDNESDAY",label:"Miércoles",short:"Mié"},{value:"THURSDAY",label:"Jueves",short:"Jue"},{value:"FRIDAY",label:"Viernes",short:"Vie"},{value:"SATURDAY",label:"Sábado",short:"Sáb"},{value:"SUNDAY",label:"Domingo",short:"Dom"},
];
export function classToday() { return new Intl.DateTimeFormat("en-CA",{timeZone:"America/Argentina/Buenos_Aires"}).format(new Date()); }
export function validClassDate(value: string | null | undefined): value is string { if(!value||!/^\d{4}-\d{2}-\d{2}$/.test(value))return false; const date=new Date(value+"T12:00:00Z");return Number.isFinite(date.getTime())&&date.toISOString().slice(0,10)===value; }
export function shiftClassDate(value: string, amount: number) {const date=new Date(value+"T12:00:00Z");date.setUTCDate(date.getUTCDate()+amount);return date.toISOString().slice(0,10);}
export function classWeekStart(value: string) {return shiftClassDate(value,-((new Date(value+"T12:00:00Z").getUTCDay()+6)%7));}
export function classWeekDates(value: string) {const start=classWeekStart(value);return CLASS_WEEK_DAYS.map((day,index)=>({...day,date:shiftClassDate(start,index)}));}
export function chronologicalClasses<T extends { startTime:string;endTime:string;id:string }>(items: T[]) {return [...items].sort((a,b)=>a.startTime.localeCompare(b.startTime)||a.endTime.localeCompare(b.endTime)||a.id.localeCompare(b.id));}
export function classPlanningHref(date: string) {return `/clases/planificacion?date=${encodeURIComponent(date)}`;}
export function classTypeVariant(value: string) {return [...value.trim().toLocaleLowerCase("es")].reduce((sum,char)=>sum+char.charCodeAt(0),0)%3;}
