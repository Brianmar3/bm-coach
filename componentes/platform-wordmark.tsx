import Image from "next/image";
import { AREZGES } from "@/lib/platform-brand";
import styles from "./platform-wordmark.module.css";

/** Theme variants supplied by the official brand kit; no filters or recoloring. */
export function PlatformWordmark({ className = "", darkSurface = false }: { className?: string; darkSurface?: boolean }) {
  return <span className={`${styles.wordmark} ${darkSurface ? styles.darkSurface : ""} ${className}`}>
    <Image className={styles.dark} src={AREZGES.horizontal} alt={`${AREZGES.name} — ${AREZGES.subtitle}`} width={1600} height={454} priority unoptimized />
    <Image className={styles.light} src={AREZGES.horizontalLight} alt={`${AREZGES.name} — ${AREZGES.subtitle}`} width={1600} height={454} priority unoptimized />
  </span>;
}
