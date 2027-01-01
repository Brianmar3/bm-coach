import { validRequestOrigin } from "@/lib/portal-auth";
import { activeStudentInvitation, invitationUnavailableMessage, studentInvitationWorkspaceAccess } from "@/lib/student-invitations-server";
import { recoveryMailConfig } from "@/lib/student-recovery-mail";
import { allowRecoveryRequest, recoveryNetwork } from "@/lib/student-recovery";
import { assertStudentAccessPhoneAvailable, StudentAccessPhoneConflict, studentAccessPhoneResponse } from "@/lib/student-access-phone";
import { studentInvitationTokenHash } from "@/lib/student-invitations";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };
const error = (message: string, status: number) => Response.json({ error: message }, { status, headers });

export async function POST(request: Request, context: RouteContext<"/api/student-invitations/[token]/phone">) {
  if (!validRequestOrigin(request)) return error("Origen no permitido.", 403);
  const raw = await request.text();
  if (raw.length > 256) return error("Solicitud demasiado grande.", 413);
  let body: { phone?: unknown } | null;
  try { body = JSON.parse(raw); } catch { return error("Solicitud inválida.", 400); }
  const phone = body?.phone;
  if (typeof phone !== "string" || phone.length > 40 || phone.replace(/\D/g, "").length < 6 || !/^[+\d\s().-]+$/.test(phone)) return error("Ingresá un teléfono válido con código de área.", 400);
  try {
    const { token } = await context.params;
    const invitation = await activeStudentInvitation(token);
    const unavailable = invitationUnavailableMessage(invitation);
    if (unavailable) return error(unavailable, 410);
    if (!await studentInvitationWorkspaceAccess(invitation!.workspaceId, invitation!.inviterId)) return error("Este espacio no está disponible.", 410);
    const config = recoveryMailConfig();
    const limitSecret = config?.apiKey ?? studentInvitationTokenHash(token);
    if (!await allowRecoveryRequest(limitSecret, "signup-phone-ip", recoveryNetwork(request), 30)
      || !await allowRecoveryRequest(limitSecret, "signup-phone-invitation", invitation!.id, 60)) return error("Hay demasiadas solicitudes. Intentá más tarde.", 429);
    await assertStudentAccessPhoneAvailable(phone, invitation!.workspaceId);
    return Response.json({ available: true }, { headers });
  } catch (failure) {
    if (failure instanceof StudentAccessPhoneConflict) return studentAccessPhoneResponse();
    return error("No pudimos comprobar los datos. Intentá nuevamente.", 503);
  }
}
