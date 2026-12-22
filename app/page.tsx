import { cookies } from "next/headers";
import { redirect } from "next/navigation";
import { AccessWelcome } from "@/componentes/access-welcome";
import { ADMIN_SESSION_COOKIE, PLATFORM_SESSION_COOKIE } from "@/lib/admin-auth";
import { platformSessionAccess } from "@/lib/platform-session-access";
import { getPortalSession } from "@/lib/portal-auth";
import { choosePortalExperience, LAST_PORTAL_COOKIE, parsePortalExperience } from "@/lib/portal-experience";
import { prisma } from "@/lib/prisma";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";

export default async function HomePage({ searchParams }: { searchParams: Promise<{ cambiar?: string | string[] }> }) {
  const { cambiar } = await searchParams;
  if (cambiar === "1") return <AccessWelcome alwaysChoose />;

  const cookieStore = await cookies();
  const [student, trainer] = await Promise.all([
    getPortalSession({ allowSelfService: true }),
    cookieStore.has(ADMIN_SESSION_COOKIE) ? requireTrainerWorkspace().catch(() => null) : null,
  ]);
  const experience = choosePortalExperience({
    studentValid: Boolean(student),
    adminValid: Boolean(trainer),
    preferred: parsePortalExperience(cookieStore.get(LAST_PORTAL_COOKIE)?.value),
  });
  if (experience === "student") redirect("/portal");
  if (experience === "admin") redirect("/dashboard");

  const masterToken = cookieStore.get(PLATFORM_SESSION_COOKIE)?.value;
  if (masterToken && (await platformSessionAccess(masterToken, prisma)).user) redirect("/platform");

  return <AccessWelcome />;
}
