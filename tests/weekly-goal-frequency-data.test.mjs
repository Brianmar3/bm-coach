import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { createRequire } from 'node:module';
const requireDependency = createRequire(import.meta.url);

function loadWith(overrides) {
  const cache = new Map();
  function load(file) {
    file = path.resolve(file);
    if (cache.has(file)) return cache.get(file).exports;
    const record = { exports: {} }; cache.set(file, record);
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    const resolve = name => {
      if (Object.hasOwn(overrides, name)) return overrides[name];
      if (name === 'server-only') return {};
      if (!name.startsWith('@/') && !name.startsWith('.')) return requireDependency(name);
      const base = name.startsWith('@/') ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
      return load([base + '.ts', base].find(fs.existsSync));
    };
    new Function('require', 'module', 'exports', code)(resolve, record, record.exports);
    return record.exports;
  }
  return load;
}

test('el objetivo real carga identidad del contrato, respeta el espacio y no necesita pagos ni asistencias', async () => {
  const date = value => new Date(value + 'T00:00:00Z');
  const old = { startDate: date('2026-12-23'), endDate: date('2026-12-30'), frequencyDays: null, status: 'ACTIVE', serviceType: 'CLASSES', planName: 'Plan 2 días' };
  const current = { ...old, startDate: date('2026-12-30'), endDate: null, frequencyDays: 2 };
  let currentId = '';
  const records = {
    super: { workspaceId: 'super-workspace', serviceType: 'CLASSES', data: { status: 'activo', lifecycleStatus: 'activo' }, membershipHistory: [current, old] },
    bm: { workspaceId: 'bm-workspace', serviceType: 'CLASSES', data: { status: 'activo' }, membershipHistory: [] },
  };
  const db = {
    studentRecord: {
      findUnique: async ({ where, select }) => {
        currentId = where.id;
        assert.equal(select.membershipHistory.select.planName, true);
        return records[where.id];
      },
      findUniqueOrThrow: async ({ where }) => ({ workspaceId: records[where.id].workspaceId }),
    },
    classOccurrence: { findMany: async ({ where }) => { assert.equal(where.workspaceId, records[currentId].workspaceId); return []; } },
    workoutSession: { findMany: async ({ where }) => { assert.equal(where.studentId, currentId); return []; } },
    classWorkoutLog: { findMany: async ({ where }) => { assert.equal(where.studentId, currentId); assert.equal(where.occurrence.workspaceId, records[currentId].workspaceId); return []; } },
  };
  const load = loadWith({ '@/lib/prisma': { prisma: db },
    '@/lib/portal-attendance-data': { loadPortalAttendanceRange: async (id, workspace, _from, _end, tx) => { assert.equal(tx, db); assert.equal(workspace, records[id].workspaceId); return []; } },
    '@/lib/personalized-weekly-goal-data': { loadPersonalizedWeeklyGoal: async () => ({ weekStart: '2026-12-28', weekEnd: '2027-01-03', routineId: 'routine', target: 3, progress: 0, completedAt: null, unavailable: null }) },
  });
  const { loadSportsWeeklyMission } = load('lib/sports-point-data.ts');
  const goal = await loadSportsWeeklyMission('super', '2026-12-01', '2026-12-30');
  assert.equal(goal.target, 2); assert.equal(goal.progress, 0);
  assert.equal(await loadSportsWeeklyMission('bm', '2026-12-01', '2026-12-30'), null);
  assert.equal(await loadSportsWeeklyMission('super', '2026-12-01', '2026-12-29'), null);
  records.super.data.status = 'inactivo';
  assert.equal(await loadSportsWeeklyMission('super', '2026-12-01', '2026-12-30'), null);
  records.super.data.status = 'activo';
  for (const mode of ['MIXED', 'PERSONALIZED']) {
    records.super.serviceType = mode;
    records.super.membershipHistory = [current, old].map(item => ({ ...item, serviceType: mode }));
    assert.equal((await loadSportsWeeklyMission('super', '2026-12-01', '2026-12-30')).target, mode === 'MIXED' ? 2 : 3);
  }
});

test('Súper Fitness exacto: identidad por planId del workspace y cadena completa hasta el renderizado', async () => {
  const date = value => new Date(value + 'T00:00:00Z');
  const workspaceId = 'cmubankgg003ql804turonpc8', planId = 'f6dacf91-78ed-400c-ad94-f28f17d97784';
  const initial = { startDate: date('2026-12-23'), endDate: date('2026-12-30'), frequencyDays: null, status: 'ACTIVE', serviceType: 'CLASSES', planName: '' };
  const current = { ...initial, startDate: date('2026-12-30'), endDate: null, frequencyDays: 2, planName: 'Nuevo plan 2 dias' };
  const record = { workspaceId, serviceType: 'CLASSES', data: { status: 'activo', lifecycleStatus: 'activo', planId },
    membershipHistory: [current, { ...current, endDate: date('2026-12-30'), status: 'INACTIVE' }, { ...current, endDate: date('2026-12-30') }, initial] };
  const settings = { workspaceId, data: { plans: [{ id: planId, name: 'Nuevo plan 2 dias', frequencyDays: 2, price: 30000 }] } };
  const db = {
    studentRecord: { findUnique: async () => record },
    coachSettingsRecord: { findFirst: async ({ where, select }) => { assert.equal(where.workspaceId, workspaceId); assert.equal(select.workspaceId, true); return settings; } },
    classOccurrence: { findMany: async ({ where }) => { assert.equal(where.workspaceId, workspaceId); return []; } },
    workoutSession: { findMany: async () => [] }, classWorkoutLog: { findMany: async () => [] },
  };
  const load = loadWith({ '@/lib/prisma': { prisma: db },
    '@/lib/portal-attendance-data': { loadPortalAttendanceRange: async (_id, workspace, _from, _end, tx) => { assert.equal(workspace, workspaceId); assert.equal(tx, db); return []; } },
  });
  const { loadSportsActivity, loadSportsWeeklyMission } = load('lib/sports-point-data.ts');
  const { recoveredWeeklyFrequency, sportsWeeklyGoal } = load('lib/sports-point-policy.ts');
  const { withWeeklyCelebrationState } = load('lib/weekly-celebration-state.ts');
  const { mergePortalRefresh } = load('lib/portal-weekly-mission-refresh.ts');
  const { weeklyCelebrationConfirmed } = load('lib/portal-celebrations.ts');
  const today = '2026-12-30', week = '2026-12-28';
  const activity = await loadSportsActivity('client', today, today, db);
  assert.equal(recoveredWeeklyFrequency(week, activity.contracts, today), 2);
  assert.equal(sportsWeeklyGoal(week, activity.days, activity.contracts, today).target, 2);
  const mission = await loadSportsWeeklyMission('client', '2026-12-01', today);
  assert.equal(mission.target, 2);
  const payload = await withWeeklyCelebrationState('client', mission);
  const data = mergePortalRefresh(null, { profile: { id: 'client', status: 'activo', serviceType: 'CLASSES' }, home: { weeklyMission: payload } }, today);
  assert.ok(data.home.weeklyMission);
  assert.equal(Boolean(data.home.weeklyMission && (!weeklyCelebrationConfirmed(data.home.weeklyMission, new Set()) || data.home.weeklyMission.state === 'COMPLETED')), true);
  for (const invalidId of ['missing-plan', 'legacy:plan']) {
    record.data.planId = invalidId;
    assert.equal(await loadSportsWeeklyMission('client', '2026-12-01', today), null);
  }
  record.data.planId = planId;
  settings.workspaceId = 'other-workspace';
  assert.equal(await loadSportsWeeklyMission('client', '2026-12-01', today), null);
  settings.workspaceId = workspaceId;
  settings.data.plans[0].name = 'Otro plan';
  assert.equal(await loadSportsWeeklyMission('client', '2026-12-01', today), null);
  settings.data.plans[0].name = 'Nuevo plan 2 dias';
  record.membershipHistory[0] = { ...current, planName: 'Otro contrato' };
  assert.equal(await loadSportsWeeklyMission('client', '2026-12-01', today), null);
});
