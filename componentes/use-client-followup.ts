"use client";
import { useEffect, useState } from "react";
import type { Student } from "@/types/gestion";
import type { ClientFollowup } from "@/lib/client-management";

export function useClientFollowup(items: Student[], ready: boolean) {
  const [data, setData] = useState<ClientFollowup | null>(null), [error, setError] = useState(""), [pending, setPending] = useState(true), [reload, setReload] = useState(0);
  useEffect(() => {
    if (!ready) return;
    let controller: AbortController | undefined;
    function refresh() {
      controller?.abort(); const request = new AbortController(); controller = request;
      setPending(true); setError("");
      fetch("/api/admin/client-followup", { cache: "no-store", signal: request.signal }).then(async response => {
        if (!response.ok) throw Error("No se pudo actualizar el seguimiento."); return response.json() as Promise<ClientFollowup>;
      }).then(result => { if (!request.signal.aborted) setData(result); })
        .catch(() => { if (!request.signal.aborted) { setData(null); setError("No se pudieron actualizar los indicadores de seguimiento."); } })
        .finally(() => { if (!request.signal.aborted) setPending(false); });
    }
    refresh(); window.addEventListener("focus", refresh);
    return () => { controller?.abort(); window.removeEventListener("focus", refresh); };
  }, [items, ready, reload]);
  return { data: pending ? null : data, pending, error, retry: () => setReload(value => value + 1) };
}
