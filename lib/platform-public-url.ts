export const CURRENT_PUBLIC_ORIGIN = "https://app.arezges.com";
export const LEGACY_PUBLIC_ORIGIN = "https://bm-training-app.vercel.app";

/** Shared links from either production host use the official origin. Local and preview links stay local. */
export function platformPublicUrl(pathname: string, base: string | URL = CURRENT_PUBLIC_ORIGIN) {
  const origin = new URL(base).origin;
  return new URL(pathname, origin === LEGACY_PUBLIC_ORIGIN ? CURRENT_PUBLIC_ORIGIN : origin).href;
}
