import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { parseWeeklyClassInput, serializeWeeklyClass, studentsExist, weeklyClassInclude } from "@/lib/weekly-classes";
import { syncFutureOccurrenceNamesForSchedule, syncScheduleFutureVisibility } from "@/lib/class-occurrences";
import { assertScheduleInWorkspace, requireTrainerWorkspace } from "@/lib/trainer-workspace";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

class UnknownStudentError extends Error {}
class ArchivedScheduleError extends Error {}

function databaseError(error: unknown) {
  return error instanceof Prisma.PrismaClientInitializationError ||
    (error instanceof Prisma.PrismaClientKnownRequestError && ["P1001", "P1002", "P1017"].includes(error.code));
}

function notFound(error: unknown) {
  return error instanceof Prisma.PrismaClientKnownRequestError && error.code === "P2025";
}

export async function GET(_request: Request, context: RouteContext<"/api/clases/[id]">) {
  try {
    const { id } = await context.params;
    const { workspaceId } = await requireTrainerWorkspace();
    const schedule = await prisma.weeklyClassSchedule.findFirst({ where: { id, workspaceId, archivedAt: null }, include: weeklyClassInclude });
    if (!schedule) return Response.json({ error: "Horario semanal no encontrado." }, { status: 404 });
    return Response.json(serializeWeeklyClass(schedule));
  } catch (error) {
    console.error("Error al consultar horario semanal", error);
    return Response.json({ error: databaseError(error) ? "Neon no está disponible temporalmente." : "No se pudo cargar el horario semanal." }, { status: databaseError(error) ? 503 : 500 });
  }
}

export async function PUT(request: Request, context: RouteContext<"/api/clases/[id]">) {
  try {
    const { id } = await context.params;
    const { workspaceId } = await requireTrainerWorkspace();
    await assertScheduleInWorkspace(id, workspaceId);
    const parsed = parseWeeklyClassInput(await request.json());
    if (!parsed.data) return Response.json({ error: parsed.error }, { status: 400 });
    const { studentIds, ...scheduleData } = parsed.data;
    const schedule = await prisma.$transaction(async (transaction) => {
      const currentSchedule = await transaction.weeklyClassSchedule.findFirst({ where: { id, workspaceId, archivedAt: null }, select: { active: true } });
      if (!currentSchedule) throw new ArchivedScheduleError();
      if (!await studentsExist(transaction, studentIds, workspaceId)) throw new UnknownStudentError();
      const previousAssignments = await transaction.weeklyClassAssignment.findMany({
        where: { scheduleId: id, active: true },
        select: { studentId: true },
      });
      await transaction.weeklyClassAssignment.updateMany({ where: { scheduleId: id, active: true, studentId: { notIn: studentIds } }, data: { active: false, endedAt: new Date() } });
      for (const studentId of studentIds) {
        await transaction.weeklyClassAssignment.upsert({
          where: { scheduleId_studentId: { scheduleId: id, studentId } },
          create: { scheduleId: id, studentId },
          update: { active: true, endedAt: null },
        });
      }
      const affectedStudentIds = [...new Set([...studentIds, ...previousAssignments.map(({ studentId }) => studentId)])];
      for (const studentId of affectedStudentIds) {
        const firstActiveAssignment = await transaction.weeklyClassAssignment.findFirst({
          where: { studentId, active: true },
          orderBy: { assignedAt: "asc" },
          select: { scheduleId: true },
        });
        await transaction.studentRecord.update({
          where: { id: studentId },
          data: { primaryScheduleId: firstActiveAssignment?.scheduleId ?? null },
        });
      }
      const updatedSchedule = await transaction.weeklyClassSchedule.update({
        where: { id },
        data: scheduleData,
        include: weeklyClassInclude,
      });
      await syncFutureOccurrenceNamesForSchedule(updatedSchedule, transaction);
      if (currentSchedule.active !== updatedSchedule.active) await syncScheduleFutureVisibility(id, updatedSchedule.active, transaction);
      return updatedSchedule;
    });
    return Response.json(serializeWeeklyClass(schedule));
  } catch (error) {
    console.error("Error al actualizar horario semanal", error);
    if (error instanceof SyntaxError) return Response.json({ error: "El cuerpo de la solicitud no es válido." }, { status: 400 });
    if (error instanceof UnknownStudentError) return Response.json({ error: "Uno o más clientes seleccionados ya no existen." }, { status: 400 });
    if (error instanceof ArchivedScheduleError) return Response.json({ error: "Horario semanal no encontrado." }, { status: 404 });
    if (notFound(error)) return Response.json({ error: "Horario semanal no encontrado." }, { status: 404 });
    return Response.json({ error: databaseError(error) ? "Neon no está disponible temporalmente." : "No se pudo actualizar el horario semanal." }, { status: databaseError(error) ? 503 : 500 });
  }
}

export async function DELETE(_request: Request, context: RouteContext<"/api/clases/[id]">) {
  try {
    const { id } = await context.params;
    const { workspaceId } = await requireTrainerWorkspace();
    const schedule = await prisma.weeklyClassSchedule.findFirst({
      where: { id, workspaceId, archivedAt: null },
      select: { id: true },
    });
    if (!schedule) return Response.json({ error: "Horario semanal no encontrado." }, { status: 404 });
    await prisma.$transaction(async (transaction) => {
      const now = new Date();
      await transaction.weeklyClassAssignment.updateMany({ where: { scheduleId: id, active: true }, data: { active: false, endedAt: now } });
      await transaction.studentRecord.updateMany({ where: { primaryScheduleId: id }, data: { primaryScheduleId: null } });
      await transaction.weeklyClassSchedule.update({ where: { id }, data: { active: false, archivedAt: now } });
      await syncScheduleFutureVisibility(id, false, transaction);
    });
    return Response.json({ action: "deleted", message: "El horario se eliminó de la planificación futura. El historial anterior se conservó." });
  } catch (error) {
    console.error("Error al eliminar horario semanal", error);
    if (notFound(error)) return Response.json({ error: "Horario semanal no encontrado." }, { status: 404 });
    return Response.json({ error: databaseError(error) ? "Neon no está disponible temporalmente." : "No se pudo eliminar el horario semanal." }, { status: databaseError(error) ? 503 : 500 });
  }
}
