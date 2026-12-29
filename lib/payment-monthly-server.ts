import { prisma } from "@/lib/prisma";
import { argentinaMonthBounds, databaseDateKey, dateKeyToDatabase } from "@/lib/payment-dates";
import { financialTimeZone, monthlyPending } from "@/lib/payment-monthly-overview";
import type { PaymentStudentAccount } from "@/types/gestion";

export async function workspaceFinancialTimeZone(workspaceId: string) { const workspace = await prisma.workspace.findUnique({ where: { id: workspaceId }, select: { timeZone: true } }); return financialTimeZone(workspace?.timeZone); }
export async function readMonthlyPending(workspaceId: string, accounts: Pick<PaymentStudentAccount, "studentId" | "monthlyFee" | "nextDueDate">[], asOf: string) {
  const period = dateKeyToDatabase(argentinaMonthBounds(asOf).monthStart);
  const [obligations, payments] = await Promise.all([
    prisma.monthlyStudentObligation.findMany({ where: { student: { workspaceId }, period }, select: { studentId: true, expectedAmount: true, dueDate: true, status: true } }),
    prisma.studentPayment.findMany({ where: { student: { workspaceId }, billingPeriod: period, status: "PAGADO", paidDate: { not: null } }, select: { id: true, studentId: true, amount: true, billingPeriod: true, paidDate: true, status: true } }),
  ]);
  return monthlyPending(accounts, obligations.map(item => ({ ...item, expectedAmount: Number(item.expectedAmount), dueDate: databaseDateKey(item.dueDate) })), payments.map(item => ({ ...item, amount: Number(item.amount), billingPeriod: item.billingPeriod ? databaseDateKey(item.billingPeriod) : null, paidDate: item.paidDate?.toISOString() ?? null, createdAt: "", method: "" })), asOf);
}
