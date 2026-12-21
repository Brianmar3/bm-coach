import { AREZGES } from "@/lib/platform-brand";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: AREZGES.name,
    short_name: AREZGES.name,
    description: AREZGES.subtitle,
    id: "/admin",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    display_override: ["standalone"],
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      {
        src: AREZGES.icons.small,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: AREZGES.icons.large,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: AREZGES.icons.maskable,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
