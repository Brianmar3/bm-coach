import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
const require = createRequire(import.meta.url), React = require('react'), ts = require('typescript');
const record = { exports: {} };
const icon = () => React.createElement('svg', { 'aria-hidden': true });
new Function('require', 'module', 'exports', ts.transpileModule(readFileSync('componentes/dashboard-class-actions.tsx', 'utf8'), {
  compilerOptions: { module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, jsx: ts.JsxEmit.ReactJSX },
}).outputText)(name => {
  if (name === 'next/link') return { default: ({ children, ...props }) => React.createElement('a', props, children) };
  if (name === '@/componentes/icons') return { BmAttendanceIcon: icon, BmCalendarIcon: icon };
  if (name.endsWith('.css')) return { default: { agendaQuickActions: 'actions', agendaQuickAction: 'action' } };
  return require(name);
}, record, record.exports);

test('the two dashboard actions preserve their direct destinations, icons and primary/secondary hierarchy', () => {
  const html = require('react-dom/server').renderToStaticMarkup(React.createElement(record.exports.DashboardClassActions));
  const doc = new JSDOM(html).window.document, links = [...doc.querySelectorAll('a')];
  assert.deepEqual(links.map(link => [link.textContent, link.getAttribute('href'), link.dataset.variant]), [
    ['Tomar asistencia', '/asistencias?view=attendance', 'primary'],
    ['Planificar clases', '/clases/planificacion', 'secondary'],
  ]);
  assert.equal(links[0].className, links[1].className);
  assert.ok(links.every(link => link.querySelector('svg') && link.querySelector('span')));
  const css = readFileSync('componentes/trainer-dashboard.module.css', 'utf8');
  assert.match(css, /\.agendaQuickActions \.agendaQuickAction\{[^}]*display:inline-flex;align-items:center;justify-content:center/);
  assert.match(css, /\.agendaQuickAction\[data-variant=primary\]\{background:var\(--bm-accent\);color:var\(--bm-accent-contrast\)/);
  assert.match(css, /\.agendaQuickAction\[data-variant=secondary\]\{background:var\(--surface-soft\);color:var\(--brand-text\)/);
  assert.match(readFileSync('app/dashboard/page.tsx', 'utf8'), /<DashboardClassActions \/>/);
});
