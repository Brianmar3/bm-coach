/* eslint-disable @typescript-eslint/no-require-imports -- The isolated CommonJS loader transpiles actual TSX components for Node's test runner. */
// Component integration tests: actual React components, no source-text assertions.
const { test } = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), Module = require('node:module');
const ts = require('typescript'), { JSDOM } = require('jsdom');
const dom = new JSDOM('<!doctype html><html><body><div id="root"></div></body></html>', { url:'http://localhost/rutinas', pretendToBeVisual:true });
for (const key of ['window','document','HTMLElement','HTMLInputElement','HTMLTextAreaElement','HTMLSelectElement','Element','Node','MutationObserver','Event','MouseEvent','KeyboardEvent','getComputedStyle','localStorage']) global[key] = dom.window[key];
global.requestAnimationFrame = dom.window.requestAnimationFrame.bind(dom.window); global.cancelAnimationFrame = dom.window.cancelAnimationFrame.bind(dom.window);
global.IS_REACT_ACT_ENVIRONMENT = true;
global.innerWidth = 390; global.innerHeight = 844;
window.matchMedia = query => ({ matches: query.includes('max-width'), addEventListener(){}, removeEventListener(){} });
HTMLElement.prototype.scrollIntoView = function() {};
window.visualViewport = { height:844, addEventListener(){}, removeEventListener(){} };
Object.defineProperty(window,'innerHeight',{value:844,writable:true});
global.ResizeObserver = class { observe(){} disconnect(){} };
const originalResolve = Module._resolveFilename;
Module._resolveFilename = function(request,parent,...rest) { return originalResolve.call(this,request.startsWith('@/') ? path.join(process.cwd(),request.slice(2)) : request,parent,...rest); };
for (const extension of ['.tsx','.ts']) require.extensions[extension] = (mod,file) => mod._compile(ts.transpileModule(fs.readFileSync(file,'utf8'), { compilerOptions:{ module:ts.ModuleKind.CommonJS, target:ts.ScriptTarget.ES2022, jsx:ts.JsxEmit.ReactJSX, esModuleInterop:true } }).outputText,file);
require.extensions['.css'] = mod => { mod.exports = new Proxy({}, { get:(_target,key)=>key==='__esModule'?false:String(key) }); };
const React = require('react'), { act } = React, { createRoot } = require('react-dom/client');
const { ExerciseLibraryPicker, RoutineExerciseLibrarySession } = require('../componentes/exercise-library.tsx');
const { RoutineLibraryDrag, LibraryDragCard, LibraryDropZone } = require('../componentes/routine-library-drag.tsx');
const { RoutineDayNavigator } = require('../componentes/routine-editor-workspace.tsx');
const { TrainingLibraryBlockPicker } = require('../componentes/training-library-block-picker.tsx');
const { useRoutineEditorImmersive } = require('../componentes/use-routine-editor-immersive.ts');
const catalog = require('../data/bm-exercise-library.json').slice(0,3);
const { exerciseLibrarySummaries, exerciseLibraryFacets } = require('../lib/exercise-library.ts');
let root, detailFetch, batches, singles, closes;
const container = document.getElementById('root');
const find = label => { const result=[...container.querySelectorAll('button')].find(button=>button.getAttribute('aria-label')===label || button.textContent.trim()===label); assert.ok(result, label); return result; };
const click = async label => { await act(async()=>find(label).click()); };
const flush = async () => { await act(async()=>{ await new Promise(resolve=>setTimeout(resolve,30)); }); };
async function mountPicker() {
  batches=[]; singles=[]; closes=0;
  global.fetch = async (url,options) => {
    if (String(url)==='/api/exercise-library') return Response.json({ total:catalog.length,items:exerciseLibrarySummaries(catalog),facets:exerciseLibraryFacets(catalog),mediaEnabled:false });
    if (detailFetch) return detailFetch(url,options);
    return Response.json({exercise:catalog.find(item=>String(url).endsWith(encodeURIComponent(item.id)))});
  };
  root=createRoot(container);
  await act(async()=>root.render(React.createElement(RoutineExerciseLibrarySession,null,React.createElement(RoutineLibraryDrag,null,React.createElement(ExerciseLibraryPicker,{open:true,integrated:true,onClose(){closes++;},onSelect:item=>singles.push(item),onSelectMany:items=>batches.push(items)})))));
  await flush();
}
async function unmount() { await act(async()=>root.unmount()); detailFetch=undefined; }
test('selección múltiple conserva orden, atraviesa pestañas y confirma una sola incorporación',async()=>{
  await mountPicker();
  await click('Seleccionar '+catalog[1].displayNameEs); await click('Seleccionar '+catalog[0].displayNameEs);
  await click('Favoritos'); assert.match(container.textContent,/2 seleccionados/);
  await click('Biblioteca');
  await act(async()=>{ find('Agregar 2 ejercicios').click(); find('Agregar 2 ejercicios').click(); });
  await flush(); assert.equal(batches.length,1); assert.deepEqual(batches[0].map(item=>item.id),[catalog[1].id,catalog[0].id]); assert.equal(singles.length,0);
  assert.equal(container.querySelector('.library-selection'),null); await unmount();
});
test('fallo de red no incorpora una selección parcial ni pierde selección; permite reintentar',async()=>{
  await mountPicker(); await click('Seleccionar '+catalog[0].displayNameEs); await click('Seleccionar '+catalog[1].displayNameEs);
  detailFetch=async()=>Response.json({error:'ensayo'},{status:503});
  await click('Agregar 2 ejercicios'); await flush(); assert.equal(batches.length,0); assert.match(container.textContent,/siguen seleccionados/);
  detailFetch=undefined; await click('Agregar 2 ejercicios'); await flush(); assert.equal(batches.length,1); assert.equal(batches[0].length,2); await unmount();
});
test('cerrar durante una respuesta lenta cancela la inserción y no altera otro contexto',async()=>{
  await mountPicker(); await click('Seleccionar '+catalog[0].displayNameEs);
  let resolve; detailFetch=(_url,{signal})=>new Promise(done=>{ resolve=()=>done(Response.json({exercise:catalog[0]})); assert.equal(signal.aborted,false); });
  await click('Agregar 1 ejercicio'); await unmount(); await act(async()=>{resolve();}); assert.equal(batches.length,0);
});
test('Agregar individual limita doble pulsación y permite una copia intencional posterior',async()=>{
  await mountPicker(); const label='Agregar '+catalog[0].displayNameEs;
  await act(async()=>{find(label).click();find(label).click();}); await flush(); assert.equal(singles.length,1);
  await act(async()=>{await new Promise(resolve=>setTimeout(resolve,460));}); await click(label); await flush(); assert.equal(singles.length,2); await unmount();
});
test('modo inmersivo y teclado restauran los atributos al salir del editor',async()=>{
  function Harness(){useRoutineEditorImmersive();return React.createElement('input',{'aria-label':'Campo'});}
  root=createRoot(container); await act(async()=>root.render(React.createElement(Harness)));
  assert.equal(document.documentElement.dataset.routineEditor,'open');
  await act(async()=>{window.visualViewport.height=400;container.querySelector('input').focus();}); await flush();
  assert.equal(document.documentElement.dataset.routineKeyboard,'open');
  await act(async()=>{window.innerHeight=400;window.dispatchEvent(new Event('resize'));}); await flush();
  assert.equal(document.documentElement.dataset.routineKeyboard,'open','Android adjustResize keeps the keyboard state');
  await act(async()=>{window.innerHeight=844;window.visualViewport.height=844;document.dispatchEvent(new Event('focusout'));}); await flush();
  assert.equal(document.documentElement.dataset.routineKeyboard,'closed');
  await unmount(); assert.equal(document.documentElement.dataset.routineEditor,undefined); assert.equal(document.documentElement.dataset.routineKeyboard,undefined);
});
test('días compactos conservan todas las acciones y actúan sobre el día del menú',async()=>{
  const days=[1,2,3].map(n=>({clientId:'day-'+n,dayNumber:n,name:n===2?'Piernas A':'Día '+n,blocks:[],exercises:[]}));
  const removed=[],duplicated=[]; let changed;
  root=createRoot(container); await act(async()=>root.render(React.createElement(RoutineDayNavigator,{draft:{days},selected:1,select(){},change:value=>{changed=value;},add(){},remove:id=>removed.push(id),duplicate:id=>duplicated.push(id),rename(){}})));
  assert.equal(container.querySelector('small'),null); assert.equal(find('Día 1').textContent,'Día 1');
  await click('Acciones del día 2');
  const portalFind=label=>[...document.querySelectorAll('.routine-floating-actions button')].find(button=>button.textContent===label);
  await act(async()=>portalFind('Duplicar día').click()); assert.deepEqual(duplicated,['day-2']);
  await click('Acciones del día 2'); await act(async()=>portalFind('Mover antes').click()); assert.equal(changed.days[0].clientId,'day-2');
  await click('Acciones del día 2'); await act(async()=>portalFind('Eliminar día').click()); assert.deepEqual(removed,['day-2']); await unmount();
});
test('la tarjeta de biblioteca permite copia por arrastre; sus botones no inician arrastre',async()=>{
  window.matchMedia=()=>({matches:true,addEventListener(){},removeEventListener(){}});
  const copies=[];const item=catalog[0];
  root=createRoot(container); await act(async()=>root.render(React.createElement(RoutineLibraryDrag,null,
    React.createElement(LibraryDragCard,{source:{kind:'exercise',title:item.displayNameEs,resolve:async()=>({kind:'exercise',exercise:item})}},React.createElement('span',null,'Tarjeta'),React.createElement('button',null,'Favorito')),
    React.createElement(LibraryDropZone,{kind:'exercise',label:'Destino',insert:copy=>copies.push(copy)}))));
  const card=container.querySelector('.routine-library-card'),drop=container.querySelector('[data-library-drop]');
  function drag(target){const event=new Event('dragstart',{bubbles:true,cancelable:true});event.dataTransfer={setData(){},setDragImage(){}};target.dispatchEvent(event);return event;}
  await act(async()=>{const button=card.querySelector('button');button.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}));assert.equal(drag(card).defaultPrevented,true);});
  assert.equal(drop.dataset.enabled,undefined);
  await act(async()=>{card.dispatchEvent(new MouseEvent('pointerdown',{bubbles:true}));drag(card);}); assert.equal(drop.dataset.enabled,'true');
  await act(async()=>{const event=new Event('drop',{bubbles:true,cancelable:true});event.dataTransfer={};drop.dispatchEvent(event);}); await flush();
  assert.equal(copies.length,1);assert.equal(copies[0].exercise.id,item.id); await unmount();
});
test('selector de bloques previsualiza sin insertar; conserva Todos, búsqueda y filtros reales',async()=>{
  const { buildSuggestedTrainingBlocks } = require('../lib/suggested-training-blocks.ts');
  const blocks=buildSuggestedTrainingBlocks(require('../data/bm-exercise-library.json')), inserted=[];
  assert.ok(blocks.length);
  root=createRoot(container);await act(async()=>root.render(React.createElement(TrainingLibraryBlockPicker,{blocks,folders:[],ready:true,error:'',busyId:'',close(){},add:block=>inserted.push(block),onBlockChanged(){}})));
  assert.equal(find('Todos').getAttribute('aria-current'),'page');
  const preview=container.querySelector('[aria-expanded][aria-controls^="block-preview"]');
  assert.ok(preview); await act(async()=>preview.click()); assert.equal(preview.getAttribute('aria-expanded'),'true'); assert.equal(inserted.length,0);
  const search=container.querySelector('input[type="search"]');
  const enter=new KeyboardEvent('keydown',{key:'Enter',bubbles:true,cancelable:true}); await act(async()=>search.dispatchEvent(enter));
  assert.equal(enter.defaultPrevented,true); assert.equal(inserted.length,0);
  assert.ok(container.querySelector('[aria-label="Carpeta"]')); assert.ok(container.querySelector('[aria-label="Tipo de bloque"]')); assert.ok(container.querySelector('[aria-label="Tag"]'));
  await unmount();
});
test('selector de bloques deshabilita inserción y cierre mientras una incorporación está pendiente',async()=>{
  const { buildSuggestedTrainingBlocks } = require('../lib/suggested-training-blocks.ts');
  root=createRoot(container);await act(async()=>root.render(React.createElement(TrainingLibraryBlockPicker,{blocks:buildSuggestedTrainingBlocks(require('../data/bm-exercise-library.json')),folders:[],ready:true,error:'',busyId:'pending',close(){},add(){assert.fail('No insertar durante espera');},onBlockChanged(){}})));
  assert.equal(find('Cerrar selector de Biblioteca').disabled,true);
  const buttons=[...container.querySelectorAll('button')].filter(button=>button.textContent==='Agregar');assert.ok(buttons.length);assert.ok(buttons.every(button=>button.disabled));await unmount();
});

for (const dismiss of ['button','Escape']) test('vista previa vuelve a la misma biblioteca mediante '+dismiss,async()=>{
  await mountPicker(); await click('Seleccionar '+catalog[0].displayNameEs);
  const results=container.querySelector('.exercise-picker-results'); results.scrollTop=317;
  for(let n=0;n<2;n++) {
    await click('Ver '+catalog[n].displayNameEs); await flush();
    assert.equal(container.querySelector('.library-browser').hidden,true);
    if(dismiss==='button') await click('Cerrar vista previa del ejercicio');
    else await act(async()=>document.dispatchEvent(new KeyboardEvent('keydown',{key:'Escape',bubbles:true,cancelable:true})));
    assert.equal(closes,0); assert.equal(container.querySelector('.library-browser').hidden,false);
    assert.equal(container.querySelector('.exercise-picker-results'),results);
    assert.equal(results.scrollTop,317); assert.match(container.textContent,/1 seleccionados/);
  }
  await click('Cerrar biblioteca de ejercicios'); assert.equal(closes,1); await unmount();
});

test('transición del creador al editor conserva inmersión y restaura al último cierre',async()=>{
 function Owner(){useRoutineEditorImmersive();return null;}
 root=createRoot(container);
 await act(async()=>root.render(React.createElement(React.Fragment,null,React.createElement(Owner,{key:'create'}),React.createElement(Owner,{key:'editor'}))));
 await act(async()=>root.render(React.createElement(React.Fragment,null,React.createElement(Owner,{key:'editor'}))));
 assert.equal(document.documentElement.dataset.routineEditor,'open');
 await unmount();assert.equal(document.documentElement.dataset.routineEditor,undefined);
});
for(const count of [1,3,5,7,14])test('selector conserva '+count+' días y el nombre largo del seleccionado',async()=>{
 const days=Array.from({length:count},(_,i)=>({clientId:'d'+i,dayNumber:i+1,name:'Nombre personalizado muy largo '+i,blocks:[],exercises:[]}));
 root=createRoot(container);await act(async()=>root.render(React.createElement(RoutineDayNavigator,{draft:{days},selected:count,select(){},change(){},add(){}})));
 assert.equal(container.querySelectorAll('.routine-workspace-day').length,count);
 assert.match(container.querySelector('[data-selected="true"]').textContent,new RegExp('muy largo '+(count-1)));
 assert.equal(find('Agregar día').disabled,count===14);await unmount();
});

test('campos rápidos aplican la misma validación nativa visible que el detalle',async()=>{
 const {RoutineExerciseQuickFields}=require('../componentes/routine-exercise-quick-fields.tsx');
 const {createEmptyRoutineExerciseDraft}=require('../lib/routine-exercise-draft.ts');
 root=createRoot(container);await act(async()=>root.render(React.createElement(RoutineExerciseQuickFields,{exercise:createEmptyRoutineExerciseDraft(1),update(){}})));
 assert.equal(container.querySelector('[aria-label="Ejercicio"]').checkValidity(),false);
 const weight=container.querySelector('[aria-label="Peso inicial (kg)"]');weight.value='1001';assert.equal(weight.checkValidity(),false);
 const rest=container.querySelector('[aria-label="Descanso (seg.)"]');rest.value='3601';assert.equal(rest.checkValidity(),false);await unmount();
});
