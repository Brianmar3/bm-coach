import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { validRequestOrigin } from "@/lib/portal-auth";
import { activeStudentInvitation, invitationUnavailableMessage, studentInvitationWorkspaceAccess } from "@/lib/student-invitations-server";
import { recoveryEmail, recoveryMailConfig } from "@/lib/student-recovery-mail";
import { allowRecoveryRequest, recoveryNetwork } from "@/lib/student-recovery";
import { newSignupSecret, sendSignupCode, signupCookieName, signupCookieOptions, SignupEmailError, validSignupSecret, verifySignupCode } from "@/lib/student-signup-email";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };
function error(message: string, status: number, retryAfter = 0) {
  return Response.json({ error: message, ...(retryAfter ? { retryAfter } : {}) }, { status, headers: { ...headers, ...(retryAfter ? { "Retry-After": String(retryAfter) } : {}) } });
}

export async function POST(request: Request, context: RouteContext<"/api/student-invitations/[token]/email">) {
  if (!validRequestOrigin(request)) return error("Origen no permitido.", 403);
  const config = recoveryMailConfig();
  if (!config) return error("La verificación por correo no está disponible. Intentá más tarde.", 503);
  const { token } = await context.params;
  const raw = await request.text();
  if (raw.length > 1024) return error("Solicitud demasiado grande.", 413);
  let body: Record<string, unknown> | null;
  try { body = JSON.parse(raw); } catch { return error("Solicitud inválida.", 400); }
  const email = recoveryEmail(body?.email);
  if (!email || (body?.action !== "send" && body?.action !== "verify")) return error("Ingresá un correo válido.", 400);
  if (body.action === "verify" && (typeof body.code !== "string" || !/^\d{6}$/.test(body.code))) return error("Ingresá el código de 6 dígitos.", 400);
  try {
    const invitation = await activeStudentInvitation(token);
    const unavailable = invitationUnavailableMessage(invitation);
    if (unavailable) return error(unavailable, 410);
    if (!await studentInvitationWorkspaceAccess(invitation!.workspaceId, invitation!.inviterId)) return error("Este espacio no está disponible.", 410);
    const network = recoveryNetwork(request);
    const send = body.action === "send";
    if (!await allowRecoveryRequest(config.apiKey, send ? "signup-send-ip" : "signup-verify-ip", network, send ? 20 : 30)) return error("Hay demasiadas solicitudes. Intentá más tarde.", 429, 3600);
    const store = await cookies();
    const cookieName = signupCookieName(token);
    const previous = store.get(cookieName)?.value;
    if (!send && !validSignupSecret(previous)) return error("Solicitá un nuevo código desde este navegador.", 400);
    const secret = validSignupSecret(previous) ? previous : newSignupSecret();
    // Persist the opaque binding even if the provider fails, so a retry respects cooldown.
    store.set(cookieName, secret, signupCookieOptions());
    if (send) {
      if (!await allowRecoveryRequest(config.apiKey, "signup-send-invitation", invitation!.id, 6)
        || !await allowRecoveryRequest(config.apiKey, "signup-send-email", email, 3)) return error("Hay demasiadas solicitudes. Intentá más tarde.", 429, 3600);
      if (await allowRecoveryRequest(config.apiKey, "signup-maintenance", "global", 1, 86_400_000)) {
        await prisma.studentSignupEmailChallenge.deleteMany({ where: { expiresAt: { lte: new Date(Date.now() - 86_400_000) } } });
      }
      return Response.json(await sendSignupCode(config, invitation!.id, secret, email), { headers });
    }
    const result = await verifySignupCode(config, invitation!.id, secret, email, body.code as string);
    if (!result.verified) return Response.json({ error: result.remainingAttempts ? `El código no es válido. Quedan ${result.remainingAttempts} intentos.` : "El código no está disponible. Solicitá uno nuevo.", remainingAttempts: result.remainingAttempts }, { status: 400, headers });
    return Response.json(result, { headers });
  } catch (failure) {
    if (failure instanceof SignupEmailError) return error(failure.message, failure.status, failure.retryAfter);
    // Provider errors can contain private data. Never log codes, addresses or cookies.
    console.error("No se pudo completar la verificación de correo del alta.");
    return error("No pudimos completar la verificación. Si no recibiste el código, intentá más tarde.", 503);
  }
}
