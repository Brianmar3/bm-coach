import { CURRENT_PUBLIC_ORIGIN } from "@/lib/platform-public-url";
import { AREZGES } from "@/lib/platform-brand";
import { STARTUP_BOOTSTRAP } from "@/lib/startup-bootstrap";
import type { Metadata } from "next";
import { AppFrame } from "@/componentes/app-frame";
import { BmTrainingSplash } from "@/componentes/bm-training-splash";
import { PwaServiceWorkerRegistration } from "@/componentes/pwa-service-worker-registration";
import { NativePushNavigation } from "@/componentes/native-push-navigation";
import { AppearanceRuntime } from "@/componentes/appearance-runtime";
import { MotionRuntime } from "@/componentes/motion-runtime";
import "./globals.css";
import "./motion.css";
import "./splash.css";

export const metadata: Metadata = {
  metadataBase: new URL(CURRENT_PUBLIC_ORIGIN),
  openGraph: { title: AREZGES.name, description: AREZGES.subtitle, siteName: AREZGES.name, locale: "es_AR", type: "website", images: [{ url: AREZGES.icons.large, width: 512, height: 512, alt: AREZGES.name }] },
  title: AREZGES.name,
  description: AREZGES.subtitle,
  applicationName: AREZGES.name,
  manifest: "/manifest.webmanifest",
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

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="es" className="h-full" data-theme="dark" data-appearance="dark" suppressHydrationWarning>
      <head><script dangerouslySetInnerHTML={{ __html: STARTUP_BOOTSTRAP }} /><script dangerouslySetInnerHTML={{ __html: `try{var p=localStorage.getItem("bm-appearance-v1");p=p==="light"||p==="system"?p:"dark";var d=p==="system"?(matchMedia("(prefers-color-scheme: dark)").matches?"dark":"light"):p;document.documentElement.dataset.appearance=p;document.documentElement.dataset.theme=d;document.documentElement.style.colorScheme=d}catch(e){document.documentElement.dataset.theme="dark"}` }} /></head>
      <body className="min-h-full">
        <AppearanceRuntime />
        <MotionRuntime />
        <PwaServiceWorkerRegistration />
        <NativePushNavigation />
        <BmTrainingSplash />
        <div id="bm-app-root">
          <AppFrame>{children}</AppFrame>
        </div>
      </body>
    </html>
  );
}
