import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
const dependency = createRequire(import.meta.url);
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'https://local.test/portal' });
for (const key of ['window', 'document', 'navigator', 'location', 'HTMLElement', 'Element', 'Node', 'HTMLDialogElement', 'Event', 'KeyboardEvent', 'MouseEvent', 'getComputedStyle']) Object.defineProperty(globalThis, key, { configurable: true, value: key === 'getComputedStyle' ? dom.window.getComputedStyle.bind(dom.window) : dom.window[key] });
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
globalThis.ResizeObserver = class { observe() {} disconnect() {} };
dom.window.matchMedia = () => ({ matches: true });
dom.window.HTMLElement.prototype.scrollIntoView = function () {};
dom.window.HTMLDialogElement.prototype.showModal = function () { this.setAttribute('open', ''); };
dom.window.HTMLDialogElement.prototype.close = function () { this.removeAttribute('open'); };
let mobileNavigation = false;
dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
  if (mobileNavigation && this.getAttribute('data-portal-tour') === 'navigation') return { top: 700, left: 10, width: 340, height: 60, right: 350, bottom: 760 };
  const isCard = this.tagName === 'SECTION';
  return { top: 140, left: 20, width: 300, height: isCard ? 230 : 85, right: 320, bottom: isCard ? 370 : 225 };
};
const React = dependency('react');
const { createRoot } = dependency('react-dom/client');
const { act } = React;
let root;
function render(node) { act(() => { root = createRoot(document.body.appendChild(document.createElement('div'))); root.render(node); }); }
function cleanup() { if (root) act(() => root.unmount()); document.body.innerHTML = ''; root = null; }
async function waitFor(check, timeout = 2000) { const start = Date.now(); for (;;) { try { return check(); } catch (error) { if (Date.now() - start > timeout) throw error; await act(() => new Promise(resolve => setTimeout(resolve, 25))); } } }
const screen = {
  queryByRole(role) { return document.querySelector(role === 'dialog' ? 'dialog[open]' : '[role="' + role + '"]'); },
  getByRole(role, options = {}) { const nodes = [...document.querySelectorAll(role === 'button' ? 'button' : 'dialog[open]')]; const node = nodes.find(item => !options.name || item.textContent.trim().replace(/\s*›$/, '') === options.name); if (!node) throw new Error('Missing ' + role + ' ' + options.name); return node; },
  async findByRole(...args) { return waitFor(() => screen.getByRole(...args)); },
  async findByText(text) { return waitFor(() => { const node = [...document.querySelectorAll('h2')].find(item => item.textContent === text); assert.ok(node); return node; }); }
};
function fireEvent(node, event) { act(() => node.dispatchEvent(event)); }
fireEvent.click = node => fireEvent(node, new dom.window.MouseEvent('click', { bubbles: true }));
fireEvent.keyDown = (node, options) => fireEvent(node, new dom.window.KeyboardEvent('keydown', { bubbles: true, ...options }));
const ts = dependency('typescript');
let currentPath = '/portal';
const subscribers = new Set();
let navigations = [];
const router = { push: pathname => { navigations.push({ pathname, readOnly: document.cookie.includes('arezges_portal_tour=1') }); currentPath = pathname; dom.window.history.pushState({}, '', pathname); subscribers.forEach(listener => listener()); } };
const navigation = { usePathname: () => React.useSyncExternalStore(listener => { subscribers.add(listener); return () => subscribers.delete(listener); }, () => currentPath), useRouter: () => router };
const cache = new Map();
function load(file) {
  file = path.resolve(file); if (cache.has(file)) return cache.get(file).exports;
  const record = { exports: {} }; cache.set(file, record);
  const resolve = name => {
    if (name === 'next/navigation') return navigation;
    if (name.endsWith('.css')) return new Proxy({}, { get: (_, key) => key });
    if (!name.startsWith('@/') && !name.startsWith('.')) return dependency(name);
    const base = name.startsWith('@/') ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
    return load([base + '.ts', base + '.tsx', base].find(fs.existsSync));
  };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function('require', 'module', 'exports', code)(resolve, record, record.exports); return record.exports;
}
const { PortalTour, TutorialButton } = load('componentes/portal-tour.tsx');
const { emptyTourState, transitionTour, availableTourSteps } = load('lib/portal-tour.ts');
const h = React.createElement;
let state, capabilities, calls;
function setup(initial, customCapabilities) {
  state = initial ?? emptyTourState();
  capabilities = customCapabilities ?? { classes: false, routine: false, weekly: false, points: false, nutrition: false, assistant: false };
  navigations = [];
  calls = [];
  globalThis.fetch = async (url, init) => {
    assert.equal(url, '/api/portal/tutorial');
    if (init?.method === 'POST') { const action = JSON.parse(init.body); calls.push(action); assert.equal(action.revision, state.revision); state = transitionTour(state, action, capabilities); }
    return Response.json({ state, capabilities });
  };
  function Fixture() {
    navigation.usePathname();
    return h('div', null, h(TutorialButton), ...availableTourSteps(capabilities).map(step => h('div', { key: step.id, 'data-portal-tour': step.target, 'aria-label': mobileNavigation && step.id === 'navigation' ? 'Navegación móvil del portal' : undefined }, step.title)), h(PortalTour));
  }
  render(h(Fixture));
}
afterEach(() => { cleanup(); mobileNavigation = false; currentPath = '/portal'; dom.window.history.replaceState({}, '', '/portal'); });
test('recorrido real: invitación, foco, teclado, navegación, omisión y repetición', async () => {
  setup();
  await screen.findByRole('button', { name: 'Comenzar recorrido' });
  fireEvent.click(screen.getByRole('button', { name: 'Comenzar recorrido' }));
  await waitFor(() => assert.ok(state.seen.includes('home')));
  assert.equal(document.documentElement.dataset.portalTour, 'active'); assert.match(document.cookie, /arezges_portal_tour=1/);
  assert.equal(screen.getByRole('button', { name: 'Anterior' }).disabled, true);
  const omit = screen.getByRole('button', { name: 'Omitir' }); omit.focus(); fireEvent.keyDown(omit, { key: 'Tab' });
  assert.equal(document.activeElement, screen.getByRole('button', { name: 'Pausar' }));
  for (let i = 0; i < 3; i++) {
    const previous = state.current;
    fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
    await waitFor(() => assert.notEqual(state.current, previous));
  }
  await waitFor(() => assert.equal(currentPath, '/portal/registro'));
  await waitFor(() => assert.ok(state.seen.includes('records')));
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
  await waitFor(() => assert.equal(currentPath, '/portal'));
  fireEvent.click(screen.getByRole('button', { name: 'Omitir' }));
  await waitFor(() => assert.equal(state.status, 'skipped'));
  assert.equal(document.documentElement.dataset.portalTour, ''); assert.doesNotMatch(document.cookie, /arezges_portal_tour=1/);
  fireEvent.click(screen.getByRole('button', { name: 'Tutorial de la app' }));
  await screen.findByText('¿Repetimos el recorrido?');
  fireEvent.click(screen.getByRole('button', { name: 'Comenzar recorrido' }));
  await waitFor(() => assert.equal(state.status, 'running'));
  fireEvent.keyDown(screen.getByRole('dialog'), { key: 'Escape' });
  // Native dialog emits cancel on Escape; dispatch its cancel event in JSDOM.
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  await waitFor(() => assert.equal(state.status, 'skipped'));
  assert.ok(calls.every(call => ['offer', 'start', 'visit', 'skip'].includes(call.action)));
});
test('cliente existente que omitió: no recibe de nuevo la misma invitación', async () => {
  const caps = { classes: false, routine: false, weekly: false, points: false, nutrition: false, assistant: false };
  let stored = transitionTour(emptyTourState(), { action: 'offer', revision: 0 }, caps);
  stored = transitionTour(stored, { action: 'skip', revision: stored.revision }, caps);
  setup(stored);
  await act(() => new Promise(resolve => setTimeout(resolve, 420)));
  assert.equal(Boolean(screen.queryByRole('dialog')), false); assert.equal(calls.length, 0);
});
test('continuación y finalización: recupera el paso y sólo persiste metadatos del tutorial', async () => {
  const caps = { classes: false, routine: false, weekly: false, points: false, nutrition: false, assistant: false };
  let stored = transitionTour(emptyTourState(), { action: 'offer', revision: 0 }, caps);
  stored = transitionTour(stored, { action: 'start', revision: stored.revision }, caps);
  stored = transitionTour(stored, { action: 'visit', stepId: 'settings', revision: stored.revision }, caps);
  setup(stored);
  await screen.findByRole('button', { name: 'Continuar recorrido' });
  fireEvent.click(screen.getByRole('button', { name: 'Continuar recorrido' }));
  await waitFor(() => assert.equal(currentPath, '/portal/perfil/ayuda'));
  await waitFor(() => assert.equal(screen.getByRole('button', { name: 'Finalizar' }).disabled, false));
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Volver a Inicio' }));
  await waitFor(() => assert.equal(state.status, 'completed'));
  await waitFor(() => assert.equal(Boolean(screen.queryByRole('dialog')), false));
  assert.equal(currentPath, '/portal');
  assert.deepEqual(navigations.at(-1), { pathname: '/portal', readOnly: true });
  assert.doesNotMatch(document.cookie, /arezges_portal_tour=1/);
});

test('pausa conserva el paso, libera la app y permite continuar sin omitir', async () => {
  setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Comenzar recorrido' }));
  await waitFor(() => assert.equal(state.current, 'home'));
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await waitFor(() => assert.equal(state.current, 'navigation'));
  fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
  assert.equal(Boolean(screen.queryByRole('dialog')), false);
  assert.equal(state.status, 'running');
  assert.doesNotMatch(document.cookie, /arezges_portal_tour=1/);
  fireEvent.click(screen.getByRole('button', { name: 'Tutorial de la app' }));
  fireEvent.click(await screen.findByRole('button', { name: 'Continuar recorrido' }));
  await screen.findByText('Movete por la app');
  assert.equal(calls.some(call => call.action === 'skip'), false);
});

test('herramientas nuevas ofrece explícitamente repetir el recorrido completo', async () => {
  const base = { classes: false, routine: false, weekly: false, points: false, nutrition: false, assistant: false };
  let stored = transitionTour(emptyTourState(), { action: 'offer', revision: 0 }, base);
  stored = transitionTour(stored, { action: 'complete', revision: stored.revision }, base);
  setup(stored, { ...base, classes: true, personalized: true });
  await screen.findByText('Tenés herramientas nuevas');
  fireEvent.click(screen.getByRole('button', { name: 'Ver recorrido completo' }));
  await waitFor(() => assert.equal(state.status, 'running'));
  assert.deepEqual(state.pending, availableTourSteps(capabilities).map(step => step.id));
  assert.equal(calls.find(call => call.action === 'start').repeat, true);
});

test('la barra móvil se puede resaltar aunque ella misma define el límite inferior', async () => {
  mobileNavigation = true; setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Comenzar recorrido' }));
  await waitFor(() => assert.equal(state.current, 'home'));
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await waitFor(() => assert.equal(state.current, 'navigation'));
  const outline = document.querySelector('svg > rect[fill="none"]');
  assert.ok(Boolean(outline));
  assert.equal(outline.getAttribute('y'), '695');
  assert.equal(screen.getByRole('button', { name: 'Siguiente' }).disabled, false);
});
test('elemento ausente: lo salta en tiempo acotado sin aprenderlo ni bloquear la navegación', async () => {
  setup();
  await screen.findByRole('button', { name: 'Comenzar recorrido' });
  document.querySelector('[data-portal-tour="home"]').removeAttribute('data-portal-tour');
  fireEvent.click(screen.getByRole('button', { name: 'Comenzar recorrido' }));
  await waitFor(() => assert.ok(state.seen.includes('navigation')), 6500);
  assert.equal(state.seen.includes('home'), false);
  assert.equal(currentPath, '/portal');
  assert.equal(screen.getByRole('button', { name: 'Siguiente' }).disabled, false);
});
