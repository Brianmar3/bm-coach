"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { PasswordField } from "@/componentes/password-field";

type RecoveryState = { email: string | null; pendingEmail: string | null; enabled: boolean };

export function StudentRecoveryEmail() {
  const [state, setState] = useState<RecoveryState | null>(null);
  const [email, setEmail] = useState("");
  const edited = useRef(false);
  const [currentPassword, setCurrentPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    async function refresh() {
      try {
        const response = await fetch("/api/portal/password-recovery", { cache: "no-store", signal: controller.signal });
        if (!response.ok) throw new Error();
        const body = await response.json() as RecoveryState;
        if (controller.signal.aborted) return;
        setState(body);
        if (!edited.current) setEmail(body.pendingEmail ?? "");
      } catch { if (!controller.signal.aborted) setError("No pudimos consultar el correo de recuperación."); }
    }
    void refresh();
    window.addEventListener("focus", refresh);
    return () => { controller.abort(); window.removeEventListener("focus", refresh); };
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true); setError(""); setMessage("");
    try {
      const response = await fetch("/api/portal/password-recovery", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enroll", email, currentPassword }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "No pudimos solicitar la verificación.");
      setCurrentPassword("");
      setState((value) => value ? { ...value, pendingEmail: email.trim().toLowerCase() } : value);
      setMessage("El servicio de correo aceptó el enlace de verificación. Revisá tu bandeja y abrilo desde la misma cuenta de ArezGES. Vence en 30 minutos; al reenviar se invalida el enlace anterior.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No pudimos solicitar la verificación.");
    } finally { setBusy(false); }
  }

  return <section id="correo-recuperacion" className="mb-5 scroll-mt-36 space-y-4 rounded-3xl border border-[var(--border-soft)] bg-[var(--surface)] p-5 sm:p-6" aria-labelledby="recovery-email-heading">
    <h2 id="recovery-email-heading" className="font-bold">Correo de recuperación</h2>
    <p className="text-sm text-[var(--foreground-muted)]">Te permite recuperar tu contraseña si la olvidás. Solo se habilita cuando confirmás que el correo es tuyo.</p>
    {state && <div className="space-y-2 text-sm break-words">
      <p><strong>{state.email ? "Verificado" : state.pendingEmail ? "Pendiente de verificación" : "Sin correo verificado"}</strong>{state.email && <> · {state.email}</>}</p>
      {state.email && <p className="text-[var(--foreground-muted)]">Este correo conserva su validez hasta que confirmes otro.</p>}
      {state.pendingEmail && <p className="text-[var(--foreground-muted)]">Por verificar: <strong>{state.pendingEmail}</strong>. Podés corregirlo o reenviar el enlace. Este correo todavía no permite recuperar la contraseña.</p>}
    </div>}
    {state?.enabled ? <form onSubmit={submit} className="grid gap-4">
      <label className="text-sm font-medium" htmlFor="recovery-enroll-email">{state.email ? "Nuevo correo" : "Correo"}
        <input id="recovery-enroll-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => { edited.current = true; setEmail(event.target.value); }}
          className="mt-1 block min-h-12 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base" />
      </label>
      <PasswordField id="recovery-enroll-password" label="Contraseña actual" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
      <button type="submit" disabled={busy} className="min-h-11 w-fit rounded-xl bg-[#d7b36d] px-4 py-3 text-sm font-semibold text-[#21190e] disabled:opacity-65">{busy ? "Solicitando…" : state.pendingEmail === email.trim().toLowerCase() ? "Enviar o reenviar verificación" : "Enviar enlace de verificación"}</button>
    </form> : state ? <p className="text-sm text-[var(--foreground-muted)]">La verificación por correo no está disponible en este momento.</p> : !error ? <p role="status" className="text-sm text-[var(--foreground-muted)]">Consultando el correo de recuperación…</p> : null}
    {message && <p role="status" className="text-sm">{message}</p>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
