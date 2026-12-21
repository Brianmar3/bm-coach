export const AREZHUB = {
  name: "ArezHub",
  subtitle: "Gestión, entrenamiento y seguimiento",
  horizontal: "/brand/arezhub-horizontal.png",
  monogram: "/brand/arezhub-ah.png",
  icons: {
    small: "/icons/arezhub-192.png",
    large: "/icons/arezhub-512.png",
    maskable: "/icons/arezhub-maskable-512.png",
    apple: "/icons/arezhub-apple-180.png",
  },
} as const;

/** Resolves persisted defaults for display without migrating workspace records. */
export function platformDisplayName(value: string) {
  return /^bm training$/i.test(value.trim()) ? AREZHUB.name : value;
}
