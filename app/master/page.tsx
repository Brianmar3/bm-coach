"use client";

import { LoginCard } from "@/componentes/login-card";
import { FormEvent, useState } from "react";
import { PasswordField } from "@/componentes/password-field";
import { masterReturnPath } from "@/lib/master-access";

export default function MasterLoginPage() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (loading) return;
    if (!email.trim() || !password) { setError("Ingresá tu email y contraseña."); return; }
    setLoading(true);
    setError("");
    try {
      const response = await fetch("/api/platform/auth/login", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ email, password }),
      });
      if (!response.ok) throw new Error("Los datos ingresados no son correctos.");
      setPassword("");
      // Start a fresh server request after Set-Cookie, without reusing a prefetched login redirect.
      window.location.replace(masterReturnPath(new URLSearchParams(window.location.search).get("next")));
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : "No se pudo iniciar sesión.");
    } finally {
      setLoading(false);
    }
  }

  return <LoginCard title="Acceso Master" onSubmit={submit} busy={loading} action="Ingresar">
    <label htmlFor="master-email">Email
      <input id="master-email" type="email" required autoComplete="username" value={email} onChange={(event) => { setEmail(event.target.value); setError(""); }} />
    </label>
    <PasswordField id="master-password" label="Contraseña" required autoComplete="current-password" value={password} error={error} onChange={(event) => { setPassword(event.target.value); setError(""); }} />
  </LoginCard>;
}
