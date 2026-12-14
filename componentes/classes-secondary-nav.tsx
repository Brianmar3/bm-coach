"use client";

import Link from "next/link";
import { usePathname, useSearchParams } from "next/navigation";
import { useEffect, useRef } from "react";
import { classesView } from "@/lib/classes-navigation";

type ClassTab = "calendar" | "planning" | "attendance";

export function ClassesSecondaryNav() {
  const pathname = usePathname();
  const searchParams = useSearchParams();
  const current = classesView(pathname, searchParams);
  const activeRef = useRef<HTMLAnchorElement>(null);
  useEffect(() => { const active = activeRef.current; const nav = active?.parentElement; if (active && nav) nav.scrollTo({ left: active.offsetLeft - nav.offsetLeft - (nav.clientWidth - active.clientWidth) / 2 }); }, [current]);
  const style = (tab: ClassTab) => `relative shrink-0 rounded-xl px-4 py-3 text-sm font-semibold transition ${(current === "history" ? "attendance" : current) === tab ? "bg-yellow-400/10 text-yellow-300 after:absolute after:inset-x-4 after:bottom-0 after:h-0.5 after:rounded-full after:bg-yellow-400" : "text-zinc-400 hover:bg-white/[.04] hover:text-zinc-100"}`;

  return (
    <nav aria-label="Navegación de Clases" className="flex gap-1 overflow-x-auto py-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
      <Link ref={current === "calendar" ? activeRef : undefined} href="/clases" className={style("calendar")}>Calendario semanal</Link>
      <Link ref={current === "planning" ? activeRef : undefined} href="/clases/planificacion" className={style("planning")}>Planificación semanal</Link>
      <Link ref={current === "attendance" || current === "history" ? activeRef : undefined} href="/asistencias?view=attendance" className={style("attendance")}>Asistencias</Link>
    </nav>
  );
}
