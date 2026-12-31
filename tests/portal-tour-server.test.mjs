import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { createRequire } from 'node:module';
import { PGlite } from '@electric-sql/pglite';
const dependency = createRequire(import.meta.url);
function loader(overrides = {}) {
  const cache = new Map();
  function load(file) {
    file = path.resolve(file);
    if (cache.has(file)) return cache.get(file).exports;
    const record = { exports: {} }; cache.set(file, record);
    const resolve = name => {
      if (name in overrides) return overrides[name];
      if (name === 'server-only') return {};
      if (!name.startsWith('@/') && !name.startsWith('.')) return dependency(name);
      const base = name.startsWith('@/') ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
      return load([base + '.ts', base].find(fs.existsSync));
    };
    const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 } }).outputText;
    new Function('require', 'module', 'exports', code)(resolve, record, record.exports);
    return record.exports;
  }
  return load;
}
test('API: sesión, origen, aislamiento, concurrencia y estado persistido por cliente/workspace', async () => {
  let current = { studentId: 'a', credential: { mustChangePassword: false, student: { workspaceId: 'one', serviceType: 'CLASSES', data: { status: 'activo' } } } };
  const records = new Map();
  const db = { studentPortalTour: {
    findUnique: async ({ where }) => records.get(JSON.stringify(where.studentId_workspaceId_tourKey)) ?? null,
    upsert: async ({ where, create, update }) => { const key = JSON.stringify(where.studentId_workspaceId_tourKey); records.set(key, { ...create, ...(records.has(key) ? update : {}) }); },
  }, $transaction: async callback => callback(db) };
  const capabilities = { classes: true, routine: false, weekly: false, points: true, nutrition: true, assistant: false };
  const { GET, POST } = loader({ '@/lib/prisma': { prisma: db }, '@/lib/portal-auth': { getPortalSession: async () => current, validRequestOrigin: request => request.headers.get('origin') === 'https://local.test' }, '@/lib/student-onboarding': { onboardingIsComplete: () => true }, '@/lib/portal-tour-data': { portalTourCapabilities: async (id, workspace) => { assert.equal(id, current.studentId); assert.equal(workspace, current.credential.student.workspaceId); return capabilities; } } })('app/api/portal/tutorial/route.ts');
  const post = (body, origin = 'https://local.test') => POST(new Request('https://local.test/api/portal/tutorial', { method: 'POST', headers: { origin, 'Content-Type': 'application/json' }, body: JSON.stringify(body) }));
  assert.equal((await post({ action: 'offer', revision: 0 }, 'https://foreign.test')).status, 403);
  assert.equal((await post({ action: 'anything', revision: 0 })).status, 400);
  assert.equal((await post({ action: 'offer', revision: 0, studentId: 'b', workspaceId: 'two' })).status, 200);
  assert.equal(records.size, 1); assert.match([...records.keys()][0], /a.*one/);
  assert.equal((await post({ action: 'start', revision: 0 })).status, 409);
  assert.equal((await (await GET()).json()).state.revision, 1);
  current = { ...current, studentId: 'b' }; assert.equal((await (await GET()).json()).state.revision, 0);
  current = { ...current, studentId: 'a', credential: { ...current.credential, student: { ...current.credential.student, workspaceId: 'two' } } };
  assert.equal((await (await GET()).json()).state.revision, 0);
  current = null; assert.equal((await GET()).status, 401);
});
test('consulta de puntos en demostración no sincroniza ni recalcula movimientos', async () => {
  const db = { studentPointTransaction: { aggregate: async () => ({ _sum: { points: 28 } }), findMany: async () => [] } };
  const { loadStudentPointSummary } = loader({ '@/lib/prisma': { prisma: db } })('lib/student-points.ts');
  const result = await loadStudentPointSummary('a', 8, true);
  assert.equal(result.total, 28); assert.equal(result.monthlyTotal, 28);
});
test('misión y logros en lectura no crean misiones, bonificaciones ni reconstruyen registros', async () => {
  const db = {
    studentRecord: { findUnique: async () => ({ serviceType: 'CLASSES', data: { status: 'activo' } }) },
    studentWeeklyMission: { findUnique: async () => null },
    quickLogAchievement: { findMany: async () => [] }, quickLog: { count: async () => 2 },
  };
  const load = loader({ '@/lib/prisma': { prisma: db }, '@/lib/sports-point-policy': { activeSportsPointStart: () => null } });
  const { loadCurrentWeeklyMission } = load('lib/weekly-mission-data.ts');
  assert.equal(await loadCurrentWeeklyMission('a', '2026-12-31', true), null);
  const { loadQuickLogAchievements } = load('lib/quick-log-achievements.ts');
  const achievements = await loadQuickLogAchievements('a', undefined, true);
  assert.equal(achievements.length, 1); assert.equal(achievements[0].unlocked, false); assert.equal(achievements[0].progress, 2);
});
test('capacidades usan servicio real, rutina del espacio y configuración existente del asistente', async () => {
  let assigned = false, configured = false, consent = false;
  const { portalTourCapabilities } = loader({
    '@/lib/prisma': { prisma: { nutritionProfile: { findUnique: async ({ where }) => { assert.equal(where.studentId, 'a'); return { personalizationEnabled: true, consentAt: consent ? new Date() : null }; } } } },
    '@/lib/portal-service-access': { hasActivePortalRoutine: async (id, workspace) => { assert.equal(id, 'a'); assert.equal(workspace, 'one'); return assigned; } },
    '@/lib/sports-point-policy': { activeSportsPointStart: () => null },
    '@/lib/weekly-mission-data': { loadCurrentWeeklyMission: async (id, date, readOnly) => { assert.equal(id, 'a'); assert.equal(readOnly, true); return null; } },
    '@/lib/nutrition-ai': { nutritionAIStatus: () => ({ configured }) },
  })('lib/portal-tour-data.ts');
  for (const service of ['CLASSES', 'PERSONALIZED', 'MIXED']) {
    const c = await portalTourCapabilities('a', 'one', service, true);
    assert.equal(c.classes, service !== 'PERSONALIZED'); assert.equal(c.routine, false); assert.equal(c.weekly, false); assert.equal(c.assistant, false);
    assert.equal(c.points, service !== 'PERSONALIZED');
  }
  assigned = configured = true;
  assert.equal((await portalTourCapabilities('a', 'one', 'MIXED', false)).classes, false);
  assert.equal((await portalTourCapabilities('a', 'one', 'PERSONALIZED', true)).routine, true);
  assert.equal((await portalTourCapabilities('a', 'one', 'PERSONALIZED', true)).assistant, false);
  consent = true;
  assert.equal((await portalTourCapabilities('a', 'one', 'PERSONALIZED', true)).assistant, true);
});
test('migración aditiva: aislamiento, unicidad y borrado en cascada en Postgres local', async () => {
  const db = new PGlite();
  try {
    await db.exec('CREATE TABLE students (id TEXT PRIMARY KEY); INSERT INTO students VALUES (\'a\'), (\'b\');');
    await db.exec(fs.readFileSync('prisma/migrations/20261231120000_student_portal_tour/migration.sql', 'utf8'));
    const sql = 'INSERT INTO student_portal_tours VALUES ($1,$2,$3,$4,now())';
    await db.query(sql, ['a', 'one', 'welcome-v1', { seen: ['home'] }]);
    await db.query(sql, ['b', 'one', 'welcome-v1', { seen: [] }]);
    await db.query(sql, ['a', 'two', 'welcome-v1', { seen: [] }]);
    await assert.rejects(db.query(sql, ['a', 'one', 'welcome-v1', {}]), /duplicate key/);
    assert.equal((await db.query('SELECT * FROM student_portal_tours')).rows.length, 3);
    await db.query('DELETE FROM students WHERE id=$1', ['a']);
    assert.equal((await db.query('SELECT * FROM student_portal_tours')).rows.length, 1);
  } finally { await db.close(); }
});
