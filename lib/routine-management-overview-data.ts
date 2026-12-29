import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { activePortalRoutineWhere } from "@/lib/active-portal-routine";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { databaseDateKey, dateKeyToDatabase } from "@/lib/payment-dates";
import { hasPersonalizedService } from "@/lib/student-service";
import { followUpSessionWhere } from "@/lib/routine-follow-up-scope";
import { addDateDays } from "@/lib/weekly-attendance";
import { routineManagementOverview } from "@/lib/routine-management-overview";

export async function loadRoutineManagementOverview(workspaceId: string, today: string, db: Prisma.TransactionClient = prisma) {
  if (!workspaceId.trim()) throw new Error("Workspace requerido.");
  const records = await db.studentRecord.findMany({ where: { workspaceId, AND: [coachedStudentsWhere], serviceType: { in: ["PERSONALIZED", "MIXED"] } },
    select: { id: true, serviceType: true, data: true } });
  const clients = records.flatMap(record => {
    const profile = record.data as { status?: string; lifecycleStatus?: string; firstName?: string; lastName?: string };
    return hasPersonalizedService(record.serviceType) && profile?.status === "activo" && !["inactivo", "suspendido"].includes(profile.lifecycleStatus ?? "")
      ? [{ id: record.id, name: `${profile.firstName ?? ""} ${profile.lastName ?? ""}`.trim() }] : [];
  });
  const clientIds = clients.map(client => client.id);
  const routines = clientIds.length ? await db.trainingRoutine.findMany({
    where: { ...activePortalRoutineWhere("", workspaceId, today), assignments: { some: { studentId: { in: clientIds }, active: true, archivedAt: null } } },
    select: { id: true, days: { where: { active: true, archivedAt: null,
      OR: [{ exercises: { some: { active: true, archivedAt: null } } }, { blocks: { some: { active: true, archivedAt: null } } }] }, select: { id: true, dayNumber: true } },
      assignments: { where: { active: true, archivedAt: null, studentId: { in: clientIds }, student: { workspaceId } }, select: { studentId: true } } },
    orderBy: { updatedAt: "desc" },
  }) : [];
  const sessions = routines.length ? await db.workoutSession.findMany({
    where: { ...followUpSessionWhere(workspaceId, { routineId: { in: routines.map(routine => routine.id) }, studentId: { in: clientIds }, status: "COMPLETED" }),
      date: { lt: dateKeyToDatabase(addDateDays(today, 1)) } },
    select: { id: true, studentId: true, routineId: true, dayId: true, routineDayNumberSnapshot: true, date: true, status: true },
  }) : [];
  return routineManagementOverview(today, clients, routines, sessions.map(session => ({ ...session, date: databaseDateKey(session.date) })));
}
