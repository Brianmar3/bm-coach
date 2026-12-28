"use client";
import { useCallback, useEffect, useRef, useState, type PointerEvent as ReactPointerEvent, type RefObject } from "react";
import type { DashboardSectionId } from "@/lib/dashboard-layout";

/** Bounded reorder only: no edge paging, autoscroll or animation loop. */
export function useDashboardLayoutDrag(root: RefObject<HTMLElement | null>, enabled: boolean, onDrop: (source: DashboardSectionId, target: DashboardSectionId) => void) {
  const current = useRef<{ id: DashboardSectionId; pointerId: number; handle: HTMLElement; timer: number; active: boolean; dispose: () => void } | null>(null);
  const callback = useRef(onDrop);
  const [dragging, setDragging] = useState<DashboardSectionId | null>(null);
  const [target, setTarget] = useState<DashboardSectionId | null>(null);
  useEffect(() => { callback.current = onDrop; }, [onDrop]);
  const cancel = useCallback(() => {
    const gesture = current.current; current.current = null;
    if (gesture) {
      window.clearTimeout(gesture.timer); gesture.dispose();
      try { if (gesture.handle.hasPointerCapture(gesture.pointerId)) gesture.handle.releasePointerCapture(gesture.pointerId); } catch { /* Detached handle: cleanup still completes. */ }
    }
    setDragging(null); setTarget(null);
  }, []);
  useEffect(() => () => cancel(), [enabled, cancel]);
  function start(event: ReactPointerEvent<HTMLButtonElement>, id: DashboardSectionId) {
    if (!enabled || !event.isPrimary || event.button !== 0) return;
    cancel(); event.preventDefault();
    const handle = event.currentTarget, startX = event.clientX, startY = event.clientY;
    const gesture = { id, pointerId: event.pointerId, handle, timer: 0, active: false, dispose: () => {} };
    current.current = gesture;
    try { handle.setPointerCapture(event.pointerId); } catch { cancel(); return; }
    const findTarget = (x: number, y: number) => {
      const row = document.elementFromPoint(x, y)?.closest<HTMLElement>("[data-dashboard-section]");
      return row && root.current?.contains(row) ? row.dataset.dashboardSection as DashboardSectionId : null;
    };
    const move = (native: PointerEvent) => {
      if (current.current !== gesture || native.pointerId !== gesture.pointerId) return;
      if (!gesture.active) { if (Math.hypot(native.clientX - startX, native.clientY - startY) > 8) cancel(); return; }
      native.preventDefault(); setTarget(findTarget(native.clientX, native.clientY));
    };
    const finish = (native: PointerEvent) => {
      if (current.current !== gesture || native.pointerId !== gesture.pointerId) return;
      const destination = gesture.active ? findTarget(native.clientX, native.clientY) : null;
      cancel(); if (destination && destination !== id) callback.current(id, destination);
    };
    const lost = (native: PointerEvent) => { if (native.pointerId === gesture.pointerId) cancel(); };
    const hidden = () => { if (document.visibilityState !== "visible") cancel(); };
    const escape = (native: KeyboardEvent) => { if (native.key === "Escape") { native.preventDefault(); native.stopImmediatePropagation(); cancel(); } };
    gesture.dispose = () => {
      window.removeEventListener("pointermove", move, true); window.removeEventListener("pointerup", finish, true);
      window.removeEventListener("pointercancel", lost, true); window.removeEventListener("blur", cancel); window.removeEventListener("pagehide", cancel);
      handle.removeEventListener("lostpointercapture", lost); document.removeEventListener("visibilitychange", hidden); document.removeEventListener("keydown", escape, true);
    };
    window.addEventListener("pointermove", move, { capture: true, passive: false }); window.addEventListener("pointerup", finish, true); window.addEventListener("pointercancel", lost, true);
    window.addEventListener("blur", cancel); window.addEventListener("pagehide", cancel); handle.addEventListener("lostpointercapture", lost);
    document.addEventListener("visibilitychange", hidden); document.addEventListener("keydown", escape, true);
    const activate = () => { if (current.current === gesture) { gesture.timer = 0; gesture.active = true; setDragging(id); setTarget(id); } };
    if (event.pointerType === "mouse") activate(); else gesture.timer = window.setTimeout(activate, 350);
  }
  return { dragging, target, start, cancel };
}
