import { PlatformWordmark } from "./platform-wordmark";
import { AREZGES, platformDisplayName } from "@/lib/platform-brand";
import { WorkspaceBrandLogo } from "@/componentes/workspace-brand-logo";
import type { WorkspaceBranding } from "@/lib/workspace-branding";
import styles from "./app-brand-identity.module.css";

// Shared identity only: each shell retains its own navigation and system insets.
export function AppBrandIdentity({ branding, cachedLogo }: { branding: WorkspaceBranding; cachedLogo?: string }) {
  const name = branding.displayName === branding.platformFallbackName ? platformDisplayName(branding.displayName) : branding.displayName;
  if (name === AREZGES.name && branding.logoMode === "DEFAULT") {
    return <span className={styles.wordmark}>
      <PlatformWordmark />
    </span>;
  }
  return <span className={styles.identity}>
    <WorkspaceBrandLogo branding={branding} cachedSrc={cachedLogo} className={styles.logo} compactDefault />
    <span className={styles.copy}>
      <span className={styles.name} title={name}>{name}</span>
      <span className={styles.subtitle} title={AREZGES.subtitle}>{AREZGES.subtitle}</span>
    </span>
  </span>;
}
