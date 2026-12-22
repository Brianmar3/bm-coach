"use client";

import { useEffect, useState, type FormEvent } from "react";
import { PasswordField } from "@/componentes/password-field";

export function StudentRecoveryEmail() {
  const [state, setState] = useState<{ email: string | null; enabled: boolean } | null>(null);
  const [email, setEmail] = useState("");
  const [currentPassword, setCurrentPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [message, setMessage] = useState("");
  const [error, setError] = useState("");

  useEffect(() => {
    const controller = new AbortController();
    fetch("/api/portal/password-recovery", { cache: "no-store", signal: controller.signal })
      .then((response) => {
        if (!response.ok) throw new Error();
        return response.json() as Promise<{ email: string | null; enabled: boolean }>;
      })
      .then(setState)
      .catch(() => { if (!controller.signal.aborted) setError("No pudimos consultar el correo de recuperación."); });
    return () => controller.abort();
  }, []);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    setMessage("");
    try {
      const response = await fetch("/api/portal/password-recovery", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ action: "enroll", email, currentPassword }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "No pudimos solicitar la verificación.");
      setCurrentPassword("");
      setMessage("Se envió la solicitud de verificación al servicio de correo. Revisá tu bandeja y abrí el enlace desde la misma cuenta de ArezGES.");
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No pudimos solicitar la verificación.");
    } finally { setBusy(false); }
  }

  return <section className="mt-5 space-y-4 rounded-3xl border border-[var(--border-soft)] bg-[var(--surface)] p-5 sm:p-6" aria-labelledby="recovery-email-heading">
    <h2 id="recovery-email-heading" className="font-bold">Correo de recuperación</h2>
    <p className="text-sm text-[var(--foreground-muted)]">{state?.email ? <>Correo verificado <strong>{state.email}</strong>. Conserva su validez hasta que confirmes otro.</> : "Vinculá un correo al que solo vos tengas acceso."}</p>
    {state?.enabled ? <form onSubmit={submit} className="grid gap-4">
      <label className="text-sm font-medium" htmlFor="recovery-enroll-email">{state.email ? "Nuevo correo" : "Correo"}
        <input id="recovery-enroll-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)}
          className="mt-1 block min-h-12 w-full rounded-xl border border-[var(--input-border)] bg-[var(--input-bg)] px-3 text-base" />
      </label>
      <PasswordField id="recovery-enroll-password" label="Contraseña actual" autoComplete="current-password" required value={currentPassword} onChange={(event) => setCurrentPassword(event.target.value)} />
      <button type="submit" disabled={busy} className="min-h-11 w-fit rounded-xl bg-[#d7b36d] px-4 text-sm font-semibold text-[#21190e] disabled:opacity-65">{busy ? "Solicitando…" : "Enviar enlace de verificación"}</button>
    </form> : state ? <p className="text-sm text-[var(--foreground-muted)]">La verificación por correo todavía no está disponible.</p> : !error ? <p role="status" className="text-sm text-[var(--foreground-muted)]">Consultando el correo de recuperación…</p> : null}
    {message && <p role="status" className="text-sm">{message}</p>}
    {error && <p role="alert" className="text-sm">{error}</p>}
  </section>;
}
