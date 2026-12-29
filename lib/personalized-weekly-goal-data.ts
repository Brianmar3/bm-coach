import "server-only";
import type { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { activePortalRoutineWhere } from "@/lib/active-portal-routine";
import { databaseDateKey, dateKeyToDatabase } from "@/lib/payment-dates";
import { addDateDays, weekRange } from "@/lib/weekly-attendance";
import { hasPersonalizedService } from "@/lib/student-service";
import { personalizedWeeklyGoal } from "@/lib/personalized-weekly-goal";

export async function loadPersonalizedWeeklyGoal(studentId: string, today: string, db: Prisma.TransactionClient = prisma) {
  const student = await db.studentRecord.findUnique({ where: { id: studentId }, select: { workspaceId: true, serviceType: true, data: true } });
  const profile = student?.data as { status?: string; lifecycleStatus?: string } | undefined;
  if (!student || !hasPersonalizedService(student.serviceType) || profile?.status !== "activo" || ["inactivo", "suspendido"].includes(profile?.lifecycleStatus ?? "")) return null;
  const routine = await db.trainingRoutine.findFirst({ where: activePortalRoutineWhere(studentId, student.workspaceId, today),
    select: { id: true, startDate: true, days: { where: { active: true, archivedAt: null,
      OR: [{ exercises: { some: { active: true, archivedAt: null } } }, { blocks: { some: { active: true, archivedAt: null } } }] }, select: { id: true, dayNumber: true } } },
    orderBy: { updatedAt: "desc" } });
  if (!routine || (routine.startDate && databaseDateKey(routine.startDate) > today)) return personalizedWeeklyGoal(today, null, []);
  const week = weekRange(today)!;
  const sessions = await db.workoutSession.findMany({ where: { studentId, student: { workspaceId: student.workspaceId }, routineId: routine.id,
    status: "COMPLETED", date: { gte: dateKeyToDatabase(week.start), lt: dateKeyToDatabase(addDateDays(today, 1)) } },
    select: { id: true, routineId: true, dayId: true, routineDayNumberSnapshot: true, date: true, status: true } });
  return personalizedWeeklyGoal(today, routine, sessions.map(session => ({ ...session, date: databaseDateKey(session.date) })));
}
