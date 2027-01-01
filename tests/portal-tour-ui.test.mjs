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
dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
  if (this.getAttribute('data-portal-tour') === 'navigation') return { top: 700, left: 10, width: 340, height: 60, right: 350, bottom: 760 };
  if (this.tagName === 'A' && this.closest('[data-portal-tour="navigation"]')) return {top:710,left:30,width:50,height:44,right:80,bottom:754};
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
const router = { refresh() {}, push: pathname => { if (holdHome && pathname === '/portal') { navigations.push({pathname, readOnly: document.cookie.includes('arezges_portal_tour=1')}); return; } navigations.push({ pathname, readOnly: document.cookie.includes('arezges_portal_tour=1') }); currentPath = pathname; dom.window.history.pushState({}, '', pathname); subscribers.forEach(listener => listener()); } };
const navigation = { usePathname: () => React.useSyncExternalStore(listener => { subscribers.add(listener); return () => subscribers.delete(listener); }, () => currentPath), useRouter: () => router };
const cache = new Map();
function load(file) {
  file = path.resolve(file); if (cache.has(file)) return cache.get(file).exports;
  const record = { exports: {} }; cache.set(file, record);
  const resolve = name => {
    if (name === 'next/navigation') return navigation;
    if (name === 'next/link') return { default: function TestLink(props) { return React.createElement('a', props); } };
    if (name.endsWith('.css')) return new Proxy({}, { get: (_, key) => key });
    if (!name.startsWith('@/') && !name.startsWith('.')) return dependency(name);
    const base = name.startsWith('@/') ? path.resolve(name.slice(2)) : path.resolve(path.dirname(file), name);
    return load([base + '.ts', base + '.tsx', base + '/index.ts', base + '/index.tsx', base].find(item => fs.existsSync(item) && fs.statSync(item).isFile()));
  };
  const code = ts.transpileModule(fs.readFileSync(file, 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function('require', 'module', 'exports', code)(resolve, record, record.exports); return record.exports;
}
const { PortalClasses } = load('componentes/portal-classes.tsx');
const { QuickLogHistory } = load('componentes/quick-log.tsx');
const { PortalTour, TutorialButton } = load('componentes/portal-tour.tsx');
const { emptyTourState, transitionTour, availableTourSteps } = load('lib/portal-tour.ts');
const h = React.createElement;
const base = { classes: false, routine: false, weekly: false, points: false, nutrition: false, assistant: false };
let state, capabilities, calls, missingTargets = new Set(), realRecords = false, realClasses = false, classData = null, classReads = 0, offline = false, loseReplyFor = "", holdPost = null, holdHome = false;
const pageTargets = {
  '/portal': ['home', 'weekly', 'attendance'],
  '/portal/asistencias': ['attendance-history'],
  '/portal/clases': ['agenda', 'confirmation'],
  '/portal/rutina': ['routine', 'routine-day'],
  '/portal/registro': ['records', 'record-history'],
  '/portal/progreso': ['workout-progress'],
  '/portal/pagos': ['fee', 'fee-history'],
  '/portal/puntos': ['points', 'points-mission', 'points-medals'],
  '/portal/ranking': ['ranking'],
  '/portal/nutricion': ['nutrition', 'nutrition-habits'],
  '/portal/nutricion/ideas': ['nutrition-recipes-content'],
  '/portal/nutricion/plan': ['nutrition-plan-content'],
  '/portal/nutricion/compras': ['nutrition-shopping-content'],
  '/portal/evaluaciones': ['evaluations'],
  '/portal/perfil': ['profile', 'profile-info'],
  '/portal/perfil/ayuda': ['settings'],
};
function Fixture() {
  const route = navigation.usePathname();
  const [preview, setPreview] = React.useState('');
  React.useEffect(() => {
    const update = () => setPreview(document.documentElement.dataset.portalTourPreview ?? '');
    window.addEventListener('arez:tour:target', update);
    return () => window.removeEventListener('arez:tour:target', update);
  }, []);
  const target = (id, tag = 'div', props = {}) => missingTargets.has(id) ? null : h(tag, { key: id, 'data-portal-tour': id, ...props }, props.children ?? id);
  const anchor = (id, href) => target(id, 'a', { href });
  const local = (id) => target(id, 'button', { type: 'button' });
  return h('div', null,
    h('header', null, anchor('home-access', '/portal'), anchor('profile-access', '/portal/perfil'), anchor('ranking-access', '/portal/ranking'), local('notifications'), preview === 'notifications' && target('notifications-content')),
    h('main', { key: route }, route === '/portal/perfil/ayuda' && h(TutorialButton), ...(realRecords && route === '/portal/registro' || realClasses && route === '/portal/clases' ? [] : pageTargets[route] ?? []).map(id => id === 'attendance' ? anchor(id, '/portal/asistencias') : target(id)),
      route === '/portal' && h('div', null, anchor('fee-access', '/portal/pagos'), capabilities.points && anchor('points-access', '/portal/puntos')),
      route === '/portal/rutina' && h('div', null, local('training-access'), preview === 'training' && target('training'), anchor('workout-progress-access', '/portal/progreso')),
      route === '/portal/clases' && realClasses && h(PortalClasses, {showQuickLogAction: Boolean(capabilities.personalized)}),
      route === '/portal/clases' && !realClasses && h('div', null, local('class-week-access'), preview === 'class-week' && target('class-week-content')),
      route === '/portal/clases' && !realClasses && h('details', null, target('schedules', 'summary'), preview === 'schedules' && target('schedule-details')),
      route === '/portal/registro' && (realRecords ? h(QuickLogHistory) : h('div', null, local('loads-access'), preview === 'loads' && target('loads'))),
      route === '/portal/perfil' && h('div', null, local('settings-access'), preview === 'settings-menu' && anchor('help-access', '/portal/perfil/ayuda')),
      route === '/portal/nutricion' && h('div', null, anchor('nutrition-recipes-access', '/portal/nutricion/ideas'), anchor('nutrition-plan-access', '/portal/nutricion/plan'), anchor('nutrition-shopping-access', '/portal/nutricion/compras'), local('assistant'), preview === 'assistant' && target('assistant-content')),
      route.startsWith('/portal/nutricion/') && anchor('nutrition-back', '/portal/nutricion'),
      capabilities.classes && capabilities.personalized && route === '/portal/clases' && anchor('quick-button', '/portal/registro?new=1')),
    h('nav', { 'data-portal-tour': 'navigation', 'aria-label': 'Navegación móvil del portal' }, ...['/portal', '/portal/clases', '/portal/rutina', '/portal/nutricion', '/portal/evaluaciones'].filter(href => href !== '/portal/clases' || capabilities.classes).filter(href => href !== '/portal/rutina' || capabilities.personalized).map(href => h('a', { href, key: href }, href)), !(capabilities.classes && capabilities.personalized) && anchor('quick-button', '/portal/registro?new=1')),
    h(PortalTour));
}
function setup(initial, customCapabilities = base) {
  classReads = 0; state = initial ?? emptyTourState(); capabilities = customCapabilities; navigations = []; calls = []; offline = false; loseReplyFor = ''; holdPost = null; holdHome = false;
  globalThis.fetch = async (url, init) => {
    if (String(url).startsWith('/api/portal/clases')) { classReads++; assert.notEqual(init?.method, 'POST', 'La demostración no confirma clases'); return Response.json(classData); }
    if (String(url).startsWith('/api/portal/quick-logs')) return Response.json({ logs: [] });
    assert.equal(url, '/api/portal/tutorial');
    if (offline) throw new TypeError('offline');
    if (init?.method === 'POST') { const action = JSON.parse(init.body); if (holdPost) await holdPost(action); calls.push(action); assert.equal(action.revision, state.revision); state = transitionTour(state, action, capabilities); if (loseReplyFor === action.action + ':' + action.stepId) { loseReplyFor = ''; throw new TypeError('lost response'); } }
    return Response.json({ state, capabilities });
  };
  render(h(Fixture));
}
function storedRun(caps, current = 'home') {
  let value = transitionTour(emptyTourState(), { action: 'offer', revision: 0 }, caps);
  value = transitionTour(value, { action: 'start', revision: value.revision }, caps);
  return transitionTour(value, { action: 'move', stepId: current, revision: value.revision }, caps);
}
async function start(name = 'Comenzar recorrido') { fireEvent.click(await screen.findByRole('button', { name })); await ready(); }
async function ready() { await waitFor(() => assert.equal(screen.getByRole('button', { name: document.querySelector('#portal-tour-title')?.textContent === 'Ajustes y ayuda' ? 'Finalizar' : 'Siguiente' }).disabled, false)); }
async function finishJourney(touch) {
  for (let count = 0; count < 180; count++) {
    if (document.querySelector('#portal-tour-title')?.textContent === '¡Ya estás listo!') return;
    const button = await waitFor(() => { const item = document.querySelector('button[data-primary]'); assert.equal(item?.disabled, false, JSON.stringify({ step: state.current, route: currentPath, title: document.querySelector('#portal-tour-title')?.textContent, preview: document.documentElement.dataset.portalTourPreview })); return item; });
    const control = document.querySelector('[data-tour-access]');
    fireEvent.click(touch && control ? control : button);
    await act(() => new Promise(resolve => setTimeout(resolve, 140)));
  }
  assert.fail('El recorrido no terminó');
}
afterEach(() => { cleanup(); offline = false; holdPost = null; holdHome = false; loseReplyFor = ''; missingTargets = new Set(); realRecords = false; realClasses = false; classData = null; currentPath = '/portal'; dom.window.history.replaceState({}, '', '/portal'); });

for (const [service, caps] of Object.entries({ Clases: { ...base, classes: true, points: true, nutrition: true, weekly: true }, Personalizado: { ...base, personalized: true, routine: true, points: true, nutrition: true, weekly: true }, Mixto: { ...base, classes: true, personalized: true, routine: true, points: true, nutrition: true, weekly: true } })) {
  test(service + ': recorrido completo por accesos, todas las herramientas y finalización en Inicio', async () => {
    setup(undefined, caps); await start();
    assert.equal(navigations.length, 0);
    await finishJourney(service !== 'Personalizado');
    assert.deepEqual(new Set(state.covered), new Set(availableTourSteps(caps).map(step => step.id)));
    assert.equal(state.deferred.length, 0); assert.ok(state.covered.includes('points')); assert.ok(state.covered.includes('loads'));
    assert.ok(navigations.every(item => item.readOnly));
    fireEvent.click(screen.getByRole('button', { name: 'Volver a Inicio' }));
    await waitFor(() => assert.equal(state.status, 'completed'));
    await waitFor(() => assert.equal(Boolean(screen.queryByRole('dialog')), false));
    assert.equal(currentPath, '/portal'); assert.doesNotMatch(document.cookie, /arezges_portal_tour=1/);
  });
}

test('al entrar en otra herramienta enseña su acceso, sin cambiar de ruta hasta tocarlo', async () => {
  setup(storedRun(base, 'fee'));
  await start('Continuar recorrido');
  await screen.findByText('Abrí Ver pagos');
  assert.equal(currentPath, '/portal'); assert.equal(state.covered.includes('fee'), false);
  await act(() => new Promise(resolve => setTimeout(resolve, 200)));
  assert.equal(navigations.length, 0);
  fireEvent.click(document.querySelector('[data-tour-access]'));
  await screen.findByText('Mi cuota'); await waitFor(() => assert.equal(state.covered.includes('fee'), true));
  assert.equal(currentPath, '/portal/pagos');
  fireEvent.click(screen.getByRole('button', { name: 'Anterior' }));
  await screen.findByText('Abrí Ver pagos'); assert.equal(currentPath, '/portal');
});

test('elemento tardío no se elimina: aparece después del timeout y se recupera en el mismo paso', async () => {
  missingTargets.add('home'); setup();
  fireEvent.click(await screen.findByRole('button', { name: 'Comenzar recorrido' }));
  await waitFor(() => screen.getByRole('button', { name: 'Reintentar' }), 6500);
  assert.equal(state.current, 'home'); assert.equal(state.covered.length, 0); assert.equal(state.pending.length, availableTourSteps(base).length);
  missingTargets.delete('home'); act(() => root.render(h(Fixture)));
  await ready(); await waitFor(() => assert.equal(state.covered.includes('home'), true));
  assert.equal(state.current, 'home'); assert.equal(document.querySelector('[data-tour-heading] h2').textContent, 'Inicio');
});

test('un pendiente explícito no permite presentar el recorrido como completo', async () => {
  const initial = storedRun(base, 'settings'); initial.covered = initial.pending.filter(id => id !== 'settings' && id !== 'home');
  currentPath = '/portal/perfil/ayuda'; dom.window.history.replaceState({}, '', currentPath);
  missingTargets.add('settings'); setup(initial);
  fireEvent.click(await screen.findByRole('button', { name: 'Continuar recorrido' }));
  fireEvent.click(await waitFor(() => screen.getByRole('button', { name: 'Dejar pendiente' }), 6500));
  await screen.findByText('Quedaron herramientas pendientes');
  assert.equal(Boolean([...document.querySelectorAll('button')].find(item => item.textContent === 'Volver a Inicio')), false);
  assert.equal(state.status, 'running'); assert.ok(state.deferred.includes('settings'));
  fireEvent.click(screen.getByRole('button', { name: 'Retomar pendientes' }));
  await screen.findByText('Abrí Inicio'); assert.equal(state.current, 'home');
});

test('pausa y continuación mantienen el paso de acceso sin marcarlo como aprendido', async () => {
  setup(storedRun(base, 'fee')); await start('Continuar recorrido');
  fireEvent.click(screen.getByRole('button', { name: 'Pausar' }));
  assert.equal(state.current, 'fee'); assert.equal(state.covered.includes('fee'), false); assert.doesNotMatch(document.cookie, /arezges_portal_tour=1/);
  act(() => router.push('/portal/perfil/ayuda'));
  fireEvent.click(screen.getByRole('button', { name: 'Tutorial de la app' }));
  await start('Continuar recorrido'); await screen.findByText('Abrí Inicio');
  assert.equal(state.current, 'fee');
  fireEvent.click(screen.getByRole('button', { name: 'Omitir' })); await waitFor(() => assert.equal(state.status, 'skipped'));
  cleanup(); setup(state); await act(() => new Promise(resolve => setTimeout(resolve, 450))); assert.equal(Boolean(screen.queryByRole('dialog')), false);
});

test('la repetición completa incluye herramientas antiguas aunque la invitación sea incremental', async () => {
  let initial = transitionTour(emptyTourState(), { action: 'offer', revision: 0 }, base);
  initial = transitionTour(initial, { action: 'skip', revision: initial.revision }, base);
  setup(initial, { ...base, classes: true, points: true });
  await screen.findByText('Tenés herramientas nuevas');
  fireEvent.click(screen.getByRole('button', { name: 'Ver recorrido completo' }));
  await waitFor(() => assert.equal(state.status, 'running'));
  assert.deepEqual(state.pending, availableTourSteps(capabilities).map(item => item.id)); assert.ok(state.pending.includes('points'));
});

test('el foco queda dentro del tutorial y Escape permite omitir', async () => {
  setup(); await start();
  const omit = screen.getByRole('button', { name: 'Omitir' }); omit.focus(); fireEvent.keyDown(omit, { key: 'Tab' });
  assert.equal(document.activeElement === screen.getByRole('button', { name: 'Pausar' }), true);
  fireEvent(screen.getByRole('dialog'), new Event('cancel', { cancelable: true }));
  await waitFor(() => assert.equal(state.status, 'skipped'));
});

test('registros reales sin datos: Por ejercicio se abre sólo tras tocar su acceso y recupera el estado vacío', async () => {
  realRecords = true; currentPath = '/portal/registro'; dom.window.history.replaceState({}, '', currentPath);
  setup(storedRun(base, 'loads')); await start('Continuar recorrido');
  assert.equal(document.querySelector('[role="tab"][aria-selected="true"]').textContent, 'Cronológico');
  fireEvent.click(document.querySelector('[data-tour-access]'));
  await waitFor(() => assert.equal(document.querySelector('[role="tab"][aria-selected="true"]').textContent, 'Por ejercicio'));
  await waitFor(() => assert.equal(state.covered.includes('loads'), true));
  assert.match(document.querySelector('[data-portal-tour="loads"]').textContent, /Todavía no hay ejercicios/);
  assert.equal(calls.some(call => call.action === 'defer'), false);
});

for (const [service, caps] of Object.entries({ Clases: { ...base, classes: true, points: true, nutrition: true }, Personalizado: { ...base, personalized: true, nutrition: true }, Mixto: { ...base, classes: true, personalized: true, points: true, nutrition: true } })) {
  test(service + ' sin rutina, misión ni registros: conserva todas las herramientas habilitadas', async () => {
    setup(undefined, caps); await start(); await finishJourney(false);
    assert.deepEqual(new Set(state.covered), new Set(availableTourSteps(caps).map(item => item.id)));
    assert.equal(state.covered.includes('training'), false); assert.ok(state.covered.includes('loads')); assert.ok(state.covered.includes('nutrition-plan'));
  });
}

test('guardado lento bloquea avances consecutivos hasta confirmar el mismo paso', async () => {
  setup(); await start();
  let release;
  const held = new Promise(resolve => { release = resolve; });
  holdPost = action => action.action === 'move' ? held : Promise.resolve();
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await waitFor(() => assert.equal(screen.getByRole('button', { name: 'Siguiente' }).disabled, true));
  assert.equal(navigations.length, 0);
  await act(async () => release()); holdPost = null;
  await ready(); assert.equal(state.current, 'navigation'); assert.ok(state.covered.includes('home'));
});

test('volver online recupera avance pendiente en orden sin reiniciar ni saltar', async () => {
  setup(); await start(); offline = true;
  fireEvent.click(screen.getByRole('button', { name: 'Siguiente' }));
  await screen.findByRole('button', { name: 'Recuperar conexión' });
  assert.equal(state.current, 'home'); assert.equal(screen.getByRole('button', { name: 'Siguiente' }).disabled, true);
  offline = false; fireEvent(window, new Event('online'));
  await ready(); await waitFor(() => assert.ok(state.covered.includes('navigation')));
  assert.equal(state.current, 'navigation'); assert.equal(calls.filter(action => action.action === 'start').length, 1);
});

test('respuesta perdida al aprender una herramienta se reconcilia sin repetirla', async () => {
  setup(storedRun(base, 'fee')); await start('Continuar recorrido'); loseReplyFor = 'visit:fee';
  fireEvent.click(document.querySelector('[data-tour-access]'));
  await screen.findByText('Mi cuota'); await ready();
  assert.ok(state.covered.includes('fee')); assert.equal(calls.filter(action => action.action === 'visit' && action.stepId === 'fee').length, 1);
});

test('Inicio lento mantiene la demostración protegida hasta que renderiza y luego cierra', async () => {
  const initial = storedRun(base, 'settings'); initial.covered = initial.pending.filter(id => id !== 'settings');
  currentPath = '/portal/perfil/ayuda'; dom.window.history.replaceState({}, '', currentPath);
  setup(initial); await start('Continuar recorrido');
  fireEvent.click(screen.getByRole('button', { name: 'Finalizar' })); await screen.findByText('¡Ya estás listo!');
  holdHome = true; fireEvent.click(screen.getByRole('button', { name: 'Volver a Inicio' }));
  await waitFor(() => screen.getByRole('button', { name: 'Reintentar Inicio' }), 6500);
  assert.equal(state.status, 'completed'); assert.ok(screen.queryByRole('dialog')); assert.match(document.cookie, /arezges_portal_tour=1/);
  holdHome = false; fireEvent.click(screen.getByRole('button', { name: 'Reintentar Inicio' }));
  await waitFor(() => assert.equal(Boolean(screen.queryByRole('dialog')), false));
  assert.equal(currentPath, '/portal'); assert.doesNotMatch(document.cookie, /arezges_portal_tour=1/);
});

test('Inicio destaca la navegación principal antes que la marca del encabezado', async () => {
  currentPath = '/portal/registro'; dom.window.history.replaceState({}, '', currentPath);
  setup(storedRun(base, 'fee')); await start('Continuar recorrido'); await screen.findByText('Abrí Inicio');
  assert.equal(Number(document.querySelector('[data-tour-access]').style.top.replace('px', '')), 705);
});

test('un objetivo visible con espacio para la tarjeta no genera desplazamientos', async () => {
  let scrolls = 0; const original = dom.window.HTMLElement.prototype.scrollIntoView;
  dom.window.HTMLElement.prototype.scrollIntoView = () => { scrolls++; };
  try { setup(); await start(); await act(() => new Promise(resolve => setTimeout(resolve, 300))); assert.equal(scrolls, 0); }
  finally { dom.window.HTMLElement.prototype.scrollIntoView = original; }
});

test('una invitación cuyo guardado se interrumpe sigue disponible al recuperar conexión', async () => {
  setup();
  holdPost = async action => { if (action.action === 'offer') { offline = true; throw new TypeError('offline'); } };
  await screen.findByRole('button', { name: 'Recuperar conexión' });
  assert.equal(state.status, 'idle');
  offline = false; holdPost = null; fireEvent(window, new Event('online'));
  await waitFor(() => assert.equal(screen.getByRole('button', { name: 'Comenzar recorrido' }).disabled, false));
  await start(); assert.equal(state.status, 'running'); assert.equal(state.current, 'home');
});

function agendaData(kind = 'programada') {
  const item = { id: 'class-1', date: '2027-01-01', startTime: '09:00', endTime: '10:00', name: 'Funcional', category: 'General', status: kind === 'feriado' ? 'CANCELLED' : 'SCHEDULED', statusLabel: kind === 'feriado' ? 'Suspendida por feriado' : 'Programada', capacity: null, confirmedCount: 0, response: null, canRespond: kind === 'programada', strengthAvailable: false, strengthBlock: null, workoutLog: null };
  const items = ['vacía', 'suspendido'].includes(kind) ? [] : [item];
  return { occurrences: items, scheduleLabels: kind === 'vacía' ? [] : ['Vie 09:00–10:00 · Funcional'], flexibleSchedule: '', availability: { eligible: kind !== 'suspendido', reason: kind === 'suspendido' ? 'SUSPENDED' : 'ACTIVE', message: kind === 'suspendido' ? 'Tu servicio está suspendido.' : null }, focus: { date: items.length ? item.date : null, title: 'Clases de hoy', subtitle: '', occurrenceIds: items.map(item => item.id), refreshAfterMs: null }, upcoming: { from: item.date, to: '2027-01-07', occurrenceIds: items.map(item => item.id) }, summary: { mode: 'TODAY', total: items.length, preview: items, dateLabel: '' } };
}

test('regresión Android: un acceso bajo la agenda no puede quedar oculto tras la barra inferior', async () => {
  const originalBox = dom.window.HTMLElement.prototype.getBoundingClientRect;
  const originalScroll = dom.window.HTMLElement.prototype.scrollIntoView;
  let y = 1100;
  dom.window.HTMLElement.prototype.getBoundingClientRect = function () {
    if (this.dataset.portalTour === 'schedules') return {top:y,left:20,width:300,height:80,right:320,bottom:y+80};
    return originalBox.call(this);
  };
  dom.window.HTMLElement.prototype.scrollIntoView = function (options) { if (this.dataset.portalTour === 'schedules') y = options.block === 'start' ? 140 : window.innerHeight - 80; };
  try {
    currentPath = '/portal/clases'; dom.window.history.replaceState({}, '', currentPath);
    setup(storedRun({...base, classes:true}, 'schedules'), {...base, classes:true});
    await start('Continuar recorrido');
    fireEvent.click(document.querySelector('[data-tour-access]')); await ready();
    fireEvent.click(screen.getByRole('button', {name:'Siguiente'}));
    await screen.findByText('Abrí Mis horarios semanales'); await ready();
    assert.ok(y < 700, 'el acceso debe quedar por encima de la navegación');
    assert.equal(calls.some(action => action.action === 'defer'), false);
  } finally { dom.window.HTMLElement.prototype.getBoundingClientRect = originalBox; dom.window.HTMLElement.prototype.scrollIntoView = originalScroll; }
});

test('día sin series de fuerza: explica el estado cargado sin inventar Entrenar ni iniciar actividades', async () => {
  missingTargets.add('training-access');
  currentPath = '/portal/rutina'; dom.window.history.replaceState({}, '', currentPath);
  const caps = {...base, personalized:true, routine:true};
  setup(storedRun(caps, 'training'), caps);
  fireEvent.click(await screen.findByRole('button', {name:'Continuar recorrido'}));
  await act(() => new Promise(resolve => setTimeout(resolve, 200)));
  assert.equal(state.covered.includes('training'), false);
  const actualState = document.createElement('section'); actualState.dataset.portalTour = 'training-unavailable'; actualState.textContent = 'Día de cardio por bloques'; document.body.append(actualState);
  await ready(); assert.equal(document.querySelector('[data-tour-access]'), null);
  assert.match(document.querySelector('#portal-tour-description').textContent, /no tiene series de fuerza/);
  await waitFor(() => assert.ok(state.covered.includes('training')));
  fireEvent.click(screen.getByRole('button', {name:'Siguiente'})); await ready();
  assert.equal(state.current, 'records'); assert.equal(calls.some(action => action.action === 'defer'), false);
});

for (const personalized of [false, true]) for (const kind of ['programada', 'vacía', 'feriado', 'cerrada', 'suspendido']) {
  test(`${personalized ? 'Mixto' : 'Clases'} con agenda ${kind}: 6 → 7 enseña la pestaña real, horarios y confirmación sin bloqueos`, async () => {
    realClasses = true; classData = agendaData(kind);
    currentPath = '/portal/clases'; dom.window.history.replaceState({}, '', currentPath);
    const caps = {...base, classes:true, personalized, routine:personalized, weekly:true, points:true, nutrition:true};
    const initial = storedRun(caps, 'agenda'); initial.covered = initial.pending.slice(0, initial.pending.indexOf('agenda'));
    setup(initial, caps); await start('Continuar recorrido');
    await screen.findByText('Hoy y próximos siete días');
    fireEvent.click(screen.getByRole('button', {name:'Siguiente'})); await ready();
    await screen.findByText('Abrí Próximos 7 días');
    assert.equal(state.current, 'schedules'); assert.equal(state.covered.includes('schedules'), false);
    const week = document.querySelector('[data-portal-tour="class-week-access"]');
    assert.equal(week.textContent.trim(), 'Próximos 7 días'); assert.equal(week.getAttribute('aria-pressed'), 'false');
    fireEvent.click(document.querySelector('[data-tour-access]')); await ready();
    assert.equal(week.getAttribute('aria-pressed'), 'true'); assert.ok(document.querySelector('[data-portal-tour="class-week-content"]'));
    fireEvent.click(screen.getByRole('button', {name:'Siguiente'})); await ready();
    await screen.findByText('Abrí Mis horarios semanales');
    fireEvent.click(document.querySelector('[data-tour-access]')); await ready();
    assert.ok(document.querySelector('[data-portal-tour="schedules"]').closest('details').open);
    await waitFor(() => assert.ok(state.covered.includes('schedules')));
    assert.ok(state.covered.includes('home')); assert.equal(calls.some(action => action.action === 'defer'), false);
    fireEvent.click(screen.getByRole('button', {name:'Siguiente'})); await ready();
    await screen.findByText('Confirmá con anticipación');
    const confirmation = document.querySelector('[data-portal-tour="confirmation"]'); assert.ok(confirmation);
    if (kind !== 'programada') assert.equal(confirmation.querySelectorAll('button').length, 0);
    await waitFor(() => assert.ok(state.covered.includes('confirmation')));
    fireEvent.click(screen.getByRole('button', {name:'Pausar'}));
    assert.equal(week.getAttribute('aria-pressed'), 'false');
    assert.equal(document.querySelector('[data-portal-tour="schedules"]').closest('details').open, false);
    assert.equal(classReads, 1, 'las fases del tutorial no recargan la agenda en bucle');
  });
}
