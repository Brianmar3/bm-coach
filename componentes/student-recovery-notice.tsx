"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { useExerciseRestTimer } from "@/componentes/rest-timer-provider";

// Deduplicate React effect replays. The durable source of truth is the server.
const claims = new Map<string, Promise<boolean>>();

export function StudentRecoveryNotice({ studentId }: { studentId: string }) {
  const [visible, setVisible] = useState(false);
  const { timer } = useExerciseRestTimer();
  const training = timer?.status === "running" || timer?.status === "paused";
  useEffect(() => {
    if (training) return;
    let stopped = false;
    let requested = false;
    let timeout: ReturnType<typeof setTimeout>;
    function schedule() {
      if (requested) return;
      clearTimeout(timeout);
      timeout = setTimeout(() => {
        if (document.visibilityState !== "visible" || !navigator.onLine || window.scrollY > 200
          || document.activeElement?.matches("input, textarea, select, [contenteditable=true]")
          || document.querySelector('[role="dialog"], [role="alertdialog"], [aria-modal="true"]')) return;
        requested = true;
        let claim = claims.get(studentId);
        if (!claim) {
          claim = fetch("/api/portal/recovery-notice", { method: "POST", cache: "no-store" })
            .then(async (response) => {
              if (!response.ok) throw new Error();
              return (await response.json() as { show: boolean }).show === true;
            });
          claims.set(studentId, claim);
        }
        void claim.then((show) => {
          if (stopped) return;
          claims.set(studentId, Promise.resolve(false));
          setVisible(show);
        }).catch(() => { claims.delete(studentId); requested = false; });
      }, 1200);
    }
    schedule();
    window.addEventListener("online", schedule);
    document.addEventListener("visibilitychange", schedule);
    document.addEventListener("focusout", schedule);
    document.addEventListener("pointerup", schedule);
    window.addEventListener("scroll", schedule, { passive: true });
    return () => {
      stopped = true;
      clearTimeout(timeout);
      window.removeEventListener("online", schedule);
      document.removeEventListener("visibilitychange", schedule);
      document.removeEventListener("focusout", schedule);
      document.removeEventListener("pointerup", schedule);
      window.removeEventListener("scroll", schedule);
    };
  }, [studentId, training]);

  if (!visible || training) return null;
  return <aside aria-label="Protegé tu cuenta" className="mb-4 rounded-2xl border border-[var(--border-soft)] bg-[var(--surface)] p-4 text-[var(--foreground)]">
    <p className="text-sm"><strong>Protegé tu cuenta.</strong> Vinculá un correo para recuperar tu contraseña cuando lo necesites.</p>
    <div className="mt-3 flex flex-wrap gap-3">
      <Link href="/portal/perfil/seguridad#correo-recuperacion" prefetch={false} onClick={() => setVisible(false)} className="inline-flex min-h-11 items-center rounded-xl bg-[#d7b36d] px-4 text-sm font-semibold text-[#21190e]">Vincular correo</Link>
      <button type="button" onClick={() => setVisible(false)} className="min-h-11 rounded-xl px-3 text-sm text-[var(--foreground-muted)]">Ahora no</button>
    </div>
  </aside>;
}
