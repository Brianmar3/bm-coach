import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';

const require = createRequire(import.meta.url);
const rendererRequire = createRequire(require.resolve('@testing-library/react'));
const React = rendererRequire('react');
const ts = require('typescript');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'https://qa.test/clases/planificacion' });
for (const name of ['window', 'document', 'navigator', 'HTMLElement', 'Element', 'Node', 'Event', 'KeyboardEvent', 'getComputedStyle']) {
  Object.defineProperty(globalThis, name, { configurable: true, value: name === 'getComputedStyle' ? dom.window[name].bind(dom.window) : dom.window[name] });
}
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render, screen, fireEvent, act, cleanup } = rendererRequire('@testing-library/react');
const record = { exports: {} };
const path = process.env.QA_TOUCH_BASELINE ? '.vercel/baseline-touch.ts' : 'componentes/use-touch-class-copy.ts';
new Function('require', 'module', 'exports', ts.transpileModule(readFileSync(path, 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022 },
}).outputText)(name => name === 'react' ? React : require(name), record, record.exports);
const { useTouchClassCopy } = record.exports;
const originals = { timeout: window.setTimeout, clear: window.clearTimeout, raf: globalThis.requestAnimationFrame, cancel: globalThis.cancelAnimationFrame, performance: globalThis.performance };
const nativeAdd = window.EventTarget.prototype.addEventListener;
const nativeRemove = window.EventTarget.prototype.removeEventListener;
let mounted;
afterEach(() => {
  cleanup();
  mounted = null;
  window.setTimeout = originals.timeout; window.clearTimeout = originals.clear;
  globalThis.requestAnimationFrame = originals.raf; globalThis.cancelAnimationFrame = originals.cancel;
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: originals.performance });
  delete document.visibilityState;
  window.EventTarget.prototype.addEventListener = nativeAdd;
  window.EventTarget.prototype.removeEventListener = nativeRemove;
});

function clock() {
  let now = 0, sequence = 0;
  const pending = new Map();
  const add = (callback, delay, type) => { const id = ++sequence; pending.set(id, { callback, at: now + delay, type }); return id; };
  window.setTimeout = (callback, delay = 0) => add(callback, delay, 'timer');
  window.clearTimeout = id => pending.delete(id);
  globalThis.requestAnimationFrame = callback => add(callback, 16, 'frame');
  globalThis.cancelAnimationFrame = id => pending.delete(id);
  Object.defineProperty(globalThis, 'performance', { configurable: true, value: new Proxy(originals.performance, { get: (target, key) => key === 'now' ? () => now : typeof target[key] === 'function' ? target[key].bind(target) : target[key] }) });
  return {
    get pending() { return pending.size; },
    get edgeTimers() { return [...pending.values()].filter(item => item.type === 'timer').length; },
    advance(ms) {
      const until = now + ms;
      let iterations = 0;
      act(() => {
        while (true) {
          const next = [...pending.entries()].sort((a, b) => a[1].at - b[1].at)[0];
          if (!next || next[1].at > until) break;
          if (++iterations > 10000) throw Error('Runaway scheduling');
          now = next[1].at; pending.delete(next[0]); next[1].callback(now);
        }
        now = until;
      });
    },
  };
}
function event(type, x, { touches, changedTouches } = {}) {
  const finger = { identifier: 7, clientX: x, clientY: 300 };
  const value = new window.Event(type, { bubbles: true, cancelable: true });
  Object.defineProperties(value, { touches: { value: touches ?? (type === 'touchend' || type === 'touchcancel' ? [] : [finger]) }, changedTouches: { value: changedTouches ?? [finger] } });
  return value;
}
function setup() {
  const time = clock(), steps = [], copies = [];
  const listeners = [];
  const tracked = (target, type) => (target === window && ['touchmove','touchend','touchcancel','touchstart','blur','popstate','pagehide'].includes(type)) ||
    (target === document && ['keydown','visibilitychange'].includes(type)) ||
    (target instanceof HTMLElement && target.tagName === 'ARTICLE' && ['touchmove','touchend','touchcancel'].includes(type));
  const capture = options => typeof options === 'boolean' ? options : Boolean(options?.capture);
  window.EventTarget.prototype.addEventListener = function(type, fn, options) {
    if (tracked(this, type) && !listeners.some(item => item.target === this && item.type === type && item.fn === fn && item.capture === capture(options))) listeners.push({target:this,type,fn,capture:capture(options)});
    return nativeAdd.call(this, type, fn, options);
  };
  window.EventTarget.prototype.removeEventListener = function(type, fn, options) {
    const index = listeners.findIndex(item => item.target === this && item.type === type && item.fn === fn && item.capture === capture(options));
    if (index >= 0) listeners.splice(index, 1);
    return nativeRemove.call(this, type, fn, options);
  };
  Object.defineProperty(window, 'innerWidth', { configurable: true, value: 390 });
  Object.defineProperty(window, 'innerHeight', { configurable: true, value: 740 });
  window.scrollBy = () => {};
  function Harness({ enabled = true }) {
    const drag = useTouchClassCopy((...args) => copies.push(args), 'data-plan-card', direction => steps.push(direction), { enabled });
    return React.createElement('div', null,
      React.createElement('article', { 'aria-label': 'Origen', onTouchStart: e => drag.start(e, 'original'), 'data-plan-card': 'original' }, 'Clase original'),
      React.createElement('div', { 'data-plan-card': '2027-01-04', 'aria-label': 'Destino' }, 'Destino'));
  }
  mounted = render(React.createElement(Harness));
  const source = screen.getByLabelText('Origen'), target = screen.getByLabelText('Destino');
  document.elementFromPoint = () => target;
  const send = (type, x = 389, options) => act(() => { source.dispatchEvent(event(type, x, options)); });
  const start = (x = 190) => fireEvent.touchStart(source, { touches: [{ identifier: 7, clientX: x, clientY: 300 }] });
  return { time, source, steps, copies, send, start, listenerCount: () => listeners.length, disable: () => mounted.rerender(React.createElement(Harness, { enabled: false })) };
}
function stopped(h) {
  const before = h.steps.length;
  assert.equal(h.time.pending, 0, 'activation, edge and animation work all cleared');
  assert.equal(h.listenerCount(), 0, 'all drag listeners removed from source, document and window');
  assert.equal(document.querySelector('[data-class-drag-preview]'), null);
  h.time.advance(5000);
  assert.equal(h.steps.length, before, 'no advance after stopping');
  assert.equal(h.time.pending, 0);
}

test('detached touch target still receives movement and release after a week reload', () => {
  const h = setup(); h.start(389); h.time.advance(1050); assert.equal(h.steps.length, 1);
  h.source.remove();
  h.send('touchmove', 190); h.time.advance(2000);
  assert.equal(h.steps.length, 1, 'leaving the edge on the detached target stops navigation');
  h.send('touchmove', 1); h.time.advance(650); assert.deepEqual(h.steps, [1, -1]);
  h.send('touchend', 190); stopped(h);
  assert.equal(h.copies.length, 1); assert.equal(h.copies[0][0], 'original');
  h.send('touchend', 190); assert.equal(h.copies.length, 1);
});

test('continuous hold has one edge timer, controlled repeat and full pause on direction changes', () => {
  const h = setup(); h.start(); h.time.advance(349); assert.equal(document.querySelector('[data-class-drag-preview]'), null);
  h.time.advance(1); h.send('touchmove');
  for (let i = 0; i < 30; i++) h.send('touchmove', 389);
  assert.equal(h.time.edgeTimers, 1);
  h.time.advance(649); assert.equal(h.steps.length, 0);
  h.time.advance(1); assert.deepEqual(h.steps, [1]); assert.equal(h.time.edgeTimers, 1);
  h.time.advance(1300); assert.deepEqual(h.steps, [1, 1, 1]);
  h.send('touchmove', 190); h.time.advance(3000); assert.equal(h.steps.length, 3);
  h.send('touchmove', 1); h.time.advance(600); h.send('touchmove', 389); h.time.advance(649); assert.equal(h.steps.length, 3);
  h.time.advance(1); assert.deepEqual(h.steps, [1, 1, 1, 1]);
  h.send('touchmove', 1); h.time.advance(650); assert.equal(h.steps.at(-1), -1);
  h.send('touchend'); stopped(h); assert.equal(h.copies.length, 1);
});

for (const reason of ['touchcancel', 'blur', 'pagehide', 'popstate', 'hidden', 'escape', 'disabled', 'unmount', 'missing-touch', 'multitouch']) {
  test(`cancel ${reason} cleans an active drag, even with a detached source`, () => {
    const h = setup(); h.start(389); h.time.advance(1050); h.source.remove();
    if (reason === 'touchcancel') h.send('touchcancel');
    else if (reason === 'hidden') { Object.defineProperty(document, 'visibilityState', { configurable: true, value: 'hidden' }); act(() => document.dispatchEvent(new window.Event('visibilitychange'))); }
    else if (reason === 'escape') act(() => document.dispatchEvent(new window.KeyboardEvent('keydown', { key: 'Escape' })));
    else if (reason === 'disabled') h.disable();
    else if (reason === 'unmount') mounted.unmount();
    else if (reason === 'missing-touch') h.send('touchmove', 190, { touches: [] });
    else if (reason === 'multitouch') h.send('touchmove', 190, { touches: [{ identifier: 7, clientX: 190, clientY: 300 }, { identifier: 8, clientX: 50, clientY: 300 }] });
    else act(() => window.dispatchEvent(new window.Event(reason)));
    stopped(h); h.send('touchend'); assert.equal(h.copies.length, 0);
  });
}

test('a scroll or blur before long press cancels activation and leaves no listeners or work', () => {
  const h = setup(); h.start(); h.send('touchmove', 210); stopped(h);
  h.start(); act(() => window.dispatchEvent(new window.Event('blur'))); stopped(h);
  h.send('touchend'); assert.equal(h.copies.length, 0);
});

test('connected source dispatch is consumed once; cancelled gestures cannot affect a later drag', () => {
  const h = setup(); h.start(); h.time.advance(350); h.send('touchmove'); h.time.advance(650);
  assert.equal(h.steps.length, 1); h.send('touchcancel'); stopped(h);
  h.start(); h.time.advance(350); h.send('touchmove'); h.time.advance(650); assert.equal(h.steps.length, 2);
  h.send('touchend'); stopped(h); assert.equal(h.copies.length, 1);
});
