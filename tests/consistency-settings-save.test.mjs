import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { afterEach, test } from 'node:test';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'https://qa.test/configuracion?seccion=notificaciones' });
for (const key of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Event', 'MouseEvent']) {
  Object.defineProperty(globalThis, key, { configurable: true, value: dom.window[key] });
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const React = require('react');
const { render, screen, cleanup, fireEvent, waitFor } = require('@testing-library/react');
const ts = require('typescript');
const source = file => readFileSync(file, 'utf8');
const empty = () => null;
const passthrough = ({ children }) => React.createElement('div', null, children);
function load(file, dependencies) {
  const record = { exports: {} };
  const code = ts.transpileModule(source(file), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX, target: ts.ScriptTarget.ES2022 } }).outputText;
  new Function('require', 'module', 'exports', code)(name => {
    if (name in dependencies) return dependencies[name];
    if (!name.startsWith('@/') && !name.startsWith('.')) return require(name);
    throw new Error(`Unexpected dependency: ${name}`);
  }, record, record.exports);
  return record.exports;
}
const store = load('lib/browser-store.ts', {});
const Page = load('app/configuracion/page.tsx', {
  '@/componentes/trainer-module-header': { TrainerModuleHeader: ({ title }) => React.createElement('h2', null, title) },
  '@/componentes/trainer-module-header.module.css': { default: {} },
  '@/componentes/keyboard-dialog': { preventImplicitSubmit: () => {} },
  '@/componentes/icons': new Proxy({}, { get: () => empty }),
  '@/componentes/module-shell': { ModuleShell: passthrough, inputClass: '' },
  '@/componentes/appearance-selector': { AppearanceSelector: empty },
  '@/componentes/push-diagnostics': { PushDiagnostics: empty },
  '@/componentes/push-notifications-card': { PushNotificationsCard: empty },
  '@/lib/browser-store': store,
  '@/lib/coach-plans': { planId: plan => plan.id, planSelectionKey: () => '', validateCoachPlans: () => null, validatePaymentMethods: () => null },
  '@/lib/transfer-payment': { emptyTransferDetails: {}, normalizeTransferDetails: value => value ?? {}, validateTransferDetails: () => null },
  '@/componentes/workspace-branding-provider': { publishWorkspaceBranding: () => {} },
  '@/componentes/workspace-personalization': { WorkspacePersonalization: empty },
  '@/lib/workspace-branding': { BM_DEFAULT_ACCENT: '#D7B36D', MAX_WORKSPACE_NAME_LENGTH: 36, subtitleSettingsForSave: () => ({}) },
}).default;
const Card = load('componentes/student-consistency-card.tsx', {
  'next/link': { default: ({ href, children, ...props }) => React.createElement('a', { href, ...props }, children) },
  './student-consistency-card.module.css': { default: {} },
}).StudentConsistencyCard;
let persisted, rejectSave, puts;
const originalFetch = globalThis.fetch;
afterEach(() => { cleanup(); globalThis.fetch = originalFetch; });
function setup(width) {
  persisted = { id: 'fake-settings', systemName: 'ArezGES', plans: [], paymentMethods: [], consistencyEnabled: false };
  rejectSave = false; puts = 0;
  Object.defineProperty(dom.window, 'innerWidth', { configurable: true, value: width });
  dom.window.matchMedia = () => ({ matches: width >= 768 });
  globalThis.fetch = async (url, options = {}) => {
    if (url === '/api/store/bm-coach-settings') {
      if (options.method === 'PUT') {
        puts++;
        if (rejectSave) return Response.json({ error: 'Error ficticio de guardado' }, { status: 500 });
        persisted = structuredClone(JSON.parse(options.body).items[0]);
        return Response.json({ ok: true, settings: persisted });
      }
      return Response.json([persisted]);
    }
    if (url === '/api/admin/constancia') return Response.json({ enabled: persisted.consistencyEnabled, students: [
      { id: 'fake-a', name: 'Alumno ficticio constante', state: 'CONSTANT', weeks: [{ start: '2026-12-14', present: 3, target: 3 }] },
      { id: 'fake-b', name: 'Alumno ficticio seguimiento', state: 'FOLLOW_UP', weeks: [{ start: '2026-12-14', present: 1, target: 3 }] },
      { id: 'fake-c', name: 'Alumno ficticio riesgo', state: 'RISK', weeks: [{ start: '2026-12-14', present: 0, target: 3 }] },
    ] });
    throw new Error(`Unexpected network call: ${url}`);
  };
}
for (const width of [390, 1366]) test(`existing save submits and survives remount at ${width}px; indicators/list work`, async () => {
  setup(width);
  let view = render(React.createElement(Page));
  const checkbox = await screen.findByRole('checkbox', { name: /^Seguimiento de constancia/ });
  const button = screen.getByRole('button', { name: 'Guardar cambios' });
  assert.equal(button.closest('form').id, 'settings-form');
  assert.match(button.className, /w-full/);
  assert.match(button.className, /sm:w-auto/);
  await waitFor(() => assert.equal(screen.queryByText('Cargando configuración…'), null));
  fireEvent.click(checkbox);
  assert.equal(puts, 0, 'editing alone does not save');
  fireEvent.click(button);
  await screen.findByRole('status');
  assert.equal(persisted.consistencyEnabled, true);
  assert.equal(puts, 1);
  view.unmount();
  view = render(React.createElement(Page));
  await waitFor(() => assert.equal(screen.getByRole('checkbox', { name: /^Seguimiento de constancia/ }).checked, true));
  view.unmount();
  render(React.createElement(Card));
  await screen.findByText('Seguimiento de constancia');
  for (const label of ['Constantes', 'Requieren seguimiento', 'En riesgo de abandono']) assert.match(screen.getByRole('button', { name: new RegExp(label) }).textContent, /1/);
  const summary = screen.getByText('Consultar alumnos y evolución');
  assert.equal(summary.closest('details').open, false);
  fireEvent.click(summary);
  assert.equal(summary.closest('details').open, true);
  fireEvent.click(screen.getByRole('button', { name: /Constantes/ }));
  assert.equal(screen.getByRole('link', { name: /Alumno ficticio constante/ }).getAttribute('href'), '/alumnos?studentId=fake-a');
  assert.match(screen.getByText(/Semana 2026-12-14/).textContent, /3 asistencias \/ 3 contratadas/);
  fireEvent.click(screen.getByRole('button', { name: /En riesgo de abandono/ }));
  assert.ok(screen.getByRole('link', { name: /Alumno ficticio riesgo/ }));
});
test('failed save keeps the change retryable and never shows false success', async () => {
  setup(390); rejectSave = true;
  render(React.createElement(Page));
  const checkbox = await screen.findByRole('checkbox', { name: /^Seguimiento de constancia/ });
  await waitFor(() => assert.equal(screen.queryByText('Cargando configuración…'), null));
  fireEvent.click(checkbox);
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await screen.findByRole('alert');
  assert.equal(screen.queryByRole('status'), null);
  assert.equal(checkbox.checked, true);
  assert.equal(persisted.consistencyEnabled, false);
  rejectSave = false;
  fireEvent.click(screen.getByRole('button', { name: 'Guardar cambios' }));
  await screen.findByRole('status');
  assert.equal(persisted.consistencyEnabled, true);
});
test('dashboard ordering, pilot identity, sending opt-in and server persistence contract remain intact', () => {
  const dashboard = source('app/dashboard/page.tsx');
  assert.match(dashboard, /<StudentConsistencyCard \/><RankingPanel/);
  assert.ok(dashboard.indexOf('<AttentionToday data=') < dashboard.indexOf('<StudentConsistencyCard />'));
  assert.deepEqual(JSON.parse(source('config/student-consistency-pilot.json')), { workspaceId: 'cmu31fjik0000hkhg6dmmdjpy', workspaceName: 'BM Fuerza & Funcional', notificationsEnabled: false });
  const api = source('app/api/store/[collection]/route.ts');
  assert.match(api, /requested\.consistencyEnabled === true && !consistencyWorkspaceAllowed\(workspaceId\)/);
  assert.match(api, /consistencyEnabled: requested\.consistencyEnabled \?\? current\?\.consistencyEnabled \?\? false/);
  assert.match(api, /coachSettingsRecord\.create\(\{ data: \{[^\n]*workspaceId, data: settings/);
});
