"use client";

import { useRef, type ReactNode } from "react";
import { useDialogKeyboard } from "@/componentes/keyboard-dialog";
import { RoutineFloatingActions } from "@/componentes/routine-floating-actions";
import { BmDeleteIcon } from "@/componentes/icons";
import styles from "./routine-day-controls.module.css";

export function RoutineDayActions({ label, lastDay, disabled = false, remove, children }: { label: string; lastDay: boolean; disabled?: boolean; remove: () => void; children?: ReactNode }) {
  return <RoutineFloatingActions label={label} buttonClassName={styles.trigger} panelClassName={styles.menu}>
    {children}
    <button type="button" disabled={lastDay || disabled} onClick={remove}><BmDeleteIcon size={17}/>Eliminar día</button>
    {lastDay && <p>La rutina debe conservar al menos un día.</p>}
  </RoutineFloatingActions>;
}

export function ConfirmRoutineDayRemoval({ name, cancel, confirm, disabled = false }: { name: string; cancel: () => void; confirm: () => void; disabled?: boolean }) {
  const ref = useRef<HTMLElement>(null);
  const keyboard = useDialogKeyboard(ref, true, cancel, { priority: 145, history: false, dismissible: !disabled });
  return <div className={styles.backdrop}>
    <section ref={ref} tabIndex={-1} role="alertdialog" aria-modal="true" aria-label="Eliminar día de la rutina" aria-describedby="day-removal-description" className={styles.confirm} onKeyDown={keyboard}>
      <span className={styles.icon}><BmDeleteIcon size={24}/></span>
      <h2>¿Eliminar {name}?</h2>
      <p id="day-removal-description">Se quitarán este día y su contenido de la planificación actual. Los entrenamientos realizados y sus registros de progreso se conservan. Podés deshacer el cambio antes de guardar.</p>
      <div><button type="button" disabled={disabled} onClick={cancel}>Cancelar</button><button type="button" disabled={disabled} onClick={confirm}>Eliminar día</button></div>
    </section>
  </div>;
}
