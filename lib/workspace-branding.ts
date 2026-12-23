import { AREZGES, platformDisplayName } from "./platform-brand.ts";

export const BM_DEFAULT_ACCENT = "#D7B36D";
export const WORKSPACE_LOGO_MODES = ["DEFAULT", "WHITE", "ACCENT", "CUSTOM"] as const;

export type WorkspaceLogoMode = typeof WORKSPACE_LOGO_MODES[number];
export type WorkspaceSubtitleMode = "DEFAULT" | "CUSTOM" | "HIDDEN";
export type WorkspaceBranding = {
  subtitleMode?: WorkspaceSubtitleMode;
  customSubtitle?: string;
  accentColor: string;
  logoMode: WorkspaceLogoMode;
  customLogoUrl: string;
  displayName: string;
  isPremium: boolean;
  platformFallbackName: string;
};

export const PLATFORM_FALLBACK_NAME = AREZGES.name;

export const DEFAULT_WORKSPACE_BRANDING: WorkspaceBranding = {
  accentColor: BM_DEFAULT_ACCENT,
  logoMode: "DEFAULT",
  customLogoUrl: "",
  displayName: PLATFORM_FALLBACK_NAME,
  isPremium: false,
  platformFallbackName: PLATFORM_FALLBACK_NAME,
};

type BrandingPlan = "FREE" | "STARTER" | "PRO" | "PREMIUM";

const HEX_COLOR = /^#[0-9A-F]{6}$/;
export const MAX_WORKSPACE_NAME_LENGTH = 36;

export function normalizeWorkspaceName(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && name.length <= MAX_WORKSPACE_NAME_LENGTH ? name : null;
}

function normalizeBrandIdentity(value: unknown) {
  if (typeof value !== "string") return null;
  const name = value.trim();
  return name && name.length <= 120 ? name : null;
}

export function normalizeAccentColor(value: unknown) {
  if (typeof value !== "string") return null;
  const normalized = value.trim().toUpperCase();
  return HEX_COLOR.test(normalized) ? normalized : null;
}

export function workspaceAccentColor(value: unknown) {
  return normalizeAccentColor(value) ?? BM_DEFAULT_ACCENT;
}

export function normalizeLogoMode(value: unknown): WorkspaceLogoMode | null {
  return typeof value === "string" && WORKSPACE_LOGO_MODES.includes(value as WorkspaceLogoMode)
    ? value as WorkspaceLogoMode
    : null;
}

export function allowedLogoModes(plan: BrandingPlan) {
  if (plan === "PREMIUM") return WORKSPACE_LOGO_MODES;
  if (plan === "PRO") return WORKSPACE_LOGO_MODES.slice(0, 3);
  return WORKSPACE_LOGO_MODES.slice(0, 2);
}

export function normalizeCustomLogoUrl(value: unknown) {
  if (typeof value !== "string" || !value.trim()) return "";
  try {
    const url = new URL(value.trim());
    return url.protocol === "https:" && url.hostname.endsWith(".blob.vercel-storage.com") ? url.toString() : "";
  } catch {
    return "";
  }
}

export function getWorkspaceBranding(
  data: {
    subtitleMode?: unknown;
    customSubtitle?: unknown;
    accentColor?: unknown;
    logoMode?: unknown;
    customLogoUrl?: unknown;
    businessName?: unknown;
    systemName?: unknown;
    workspaceName?: unknown;
    trainerDisplayName?: unknown;
  } | null | undefined,
  plan: BrandingPlan = "STARTER",
): WorkspaceBranding {
  const isPremium = plan === "PREMIUM";
  const requestedMode = normalizeLogoMode(data?.logoMode) ?? "DEFAULT";
  const customLogoUrl = normalizeCustomLogoUrl(data?.customLogoUrl);
  const logoMode = allowedLogoModes(plan).includes(requestedMode) && (requestedMode !== "CUSTOM" || customLogoUrl)
    ? requestedMode
    : "DEFAULT";
  const systemName = typeof data?.systemName === "string" && !data.systemName.trim() ? PLATFORM_FALLBACK_NAME : normalizeWorkspaceName(data?.systemName);
  // Keep explicit private-logo identities intact; translate only known defaults for display.
  const businessName = normalizeBrandIdentity(data?.businessName);
  const candidateName = isPremium
    ? businessName
      ?? systemName
      ?? normalizeBrandIdentity(data?.workspaceName)
      ?? normalizeBrandIdentity(data?.trainerDisplayName)
      ?? PLATFORM_FALLBACK_NAME
    : PLATFORM_FALLBACK_NAME;
  const displayName = logoMode === "CUSTOM" ? candidateName : platformDisplayName(candidateName);
  return {
    subtitleMode: isPremium ? normalizeSubtitleMode(data?.subtitleMode) ?? "DEFAULT" : "DEFAULT",
    customSubtitle: normalizeCustomSubtitle(data?.customSubtitle) ?? "",
    accentColor: workspaceAccentColor(data?.accentColor),
    logoMode,
    customLogoUrl,
    displayName,
    isPremium,
    platformFallbackName: PLATFORM_FALLBACK_NAME,
  };
}

export const resolveWorkspaceBranding = getWorkspaceBranding;

function channel(hex: string, offset: number) {
  return Number.parseInt(hex.slice(offset, offset + 2), 16);
}

function mix(hex: string, target: number, amount: number) {
  const next = [1, 3, 5].map((offset) => Math.round(channel(hex, offset) * (1 - amount) + target * amount));
  return `#${next.map((value) => value.toString(16).padStart(2, "0")).join("")}`.toUpperCase();
}

function relativeLuminance(hex: string) {
  const linear = [1, 3, 5].map((offset) => {
    const value = channel(hex, offset) / 255;
    return value <= 0.04045 ? value / 12.92 : ((value + 0.055) / 1.055) ** 2.4;
  });
  return linear[0] * 0.2126 + linear[1] * 0.7152 + linear[2] * 0.0722;
}

export function workspaceBrandingVariables(value: unknown) {
  const accent = workspaceAccentColor(value);
  return {
    "--bm-accent": accent,
    "--bm-accent-hover": mix(accent, relativeLuminance(accent) > 0.42 ? 0 : 255, 0.14),
    "--bm-accent-soft": `${accent}24`,
    "--bm-accent-contrast": relativeLuminance(accent) > 0.185 ? "#09090B" : "#FFFFFF",
  };
}

/** Dark onboarding surfaces need readable accents even for very dark workspace colors. */
export function workspaceOnboardingVariables(value: unknown) {
  const variables = workspaceBrandingVariables(value);
  const accent = variables["--bm-accent"];
  let readable = accent;
  for (let amount = 0.05; relativeLuminance(readable) < 0.28 && amount <= 1; amount += 0.05) {
    readable = mix(accent, 255, amount);
  }
  const contrast = relativeLuminance(accent) > 0.179 ? "#09090B" : "#FFFFFF";
  const highlight = mix(accent, 255, 0.06);
  const buttonHighlight = contrast === "#FFFFFF" && relativeLuminance(highlight) > 0.183 ? accent : highlight;
  return { ...variables, "--ob-readable": readable, "--ob-contrast": contrast, "--ob-button-highlight": buttonHighlight };
}

export const MAX_WORKSPACE_SUBTITLE_LENGTH = 50;
export function normalizeSubtitleMode(value: unknown): WorkspaceSubtitleMode | null {
  return value === "DEFAULT" || value === "CUSTOM" || value === "HIDDEN" ? value : null;
}
export function normalizeCustomSubtitle(value: unknown) {
  if (typeof value !== "string" || value.length > MAX_WORKSPACE_SUBTITLE_LENGTH || /[\r\n\x00-\x1f\x7f]/.test(value)) return null;
  return value.trim();
}
export function subtitleSettingsForSave(requested: { subtitleMode?: unknown; customSubtitle?: unknown }, current: { subtitleMode?: unknown; customSubtitle?: unknown } | undefined, premium: boolean): { error: string; status: 400 | 403 } | { subtitleMode: WorkspaceSubtitleMode; customSubtitle: string } {
  const previousMode = normalizeSubtitleMode(current?.subtitleMode) ?? "DEFAULT";
  const previousText = normalizeCustomSubtitle(current?.customSubtitle) ?? "";
  const mode = requested.subtitleMode === undefined ? previousMode : normalizeSubtitleMode(requested.subtitleMode);
  const text = requested.customSubtitle === undefined ? previousText : normalizeCustomSubtitle(requested.customSubtitle);
  if (!mode || text === null || (mode === "CUSTOM" && !text)) return { error: "Ingresá un subtítulo válido de hasta 50 caracteres.", status: 400 } as const;
  if (!premium) {
    if ((mode !== "DEFAULT" && mode !== previousMode) || text !== previousText) return { error: "Personalizar u ocultar el subtítulo requiere PREMIUM.", status: 403 } as const;
    return { subtitleMode: previousMode, customSubtitle: previousText };
  }
  return { subtitleMode: mode, customSubtitle: text };
}
