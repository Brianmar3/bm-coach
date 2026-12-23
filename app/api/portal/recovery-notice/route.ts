import { getPortalSession, validRequestOrigin } from "@/lib/portal-auth";
import { recoveryMailConfig } from "@/lib/student-recovery-mail";
import { claimRecoveryNotice } from "@/lib/student-recovery-notice";

export const runtime = "nodejs";
const headers = { "Cache-Control": "private, no-store" };

export async function POST(request: Request) {
  if (!validRequestOrigin(request)) return Response.json({ error: "Origen no permitido." }, { status: 403, headers });
  const session = await getPortalSession({ allowSelfService: true });
  if (!session) return Response.json({ error: "Iniciá sesión." }, { status: 401, headers });
  if (!recoveryMailConfig()) return Response.json({ show: false }, { headers });
  try {
    return Response.json({ show: await claimRecoveryNotice(session.studentId) }, { headers });
  } catch {
    return Response.json({ error: "No pudimos consultar el aviso." }, { status: 503, headers });
  }
}
