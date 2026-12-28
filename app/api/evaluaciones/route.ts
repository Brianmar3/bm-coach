import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { Prisma } from "@prisma/client";
import { databaseUnavailable, evaluationData, serializeEvaluation, validateEvaluation, type EvaluationInput } from "@/lib/evaluaciones";
import { prisma } from "@/lib/prisma";
import { achievementCelebrationPayload, notifyNewAchievements } from "@/lib/push-notifications";
import { reconcileStudentPointsAfterMutation } from "@/lib/student-points";
import { notifyNutritionEvaluationUpdate } from "@/lib/nutrition-notifications";
import { deduplicateEvaluations } from "@/lib/evaluation-read-model";
import { evaluationInclude, normalizeLegacyEvaluationRecord, normalizePhysicalEvaluation } from "@/lib/evaluation-persistence";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request) {
  try {
    const studentId = new URL(request.url).searchParams.get("studentId")?.trim();
    const { workspaceId } = await requireTrainerWorkspace();
    const allowedStudents = await prisma.studentRecord.findMany({ where: { workspaceId }, select: { id: true } });
    const allowedIds = new Set(allowedStudents.map((student) => student.id));
    const [records, legacyRecords] = await Promise.all([
      prisma.physicalEvaluation.findMany({ where: { student: { workspaceId }, ...(studentId ? { studentId } : {}) }, include: evaluationInclude, orderBy: [{ date: "desc" }, { createdAt: "desc" }] }),
      prisma.evaluationRecord.findMany({ where: { workspaceId }, orderBy: { createdAt: "desc" } }),
    ]);
    const normalizedLegacy = legacyRecords.map(normalizeLegacyEvaluationRecord).filter((item) => allowedIds.has(item.studentId) && (!studentId || item.studentId === studentId));
    return Response.json(deduplicateEvaluations([...records.map(normalizePhysicalEvaluation), ...normalizedLegacy]));
  } catch (error) {
    console.error("Error al consultar evaluaciones físicas", error);
    const unavailable = databaseUnavailable(error);
    return Response.json({ error: unavailable ? "Neon no está disponible temporalmente." : "No se pudieron cargar las evaluaciones desde Neon." }, { status: unavailable ? 503 : 500 });
  }
}

export async function POST(request: Request) {
  try {
    const input = (await request.json()) as EvaluationInput;
    const validationError = validateEvaluation(input);
    if (validationError) return Response.json({ error: validationError }, { status: 400 });

    const student = await prisma.studentRecord.findUnique({ where: { id: input.studentId, workspaceId: (await requireTrainerWorkspace()).workspaceId }, select: { id: true } });
    if (!student) return Response.json({ error: "El cliente seleccionado no existe." }, { status: 404 });

    const record = await prisma.$transaction(async (transaction) => {
      const duplicate = await transaction.physicalEvaluation.findFirst({
        where: { studentId: input.studentId, date: evaluationData(input).date },
        select: { id: true },
      });
      if (duplicate) throw new Error("DUPLICATE_EVALUATION");
      const latest = await transaction.physicalEvaluation.aggregate({ where: { studentId: input.studentId }, _max: { version: true } });
      return transaction.physicalEvaluation.create({
        data: { ...evaluationData(input), version: (latest._max.version ?? 0) + 1, status: "COMPLETED", completionPercentage: 100, completedAt: new Date() },
        include: { student: true },
      });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    const claimedAchievements = await notifyNewAchievements(record.studentId);
    const pointResult = await reconcileStudentPointsAfterMutation(record.studentId);
    await notifyNutritionEvaluationUpdate(record.studentId, record.id);
    const newAchievements = await achievementCelebrationPayload(record.studentId, claimedAchievements);
    return Response.json({
      ...serializeEvaluation(record),
      newAchievements,
      pointsAwarded: pointResult?.gained.reduce((sum, item) => sum + item.points, 0) ?? 0,
    }, { status: 201 });
  } catch (error) {
    if (error instanceof Error && error.message === "DUPLICATE_EVALUATION") return Response.json({ error: "Ya existe una evaluación para ese cliente en esa fecha." }, { status: 409 });
    if (error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2034") return Response.json({ error: "La evaluación cambió mientras la guardabas. Intentá nuevamente." }, { status: 409 });
    console.error("Error al crear evaluación física", error);
    const unavailable = databaseUnavailable(error);
    return Response.json({ error: unavailable ? "Neon no está disponible temporalmente." : "No se pudo guardar la evaluación en Neon." }, { status: unavailable ? 503 : 500 });
  }
}
