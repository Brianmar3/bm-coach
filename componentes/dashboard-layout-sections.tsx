import { Fragment, type ReactNode } from "react";
import type { DashboardLayout, DashboardSectionId } from "@/lib/dashboard-layout";
import styles from "./trainer-dashboard.module.css";

/** Fragments intentionally avoid empty grid cells when a gated card returns null. */
export function DashboardLayoutSections({ layout, cards }: { layout: DashboardLayout; cards: Record<DashboardSectionId, ReactNode> }) {
  const visible = layout.sections.filter(section => section.visible);
  if (!visible.length) return null;
  return <div className={styles.customLayout}>{visible.map(section => <Fragment key={section.id}>{cards[section.id]}</Fragment>)}</div>;
}
