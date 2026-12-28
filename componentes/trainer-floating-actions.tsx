"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { afterTrainerLayersClose } from "@/lib/trainer-back-layers";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";
import { useEscapeLayer } from "@/componentes/use-trainer-keyboard-interactions";

export type TrainerFloatingAction = {
  label: string;
  symbol: ReactNode;
  href?: string;
  onSelect?: () => void;
};

export function TrainerFloatingActions({
  actions,
  enabled = true,
  mode = "menu",
  title = "Acciones rápidas",
  description = "Elegí una acción para continuar.",
}: {
  actions: TrainerFloatingAction[];
  enabled?: boolean;
  mode?: "direct" | "menu";
  title?: string;
  description?: string;
}) {
  const [open, setOpen] = useState(false);
  const router = useRouter();
  const dialogId = useId();
  const triggerRef = useRef<HTMLButtonElement>(null);
  const firstActionRef = useRef<HTMLElement | null>(null);

  function close(restoreFocus = true) {
    setOpen(false);
    if (restoreFocus) requestAnimationFrame(() => triggerRef.current?.focus());
  }

  useEscapeLayer(open, () => close(), { priority: 60, triggerRef, back: true });

  useEffect(() => {
    if (!open) return;
    const previousOverflow = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    requestAnimationFrame(() => firstActionRef.current?.focus());
    return () => {
      document.body.style.overflow = previousOverflow;
    };
  }, [open]);

  if (!enabled || actions.length === 0) return null;
  const directAction = actions[0];
  const floatingClassName = "fixed bottom-[calc(env(safe-area-inset-bottom)+5.8rem)] right-4 z-[65] grid h-14 w-14 place-items-center rounded-full border border-yellow-100/30 bg-yellow-400 text-zinc-950 shadow-[0_10px_35px_rgba(250,204,21,.28)] transition hover:bg-yellow-300 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-yellow-100 focus-visible:ring-offset-2 focus-visible:ring-offset-black active:scale-95 md:right-6 md:h-16 md:w-16 lg:bottom-6";
  if (mode === "direct") return <>
    <div className="h-20" aria-hidden="true" />
    {directAction.href
      ? <Link href={directAction.href} data-trainer-floating-trigger aria-label={directAction.label} className={floatingClassName}><PlusIcon /></Link>
      : <button type="button" data-trainer-floating-trigger aria-label={directAction.label} onClick={directAction.onSelect} className={floatingClassName}><PlusIcon /></button>}
  </>;
  return <>
    <div className="h-20" aria-hidden="true" />
    <button ref={triggerRef} hidden={open} type="button" data-trainer-floating-trigger aria-label="Abrir acciones rápidas" aria-expanded={open} aria-controls={dialogId} onClick={() => setOpen((value) => !value)} className={floatingClassName}>
      <PlusIcon open={open} />
    </button>
    {open && <div className="fixed inset-0 z-[90] flex items-end bg-black/70 backdrop-blur-sm md:items-center md:justify-center md:p-6" onPointerDown={() => close()}>
      <section id={dialogId} role="dialog" aria-modal="true" aria-labelledby={`${dialogId}-title`} className="max-h-[85dvh] w-full overflow-y-auto rounded-t-3xl border border-[var(--border-soft)] bg-[var(--surface)] p-4 pb-[calc(1rem+env(safe-area-inset-bottom))] text-[var(--foreground)] shadow-2xl md:max-w-lg md:rounded-3xl md:p-5" onPointerDown={(event) => event.stopPropagation()}>
        <div className="mx-auto mb-4 h-1 w-10 rounded-full bg-zinc-700 md:hidden" />
        <div className="flex items-start justify-between gap-3"><div><p className="text-[10px] font-bold uppercase tracking-[.2em] text-yellow-400">Acciones rápidas</p><h2 id={`${dialogId}-title`} className="mt-1 text-lg font-bold">{title}</h2><p className="mt-1 text-xs text-zinc-500">{description}</p></div><button type="button" onClick={() => close()} className="grid h-10 w-10 place-items-center rounded-xl text-xl text-zinc-400 hover:bg-zinc-800" aria-label="Cerrar acciones rápidas">×</button></div>
        <div data-motion-list="floating-actions" className="mt-4 grid gap-2 sm:grid-cols-2">{actions.map((action, index) => {
          const className = "flex min-h-14 items-center gap-3 rounded-xl border border-[var(--border-soft)] bg-[var(--surface-elevated)] px-3 py-2.5 text-left text-sm font-semibold transition hover:border-[var(--bm-accent)] hover:bg-[var(--bm-accent-soft)]";
          const content = <><span aria-hidden="true" className="grid h-9 w-9 shrink-0 place-items-center rounded-lg bg-[var(--bm-accent-soft)] text-[var(--brand-text)]">{action.symbol}</span><span>{action.label}</span></>;
          const ref = index === 0 ? (node: HTMLElement | null) => { firstActionRef.current = node; } : undefined;
          return action.href
            ? <Link ref={ref} key={action.label} href={action.href} onClick={event => { if (event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return; event.preventDefault(); close(false); afterTrainerLayersClose(() => router.push(action.href!)); }} className={className}>{content}</Link>
            : <button ref={ref} key={action.label} type="button" onClick={() => { close(false); afterTrainerLayersClose(() => action.onSelect?.()); }} className={className}>{content}</button>;
        })}</div>
      </section>
    </div>}
  </>;
}

function PlusIcon({ open = false }: { open?: boolean }) {
  return <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" className={`h-6 w-6 transition-transform duration-200 md:h-7 md:w-7 ${open ? "rotate-45" : ""}`}><path d="M12 5v14M5 12h14" /></svg>;
}
