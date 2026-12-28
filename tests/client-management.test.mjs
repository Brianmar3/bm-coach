import test from 'node:test';
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {readFileSync} from 'node:fs';
const require=createRequire(import.meta.url),ts=require('typescript');
function load(file,deps={}){const m={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(id=>deps[id]??require(id),m,m.exports);return m.exports;}
const dates=load('lib/payment-dates.ts'), rules=load('lib/dashboard-read-model.ts',{'@/lib/payment-dates':dates}), helpers=load('lib/client-management.ts');

test('whole portfolio indicators, percentages, zero denominator, lifecycle updates and focus sets',()=>{
 const follow={today:'2026-12-28',newStudentIds:['a','a','foreign'],dueSoonStudentIds:['a','b','a'],lowActivityStudentIds:['a','b']};
 let items=[{id:'a',status:'activo'},{id:'b',status:'inactivo'},{id:'c',status:'suspendido'}];
 assert.deepEqual(helpers.clientIndicators(items,follow),{total:3,active:1,inactive:1,activePercentage:33,inactivePercentage:33,newCount:1,dueCount:1,lowCount:1});
 items=items.map(i=>({...i,status:'activo'}));assert.equal(helpers.clientIndicators(items,follow).active,3);
 items.push({id:'d',status:'activo'});assert.equal(helpers.clientIndicators(items,follow).total,4);
 items[0].status='inactivo';assert.equal(helpers.clientIndicators(items,follow).dueCount,1);
 assert.equal(helpers.clientIndicators([],null).activePercentage,0);assert.equal(helpers.clientIndicators([],null).newCount,null);
 assert.equal(helpers.clientFocus('invalid'),'todos');assert.equal(helpers.clientFocusIds('todos',follow),null);
 assert.deepEqual([...helpers.clientFocusIds('nuevos',follow)],['a','foreign']);assert.deepEqual([...helpers.clientFocusIds('actividad',null)],[]);
});

test('read-only followup matches Dashboard payment/activity rules, Argentina month, real attendance and workspace isolation',async()=>{
 const record=(id,workspaceId,data={},createdAt='2026-12-15T12:00:00Z',serviceType='CLASSES',payments=[{status:'PAGADO',paidDate:new Date()}])=>({id,workspaceId,data:{status:'activo',dueDate:'2026-12-30',monthlyFee:100,...data},createdAt:new Date(createdAt),serviceType,payments});
 const rows=[record('low','a'),record('present','a'),record('occurrence','a'),record('inactive','a',{status:'inactivo'}),record('suspended','a',{lifecycleStatus:'suspendido'}),record('new-assignment','a'),record('old','a',{},'2026-12-01T01:00:00Z'),record('personal','a',{},undefined,'PERSONALIZED'),record('mixed','a',{},undefined,'MIXED'),record('no-pay','a',{},undefined,undefined,[]),record('debt','a',{},undefined,undefined,[{status:'VENCIDO',paidDate:null}]),record('overdue','a',{dueDate:'2026-12-27'}),record('foreign','b')];
 const queries=[];const scoped=(name,selector)=>({findMany:async args=>{queries.push([name,args]);return selector(args);}});
 const db={studentRecord:scoped('records',({where})=>rows.filter(r=>r.workspaceId===where.workspaceId)),weeklyClassAssignment:scoped('assignments',({where})=>rows.filter(r=>r.workspaceId===where.student.workspaceId&&r.id!=='new-assignment').map(r=>({studentId:r.id}))),classAttendance:scoped('legacy',({where})=>rows.filter(r=>r.workspaceId===where.student.workspaceId&&r.id==='present').map(r=>({studentId:r.id}))),classOccurrenceAttendance:scoped('occurrences',({where})=>rows.filter(r=>r.workspaceId===where.student.workspaceId&&r.id==='occurrence').map(r=>({studentId:r.id})))};
 const {loadClientFollowup}=load('lib/client-followup-server.ts',{'@/lib/prisma':{prisma:db},'@/lib/coached-students':{coachedStudentsWhere:{coached:true}},'@/lib/payment-dates':dates,'@/lib/dashboard-read-model':rules});
 const a=await loadClientFollowup('a','2026-12-28');
 assert.ok(a.newStudentIds.includes('low'));assert.ok(!a.newStudentIds.includes('old'));assert.ok(!a.newStudentIds.includes('foreign'));
 assert.deepEqual(a.lowActivityStudentIds,['low','old','mixed','no-pay','debt','overdue']);
 assert.ok(a.dueSoonStudentIds.includes('low'));for(const id of ['inactive','suspended','no-pay','debt','overdue','foreign'])assert.ok(!a.dueSoonStudentIds.includes(id),id);
 const b=await loadClientFollowup('b','2026-12-28');assert.deepEqual(b.lowActivityStudentIds,['foreign']);assert.deepEqual(b.dueSoonStudentIds,['foreign']);
 for(const[name,{where}]of queries){if(name==='records')assert.deepEqual(where.AND,[{coached:true}]);else assert.ok(['a','b'].includes(where.student.workspaceId));if(name==='assignments'){assert.equal(where.schedule.workspaceId,where.student.workspaceId);assert.equal(where.active,true);assert.equal(where.assignedAt.lte.toISOString(),'2026-12-21T03:00:00.000Z');}if(name==='legacy'){assert.equal(where.status,'PRESENT');assert.equal(dates.databaseDateKey(where.date.gte),'2026-12-22');}if(name==='occurrences'){assert.equal(where.actualAttendance,'PRESENT');assert.equal(where.occurrence.workspaceId,where.student.workspaceId);}}
});

test('endpoint uses only authenticated workspace, returns no-store and fails without leaking details',async()=>{
 let auth={workspaceId:'a'},calls=0,fail=false;
 const route=load('app/api/admin/client-followup/route.ts',{'@/lib/trainer-workspace':{requireTrainerWorkspace:async()=>{if(!auth)throw Error('private');return auth;}},'@/lib/client-followup-server':{loadClientFollowup:async id=>{calls++;assert.equal(id,auth.workspaceId);if(fail)throw Error('private-db');return{today:'2026-12-28',newStudentIds:[],dueSoonStudentIds:[],lowActivityStudentIds:[]};}}});
 let response=await route.GET(new Request('https://qa.test/api/admin/client-followup?workspaceId=foreign'));assert.equal(response.status,200);assert.equal(response.headers.get('cache-control'),'private, no-store');assert.equal(calls,1);
 fail=true;response=await route.GET();assert.equal(response.status,503);assert.ok(!(await response.text()).includes('private-db'));
 auth=null;response=await route.GET();assert.equal(response.status,401);assert.equal(calls,2);
});
