import { ARGENTINA_TIME_ZONE, addMonthsToDateKey, argentinaMonthBounds, isDateKey } from "./payment-dates.ts";
import { reconcileMonthlyFinances, type TraceablePayment } from "./monthly-traceability.ts";
import type { PaymentStudentAccount } from "@/types/gestion";

export function financialTimeZone(value?: string) { try { new Intl.DateTimeFormat("en", { timeZone: value || ARGENTINA_TIME_ZONE }); return value || ARGENTINA_TIME_ZONE; } catch { return ARGENTINA_TIME_ZONE; } }
export function financialDateKey(date = new Date(), timeZone = ARGENTINA_TIME_ZONE) { return new Intl.DateTimeFormat("en-CA", { timeZone: financialTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit" }).format(date); }
export function financialBoundary(key: string, timeZone: string) {
  if (!isDateKey(key)) throw Error("Fecha inválida.");
  const target = Date.parse(key + "T00:00:00Z"), format = new Intl.DateTimeFormat("en-CA", { timeZone: financialTimeZone(timeZone), year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit", second: "2-digit", hourCycle: "h23" });
  let instant = target;
  for (let pass = 0; pass < 4; pass++) { const parts = Object.fromEntries(format.formatToParts(new Date(instant)).map(part => [part.type, part.value])); const local = Date.UTC(Number(parts.year), Number(parts.month) - 1, Number(parts.day), Number(parts.hour), Number(parts.minute), Number(parts.second)); const next = instant + target - local; if (next === instant) return new Date(instant); instant = next; }
  throw Error("No se pudo determinar el inicio del período.");
}
export function monthlyDueSoon(account: Pick<PaymentStudentAccount, "status" | "nextDueDate">, asOf: string) { const { nextMonthStart } = argentinaMonthBounds(asOf); return account.status === "VENCE_PRONTO" && account.nextDueDate >= asOf && account.nextDueDate < nextMonthStart && account.nextDueDate <= monthlyAttentionThrough(asOf, 5); }
export function monthlyAttentionThrough(asOf: string, days: number) { const date = new Date(asOf + "T12:00:00Z"); date.setUTCDate(date.getUTCDate() + days); const end = new Date(addMonthsToDateKey(asOf.slice(0, 7) + "-01") + "T12:00:00Z"); end.setUTCDate(end.getUTCDate() - 1); return new Date(Math.min(date.getTime(), end.getTime())).toISOString().slice(0, 10); }
export function comparePaymentAccounts(a: PaymentStudentAccount, b: PaymentStudentAccount, asOf: string) { const priority = (item: PaymentStudentAccount) => item.status === "VENCIDA" ? 0 : monthlyDueSoon(item, asOf) ? 1 : item.status === "SIN_CONFIGURAR" || item.status === "SIN_PAGOS" ? 2 : 3; return priority(a) - priority(b) || (a.nextDueDate || "9999-12-31").localeCompare(b.nextDueDate || "9999-12-31") || a.student.localeCompare(b.student, "es"); }

export type MonthlyPendingObligation = { studentId: string; expectedAmount: number; dueDate: string; status: string };
export function monthlyPending(accounts: Pick<PaymentStudentAccount, "studentId" | "monthlyFee" | "nextDueDate">[], obligations: MonthlyPendingObligation[], payments: TraceablePayment[], asOf: string) {
  const { monthStart, nextMonthStart } = argentinaMonthBounds(asOf), ids = new Set(accounts.map(item => item.studentId));
  const recorded = new Map(obligations.filter(item => ids.has(item.studentId)).map(item => [item.studentId, item]));
  const due = [...recorded.values()].filter(item => item.status !== "VOID" && item.dueDate >= monthStart && item.dueDate < nextMonthStart);
  const valid = payments.filter(item => ids.has(item.studentId) && item.billingPeriod === monthStart && item.status === "PAGADO" && item.paidDate);
  const paid = new Map<string, number>(); for (const item of new Map(valid.map(item => [item.id, item])).values()) paid.set(item.studentId, (paid.get(item.studentId) ?? 0) + item.amount);
  const missing = accounts.filter(item => item.monthlyFee > 0 && isDateKey(item.nextDueDate) && item.nextDueDate < nextMonthStart && !recorded.has(item.studentId));
  const knownAmount = Math.round(reconcileMonthlyFinances(valid, due).pendingTotal * 100) / 100;
  return { amount: missing.length ? null : knownAmount, knownAmount, missingCount: missing.length, studentIds: due.filter(item => item.expectedAmount > (paid.get(item.studentId) ?? 0)).map(item => item.studentId) };
}
