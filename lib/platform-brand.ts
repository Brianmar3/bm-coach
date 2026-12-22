export const AREZGES = {
  name: "ArezGES",
  subtitle: "GESTIÓN · ENTRENAMIENTO · SEGUIMIENTO",
  horizontal: "/brand/arezges/ArezGES-logo-oscuro.svg",
  horizontalLight: "/brand/arezges/ArezGES-logo-claro.svg",
  monogram: "/brand/arezges/ArezGES-simbolo-transparente.svg",
  icons: {
    small: "/icons/arezges-192.png",
    large: "/icons/arezges-512.png",
    maskable: "/icons/arezges-maskable-512.png",
    apple: "/icons/arezges-apple-180.png",
    badge: "/icons/arezges-badge-96.png",
  },
} as const;

/** Display legacy platform defaults without rewriting stored settings or custom brands. */
export function platformDisplayName(value: string) {
  return /^(bm training|arezhub|aresges)$/i.test(value.trim()) ? AREZGES.name : value;
}
