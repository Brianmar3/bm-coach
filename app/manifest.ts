import { AREZHUB } from "@/lib/platform-brand";
import type { MetadataRoute } from "next";

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: AREZHUB.name,
    short_name: AREZHUB.name,
    description: AREZHUB.subtitle,
    id: "/admin",
    start_url: "/dashboard",
    scope: "/",
    display: "standalone",
    display_override: ["standalone"],
    background_color: "#000000",
    theme_color: "#000000",
    icons: [
      {
        src: AREZHUB.icons.small,
        sizes: "192x192",
        type: "image/png",
        purpose: "any",
      },
      {
        src: AREZHUB.icons.large,
        sizes: "512x512",
        type: "image/png",
        purpose: "any",
      },
      {
        src: AREZHUB.icons.maskable,
        sizes: "512x512",
        type: "image/png",
        purpose: "maskable",
      },
    ],
  };
}
