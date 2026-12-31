import test from "node:test";
import assert from "node:assert/strict";
import { availableTourSteps, tourStepPath, emptyTourState, normalizeTourState, transitionTour, portalLinkActive, portalTourBlocksMutation, type TourCapabilities } from "../lib/portal-tour.ts";
import { positionTour } from "../lib/portal-tour-position.ts";
const classes: TourCapabilities = { classes: true, routine: false, weekly: true, points: true, nutrition: true, assistant: false };
const personal = { ...classes, classes: false, routine: true, personalized: true };
const mixed = { ...classes, routine: true, personalized: true };
test("Mixto reúne ambas modalidades sin duplicar las herramientas generales", () => {
  const ids = (caps: TourCapabilities) => availableTourSteps(caps).map(step => step.id);
  assert.deepEqual(new Set(ids(mixed)), new Set([...ids(classes), ...ids(personal)]));
  const empty = ids({ ...mixed, routine: false });
  for (const id of ["routine", "records", "record-history", "loads", "fee-history", "nutrition", "nutrition-plan", "assistant", "evaluations", "settings"]) assert.ok(empty.includes(id));
  assert.equal(empty.includes("training"), false);
  const entry = availableTourSteps(mixed).find(step => step.id === "records-entry")!;
  assert.equal(tourStepPath(entry, mixed), "/portal/clases");
  assert.equal(tourStepPath(entry, personal), "/portal");
});
for (const [service, capabilities] of Object.entries({ classes, personal, mixed })) {
  test(`${service}: pasos adaptativos con numeración sin huecos`, () => {
    const steps = availableTourSteps(capabilities);
    assert.equal(new Set(steps.map(s => s.id)).size, steps.length);
    assert.equal(steps.some(s => s.id === "agenda"), capabilities.classes);
    assert.equal(steps.some(s => s.id === "training"), capabilities.routine);
    assert.equal(steps.some(s => s.id === "assistant"), capabilities.nutrition);
  });
}
test("sin datos: no inventa objetivos, rutina ni asistente; conserva estados vacíos universales", () => {
  const steps = availableTourSteps({ ...classes, weekly: false, points: false, classes: false, nutrition: false });
  assert.deepEqual(steps.map(s => s.id), ["home", "navigation", "records-entry", "records", "record-history", "loads", "fee", "fee-history", "evaluations", "notifications", "profile", "profile-info", "settings"]);
});
test("invitación única, omisión persistente y repetición voluntaria", () => {
  let state = transitionTour(emptyTourState(), { action: "offer", revision: 0 }, classes);
  assert.equal(availableTourSteps(classes).some(s => !state.offered.includes(s.id)), false);
  state = transitionTour(state, { action: "skip", revision: state.revision }, classes);
  assert.equal(state.status, "skipped");
  assert.deepEqual(normalizeTourState(JSON.parse(JSON.stringify(state))), state);
  state = transitionTour(state, { action: "start", repeat: true, revision: state.revision }, classes);
  assert.equal(state.pending.length, availableTourSteps(classes).length);
});
test("interrupción: conserva identificador estable y continúa en otro dispositivo", () => {
  let state = transitionTour(emptyTourState(), { action: "offer", revision: 0 }, classes);
  state = transitionTour(state, { action: "start", revision: state.revision }, classes);
  state = transitionTour(state, { action: "visit", stepId: "fee", revision: state.revision }, classes);
  state = normalizeTourState(JSON.parse(JSON.stringify(state)));
  state = transitionTour(state, { action: "start", revision: state.revision }, classes);
  assert.equal(state.current, "fee"); assert.ok(state.seen.includes("fee"));
});
test("cambio de servicio: sólo ofrece herramientas nuevas, aunque antes se haya omitido", () => {
  let state = transitionTour(emptyTourState(), { action: "offer", revision: 0 }, classes);
  state = transitionTour(state, { action: "skip", revision: state.revision }, classes);
  state = transitionTour(state, { action: "offer", revision: state.revision }, mixed);
  state = transitionTour(state, { action: "start", revision: state.revision }, mixed);
  assert.deepEqual(state.pending, ["routine", "routine-day", "training", "workout-progress"]);
  state = transitionTour(state, { action: "visit", stepId: "agenda", revision: state.revision }, personal);
  assert.equal(state.seen.includes("agenda"), false);
});
test("ampliación de Nutrición no aprende pasos ausentes y no repite la invitación", () => {
  let state = transitionTour(emptyTourState(), { action: "offer", revision: 0 }, classes);
  state = transitionTour(state, { action: "complete", revision: state.revision }, classes);
  state = transitionTour(state, { action: "offer", revision: state.revision }, { ...classes, assistant: true });
  assert.deepEqual(state.pending, []); assert.deepEqual(state.seen, []);
});
test("estado recibido se valida y descarta identificadores arbitrarios", () => {
  const state = normalizeTourState({ offered: ["home", "home", "foreign"], seen: [42], status: "invalid", revision: "1" });
  assert.deepEqual(state.offered, ["home"]); assert.equal(state.status, "idle"); assert.equal(state.revision, 0);
});
for (const width of [320, 360, 390, 430, 1280]) {
  test(`posición ${width}px: respeta ancho, encabezado, navegación y teclado`, () => {
    for (const height of [720, 450]) {
      const viewport = { left: 0, top: 0, width, height };
      const position = positionTour({ left: 16, top: 100, width: width - 32, height: 80 }, viewport, 210, 80, 90);
      assert.ok(position.left >= 0); assert.ok(position.left + position.width <= width);
      assert.ok(position.top >= 80); assert.ok(position.top + Math.min(210, position.maxHeight) <= height - 90);
    }
  });
}
test("Mis registros activa únicamente (+); conserva asistencias y progreso", () => {
  for (const href of ["/portal", "/portal/clases", "/portal/rutina"]) assert.equal(portalLinkActive("/portal/registro", href), false);
  assert.equal(portalLinkActive("/portal/asistencias", "/portal/clases"), true);
  assert.equal(portalLinkActive("/portal/progreso", "/portal/rutina"), true);
});
test("demostración bloquea escrituras del portal y permite solamente lectura y progreso del tutorial", () => {
  for (const endpoint of ["clases", "entrenamientos", "quick-logs", "notifications", "achievements/celebration", "nutrition/assistant"]) {
    for (const method of ["POST", "PATCH", "PUT", "DELETE"]) assert.equal(portalTourBlocksMutation(true, "/api/portal/" + endpoint, method), true);
    assert.equal(portalTourBlocksMutation(true, "/api/portal/" + endpoint, "GET"), false);
    assert.equal(portalTourBlocksMutation(false, "/api/portal/" + endpoint, "POST"), false);
  }
  assert.equal(portalTourBlocksMutation(true, "/api/portal/tutorial", "POST"), false);
  assert.equal(portalTourBlocksMutation(true, "/api/alumnos", "PATCH"), false);
});
test("teclado y ventanas pequeñas nunca producen alturas negativas", () => {
  const p = positionTour(null, { left: 0, top: 30, width: 320, height: 220 }, 260, 100, 140);
  assert.ok(p.maxHeight > 0); assert.ok(p.top >= 30); assert.ok(p.top + p.maxHeight <= 250);
});

test("viewport desplazado y reducido: limita la tarjeta al espacio real sobre el objetivo", () => {
  const viewport = { left: 14, top: 32, width: 360, height: 500 };
  const target = { left: 34, top: 350, width: 290, height: 80 };
  const p = positionTour(target, viewport, 330, 70, 48);
  assert.equal(p.arrow, "down");
  assert.equal(p.maxHeight, 236);
  assert.ok(p.left >= viewport.left + 12);
  assert.ok(p.left + p.width <= viewport.left + viewport.width - 12);
  assert.ok(p.top >= viewport.top + 70);
  assert.ok(p.top + Math.min(330, p.maxHeight) <= target.top - 12);
});

test("objetivo enorme: prioriza controles accesibles y no dibuja un spotlight tapado", () => {
  const viewport = { left: 0, top: 0, width: 320, height: 440 };
  const p = positionTour({ left: 10, top: 100, width: 300, height: 250 }, viewport, 310, 60, 50);
  assert.equal(p.overlapsTarget, true); assert.equal(p.arrow, null);
  assert.ok(p.top + Math.min(310, p.maxHeight) <= 390);
});
