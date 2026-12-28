import { prisma } from "@/lib/prisma";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { argentinaDateKey, argentinaDateTimeBoundary, databaseDateKey, dateKeyToDatabase, paymentAccountStatus } from "@/lib/payment-dates";
import { dashboardPaymentAttention, lowActivityStudentIds } from "@/lib/dashboard-read-model";
import type { Student } from "@/types/gestion";
import type { ClientFollowup } from "@/lib/client-management";

function dayOffset(today: string, amount: number) { const date = dateKeyToDatabase(today); date.setUTCDate(date.getUTCDate() + amount); return databaseDateKey(date); }
/** Read-only subset of the Dashboard rules; confirmations never count as attendance. */
export async function loadClientFollowup(workspaceId: string, today = argentinaDateKey()): Promise<ClientFollowup> {
  const recentStart = dateKeyToDatabase(dayOffset(today, -6)), tomorrow = dateKeyToDatabase(dayOffset(today, 1));
  const [records, assignments, legacy, occurrences] = await Promise.all([
    prisma.studentRecord.findMany({ where: { workspaceId, AND: [coachedStudentsWhere] }, select: { id: true, data: true, serviceType: true, createdAt: true, payments: { select: { status: true, paidDate: true } } } }),
    prisma.weeklyClassAssignment.findMany({ where: { student: { workspaceId }, active: true, assignedAt: { lte: argentinaDateTimeBoundary(dayOffset(today, -7)) }, schedule: { workspaceId, active: true } }, select: { studentId: true } }),
    prisma.classAttendance.findMany({ where: { student: { workspaceId }, status: "PRESENT", date: { gte: recentStart, lt: tomorrow } }, select: { studentId: true } }),
    prisma.classOccurrenceAttendance.findMany({ where: { student: { workspaceId }, actualAttendance: "PRESENT", occurrence: { workspaceId, date: { gte: recentStart, lt: tomorrow } } }, select: { studentId: true } }),
  ]);
  const students = records.map(record => { const data = record.data as unknown as Partial<Student>; return { ...record, data, status: data.lifecycleStatus === "suspendido" ? "suspendido" : data.status === "inactivo" ? "inactivo" : "activo" }; });
  const active = students.filter(item => item.status === "activo");
  const paymentAttention = dashboardPaymentAttention(active.map(({ id, data, payments }) => ({ studentId: id, dueDate: data.dueDate ?? "", status: paymentAccountStatus({ dueDate: data.dueDate ?? "", monthlyFee: Number(data.monthlyFee ?? 0), validPaymentCount: payments.filter(payment => payment.status === "PAGADO" && payment.paidDate).length, hasOutstandingDebt: payments.some(payment => payment.status === "PENDIENTE" || payment.status === "VENCIDO") }, today) })), today, dayOffset(today, 3));
  const established = new Set(assignments.map(item => item.studentId)), recent = new Set([...legacy, ...occurrences].map(item => item.studentId));
  return { today,
    newStudentIds: students.filter(item => { const registered = argentinaDateKey(item.createdAt); return registered.slice(0, 7) === today.slice(0, 7) && registered <= today; }).map(item => item.id),
    dueSoonStudentIds: paymentAttention.dueSoonStudentIds,
    lowActivityStudentIds: lowActivityStudentIds(students.map(item => ({ studentId: item.id, status: item.status, serviceType: item.serviceType, hasEstablishedClasses: established.has(item.id), hasRecentAttendance: recent.has(item.id), hasEstablishedRoutine: false, hasRecentWorkout: false }))),
  };
}
