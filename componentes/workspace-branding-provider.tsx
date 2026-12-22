"use client";

import { createContext, useContext, useEffect, useState, type CSSProperties, type ReactNode } from "react";
import { useBrowserStore } from "@/lib/browser-store";
import { DEFAULT_WORKSPACE_BRANDING, getWorkspaceBranding, workspaceBrandingVariables, type WorkspaceBranding } from "@/lib/workspace-branding";
import type { CoachSettings } from "@/types/gestion";

export const WORKSPACE_BRANDING_EVENT = "bm:workspace-branding-updated";
type BrandingChange = { settings: CoachSettings } | { branding: WorkspaceBranding };

export function publishWorkspaceBranding(change: BrandingChange) {
  window.dispatchEvent(new CustomEvent(WORKSPACE_BRANDING_EVENT, { detail: change }));
}
const WorkspaceBrandingContext = createContext<WorkspaceBranding>(DEFAULT_WORKSPACE_BRANDING);

export function useWorkspaceBranding() {
  return useContext(WorkspaceBrandingContext);
}

export function WorkspaceBrandingValueProvider({ branding, children }: { branding: WorkspaceBranding; children: ReactNode }) {
  return <WorkspaceBrandingContext.Provider value={branding}>{children}</WorkspaceBrandingContext.Provider>;
}

function clientWorkspaceBranding(settings: Partial<CoachSettings> | undefined, plan: CoachSettings["brandingPlan"]) {
  const configuredName = settings?.systemName?.trim();
  return getWorkspaceBranding({
    ...settings,
    businessName: configuredName,
    systemName: configuredName,
    trainerDisplayName: settings?.coachName,
  }, plan);
}

export function WorkspaceBrandingProvider({ children }: { children: ReactNode }) {
  const { items } = useBrowserStore<CoachSettings>("bm-coach-settings", []);
  const [updatedBranding, setUpdatedBranding] = useState<WorkspaceBranding | null>(null);
  const plan = items[0]?.brandingPlan ?? "STARTER";
  const branding = updatedBranding ?? clientWorkspaceBranding(items[0], plan);

  useEffect(() => {
    const update = (event: Event) => {
      const change = (event as CustomEvent<BrandingChange>).detail;
      setUpdatedBranding("branding" in change
        ? change.branding
        : clientWorkspaceBranding(change.settings, change.settings.brandingPlan ?? plan));
    };
    window.addEventListener(WORKSPACE_BRANDING_EVENT, update);
    return () => window.removeEventListener(WORKSPACE_BRANDING_EVENT, update);
  }, [plan]);

  return <WorkspaceBrandingContext.Provider value={branding}><div className="workspace-brand min-h-full" style={workspaceBrandingVariables(branding.accentColor) as CSSProperties}>{children}</div></WorkspaceBrandingContext.Provider>;
}
