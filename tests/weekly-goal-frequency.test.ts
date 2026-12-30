import test from "node:test";
import assert from "node:assert/strict";
import { buildSportsPointEvents, sportsTrainingDays, sportsWeeklyGoal, type SportsContract, type SportsActivity } from "../lib/sports-point-policy.ts";
import { serviceWeeklyBonus } from "../lib/service-weekly-bonus.ts";
import { personalizedMissionView, personalizedWeeklyGoal } from "../lib/personalized-weekly-goal.ts";
import { evaluateAutomaticAbsence } from "../lib/automatic-absence.ts";

const today = "2026-12-30", week = "2026-12-28";
const base: SportsContract = { start: "2026-12-23", end: today, active: true, serviceType: "CLASSES", frequencyDays: null, planName: "Nuevo plan 2 días", workspaceId: "super" };
const current: SportsContract = { ...base, start: today, end: null, frequencyDays: 2 };
const contracts = [current, base];
const activity = (date: string, kind: SportsActivity["kind"] = "class"): SportsActivity => ({ id: date + kind, date, kind, hasWeight: false });
const events = (periods: SportsContract[], days = [activity(week), activity(today)], asOf = today) => buildSportsPointEvents({ start: "2026-12-01", today: asOf, days, contracts: periods, achievements: [] });

test("frecuencia nula del lunes se completa desde el contrato vigente del mismo plan y espacio", () => {
  const goal = sportsWeeklyGoal(week, [], contracts, today);
  assert.equal(goal?.target, 2); assert.equal(goal?.progress, 0);
  assert.equal(sportsWeeklyGoal(week, [], [{ ...current, planName: "  NUEVO PLAN 2 DIAS " }, base], today)?.target, 2);
});

test("frecuencia válida de dos días se conserva ante un cambio a tres a mitad de semana", () => {
  const periods = [{ ...current, frequencyDays: 3 }, { ...base, frequencyDays: 2 }];
  assert.equal(sportsWeeklyGoal(week, [], periods, today)?.target, 2);
  assert.equal(sportsWeeklyGoal("2027-01-04", [], periods, "2027-01-04")?.target, 3);
});

test("alta a mitad de semana muestra objetivo, sin contar entrenamientos anteriores al ingreso", () => {
  const days = sportsTrainingDays([activity(week), activity(today)], [current], "CLASSES");
  const goal = sportsWeeklyGoal(week, days, [current], today);
  assert.equal(goal?.target, 2); assert.equal(goal?.progress, 1);
  assert.equal(goal?.completedAt, null);
  assert.equal(evaluateAutomaticAbsence({ start: week, today: "2027-01-04", expected: 2, mode: "FLEXIBLE", eligible: false,
    exception: null, facts: [{ key: "first", date: today, status: "PRESENT", held: true, assigned: false }] }).absences.length, 0);
});

test("sin frecuencia válida no se inventa una meta ni una bonificación", () => {
  const periods = [{ ...current, frequencyDays: null }, base];
  assert.equal(sportsWeeklyGoal(week, [], periods, today), null);
  assert.equal(events(periods).filter(event => event.eventType === "WEEKLY_MISSION").length, 0);
});

test("otro plan, espacio, modalidad o identidad no verificable no completa una frecuencia nula", () => {
  for (const change of [{ planName: "Otro plan" }, { workspaceId: "another" }, { serviceType: "MIXED" as const }, { planName: "" }, { active: false }]) {
    assert.equal(sportsWeeklyGoal(week, [], [{ ...current, ...change }, base], today), null);
  }
  assert.equal(sportsWeeklyGoal(week, [], [current, { ...base, workspaceId: undefined }], today), null);
  // A known initial frequency remains stable even if the new plan has another target.
  assert.equal(sportsWeeklyGoal(week, [], [{ ...current, planName: "Otro plan", frequencyDays: 3 }, { ...base, frequencyDays: 2 }], today)?.target, 2);
});

test("contratos futuros no participan, incluso para un alta nueva", () => {
  const future = { ...current, start: "2026-12-31" };
  assert.equal(sportsWeeklyGoal(week, [], [future, { ...base, end: future.start }], today), null);
  assert.equal(sportsWeeklyGoal(week, [], [future], today), null);
  assert.equal(sportsWeeklyGoal("2027-01-04", [], contracts, today), null);
});

test("objetivo visible y bono comparten frecuencia; la clave semanal evita duplicaciones", () => {
  const days = [activity(week), activity(today)];
  const visible = sportsWeeklyGoal(week, days, contracts, today)!;
  assert.equal(visible.target, 2); assert.equal(visible.completedAt, today);
  const ledger = new Map<string, number>();
  for (let repeat = 0; repeat < 4; repeat++) {
    const resolved = serviceWeeklyBonus(events(contracts, days), { today, start: "2026-12-01", serviceType: "CLASSES", contracts, goal: null,
      previous: [...ledger.keys()].map(eventKey => ({ eventKey, active: true })) });
    for (const event of resolved.events.filter(event => event.eventType === "WEEKLY_MISSION")) ledger.set(event.eventKey, event.points);
  }
  assert.deepEqual([...ledger], [["sports:weekly:2026-12-28", 5]]);
});

test("no agrega bonos de recuperación a semanas cerradas y conserva los ya ganados", () => {
  const asOf = "2027-01-04", historicalEvents = events(contracts, undefined, asOf);
  assert.equal(sportsWeeklyGoal(week, [], contracts, asOf), null);
  assert.equal(historicalEvents.some(event => event.eventType === "WEEKLY_MISSION"), false);
  const input = { today: asOf, start: "2026-12-01", serviceType: "CLASSES" as const, contracts, goal: null };
  assert.deepEqual(serviceWeeklyBonus(historicalEvents, { ...input, previous: [] }).preserved, []);
  assert.deepEqual(serviceWeeklyBonus(historicalEvents, { ...input, previous: [{ eventKey: "sports:weekly:2026-12-28", active: true }] }).preserved, ["sports:weekly:2026-12-28"]);
  assert.deepEqual(serviceWeeklyBonus(historicalEvents, { ...input, previous: [{ eventKey: "sports:weekly:2026-12-28", active: false }] }).preserved, []);
  const laterPlanChange = [{ ...current, start: "2027-01-01", planName: "Otro plan" }, { ...current, end: "2027-01-01" }, base];
  assert.deepEqual(serviceWeeklyBonus([], { ...input, contracts: laterPlanChange, previous: [{ eventKey: "sports:weekly:2026-12-28", active: true }] }).preserved, ["sports:weekly:2026-12-28"]);
});

test("Mixto recupera solo la frecuencia sin cambiar su regla de días combinados ni duplicar el bono", () => {
  const periods = contracts.map(contract => ({ ...contract, serviceType: "MIXED" as const }));
  const combined = sportsTrainingDays([activity(week), activity(today, "routine")], periods, "MIXED");
  assert.equal(sportsWeeklyGoal(week, combined.filter(day => day.kind === "class"), periods, today)?.target, 2);
  const resolved = serviceWeeklyBonus(events(periods, combined), { today, start: "2026-12-01", serviceType: "MIXED", contracts: periods, goal: null, previous: [] });
  assert.deepEqual(resolved.events.filter(event => event.eventType === "WEEKLY_MISSION").map(event => event.points), [5]);
});

test("Personalizado conserva la meta definida por la rutina y no usa la recuperación comercial", () => {
  const periods = contracts.map(contract => ({ ...contract, serviceType: "PERSONALIZED" as const }));
  assert.equal(sportsWeeklyGoal(week, [], periods, today), null);
  const routine = { id: "routine", days: [{ id: "day-one", dayNumber: 1 }, { id: "day-two", dayNumber: 2 }, { id: "day-three", dayNumber: 3 }] };
  const goal = personalizedWeeklyGoal(today, routine, []);
  assert.equal(personalizedMissionView(goal, 5).target, 3);
  assert.equal(serviceWeeklyBonus(events(periods, [activity(today, "routine")]), { today, start: "2026-12-01", serviceType: "PERSONALIZED", contracts: periods, goal, previous: [] }).events.some(event => event.eventType === "WEEKLY_MISSION"), false);
});
