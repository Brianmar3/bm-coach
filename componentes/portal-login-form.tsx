"use client";

import { LoginCard } from "@/componentes/login-card";
import Link from "next/link";
import { FormEvent, useRef, useState } from "react";
import { useRouter } from "next/navigation";
import { PasswordField } from "@/componentes/password-field";
import { safeInternalPath } from "@/lib/client-api";
import { CHANGE_ACCESS_PROFILE, rememberAccessProfile } from "@/lib/access-profile";
import { SELF_SERVICE_SIGNUP_ENABLED } from "@/lib/self-service-signup";
import { reconcileOfflineLogin, finishOfflineLogout } from "@/lib/offline-training-client";

type LoginErrors = { username?: string; password?: string };

export function PortalLoginForm() {
  const router = useRouter();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldErrors, setFieldErrors] = useState<LoginErrors>({});
  const usernameRef = useRef<HTMLInputElement>(null);
  const passwordRef = useRef<HTMLInputElement>(null);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    const nextErrors: LoginErrors = {};
    if (!username.trim()) nextErrors.username = "Ingresá tu usuario.";
    if (!password) nextErrors.password = "Ingresá tu contraseña.";
    if (Object.keys(nextErrors).length) {
      setFieldErrors(nextErrors);
      (nextErrors.username ? usernameRef : passwordRef).current?.focus();
      return;
    }
    setLoading(true);
    setError("");
    try {
      await finishOfflineLogout();
      const response = await fetch("/api/portal/login", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ username, password }) });
      const body = await response.json() as { error?: string; offlineIdentity?: { studentId: string; workspaceId: string | null } };
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) { setFieldErrors({ password: "Los datos ingresados no son correctos." }); passwordRef.current?.focus(); }
        throw new Error(response.status === 429 ? (body.error ?? "Esperá unos minutos antes de volver a intentar.") : "No pudimos iniciar sesión. Revisá los datos e intentá nuevamente.");
      }
      rememberAccessProfile("student");
      await reconcileOfflineLogin(body.offlineIdentity).catch(() => {});
      const next = safeInternalPath(new URLSearchParams(window.location.search).get("next"), "/portal");
      router.replace(next);
      router.refresh();
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }
  return <LoginCard title="Acceso cliente" onSubmit={submit} busy={loading} action="Iniciar sesión" error={error} footer={<>
    {SELF_SERVICE_SIGNUP_ENABLED && <Link href="/portal/crear-cuenta">Crear una cuenta nueva</Link>}
    <Link href={CHANGE_ACCESS_PROFILE} prefetch={false}>Cambiar perfil</Link>
  </>}>
    <label htmlFor="portal-username">Usuario o correo
      <input ref={usernameRef} id="portal-username" required autoComplete="username" value={username} aria-invalid={fieldErrors.username ? true : undefined} aria-describedby={fieldErrors.username ? "portal-username-error" : undefined} onChange={(event) => { setUsername(event.target.value); setError(""); if (fieldErrors.username) setFieldErrors((current) => ({ ...current, username: undefined })); }} />
      {fieldErrors.username && <span id="portal-username-error" role="alert" className="mt-1.5 block text-xs">{fieldErrors.username}</span>}
    </label>
    <PasswordField ref={passwordRef} id="portal-password" label="Contraseña" required autoComplete="current-password" value={password} error={fieldErrors.password} onChange={(event) => { setPassword(event.target.value); setError(""); if (fieldErrors.password) setFieldErrors((current) => ({ ...current, password: undefined })); }} />
    <Link className="min-h-11 text-sm underline underline-offset-4 text-[var(--login-link)] flex items-center w-fit" href="/portal/recuperar-contrasena">Olvidé mi contraseña</Link>
  </LoginCard>;
}
