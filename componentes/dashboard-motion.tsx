"use client";

import { useEffect, useRef, type ReactNode } from "react";
import { dashboardCounterFrame, dashboardWeatherKind } from "@/lib/dashboard-presentation";
import styles from "./trainer-dashboard.module.css";

/** One observer for the dashboard; each card is revealed once per mount. */
export function DashboardMotion({ children }: { children: ReactNode }) {
  const root = useRef<HTMLDivElement>(null);
  useEffect(() => {
    if (!root.current || !('IntersectionObserver' in window)) return;
    const observer = new IntersectionObserver(entries => {
      for (const entry of entries) if (entry.isIntersecting) {
        (entry.target as HTMLElement).dataset.revealed = "true";
        observer.unobserve(entry.target);
      }
    }, { threshold: 0.08 });
    root.current.querySelectorAll('[data-dashboard-reveal]:not([data-revealed])').forEach(card => observer.observe(card));
    return () => observer.disconnect();
  }, [children]);
  return <div ref={root} className={styles.dashboard}>{children}</div>;
}

/** Stable sizing and final accessible value; only the decorative copy ticks. */
export function DashboardCounter({ value }: { value: number }) {
  const visual = useRef<HTMLSpanElement>(null);
  const previous = useRef(0);
  const formatted = value.toLocaleString("es-AR");
  useEffect(() => {
    const element = visual.current;
    if (!element) return;
    const motion = window.matchMedia('(prefers-reduced-motion: reduce)');
    let frame = 0;
    const from = previous.current;
    previous.current = value;
    const finish = () => { cancelAnimationFrame(frame); element.textContent = value.toLocaleString('es-AR'); };
    const start = () => {
      if (motion.matches || document.hidden || from === value) { finish(); return; }
      const started = performance.now();
      const tick = (now: number) => {
        element.textContent = dashboardCounterFrame(from, value, now - started).toLocaleString('es-AR');
        if (now - started < 420) frame = requestAnimationFrame(tick);
      };
      frame = requestAnimationFrame(tick);
    };
    const observer = 'IntersectionObserver' in window ? new IntersectionObserver(entries => {
      if (entries.some(entry => entry.isIntersecting)) { observer?.disconnect(); start(); }
    }) : null;
    if (observer) observer.observe(element); else start();
    motion.addEventListener('change', finish);
    document.addEventListener('visibilitychange', finish);
    return () => { observer?.disconnect(); cancelAnimationFrame(frame); motion.removeEventListener('change', finish); document.removeEventListener('visibilitychange', finish); };
  }, [value]);
  return <span className={styles.counter}><span aria-hidden="true" className={styles.counterSizer}>{formatted}</span><span ref={visual} aria-hidden="true" className={styles.counterVisual}>{formatted}</span><span className="sr-only">{formatted}</span></span>;
}

export function DashboardWeatherIcon({ condition }: { condition: string }) {
  const kind = dashboardWeatherKind(condition);
  const cloudy = ['cloud', 'mixed', 'rain', 'storm', 'snow', 'variable'].includes(kind);
  return <svg className={styles.weatherIcon} data-weather={kind} viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    {['sun', 'mixed'].includes(kind) && <g className={styles.sun}><circle cx="21" cy="20" r="8"/><path d="M21 6v-3m0 34v-3M7 20H4m34 0h-3M11 10l-2-2m24 24-2-2M11 30l-2 2m24-24-2 2"/></g>}
    {cloudy && <path className={styles.cloud} d="M13 34a8 8 0 0 1-1-16 11 11 0 0 1 21-1 8.5 8.5 0 1 1 3 17H13Z" fill="var(--surface)"/>}
    {kind === 'rain' && <g className={styles.rain}><path d="m16 39-2 5m12-5-2 5m12-5-2 5"/></g>}
    {kind === 'storm' && <path className={styles.lightning} d="m26 30-7 10h7l-4 6 12-12h-8l4-4"/>}
    {kind === 'snow' && <g className={styles.rain}><path d="M16 39v6m-3-3h6m12-3v6m-3-3h6"/></g>}
    {kind === 'fog' && <path d="M8 17h32M5 25h35M10 33h28"/>}
    {kind === 'variable' && <circle cx="24" cy="25" r="2"/>}
  </svg>;
}
