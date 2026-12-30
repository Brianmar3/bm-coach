import test from "node:test";
import assert from "node:assert/strict";
import { buildSportsPointEvents, recoveredWeeklyFrequency, sportsWeeklyGoal, type SportsContract } from "../lib/sports-point-policy.ts";
import { serviceWeeklyBonus } from "../lib/service-weekly-bonus.ts";

const week = "2026-12-28", today = "2026-12-30", workspaceId = "cmubankgg003ql804turonpc8";
const planId = "f6dacf91-78ed-400c-ad94-f28f17d97784";
const initial: SportsContract = { start: "2026-12-23", end: today, frequencyDays: null, planName: "", active: true, serviceType: "CLASSES", workspaceId };
const current: SportsContract = { ...initial, start: today, end: null, frequencyDays: 2, planName: "Nuevo plan 2 dias", verifiedPlanId: planId };
const contracts = [current, { ...current, end: today, active: false }, { ...current, end: today }, initial];
const days = [week, today].map(date => ({ id: date, date, kind: "class" as const, hasWeight: false }));
const events = (asOf = today) => buildSportsPointEvents({ start: "2026-12-01", today: asOf, contracts, days, achievements: [] });

test("caso exacto: contrato inicial vacío, dos intermedios sin duración y plan actual verificado", () => {
  assert.equal(recoveredWeeklyFrequency(week, contracts, today), 2);
  assert.equal(sportsWeeklyGoal(week, [], contracts, today)?.target, 2);
});

test("el plan inicial conocido diferente sigue bloqueado; el vacío no se confunde con otro plan", () => {
  assert.equal(recoveredWeeklyFrequency(week, [current, { ...initial, planName: "Otro plan" }], today), null);
  assert.equal(recoveredWeeklyFrequency(week, [current, { ...initial, frequencyDays: 3 }], today), null);
  assert.equal(sportsWeeklyGoal(week, [], [current, { ...initial, frequencyDays: 3 }], today)?.target, 3);
});

test("una transición efectiva por otro plan bloquea la recuperación, una fila sin vigencia no", () => {
  const different = { ...current, start: "2026-12-29", end: today, planName: "Otro plan" };
  assert.equal(recoveredWeeklyFrequency(week, [current, different, initial], today), null);
  assert.equal(recoveredWeeklyFrequency(week, [current, { ...different, start: today }, initial], today), 2);
});

test("sin verificación de planId o con un espacio diferente no se recupera la frecuencia", () => {
  for (const change of [{ verifiedPlanId: undefined }, { verifiedPlanId: "legacy:plan" }, { workspaceId: "other" }, { active: false }]) {
    assert.equal(recoveredWeeklyFrequency(week, [{ ...current, ...change }, initial], today), null);
  }
});

test("contratos futuros y sin vigencia efectiva no habilitan la excepción", () => {
  assert.equal(recoveredWeeklyFrequency(week, [current, initial], "2026-12-29"), null);
  assert.equal(recoveredWeeklyFrequency(week, [{ ...current, end: today }, initial], today), null);
  assert.equal(sportsWeeklyGoal(week, [], [{ ...current, end: today }], today), null);
});

test("la excepción no modifica semanas cerradas ni genera bonificaciones históricas", () => {
  assert.equal(recoveredWeeklyFrequency(week, contracts, "2027-01-04"), null);
  assert.equal(sportsWeeklyGoal(week, days, contracts, "2027-01-04"), null);
  assert.equal(events("2027-01-04").some(item => item.eventType === "WEEKLY_MISSION"), false);
  const input = { today: "2027-01-04", start: "2026-12-01", serviceType: "CLASSES" as const, contracts, goal: null };
  assert.deepEqual(serviceWeeklyBonus([], { ...input, previous: [] }).preserved, []);
  assert.deepEqual(serviceWeeklyBonus([], { ...input, previous: [{ eventKey: "sports:weekly:2026-12-28", active: true }] }).preserved, ["sports:weekly:2026-12-28"]);
});

test("el bono conserva su clave única y se obtiene con la misma meta que la tarjeta", () => {
  assert.equal(sportsWeeklyGoal(week, days, contracts, today)?.completedAt, today);
  const ledger = new Map<string, number>();
  for (let retry = 0; retry < 4; retry++) {
    for (const event of events().filter(item => item.eventType === "WEEKLY_MISSION")) ledger.set(event.eventKey, event.points);
  }
  assert.deepEqual([...ledger], [["sports:weekly:2026-12-28", 5]]);
});

test("Personalizado no adopta la frecuencia comercial de esta excepción", () => {
  assert.equal(recoveredWeeklyFrequency(week, contracts.map(contract => ({ ...contract, serviceType: "PERSONALIZED" })), today), null);
});

test("se conserva también la preservación histórica previa para contratos con nombre conocido", () => {
  const periods = [current, { ...current, start: "2026-12-29", end: today, planName: "Otro plan" }, { ...initial, planName: current.planName }];
  const result = serviceWeeklyBonus([], { today: "2027-01-04", start: "2026-12-01", serviceType: "CLASSES", contracts: periods, goal: null,
    previous: [{ eventKey: "sports:weekly:2026-12-28", active: true }] });
  assert.deepEqual(result.preserved, ["sports:weekly:2026-12-28"]);
});
