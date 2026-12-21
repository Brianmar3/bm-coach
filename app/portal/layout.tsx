import { AREZHUB } from "@/lib/platform-brand";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: AREZHUB.name,
    template: "%s",
  },
  description: AREZHUB.subtitle,
  manifest: "/portal/manifest.webmanifest",
  applicationName: AREZHUB.name,
  appleWebApp: {
    capable: true,
    title: AREZHUB.name,
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: AREZHUB.icons.small, type: "image/png", sizes: "192x192" },
      { url: AREZHUB.icons.large, type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: AREZHUB.icons.apple, type: "image/png", sizes: "180x180" },
    ],
  },
};

export default function PortalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
