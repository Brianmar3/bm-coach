"use client";
import { useEffect } from "react";
import { financialDateKey } from "@/lib/payment-monthly-overview";
export function useFinancialPeriodRefresh(asOf: string, timeZone: string | undefined, enabled: boolean, refresh: () => void) {
  useEffect(() => {
    if (!asOf || !enabled) return;
    const check = () => { if (document.visibilityState === "visible" && financialDateKey(new Date(), timeZone) !== asOf) refresh(); };
    const timer = window.setInterval(check, 30000); window.addEventListener("focus", check); document.addEventListener("visibilitychange", check);
    return () => { window.clearInterval(timer); window.removeEventListener("focus", check); document.removeEventListener("visibilitychange", check); };
  }, [asOf, timeZone, enabled, refresh]);
}
