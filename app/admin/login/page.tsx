"use client";

import { FormEvent, useState } from "react";
import { LoginCard } from "@/componentes/login-card";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { PasswordField } from "@/componentes/password-field";
import { safeInternalPath } from "@/lib/client-api";
import { CHANGE_ACCESS_PROFILE, rememberAccessProfile } from "@/lib/access-profile";

export default function AdminLoginPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [fieldError, setFieldError] = useState("");

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (loading) return;
    if (!email.trim() || !password) { setFieldError("Ingresá tu email y contraseña."); return; }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/admin/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      const result = await response.json() as { next?: string };
      if (!response.ok) {
        if (response.status === 401 || response.status === 403) setFieldError("La credencial ingresada no es correcta.");
        throw new Error("No pudimos iniciar sesión. Revisá la credencial e intentá nuevamente.");
      }
      rememberAccessProfile("admin");
      setPassword("");
      const next = result.next === "/trainer/onboarding" ? result.next : safeInternalPath(new URLSearchParams(window.location.search).get("next"), "/dashboard");
      router.replace(next);
      router.refresh();
    } catch (loginError) {
      setError(loginError instanceof Error ? loginError.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }

  return <LoginCard title="Acceso entrenador" onSubmit={submit} busy={loading} action="Ingresar" error={error} footer={<>
    <Link href={CHANGE_ACCESS_PROFILE} prefetch={false}>Cambiar perfil</Link>
  </>}>
    <label htmlFor="trainer-email">Email
      <input id="trainer-email" type="email" required autoComplete="username" value={email} onChange={(event) => { setEmail(event.target.value); setFieldError(""); }} />
    </label>
    <PasswordField id="trainer-password" label="Contraseña" required autoComplete="current-password" value={password} error={fieldError} onChange={(event) => { setPassword(event.target.value); setError(""); if (fieldError) setFieldError(""); }} />
  </LoginCard>;
}
