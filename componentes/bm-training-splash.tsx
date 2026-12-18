"use client";

import { useEffect, useRef } from "react";

/** One presentation per document boot, shared by trainer and student layouts. */
export function BmTrainingSplash() {
 const splash = useRef<HTMLDivElement>(null);
 useEffect(() => {
  const root = document.documentElement;
  const logo = new window.Image();
  let disposed = false;
  let timer: ReturnType<typeof setTimeout> | undefined;
  let started = false;
  const finish = () => { root.dataset.bmSplashFinished = "true"; };
  const start = () => {
   if (disposed || started || document.hidden) return;
   started = true;
   root.dataset.bmSplashStarted = "true";
   if (matchMedia("(prefers-reduced-motion: reduce)").matches) { finish(); return; }
   // A safety fallback only; the CSS animationend normally releases the overlay.
   timer = setTimeout(finish, 1200);
  };
  const visible = () => { if (logo.complete) start(); };
  logo.onload = start;
  logo.onerror = finish;
  logo.src = "/bm-training-full-logo-transparent.png";
  if (logo.complete && logo.naturalWidth) start();
  document.addEventListener("visibilitychange", visible);
  const element = splash.current;
  const ended = (event: AnimationEvent) => { if (event.target === element && event.animationName === "bm-splash-exit") finish(); };
  element?.addEventListener("animationend", ended);
  return () => { disposed = true; clearTimeout(timer); document.removeEventListener("visibilitychange", visible); element?.removeEventListener("animationend", ended); };
 }, []);
 return <div ref={splash} role="status" aria-label="Cargando BM Training" className="bm-app-splash">
  <div className="bm-app-splash-stage">
   <svg className="bm-splash-art" viewBox="0 0 1238 792" aria-hidden="true">
    <defs>
     <clipPath id="bm-splash-symbol-clip"><rect width="1238" height="560" /></clipPath>
     <clipPath id="bm-splash-training-clip"><rect y="560" width="1238" height="232" /></clipPath>
     <mask id="bm-splash-alpha" maskUnits="userSpaceOnUse" x="0" y="0" width="1238" height="792" style={{ maskType: "alpha" }}><image href="/bm-training-full-logo-transparent.png" width="1238" height="792" /></mask>
     <linearGradient id="bm-splash-metal"><stop stopColor="#fff1b8" stopOpacity="0" /><stop offset=".46" stopColor="#fff1b8" stopOpacity="0" /><stop offset=".5" stopColor="#fff9df" stopOpacity=".65" /><stop offset=".54" stopColor="#fff1b8" stopOpacity="0" /><stop offset="1" stopColor="#fff1b8" stopOpacity="0" /></linearGradient>
    </defs>
    <g clipPath="url(#bm-splash-symbol-clip)"><g className="bm-splash-symbol"><image href="/bm-training-full-logo-transparent.png" width="1238" height="792" /></g></g>
    <g className="bm-splash-training" clipPath="url(#bm-splash-training-clip)"><image href="/bm-training-full-logo-transparent.png" width="1238" height="792" /></g>
    <g mask="url(#bm-splash-alpha)"><rect className="bm-splash-metal" x="-1238" width="1238" height="792" fill="url(#bm-splash-metal)" /></g>
   </svg>
  </div>
 </div>;
}
