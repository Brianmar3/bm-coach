import { GroupClassPlanning } from "@/componentes/group-class-planning";
import { Suspense } from "react";

export default function ClassPlanningPage() {
  return <main className="admin-page mx-auto max-w-7xl px-4 py-4 text-[var(--foreground)] sm:px-6 md:px-8 xl:px-10"><Suspense fallback={<p className="text-sm text-[var(--foreground-muted)]">Cargando planificación…</p>}><GroupClassPlanning /></Suspense></main>;
}
