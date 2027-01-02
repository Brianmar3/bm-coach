// Opt-in integration validation. Requires a NEW, disposable local PostgreSQL DB.
// No .env loading; deliberately rejects remote, default-port and non-QA databases.
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { buildSuggestedTrainingBlocks } from '../lib/suggested-training-blocks.ts';
import { routineSeriesMetrics } from '../lib/routine-metrics.ts';
import * as routines from '../lib/rutinas.ts';
import * as policy from '../lib/workspace-access.ts';
import { coachedStudentsWhere } from '../lib/coached-students.ts';
import { removeRoutineDay } from '../lib/routine-day-removal.ts';
import { printRoutineFixture } from './routine-pdf-fixtures.ts';
const url = new URL(process.env.DATABASE_URL || 'file:missing');
assert.equal(url.protocol, 'postgresql:');
assert.equal(url.hostname, '127.0.0.1');
assert.equal(url.port, '55483');
assert.equal(url.pathname, '/arez_day_removal_qa');
const require = createRequire(import.meta.url);
const { PrismaClient, Prisma } = require('@prisma/client');
const ts = require('typescript');
const prisma = new PrismaClient({ datasources: { db: { url: url.href } } });
const json = value => JSON.parse(JSON.stringify(value));
let workspaceId = 'day-qa-a';
const imports = {
  '@prisma/client': { Prisma }, '@/lib/rutinas': routines, '@/lib/prisma': { prisma },
  '@/lib/coached-students': { coachedStudentsWhere }, '@/lib/workspace-access': policy,
  '@/lib/admin-api-auth': { requireAdminApiResponse: async () => null },
  '@/lib/trainer-session-revocation': {}, 'next/headers': {}, '@/lib/admin-auth': {}, 'server-only': {},
};
function load(path) {
  const exports = {};
  const code = ts.transpileModule(readFileSync(path, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
  new Function('require', 'exports', code)(name => {
    assert.ok(name in imports, `Unexpected import ${name}`); return imports[name];
  }, exports);
  return exports;
}
const workspace = load('lib/trainer-workspace.ts');
// Only the signed-in session is supplied by the harness. Resource authorization,
// route handlers, validation, transactions and serialization are production code.
imports['@/lib/trainer-workspace'] = { ...workspace, requireTrainerWorkspace: async () => ({ workspaceId, userId: 'qa-trainer' }) };
const api = load('app/api/rutinas/[id]/route.ts');
const results = [];
async function read(id) {
  const response = await api.GET(new Request('http://localhost/api/rutinas/'+id), { params: Promise.resolve({ id }) });
  assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
  return response.json();
}
async function put(id, input) {
  return api.PUT(new Request('http://localhost/api/rutinas/'+id, { method: 'PUT', body: JSON.stringify(input) }), { params: Promise.resolve({ id }) });
}
async function seed(id, ws, { empty = false, active = false, history = 'none', index = 1 } = {}) {
  const studentId = id+'-student';
  if (active || history !== 'none') await prisma.studentRecord.create({ data: { id: studentId, workspaceId: ws, data: { firstName: 'Alumno', lastName: id, accountType: 'COACHED' } } });
  const input = printRoutineFixture(1);
  input.days = input.days.slice(0, 3).map((day, i) => ({ ...day, name: i === 1 ? 'Piernas personalizado' : `Día ${i+1}`,
    ...(empty ? { blocks: [], exercises: [], objective: '', warmup: '', observations: '', estimatedMinutes: null } : {}) }));
  input.days.forEach(day => day.blocks.forEach((block, i) => { block.order = i+1; block.exercises.forEach((exercise, j) => exercise.order = j+1); }));
  input.name = id; input.status = active ? 'activa' : 'borrador'; input.studentIds = active ? [studentId] : [];
  await prisma.trainingRoutine.create({ data: { id, workspaceId: ws, ...routines.routineData(input) } });
  await prisma.$transaction(tx => routines.createRoutineDays(tx, id, input.days));
  if (active) await prisma.trainingRoutineAssignment.create({ data: { routineId: id, studentId } });
  const record = await prisma.trainingRoutine.findUniqueOrThrow({ where: { id }, include: routines.routineInclude });
  const day = record.days[index], block = day.blocks[0], exercise = block?.exercises[0];
  if (history === 'comment') {
    await prisma.followUpComment.create({ data: { studentId, exerciseId: exercise.id, author: 'STUDENT', context: 'EXERCISE', category: 'FEEDBACK', body: 'Comentario histórico de ensayo' } });
  } else if (history !== 'none') {
    const session = await prisma.workoutSession.create({ data: { studentId, routineId: id, dayId: history === 'session' ? day.id : null,
      routineNameSnapshot: id, routineDayNumberSnapshot: day.dayNumber, routineDayNameSnapshot: day.name,
      date: new Date('2027-01-03T00:00:00Z'), startTime: '10:00', status: 'COMPLETED', finalComment: 'Historial de ensayo' } });
    if (history === 'block') await prisma.workoutBlockLog.create({ data: { sessionId: session.id, blockId: block.id, blockReferenceId: block.id,
      blockName: block.name, blockType: block.type, blockOrder: block.order, blockConfiguration: { rounds: 8 }, exercisesSnapshot: json(block.exercises), result: { rounds: 7 }, completed: true } });
    if (history === 'exercise') {
      const log = await prisma.workoutExerciseLog.create({ data: { sessionId: session.id, exerciseId: exercise.id, exerciseReferenceId: exercise.id, exerciseName: exercise.name, routineDayNumber: day.dayNumber } });
      await prisma.workoutSetLog.create({ data: { exerciseLogId: log.id, setNumber: 1, weight: 35, repetitions: 10, completed: true } });
    }
  }
  return { day, block, exercise };
}
async function historicalSnapshot() {
  const snapshot = {};
  for (const model of ['workoutSession', 'workoutBlockLog', 'workoutExerciseLog', 'workoutSetLog', 'followUpComment']) snapshot[model] = json(await prisma[model].findMany({ orderBy: { id: 'asc' } }));
  return snapshot;
}
async function controlsSnapshot() {
  return json({ students: await prisma.studentRecord.findMany({ orderBy: { id: 'asc' } }),
    routines: await prisma.trainingRoutine.findMany({ where: { id: { startsWith: 'control-' } }, orderBy: { id: 'asc' }, include: {
      days: { orderBy: { dayNumber: 'asc' }, include: { blocks: { orderBy: { order: 'asc' }, include: { exercises: true } }, exercises: true } }, assignments: true, versions: true,
    } }) });
}
async function otherRoutinesSnapshot(id) {
  return json(await prisma.trainingRoutine.findMany({ where: { id: { not: id } }, orderBy: { id: 'asc' }, include: {
    days: { orderBy: { id: 'asc' }, include: { blocks: { orderBy: { id: 'asc' }, include: { exercises: { orderBy: { id: 'asc' } } } }, exercises: { orderBy: { id: 'asc' } } } },
    assignments: { orderBy: { studentId: 'asc' } }, versions: { orderBy: { version: 'asc' } },
  } }));
}
try {
  assert.equal(await prisma.workspace.count(), 0, 'Refusing to use a non-empty test DB');
  const [{ version, address, port, database }] = await prisma.$queryRaw`SELECT version(), host(inet_server_addr()) AS address, inet_server_port() AS port, current_database() AS database`;
  assert.equal(address, '127.0.0.1'); assert.equal(port, 55483); assert.equal(database, 'arez_day_removal_qa');
  for (const ws of ['day-qa-a', 'day-qa-b']) {
    await prisma.workspace.create({ data: { id: ws, name: ws, slug: ws, timeZone: 'America/Argentina/Cordoba' } });
    await prisma.studentRecord.create({ data: { id: ws+'-student', workspaceId: ws, data: { firstName: 'Alumno', lastName: ws, accountType: 'COACHED' } } });
  }
  await seed('control-same-workspace', 'day-qa-a', { active: true, history: 'exercise' });
  await seed('control-other-workspace', 'day-qa-b', { active: true, history: 'block' });
  await seed('control-archived', 'day-qa-a', { active: true, history: 'exercise' });
  await prisma.trainingRoutine.update({where:{id:'control-archived'},data:{status:'ARCHIVADA'}});
  const cases = [];
  let caseNumber = 0;
  for (const settings of [
    ...[true, false].flatMap(empty => [0, 1, 2].map(index => ({ empty, index, history: 'none', active: false }))),
    ...['session', 'block', 'exercise', 'comment'].flatMap(history => [0, 1, 2].map(index => ({ empty: false, index, history, active: true }))),
  ]) {
    const id = `test-${++caseNumber}`;
    const removed = await seed(id, workspaceId, settings);
    cases.push({ id, settings, removed });
  }
  // Persist a fresh corrected suggested block and a subsequent manual override.
  await seed('muscle-insertion-qa',workspaceId);
  const muscleBefore=await read('muscle-insertion-qa');
  const catalog=JSON.parse(readFileSync('data/bm-exercise-library.json','utf8'));
  const suggested=buildSuggestedTrainingBlocks(catalog).find(block=>block.name==='Espalda');
  const historyBeforeMuscles=await historicalSnapshot();
  const muscleDays=muscleBefore.days.map((day,index)=>index ? day : {...day,blocks:[{...day.blocks[0],...suggested.content,exercises:suggested.content.exercises.map(exercise=>({...exercise,sets:4}))}]});
  let muscleResponse=await put(muscleBefore.id,{...muscleBefore,days:muscleDays,expectedUpdatedAt:muscleBefore.updatedAt});
  assert.equal(muscleResponse.status,200,JSON.stringify(await muscleResponse.clone().json()));
  await prisma.$disconnect();
  const muscleSaved=await read(muscleBefore.id);
  const savedBlock=muscleSaved.days[0].blocks[0];
  assert.deepEqual(savedBlock.exercises.map(e=>e.muscleGroup),['Espalda','Espalda','Espalda']);
  assert.equal(routineSeriesMetrics({days:[muscleSaved.days[0]]}).totalSeries,12);
  savedBlock.exercises[0].muscleGroup='Bíceps';
  muscleResponse=await put(muscleSaved.id,{...muscleSaved,expectedUpdatedAt:muscleSaved.updatedAt});
  assert.equal(muscleResponse.status,200);
  await prisma.$disconnect();
  assert.equal((await read(muscleSaved.id)).days[0].blocks[0].exercises[0].muscleGroup,'Bíceps');
  assert.deepEqual(await historicalSnapshot(),historyBeforeMuscles);
  console.log('PASS corrected primary muscles persist after reopening; manual override preserved; history unchanged.');
  const controls = await controlsSnapshot();
  for (const { id, settings, removed } of cases) {
    const before = await read(id);
    const assignments = json(await prisma.trainingRoutineAssignment.findMany({ where: { routineId: id } }));
    const history = await historicalSnapshot();
    const others = await otherRoutinesSnapshot(id);
    const result = removeRoutineDay(before.days.map(d => ({ ...d, clientId: d.id })), removed.day.id, removed.day.id);
    const response = await put(id, { ...before, days: result.days, expectedUpdatedAt: before.updatedAt });
    assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
    // Disconnect before GET: the read must come from PostgreSQL, never a JS cache.
    await prisma.$disconnect();
    const reopened = await read(id);
    assert.deepEqual(reopened.days.map(d => d.id), result.days.map(d => d.id));
    assert.deepEqual(reopened.days.map(d => d.dayNumber), [1, 2]);
    assert.deepEqual(reopened.days.map(d => d.name), result.days.map(d => d.name));
    assert.deepEqual(reopened.days, json((await response.json()).days));
    assert.equal(reopened.status, before.status);
    assert.deepEqual(json(await prisma.trainingRoutineAssignment.findMany({ where: { routineId: id } })), assignments);
    const savedRemoved = await prisma.trainingRoutineDay.findUnique({ where: { id: removed.day.id }, include: { blocks: true, exercises: true } });
    if (settings.history === 'none') {
      assert.equal(savedRemoved, null);
      if (removed.block) assert.equal(await prisma.trainingRoutineBlock.count({ where: { id: removed.block.id } }), 0);
      if (removed.exercise) assert.equal(await prisma.trainingRoutineExercise.count({ where: { id: removed.exercise.id } }), 0);
    } else {
      assert.equal(savedRemoved.active, false); assert.ok(savedRemoved.archivedAt);
      assert.ok(savedRemoved.blocks.every(b => !b.active && b.archivedAt));
      assert.ok(savedRemoved.exercises.every(e => !e.active && e.archivedAt));
    }
    assert.deepEqual(await historicalSnapshot(), history, 'Historical rows or foreign keys changed');
    assert.deepEqual(await controlsSnapshot(), controls, 'Other routines/clients changed');
    assert.deepEqual(await otherRoutinesSnapshot(id), others, 'Another routine changed');
    // A subsequent save must also leave the archived day and its history intact.
    const again = await put(id, { ...reopened, objective: reopened.objective+' — revisión', expectedUpdatedAt: reopened.updatedAt });
    assert.equal(again.status, 200, JSON.stringify(await again.clone().json()));
    await prisma.$disconnect();
    assert.deepEqual((await read(id)).days, reopened.days);
    assert.deepEqual(await historicalSnapshot(), history);
    assert.deepEqual(await controlsSnapshot(), controls);
    assert.deepEqual(await otherRoutinesSnapshot(id), others);
    assert.ok(await prisma.trainingRoutineVersion.count({ where: { routineId: id } }) >= 2);
    results.push({ ...settings, savedAndReopened: true, historyUnchanged: true, controlsUnchanged: true });
    console.log(`PASS ${id}: ${JSON.stringify(settings)}`);
  }
  const target = await read('test-1');
  const completeSnapshot = async () => json(await prisma.trainingRoutine.findMany({ orderBy: { id: 'asc' }, include: { days: true, assignments: true, versions: true } }));
  const unchanged = await completeSnapshot();
  workspaceId = 'day-qa-b';
  assert.equal((await put(target.id, { ...target, days: target.days.slice(1) })).status, 404);
  workspaceId = 'day-qa-a';
  assert.equal((await put(target.id, { ...target, days: [], expectedUpdatedAt: target.updatedAt })).status, 400);
  const remaining = removeRoutineDay(target.days.map(d => ({ ...d, clientId: d.id })), target.days[0].id, target.days[0].id).days;
  assert.equal((await put(target.id, { ...target, days: remaining, expectedUpdatedAt: '2000-01-01T00:00:00.000Z' })).status, 409);
  assert.deepEqual(await completeSnapshot(), unchanged);
  assert.deepEqual(await controlsSnapshot(), controls);
  const evidence = { branch: 'codex/routine-editor-premium-v2-1', database: { version, address, port, database }, cases: results, protectionChecks: ['foreign workspace: 404', 'zero days: 400', 'stale revision: 409'], productionAccessed: false, passed: true };
  writeFileSync('.vercel/day-removal-pg/result.json', JSON.stringify(evidence, null, 2)+'\n');
  console.log(`PASS: ${results.length} PostgreSQL persistence cases + 3 rejection checks; all historical rows and controls unchanged.`);
} finally { await prisma.$disconnect(); }
