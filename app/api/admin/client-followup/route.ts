import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { loadClientFollowup } from "@/lib/client-followup-server";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
export async function GET() {
  let workspaceId: string;
  try { ({ workspaceId } = await requireTrainerWorkspace()); } catch { return Response.json({ error: "No autorizado." }, { status: 401, headers }); }
  try { return Response.json(await loadClientFollowup(workspaceId), { headers }); }
  catch { return Response.json({ error: "No se pudieron actualizar los indicadores de seguimiento." }, { status: 503, headers }); }
}
