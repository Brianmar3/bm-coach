"use client";
import { useEffect, useState } from "react";
import { parseDashboardLayout, type DashboardLayout } from "@/lib/dashboard-layout";

export function useDashboardLayout() {
  const [layout, setLayout] = useState<DashboardLayout | null>(null);
  const [ready, setReady] = useState(false);
  useEffect(() => {
    let controller: AbortController | null = null;
    async function refresh() {
      controller?.abort();
      const request = new AbortController(); controller = request;
      try {
        const response = await fetch("/api/admin/dashboard-layout", { cache: "no-store", signal: request.signal });
        if (!response.ok) throw Error();
        const data = await response.json();
        if (!request.signal.aborted) setLayout(data.canCustomize === true ? parseDashboardLayout(data.effectiveLayout) : null);
      } catch { if (!request.signal.aborted) setLayout(null); }
      finally { if (!request.signal.aborted) setReady(true); }
    }
    const onVisible = () => { if (document.visibilityState === "visible") void refresh(); };
    void refresh(); window.addEventListener("focus", refresh); document.addEventListener("visibilitychange", onVisible);
    return () => { controller?.abort(); window.removeEventListener("focus", refresh); document.removeEventListener("visibilitychange", onVisible); };
  }, []);
  return { layout, ready };
}
