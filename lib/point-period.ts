import { argentinaDateKey, argentinaDateTimeBoundary, argentinaMonthBounds, isDateKey } from "./payment-dates.ts";

export type PointRankingPeriod = "month" | "30d" | "total";

export function isPointMonthKey(value: string, reference = new Date()) {
  return /^\d{4}-(0[1-9]|1[0-2])$/.test(value) && isDateKey(`${value}-01`) && value <= argentinaDateKey(reference).slice(0, 7);
}

export function pointMonthBounds(month: string) {
  if (!/^\d{4}-(0[1-9]|1[0-2])$/.test(month) || !isDateKey(`${month}-01`)) throw new Error("Mes inválido.");
  const { monthStart, nextMonthStart } = argentinaMonthBounds(`${month}-01`);
  return { from: argentinaDateTimeBoundary(monthStart), end: argentinaDateTimeBoundary(nextMonthStart) };
}

export function shiftPointMonth(month: string, offset: number) {
  const [year, number] = month.split("-").map(Number);
  return new Date(Date.UTC(year, number - 1 + offset, 1)).toISOString().slice(0, 7);
}

export function pointPeriodStart(period: PointRankingPeriod, reference = new Date()) {
  if (period === "total") return null;
  const todayKey = argentinaDateKey(reference);
  if (period === "30d") return new Date(argentinaDateTimeBoundary(todayKey).getTime() - 29 * 86400000);
  const { monthStart } = argentinaMonthBounds(todayKey);
  return argentinaDateTimeBoundary(monthStart);
}
