import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { argentinaDateKey } from "@/lib/payment-dates";
import { loadRoutineManagementOverview } from "@/lib/routine-management-overview-data";

export const dynamic = "force-dynamic";

export async function GET() {
  try {
    const { workspaceId } = await requireTrainerWorkspace();
    return Response.json(await loadRoutineManagementOverview(workspaceId, argentinaDateKey()));
  } catch {
    return Response.json({ error: "No se pudo actualizar el resumen de rutinas." }, { status: 503 });
  }
}
