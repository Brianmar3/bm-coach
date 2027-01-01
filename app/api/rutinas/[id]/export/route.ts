import { prisma } from "@/lib/prisma";
import { requireAdminApiResponse } from "@/lib/admin-api-auth";
import { requireTrainerWorkspace, assertRoutineInWorkspace } from "@/lib/trainer-workspace";
import { isWorkspaceResourceNotFound } from "@/lib/workspace-access";
import { routineInclude, serializeRoutine, serializeExercise } from "@/lib/rutinas";
import { routinePrintData } from "@/lib/routine-pdf-model";
import { loadWorkspaceBranding } from "@/lib/workspace-branding-server";

export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: { params: Promise<{ id: string }> }) {
  const unauthorized = await requireAdminApiResponse();
  if (unauthorized) return unauthorized;
  let workspaceId: string;
  try { workspaceId = (await requireTrainerWorkspace()).workspaceId; }
  catch { return Response.json({ error: "Acceso de entrenador requerido." }, { status: 403 }); }
  try {
    const { id } = await context.params;
    await assertRoutineInWorkspace(id, workspaceId, { allowGlobal: true });
    const [record, brand] = await Promise.all([
      prisma.trainingRoutine.findUnique({ where: { id }, include: {
        ...routineInclude,
        assignments: { where: { active: true, student: { workspaceId } }, include: { student: true } },
      } }), loadWorkspaceBranding(workspaceId),
    ]);
    if (!record) return Response.json({ error: "Rutina no disponible." }, { status: 404 });
    const routine = serializeRoutine(record);
    routine.days.forEach((day, index) => {
      if (!day.blocks.length) day.exercises = record.days[index].exercises.map(serializeExercise);
    });
    return Response.json({
      routine: routinePrintData(routine),
      students: routine.students,
      brand: { name: brand.displayName, color: brand.accentColor,
        logo: brand.logoMode === "CUSTOM" && brand.customLogoUrl
          ? `/api/workspace/logo/image?source=${encodeURIComponent(brand.customLogoUrl)}`
          : "/brand/arezges/ArezGES-logo-negro.png" },
    }, { headers: { "Cache-Control": "private, no-store", Vary: "Cookie" } });
  } catch (error) {
    if (isWorkspaceResourceNotFound(error)) return Response.json({ error: "Rutina no disponible." }, { status: 404 });
    return Response.json({ error: "No se pudo preparar la rutina. Volvé a intentarlo." }, { status: 503 });
  }
}
