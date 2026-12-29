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
const profile=(id,serviceType='PERSONALIZED',status='activo',lifecycleStatus=status)=>({id,serviceType,data:{firstName:id,lastName:'Prueba',status,lifecycleStatus}});

test('read model uses three batched scoped queries, excludes classes/inactive/suspended and handles mixed separately',async()=>{
 const calls=[]; const db={studentRecord:{findMany:async q=>{calls.push(q);assert.equal(q.where.workspaceId,'tenant-a');assert.deepEqual(q.where.serviceType.in,['PERSONALIZED','MIXED']);return [profile('a'),profile('b','MIXED'),profile('c','CLASSES'),profile('d','PERSONALIZED','inactivo'),profile('e','MIXED','activo','suspendido'),profile('f')];}},
 trainingRoutine:{findMany:async q=>{calls.push(q); assert.equal(q.where.workspaceId,'tenant-a');assert.equal(q.where.status,'ACTIVA');assert.equal(q.where.kind,'ASSIGNED');assert.equal(q.where.archivedAt,null);assert.equal(q.where.scope,'WORKSPACE');assert.deepEqual(q.where.assignments.some,{studentId:{in:['a','b','f']},active:true,archivedAt:null});assert.equal(q.where.OR[1].startDate.lte.toISOString(),'2026-12-30T12:00:00.000Z');assert.equal(q.where.days.some.active,true);assert.equal(q.where.days.some.archivedAt,null);assert.deepEqual(q.orderBy,{updatedAt:'desc'});assert.equal(q.select.assignments.where.student.workspaceId,'tenant-a');return [{id:'r',days:[{id:'d1',dayNumber:1},{id:'d2',dayNumber:2}],assignments:[{studentId:'a'},{studentId:'b'}]}];}},
 workoutSession:{findMany:async q=>{calls.push(q);assert.deepEqual(q.where.student,{workspaceId:'tenant-a'});assert.deepEqual(q.where.routine,{workspaceId:'tenant-a'});assert.equal(q.where.status,'COMPLETED');assert.equal(q.where.date.lt.toISOString(),'2026-12-31T12:00:00.000Z');return [{id:'s',studentId:'b',routineId:'r',dayId:'d1',routineDayNumberSnapshot:1,date:new Date('2026-12-29T00:00:00Z'),status:'COMPLETED'}];}}};
 const {loadRoutineManagementOverview}=loader({'@/lib/prisma':{prisma:db}})('@/lib/routine-management-overview-data');
 const result=await loadRoutineManagementOverview('tenant-a','2026-12-30',db);
 assert.equal(calls.length,3); assert.equal(result.assignedClients,2); assert.deepEqual(result.clientsWithoutRoutine,['f']);
 assert.equal(result.routines.r.clients.find(c=>c.studentId==='b').goal.progress,1);
 assert.equal(result.routines.r.clients.find(c=>c.studentId==='a').goal.progress,0);
 await assert.rejects(()=>loadRoutineManagementOverview(' ','2026-12-30',db));
});
test('empty workspace performs no routine/session queries and never invents a counter',async()=>{
 const db={studentRecord:{findMany:async()=>[]},trainingRoutine:{findMany:async()=>assert.fail('unneeded query')},workoutSession:{findMany:async()=>assert.fail('unneeded query')}};
 const {loadRoutineManagementOverview}=loader({'@/lib/prisma':{prisma:db}})('@/lib/routine-management-overview-data');
 assert.deepEqual(await loadRoutineManagementOverview('empty','2026-12-30',db),{clientsWithoutRoutine:[],assignedClients:0,routines:{}});
});
test('summary endpoint obtains workspace from authenticated session, ignores caller-selected workspace and is read-only',async()=>{
 let called=0;
 const route=loader({'@/lib/trainer-workspace':{requireTrainerWorkspace:async()=>({workspaceId:'trusted'})},'@/lib/routine-management-overview-data':{loadRoutineManagementOverview:async id=>{called++;assert.equal(id,'trusted');return {assignedClients:0,clientsWithoutRoutine:[],routines:{}};}}})('@/app/api/rutinas/resumen/route');
 assert.equal((await route.GET()).status,200);assert.equal(called,1);assert.equal(route.POST,undefined);
 const blocked=loader({'@/lib/trainer-workspace':{requireTrainerWorkspace:async()=>{throw new Error('denied');}},'@/lib/routine-management-overview-data':{loadRoutineManagementOverview:async()=>assert.fail('unauthorized read')}})('@/app/api/rutinas/resumen/route');
 assert.equal((await blocked.GET()).status,503);
});
const ui=loader()('@/componentes/routine-management-overview');
test('four accessible indicators select their real filter; loading counts remain unknown',()=>{
 let selected=''; const props={counts:{activas:2,borradores:3,archivadas:4},overview:{clientsWithoutRoutine:['a'],assignedClients:2,routines:{}},ready:true,selected:'activas',select:value=>selected=value};
 const tree=ui.RoutineManagementIndicators(props);
 for(const button of tree.props.children){button.props.onClick();assert.equal(selected,button.key);}
 const html=renderToStaticMarkup(tree);for(const label of ['Rutinas activas','Clientes sin rutina','Borradores','Archivadas'])assert.ok(html.includes(label));
 assert.match(html,/aria-pressed="true"/);
 const loading=renderToStaticMarkup(React.createElement(ui.RoutineManagementIndicators,{...props,ready:false,overview:null})); assert.equal((loading.match(/<strong>—<\/strong>/g)||[]).length,4);
});
test('missing client list has empty/loading states and existing tenant-protected profile destination',()=>{
 assert.match(renderToStaticMarkup(React.createElement(ui.ClientsWithoutRoutine,{students:[],ready:false})),/Cargando/);
 assert.match(renderToStaticMarkup(React.createElement(ui.ClientsWithoutRoutine,{students:[],ready:true})),/No hay clientes/);
 assert.equal(renderToStaticMarkup(React.createElement(ui.ClientsWithoutRoutine,{students:[],ready:false,failed:true})), '');
 const html=renderToStaticMarkup(React.createElement(ui.ClientsWithoutRoutine,{students:[{id:'a',firstName:'Ana',lastName:'Demo',serviceType:'MIXED'}],ready:true}));assert.match(html,/Mixto/);assert.match(html,/\/alumnos\?studentId=a/);
});
test('weekly progress exposes individual values, accessible range and unavailable states',()=>{
 const goal={progress:1,target:3}; const entry={clients:[{studentId:'a',name:'Ana',goal}]};
 const html=renderToStaticMarkup(React.createElement(ui.RoutineWeeklyProgress,{entry}));assert.match(html,/1\/3 días/);assert.match(html,/aria-valuemax="3"/);assert.doesNotMatch(html,/Sin métrica/);
 assert.match(renderToStaticMarkup(React.createElement(ui.RoutineWeeklyProgress,{})),/Sin planificación vigente/);
 assert.match(renderToStaticMarkup(React.createElement(ui.RoutineWeeklyProgress,{failed:true})),/No disponible/);
 assert.match(renderToStaticMarkup(React.createElement(ui.RoutineWeeklyProgress,{loading:true})),/Actualizando/);
 assert.match(renderToStaticMarkup(React.createElement(ui.RoutineWeeklyProgress,{entry:{clients:[...entry.clients,{studentId:'b',name:'Beto',goal:{progress:0,target:2}}]}})),/2 clientes/);
});
test('main listing keeps existing actions while drafts/archives omit weekly tracking; library rendering stays unchanged',()=>{
 const {RoutineManagementPanel}=loader()('@/componentes/routine-management-panel');
 const routine={id:'r',kind:'assigned',name:'Rutina demo',status:'activa',objective:'Fuerza',students:[{id:'a',name:'Ana Demo'}],historicalStudents:[],days:[{exercises:[]}],updatedAt:'2026-12-30'};
 const actions=new Proxy({},{get:()=>()=>{}});const props={routines:[routine],mode:'rutinas',routineSection:'activas',ready:true,busyId:'',duplicatingId:'',actions,overview:{clientsWithoutRoutine:[],assignedClients:1,routines:{r:{clients:[{studentId:'a',name:'Ana Demo',latestSessionDate:'2026-12-29',goal:{progress:1,target:3}}]}}}};
 const html=renderToStaticMarkup(React.createElement(RoutineManagementPanel,props));assert.match(html,/Abrir plan/);assert.match(html,/Más acciones/);assert.match(html,/Abrir seguimiento/);assert.match(html,/1\/3 días/);assert.match(html,/29\/12\/2026/);
 for(const status of ['borrador','archivada']){
  const output=renderToStaticMarkup(React.createElement(RoutineManagementPanel,{...props,routineSection:status==='borrador'?'borradores':'archivadas',routines:[{...routine,status}]}));
  assert.doesNotMatch(output,/Objetivo semanal|Sin métrica|Último entrenamiento|1\/3 días/);assert.match(output,status==='borrador'?/Continuar editando/:/Abrir plan/);
 }
 assert.match(renderToStaticMarkup(React.createElement(RoutineManagementPanel,{...props,routines:[],filtered:true})),/No hay rutinas que coincidan/);
 const legacy=renderToStaticMarkup(React.createElement(RoutineManagementPanel,{...props,mode:'plantillas',overview:undefined,routines:[{...routine,kind:'template'}]}));assert.match(legacy,/Sin métrica/);assert.doesNotMatch(legacy,/Objetivo semanal/);
});
