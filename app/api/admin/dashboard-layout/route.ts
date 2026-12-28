import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { loadWorkspaceTrainerPlan } from "@/lib/workspace-entitlements-server";
import { validRequestOrigin } from "@/lib/portal-auth";
import { canonicalDashboardLayout, dashboardLayoutPreference, parseDashboardLayout } from "@/lib/dashboard-layout";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers });
async function identity() { try { return await requireTrainerWorkspace(); } catch { return null; } }

export async function GET() {
  const auth = await identity();
  if (!auth) return reply({ error: "No autorizado." }, 401);
  try {
    const [membership, plan] = await Promise.all([
      prisma.workspaceMembership.findUnique({ where: { workspaceId_userId: auth }, select: { dashboardLayout: true, dashboardLayoutVersion: true } }),
      loadWorkspaceTrainerPlan(auth.workspaceId),
    ]);
    if (!membership) return reply({ error: "Espacio no disponible." }, 403);
    return reply(dashboardLayoutPreference(membership.dashboardLayout, membership.dashboardLayoutVersion, plan === "PREMIUM"));
  } catch { return reply({ error: "No se pudo cargar la distribución del inicio." }, 500); }
}

export async function PUT(request: Request) {
  const auth = await identity();
  if (!auth) return reply({ error: "No autorizado." }, 401);
  if (!validRequestOrigin(request)) return reply({ error: "Origen no permitido." }, 403);
  let input: Record<string, unknown>;
  try {
    const text = await request.text();
    if (text.length > 4096) return reply({ error: "Configuración demasiado extensa." }, 400);
    const value = JSON.parse(text);
    if (!value || typeof value !== "object" || Array.isArray(value)) throw Error();
    input = value;
  } catch { return reply({ error: "Configuración inválida." }, 400); }
  if (Object.keys(input).some(key => key !== "layout" && key !== "revision") || !Number.isInteger(input.revision) || (input.revision as number) < 0 || (input.revision as number) >= 2147483647) return reply({ error: "Configuración inválida." }, 400);
  const parsed = input.layout === null ? null : parseDashboardLayout(input.layout);
  if (input.layout !== null && !parsed) return reply({ error: "La distribución debe contener las ocho secciones, sin duplicados." }, 400);
  const layout = parsed ? canonicalDashboardLayout(parsed) : null;
  try {
    return await prisma.$transaction(async tx => {
      if (await loadWorkspaceTrainerPlan(auth.workspaceId, tx) !== "PREMIUM") return reply({ error: "Personalizar inicio requiere Premium. Tus preferencias anteriores se conservan." }, 403);
      const result = await tx.workspaceMembership.updateMany({
        where: { ...auth, status: "ACTIVE", dashboardLayoutVersion: input.revision as number },
        data: { dashboardLayout: layout === null ? Prisma.DbNull : layout as unknown as Prisma.InputJsonValue, dashboardLayoutVersion: { increment: 1 } },
      });
      if (result.count !== 1) return reply({ error: "La configuración cambió en otro dispositivo. Recargá antes de guardar." }, 409);
      return reply(dashboardLayoutPreference(layout, (input.revision as number) + 1, true));
    });
  } catch { return reply({ error: "No se pudieron guardar los cambios. Intentá nuevamente." }, 500); }
}
