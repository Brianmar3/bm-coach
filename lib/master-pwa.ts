import { AREZHUB } from "@/lib/platform-brand";
import type { Metadata } from "next";

/** Advertise the same install identity before login and after /master redirects to /platform. */
export const masterPwaMetadata: Metadata = {
  title: `${AREZHUB.name} Master`,
  applicationName: `${AREZHUB.name} Master`,
  description: "Administración de la plataforma ArezHub",
  manifest: "/master/manifest.webmanifest",
  appleWebApp: {
    capable: true,
    title: `${AREZHUB.name} Master`,
    statusBarStyle: "black-translucent",
  },
};
