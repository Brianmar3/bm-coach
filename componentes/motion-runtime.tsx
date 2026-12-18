"use client";
import { MOTION } from "@/lib/motion";
import { useEffect } from "react";
import { usePathname } from "next/navigation";
/** Presentation only: never remounts content or changes focus, scroll or layout. */
export function MotionRuntime() {
 const pathname = usePathname();
 useEffect(() => {
  const preference = matchMedia("(prefers-reduced-motion: reduce)");
  const animations = new Set<Animation>();
  const entered = new WeakSet<Element>();
  const lists = new Set<string>();
  const animate = (element: Element, delay = 0) => {
   if (preference.matches || entered.has(element) || !element.getClientRects().length) return;
   entered.add(element);
   // Opacity preserves containing blocks for fixed controls and touch drag previews.
   const animation = element.animate([{ opacity: .35 }, { opacity: 1 }], { duration: MOTION.normal, delay, easing: MOTION.easing });
   animations.add(animation);
   animation.onfinish = () => animations.delete(animation);
  };
  const scan = () => {
   document.querySelectorAll(".admin-page, [role='dialog'], [role='alertdialog']").forEach(element => animate(element));
   document.querySelectorAll("[data-motion-list], .attendance-roster").forEach(list => {
    const identity = list.getAttribute("data-motion-list") || "attendance-roster";
    if (lists.has(identity) || !list.children.length) return;
    lists.add(identity);
    Array.from(list.children).slice(0, 8).forEach((child, index) => animate(child, index * 15));
   });
  };
  let frame = 0;
  const schedule = () => { if (!frame) frame = requestAnimationFrame(() => { frame = 0; scan(); }); };
  const observer = new MutationObserver(schedule);
  observer.observe(document.getElementById("bm-app-root") ?? document.body, { childList: true, subtree: true });
  const reduce = () => { if (preference.matches) animations.forEach(animation => animation.cancel()); };
  preference.addEventListener("change", reduce);
  schedule();
  return () => { observer.disconnect(); cancelAnimationFrame(frame); preference.removeEventListener("change", reduce); animations.forEach(animation => animation.cancel()); };
 }, [pathname]);
 return null;
}
