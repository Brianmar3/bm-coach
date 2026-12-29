import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync, existsSync } from 'node:fs';
import { resolve, dirname } from 'node:path';
import { createRequire } from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript'),React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
const root=resolve(import.meta.dirname,'..');
function loader(overrides={}) {
 const cache=new Map();
 function load(name,parent=root+'/entry.ts') {
  if(Object.hasOwn(overrides,name))return overrides[name];
  if(name.endsWith('.css'))return {__esModule:true,default:new Proxy({},{get:(_,key)=>String(key)})};
  if(name==='next/link')return {__esModule:true,default:({children,...props})=>React.createElement('a',props,children)};
  if(!name.startsWith('.')&&!name.startsWith('@/'))return require(name);
  let file=name.startsWith('@/')?resolve(root,name.slice(2)):resolve(dirname(parent),name);
  if(!existsSync(file)||!file.match(/\.(ts|tsx)$/))file=['.ts','.tsx','/index.ts','/index.tsx'].map(ext=>file+ext).find(existsSync)||file;
  if(cache.has(file))return cache.get(file).exports;
  const mod={exports:{}};cache.set(file,mod);
  const code=ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX,target:ts.ScriptTarget.ES2022,esModuleInterop:true}}).outputText;
  new Function('require','module','exports',code)(n=>load(n,file),mod,mod.exports); return mod.exports;
 }
 return load;
}

function review(groups=[]) {
 let index=0;
 const react={...React,useState:initial=>[index++===0?groups:index===2?false:typeof initial==='function'?initial():initial,()=>{}],useEffect:()=>{},useMemo:fn=>fn(),useCallback:fn=>fn};
 const {RoutineDuplicatesReview}=loader({react})('@/componentes/routine-duplicates-review');
 return renderToStaticMarkup(React.createElement(RoutineDuplicatesReview,{close:()=>{},onDeleted:()=>{},onArchived:()=>{}}));
}
test('duplicates modal has accessible X and concise empty state',()=>{
 const html=review();
 for(const text of ['Posibles duplicados','Revisá rutinas con nombres y estructuras similares. No se eliminará ninguna automáticamente','No encontramos rutinas duplicadas','Tu listado está al día']) assert.ok(html.includes(text));
 assert.match(html,/aria-label="Cerrar posibles duplicados"/);assert.doesNotMatch(html,/>Cerrar<|flujo corregido|Coincidencias conservadoras/);
});
test('duplicates keep explicit retention and guarded destructive actions',()=>{
 const row=(id,safeToDelete)=>({id,name:'Rutina de prueba',status:'BORRADOR',createdAt:'2026-12-29',updatedAt:'2026-12-29',students:[],dayCount:3,blockCount:3,exerciseCount:12,sessionCount:0,versionCount:0,lastSessionAt:null,safeToDelete,riskReasons:[]});
 const html=review([{id:'group',objective:'Fuerza',routines:[row('original',false),row('copy',true)]}]);
 assert.match(html,/Conservar esta/);assert.match(html,/Seguro para eliminar/);assert.match(html,/Eliminar rutina/);assert.match(html,/Archivar/);assert.doesNotMatch(html,/fusionar|merge/i);
});
test('review action is inside filters, with closure marker, and search has no outer card',()=>{
 const page=readFileSync(resolve(root,'app/rutinas/page.tsx'),'utf8');
 assert.equal((page.match(/>Revisar duplicados<\/button>/g)||[]).length,1);
 assert.match(page,/<section className=\{layout.filterActions\}[\s\S]*?data-close-filters[\s\S]*?Revisar duplicados<\/button>[\s\S]*?<\/SearchWithFilters>/);
 assert.match(page,/<div className="mb-4 min-w-0"><SearchWithFilters/);
 assert.match(page,/overview.assignedClients === 1 \? "cliente" : "clientes"/);
});
test('layout changes are mobile-scoped with equal tabs and floating-action clearance',()=>{
 const css=readFileSync(resolve(root,'componentes/routine-management-overview.module.css'),'utf8');
 assert.match(css,/@media\(max-width:767px\)[\s\S]*?repeat\(3,minmax\(0,1fr\)\)/);
 assert.match(css,/min-height:78px/);assert.match(css,/padding-bottom:calc\(10rem \+ env\(safe-area-inset-bottom/);
 const modal=readFileSync(resolve(root,'componentes/routine-duplicates-review.module.css'),'utf8');
 for(const expected of ['min-width:0','min-height:0','100dvh','safe-area-inset-left','safe-area-inset-right','overflow:auto','overscroll-behavior:contain'])assert.ok(modal.includes(expected));
});
