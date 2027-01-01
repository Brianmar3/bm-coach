import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import ts from 'typescript';
import { availableTourSteps } from '../lib/portal-tour.ts';
import { tourJourney } from '../lib/portal-tour-journey.ts';

test('todos los objetivos de los recorridos se declaran en componentes reales, fuera de las maquetas de prueba', () => {
  const declared = new Set();
  const walk = directory => {
    for (const entry of fs.readdirSync(directory, {withFileTypes:true})) {
      const name = path.join(directory, entry.name);
      if (entry.isDirectory()) walk(name);
      else if (name.endsWith('.tsx')) {
        const source = ts.createSourceFile(name, fs.readFileSync(name, 'utf8'), ts.ScriptTarget.Latest, true, ts.ScriptKind.TSX);
        const visit = node => {
          if (ts.isJsxAttribute(node) && ['data-portal-tour', 'tourTarget'].includes(node.name.getText(source)) && node.initializer) {
            const strings = item => { if (ts.isStringLiteral(item)) declared.add(item.text); ts.forEachChild(item, strings); };
            strings(node.initializer);
          }
          ts.forEachChild(node, visit);
        };
        visit(source);
      }
    }
  };
  walk('componentes'); walk('app/portal');
  for (const personalized of [false, true]) for (const classes of [false, true]) for (const routine of [false, true]) {
    const caps = {classes, personalized, routine, weekly:true, points:true, nutrition:true, assistant:true};
    for (const step of availableTourSteps(caps)) for (const from of ['/portal', '/portal/clases', '/portal/rutina', '/portal/registro']) {
      for (const stage of tourJourney(step, caps, from)) {
        const target = stage.target.startsWith('nav:') ? 'navigation' : stage.target;
        assert.ok(declared.has(target), `${step.id}: ${target} no tiene objetivo en el portal real`);
        if (stage.unavailable) assert.ok(declared.has(stage.unavailable.target), `${step.id}: falta el estado real de indisponibilidad`);
      }
    }
  }
});
