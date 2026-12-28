import { assertStudentInWorkspace, requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { requireAdminApiResponse } from "@/lib/admin-api-auth";
import { evaluationInclude, serializeWorkflowEvaluation, workflowUpdateData } from "@/lib/evaluation-persistence";
import { prisma } from "@/lib/prisma";
import { reconcileStudentPointsAfterMutation } from "@/lib/student-points";
import type { EvaluationDraftInput } from "@/types/evaluation-workflow";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

async function findEvaluation(studentId: string, evaluationId: string) {
  return prisma.physicalEvaluation.findFirst({ where: { id: evaluationId, studentId }, include: evaluationInclude });
}

export async function GET(_request: Request, context: RouteContext<"/api/admin/alumnos/[id]/evaluaciones/[evaluationId]">) {
  const unauthorized = await requireAdminApiResponse();
  if (unauthorized) return unauthorized;
  const { id: studentId, evaluationId } = await context.params;
  await assertStudentInWorkspace(studentId, (await requireTrainerWorkspace()).workspaceId);
  const record = await findEvaluation(studentId, evaluationId);
  if (!record) return Response.json({ error: "La evaluación no existe o no pertenece al cliente indicado." }, { status: 404 });
  return Response.json(serializeWorkflowEvaluation(record));
}

export async function PUT(request: Request, context: RouteContext<"/api/admin/alumnos/[id]/evaluaciones/[evaluationId]">) {
  const unauthorized = await requireAdminApiResponse();
  if (unauthorized) return unauthorized;
  const { id: studentId, evaluationId } = await context.params;
  await assertStudentInWorkspace(studentId, (await requireTrainerWorkspace()).workspaceId);
  const input = await request.json().catch(() => null) as EvaluationDraftInput | null;
  if (!input || input.studentId !== studentId) return Response.json({ error: "Los datos no corresponden al cliente indicado." }, { status: 400 });
  const parsed = workflowUpdateData(input);
  if (parsed.error || !parsed.data) return Response.json({ error: parsed.error ?? "Los datos no son válidos." }, { status: 400 });
  const existing = await prisma.physicalEvaluation.findFirst({ where: { id: evaluationId, studentId }, select: { id: true, status: true } });
  if (!existing) return Response.json({ error: "La evaluación no existe o no pertenece al cliente indicado." }, { status: 404 });
  try {
    const record = await prisma.physicalEvaluation.update({ where: { id: evaluationId }, data: parsed.data, include: evaluationInclude });
    return Response.json(serializeWorkflowEvaluation(record));
  } catch (error) {
    console.error("No se pudo autoguardar la evaluación", error instanceof Error ? error.message : "Error desconocido");
    return Response.json({ error: "No se pudo guardar la evaluación. Los cambios siguen visibles para que puedas reintentar." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: RouteContext<"/api/admin/alumnos/[id]/evaluaciones/[evaluationId]">) {
  const unauthorized = await requireAdminApiResponse();
  if (unauthorized) return unauthorized;
  const { id: studentId, evaluationId } = await context.params;
  await assertStudentInWorkspace(studentId, (await requireTrainerWorkspace()).workspaceId);
  const body = await request.json().catch(() => ({})) as { action?: string };
  if (body.action !== "recommendReassessment") return Response.json({ error: "Acción no reconocida." }, { status: 400 });
  const existing = await prisma.physicalEvaluation.findFirst({ where: { id: evaluationId, studentId }, select: { id: true, status: true } });
  if (!existing) return Response.json({ error: "Evaluación no encontrada." }, { status: 404 });
  if (existing.status === "IN_PROGRESS") return Response.json({ error: "Primero completá la evaluación." }, { status: 409 });
  const record = await prisma.physicalEvaluation.update({ where: { id: evaluationId }, data: { status: "REASSESSMENT_RECOMMENDED" }, include: evaluationInclude });
  return Response.json(serializeWorkflowEvaluation(record));
}

export async function DELETE(_request: Request, context: RouteContext<"/api/admin/alumnos/[id]/evaluaciones/[evaluationId]">) {
  const unauthorized = await requireAdminApiResponse();
  if (unauthorized) return unauthorized;
  const { id: studentId, evaluationId } = await context.params;
  await assertStudentInWorkspace(studentId, (await requireTrainerWorkspace()).workspaceId);
  let result: { count: number; latest: { id: string; date: string; version: number; status: "IN_PROGRESS" | "COMPLETED" | "REASSESSMENT_RECOMMENDED" } | null } | null;
  try {
    result = await prisma.$transaction(async (transaction) => {
      const existing = await transaction.physicalEvaluation.findFirst({ where: { id: evaluationId, studentId }, select: { id: true } });
      if (!existing) return null;
      await transaction.physicalEvaluation.delete({ where: { id: evaluationId } });
      const [count, latest] = await Promise.all([
        transaction.physicalEvaluation.count({ where: { studentId } }),
        transaction.physicalEvaluation.findFirst({ where: { studentId }, orderBy: [{ date: "desc" }, { version: "desc" }], select: { id: true, date: true, version: true, status: true } }),
      ]);
      return { count, latest: latest ? { ...latest, date: latest.date.toISOString().slice(0, 10) } : null };
    });
  } catch (error) {
    console.error("No se pudo eliminar la evaluación", error instanceof Error ? error.message : "Error desconocido");
    return Response.json({ error: "No se pudo eliminar la evaluación. Intentá nuevamente." }, { status: 500 });
  }
  if (!result) return Response.json({ error: "La evaluación no existe o no pertenece al cliente indicado." }, { status: 404 });
  await reconcileStudentPointsAfterMutation(studentId).catch((error) => console.error("No se pudieron reconciliar los puntos después de eliminar la evaluación", error instanceof Error ? error.message : "Error desconocido"));
  return Response.json(result);
}
