/** Current public origin. Native/PWA origin changes require a coordinated release. */
export const CURRENT_PUBLIC_ORIGIN = "https://bm-training-app.vercel.app";

/** Call sites pass their request/configured base, preserving existing local and preview links. */
export function platformPublicUrl(pathname: string, base: string | URL = CURRENT_PUBLIC_ORIGIN) {
  return new URL(pathname, base).toString();
}
