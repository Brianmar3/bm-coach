import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";
import { validRequestOrigin } from "@/lib/portal-auth";
import { assertStudentAccessEmailAvailable, StudentAccessEmailConflict } from "@/lib/student-access-email";
import { studentInvitationTokenHash } from "@/lib/student-invitations";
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
  const { token } = await context.params;
  const raw = await request.text();
  if (raw.length > 1024) return error("Solicitud demasiado grande.", 413);
  let body: Record<string, unknown> | null;
  try { body = JSON.parse(raw); } catch { return error("Solicitud inválida.", 400); }
  const email = body?.action === "defer" && (body.email === undefined || typeof body.email === "string" && !body.email.trim()) ? "" : recoveryEmail(body?.email);
  if (email === null || (body?.action !== "send" && body?.action !== "verify" && body?.action !== "defer")) return error("Ingresá un correo válido.", 400);
  if (!config && body.action !== "defer") return error("La verificación por correo no está disponible. Intentá más tarde.", 503);
  if (body.action === "verify" && (typeof body.code !== "string" || !/^\d{6}$/.test(body.code))) return error("Ingresá el código de 6 dígitos.", 400);
  try {
    const invitation = await activeStudentInvitation(token);
    const unavailable = invitationUnavailableMessage(invitation);
    if (unavailable) return error(unavailable, 410);
    if (!await studentInvitationWorkspaceAccess(invitation!.workspaceId, invitation!.inviterId)) return error("Este espacio no está disponible.", 410);
    const network = recoveryNetwork(request);
    const send = body.action !== "verify";
    const limitSecret = config?.apiKey ?? studentInvitationTokenHash(token);
    if (!await allowRecoveryRequest(limitSecret, send ? "signup-send-ip" : "signup-verify-ip", network, send ? 20 : 30)) return error("Hay demasiadas solicitudes. Intentá más tarde.", 429, 3600);
    if (send && (!await allowRecoveryRequest(limitSecret, "signup-send-invitation", invitation!.id, 6)
      || email && !await allowRecoveryRequest(limitSecret, "signup-send-email", email, 3))) return error("Hay demasiadas solicitudes. Intentá más tarde.", 429, 3600);
    await assertStudentAccessEmailAvailable(email);
    if (body.action === "defer") return Response.json({ canDefer: true }, { headers });
    const store = await cookies();
    const cookieName = signupCookieName(token);
    const previous = store.get(cookieName)?.value;
    if (!send && !validSignupSecret(previous)) return error("Solicitá un nuevo código desde este navegador.", 400);
    const secret = validSignupSecret(previous) ? previous : newSignupSecret();
    // Persist the opaque binding even if the provider fails, so a retry respects cooldown.
    store.set(cookieName, secret, signupCookieOptions());
    if (send) {
      if (await allowRecoveryRequest(config!.apiKey, "signup-maintenance", "global", 1, 86_400_000)) {
        await prisma.studentSignupEmailChallenge.deleteMany({ where: { expiresAt: { lte: new Date(Date.now() - 86_400_000) } } });
      }
      return Response.json(await sendSignupCode(config!, invitation!.id, secret, email), { headers });
    }
    const result = await verifySignupCode(config!, invitation!.id, secret, email, body.code as string);
    if (!result.verified) return Response.json({ error: result.remainingAttempts ? `El código no es válido. Quedan ${result.remainingAttempts} intentos.` : "El código no está disponible. Solicitá uno nuevo.", remainingAttempts: result.remainingAttempts }, { status: 400, headers });
    return Response.json(result, { headers });
  } catch (failure) {
    if (failure instanceof StudentAccessEmailConflict) return Response.json({ error: failure.message, code: "REGISTRATION_DATA_CONFLICT" }, { status: 409, headers });
    if (failure instanceof SignupEmailError) return error(failure.message, failure.status, failure.retryAfter);
    // Provider errors can contain private data. Never log codes, addresses or cookies.
    console.error("No se pudo completar la verificación de correo del alta.");
    return error("No pudimos completar la verificación. Si no recibiste el código, intentá más tarde.", 503);
  }
}
