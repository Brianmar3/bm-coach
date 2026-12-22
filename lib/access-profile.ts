import type { PortalExperience } from "./portal-experience";

export const ACCESS_PROFILE_KEY = "arezges-access-profile";
export const CHANGE_ACCESS_PROFILE = "/?cambiar=1";

export function accessLoginPath(profile: PortalExperience) {
  return profile === "admin" ? "/admin/login" : "/portal/login?mode=student";
}

export function rememberedAccessProfile(): PortalExperience | null {
  try {
    const value = window.localStorage.getItem(ACCESS_PROFILE_KEY);
    return value === "admin" || value === "student" ? value : null;
  } catch {
    return null;
  }
}

export function rememberAccessProfile(profile: PortalExperience) {
  try {
    window.localStorage.setItem(ACCESS_PROFILE_KEY, profile);
  } catch {
    // This preference is optional. Authentication does not read it.
  }
}
