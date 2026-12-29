import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { validRequestOrigin } from "@/lib/portal-auth";
import { savedEvaluationReminderDays, validEvaluationReminderDays } from "@/lib/evaluation-management";

export const dynamic = "force-dynamic";
const reply = (body: unknown, status = 200) => Response.json(body, { status, headers: { "Cache-Control": "private, no-store" } });
async function identity() { try { return await requireTrainerWorkspace(); } catch { return null; } }

export async function GET() {
  const auth = await identity();
  if (!auth) return reply({ error: "No autorizado." }, 401);
  try {
    const record = await prisma.coachSettingsRecord.findFirst({ where: { workspaceId: auth.workspaceId }, orderBy: { updatedAt: "desc" }, select: { data: true } });
    return reply({ days: savedEvaluationReminderDays(record?.data) });
  } catch { return reply({ error: "No se pudo cargar el recordatorio." }, 503); }
}

export async function PUT(request: Request) {
  const auth = await identity();
  if (!auth) return reply({ error: "No autorizado." }, 401);
  if (!validRequestOrigin(request)) return reply({ error: "Origen no permitido." }, 403);
  let days: unknown;
  try {
    const text = await request.text();
    if (text.length > 1024) return reply({ error: "Configuración inválida." }, 400);
    const input = JSON.parse(text);
    if (!input || Array.isArray(input) || Object.keys(input).some(key => key !== "days")) return reply({ error: "Configuración inválida." }, 400);
    days = input.days;
  } catch { return reply({ error: "Configuración inválida." }, 400); }
  if (!validEvaluationReminderDays(days)) return reply({ error: "Elegí 30, 60, 90 días o desactivado." }, 400);
  try {
    await prisma.$transaction(async tx => {
      const current = await tx.coachSettingsRecord.findFirst({ where: { workspaceId: auth.workspaceId }, orderBy: { updatedAt: "desc" } });
      const existing = current?.data && typeof current.data === "object" && !Array.isArray(current.data) ? current.data : {};
      const defaults = { systemName: "ArezGES", coachName: "", phone: "", email: "", address: "", currency: "ARS", dueDay: 10,
        paymentMethods: ["Transferencia", "Efectivo"], plans: [], primaryColor: "#000000", accentColor: "#D7B36D", logoMode: "DEFAULT", customLogoUrl: "", compactMode: false };
      const data = { ...(current ? existing : defaults), evaluationReminderDays: days } as Prisma.InputJsonObject;
      if (current) await tx.coachSettingsRecord.update({ where: { id: current.id, workspaceId: auth.workspaceId }, data: { data } });
      else await tx.coachSettingsRecord.create({ data: { id: `settings-${auth.workspaceId}`, workspaceId: auth.workspaceId, data } });
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return reply({ days });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2002"].includes(error.code)) return reply({ error: "La configuración cambió. Recargá e intentá nuevamente." }, 409);
    return reply({ error: "No se pudo guardar el recordatorio." }, 503);
  }
}
