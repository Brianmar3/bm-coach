import { requireTrainerWorkspace } from "@/lib/trainer-workspace";
import { financialBoundary, financialDateKey, monthlyDueSoon, comparePaymentAccounts, currentMonthlyEstimate } from "@/lib/payment-monthly-overview";
import { workspaceFinancialTimeZone } from "@/lib/payment-monthly-server";
import { coachedStudentsWhere } from "@/lib/coached-students";
import { Prisma, type StudentPaymentStatus } from "@prisma/client";
import { prisma } from "@/lib/prisma";
import {
  argentinaDateKey,
  argentinaMonthBounds,
  databaseDateKey,
  paymentAccountStatus,
} from "@/lib/payment-dates";
import type { Payment, PaymentDashboard, PaymentStatus, PaymentStudentAccount, PortalPaymentAccount, Student } from "@/types/gestion";

export const PAYMENT_METHODS = ["Efectivo", "Transferencia", "Mercado Pago", "Otro"] as const;
export type PaymentMethod = typeof PAYMENT_METHODS[number];



export function storedStudent(data: Prisma.JsonValue) {
  return data as unknown as Student;
}

function studentPhone(student: Student) {
  return (student.studentType === "Kids" ? student.responsiblePhone || student.phone : student.phone || student.responsiblePhone) ?? "";
}

export function paymentStatus(status: StudentPaymentStatus): PaymentStatus {
  return {
    PAGADO: "pagado",
    PENDIENTE: "pendiente",
    VENCIDO: "vencido",
    PROXIMO_A_VENCER: "proximo_a_vencer",
    ANULADO: "anulado",
  }[status] as PaymentStatus;
}

type PaymentWithStudent = Prisma.StudentPaymentGetPayload<{ include: { student: true } }>;

export function serializePayment(record: PaymentWithStudent): Payment {
  const student = storedStudent(record.student.data);
  return {
    id: record.id,
    studentId: record.studentId,
    student: `${student.firstName ?? ""} ${student.lastName ?? ""}`.trim(),
    amount: Number(record.amount),
    concept: record.concept,
    billingPeriod: record.billingPeriod ? databaseDateKey(record.billingPeriod) : "",
    dueDate: databaseDateKey(record.dueDate),
    paidDate: record.paidDate ? argentinaDateKey(record.paidDate) : "",
    method: record.method,
    status: paymentStatus(record.status),
    notes: record.notes,
    voidedAt: record.voidedAt?.toISOString() ?? "",
    voidReason: record.voidReason ?? "",
    createdAt: record.createdAt.toISOString(),
  };
}

type PaymentAccountRecord = Pick<Prisma.StudentPaymentGetPayload<object>, "amount" | "paidDate" | "status">;

export function portalPaymentAccount(student: Student, payments: PaymentAccountRecord[], asOf = argentinaDateKey()): PortalPaymentAccount {
  const lastPayment = payments
    .filter((payment) => payment.status === "PAGADO" && payment.paidDate)
    .sort((left, right) => (right.paidDate?.getTime() ?? 0) - (left.paidDate?.getTime() ?? 0))[0];
  const monthlyFee = Math.max(Number(student.monthlyFee ?? 0), 0);
  const nextDueDate = student.dueDate ?? "";
  const validPaymentCount = payments.filter((payment) => payment.status === "PAGADO" && payment.paidDate).length;
  return {
    configured: monthlyFee > 0 && Boolean(nextDueDate),
    status: paymentAccountStatus({
      dueDate: nextDueDate,
      monthlyFee,
      validPaymentCount,
      hasOutstandingDebt: payments.some((payment) => payment.status === "PENDIENTE" || payment.status === "VENCIDO"),
    }, asOf),
    monthlyFee,
    nextDueDate,
    plan: student.plan ?? "",
    lastPaymentDate: lastPayment?.paidDate ? argentinaDateKey(lastPayment.paidDate) : "",
    lastPaymentAmount: lastPayment ? Number(lastPayment.amount) : null,
  };
}

export async function paymentDashboard(): Promise<PaymentDashboard> {
  const { workspaceId } = await requireTrainerWorkspace();
  const timeZone = await workspaceFinancialTimeZone(workspaceId);
  const asOf = financialDateKey(new Date(), timeZone);
  const { monthStart, nextMonthStart } = argentinaMonthBounds(asOf);
  const start = financialBoundary(monthStart, timeZone);
  const end = financialBoundary(nextMonthStart, timeZone);
  const [records, monthAggregate] = await Promise.all([
    prisma.studentRecord.findMany({
      where: { AND: [coachedStudentsWhere], workspaceId },
      include: { payments: { orderBy: [{ paidDate: "desc" }, { createdAt: "desc" }] } },
      orderBy: { updatedAt: "desc" },
    }),
    prisma.studentPayment.aggregate({
      where: { student: { workspaceId }, status: "PAGADO", paidDate: { gte: start, lt: end } },
      _sum: { amount: true }, _count: { _all: true },
    }),
  ]);

  const students: PaymentStudentAccount[] = records
    .map((record) => ({ record, student: storedStudent(record.data) }))
    .filter(({ student }) => student.status !== "inactivo")
    .map(({ record, student }) => {
      const validPayments = record.payments.filter((payment) => payment.status === "PAGADO" && payment.paidDate);
      const lastPayment = validPayments[0];
      const monthlyFee = Number(student.monthlyFee ?? 0);
      const status = paymentAccountStatus({
        dueDate: student.dueDate ?? "",
        monthlyFee,
        validPaymentCount: validPayments.length,
        hasOutstandingDebt: record.payments.some((payment) => payment.status === "PENDIENTE" || payment.status === "VENCIDO"),
      }, asOf);
      return {
        studentId: record.id,
        student: `${student.firstName ?? ""} ${student.lastName ?? ""}`.trim(),
        plan: student.plan ?? "",
        monthlyFee,
        phone: studentPhone(student),
        paymentCount: validPayments.length,
        paidThisMonth: validPayments.some((payment) => payment.paidDate && payment.paidDate >= start && payment.paidDate < end),
        lastPaymentDate: lastPayment?.paidDate ? argentinaDateKey(lastPayment.paidDate) : "",
        lastPaymentAmount: lastPayment ? Number(lastPayment.amount) : null,
        nextDueDate: student.dueDate ?? "",
        status,
      };
    })
    .sort((left, right) => comparePaymentAccounts(left, right, asOf));

  const pending = currentMonthlyEstimate(students, records.flatMap(record => record.payments.map(payment => ({ id: payment.id, studentId: record.id, amount: Number(payment.amount), status: payment.status, paidDate: payment.paidDate?.toISOString() ?? null, billingPeriod: payment.billingPeriod ? databaseDateKey(payment.billingPeriod) : null, dueDate: payment.dueDate ? databaseDateKey(payment.dueDate) : undefined, method: payment.method, createdAt: payment.createdAt.toISOString() }))), asOf);
  const count = (status: PaymentStudentAccount["status"]) => students.filter((student) => student.status === status).length;
  return {
    asOf, timeZone,
    students,
    summary: {
      collectedThisMonth: Number(monthAggregate._sum.amount ?? 0),
      overdueCount: count("VENCIDA"),
      dueSoonCount: students.filter(account => monthlyDueSoon(account, asOf)).length,
      currentCount: count("AL_DIA"),
      noPaymentCount: count("SIN_PAGOS"),
      unconfiguredCount: count("SIN_CONFIGURAR"),
      estimatedOutstanding: pending.knownAmount,
      pendingThisMonth: pending.amount, pendingMissingCount: pending.missingCount, pendingStudentIds: pending.studentIds,
      paymentCountThisMonth: monthAggregate._count._all,
    },
  };
}
