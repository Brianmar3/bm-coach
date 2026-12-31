import test from "node:test";
import assert from "node:assert/strict";
import { availableTourSteps, emptyTourState, normalizeTourState, transitionTour, portalLinkActive, portalTourBlocksMutation, type TourCapabilities } from "../lib/portal-tour.ts";
import { positionTour } from "../lib/portal-tour-position.ts";
const classes: TourCapabilities = { classes: true, routine: false, weekly: true, points: true, nutrition: true, assistant: false };
const personal = { ...classes, classes: false, routine: true };
const mixed = { ...classes, routine: true };
for (const [service, capabilities] of Object.entries({ classes, personal, mixed })) {
  test(`${service}: pasos adaptativos con numeración sin huecos`, () => {
    const steps = availableTourSteps(capabilities);
    assert.equal(new Set(steps.map(s => s.id)).size, steps.length);
    assert.equal(steps.some(s => s.id === "agenda"), capabilities.classes);
    assert.equal(steps.some(s => s.id === "training"), capabilities.routine);
    assert.equal(steps.some(s => s.id === "assistant"), false);
  });
}
test("sin datos: no inventa objetivos, rutina ni asistente; conserva estados vacíos universales", () => {
  const steps = availableTourSteps({ ...classes, weekly: false, points: false, classes: false, nutrition: false });
  assert.deepEqual(steps.map(s => s.id), ["home", "records", "fee", "evaluations", "notifications", "profile"]);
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
  assert.deepEqual(state.pending, ["routine", "training", "loads"]);
  state = transitionTour(state, { action: "visit", stepId: "agenda", revision: state.revision }, personal);
  assert.equal(state.seen.includes("agenda"), false);
});
test("nuevas funciones: asistente sólo al habilitar permisos; finalización no aprende pasos ausentes", () => {
  let state = transitionTour(emptyTourState(), { action: "offer", revision: 0 }, classes);
  state = transitionTour(state, { action: "complete", revision: state.revision }, classes);
  state = transitionTour(state, { action: "offer", revision: state.revision }, { ...classes, assistant: true });
  assert.deepEqual(state.pending, ["assistant"]); assert.deepEqual(state.seen, []);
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
