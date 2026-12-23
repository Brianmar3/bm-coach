import "server-only";
import { CURRENT_PUBLIC_ORIGIN } from "@/lib/platform-public-url";

import { recoveryEmail } from "@/lib/recovery-email";
export { recoveryEmail } from "@/lib/recovery-email";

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
  await sendStudentEmail(config, email, subject, `${action}\n\n${link.href}\n\nEl enlace vence en ${RECOVERY_LINK_MINUTES} minutos y se puede usar una sola vez. Si no hiciste esta solicitud, ignorá el mensaje.`, idempotencyKey, transport);
}

export async function sendSignupEmailCode(config: RecoveryMailConfig, email: string, code: string, idempotencyKey: string, transport = fetch) {
  await sendStudentEmail(config, email, "Verificá tu correo para crear tu cuenta de ArezGES", `Tu código de verificación es: ${code}\n\nIngresalo en el formulario de alta de ArezGES. Vence en 10 minutos y se puede confirmar una sola vez. No compartas este código. Si no lo solicitaste, ignorá el mensaje.`, idempotencyKey, transport);
}

async function sendStudentEmail(config: RecoveryMailConfig, email: string, subject: string, text: string, idempotencyKey: string, transport: typeof fetch) {
  const response = await transport("https://api.resend.com/emails", {
    method: "POST", redirect: "error", signal: AbortSignal.timeout(8000),
    headers: { Authorization: `Bearer ${config.apiKey}`, "Content-Type": "application/json", "Idempotency-Key": idempotencyKey },
    body: JSON.stringify({ from: `ArezGES <${config.from}>`, to: [email], subject,
      text }),
  });
  if (!response.ok) throw new Error("RECOVERY_PROVIDER_REJECTED");
  const result = await response.json() as { id?: unknown };
  if (typeof result?.id !== "string" || !result.id) throw new Error("RECOVERY_PROVIDER_UNCONFIRMED");
}
