import { prisma } from "@/lib/prisma";
import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { argentinaDateKey, argentinaDateTimeBoundary, argentinaMonthBounds, dateKeyToDatabase } from "@/lib/payment-dates";
import { activeSportsPointStart } from "@/lib/sports-point-policy";
import { wasCompetitiveDuringMembership } from "@/lib/student-service";
import { attendanceCardIndicators, monthlyPresentByStudent } from "@/lib/attendance-card-indicators";
import type { PortalAttendanceRecord } from "@/lib/portal-attendance";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  try {
    const { workspaceId } = await requireTrainerWorkspace();
    const body = await request.json() as { studentIds?: unknown };
    if (!Array.isArray(body.studentIds) || body.studentIds.length > 500 || body.studentIds.some(id => typeof id !== "string" || id.length > 128))
      return Response.json({ error: "Clientes inválidos." }, { status: 400 });
    const requested = [...new Set(body.studentIds as string[])];
    if (!requested.length) return Response.json({});
    const owned = await prisma.studentRecord.findMany({ where: { workspaceId, serviceType: { in: ["CLASSES", "MIXED"] }, AND: [coachedStudentsWhere], id: { in: requested } }, select: { id: true } });
    const ids = owned.map(student => student.id);
    if (!ids.length) return Response.json({});

    const { monthStart, nextMonthStart } = argentinaMonthBounds(argentinaDateKey());
    const dateRange = { gte: dateKeyToDatabase(monthStart), lt: dateKeyToDatabase(nextMonthStart) };
    const sportsStart = activeSportsPointStart();
    const sportsBoundary = sportsStart ? argentinaDateTimeBoundary(sportsStart) : null;
    const [current, legacy, movements, membershipPeriods] = await Promise.all([
      prisma.classOccurrenceAttendance.findMany({ where: { studentId: { in: ids }, actualAttendance: { in: ["PRESENT", "ABSENT"] }, occurrence: { workspaceId, date: dateRange, status: { not: "CANCELLED" } } }, select: { studentId: true, id: true, actualAttendance: true, occurrence: { select: { date: true, classNameSnapshot: true, startTime: true, endTime: true, scheduleId: true } } } }),
      prisma.classAttendance.findMany({ where: { studentId: { in: ids }, date: dateRange, OR: [{ scheduleId: null }, { schedule: { workspaceId } }] }, select: { studentId: true, id: true, date: true, status: true, scheduleLabel: true, scheduleStartTime: true, scheduleId: true, schedule: { select: { endTime: true } } } }),
      prisma.studentPointTransaction.findMany({ where: { studentId: { in: ids }, active: true }, select: { studentId: true, points: true, eventKey: true, eventType: true, occurredAt: true } }),
      prisma.studentMembershipHistory.findMany({ where: { studentId: { in: ids } }, select: { studentId: true, startDate: true, endDate: true, serviceType: true } }),
    ]);
    type CardRecord = PortalAttendanceRecord & { studentId: string };
    const currentRows: CardRecord[] = current.map(row => ({ studentId: row.studentId, id: row.id, date: row.occurrence.date.toISOString().slice(0, 10), className: row.occurrence.classNameSnapshot, startTime: row.occurrence.startTime, endTime: row.occurrence.endTime, scheduleId: row.occurrence.scheduleId, status: row.actualAttendance as "PRESENT" | "ABSENT", source: "current" }));
    const legacyRows: CardRecord[] = legacy.map(row => ({ studentId: row.studentId, id: row.id, date: row.date.toISOString().slice(0, 10), className: row.scheduleLabel, startTime: row.scheduleStartTime, endTime: row.schedule?.endTime ?? "", scheduleId: row.scheduleId, status: row.status, source: "legacy" }));
    const monthly = monthlyPresentByStudent(currentRows, legacyRows);
    const periods = new Map<string, typeof membershipPeriods>();
    for (const item of membershipPeriods) periods.set(item.studentId, [...(periods.get(item.studentId) ?? []), item]);
    const historical = new Map<string, number>();
    for (const item of movements) {
      const eligible = sportsBoundary && item.occurredAt >= sportsBoundary
        ? item.eventKey.startsWith("sports:") || item.eventKey.startsWith("achievement:") || (item.eventType === "PAYMENT" && item.eventKey.startsWith("payment-on-time:"))
        : wasCompetitiveDuringMembership(item.occurredAt, periods.get(item.studentId) ?? []);
      if (eligible) historical.set(item.studentId, (historical.get(item.studentId) ?? 0) + item.points);
    }
    return Response.json(attendanceCardIndicators(ids, historical, monthly), { headers: { "Cache-Control": "private, no-store" } });
  } catch (error) {
    console.error("No se pudieron cargar los indicadores de asistencia", error);
    return Response.json({ error: "No se pudieron cargar los indicadores." }, { status: 500 });
  }
}
