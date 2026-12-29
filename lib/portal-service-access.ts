import "server-only";

import { redirect } from "next/navigation";
import { activePortalRoutineWhere } from "@/lib/active-portal-routine";
import { prisma } from "@/lib/prisma";
import { requirePortalPageSession } from "@/lib/portal-auth";
import { hasGroupClasses, hasPersonalizedService } from "@/lib/student-service";

export { activePortalRoutineWhere } from "@/lib/active-portal-routine";

export async function hasActivePortalRoutine(studentId: string, workspaceId: string) {
  return await prisma.trainingRoutine.count({
    where: activePortalRoutineWhere(studentId, workspaceId),
  }) > 0;
}

export async function requirePortalClassAccess() {
  const session = await requirePortalPageSession();
  if (!hasGroupClasses(session.credential.student.serviceType)) redirect("/portal");
  return session;
}

export async function requirePortalRoutineAccess() {
  const session = await requirePortalPageSession();
  if (session.credential.student.serviceType !== "CLASSES") return session;
  if (!session.credential.student.workspaceId || !await hasActivePortalRoutine(session.studentId, session.credential.student.workspaceId)) redirect("/portal");
  return session;
}

export async function requirePortalProgressAccess() {
  const session = await requirePortalPageSession();
  if (!hasPersonalizedService(session.credential.student.serviceType)) redirect("/portal/rutina");
  if (!session.credential.student.workspaceId || !await hasActivePortalRoutine(session.studentId, session.credential.student.workspaceId)) redirect("/portal/rutina");
  return session;
}
