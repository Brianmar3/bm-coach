import type { ReactNode } from "react";
import styles from "./trainer-module-header.module.css";

/** Presentation only. Navigation, actions and state stay with each trainer module. */
export function TrainerModuleHeader({ title, description, action, leading, headingId, level = 1, followedByNavigation = false, className = "" }: {
  title: string; description?: string; action?: ReactNode; leading?: ReactNode; headingId?: string; level?: 1 | 2; followedByNavigation?: boolean; className?: string;
}) {
  const Heading = level === 2 ? "h2" : "h1";
  return <header className={`${styles.header} ${followedByNavigation ? styles.withNavigation : ""} ${className}`}>
    {leading && <div className={styles.leading}>{leading}</div>}
    <div className={styles.copy}><Heading id={headingId}>{title}</Heading>{description && <p>{description}</p>}</div>
    {action && <div className={`${styles.actions} admin-module-action`}>{action}</div>}
  </header>;
}
