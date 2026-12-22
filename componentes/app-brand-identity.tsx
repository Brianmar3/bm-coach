import Image from "next/image";
import { AREZGES, platformDisplayName } from "@/lib/platform-brand";
import { WorkspaceBrandLogo } from "@/componentes/workspace-brand-logo";
import type { WorkspaceBranding } from "@/lib/workspace-branding";
import styles from "./app-brand-identity.module.css";

// Shared identity only: each shell retains its own navigation and system insets.
export function AppBrandIdentity({ branding, cachedLogo }: { branding: WorkspaceBranding; cachedLogo?: string }) {
  const name = branding.logoMode === "CUSTOM" ? branding.displayName : platformDisplayName(branding.displayName);
  const official = name === AREZGES.name && branding.logoMode !== "CUSTOM";
  return <span className={styles.identity}>
    {official
      ? <Image src={AREZGES.monogram} alt="" width={1024} height={1024} priority unoptimized className={styles.logo} />
      : <WorkspaceBrandLogo branding={branding} cachedSrc={cachedLogo} className={styles.logo} compactDefault />}
    <span className={styles.copy}>
      <span className={styles.name} title={name}>{name === AREZGES.name ? <>Arez<span className={styles.gold}>GES</span></> : name}</span>
      <span className={styles.subtitle} aria-label="Gestión · Entrenamiento · Seguimiento">
        <span><b>G</b>estión</span><span aria-hidden="true">·</span><span><b>E</b>ntrenamiento</span><span aria-hidden="true">·</span><span><b>S</b>eguimiento</span>
      </span>
    </span>
  </span>;
}
