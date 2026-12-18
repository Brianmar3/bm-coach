const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const ts = require('typescript');
const vm = require('node:vm');
function mount(reduced = false) {
 let effect, mutation, preferenceChange, cleanup;
 const frames = new Map(); let next = 0;
 const calls = [];
 const element = () => ({ getClientRects: () => [1], animate: (keys, options) => { const animation = { cancel() { this.cancelled = true; } }; calls.push({ keys, options, animation }); return animation; } });
 const main = element(); const children = [element(), element()]; const list = { children, getAttribute: () => "attendance-roster" };
 const preference = { matches: reduced, addEventListener: (_, callback) => preferenceChange = callback, removeEventListener() {} };
 let disconnected = false;
 const context = { exports: {}, require: name => name === 'react' ? { useEffect: fn => effect = fn } : name === 'next/navigation' ? { usePathname: () => '/asistencias' } : { MOTION: { normal: 200, easing: 'ease-out' } }, matchMedia: () => preference, requestAnimationFrame: fn => { frames.set(++next, fn); return next; }, cancelAnimationFrame: id => frames.delete(id), MutationObserver: class { constructor(fn) { mutation = fn; } observe() {} disconnect() { disconnected = true; } }, document: { getElementById: () => ({}), querySelectorAll: selector => selector.includes('.admin-page') ? [main] : [list] } };
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('componentes/motion-runtime.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS } }).outputText, context);
 context.exports.MotionRuntime(); cleanup = effect();
 const flush = () => { const current = [...frames.values()]; frames.clear(); current.forEach(fn => fn()); };
 return { calls, flush, mutation: () => mutation(), children, element, cleanup, disconnected: () => disconnected, reduce: () => { preference.matches = true; preferenceChange(); } };
}
test('entrada breve y progresiva, sin transformar contenedores', () => {
 const app = mount(); app.flush(); assert.equal(app.calls.length, 3);
 assert.ok(app.calls.every(call => call.options.duration <= 300 && call.keys.every(key => !('transform' in key))));
 assert.equal(app.calls[2].options.delay, 15); app.cleanup();
});
test('filtrar o actualizar un registro no vuelve a animar el listado', () => {
 const app = mount(); app.flush(); app.children.push(app.element()); app.mutation(); app.flush(); assert.equal(app.calls.length, 3); app.cleanup();
});
test('movimiento reducido evita animaciones y cancela las que están en curso', () => {
 const reduced = mount(true); reduced.flush(); assert.equal(reduced.calls.length, 0); reduced.cleanup();
 const app = mount(); app.flush(); app.reduce(); assert.ok(app.calls.every(call => call.animation.cancelled)); app.cleanup();
});
test('desmontar cancela frames, animaciones y observadores', () => {
 const app = mount(); app.flush(); app.mutation(); app.cleanup(); app.flush(); assert.equal(app.calls.length, 3); assert.equal(app.disconnected(), true);
});
