import assert from 'node:assert/strict';
import test from 'node:test';
import { routineManagementOverview, clientsWithoutRoutineFilter } from '../lib/routine-management-overview.ts';
import { routineStatusCounts, routinesForStatusSection } from '../lib/routine-list-organization.ts';
import { personalizedWeeklyGoal } from '../lib/personalized-weekly-goal.ts';
import type { TrainingRoutine } from '../types/gestion.ts';
const today='2026-12-30';
const clients=[{id:'a',name:'Ana Prueba'},{id:'b',name:'Beto Prueba'},{id:'c',name:'Cora Prueba'}];
const routine={id:'r',days:[{id:'d1',dayNumber:1},{id:'d2',dayNumber:2}],assignments:[{studentId:'a'},{studentId:'b'},{studentId:'foreign'}]};
const session=(studentId='a',dayId='d1',date='2026-12-28',status='COMPLETED',routineId='r')=>({id:`${studentId}-${dayId}-${date}`,studentId,routineId,dayId,routineDayNumberSnapshot:1,date,status});

test('counts clients separately from routines and identifies missing current assignments',()=>{
 const result=routineManagementOverview(today,clients,[routine],[]);
 assert.equal(result.assignedClients,2); assert.deepEqual(result.clientsWithoutRoutine,['c']);
 assert.equal(result.routines.r.clients.length,2);
 assert.deepEqual(routineManagementOverview(today,clients,[],[]).clientsWithoutRoutine,['a','b','c']);
 assert.deepEqual(routineManagementOverview(today,[],[],[]),{clientsWithoutRoutine:[],assignedClients:0,routines:{}});
});
test('weekly progress reuses portal rules, distinct days, completed sessions and current week only',()=>{
 const sessions=[session(),session('a','d1','2026-12-29'),session('a','d2','2026-12-29','IN_PROGRESS'),session('a','d2','2026-12-21'),session('a','d2','2026-12-31'),session('a','d2','2026-12-29','COMPLETED','old'),session('a','deleted','2026-12-29'),session('foreign','d2')];
 const result=routineManagementOverview(today,clients,[routine],sessions);
 assert.deepEqual(result.routines.r.clients[0].goal,personalizedWeeklyGoal(today,routine,sessions.filter(s=>s.studentId==='a')));
 assert.equal(result.routines.r.clients[0].goal.progress,1);
 assert.equal(result.routines.r.clients[1].goal.progress,0);
 assert.equal(result.routines.r.clients[0].latestSessionDate,'2026-12-29');
});
test('most recently updated current routine wins and old routine sessions never contribute',()=>{
 const latest={...routine,id:'new',assignments:[{studentId:'a'}]};
 const result=routineManagementOverview(today,clients,[latest,routine],[session()]);
 assert.equal(result.routines.new.clients[0].goal.progress,0);
 assert.equal(result.routines.new.clients[0].latestSessionDate,'');
 assert.deepEqual(result.routines.r.clients.map(c=>c.studentId),['b']);
});
test('Monday and year crossing reset weekly progress without discarding last completed date',()=>{
 const result=routineManagementOverview('2027-01-04',clients,[routine],[session('a','d1','2027-01-03')]);
 assert.equal(result.routines.r.clients[0].goal.progress,0);
 assert.equal(result.routines.r.clients[0].latestSessionDate,'2027-01-03');
});
test('missing client search and existing client filter compose without leaking other clients',()=>{
 const data=[{id:'a',firstName:'Ana',lastName:'Prueba'},{id:'c',firstName:'Cora',lastName:'Demo'}];
 assert.deepEqual(clientsWithoutRoutineFilter(data,['c'],'DEMO','todos').map(c=>c.id),['c']);
 assert.deepEqual(clientsWithoutRoutineFilter(data,['c'],'','a'),[]);
 assert.deepEqual(clientsWithoutRoutineFilter(data,[],'','todos'),[]);
});
test('existing status filters preserve drafts, archives and exclude templates',()=>{
 const records=[['a','activa','assigned'],['b','borrador','assigned'],['c','archivada','assigned'],['d','activa','template']].map(([id,status,kind])=>({id,status,kind,updatedAt:'2026-12-29'})) as TrainingRoutine[];
 assert.deepEqual(routineStatusCounts(records),{activas:1,borradores:1,archivadas:1});
 for(const [section,id] of [['activas','a'],['borradores','b'],['archivadas','c']] as const) assert.deepEqual(routinesForStatusSection(records,section).map(r=>r.id),[id]);
});
