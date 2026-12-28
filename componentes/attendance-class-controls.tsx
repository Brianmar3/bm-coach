"use client";
import { useState } from "react";
import { KeyboardDialog } from "@/componentes/keyboard-dialog";
import { BmCalendarIcon, BmChevronRightIcon } from "@/componentes/icons";
import type { WeeklyClassSchedule } from "@/types/gestion";

export function AttendanceClassControls({ date, schedule, schedules, total, onDate, onSchedule }: {
  date: string; schedule: WeeklyClassSchedule | null; schedules: WeeklyClassSchedule[]; total: number;
  onDate: (date: string) => void; onSchedule: (id: string) => void;
}) {
  const [choosing, setChoosing] = useState(false);
  return <>
    <section className="attendance-class-header attendance-class-controls">
      <div className="min-w-0 flex-1"><h2 className="break-words text-base font-bold">{schedule?.classType ?? "Sin horario fijo"}</h2><p className="text-xs text-[var(--foreground-muted)]" title="La lista de esta fecha respeta el estado del cliente y su sesión efectiva; puede diferir de las asignaciones semanales.">{total} en lista{schedule ? ` · ${schedule.students.length} asignados al horario` : ""}</p></div>
      <div className="attendance-control-fields"><label><span><BmCalendarIcon size={14}/> Fecha</span><input aria-label="Fecha de asistencia" type="date" value={date} onChange={event => onDate(event.target.value)} /></label><div><span className="attendance-control-label">Horario</span><button type="button" aria-haspopup="dialog" onClick={() => setChoosing(true)} className="attendance-schedule-choice"><span>{schedule ? `${schedule.startTime}–${schedule.endTime}` : "Elegir horario"}</span><BmChevronRightIcon size={16}/></button></div></div>
    </section>
    {choosing && <KeyboardDialog role="dialog" aria-modal="true" aria-label="Elegir horario de asistencia" onClose={() => setChoosing(false)} className="fixed inset-0 z-[95] grid place-items-center bg-black/65 p-3"><div className="max-h-[80dvh] w-full max-w-md overflow-y-auto rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-4 text-[var(--foreground)]"><div className="mb-3 flex items-center justify-between gap-2"><h2 className="font-bold">Elegir horario</h2><button type="button" onClick={() => setChoosing(false)} className="min-h-11 px-3">Cerrar</button></div><div className="space-y-2">{[{ id: "", label: "Sin horario fijo" }, ...schedules.map(item => ({ id: item.id, label: `${item.startTime}–${item.endTime} · ${item.classType}` }))].map(item => <button key={item.id} type="button" onClick={() => { onSchedule(item.id); setChoosing(false); }} aria-pressed={item.id === (schedule?.id ?? "")} className="min-h-11 w-full whitespace-normal rounded-xl border border-[var(--border-soft)] px-3 py-2 text-left text-sm aria-pressed:border-[var(--bm-accent)] aria-pressed:bg-[var(--bm-accent-soft)]">{item.label}</button>)}</div></div></KeyboardDialog>}
  </>;
}
