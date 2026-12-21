import { AREZGES } from "@/lib/platform-brand";
import type { Metadata } from "next";

export const metadata: Metadata = {
  title: {
    default: AREZGES.name,
    template: "%s",
  },
  description: AREZGES.subtitle,
  manifest: "/portal/manifest.webmanifest",
  applicationName: AREZGES.name,
  appleWebApp: {
    capable: true,
    title: AREZGES.name,
    statusBarStyle: "black-translucent",
  },
  icons: {
    icon: [
      { url: AREZGES.icons.small, type: "image/png", sizes: "192x192" },
      { url: AREZGES.icons.large, type: "image/png", sizes: "512x512" },
    ],
    apple: [
      { url: AREZGES.icons.apple, type: "image/png", sizes: "180x180" },
    ],
  },
};

export default function PortalLayout({ children }: Readonly<{ children: React.ReactNode }>) {
  return children;
}
