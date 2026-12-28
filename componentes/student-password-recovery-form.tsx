"use client";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { LoginCard, LoginPanel } from "@/componentes/login-card";
import { PasswordField } from "@/componentes/password-field";
import styles from "@/componentes/login-card.module.css";

type EmailLink = { action: "verify" | "reset"; token: string };

export function PasswordRecoveryForm({ enabled }: { enabled: boolean }) {
  const [link, setLink] = useState<EmailLink | null>(null);
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [confirmation, setConfirmation] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [done, setDone] = useState(false);
  const footer = <Link href="/portal/login?mode=student">Volver al acceso cliente</Link>;
  const title = link?.action === "verify" ? "Verificar correo" : link?.action === "reset" ? "Elegir contraseña nueva" : "Recuperar contraseña";

  useEffect(() => {
    function readEmailLink() {
      const fragment = new URLSearchParams(window.location.hash.slice(1));
      const token = fragment.get("token");
      const action = fragment.get("action");
      setLink(token && (action === "verificar" || action === "restablecer")
        ? { token, action: action === "verificar" ? "verify" : "reset" } : null);
      setDone(false);
      setError("");
      setPassword("");
      setConfirmation("");
    }
    readEmailLink();
    window.addEventListener("hashchange", readEmailLink);
    return () => window.removeEventListener("hashchange", readEmailLink);
  }, []);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (busy) return;
    setBusy(true);
    setError("");
    try {
      const response = await fetch("/api/portal/password-recovery", {
        method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify(link ? { ...link, password, confirmation } : { action: "request", email }),
      });
      const result = await response.json() as { error?: string };
      if (!response.ok) throw new Error(result.error ?? "No se pudo completar la solicitud.");
      if (link) window.history.replaceState(window.history.state, "", window.location.pathname);
      setPassword("");
      setConfirmation("");
      setDone(true);
    } catch (failure) {
      setError(failure instanceof Error ? failure.message : "No se pudo completar la solicitud.");
    } finally { setBusy(false); }
  }

  if (!enabled || done) {
    const message = !enabled ? "La recuperación por correo todavía no está disponible. Contactá a tu entrenador para restablecer el acceso."
      : link?.action === "verify" ? "Tu correo de recuperación quedó verificado."
      : link?.action === "reset" ? "Tu contraseña cambió. Iniciá sesión con la nueva contraseña."
      : "Registramos la solicitud. Si el correo está vinculado y el servicio puede procesarla, recibirás un enlace. Si no lo recibís, contactá a tu entrenador.";
    return <LoginPanel title={title} footer={footer}><p role="status" className={styles.help}>{message}</p></LoginPanel>;
  }

  return <LoginCard title={title} footer={footer} action={link?.action === "verify" ? "Confirmar correo" : link?.action === "reset" ? "Guardar contraseña" : "Solicitar enlace"} busy={busy} busyLabel="Procesando…" error={error} onSubmit={submit}>
    {link?.action === "verify" ? <p>Confirmá este correo para usarlo al recuperar tu cuenta de cliente.</p> :
      link?.action === "reset" ? <>
        <PasswordField id="reset-new-password" label="Contraseña nueva" autoComplete="new-password" required value={password} onChange={(event) => setPassword(event.target.value)} />
        <PasswordField id="reset-confirm-password" label="Confirmá la contraseña" autoComplete="new-password" required value={confirmation} onChange={(event) => setConfirmation(event.target.value)} />
      </> : <label htmlFor="recovery-email">Correo de recuperación<input id="recovery-email" type="email" autoComplete="email" required maxLength={254} value={email} onChange={(event) => setEmail(event.target.value)} /></label>}
  </LoginCard>;
}
