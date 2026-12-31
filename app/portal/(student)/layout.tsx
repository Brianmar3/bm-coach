import { portalTourReadOnly } from "@/lib/portal-tour-server";
import { activeSportsPointStart } from "@/lib/sports-point-policy";
import { studentProfilePhoto } from "@/lib/student-media";
import type { ReactNode } from "react";
import { requirePortalPageSession } from "@/lib/portal-auth";
import { PortalShell } from "@/componentes/portal-shell";
import { hasActivePortalRoutine } from "@/lib/portal-service-access";
import { establishAchievementBaseline } from "@/lib/push-notifications";
import type { Student } from "@/types/gestion";
import { headers } from "next/headers";
import { safeStudentFeeReturn, STUDENT_FEE_RETURN_HEADER } from "@/lib/student-notification-destination";
import { redirect } from "next/navigation";
import { onboardingIsComplete } from "@/lib/student-onboarding";
import { loadWorkspaceBranding } from "@/lib/workspace-branding-server";
import { offlineScope } from "@/lib/offline-training-types";

export default async function StudentPortalLayout({ children }: { children: ReactNode }) {
  const next = safeStudentFeeReturn((await headers()).get(STUDENT_FEE_RETURN_HEADER));
  const session = await requirePortalPageSession(next);
  const student = session.credential.student.data as unknown as Student;
  if (!session.credential.mustChangePassword && !onboardingIsComplete(student)) redirect("/portal/onboarding");
  const [hasRoutine, , branding] = await Promise.all([
    session.credential.student.workspaceId
      ? hasActivePortalRoutine(session.studentId, session.credential.student.workspaceId)
      : Promise.resolve(false),
    (await portalTourReadOnly()) ? Promise.resolve() : establishAchievementBaseline(session.studentId),
    loadWorkspaceBranding(session.credential.student.workspaceId),
  ]);
  const { workspaceId, serviceType } = session.credential.student;
  const classScope = serviceType === "CLASSES" && workspaceId && !session.credential.mustChangePassword
    ? { key: offlineScope(session.studentId, workspaceId, session.id), expiresAt: session.expiresAt.toISOString() }
    : undefined;
  return <PortalShell sportsPoints={Boolean(activeSportsPointStart())} classScope={classScope} studentId={session.studentId} branding={branding} studentName={`${student.firstName} ${student.lastName}`.trim()} profileImageUrl={studentProfilePhoto(session.studentId, student.profileImageUrl, false, student.avatarPresetId)} serviceType={serviceType} hasRoutine={hasRoutine}>{children}</PortalShell>;
}
