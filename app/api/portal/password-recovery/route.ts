import { after } from "next/server";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPortalSession, hashPassword, passwordValidationError, validRequestOrigin, verifyPassword } from "@/lib/portal-auth";
import { allowRecoveryRequest, consumeRecoveryLink, InvalidRecoveryLink, issueRecoveryLink, recoveryNetwork } from "@/lib/student-recovery";
import { recoveryEmail, recoveryMailConfig } from "@/lib/student-recovery-mail";
import { StudentAccessEmailConflict } from "@/lib/student-access-email";

export const runtime = "nodejs";
const unavailable = "La recuperación por correo no está disponible en este momento. Podés contactar a tu entrenador.";
const invalid = "El enlace no está disponible. Solicitá uno nuevo.";
const limited = "Hay demasiadas solicitudes. Volvé a intentar más tarde.";
const headers = { "Cache-Control": "private, no-store", "Referrer-Policy": "no-referrer" };

function error(message: string, status: number) {
  return Response.json({ error: message }, { status, headers });
}

export async function GET() {
  const session = await getPortalSession({ allowSelfService: true });
  if (!session) return error("Iniciá sesión para vincular el correo.", 401);
  return Response.json({ email: session.credential.recoveryEmail, pendingEmail: session.credential.pendingRecoveryEmail, enabled: Boolean(recoveryMailConfig()) }, { headers });
}

export async function POST(request: Request) {
  if (!validRequestOrigin(request)) return error("Origen de solicitud inválido.", 403);
  const config = recoveryMailConfig();
  if (!config) return error(unavailable, 503);
  if (Number(request.headers.get("content-length")) > 4096) return error("Solicitud inválida.", 413);
  const body = await request.json().catch(() => null) as Record<string, unknown> | null;
  const action = body?.action;
  if (action !== "request" && action !== "enroll" && action !== "verify" && action !== "reset") return error("Solicitud inválida.", 400);

  try {
    const network = recoveryNetwork(request);
    const sending = action === "request" || action === "enroll";
    if (!await allowRecoveryRequest(config.apiKey, sending ? "send-ip" : "finish-ip", network, network === "shared" ? 90 : 20)) return error(limited, 429);
    if (action === "request") {
      const email = recoveryEmail(body?.email);
      if (!email) return error("Ingresá un correo válido.", 400);
      const allowed = await allowRecoveryRequest(config.apiKey, "reset-email", email, 3);
      after(async () => {
        try {
          if (await allowRecoveryRequest(config.apiKey, "maintenance", "global", 1, 24 * 60 * 60_000)) {
            const now = new Date();
            await prisma.studentRecoveryLimit.deleteMany({ where: { expiresAt: { lte: now } } });
            await prisma.studentRecoveryToken.deleteMany({ where: { expiresAt: { lte: now } } });
          }
          if (!allowed) return;
          const credential = await prisma.studentPortalCredential.findUnique({ where: { recoveryEmail: email },
            select: { studentId: true, active: true, mustChangePassword: true, passwordHash: true },
          });
          if (credential?.active && !credential.mustChangePassword) await issueRecoveryLink(config, "RESET", email, credential);
        } catch {
          // Resend and database errors can contain email addresses or response details.
          console.error("No se pudo procesar una solicitud de recuperación de alumno.");
        }
      });
      // Identical for unknown, unverified and throttled addresses, including provider failures.
      return Response.json({ accepted: true }, { status: 202, headers });
    }

    if (action === "enroll" || action === "verify") {
      const session = await getPortalSession({ allowSelfService: true });
      if (!session) return error("Iniciá sesión en la cuenta que solicitó la vinculación y volvé a abrir el enlace original.", 401);
      if (session.credential.mustChangePassword) return error("Primero cambiá la contraseña temporal desde tu perfil.", 403);
      if (action === "enroll") {
        const email = recoveryEmail(body?.email);
        const current = body?.currentPassword;
        if (!email || typeof current !== "string" || !current || current.length > 128) return error("Ingresá el correo y tu contraseña actual.", 400);
        if (!await allowRecoveryRequest(config.apiKey, "verify-account", session.studentId, 5)) return error(limited, 429);
        if (!await verifyPassword(current, session.credential.passwordHash)) return error("La contraseña actual es incorrecta.", 400);
        if (!await allowRecoveryRequest(config.apiKey, "verify-email", email, 3)) return error(limited, 429);
        await issueRecoveryLink(config, "VERIFY", email, session.credential);
      } else {
        const token = body?.token;
        if (typeof token !== "string" || !/^[\w-]{43}$/.test(token)) return error(invalid, 400);
        await consumeRecoveryLink(token, { purpose: "VERIFY", studentId: session.studentId });
      }
      return Response.json({ ok: true }, { headers });
    }

    const { token, password, confirmation } = body ?? {};
    if (typeof token !== "string" || !/^[\w-]{43}$/.test(token)) return error(invalid, 400);
    if (typeof password !== "string" || password !== confirmation) return error("Las contraseñas deben coincidir.", 400);
    const validation = passwordValidationError(password);
    if (validation) return error(validation, 400);
    await consumeRecoveryLink(token, { purpose: "RESET", newPasswordHash: await hashPassword(password) });
    return Response.json({ ok: true }, { headers });
  } catch (failure) {
    if (failure instanceof StudentAccessEmailConflict) return error("No se pudo vincular ese correo. Revisá los datos o contactá a tu entrenador.", 400);
    if (failure instanceof InvalidRecoveryLink || (failure instanceof Prisma.PrismaClientKnownRequestError && failure.code === "P2002")) {
      return error(invalid, 400);
    }
    console.error("No se pudo completar la operación de recuperación de alumno.");
    return error(unavailable, 503);
  }
}
