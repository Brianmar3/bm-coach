"use client";
import { useEffect, useId, useRef, useState, type ReactNode } from "react";

export function SearchWithFilters({ search, activeCount, children, className = "", floating = false }: { search: ReactNode; activeCount: number; children: ReactNode; className?: string; floating?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const toggle = useRef<HTMLButtonElement>(null);
  const field = useRef<HTMLDivElement>(null);
  const [panelPosition, setPanelPosition] = useState<React.CSSProperties>();
  const lastFocused = useRef<HTMLElement | null>(null);
  useEffect(() => { if (open && document.activeElement === document.body && lastFocused.current?.matches(":disabled")) toggle.current?.focus(); });
  useEffect(() => {
    if (!open || !floating) return;
    const position = () => {
      const rect = field.current?.getBoundingClientRect();
      if (!rect) return;
      const availableBelow = window.innerHeight - rect.bottom - 8;
      const above = availableBelow < 190 && rect.top > availableBelow;
      const height = Math.min(220, Math.max(80, above ? rect.top - 12 : availableBelow));
      setPanelPosition({ position: "fixed", top: above ? Math.max(8, rect.top - height - 4) : rect.bottom + 4,
        left: Math.max(8, rect.right - Math.min(240, rect.width)), width: Math.min(240, rect.width), maxHeight: height, zIndex: 150 });
    };
    position();
    window.addEventListener("scroll", position, true);
    window.addEventListener("resize", position);
    return () => { window.removeEventListener("scroll", position, true); window.removeEventListener("resize", position); };
  }, [open, floating]);
  return <div className={`search-with-filters ${className}`} data-escape-first={open || undefined} onClick={event => { if ((event.target as HTMLElement).closest('[data-close-filters]')) setOpen(false); }} onFocusCapture={event => { lastFocused.current = event.target as HTMLElement; }} onKeyDown={event => { if (!event.defaultPrevented && !event.nativeEvent.isComposing && event.key === "Escape" && open) { event.preventDefault(); event.stopPropagation(); setOpen(false); toggle.current?.focus(); } }}>
    <div ref={field} className="search-with-filters-field">
      <svg className="search-with-filters-magnifier" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 5 5"/></svg>
      <div className="search-with-filters-slot">{search}</div>
      <button ref={toggle} type="button" className="search-with-filters-toggle" aria-label={activeCount ? `Filtros, ${activeCount} activos` : "Filtros"} aria-expanded={open} aria-controls={id} onClick={() => setOpen(value => !value)}><svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" aria-hidden="true"><path d="M4 7h16M7 12h10M10 17h4"/></svg>{activeCount > 0 && <span className="search-with-filters-badge" aria-hidden="true">{activeCount}</span>}</button>
    </div>
    <div id={id} className="search-with-filters-panel" style={floating ? panelPosition : undefined} hidden={!open}>{children}</div>
  </div>;
}
