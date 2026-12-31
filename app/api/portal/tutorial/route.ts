import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import { getPortalSession, validRequestOrigin } from "@/lib/portal-auth";
import { portalTourCapabilities } from "@/lib/portal-tour-data";
import { PORTAL_TOUR_KEY, normalizeTourState, transitionTour, type TourAction } from "@/lib/portal-tour";
import { onboardingIsComplete } from "@/lib/student-onboarding";
import type { Student } from "@/types/gestion";

export const dynamic = "force-dynamic";
const headers = { "Cache-Control": "private, no-store" };
async function identity() {
  const session = await getPortalSession();
  const workspaceId = session?.credential.student.workspaceId;
  if (!session || !workspaceId || session.credential.mustChangePassword || !onboardingIsComplete(session.credential.student.data as unknown as Student)) return null;
  const student = session.credential.student.data as unknown as Student;
  const capabilities = await portalTourCapabilities(session.studentId, workspaceId, session.credential.student.serviceType, student.status === "activo" && !["inactivo", "suspendido"].includes(student.lifecycleStatus ?? ""));
  return { key: { studentId: session.studentId, workspaceId, tourKey: PORTAL_TOUR_KEY }, capabilities };
}
export async function GET() {
  const current = await identity();
  if (!current) return Response.json({ error: "Sesión no disponible." }, { status: 401, headers });
  const record = await prisma.studentPortalTour.findUnique({ where: { studentId_workspaceId_tourKey: current.key } });
  return Response.json({ state: normalizeTourState(record?.state), capabilities: current.capabilities }, { headers });
}
export async function POST(request: Request) {
  if (!validRequestOrigin(request)) return Response.json({ error: "Origen no permitido." }, { status: 403 });
  const input = await request.json().catch(() => null) as TourAction | null;
  if (!input || !["offer", "start", "move", "visit", "defer", "skip", "complete"].includes(input.action) || !Number.isSafeInteger(input.revision) || (input.stepId !== undefined && typeof input.stepId !== "string") || (input.repeat !== undefined && typeof input.repeat !== "boolean")) return Response.json({ error: "Solicitud inválida." }, { status: 400 });
  const current = await identity();
  if (!current) return Response.json({ error: "Sesión no disponible." }, { status: 401 });
  try {
    const result = await prisma.$transaction(async tx => {
      const existing = await tx.studentPortalTour.findUnique({ where: { studentId_workspaceId_tourKey: current.key } });
      const state = normalizeTourState(existing?.state);
      if (state.revision !== input.revision) return { conflict: true, state };
      const next = transitionTour(state, input, current.capabilities);
      await tx.studentPortalTour.upsert({ where: { studentId_workspaceId_tourKey: current.key }, create: { ...current.key, state: next }, update: { state: next } });
      return { conflict: false, state: next };
    }, { isolationLevel: Prisma.TransactionIsolationLevel.Serializable });
    return Response.json({ state: result.state, capabilities: current.capabilities }, { status: result.conflict ? 409 : 200, headers });
  } catch (error) {
    if (error instanceof Prisma.PrismaClientKnownRequestError && ["P2034", "P2002"].includes(error.code)) return Response.json({ error: "El recorrido cambió en otro dispositivo. Volvé a intentarlo." }, { status: 409, headers });
    throw error;
  }
}
