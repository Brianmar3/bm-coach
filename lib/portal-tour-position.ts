export type TourRect = { left: number; top: number; width: number; height: number };
export function positionTour(target: TourRect | null, viewport: TourRect, cardHeight: number, topInset = 12, bottomInset = 12) {
  if (topInset + bottomInset + 96 > viewport.height) { topInset = 12; bottomInset = 12; }
  const margin = Math.min(12, viewport.width / 10);
  const width = Math.min(360, viewport.width - margin * 2);
  const top = viewport.top + topInset;
  const bottom = viewport.top + viewport.height - bottomInset;
  const height = Math.min(cardHeight, Math.max(100, bottom - top));
  const left = Math.max(viewport.left + margin, Math.min(target ? target.left + target.width / 2 - width / 2 : viewport.left + (viewport.width - width) / 2, viewport.left + viewport.width - width - margin));
  if (!target) return { left, top: top + Math.max(0, (bottom - top - height) / 2), width, maxHeight: bottom - top, arrow: null };
  const below = Math.max(top, target.top + target.height + 14);
  const above = target.top - height - 14;
  const fitsBelow = below + height <= bottom;
  const fitsAbove = above >= top;
  return { left, top: fitsBelow ? below : fitsAbove ? above : Math.max(top, bottom - height), width, maxHeight: bottom - top, arrow: fitsBelow ? "up" as const : fitsAbove ? "down" as const : null };
}
