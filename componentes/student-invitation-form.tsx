"use client";

import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, type CSSProperties, type FormEvent } from "react";
import { WorkspaceBrandLogo } from "@/componentes/workspace-brand-logo";
import { StudentGuideField as Field, StudentGuideProgress } from "@/componentes/student-guide";
import { workspaceOnboardingVariables, type WorkspaceBranding } from "@/lib/workspace-branding";
import { invitationPasswordRequirements } from "@/lib/student-invitation-password";
import { initialSignupForm, signupStepError, type SignupForm } from "@/lib/student-signup-form";
import { finishOfflineLogout, reconcileOfflineLogin } from "@/lib/offline-training-client";
import { BmEyeIcon, BmEyeOffIcon } from "@/componentes/icons";

type Verification = { email: string; expiresAt: number; verified: boolean };
const titles = ["Tus datos", "Verificá tu correo", "Tu acceso"];

export function StudentInvitationForm({ token, branding }: { token: string; branding: Pick<WorkspaceBranding, "accentColor" | "logoMode" | "displayName"> }) {
  const [step, setStep] = useState(1);
  const [form, setForm] = useState<SignupForm>(initialSignupForm);
  const [verification, setVerification] = useState<Verification | null>(null);
  const [deferredEmail, setDeferredEmail] = useState<string | null>(null);
  const [code, setCode] = useState("");
  const [attemptsLeft, setAttemptsLeft] = useState(5);
  const [now, setNow] = useState(0);
  const [retryAt, setRetryAt] = useState(0);
  const [saving, setSaving] = useState(false);
  const inFlight = useRef(false);
  const [done, setDone] = useState(false);
  const [error, setError] = useState("");
  const [accessRequired, setAccessRequired] = useState(false);
  const [message, setMessage] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [logoFailed, setLogoFailed] = useState(false);
  const [signedIn, setSignedIn] = useState(false);
  const heading = useRef<HTMLHeadingElement>(null);
  const email = form.email.trim().toLowerCase();
  const verified = verification?.verified === true && verification.email === email && verification.expiresAt > now;
  const waiting = Math.max(0, Math.ceil((retryAt - now) / 1000));
  const expired = verification !== null && verification.expiresAt <= now;

  useEffect(() => {
    if (done || (!verification && !retryAt)) return;
    const interval = window.setInterval(() => setNow(Date.now()), 1000);
    return () => window.clearInterval(interval);
  }, [verification, retryAt, done]);
  useEffect(() => { if (step > 1) heading.current?.focus({ preventScroll: true }); }, [step]);

  function update(key: keyof SignupForm, value: string) {
    setForm((current) => ({ ...current, [key]: value }));
    setError("");
    setAccessRequired(false);
    if (key === "email") { setVerification(null); setDeferredEmail(null); setCode(""); setAttemptsLeft(5); setMessage(""); }
  }
  function back() { if (step > 1 && !inFlight.current) { setStep(step - 1); setError(""); setMessage(""); } }
  async function emailAction(action: "send" | "verify" | "defer") {
    if (inFlight.current) return;
    const invalid = signupStepError(form, 2);
    if (invalid) { setError(invalid); return; }
    if (action !== "defer" && !email) { setError("Ingresá un correo válido."); return; }
    if (action === "verify" && !/^\d{6}$/.test(code)) { setError("Ingresá el código de 6 dígitos."); return; }
    inFlight.current = true; setSaving(true); setError(""); setMessage("");
    try {
      const response = await fetch(`/api/student-invitations/${token}/email`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ action, email, ...(action === "verify" ? { code } : {}) }) });
      const result = await response.json() as { error?: string; code?: string; canDefer?: boolean; sent?: boolean; verified?: boolean; retryAfter?: number; expiresAt?: string; remainingAttempts?: number };
      const at = Date.now(); setNow(at);
      if (result.retryAfter) setRetryAt(at + Math.min(3600, Math.max(0, result.retryAfter)) * 1000);
      if (!response.ok) {
        if (action !== "verify" || result.code === "REGISTRATION_DATA_CONFLICT") { setDeferredEmail(null); setVerification(null); }
        if (typeof result.remainingAttempts === "number") setAttemptsLeft(result.remainingAttempts);
        if (action === "send" && !result.retryAfter && result.code !== "REGISTRATION_DATA_CONFLICT") setRetryAt(at + 60_000);
        throw new Error(result.error ?? "No pudimos verificar el correo.");
      }
      if (action === "defer") {
        if (result.canDefer !== true) throw new Error("No pudimos comprobar los datos. Intentá nuevamente.");
        setDeferredEmail(email); setVerification(null); setStep(3); return;
      }
      const expiresAt = Date.parse(result.expiresAt ?? "");
      if (!Number.isFinite(expiresAt) || (action === "send" ? result.sent !== true : result.verified !== true)) throw new Error("No pudimos confirmar la operación.");
      setVerification({ email, expiresAt, verified: action === "verify" });
      if (action === "send") { setCode(""); setAttemptsLeft(5); setMessage("El servicio de correo aceptó el código. Revisá tu bandeja y correo no deseado. Vence en 10 minutos."); }
      else { setCode(""); setMessage("Correo verificado. Podés continuar con tu acceso."); }
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos verificar el correo."); }
    finally { inFlight.current = false; setSaving(false); }
  }

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault(); if (inFlight.current) return;
    const emailVerification = deferredEmail === email ? "later" : "verified";
    const invalid = signupStepError(form, step, emailVerification);
    if (invalid) { setError(invalid); return; }
    if (step === 1) {
      inFlight.current = true; setSaving(true); setError(""); setAccessRequired(false);
      try {
        const response = await fetch(`/api/student-invitations/${token}/phone`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ phone: form.phone }) });
        const result = await response.json() as { error?: string; code?: string; available?: boolean };
        if (!response.ok || result.available !== true) {
          setAccessRequired(result.code === "ACCOUNT_ACCESS_REQUIRED");
          throw new Error(result.error ?? "No pudimos comprobar los datos. Intentá nuevamente.");
        }
        setStep(2);
      } catch (cause) { setError(cause instanceof Error ? cause.message : "No pudimos comprobar los datos."); }
      finally { inFlight.current = false; setSaving(false); }
      return;
    }
    if (!verified && deferredEmail !== email) { setStep(2); setError("Verificá el correo o elegí Verificar más tarde para continuar."); return; }
    if (step === 2) { setStep(3); setError(""); setMessage(""); return; }
    inFlight.current = true; setSaving(true); setError("");
    try {
      const response = await fetch(`/api/student-invitations/${token}`, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ ...form, emailVerification }) });
      const result = await response.json() as { error?: string; code?: string };
      if (!response.ok) {
        setAccessRequired(result.code === "ACCOUNT_ACCESS_REQUIRED");
        if (result.code === "EMAIL_VERIFICATION_REQUIRED") { setVerification(null); setStep(2); }
        if (result.code === "REGISTRATION_DATA_CONFLICT") { setVerification(null); setDeferredEmail(null); setStep(2); }
        throw new Error(result.error || "No se pudo crear la cuenta.");
      }
      // A login failure must never restart a completed registration.
      try {
        await finishOfflineLogout();
        const login = await fetch("/api/portal/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username: form.username, password: form.password }) });
        if (login.ok) {
          const session = await login.json() as { offlineIdentity?: { studentId: string; workspaceId: string | null } };
          await reconcileOfflineLogin(session.offlineIdentity).catch(() => {}); setSignedIn(true);
        }
      } catch { /* The normal login remains available. */ }
      setForm((current) => ({ ...current, password: "", confirmPassword: "" })); setDone(true);
    } catch (cause) { setError(cause instanceof Error ? cause.message : "No se pudo crear la cuenta."); }
    finally { inFlight.current = false; setSaving(false); }
  }

  const brand = <div className="signup-brand">{branding.logoMode === "CUSTOM" && !logoFailed ? <Image unoptimized src={`/api/student-invitations/${token}/logo`} alt={`Logo de ${branding.displayName}`} width={40} height={40} onError={() => setLogoFailed(true)} /> : <WorkspaceBrandLogo branding={{ ...branding, logoMode: logoFailed ? "DEFAULT" : branding.logoMode, customLogoUrl: "" }} className="h-10 w-10" />}<strong>{branding.displayName}</strong></div>;
  return <main className="workspace-brand onboarding-shell signup-guide" style={workspaceOnboardingVariables(branding.accentColor) as CSSProperties}><div className="onboarding-aurora" /><div className="onboarding-phone">
    {done ? <section className="onboarding-confirm"><h1>Tu cuenta está lista</h1><p>{deferredEmail === email ? "Podés agregar o verificar tu correo después desde Perfil → Ajustes → Seguridad. " : "Tu correo ya está verificado para recuperar tu contraseña. "}{signedIn ? "Continuá con tu perfil inicial." : "Ingresá con tu usuario y contraseña para continuar."}</p><Link href={signedIn ? "/portal" : "/portal/login?mode=student"} className="onboarding-primary">Entrar a ArezGES</Link><small>Ya no necesitás el enlace de invitación.</small></section> : <form onSubmit={submit} className="onboarding-form" aria-busy={saving}>
      <StudentGuideProgress hideBack step={step} total={3} onBack={back} disabled={saving || step === 1} />
      {brand}
      <div className="onboarding-content"><h1 ref={heading} tabIndex={-1}>{titles[step - 1]}</h1><p>{step === 1 ? `Tu entrenador te invitó a ${branding.displayName}.` : step === 2 ? "Confirmá que el correo es tuyo para poder recuperar tu cuenta." : "Elegí tu usuario y una contraseña segura."}</p>
      <fieldset disabled={saving} className="onboarding-fields">
        {step === 1 && <>
          <Field id="signup-firstName" label="Nombre"><input id="signup-firstName" name="firstName" required maxLength={80} autoComplete="given-name" enterKeyHint="next" value={form.firstName} onChange={e => update("firstName", e.target.value)} /></Field>
          <Field id="signup-lastName" label="Apellido"><input id="signup-lastName" name="lastName" required maxLength={80} autoComplete="family-name" enterKeyHint="next" value={form.lastName} onChange={e => update("lastName", e.target.value)} /></Field>
          <Field id="signup-phone" label="Teléfono"><input id="signup-phone" name="phone" required type="tel" inputMode="tel" maxLength={40} autoComplete="tel" enterKeyHint="next" value={form.phone} onChange={e => update("phone", e.target.value)} /></Field>
        </>}
        {step === 2 && <>
          <Field id="signup-email" label="Correo electrónico (opcional)"><input id="signup-email" name="email" type="email" maxLength={254} autoComplete="email" autoCapitalize="none" value={form.email} onChange={e => update("email", e.target.value)} /></Field>
          <button type="button" className="onboarding-secondary signup-code-action" disabled={saving || waiting > 0} onClick={() => void emailAction("send")}>{waiting > 0 ? `Reenviar en ${waiting} s` : verification ? "Reenviar código" : "Enviar código"}</button>
          {!verified && <button type="button" className="signup-help min-h-11 text-left underline underline-offset-4" disabled={saving} onClick={() => void emailAction("defer")}>Verificar más tarde</button>}
          {verification && !verified && <>
            <Field id="signup-code" label="Código de 6 dígitos"><input id="signup-code" type="text" inputMode="numeric" autoComplete="one-time-code" pattern="[0-9]{6}" maxLength={6} value={code} onChange={e => setCode(e.target.value.replace(/\D/g, "").slice(0, 6))} aria-describedby="signup-code-help" /></Field>
            <p id="signup-code-help" className="signup-help">{expired ? "El código venció. Solicitá uno nuevo." : attemptsLeft === 0 ? "Se agotaron los intentos. Solicitá un código nuevo." : `Quedan ${attemptsLeft} intentos. Cada reenvío invalida el código anterior.`}</p>
            <button type="button" className="onboarding-secondary signup-code-action" disabled={saving || expired || attemptsLeft === 0 || code.length !== 6} onClick={() => void emailAction("verify")}>Confirmar código</button>
          </>}
          {verified && <p role="status" className="signup-verified">Correo verificado</p>}
        </>}
        {step === 3 && <>
          <Field id="signup-username" label="Nombre de usuario"><input id="signup-username" name="username" required minLength={3} maxLength={80} autoCapitalize="none" autoComplete="username" value={form.username} onChange={e => update("username", e.target.value)} /></Field>
          <Field id="invitation-password" label="Contraseña"><input name="password" id="invitation-password" required type={showPassword ? "text" : "password"} minLength={10} maxLength={128} autoComplete="new-password" value={form.password} onChange={e => update("password", e.target.value)} aria-describedby="invitation-password-checklist" /><button type="button" className="signup-eye" aria-label={showPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={showPassword} onMouseDown={e => e.preventDefault()} onClick={() => setShowPassword(!showPassword)}>{showPassword ? <BmEyeOffIcon size={20} /> : <BmEyeIcon size={20} />}</button></Field>
          <Field id="invitation-confirm-password" label="Confirmar contraseña"><input name="confirmPassword" id="invitation-confirm-password" required type={showConfirmPassword ? "text" : "password"} minLength={10} maxLength={128} autoComplete="new-password" value={form.confirmPassword} onChange={e => update("confirmPassword", e.target.value)} /><button type="button" className="signup-eye" aria-label={showConfirmPassword ? "Ocultar contraseña" : "Mostrar contraseña"} aria-pressed={showConfirmPassword} onMouseDown={e => e.preventDefault()} onClick={() => setShowConfirmPassword(!showConfirmPassword)}>{showConfirmPassword ? <BmEyeOffIcon size={20} /> : <BmEyeIcon size={20} />}</button></Field>
          <ul id="invitation-password-checklist" aria-label="Requisitos de contraseña" className="signup-help">{invitationPasswordRequirements(form.password).map(item => <li key={item.id} className={item.met ? "text-[var(--success)]" : "text-[var(--foreground-muted)]"}><span aria-hidden="true">{item.met ? "✓" : "○"}</span> <span className="sr-only">{item.met ? "Cumplido: " : "Pendiente: "}</span>{item.label}</li>)}</ul>
        </>}
      </fieldset></div>
      <footer>{message && <p role="status" className="signup-help">{message}</p>}{error && <p role="alert" className="onboarding-error">{error}</p>}<div className="onboarding-actions">{step > 1 && <button type="button" className="onboarding-secondary" disabled={saving} onClick={back}>Atrás</button>}<button type="submit" className="onboarding-primary" disabled={saving || (step === 2 && !verified)}>{saving ? "Procesando…" : step === 3 ? "Crear mi cuenta" : "Continuar"}<span aria-hidden="true">→</span></button></div>{accessRequired && <nav className="signup-access" aria-label="Acceso existente"><Link href="/portal/login?mode=student">Ingresar a mi cuenta</Link><Link href="/portal/recuperar-contrasena">Recuperar contraseña</Link></nav>}</footer>
    </form>}
  </div></main>;
}
