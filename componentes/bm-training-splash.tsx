"use client";

import { AREZGES } from "@/lib/platform-brand";
import { AREZGES_STARTUP_SYMBOL } from "@/lib/startup-art";
import { useEffect, useRef } from "react";

/** One presentation per document boot, shared by trainer and student layouts. */
export function BmTrainingSplash() {
 const splash = useRef<HTMLDivElement>(null);
 useEffect(() => {
  const root = document.documentElement;
  const finish = () => { root.dataset.bmSplashFinished = "true"; };
  if (root.dataset.bmSplashFinished === "true") return;
  if (matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
  const element = splash.current;
  const animation = element?.getAnimations().find(item => "animationName" in item && item.animationName === "bm-splash-exit");
  if (animation?.playState === "finished") { finish(); return; }
  // CSS and the head bootstrap own the sequence; this is only a cleanup fallback.
  const timer = setTimeout(finish, 1200);
  const ended = (event: AnimationEvent) => { if (event.target === element && event.animationName === "bm-splash-exit") finish(); };
  element?.addEventListener("animationend", ended);
  return () => { clearTimeout(timer); element?.removeEventListener("animationend", ended); };
 }, []);
 return <div ref={splash} role="status" aria-label={`Cargando ${AREZGES.name}`} className="bm-app-splash">
  <div className="bm-app-splash-stage">
   <svg className="bm-splash-art" viewBox="0 0 1024 1024" aria-hidden="true">
    <defs>
     <mask id="bm-splash-alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="1024" height="1024" style={{ maskType: "alpha" }}><image href={AREZGES_STARTUP_SYMBOL} width="1024" height="1024" /></mask>
     <linearGradient id="bm-splash-metal"><stop stopColor="#fff1b8" stopOpacity="0" /><stop offset=".46" stopColor="#fff1b8" stopOpacity="0" /><stop offset=".5" stopColor="#fff9df" stopOpacity=".65" /><stop offset=".54" stopColor="#fff1b8" stopOpacity="0" /><stop offset="1" stopColor="#fff1b8" stopOpacity="0" /></linearGradient>
    </defs>
    <g className="bm-splash-symbol"><image href={AREZGES_STARTUP_SYMBOL} width="1024" height="1024" /></g>
    <g mask="url(#bm-splash-alpha)"><rect className="bm-splash-metal" x="-1024" width="1024" height="1024" fill="url(#bm-splash-metal)" /></g>
   </svg>
  </div>
 </div>;
}
