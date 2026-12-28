import test, { afterEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { JSDOM } from 'jsdom';
const require = createRequire(import.meta.url), ts = require('typescript');
const dom = new JSDOM('<!doctype html><html><body></body></html>', { pretendToBeVisual: true, url: 'https://qa.test/clases/planificacion?date=2026-12-27' });
for (const name of ['window','document','navigator','HTMLElement','Element','Node','HTMLInputElement','Event','KeyboardEvent','getComputedStyle']) Object.defineProperty(globalThis,name,{configurable:true,value:name==='getComputedStyle'?dom.window[name].bind(dom.window):dom.window[name]});
globalThis.IS_REACT_ACT_ENVIRONMENT=true;
const rendererRequire=createRequire(require.resolve('@testing-library/react'));
const React=rendererRequire('react'), {render,screen,fireEvent,cleanup,act,waitFor}=require('@testing-library/react');
function load(file,deps={}){const record={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{jsx:ts.JsxEmit.ReactJSX,module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>{if(name in deps)return deps[name];if(name==='react'||name.startsWith('react/'))return rendererRequire(name);if(name.startsWith('@/')||name.startsWith('.'))throw Error(name);return require(name);},record,record.exports);return record.exports;}
const empty=()=>null, icons=new Proxy({},{get:()=>()=>React.createElement('svg',{'aria-hidden':true})});
const originalFetch=globalThis.fetch, originalPerformance=globalThis.performance;
const originalRAF=globalThis.requestAnimationFrame, originalCancel=globalThis.cancelAnimationFrame;
const originalWindowTimeout=window.setTimeout, originalWindowClear=window.clearTimeout;
afterEach(()=>{cleanup();globalThis.fetch=originalFetch;Object.defineProperty(globalThis,'performance',{configurable:true,value:originalPerformance});globalThis.requestAnimationFrame=originalRAF;globalThis.cancelAnimationFrame=originalCancel;window.setTimeout=originalWindowTimeout;window.clearTimeout=originalWindowClear;});
const commands=load('lib/trainer-commands.ts').quickAddCommands;
let pending=[],navigated=[];
const {TrainerFloatingActions}=load('componentes/trainer-floating-actions.tsx',{
  'next/link':{default:({children,href,...props})=>React.createElement('a',{href,...props},children)},
  'next/navigation':{useRouter:()=>({push:href=>navigated.push(href)})},
  '@/lib/trainer-back-layers':{afterTrainerLayersClose:action=>pending.push(action)},
  '@/componentes/use-trainer-keyboard-interactions':{useEscapeLayer:()=>{}},
});
test('all five quick actions close the sheet before navigating to their explicit intent',async()=>{
  globalThis.requestAnimationFrame=callback=>{callback();return 1;};globalThis.cancelAnimationFrame=()=>{};
  for(const command of commands.slice(0,5)){
    pending=[];navigated=[];
    const view=render(React.createElement(TrainerFloatingActions,{actions:commands,title:'Agregar rápido'}));
    fireEvent.click(screen.getByRole('button',{name:'Abrir acciones rápidas'}));
    assert.equal(document.querySelector('[data-trainer-floating-trigger]').hidden,true);
    const link=screen.getByRole('link',{name:command.label});assert.equal(link.getAttribute('href'),command.href);
    fireEvent.click(link);assert.equal(screen.queryByRole('dialog'),null);assert.deepEqual(navigated,[]);
    pending.splice(0).forEach(action=>action());assert.deepEqual(navigated,[command.href]);view.unmount();
  }
  assert.equal(commands.find(c=>c.id==='new-class').href,'/clases/planificacion?accion=nueva');
  assert.equal(commands.find(c=>c.id==='evaluation').href,'/evaluaciones?accion=nueva');
});
const {AttendanceClassControls}=load('componentes/attendance-class-controls.tsx',{
  '@/componentes/keyboard-dialog':{KeyboardDialog:({onClose,children,...props})=>{void onClose;return React.createElement('div',props,children);}},
  '@/componentes/icons':icons,
});
test('compact attendance controls expose complete schedule names and preserve date/schedule actions',()=>{
  const changed=[],schedule={id:'fake-s',classType:'Entrenamiento funcional con un nombre largo',startTime:'07:00',endTime:'08:00',students:Array(6).fill({})};
  render(React.createElement(AttendanceClassControls,{date:'2026-12-28',schedule,schedules:[schedule],total:4,onDate:date=>changed.push(date),onSchedule:id=>changed.push(id)}));
  assert.ok(screen.getByText('4 en lista · 6 asignados al horario'));
  fireEvent.change(screen.getByLabelText('Fecha de asistencia'),{target:{value:'2026-12-29'}});
  fireEvent.click(screen.getByRole('button',{name:'07:00–08:00'}));
  const choice=screen.getByRole('button',{name:'07:00–08:00 · Entrenamiento funcional con un nombre largo'});
  assert.match(choice.className,/whitespace-normal/);fireEvent.click(choice);
  assert.deepEqual(changed,['2026-12-29','fake-s']);assert.equal(screen.queryByRole('dialog'),null);
});
const touch=load('componentes/use-touch-class-copy.ts');
const {GroupClassPlanning}=load('componentes/group-class-planning.tsx',{
  'next/navigation':{useSearchParams:()=>new URL(window.location.href).searchParams},
  '@/componentes/classes-week-navigation':{ClassesWeekNavigation:({date})=>React.createElement('output',{'data-visible-date':date},date)},
  '@/lib/classes-agenda':{validClassDate:value=>/^\d{4}-\d{2}-\d{2}$/.test(value??'')},
  './classes-agenda.module.css':{default:{}},
  '@/lib/class-rich-text':{classRichPlainText:value=>value},
  '@/componentes/class-notes-editor':{ClassNotesEditor:empty,ClassNotesView:empty},
  '@/app/rutinas/page':{default:empty},
  '@/componentes/use-group-class-draft':{useGroupClassDraft:()=>({ready:true,status:'saved',clearSavedDraft:async()=>{}})},
  '@/componentes/use-touch-class-copy':touch,
  '@/lib/class-plan-drag':load('lib/class-plan-drag.ts'),
  '@/componentes/use-trainer-keyboard-interactions':{useEscapeLayer:()=>{}},
});
function fakeClock(){globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);return{async tick(ms){await act(async()=>{await new Promise(resolve=>setTimeout(resolve,ms));});}}}
function touchEvent(type,x=389,y=300){const event=new window.Event(type,{bubbles:true,cancelable:true});Object.defineProperty(event,'touches',{value:type==='touchmove'?[{identifier:1,clientX:x,clientY:y}]:[]});Object.defineProperty(event,'changedTouches',{value:[{identifier:1,clientX:x,clientY:y}]});return event;}
function setupPlanning(date='2026-12-27'){
  dom.reconfigure({url:'https://qa.test/clases/planificacion?date='+date});
  window.matchMedia=()=>({matches:true});window.scrollBy=()=>{};
  Object.defineProperty(window,'innerWidth',{configurable:true,value:390});Object.defineProperty(window,'innerHeight',{configurable:true,value:740});
  const records=[{id:'original',date,sortOrder:0,snapshot:{name:'Clase ficticia original',modality:'Funcional',blocks:[{name:'Clase',text:'Contenido original'}]},occurrence:null}],writes=[];
  globalThis.fetch=async(url,options={})=>{
    if(url==='/api/clases/biblioteca')return Response.json([]);
    if(url.startsWith('/api/clases/planes?start=')){const start=url.split('=')[1],end=new Date(start+'T12:00Z');end.setUTCDate(end.getUTCDate()+6);return Response.json({plans:records.filter(p=>p.date>=start&&p.date<=end.toISOString().slice(0,10)),occurrences:[],recent:[]});}
    if(url==='/api/clases/planes'&&options.method==='POST'){const input=JSON.parse(options.body);writes.push(input);assert.equal(input.sourcePlanId,'original');records.push({...structuredClone(records[0]),id:'copy-'+writes.length,date:input.date,snapshot:{...records[0].snapshot,name:input.name}});return Response.json({id:'copy-'+writes.length});}
    throw Error('Unexpected request '+options.method+' '+url);
  };
  document.elementFromPoint=()=>document.querySelector('[data-selected="true"] [data-plan-day]');
  return{records,writes};
}
async function beginTouch(clock){const card=await screen.findByRole('button',{name:'Abrir Clase ficticia original'});fireEvent.touchStart(card,{touches:[{identifier:1,clientX:190,clientY:300}]});await clock.tick(350);assert.ok(document.querySelector('[data-class-drag-preview]'));await act(async()=>{document.dispatchEvent(touchEvent('touchmove'));});await clock.tick(1);}
test('long-press stays active across day/week edges; release confirms one independent copy and survives reload',async()=>{
  const {records,writes}=setupPlanning(),clock=fakeClock();let view=render(React.createElement(GroupClassPlanning));
   await beginTouch(clock);  await clock.tick(600);assert.ok(document.querySelector('[data-visible-date="2026-12-27"]'));
   await clock.tick(100);  await waitFor(()=>assert.ok(document.querySelector('[data-visible-date="2026-12-28"]')));
   await waitFor(()=>assert.equal(Boolean(screen.queryByText('Cargando planificación…')),false)); 
  assert.ok(document.querySelector('[data-class-drag-preview]'));
  await clock.tick(700);assert.ok(document.querySelector('[data-visible-date="2026-12-29"]'));
  await act(async()=>{document.dispatchEvent(touchEvent('touchend'));});
  const dialog=screen.getByRole('dialog',{name:'Copiar clase'});assert.ok(dialog);assert.equal(writes.length,0);
  fireEvent.click(screen.getByRole('button',{name:'Copiar clase',exact:true}));
  await waitFor(()=>assert.equal(Boolean(screen.queryByRole('dialog',{name:'Copiar clase'})),false));
  assert.equal(writes.length,1);assert.equal(records.length,2);assert.equal(records[0].date,'2026-12-27');assert.equal(records[1].date,'2026-12-29');assert.equal(records[0].snapshot.blocks[0].text,'Contenido original');
  view.unmount();dom.reconfigure({url:'https://qa.test/clases/planificacion?date=2026-12-29'});view=render(React.createElement(GroupClassPlanning));
   await waitFor(()=>assert.equal(Boolean(screen.queryByText('Cargando planificación…')),false)); assert.equal(document.querySelectorAll('article[data-plan-card]').length,1);view.unmount();
});
test('cancelled edge drag creates no copy; left edge crosses back into previous week',async()=>{
  const {records,writes}=setupPlanning('2026-12-28'),clock=fakeClock();render(React.createElement(GroupClassPlanning));await beginTouch(clock);
  await act(async()=>document.dispatchEvent(touchEvent('touchmove',1)));await clock.tick(1);await clock.tick(700);assert.ok(document.querySelector('[data-visible-date="2026-12-27"]'));
  await act(async()=>document.dispatchEvent(touchEvent('touchcancel',1)));assert.equal(document.querySelector('[data-class-drag-preview]'),null);
  await act(async()=>document.dispatchEvent(touchEvent('touchend',1)));assert.equal(Boolean(screen.queryByRole('dialog',{name:'Copiar clase'})),false);assert.equal(writes.length,0);assert.equal(records.length,1);
});

test('desktop drop keeps the original copy confirmation; cancelling never writes',async()=>{
  const {records,writes}=setupPlanning();render(React.createElement(GroupClassPlanning));
  const card=await screen.findByRole('button',{name:'Abrir Clase ficticia original'});
  const dataTransfer={effectAllowed:'',setData(){}};
  fireEvent.dragStart(card,{dataTransfer});
  fireEvent.drop(document.querySelector('[data-plan-day="2026-12-26"]'),{dataTransfer});
  assert.ok(screen.getByRole('dialog',{name:'Copiar clase'}));
  assert.equal(writes.length,0);fireEvent.click(screen.getByRole('button',{name:'Cancelar',exact:true}));
  assert.equal(records.length,1);assert.equal(records[0].date,'2026-12-27');
});

test('new-class intent opens the editor even when planning is already mounted',async()=>{
  setupPlanning();const view=render(React.createElement(GroupClassPlanning));
  await screen.findByRole('button',{name:'Abrir Clase ficticia original'});
  dom.reconfigure({url:'https://qa.test/clases/planificacion?accion=nueva'});
  view.rerender(React.createElement(GroupClassPlanning));
  assert.ok(await screen.findByRole('button',{name:'Guardar clase',exact:true}));
  assert.equal(new URL(window.location.href).searchParams.has('accion'),false);
});
