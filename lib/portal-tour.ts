export const PORTAL_TOUR_KEY = "welcome-v1";
export const PORTAL_TOUR_COOKIE = "arezges_portal_tour";
export type TourCapabilities = { classes: boolean; routine: boolean; weekly: boolean; points: boolean; nutrition: boolean; assistant: boolean };
export type TourStep = { id: string; path: string; target: string; title: string; description: string; requires?: keyof TourCapabilities };
export const PORTAL_TOUR_STEPS: TourStep[] = [
  { id: "home", path: "/portal", target: "home", title: "Inicio", description: "Encontrá un resumen de tus entrenamientos, objetivos y actividad." },
  { id: "weekly", path: "/portal", target: "weekly", requires: "weekly", title: "Objetivo semanal", description: "Consultá cuánto te falta para completar tu objetivo semanal y conseguir puntos extra." },
  { id: "attendance", path: "/portal", target: "attendance", requires: "classes", title: "Asistencia", description: "Consultá tu porcentaje de asistencia y el detalle de tus clases." },
  { id: "agenda", path: "/portal/clases", target: "agenda", requires: "classes", title: "Agenda", description: "Revisá tus horarios y las clases disponibles durante la semana. Si todavía no hay clases, aparecerán acá cuando tu entrenador las programe." },
  { id: "confirmation", path: "/portal/clases", target: "confirmation", requires: "classes", title: "Confirmación de asistencia", description: "Avisale a tu entrenador si vas a asistir o no a tu próxima clase. Recordá confirmar con anticipación. Durante el recorrido no se enviará ninguna respuesta." },
  { id: "routine", path: "/portal/rutina", target: "routine", requires: "routine", title: "Rutina personalizada", description: "Seleccioná el día de entrenamiento y consultá los ejercicios indicados por tu entrenador." },
  { id: "training", path: "/portal/rutina", target: "training", requires: "routine", title: "Entrenamiento guiado", description: "Desde Entrenar podés consultar series, repeticiones y descansos, registrar cargas y marcar las series completadas. Este recorrido no inicia ni guarda un entrenamiento." },
  { id: "records", path: "/portal/registro", target: "records", title: "Botón (+) y Mis registros", description: "El botón (+) abre tus registros. Registrá ejercicios, pesos, series y repeticiones para llevar un seguimiento, incluso sin una rutina asignada." },
  { id: "loads", path: "/portal/progreso", target: "loads", requires: "routine", title: "Evolución de cargas", description: "Consultá cómo progresan tus cargas a lo largo del tiempo. Tus avances aparecerán después de registrar entrenamientos." },
  { id: "fee", path: "/portal/pagos", target: "fee", title: "Mi cuota", description: "Revisá el estado de tu cuota, los vencimientos, el historial y los medios de pago disponibles. Los pagos son confirmados por tu entrenador." },
  { id: "points", path: "/portal/puntos", target: "points", requires: "points", title: "Puntos y logros", description: "Sumá puntos, completá misiones y desbloqueá medallas con tu progreso y constancia." },
  { id: "ranking", path: "/portal/ranking", target: "ranking", requires: "points", title: "Ranking mensual", description: "Consultá tu posición y los puntos que acumulaste durante el mes." },
  { id: "nutrition", path: "/portal/nutricion", target: "nutrition", requires: "nutrition", title: "Nutrición", description: "Descubrí recetas, registrá tus hábitos, organizá tus comidas y prepará tu lista de compras." },
  { id: "assistant", path: "/portal/nutricion", target: "assistant", requires: "assistant", title: "Asistente de nutrición", description: "Consultá ideas de comidas y recibí orientación para organizar tu alimentación. El recorrido no inicia conversaciones ni consume consultas." },
  { id: "evaluations", path: "/portal/evaluaciones", target: "evaluations", title: "Evaluaciones", description: "Consultá tus resultados físicos y tu evolución. Si todavía no hay evaluaciones, las verás cuando tu entrenador las publique." },
  { id: "notifications", path: "/portal", target: "notifications", title: "Notificaciones", description: "La campana reúne avisos importantes, vencimientos y novedades sobre tus logros. Podés consultarlos cuando termines el recorrido." },
  { id: "profile", path: "/portal/perfil", target: "profile", title: "Perfil", description: "Consultá tus datos y cambiá tu foto o avatar. En Ajustes encontrás Seguridad, Privacidad, Preferencias y Ayuda. Desde acá también podés repetir el Tutorial de la app." },
];
export type TourState = { offered: string[]; seen: string[]; pending: string[]; current: string | null; status: "idle" | "running" | "skipped" | "completed"; revision: number };
export const emptyTourState = (): TourState => ({ offered: [], seen: [], pending: [], current: null, status: "idle", revision: 0 });
const ids = new Set(PORTAL_TOUR_STEPS.map(step => step.id));
export function normalizeTourState(value: unknown): TourState {
  const v = value && typeof value === "object" ? value as Partial<TourState> : {};
  const list = (items: unknown) => Array.isArray(items) ? [...new Set(items.filter((id): id is string => typeof id === "string" && ids.has(id)))] : [];
  return { offered: list(v.offered), seen: list(v.seen), pending: list(v.pending), current: typeof v.current === "string" && ids.has(v.current) ? v.current : null, status: ["idle", "running", "skipped", "completed"].includes(v.status ?? "") ? v.status! : "idle", revision: Number.isSafeInteger(v.revision) ? v.revision! : 0 };
}
export function availableTourSteps(capabilities: TourCapabilities) { return PORTAL_TOUR_STEPS.filter(step => !step.requires || capabilities[step.requires]); }
export type TourAction = { action: "offer" | "start" | "visit" | "skip" | "complete"; stepId?: string; repeat?: boolean; revision: number };
export function transitionTour(state: TourState, input: TourAction, capabilities: TourCapabilities): TourState {
  const allowed = availableTourSteps(capabilities).map(step => step.id);
  const next = { ...state, offered: [...state.offered], seen: [...state.seen], pending: [...state.pending], revision: state.revision + 1 };
  if (input.action === "offer") {
    if (state.status !== "running") next.pending = allowed.filter(id => !state.offered.includes(id));
    next.offered = [...new Set([...state.offered, ...allowed])];
  }
  if (input.action === "start") {
    next.pending = input.repeat ? allowed : state.status === "running" ? state.pending.filter(id => allowed.includes(id)) : state.pending.filter(id => allowed.includes(id));
    next.current = next.pending.includes(state.current ?? "") && !input.repeat ? state.current : next.pending[0] ?? null;
    next.status = next.current ? "running" : "completed";
    next.offered = [...new Set([...state.offered, ...allowed])];
  }
  if (input.action === "visit" && input.stepId && next.pending.includes(input.stepId) && allowed.includes(input.stepId)) {
    // A target is only learned after it was actually displayed.
    next.current = input.stepId;
    next.seen = [...new Set([...state.seen, input.stepId])];
  }
  if (input.action === "skip" || input.action === "complete") { next.status = input.action === "skip" ? "skipped" : "completed"; next.current = null; next.pending = []; }
  return next;
}
export function isPortalTourRunning() { return typeof document !== "undefined" && document.documentElement.dataset.portalTour === "active"; }
export function portalTourBlocksMutation(active: boolean, path: string, method: string) {
  return active && path.startsWith("/api/portal/") && path !== "/api/portal/tutorial" && !["GET", "HEAD", "OPTIONS"].includes(method);
}
export function portalLinkActive(pathname: string, href: string) {
  if (pathname.startsWith("/portal/registro")) return false;
  if (href === "/portal/clases" && pathname.startsWith("/portal/asistencias")) return true;
  if (href === "/portal/rutina" && ["/portal/entrenamiento", "/portal/historial", "/portal/comentarios", "/portal/progreso"].some(route => pathname.startsWith(route))) return true;
  return href === "/portal" ? pathname === href : pathname.startsWith(href);
}
