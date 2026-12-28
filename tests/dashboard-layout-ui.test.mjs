import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { readFileSync } from 'node:fs';
import { JSDOM } from 'jsdom';
import * as layout from '../lib/dashboard-layout.ts';
const require = createRequire(import.meta.url), renderer = createRequire(require.resolve('@testing-library/react')), React = renderer('react'), ts = require('typescript');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { url: 'https://qa.test/configuracion/inicio', pretendToBeVisual: true });
for (const name of ['window','document','navigator','location','HTMLElement','Element','Node','Event','MouseEvent','PointerEvent']) Object.defineProperty(globalThis,name,{configurable:true,value:dom.window[name]});
globalThis.IS_REACT_ACT_ENVIRONMENT = true;
const { render,screen,fireEvent,waitFor,act,cleanup } = renderer('@testing-library/react');
const originalFetch=globalThis.fetch, originalTimeout=window.setTimeout, originalClear=window.clearTimeout;
let backClose, nav=[], saved, puts=[], fail=false, confirmCount=0;
function load(file,deps={}) { const record={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText)(name=>{if(name in deps)return deps[name];if(name==='react'||name.startsWith('react/'))return renderer(name);if(name.startsWith('.')||name.startsWith('@/'))throw Error(name);return require(name);},record,record.exports);return record.exports; }
const dragHook=load('componentes/use-dashboard-layout-drag.ts');
const {DashboardLayoutEditor}=load('componentes/dashboard-layout-editor.tsx',{
  'next/link':{default:({children,...props})=>React.createElement('a',props,children)},
  'next/navigation':{useRouter:()=>({push:value=>nav.push(value),back:()=>nav.push('BACK')})},
  '@/componentes/module-shell':{ModuleShell:({children,title,action})=>React.createElement('main',null,React.createElement('h1',null,title),action,children)},
  '@/componentes/icons':new Proxy({},{get:()=>()=>React.createElement('svg',{'aria-hidden':true})}),
  '@/componentes/use-trainer-keyboard-interactions':{useEscapeLayer:(active,close)=>{backClose=active?close:null;}},
  '@/lib/trainer-back-layers':{afterTrainerLayersClose:action=>action()},
  '@/lib/dashboard-layout':layout,'./use-dashboard-layout-drag':dragHook,
  './dashboard-layout-editor.module.css':{default:new Proxy({},{get:(_o,key)=>String(key)})},
});
const {useDashboardLayout}=load('componentes/use-dashboard-layout.ts',{'@/lib/dashboard-layout':layout});
afterEach(()=>{cleanup();globalThis.fetch=originalFetch;window.setTimeout=originalTimeout;window.clearTimeout=originalClear;});
function setup(preference={canCustomize:true,layout:null,effectiveLayout:null,revision:0}) {
  nav=[];puts=[];fail=false;confirmCount=0;saved=structuredClone(preference);backClose=null;
  window.confirm=()=>{confirmCount++;return false;};
  globalThis.fetch=async(_url,options={})=>{
    if(options.method==='PUT') {const body=JSON.parse(options.body);puts.push(body);if(fail)return Response.json({error:'Error ficticio de guardado'},{status:500});saved={...saved,layout:body.layout,effectiveLayout:body.layout,revision:saved.revision+1};return Response.json(saved);}
    return Response.json(saved);
  };
}
const ids=()=>[...document.querySelectorAll('[data-dashboard-section]')].map(node=>node.dataset.dashboardSection);
test('arrows and switches are draft-only; save, reload and reset use the existing server snapshot',async()=>{
  setup();let view=render(React.createElement(DashboardLayoutEditor));await screen.findByRole('switch',{name:'Mostrar Atención hoy'});
  fireEvent.click(screen.getByRole('button',{name:'Subir Próximos eventos'}));
  fireEvent.click(screen.getByRole('switch',{name:'Mostrar Cobros'}));assert.equal(puts.length,0);
  assert.equal(screen.getByRole('switch',{name:'Mostrar Cobros'}).getAttribute('aria-checked'),'false');
  fireEvent.click(screen.getByRole('button',{name:'Guardar cambios'}));await screen.findByText('Distribución del inicio guardada correctamente.');
  assert.equal(puts.length,1);assert.equal(saved.layout.sections[6].id,'events');assert.equal(saved.layout.sections.find(s=>s.id==='payments').visible,false);
  view.unmount();view=render(React.createElement(DashboardLayoutEditor));await screen.findByRole('switch',{name:'Mostrar Cobros'});assert.equal(ids()[6],'events');
  fireEvent.click(screen.getByRole('button',{name:'Restablecer distribución original'}));assert.equal(puts.length,1);
  fireEvent.click(screen.getByRole('button',{name:'Guardar cambios'}));await screen.findByText('Distribución del inicio guardada correctamente.');
  assert.equal(puts[1].layout,null);assert.equal(saved.revision,2);view.unmount();
});
test('without Premium the option remains visible but all editing controls are disabled',async()=>{
  const custom=layout.moveDashboardSection(layout.defaultDashboardLayout(),'events',0);
  setup({canCustomize:false,layout:custom,effectiveLayout:null,revision:8});render(React.createElement(DashboardLayoutEditor));await screen.findByRole('switch',{name:'Mostrar Atención hoy'});
  assert.equal(ids()[0],'attention');assert.equal(screen.getByRole('button',{name:'Guardar cambios'}).disabled,true);
  for(const control of screen.getAllByRole('switch'))assert.equal(control.disabled,true);
  assert.equal(screen.getByRole('button',{name:'Restablecer distribución original'}).disabled,true);assert.equal(puts.length,0);assert.deepEqual(saved.layout,custom);
});
test('failed saves preserve the draft and never claim success; exit, Back and unload warn only while dirty',async()=>{
  setup();render(React.createElement(DashboardLayoutEditor));await screen.findByRole('switch',{name:'Mostrar Atención hoy'});
  fireEvent.click(screen.getByRole('switch',{name:'Mostrar Agenda de hoy'}));
  const unload=new window.Event('beforeunload',{cancelable:true});window.dispatchEvent(unload);assert.equal(unload.defaultPrevented,true);
  fireEvent.click(screen.getByRole('button',{name:'Salir sin guardar'}));assert.equal(nav.length,0);assert.equal(confirmCount,1);
  act(()=>backClose());assert.equal(nav.length,0);assert.equal(confirmCount,2);
  fail=true;fireEvent.click(screen.getByRole('button',{name:'Guardar cambios'}));await screen.findByRole('alert');
  assert.equal(screen.getByRole('switch',{name:'Mostrar Agenda de hoy'}).getAttribute('aria-checked'),'false');assert.equal(Boolean(screen.queryByText('Distribución del inicio guardada correctamente.')),false);
  fail=false;fireEvent.click(screen.getByRole('button',{name:'Guardar cambios'}));await screen.findByText('Distribución del inicio guardada correctamente.');
  const clean=new window.Event('beforeunload',{cancelable:true});window.dispatchEvent(clean);assert.equal(clean.defaultPrevented,false);
  fireEvent.click(screen.getByRole('switch',{name:'Mostrar Cobros'}));window.confirm=()=>true;act(()=>backClose());assert.deepEqual(nav,['BACK']);
});
function pointer(type,x=100,y=300) {const event=new window.MouseEvent(type,{bubbles:true,cancelable:true,button:0,clientX:x,clientY:y});Object.defineProperties(event,{pointerId:{value:9},pointerType:{value:'touch'},isPrimary:{value:true}});return event;}
test('mobile drag waits for long press, commits once on release, never autoscrolls, and cancels cleanly',async()=>{
  setup();render(React.createElement(DashboardLayoutEditor));const handle=await screen.findByRole('button',{name:'Arrastrar Atención hoy'});
  let timers=new Map(),n=0,scrolls=0,captured=false;
  window.setTimeout=(fn)=>{timers.set(++n,fn);return n;};window.clearTimeout=id=>timers.delete(id);window.scrollBy=()=>scrolls++;
  handle.setPointerCapture=()=>{captured=true;};handle.hasPointerCapture=()=>captured;handle.releasePointerCapture=()=>{captured=false;};
  let target=document.querySelector('[data-dashboard-section="ranking"]');document.elementFromPoint=()=>target;
  fireEvent(handle,pointer('pointerdown'));assert.equal(timers.size,1);assert.equal(Boolean(document.querySelector('[data-dragging="true"]')),false);
  act(()=>{const tasks=[...timers.values()];timers.clear();tasks.forEach(fn=>fn());});
  for(let i=0;i<50;i++)act(()=>window.dispatchEvent(pointer('pointermove',389)));
  assert.equal(timers.size,0);assert.equal(scrolls,0);assert.equal(ids()[0],'attention');
  act(()=>window.dispatchEvent(pointer('pointerup',389)));assert.equal(ids()[6],'attention');assert.equal(puts.length,0);assert.equal(captured,false);
  act(()=>window.dispatchEvent(pointer('pointerup',389)));assert.equal(ids()[6],'attention');
  fireEvent(handle,pointer('pointerdown'));act(()=>{const tasks=[...timers.values()];timers.clear();tasks.forEach(fn=>fn());});
  target=document.querySelector('[data-dashboard-section="agenda"]');act(()=>window.dispatchEvent(pointer('pointermove')));act(()=>window.dispatchEvent(pointer('pointercancel')));
  assert.equal(ids()[6],'attention');assert.equal(timers.size,0);assert.equal(captured,false);assert.equal(Boolean(document.querySelector('[data-dragging="true"]')),false);
  fireEvent(handle,pointer('pointerdown'));assert.equal(timers.size,1);act(()=>window.dispatchEvent(new window.Event('blur')));assert.equal(timers.size,0);
});
test('dashboard refetches effective layout on focus so downgrade uses standard and reactivation restores it',async()=>{
  const custom=layout.moveDashboardSection(layout.defaultDashboardLayout(),'ranking',0);setup({canCustomize:true,layout:custom,effectiveLayout:custom,revision:1});
  function Preview(){const state=useDashboardLayout();return React.createElement('output',null,state.ready?(state.layout?.sections[0].id??'standard'):'loading');}
  render(React.createElement(Preview));await screen.findByText('ranking');
  saved={...saved,canCustomize:false,effectiveLayout:null};act(()=>window.dispatchEvent(new window.Event('focus')));await screen.findByText('standard');
  saved={...saved,canCustomize:true,effectiveLayout:custom};act(()=>window.dispatchEvent(new window.Event('focus')));await waitFor(()=>assert.equal(document.querySelector('output').textContent,'ranking'));
});
