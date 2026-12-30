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
