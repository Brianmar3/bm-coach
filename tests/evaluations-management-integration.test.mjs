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
function fixture() {
 let workspaceId='workspace-a',allowed=true,origin=true;const records=new Map([['workspace-a',{id:'settings-a',workspaceId:'workspace-a',data:{systemName:'Marca A',accentColor:'#123456',plans:[{name:'Demo'}],consistencyEnabled:true,unrelated:'preserved'}}]]);
 const db={coachSettingsRecord:{findFirst:async({where})=>records.get(where.workspaceId)??null,
 update:async({where,data})=>{const record=records.get(where.workspaceId);assert.equal(record.id,where.id);record.data=data.data;return record;},
 create:async({data})=>{records.set(data.workspaceId,data);return data;}},$transaction:async(fn,options)=>{assert.equal(options.isolationLevel,'Serializable');return fn(db);}};
 const route=loader({'@/lib/prisma':{prisma:db},'@/lib/trainer-workspace':{requireTrainerWorkspace:async()=>{if(!allowed)throw Error('denied');return {workspaceId,userId:'coach'};}},'@/lib/portal-auth':{validRequestOrigin:()=>origin}})('@/app/api/admin/evaluaciones/preferencias/route');
 const put=value=>route.PUT(new Request('https://app.test/api/admin/evaluaciones/preferencias',{method:'PUT',body:JSON.stringify(value)}));
 return {route,put,records,setWorkspace:value=>workspaceId=value,setAllowed:value=>allowed=value,setOrigin:value=>origin=value};
}
test('reminder persists after reload, preserves branding and plans, and is isolated across workspaces',async()=>{
 const f=fixture();assert.deepEqual(await(await f.route.GET()).json(),{days:0});assert.equal((await f.put({days:60})).status,200);
 assert.deepEqual(await(await f.route.GET()).json(),{days:60});const a=f.records.get('workspace-a').data;
 assert.equal(a.systemName,'Marca A');assert.equal(a.accentColor,'#123456');assert.equal(a.plans[0].name,'Demo');assert.equal(a.consistencyEnabled,true);assert.equal(a.unrelated,'preserved');
 f.setWorkspace('workspace-b');assert.deepEqual(await(await f.route.GET()).json(),{days:0});assert.equal((await f.put({days:30})).status,200);
 assert.equal(f.records.get('workspace-b').data.evaluationReminderDays,30);assert.equal(f.records.get('workspace-b').data.systemName,'ArezGES');
 f.setWorkspace('workspace-a');assert.deepEqual(await(await f.route.GET()).json(),{days:60});assert.equal((await f.put({days:0})).status,200);assert.deepEqual(await(await f.route.GET()).json(),{days:0});
});
test('preference rejects unauthorized, cross-origin, malformed and unsupported values without writes',async()=>{
 const f=fixture();f.setAllowed(false);assert.equal((await f.route.GET()).status,401);assert.equal((await f.put({days:30})).status,401);
 f.setAllowed(true);f.setOrigin(false);assert.equal((await f.put({days:30})).status,403);f.setOrigin(true);
 for(const input of [{days:7},{days:'30'},{days:30,workspaceId:'foreign'},null,[],{},'30'])assert.equal((await f.put(input)).status,400);
 assert.equal(f.records.get('workspace-a').data.evaluationReminderDays,undefined);
});
test('configuration saves preserve dedicated preference and the existing summary remains scoped/batched',()=>{
 const store=readFileSync(resolve(root,'app/api/store/[collection]/route.ts'),'utf8');assert.match(store,/evaluationReminderDays: current\?\.evaluationReminderDays \?\? 0/);
 const api=readFileSync(resolve(root,'app/api/admin/evaluaciones/progreso/route.ts'),'utf8');assert.match(api,/requireTrainerWorkspace/);assert.match(api,/student: \{ workspaceId \}/);assert.match(api,/Promise.all/);
});
test('management rows have contextual actions and history without schedules or clinical measurements',()=>{
 let stateIndex=0;const react={...React,useEffect:()=>{},useState:initial=>{const idx=stateIndex++;return [idx===9?true:typeof initial==='function'?initial():initial,()=>{}];}};
 const {EvaluationsManagementPanel}=loader({react})('@/componentes/evaluations-management-panel');
 const student={id:'a',firstName:'Ana',lastName:'Demo',birthDate:'',goal:'Fuerza',serviceType:'MIXED',studentStatus:'ACTIVE',schedules:[{id:'s',label:'No mostrar horario en tarjeta'}]};
 const evaluation={id:'draft',studentId:'a',date:'2026-12-29',version:1,status:'IN_PROGRESS',completionPercentage:20,primaryGoal:'',reassessmentDate:'',weight:70,source:'PHYSICAL'};
 const html=renderToStaticMarkup(React.createElement(EvaluationsManagementPanel,{students:[student],evaluations:[evaluation],onChoose:()=>{},onCreate:()=>{},onHistory:()=>{}}));
 assert.match(html,/Continuar evaluación/);assert.match(html,/Historial de Ana Demo/);assert.match(html,/0 evaluaciones/);assert.doesNotMatch(html,/No mostrar horario en tarjeta|IMC|kg|Horario \/ grupo/);
 for(const text of ['Clientes evaluados','Sin evaluación','En curso','Reevaluación sugerida'])assert.ok(html.includes(text));
});
