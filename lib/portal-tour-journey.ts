import { tourStepPath, type TourCapabilities, type TourStep } from "./portal-tour.ts";

export type TourPreview = "loads" | "training" | "settings-menu" | "assistant" | "schedules" | "class-week" | "notifications";
export type TourStage = {
  path: string;
  target: string;
  label?: string;
  to?: string;
  preview?: TourPreview;
  reveal?: TourPreview;
  description?: string;
  unavailable?: { target: string; description: string };
};
const nav = (path: string) => `nav:${path}`;
/** Each tool keeps its catalogue ID. Access and explanation are phases of that tool, not extra steps. */
export function tourJourney(step: TourStep, caps: TourCapabilities, from: string): TourStage[] {
  const stages: TourStage[] = [];
  let path = from;
  const go = (to: string, target: string, label: string, preview?: TourPreview) => {
    stages.push({ path, target, to, label, preview }); path = to;
  };
  const home = () => { if (path !== "/portal") go("/portal", nav("/portal"), "Inicio"); };
  const section = (to: string, label: string) => { if (path !== to) go(to, nav(to), label); };
  const destination = tourStepPath(step, caps);
  if (step.id === "notifications") {
    stages.push({ path, target: "notifications", label: "Notificaciones", reveal: "notifications" });
    stages.push({ path, target: "notifications-content", preview: "notifications" }); return stages;
  }
  if (destination === "/portal") home();
  else if (destination === "/portal/asistencias") { if (path !== destination) { home(); go(destination, "attendance", "Ver detalle de asistencia"); } }
  else if (destination === "/portal/pagos" || destination === "/portal/puntos") {
    if (path !== destination) { home(); go(destination, destination.endsWith("pagos") ? "fee-access" : "points-access", destination.endsWith("pagos") ? "Ver pagos" : "Puntos y logros"); }
  }
  else if (destination === "/portal/ranking") { if (path !== destination) go(destination, "ranking-access", "Ranking mensual"); }
  else if (destination === "/portal/perfil/ayuda") {
    if (path !== destination) {
      if (path !== "/portal/perfil") go("/portal/perfil", "profile-access", "Perfil");
      stages.push({ path, target: "settings-access", label: "Ajustes", reveal: "settings-menu" });
      go(destination, "help-access", "Ayuda", "settings-menu");
    }
  }
  else if (destination === "/portal/perfil") { if (path !== destination) go(destination, "profile-access", "Perfil"); }
  else if (destination === "/portal/registro") {
    if (path !== destination) {
      if (caps.classes && caps.personalized) section("/portal/clases", "Clases");
      go(destination, "quick-button", "Registro rápido (+)");
    }
  }
  else if (destination === "/portal/progreso") {
    if (path !== destination) { section("/portal/rutina", "Rutina"); go(destination, "workout-progress-access", "Ver mi progreso"); }
  }
  else section(destination, destination.endsWith("clases") ? "Clases" : destination.endsWith("rutina") ? "Rutina" : destination.endsWith("nutricion") ? "Nutrición" : "Evaluación");

  if (step.id === "records-entry") {
    go("/portal/registro", "quick-button", "Registro rápido (+)");
    stages.push({ path, target: "records" }); return stages;
  }
  if (step.id === "nutrition") {
    go("/portal/nutricion/ideas", "nutrition-recipes-access", "Explorar recetas");
    stages.push({ path, target: "nutrition-recipes-content", description: "Elegí comida, ingredientes y tiempo para buscar ideas. Durante el recorrido no se generan ni guardan recetas." });
    go("/portal/nutricion", "nutrition-back", "Nutrición");
    stages.push({ path, target: "nutrition-habits", description: "Marcá y guardá tus hábitos desde esta sección. El recorrido sólo te muestra dónde hacerlo." }); return stages;
  }
  if (step.id === "nutrition-plan") {
    go("/portal/nutricion/plan", "nutrition-plan-access", "Planificación");
    stages.push({ path, target: "nutrition-plan-content", description: "Acá organizás días y comidas y consultás tus planes guardados. No se crea ningún plan durante el recorrido." });
    go("/portal/nutricion", "nutrition-back", "Nutrición");
    go("/portal/nutricion/compras", "nutrition-shopping-access", "Compras");
    stages.push({ path, target: "nutrition-shopping-content", description: "Acá podés consultar tus listas y organizar ingredientes. Si todavía no hay una lista, verás el estado vacío real." }); return stages;
  }
  if (step.id === "points") {
    stages.push({ path, target: "points", description: "Consultá tus puntos del mes, total histórico y racha. Los valores corresponden a tu actividad real." });
    if (caps.weekly) stages.push({ path, target: "points-mission", description: "La misión muestra tu avance y la recompensa disponible. Recorrer el tutorial no suma puntos." });
    stages.push({ path, target: "points-medals", description: "Consultá los hitos obtenidos y los que faltan. Los filtros te permiten buscar por categoría." }); return stages;
  }

  if (step.id === "schedules") {
    stages.push({ path, target: "class-week-access", label: "Próximos 7 días", reveal: "class-week" });
    stages.push({ path, target: "class-week-content", preview: "class-week", description: "Esta pestaña muestra la agenda de los próximos siete días, sus suspensiones o el estado sin clases disponibles." });
    stages.push({ path, target: "schedules", label: "Mis horarios semanales", reveal: "schedules" });
    stages.push({ path, target: "schedule-details", preview: "schedules", description: step.description });
    return stages;
  }

  const local: Partial<Record<string, { target: string; label: string; reveal: TourPreview; body: string }>> = {
    loads: { target: "loads-access", label: "Por ejercicio", reveal: "loads", body: "loads" },
    training: { target: "training-access", label: "Entrenar", reveal: "training", body: "training" },
    assistant: { target: "assistant", label: "Asistente", reveal: "assistant", body: "assistant-content" },
  };
  const action = local[step.id];
  if (action) {
    stages.push({ path, target: action.target, label: action.label, reveal: action.reveal,
      ...(step.id === "training" ? { unavailable: { target: "training-unavailable", description: "Este día no tiene series de fuerza para abrir el modo guiado. Consultá los bloques y las indicaciones de tu planificación. El recorrido no inicia ni guarda actividades." } } : {}) });
    stages.push({ path, target: action.body, preview: action.reveal });
  } else stages.push({ path, target: step.target });
  return stages;
}

export function isTourAccess(stage: TourStage) { return Boolean(stage.to || stage.reveal); }

/** Route activations accept only the exact same-origin anchor taught by the catalogue. Never replay arbitrary handlers. */
export function tourAccessMatches(stage: TourStage, element: HTMLElement, origin: string) {
  if (!stage.to) return element.matches('button:not(:disabled), summary') && element.dataset.portalTour === stage.target;
  if (!element.matches("a[href]")) return false;
  const url = new URL(element.getAttribute("href")!, origin);
  return url.origin === origin && url.pathname === stage.to;
}
