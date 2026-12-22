import "server-only";
import { CURRENT_PUBLIC_ORIGIN } from "@/lib/platform-public-url";

export function recoveryEmail(value: unknown) {
  if (typeof value !== "string" || value.length > 254) return null;
  const email = value.trim().toLowerCase();
  return /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@(?:[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.)+[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?$/.test(email)
    && email.indexOf("@") <= 64 && !email.split("@")[0].split(".").some((part) => !part) ? email : null;
}

export function recoveryMailConfig(env = process.env) {
  const apiKey = env.STUDENT_RECOVERY_RESEND_API_KEY?.trim();
  const from = recoveryEmail(env.STUDENT_RECOVERY_FROM);
  if (env.STUDENT_RECOVERY_ENABLED !== "true" || !apiKey || !from) return null;
  try {
    const url = new URL(env.STUDENT_RECOVERY_ORIGIN ?? CURRENT_PUBLIC_ORIGIN);
    if (url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    if (url.protocol !== "https:" && !(env.NODE_ENV !== "production" && url.protocol === "http:" && ["localhost", "127.0.0.1"].includes(url.hostname))) return null;
    return { apiKey, from, origin: url.origin };
  } catch { return null; }
}

export type RecoveryMailConfig = NonNullable<ReturnType<typeof recoveryMailConfig>>;
export type RecoveryPurpose = "VERIFY" | "RESET";
export const RECOVERY_LINK_MINUTES = 30;

export async function sendRecoveryLink(config: RecoveryMailConfig, email: string, purpose: RecoveryPurpose, token: string, idempotencyKey: string, transport = fetch) {
  const link = new URL("/portal/recuperar-contrasena", config.origin);
  link.hash = new URLSearchParams({ action: purpose === "VERIFY" ? "verificar" : "restablecer", token }).toString();
  const subject = purpose === "VERIFY" ? "Verificá tu correo de recuperación en ArezGES" : "Restablecé tu contraseña de ArezGES";
  const action = purpose === "VERIFY" ? "Abrí el enlace e iniciá sesión en la misma cuenta para confirmar el correo." : "Abrí el enlace para elegir una contraseña nueva.";
  const response = await transport("https://api.resend.com/emails", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({ from: `ArezGES <${config.from}>`, to: [email], subject,
      text: `${action}\n\n${link.href}\n\nEl enlace vence en ${RECOVERY_LINK_MINUTES} minutos y se puede usar una sola vez. Si no hiciste esta solicitud, ignorá el mensaje.` }),
  });
  if (!response.ok) throw new Error("RECOVERY_PROVIDER_REJECTED");
  const result = await response.json() as { id?: unknown };
  if (typeof result?.id !== "string" || !result.id) throw new Error("RECOVERY_PROVIDER_UNCONFIRMED");
}
