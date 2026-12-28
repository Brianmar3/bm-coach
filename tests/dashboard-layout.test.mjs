import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
import { defaultDashboardLayout, parseDashboardLayout, canonicalDashboardLayout, moveDashboardSection, dashboardLayoutPreference } from '../lib/dashboard-layout.ts';

test('default, restoration and Premium loss/reactivation preserve saved preferences', () => {
  const standard = defaultDashboardLayout();
  assert.equal(canonicalDashboardLayout(standard), null);
  assert.equal(dashboardLayoutPreference(null, 0, true).effectiveLayout, null);
  const custom = moveDashboardSection(standard, 'events', 0); custom.sections[2].visible = false;
  const locked = dashboardLayoutPreference(custom, 7, false);
  assert.deepEqual(locked.layout, custom); assert.equal(locked.effectiveLayout, null);
  assert.deepEqual(dashboardLayoutPreference(locked.layout, 7, true).effectiveLayout, custom);
  assert.equal(standard.sections[0].id, 'attention'); assert.ok(standard.sections.every(s => s.visible));
  assert.equal(moveDashboardSection(custom, 'events', -1), custom);
  assert.equal(moveDashboardSection(custom, 'events', 8), custom);
});

test('only the eight known sections and boolean visibility are accepted', () => {
  const base = defaultDashboardLayout();
  for (const value of [undefined, {}, [], { ...base, version: 2 }, { ...base, userId: 'foreign' }, { ...base, sections: base.sections.slice(1) }, { ...base, sections: [base.sections[0], ...base.sections.slice(0, 7)] }, { ...base, sections: base.sections.map((s, i) => i ? s : { ...s, id: 'master' }) }, { ...base, sections: base.sections.map((s, i) => i ? s : { ...s, visible: 'true' }) }]) assert.equal(parseDashboardLayout(value), null);
  assert.deepEqual(parseDashboardLayout(base), base);
});

test('custom sections keep DOM order without wrappers or holes for a gated Constancy card', () => {
  const require = createRequire(import.meta.url), React = require('react'), ts = require('typescript'), record = { exports: {} };
  const code = ts.transpileModule(readFileSync('componentes/dashboard-layout-sections.tsx', 'utf8'), { compilerOptions: { module: ts.ModuleKind.CommonJS, jsx: ts.JsxEmit.ReactJSX } }).outputText;
  new Function('require','module','exports',code)(name => name.endsWith('.css') ? { default: { customLayout: 'layout' } } : require(name), record, record.exports);
  const { DashboardLayoutSections } = record.exports, cards = {};
  for (const { id } of defaultDashboardLayout().sections) cards[id] = id === 'consistency' ? null : React.createElement('section', { 'data-card': id }, id);
  const layout = moveDashboardSection(defaultDashboardLayout(), 'ranking', 0); layout.sections.find(s => s.id === 'payments').visible = false;
  const doc = new JSDOM(require('react-dom/server').renderToStaticMarkup(React.createElement(DashboardLayoutSections, { layout, cards }))).window.document;
  assert.deepEqual([...doc.querySelector('.layout').children].map(node => node.dataset.card), ['ranking', 'attention', 'agenda', 'activity', 'recent', 'events']);
  const hidden = { ...layout, sections: layout.sections.map(s => ({ ...s, visible: false })) };
  assert.equal(require('react-dom/server').renderToStaticMarkup(React.createElement(DashboardLayoutSections, { layout: hidden, cards })), '');
});
