"use client";
import { Suspense } from "react";
import { ClassesSecondaryNav } from "@/componentes/classes-secondary-nav";
import styles from "./classes-agenda.module.css";
export function ClassesModuleHeader() {
  return <>
    <div className="admin-page px-4 sm:px-6 md:px-8 xl:px-10"><header className={styles.header}><h1>Clases</h1><p>Agenda, planificación y asistencias</p></header></div>
    <div className="sticky top-[calc(env(safe-area-inset-top)+4.5rem)] z-30 border-y border-[var(--border-soft)] bg-[var(--nav-bg)] px-4 backdrop-blur-xl md:px-8 xl:px-10"><div className="mx-auto max-w-7xl"><Suspense fallback={<div className="h-[54px]" aria-hidden="true" />}><ClassesSecondaryNav /></Suspense></div></div>
  </>;
}
