import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import * as routines from '../lib/rutinas.ts';
import { printRoutineFixture } from './routine-pdf-fixtures.ts';
const require = createRequire(import.meta.url), ts = require('typescript'), { Prisma } = require('@prisma/client');
const code = ts.transpileModule(readFileSync('app/api/rutinas/[id]/route.ts', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText;
function setup(history = 'none', active = false, { authorized = true, workspace = true } = {}) {
    const source = printRoutineFixture(1);
    source.days = source.days.slice(0, 3);
    source.studentIds = [];
    source.days.forEach(day => day.blocks.forEach((block, i) => { block.order = i + 1; block.exercises.forEach((exercise, j) => { exercise.id = day.id + '-' + exercise.id; exercise.order = j + 1; }); }));
    let db = { ...source, kind: 'ASSIGNED', status: active ? 'ACTIVA' : 'BORRADOR', level: 'INTERMEDIO', startDate: null, createdAt: new Date('2027-01-01'), updatedAt: new Date('2027-01-01'), archivedAt: null, assignments: [], days: source.days.map(day => { const blocks = day.blocks.map(block => ({ ...block, active: true, archivedAt: null, exercises: block.exercises.map(ex => ({ ...ex, active: true, workoutLogs: [], followUpComments: [] })), workoutLogs: [] })); return { ...day, active: true, archivedAt: null, blocks, exercises: blocks.flatMap(b => b.exercises), workoutSessions: [] }; }) };
    if (active) {
        source.studentIds = ['student-a'];
        db.assignments = [{ id: 'assignment-a', studentId: 'student-a', active: true, archivedAt: null }];
    }
    ;
    const removed = db.days[1], events = [];
    if (history === 'session')
        removed.workoutSessions.push({ id: 'completed-session', score: 80 });
    if (history === 'block')
        removed.blocks[0].workoutLogs.push({ id: 'completed-block', rounds: 7 });
    if (history === 'exercise')
        removed.exercises[0].workoutLogs.push({ id: 'completed-exercise', weight: 42 });
    if (history === 'comment')
        removed.exercises[0].followUpComments.push({ id: 'private-comment', comment: 'Progreso conservado' });
    const historical = structuredClone({ sessions: removed.workoutSessions, blockLogs: removed.blocks[0].workoutLogs, exerciseLogs: removed.exercises[0].workoutLogs, comments: removed.exercises[0].followUpComments });
    const projected = () => ({ ...structuredClone(db), days: structuredClone(db.days.filter(d => d.active)) });
    const tx = { trainingRoutine: { findUnique: async (q) => q.include?.days?.where ? projected() : structuredClone(db), findUniqueOrThrow: async () => projected(), update: async (q) => { Object.assign(db, q.data); events.push(['routine', q]); return db; } },
        trainingRoutineDay: { updateMany: async (q) => { for (const d of db.days)
                if (d.active)
                    Object.assign(d, q.data); }, update: async (q) => { const d = db.days.find(d => d.id === q.where.id); assert.ok(d); Object.assign(d, q.data); events.push(['day-update', q]); return d; }, delete: async (q) => { events.push(['day-delete', q]); db.days = db.days.filter(d => d.id !== q.where.id); } },
        trainingRoutineBlock: { updateMany: async (q) => { for (const d of db.days)
                if (d.id === q.where.routineDayId)
                    for (const b of d.blocks)
                        if (b.active)
                            Object.assign(b, q.data); }, update: async (q) => { const b = db.days.flatMap(d => d.blocks).find(b => b.id === q.where.id); assert.ok(b); Object.assign(b, q.data); return b; }, delete: async () => assert.fail('Unexpected block delete') },
        trainingRoutineExercise: { update: async (q) => { const e = db.days.flatMap(d => d.exercises).find(e => e.id === q.where.id); assert.ok(e); Object.assign(e, q.data); return e; }, updateMany: async (q) => { for (const d of db.days)
                if (d.id === q.where.dayId)
                    for (const e of d.exercises)
                        if (e.active)
                            Object.assign(e, q.data); }, delete: async () => assert.fail('Unexpected exercise delete') },
        trainingRoutineAssignment: { update: async (q) => { assert.equal(q.where.routineId_studentId.studentId, "student-a"); assert.equal(q.data.active, true); Object.assign(db.assignments[0], q.data); }, findMany: async () => [], createMany: async () => assert.fail('Assignments must not change') }, trainingRoutineVersion: { aggregate: async () => ({ _max: { version: 1 } }), create: async (q) => { events.push(['version', q]); } } };
    const imports = { '@prisma/client': { Prisma }, '@/lib/rutinas': { ...routines, serializeRoutine: r => ({ ...source, status: r.status, days: r.days }) }, '@/lib/prisma': { prisma: { ...tx, studentRecord: { count: async () => active ? 1 : 0 }, $transaction: async (run) => run(tx) } }, '@/lib/admin-api-auth': { requireAdminApiResponse: async () => authorized ? null : Response.json({}, { status: 401 }) }, '@/lib/trainer-workspace': { requireTrainerWorkspace: async () => { if (!authorized)
                throw Error('missing'); return { workspaceId: 'trusted-workspace' }; }, assertRoutineInWorkspace: async (id, workspaceId) => { assert.equal(workspaceId, 'trusted-workspace'); if (!workspace)
                throw Error('missing'); } }, '@/lib/workspace-access': { isWorkspaceResourceNotFound: error => error.message === 'missing' }, '@/lib/coached-students': { coachedStudentsWhere: {} } };
    const route = {};
    new Function('require', 'exports', code)(name => { assert.ok(name in imports, name); return imports[name]; }, route);
    const input = { ...source, status: 'borrador', days: source.days.filter(d => d.id !== removed.id).map((d, i) => ({ ...d, dayNumber: i + 1 })), expectedUpdatedAt: db.updatedAt.toISOString() };
    const context = { params: Promise.resolve({ id: source.id }) };
    return { db: () => db, removed, events, historical, input, save: body => route.PUT(new Request('https://local/api/rutinas/test', { method: 'PUT', body: JSON.stringify(body ?? input) }), context), reopen: () => route.GET(new Request('https://local/api/rutinas/test'), context) };
}
for (const history of ['none', 'session', 'block', 'exercise', 'comment'])
    test('guardar y reabrir conserva días restantes y protege historial: ' + history, async () => {
        const api = setup(history, true), response = await api.save();
        assert.equal(response.status, 200, JSON.stringify(await response.clone().json()));
        assert.equal(api.db().status, 'ACTIVA');
        assert.deepEqual(api.db().assignments, [{ id: 'assignment-a', studentId: 'student-a', active: true, archivedAt: null }]);
        const reopened = await api.reopen();
        assert.equal(reopened.status, 200);
        const result = await reopened.json();
        assert.deepEqual(result.days.map(d => d.id), ['day-0', 'day-2']);
        assert.deepEqual(result.days.map(d => d.dayNumber), [1, 2]);
        assert.equal(result.days[1].name, 'Tabata 20/10');
        if (history === 'none')
            assert.ok(api.events.some(([kind, q]) => kind === 'day-delete' && q.where.id === 'day-1'));
        else {
            assert.equal(api.removed.active, false);
            assert.ok(api.removed.archivedAt);
            assert.ok(api.removed.blocks.every(b => !b.active));
            assert.ok(api.removed.exercises.every(e => !e.active));
            assert.ok(!api.events.some(([kind]) => kind === 'day-delete'));
            assert.deepEqual({ sessions: api.removed.workoutSessions, blockLogs: api.removed.blocks[0].workoutLogs, exerciseLogs: api.removed.exercises[0].workoutLogs, comments: api.removed.exercises[0].followUpComments }, api.historical);
        }
        assert.ok(api.events.some(([kind]) => kind === 'version'));
    });
test('sin sesión, otro workspace, revisión vencida y cero días no permiten persistir la eliminación', async () => {
    for (const [settings, status] of [[{ authorized: false }, 404], [{ workspace: false }, 404]]) {
        const api = setup('session', false, settings);
        assert.equal((await api.save()).status, status);
        assert.equal(api.events.length, 0);
    }
    const stale = setup('session');
    assert.equal((await stale.save({ ...stale.input, expectedUpdatedAt: '2000-01-01T00:00:00.000Z' })).status, 409);
    assert.equal(stale.events.length, 0);
    const empty = setup('session');
    assert.equal((await empty.save({ ...empty.input, days: [] })).status, 400);
    assert.equal(empty.events.length, 0);
});
