"use client";

import Image from "next/image";
import { useId, useState } from "react";
import { AREZGES } from "@/lib/platform-brand";
import type { WorkspaceBranding } from "@/lib/workspace-branding";

export function WorkspaceBrandLogo({ branding, cachedSrc, className = "h-10 w-10", compactDefault = false }: { branding: Pick<WorkspaceBranding, "logoMode" | "customLogoUrl" | "accentColor">; cachedSrc?: string; className?: string; compactDefault?: boolean; }) {
  const maskId = useId().replaceAll(":", "");
  const [failedCustomUrl, setFailedCustomUrl] = useState("");
  const [failedDefault, setFailedDefault] = useState(false);

  if (branding.logoMode === "CUSTOM" && branding.customLogoUrl && failedCustomUrl !== branding.customLogoUrl) {
    const source = `/api/workspace/logo/image?source=${encodeURIComponent(branding.customLogoUrl)}`;
    // eslint-disable-next-line @next/next/no-img-element -- The authenticated route streams a private Vercel Blob that changes at runtime.
    return <img src={cachedSrc || source} alt="" className={`${className} shrink-0 object-contain`} onError={() => setFailedCustomUrl(branding.customLogoUrl)} />;
  }

  if (failedDefault) return <span aria-hidden="true" className={`${className} grid shrink-0 place-items-center font-black italic text-[var(--brand-text)]`}>A</span>;

  if (branding.logoMode === "WHITE" || branding.logoMode === "ACCENT") {
    return <svg viewBox="0 0 384 384" aria-hidden="true" className={`${className} shrink-0`} style={{ color: branding.logoMode === "WHITE" ? "var(--foreground)" : branding.accentColor }}>
      <defs>
        <mask id={maskId} maskUnits="userSpaceOnUse" x="0" y="0" width="384" height="384" style={{ maskType: "alpha" }}>
          <image href={AREZGES.monogram} x="0" y="0" width="384" height="384" onError={() => setFailedDefault(true)} />
        </mask>
      </defs>
      <rect width="384" height="384" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>;
  }

  return <Image src={AREZGES.monogram} alt="" width={1024} height={1024} priority unoptimized onError={() => setFailedDefault(true)} className={`${className} shrink-0 object-contain ${compactDefault ? "scale-[0.82]" : ""}`} />;
}
