export const PORTAL_TOUR_KEY = "welcome-v1";
export const PORTAL_TOUR_COOKIE = "arezges_portal_tour";
export type TourCapabilities = { classes: boolean; routine: boolean; personalized?: boolean; weekly: boolean; points: boolean; nutrition: boolean; assistant: boolean };
export type TourStep = { id: string; path: string; target: string; group: string; title: string; description: string; requires?: keyof TourCapabilities };
export const PORTAL_TOUR_STEPS: TourStep[] = [
  {
    "id": "home",
    "path": "/portal",
    "target": "home",
    "group": "Inicio",
    "title": "Inicio",
    "description": "Tu próxima actividad, tus objetivos y los accesos principales, en un solo lugar."
  },
  {
    "id": "navigation",
    "path": "/portal",
    "target": "navigation",
    "group": "Inicio",
    "title": "Movete por la app",
    "description": "Usá esta barra para cambiar de sección. Las opciones se adaptan a tu servicio."
  },
  {
    "id": "weekly",
    "path": "/portal",
    "target": "weekly",
    "group": "Inicio",
    "title": "Tu objetivo semanal",
    "description": "Seguí tu avance y la recompensa indicada. Tu entrenador define el objetivo disponible.",
    "requires": "weekly"
  },
  {
    "id": "attendance",
    "path": "/portal",
    "target": "attendance",
    "group": "Clases",
    "title": "Tu asistencia",
    "description": "Desde Ver detalle podés consultar el porcentaje y el historial de tus clases.",
    "requires": "classes"
  },
  {
    "id": "attendance-history",
    "path": "/portal/asistencias",
    "target": "attendance-history",
    "group": "Clases",
    "title": "Historial de asistencia",
    "description": "Consultá tus presentes y ausencias del período. La confirmación de una clase no reemplaza la asistencia registrada.",
    "requires": "classes"
  },
  {
    "id": "agenda",
    "path": "/portal/clases",
    "target": "agenda",
    "group": "Clases",
    "title": "Hoy y próximos siete días",
    "description": "Alterná estas pestañas para revisar tus próximas clases. Si no hay clases, verás el estado vacío real.",
    "requires": "classes"
  },
  {
    "id": "schedules",
    "path": "/portal/clases",
    "target": "schedules",
    "group": "Clases",
    "title": "Tus horarios semanales",
    "description": "Acá consultás los horarios asignados y la modalidad flexible, cuando corresponda. Los cambios y suspensiones aparecen en la agenda de Próximos 7 días.",
    "requires": "classes"
  },
  {
    "id": "confirmation",
    "path": "/portal/clases",
    "target": "confirmation",
    "group": "Clases",
    "title": "Confirmá con anticipación",
    "description": "Cuando una clase admite confirmación, aparecen Asistiré y No asistiré. Si está suspendida, cerrada o no hay clases disponibles, verás su estado. Acá sólo te mostramos la información; no se envían respuestas.",
    "requires": "classes"
  },
  {
    "id": "routine",
    "path": "/portal/rutina",
    "target": "routine",
    "group": "Tu rutina",
    "title": "Tu rutina personalizada",
    "description": "Consultá la planificación asignada. Si todavía no hay rutina, aparecerá cuando tu entrenador la publique.",
    "requires": "personalized"
  },
  {
    "id": "routine-day",
    "path": "/portal/rutina",
    "target": "routine-day",
    "group": "Tu rutina",
    "title": "Elegí el día",
    "description": "Seleccioná un día para ver sus ejercicios, series, repeticiones y descansos.",
    "requires": "routine"
  },
  {
    "id": "training",
    "path": "/portal/rutina",
    "target": "training",
    "group": "Tu rutina",
    "title": "Entrenamiento guiado",
    "description": "Anotá kg, repeticiones y RIR; marcá las series al completarlas. Este recorrido no inicia ni guarda el entrenamiento.",
    "requires": "routine"
  },
  {
    "id": "records-entry",
    "path": "/portal",
    "target": "quick-button",
    "group": "Tus registros",
    "title": "Registro rápido (+)",
    "description": "Desde (+) podés registrar ejercicios, cargas, series y repeticiones, sin necesitar una rutina."
  },
  {
    "id": "records",
    "path": "/portal/registro",
    "target": "records",
    "group": "Tus registros",
    "title": "Nuevo registro personal",
    "description": "Elegí Nuevo registro para cargar lo que hiciste. Durante el recorrido no se registra ninguna actividad."
  },
  {
    "id": "record-history",
    "path": "/portal/registro",
    "target": "record-history",
    "group": "Tus registros",
    "title": "Tu historial",
    "description": "Consultá los registros por fecha o por ejercicio. Los filtros te ayudan a encontrar una actividad."
  },
  {
    "id": "loads",
    "path": "/portal/registro",
    "target": "loads",
    "group": "Tus registros",
    "title": "Evolución de cargas",
    "description": "En Por ejercicio comparás tu última carga, el máximo y el historial. Se completa con tus registros reales."
  },
  {
    "id": "workout-progress",
    "path": "/portal/progreso",
    "target": "workout-progress",
    "group": "Tus registros",
    "title": "Progreso del entrenamiento",
    "description": "Revisá tus marcas y sesiones anteriores. Si aún no entrenaste, verás qué información falta.",
    "requires": "personalized"
  },
  {
    "id": "fee",
    "path": "/portal/pagos",
    "target": "fee",
    "group": "Tu cuenta",
    "title": "Mi cuota",
    "description": "Revisá el estado, el importe y el próximo vencimiento de tu plan."
  },
  {
    "id": "fee-history",
    "path": "/portal/pagos",
    "target": "fee-history",
    "group": "Tu cuenta",
    "title": "Pagos y medios disponibles",
    "description": "Consultá tu historial y los medios de pago. Sólo tu entrenador confirma los pagos."
  },
  {
    "id": "points",
    "path": "/portal/puntos",
    "target": "points",
    "group": "Tus logros",
    "title": "Puntos, misiones y medallas",
    "description": "Consultá tus puntos y rachas. Las misiones muestran tu avance; las medallas reconocen tus hitos.",
    "requires": "points"
  },
  {
    "id": "ranking",
    "path": "/portal/ranking",
    "target": "ranking",
    "group": "Tus logros",
    "title": "Ranking mensual",
    "description": "Compará los puntos del mes y consultá tu posición. El ranking pertenece a tu espacio de entrenamiento.",
    "requires": "points"
  },
  {
    "id": "nutrition",
    "path": "/portal/nutricion",
    "target": "nutrition",
    "group": "Tu bienestar",
    "title": "Recetas y hábitos",
    "description": "Explorá recetas y recomendaciones. Más abajo podés marcar y guardar tus hábitos diarios.",
    "requires": "nutrition"
  },
  {
    "id": "nutrition-plan",
    "path": "/portal/nutricion",
    "target": "nutrition-plan",
    "group": "Tu bienestar",
    "title": "Planificación y compras",
    "description": "Organizá las comidas semanales y gestioná la lista de ingredientes desde estos accesos.",
    "requires": "nutrition"
  },
  {
    "id": "assistant",
    "path": "/portal/nutricion",
    "target": "assistant",
    "group": "Tu bienestar",
    "title": "Asistente nutricional",
    "description": "Abrí Asistente para escribir tu consulta y recibir orientación según las opciones habilitadas.",
    "requires": "nutrition"
  },
  {
    "id": "evaluations",
    "path": "/portal/evaluaciones",
    "target": "evaluations",
    "group": "Tu bienestar",
    "title": "Evaluaciones y evolución",
    "description": "Consultá los resultados y comparaciones publicados por tu entrenador. Sin evaluaciones, verás el estado inicial."
  },
  {
    "id": "notifications",
    "path": "/portal",
    "target": "notifications",
    "group": "Tu perfil",
    "title": "Tus notificaciones",
    "description": "La campana reúne avisos, vencimientos y novedades de tus logros."
  },
  {
    "id": "profile",
    "path": "/portal/perfil",
    "target": "profile",
    "group": "Tu perfil",
    "title": "Tu perfil y avatar",
    "description": "Desde tu foto podés cambiar la imagen o elegir un avatar."
  },
  {
    "id": "profile-info",
    "path": "/portal/perfil",
    "target": "profile-info",
    "group": "Tu perfil",
    "title": "Información personal",
    "description": "Consultá tus datos y usá Editar para actualizar los campos habilitados. El plan y el servicio los gestiona tu entrenador."
  },
  {
    "id": "settings",
    "path": "/portal/perfil/ayuda",
    "target": "settings",
    "group": "Tu perfil",
    "title": "Ajustes y ayuda",
    "description": "En Ajustes tenés Seguridad, Privacidad y Preferencias. En Ayuda podés repetir este tutorial cuando quieras."
  }
];
export type TourState = { offered: string[]; seen: string[]; pending: string[]; covered: string[]; deferred: string[]; current: string | null; status: "idle" | "running" | "skipped" | "completed"; revision: number };
export const emptyTourState = (): TourState => ({ offered: [], seen: [], pending: [], covered: [], deferred: [], current: null, status: "idle", revision: 0 });
const ids = new Set(PORTAL_TOUR_STEPS.map(step => step.id));
export function normalizeTourState(value: unknown): TourState {
  const v = value && typeof value === "object" ? value as Partial<TourState> : {};
  const list = (items: unknown) => Array.isArray(items) ? [...new Set(items.filter((id): id is string => typeof id === "string" && ids.has(id)))] : [];
  return { offered: list(v.offered), seen: list(v.seen), pending: list(v.pending), covered: list(v.covered), deferred: list(v.deferred), current: typeof v.current === "string" && ids.has(v.current) ? v.current : null, status: ["idle", "running", "skipped", "completed"].includes(v.status ?? "") ? v.status! : "idle", revision: Number.isSafeInteger(v.revision) ? v.revision! : 0 };
}
// The (+) access is part of "records" now. Keep its old ID in the catalogue to normalize existing histories.
export function availableTourSteps(capabilities: TourCapabilities) { return PORTAL_TOUR_STEPS.filter(step => step.id !== "records-entry" && (!step.requires || capabilities[step.requires])); }
export function tourStepPath(step: TourStep, capabilities: TourCapabilities) {
  return step.id === "records-entry" && capabilities.classes && capabilities.personalized ? "/portal/clases" : step.path;
}
export type TourAction = { action: "offer" | "start" | "move" | "visit" | "defer" | "skip" | "complete"; stepId?: string; repeat?: boolean; revision: number };
export function transitionTour(state: TourState, input: TourAction, capabilities: TourCapabilities): TourState {
  const allowed = availableTourSteps(capabilities).map(step => step.id);
  const pending = new Set(state.pending.map(id => id === "records-entry" ? "records" : id));
  const current = state.current === "records-entry" ? "records" : state.current;
  const next = { ...state, offered: [...state.offered], seen: [...state.seen], pending: [...state.pending], revision: state.revision + 1 };
  if (input.action === "offer") {
    next.pending = allowed.filter(id => state.status === "running" && pending.has(id) || !state.offered.includes(id));
    if (state.status === "running") next.current = current;
    next.offered = [...new Set([...state.offered, ...allowed])];
  }
  if (input.action === "start") {
    if (input.repeat || state.status !== "running") { next.covered = []; next.deferred = []; }
    next.pending = input.repeat ? allowed : allowed.filter(id => pending.has(id));
    next.current = next.pending.includes(current ?? "") && !input.repeat ? current : next.pending[0] ?? null;
    next.status = next.current ? "running" : "completed";
    next.offered = [...new Set([...state.offered, ...allowed])];
  }
  if (["move", "visit", "defer"].includes(input.action) && state.status === "running" && input.stepId && next.pending.includes(input.stepId) && allowed.includes(input.stepId)) {
    // A target is only learned after it was actually displayed.
    next.current = input.stepId;
    if (input.action === "visit") {
      next.seen = [...new Set([...state.seen, input.stepId])];
      next.covered = [...new Set([...state.covered, input.stepId])];
      next.deferred = state.deferred.filter(id => id !== input.stepId);
    }
    if (input.action === "defer") next.deferred = [...new Set([...state.deferred, input.stepId])];
  }
  if (input.action === "skip") { next.status = "skipped"; next.current = null; next.pending = []; }
  if (input.action === "complete" && state.status === "running") {
    const missing = next.pending.filter(id => !next.covered.includes(id));
    if (missing.length) { next.current = missing[0]; next.deferred = missing; }
    else { next.status = "completed"; next.current = null; next.pending = []; next.deferred = []; }
  }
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
