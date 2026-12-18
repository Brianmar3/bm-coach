import type { ReactNode } from "react";
/** Keeps the exact value accessible; only its visual update receives feedback. */
export function MotionValue({ value }: { value: ReactNode }) {
 return <span key={String(value)} className="bm-motion-value">{value}</span>;
}
