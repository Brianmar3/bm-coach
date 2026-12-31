export type TourRect = { left: number; top: number; width: number; height: number };
/** All inputs and results use CSS pixels in the layout viewport coordinate system. */
export function positionTour(target: TourRect | null, viewport: TourRect, cardHeight: number, topInset = 12, bottomInset = 12) {
  const margin = 12, gap = 12;
  if (topInset + bottomInset + 120 > viewport.height) { topInset = margin; bottomInset = margin; }
  const width = Math.max(160, Math.min(336, viewport.width - margin * 2));
  const top = viewport.top + topInset, bottom = viewport.top + viewport.height - bottomInset;
  const available = Math.max(64, bottom - top);
  const height = Math.min(Math.max(140, cardHeight), available);
  const left = Math.max(viewport.left + margin, Math.min(target ? target.left + target.width / 2 - width / 2 : viewport.left + (viewport.width - width) / 2, viewport.left + viewport.width - width - margin));
  if (!target) return { left, top: top + Math.max(0, (available - height) / 2), width, maxHeight: available, arrow: null, overlapsTarget: false };
  const belowTop = Math.max(top, target.top + target.height + gap);
  const below = Math.max(0, bottom - belowTop), above = Math.max(0, target.top - gap - top);
  const minimum = Math.min(220, height);
  const useBelow = below >= height || above < height && below >= above;
  const room = useBelow ? below : above;
  if (room >= minimum) {
    const maxHeight = Math.min(available, room);
    return { left, top: useBelow ? belowTop : target.top - gap - Math.min(height, maxHeight), width, maxHeight, arrow: useBelow ? "up" as const : "down" as const, overlapsTarget: false };
  }
  // Very short viewports: keep controls reachable; don't pretend an overlapping target is highlighted.
  return { left, top: Math.max(top, bottom - height), width, maxHeight: available, arrow: null, overlapsTarget: true };
}
