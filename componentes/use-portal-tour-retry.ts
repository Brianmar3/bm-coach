"use client";
import { useEffect } from "react";
import { isPortalTourRunning } from "@/lib/portal-tour";

/** Reuse the screen's read loader on an explicit retry; never replay a form or mutation. */
export function usePortalTourRetry(reload: () => void) {
  useEffect(() => {
    const retry = () => { if (isPortalTourRunning()) reload(); };
    window.addEventListener("arez:tour:retry", retry);
    return () => window.removeEventListener("arez:tour:retry", retry);
  }, [reload]);
}
