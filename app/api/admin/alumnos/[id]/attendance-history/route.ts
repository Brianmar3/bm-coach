import { cookies } from "next/headers";
import { ADMIN_SESSION_COOKIE, adminAuthError, verifyAdminSessionValue } from "@/lib/admin-auth";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { prisma } from "@/lib/prisma";
import { argentinaDateKey } from "@/lib/payment-dates";
import { parseAttendanceHistoryFilter } from "@/lib/student-attendance-history";
import { loadStudentAttendanceHistory } from "@/lib/student-attendance-history-service";
import { loadAutomaticAbsences } from "@/lib/automatic-absence-data";
import { automaticAbsenceStart } from "@/lib/automatic-absence";
import { addDateDays } from "@/lib/weekly-attendance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function GET(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = verifyAdminSessionValue((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  if (!auth.ok) { const failure = adminAuthError(auth); return Response.json({ error: failure.error }, { status: failure.status }); }
  const today = argentinaDateKey();
  let filter;
  try { filter = parseAttendanceHistoryFilter(new URL(request.url).searchParams, today); }
  catch (error) { return Response.json({ error: (error as Error).message }, { status: 400 }); }
  try {
    const { workspaceId } = await requireTrainerWorkspace();
    const { id } = await context.params;
    const data = await loadStudentAttendanceHistory(prisma, workspaceId, id, filter, today);
    if (data) {
      const from = filter.filter === "month" ? `${filter.month}-01` : filter.filter === "range" ? filter.from! : automaticAbsenceStart() ?? today;
      const end = filter.filter === "month" ? new Date(Date.UTC(Number(filter.month.slice(0, 4)), Number(filter.month.slice(5, 7)), 1)).toISOString().slice(0, 10)
        : filter.filter === "range" ? addDateDays(filter.to!, 1) : addDateDays(today, 1);
      data.automaticClosures = await loadAutomaticAbsences(workspaceId, id, from, end, today);
    }
    return data ? Response.json(data, { headers: { "Cache-Control": "private, no-store" } }) : Response.json({ error: "Cliente no encontrado." }, { status: 404 });
  } catch (error) {
    console.error("No se pudo cargar el historial individual de asistencias", error);
    return Response.json({ error: "No se pudo cargar el historial de asistencias." }, { status: 500 });
  }
}

export async function PATCH(request: Request, context: { params: Promise<{ id: string }> }) {
  const auth = verifyAdminSessionValue((await cookies()).get(ADMIN_SESSION_COOKIE)?.value);
  if (!auth.ok) { const failure = adminAuthError(auth); return Response.json({ error: failure.error }, { status: failure.status }); }
  try {
    const { workspaceId, userId } = await requireTrainerWorkspace();
    const { id: studentId } = await context.params;
    const body = await request.json();
    if (typeof body.closureId !== "string" || typeof body.reason !== "string" || !body.reason.trim() || body.reason.length > 300 ||
        !Array.isArray(body.dismissed) || body.dismissed.length > 7 || body.dismissed.some((key: unknown) => typeof key !== "string")) {
      return Response.json({ error: "Indicá un motivo y una corrección válida." }, { status: 400 });
    }
    const today = argentinaDateKey();
    const closures = await loadAutomaticAbsences(workspaceId, studentId, automaticAbsenceStart() ?? today, addDateDays(today, 1), today);
    const closure = closures.find(item => item.id === body.closureId);
    if (!closure) return Response.json({ error: "Cierre no encontrado." }, { status: 404 });
    const allowed = new Set([...closure.absences.map(item => item.key), ...closure.dismissed]);
    if (body.dismissed.some((key: string) => !allowed.has(key))) return Response.json({ error: "La semana cambió. Recargá el historial." }, { status: 409 });
    const changed = await prisma.studentAttendanceClosure.updateMany({
      where: { id: closure.id, workspaceId, studentId, student: { workspaceId }, updatedAt: new Date(closure.updatedAt) },
      data: { dismissed: [...new Set<string>(body.dismissed)], correctionReason: body.reason.trim(), correctedBy: userId },
    });
    return changed.count ? Response.json({ ok: true }) : Response.json({ error: "La semana cambió. Recargá el historial." }, { status: 409 });
  } catch (error) {
    console.error("No se pudo corregir el cierre de asistencia", error);
    return Response.json({ error: "No se pudo guardar la corrección." }, { status: 500 });
  }
}
