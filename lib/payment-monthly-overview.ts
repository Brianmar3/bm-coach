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
  const exclusions = { unconfigured: 0, missingObligation: 0, invalidAmount: 0, invalidDate: 0 };
  const due: MonthlyPendingObligation[] = [];
  for (const account of new Map(accounts.map(item => [item.studentId, item])).values()) {
    const obligation = recorded.get(account.studentId);
    if (!obligation) {
      if (!Number.isFinite(account.monthlyFee) || account.monthlyFee <= 0 || !isDateKey(account.nextDueDate)) exclusions.unconfigured++;
      else if (account.nextDueDate < nextMonthStart) exclusions.missingObligation++;
      continue;
    }
    if (obligation.status === "VOID") continue;
    if (!isDateKey(obligation.dueDate)) { exclusions.invalidDate++; continue; }
    if (obligation.dueDate < monthStart || obligation.dueDate >= nextMonthStart) continue;
    if (!Number.isFinite(obligation.expectedAmount) || obligation.expectedAmount < 0) { exclusions.invalidAmount++; continue; }
    due.push(obligation);
  }
  const valid = payments.filter(item => ids.has(item.studentId) && item.billingPeriod === monthStart && item.status === "PAGADO" && item.paidDate);
  const paid = new Map<string, number>(); for (const item of new Map(valid.map(item => [item.id, item])).values()) paid.set(item.studentId, (paid.get(item.studentId) ?? 0) + item.amount);
  const missingCount = Object.values(exclusions).reduce((sum, count) => sum + count, 0);
  const knownAmount = Math.round(reconcileMonthlyFinances(valid, due).pendingTotal * 100) / 100;
  // Zero is known only when there are calculable obligations, or no excluded accounts.
  return { amount: missingCount && !due.length ? null : knownAmount, knownAmount, missingCount, exclusions, studentIds: due.filter(item => item.expectedAmount > (paid.get(item.studentId) ?? 0)).map(item => item.studentId) };
}

/** Estimate from the current configured installment; never creates or rolls forward debt. */
export function currentMonthlyEstimate(accounts: Pick<PaymentStudentAccount, "studentId" | "monthlyFee" | "nextDueDate">[], payments: (TraceablePayment & { dueDate?: string })[], asOf: string) {
  const { monthStart, nextMonthStart } = argentinaMonthBounds(asOf);
  const uniqueAccounts = [...new Map(accounts.map(account => [account.studentId, account])).values()];
  const valid = [...new Map(payments.filter(payment => payment.status === "PAGADO" && payment.paidDate).map(payment => [payment.id, payment])).values()];
  let knownAmount = 0, missingCount = 0, configuredCount = 0;
  const studentIds: string[] = [];
  for (const account of uniqueAccounts) {
    if (!Number.isFinite(account.monthlyFee) || account.monthlyFee <= 0 || !isDateKey(account.nextDueDate)) { missingCount++; continue; }
    configuredCount++;
    if (account.nextDueDate < monthStart || account.nextDueDate >= nextMonthStart) continue;
    const paid = valid.filter(payment => payment.studentId === account.studentId && (payment.dueDate ? payment.dueDate === account.nextDueDate : payment.billingPeriod === monthStart)).reduce((sum, payment) => sum + payment.amount, 0);
    const balance = Math.max(0, account.monthlyFee - paid);
    knownAmount += balance;
    if (balance > 0) studentIds.push(account.studentId);
  }
  knownAmount = Math.round(knownAmount * 100) / 100;
  return { amount: missingCount && !configuredCount ? null : knownAmount, knownAmount, missingCount, studentIds };
}
