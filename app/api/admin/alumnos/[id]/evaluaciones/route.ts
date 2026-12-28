import { assertStudentInWorkspace, requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { Prisma } from "@prisma/client";
import { requireAdminApiResponse } from "@/lib/admin-api-auth";
import { duplicateEvaluationData, evaluationInclude, normalizeLegacyEvaluationRecord, normalizePhysicalEvaluation, serializeWorkflowEvaluation, workflowSummary } from "@/lib/evaluation-persistence";
import { prisma } from "@/lib/prisma";
import { argentinaDateKey } from "@/lib/payment-dates";
import { EVALUATION_FLOW_VERSION, calculateAgeAtDate } from "@/lib/evaluation-workflow";
import { latestStudentWeight } from "@/lib/student-latest-weight";
import { storedHeightToCentimeters } from "@/lib/height";
import { deduplicateEvaluations } from "@/lib/evaluation-read-model";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(_request: Request, context: RouteContext<"/api/admin/alumnos/[id]/evaluaciones">) {
  const unauthorized = await requireAdminApiResponse();
  if (unauthorized) return unauthorized;
  const { id: studentId } = await context.params;
  await assertStudentInWorkspace(studentId, (await requireTrainerWorkspace()).workspaceId);
  const student = await prisma.studentRecord.findUnique({ where: { id: studentId }, select: { id: true } });
  if (!student) return Response.json({ error: "El cliente no existe." }, { status: 404 });
  const records = await prisma.physicalEvaluation.findMany({ where: { studentId }, include: evaluationInclude, orderBy: [{ date: "desc" }, { version: "desc" }] });
  return Response.json(records.map(workflowSummary));
}

export async function POST(request: Request, context: RouteContext<"/api/admin/alumnos/[id]/evaluaciones">) {
  const unauthorized = await requireAdminApiResponse();
  if (unauthorized) return unauthorized;
  const { id: studentId } = await context.params;
  const { workspaceId } = await requireTrainerWorkspace();
  await assertStudentInWorkspace(studentId, workspaceId);
  const body = await request.json().catch(() => ({})) as { creationKey?: string; date?: string; baseEvaluationId?: string };
  const creationKey = body.creationKey?.trim();
  if (!creationKey || creationKey.length > 100) return Response.json({ error: "Falta una clave válida para prevenir duplicados." }, { status: 400 });
  try {
    const record = await prisma.$transaction(async (transaction) => {
      const prior = await transaction.physicalEvaluation.findUnique({ where: { creationKey }, include: evaluationInclude });
      if (prior) {
        if (prior.studentId !== studentId) throw new Error("CREATION_KEY_CONFLICT");
        return prior;
      }
      const student = await transaction.studentRecord.findUnique({ where: { id: studentId, workspaceId }, select: { id: true, serviceType: true, data: true } });
      if (!student) throw new Error("STUDENT_NOT_FOUND");
      const inProgress = await transaction.physicalEvaluation.findFirst({ where: { studentId, status: "IN_PROGRESS" }, include: evaluationInclude, orderBy: { updatedAt: "desc" } });
      if (inProgress && body.baseEvaluationId) throw new Error("IN_PROGRESS_EXISTS");
      if (inProgress) return inProgress;
      const latest = await transaction.physicalEvaluation.aggregate({ where: { studentId }, _max: { version: true } });
      const candidate = body.date && /^\d{4}-\d{2}-\d{2}$/.test(body.date) ? body.date : argentinaDateKey();
      const studentData = student.data as Record<string, unknown>;
      const ageSnapshot = calculateAgeAtDate(typeof studentData.birthDate === "string" ? studentData.birthDate : "", candidate);
      if (body.baseEvaluationId) {
        const source = await transaction.physicalEvaluation.findFirst({ where: { id: body.baseEvaluationId, studentId }, include: evaluationInclude });
        if (!source) throw new Error("BASE_EVALUATION_NOT_FOUND");
        return transaction.physicalEvaluation.create({
          data: duplicateEvaluationData(source, { date: candidate, version: (latest._max.version ?? 0) + 1, creationKey, ageSnapshot }),
          include: evaluationInclude,
        });
      }
      // Initialize only a genuinely new evaluation, before any trainer input is possible.
      const [physical, legacy] = await Promise.all([
        transaction.physicalEvaluation.findMany({ where: { studentId, student: { workspaceId } }, include: evaluationInclude }),
        transaction.evaluationRecord.findMany({ where: { workspaceId, OR: [{ data: { path: ["studentId"], equals: studentId } }, { data: { path: ["data", "studentId"], equals: studentId } }] } }),
      ]);
      const weight = latestStudentWeight(studentId, deduplicateEvaluations([...physical.map(normalizePhysicalEvaluation), ...legacy.map(normalizeLegacyEvaluationRecord)]), Number(studentData.weight ?? 0));
      const height = storedHeightToCentimeters(studentData.height);
      const generalData = ageSnapshot === null ? { evaluationFlowVersion: EVALUATION_FLOW_VERSION } : { ageSnapshot, evaluationFlowVersion: EVALUATION_FLOW_VERSION };
      return transaction.physicalEvaluation.create({
        data: { studentId, date: new Date(`${candidate}T12:00:00.000Z`), version: (latest._max.version ?? 0) + 1, status: "IN_PROGRESS", currentStep: 1, completionPercentage: 20, creationKey, generalData: { ...generalData, ...(height > 0 ? { height: height / 100 } : {}) }, measurements: { create: weight === null ? [] : [{ measurementType: "WEIGHT", side: null, value: weight, unit: "kg", notes: "" }] } },
        include: evaluationInclude,
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return Response.json(serializeWorkflowEvaluation(record), { status: record.creationKey === creationKey ? 201 : 200 });
  } catch (error) {
    if (error instanceof Error && error.message === "STUDENT_NOT_FOUND") return Response.json({ error: "El cliente no existe." }, { status: 404 });
    if (error instanceof Error && error.message === "CREATION_KEY_CONFLICT") return Response.json({ error: "La clave de creación ya fue utilizada." }, { status: 409 });
    if (error instanceof Error && error.message === "IN_PROGRESS_EXISTS") return Response.json({ error: "Ya existe una evaluación en curso. Completala o eliminá el borrador antes de usar otra como base." }, { status: 409 });
    if (error instanceof Error && error.message === "BASE_EVALUATION_NOT_FOUND") return Response.json({ error: "La evaluación base no existe o no pertenece al cliente indicado." }, { status: 404 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2002", "P2034"].includes(error.code)) return Response.json({ error: "La evaluación cambió durante la creación. Volvé a intentarlo." }, { status: 409 });
    console.error("No se pudo crear la evaluación por pasos", error instanceof Error ? error.message : "Error desconocido");
    return Response.json({ error: "No se pudo crear la evaluación." }, { status: 500 });
  }
}
