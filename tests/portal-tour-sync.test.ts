import test from 'node:test';
import assert from 'node:assert/strict';
import { emptyTourState, transitionTour, type TourAction, type TourCapabilities } from '../lib/portal-tour.ts';
import { commitTourAction, TourSyncError } from '../lib/portal-tour-sync.ts';

const capabilities: TourCapabilities = { classes: true, routine: false, weekly: false, points: true, nutrition: true, assistant: false };
const before = () => ({ state: emptyTourState(), capabilities });
for (const lostAfterCommit of [false, true]) test(`conexión interrumpida ${lostAfterCommit ? 'después' : 'antes'} de guardar: una sola aplicación`, async () => {
  const initial = before(); let remote = initial; let writes = 0, applied = 0;
  const result = await commitTourAction(initial, { action: 'offer' }, {
    read: async () => remote,
    write: async action => {
      writes++;
      if (!lostAfterCommit && writes === 1) throw new TypeError('offline');
      assert.equal(action.revision, remote.state.revision);
      remote = { ...remote, state: transitionTour(remote.state, action, capabilities) }; applied++;
      if (lostAfterCommit && writes === 1) throw new TypeError('lost reply');
      return remote;
    },
  });
  assert.equal(applied, 1); assert.equal(writes, lostAfterCommit ? 1 : 2); assert.deepEqual(result, remote);
});
test('interrupción sostenida: no inventa avance ni reintenta indefinidamente', async () => {
  const initial = before(); let writes = 0;
  await assert.rejects(commitTourAction(initial, { action: 'offer' }, { read: async () => initial, write: async () => { writes++; throw new TourSyncError('offline'); } }));
  assert.equal(writes, 2); assert.equal(initial.state.revision, 0);
});
test('otro dispositivo cambia el recorrido: conserva su revisión sin sobrescribirla', async () => {
  const initial = before(); const remote = { ...initial, state: transitionTour(initial.state, { action: 'skip', revision: 0 }, capabilities) };
  let writes = 0;
  await assert.rejects(commitTourAction(initial, { action: 'offer' }, { read: async () => remote, write: async () => { writes++; throw new TourSyncError('conflict', remote); } }), error => error instanceof TourSyncError && !error.retryable && error.snapshot === remote);
  assert.equal(writes, 1);
});
test('respuesta perdida al reanudar no reinicia los pasos aprendidos', async () => {
  let initial = before();
  for (const input of [{ action: 'offer' }, { action: 'start' }, { action: 'visit', stepId: 'home' }] as Omit<TourAction, 'revision'>[]) initial = { ...initial, state: transitionTour(initial.state, { ...input, revision: initial.state.revision }, capabilities) };
  let remote = initial; let writes = 0;
  const result = await commitTourAction(initial, { action: 'start' }, { read: async () => remote, write: async action => { writes++; remote = { ...remote, state: transitionTour(remote.state, action, capabilities) }; throw new TypeError('lost'); } });
  assert.equal(writes, 1); assert.deepEqual(result.state.covered, ['home']);
});
test('recorridos antiguos en (+) continúan en Mis registros conservando cobertura', () => {
  const state = { ...emptyTourState(), status: 'running' as const, current: 'records-entry', pending: ['home', 'records-entry', 'records'], covered: ['home'], offered: ['home', 'records-entry', 'records'] };
  const next = transitionTour(state, { action: 'start', revision: 0 }, capabilities);
  assert.equal(next.current, 'records'); assert.deepEqual(next.pending, ['home', 'records']); assert.deepEqual(next.covered, ['home']);
});
