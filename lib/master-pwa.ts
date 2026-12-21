import { AREZGES } from "@/lib/platform-brand";
import type { Metadata } from "next";

/** Advertise the same install identity before login and after /master redirects to /platform. */
export const masterPwaMetadata: Metadata = {
  title: `${AREZGES.name} Master`,
  applicationName: `${AREZGES.name} Master`,
  description: "Administración de la plataforma ArezGES",
  manifest: "/master/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: `${AREZGES.name} Master`,
    statusBarStyle: "black-translucent",
  },
};
