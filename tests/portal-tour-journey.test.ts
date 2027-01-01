import test from "node:test";
import assert from "node:assert/strict";
import { JSDOM } from "jsdom";
import { availableTourSteps, emptyTourState, normalizeTourState, transitionTour, type TourCapabilities } from "../lib/portal-tour.ts";
import { isTourAccess, tourAccessMatches, tourJourney } from "../lib/portal-tour-journey.ts";
const caps: TourCapabilities = { classes: true, personalized: true, routine: true, weekly: true, points: true, nutrition: true, assistant: true };
const step = (id: string) => availableTourSteps(caps).find(item => item.id === id)!;

test("pagos y puntos enseñan Inicio y la tarjeta real antes de abrir el destino", () => {
  for (const [id, destination, target] of [["fee", "/portal/pagos", "fee-access"], ["points", "/portal/puntos", "points-access"]]) {
    const stages = tourJourney(step(id), caps, "/portal/registro");
    assert.deepEqual(stages.filter(isTourAccess).map(stage => [stage.path, stage.target, stage.to]), [["/portal/registro", "nav:/portal", "/portal"], ["/portal", target, destination]]);
    assert.equal(stages.at(-1)?.path, destination);
  }
});
test("Mixto usa Clases y su (+) real; Personalizado usa el acceso persistente", () => {
  const stages = tourJourney(step("records"), caps, "/portal/rutina");
  assert.deepEqual(stages.filter(isTourAccess).map(stage => stage.to), ["/portal/clases", "/portal/registro"]);
  const personal = tourJourney(step("records"), { ...caps, classes: false }, "/portal/rutina");
  assert.deepEqual(personal.filter(isTourAccess).map(stage => stage.target), ["quick-button"]);
});
test("cargas, entrenamiento, horarios, asistente y ayuda se revelan después de su acceso", () => {
  for (const [id, control, body] of [["loads", "loads-access", "loads"], ["training", "training-access", "training"], ["schedules", "class-week-access", "class-week-content"], ["assistant", "assistant", "assistant-content"]]) {
    const stages = tourJourney(step(id), caps, step(id).path);
    assert.equal(stages[0].target, control); assert.equal(isTourAccess(stages[0]), true);
    assert.equal(stages[1].target, body); assert.equal(isTourAccess(stages[1]), false);
  }
  const help = tourJourney(step("settings"), caps, "/portal");
  assert.deepEqual(help.map(stage => stage.target), ["profile-access", "settings-access", "help-access", "settings"]);
});
test("Nutrición sigue con tres herramientas y muestra sus pantallas desde accesos reales", () => {
  const nutrition = availableTourSteps(caps).filter(item => ["nutrition", "nutrition-plan", "assistant"].includes(item.id));
  assert.equal(nutrition.length, 3);
  assert.deepEqual(tourJourney(step("nutrition-plan"), caps, "/portal/nutricion").filter(isTourAccess).map(stage => stage.to), ["/portal/nutricion/plan", "/portal/nutricion", "/portal/nutricion/compras"]);
});
test("sólo acepta el acceso de navegación esperado y rechaza botones de escritura o enlaces externos", () => {
  const document = new JSDOM('<a id="good" href="/portal/pagos">Pagos</a><a id="bad" href="https://foreign.test/portal/pagos">Pagos</a><button id="save">Guardar</button>').window.document;
  const access = tourJourney(step("fee"), caps, "/portal")[0];
  assert.equal(tourAccessMatches(access, document.getElementById("good")!, "https://local.test"), true);
  assert.equal(tourAccessMatches(access, document.getElementById("bad")!, "https://local.test"), false);
  assert.equal(tourAccessMatches(access, document.getElementById("save")!, "https://local.test"), false);
});
test("moverse no aprende; diferir conserva el pendiente; completar exige cobertura de esta ejecución", () => {
  let value = transitionTour(emptyTourState(), { action: "offer", revision: 0 }, caps);
  value = transitionTour(value, { action: "start", repeat: true, revision: value.revision }, caps);
  value = transitionTour(value, { action: "move", stepId: "points", revision: value.revision }, caps);
  assert.equal(value.current, "points"); assert.deepEqual(value.covered, []);
  value = transitionTour(value, { action: "defer", stepId: "points", revision: value.revision }, caps);
  value = normalizeTourState(JSON.parse(JSON.stringify(value)));
  value = transitionTour(value, { action: "complete", revision: value.revision }, caps);
  assert.equal(value.status, "running"); assert.ok(value.deferred.includes("points"));
  for (const id of value.pending) value = transitionTour(value, { action: "visit", stepId: id, revision: value.revision }, caps);
  value = transitionTour(value, { action: "complete", revision: value.revision }, caps);
  assert.equal(value.status, "completed");
  value = transitionTour(value, { action: "start", repeat: true, revision: value.revision }, caps);
  assert.deepEqual(value.covered, []); assert.ok(value.seen.includes("points"));
});

test("un cambio de servicio durante un recorrido activo incorpora lo nuevo sin perder el paso actual", () => {
  const classes = { ...caps, personalized: false, routine: false };
  let value = transitionTour(emptyTourState(), { action: "offer", revision: 0 }, classes);
  value = transitionTour(value, { action: "start", revision: value.revision }, classes);
  value = transitionTour(value, { action: "move", stepId: "fee", revision: value.revision }, classes);
  value = transitionTour(value, { action: "offer", revision: value.revision }, caps);
  assert.equal(value.current, "fee"); assert.ok(value.pending.includes("routine")); assert.ok(value.pending.includes("training"));
  assert.deepEqual(value.pending, availableTourSteps(caps).map(item => item.id));
});
