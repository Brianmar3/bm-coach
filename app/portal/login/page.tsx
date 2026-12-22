import { redirect } from "next/navigation";
import { cookies } from "next/headers";
import { getPortalSession } from "@/lib/portal-auth";
import { ADMIN_SESSION_COOKIE } from "@/lib/admin-auth";
import { choosePortalExperience, LAST_PORTAL_COOKIE, parsePortalExperience } from "@/lib/portal-experience";
import { safeStudentFeeReturn } from "@/lib/student-notification-destination";
import { PortalLoginForm } from "@/componentes/portal-login-form";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";

export default async function PortalLoginPage({ searchParams }: { searchParams: Promise<{ mode?: string | string[]; next?: string | string[] }> }) {
  const { mode, next } = await searchParams;
  const feeReturn = safeStudentFeeReturn(next);
  const explicitStudentLogin = mode === "student" || feeReturn !== null;
  const cookieStore = await cookies();
  const studentSession = await getPortalSession({ allowSelfService: true });
  if (explicitStudentLogin) {
    if (studentSession) redirect(feeReturn ?? "/portal");
    return <PortalLoginForm />;
  }
  const trainer = cookieStore.has(ADMIN_SESSION_COOKIE) ? await requireTrainerWorkspace().catch(() => null) : null;
  const experience = choosePortalExperience({ studentValid: Boolean(studentSession), adminValid: Boolean(trainer), preferred: parsePortalExperience(cookieStore.get(LAST_PORTAL_COOKIE)?.value) });
  if (experience === "student") redirect("/portal");
  if (experience === "admin") redirect("/dashboard");
  return <PortalLoginForm />;
}
