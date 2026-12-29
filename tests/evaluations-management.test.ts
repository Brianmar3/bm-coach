import assert from 'node:assert/strict';import test from 'node:test';
import { buildEvaluationManagement,filterEvaluationManagement,evaluationManagementCounts,savedEvaluationReminderDays,validEvaluationReminderDays } from '../lib/evaluation-management.ts';
import type { EvaluationListItem } from '../lib/evaluation-workspace.ts';
const today='2026-12-30';
const people=[{id:'a',firstName:'Ana',lastName:'Pérez',birthDate:'',goal:'Fuerza',serviceType:'PERSONALIZED' as const,studentStatus:'ACTIVE' as const},{id:'b',firstName:'Beto',lastName:'Demo',birthDate:'',goal:'',serviceType:'MIXED' as const,studentStatus:'ACTIVE' as const},{id:'c',firstName:'Cora',lastName:'Demo',birthDate:'',goal:'',serviceType:'CLASSES' as const,studentStatus:'INACTIVE' as const}];
const item=(id:string,studentId='a',date='2026-11-30',status:EvaluationListItem['status']='COMPLETED'):EvaluationListItem=>({id,studentId,date,status,version:1,completionPercentage:100,primaryGoal:'',reassessmentDate:'',weight:null,source:'PHYSICAL'});
const filters={query:'',service:'ALL' as const,studentStatus:'ACTIVE' as const,scheduleId:'',status:'ALL' as const,from:'',to:''};
test('counts distinct clients and completed evaluations, keeps drafts separate from last completed date',()=>{
 const rows=buildEvaluationManagement([...people,people[0]],[item('a1'),item('a1'),item('a2','a','2026-12-01'),item('draft','a','2026-12-29','IN_PROGRESS'),item('b-draft','b','2026-12-29','IN_PROGRESS')],today,30);
 assert.equal(rows.length,3);assert.equal(rows[0].completedCount,2);assert.equal(rows[0].lastCompletedDate,'2026-12-01');assert.equal(rows[0].inProgressId,'draft');assert.equal(rows[0].suggested,false);
 assert.equal(rows[1].completedCount,0);assert.equal(rows[1].lastCompletedDate,'');assert.deepEqual(evaluationManagementCounts(rows),{COMPLETED:1,NONE:2,IN_PROGRESS:2,SUGGESTED:0});
});
test('30/60/90 calendar-day boundaries, disabled and future dates do not invent reminders',()=>{
 for(const [date,days,expected] of [['2026-11-30',30,true],['2026-12-01',30,false],['2026-10-31',60,true],['2026-11-01',60,false],['2026-10-01',90,true],['2026-10-02',90,false],['2025-01-01',0,false],['2027-01-01',30,false]] as const){
 assert.equal(buildEvaluationManagement(people,[item('eval','a',date)],today,days)[0].suggested,expected);
 }
 const year=buildEvaluationManagement(people,[item('eval','a','2026-12-02')],'2027-01-01',30);assert.equal(year[0].suggested,true);
});
test('never-evaluated clients and drafts only are not suggested; percentage does not manufacture workflow status',()=>{
 const rows=buildEvaluationManagement(people,[{...item('draft','b','2026-01-01','IN_PROGRESS'),completionPercentage:100}],today,30);
 assert.equal(rows[1].hasDraft,true);assert.equal(rows[1].suggested,false);assert.equal(rows[0].suggested,false);
 const completed=buildEvaluationManagement(people,[{...item('done'),completionPercentage:20}],today,30);assert.equal(completed[0].completedCount,1);
});
test('active/inactive, service, names with accents and indicator filters compose',()=>{
 const rows=buildEvaluationManagement(people,[item('done'),item('draft','b','2026-12-30','IN_PROGRESS'),item('inactive','c')],today,30);
 assert.deepEqual(filterEvaluationManagement(rows,filters).map(r=>r.id),['a','b']);
 assert.deepEqual(filterEvaluationManagement(rows,{...filters,query:'perez',service:'PERSONALIZED',status:'SUGGESTED'}).map(r=>r.id),['a']);
 assert.deepEqual(filterEvaluationManagement(rows,{...filters,service:'MIXED',status:'IN_PROGRESS'}).map(r=>r.id),['b']);
 assert.deepEqual(filterEvaluationManagement(rows,{...filters,studentStatus:'INACTIVE',service:'CLASSES'}).map(r=>r.id),['c']);
 assert.deepEqual(filterEvaluationManagement(rows,{...filters,status:'NONE'}).map(r=>r.id),['b']);
});
test('date filter uses last completed date inclusively, not date of draft; no date does not match',()=>{
 const rows=buildEvaluationManagement(people,[item('done'),item('draft','a','2026-12-30','IN_PROGRESS')],today,30);
 assert.deepEqual(filterEvaluationManagement(rows,{...filters,from:'2026-11-30',to:'2026-11-30'}).map(r=>r.id),['a']);
 assert.deepEqual(filterEvaluationManagement(rows,{...filters,from:'2026-12-01'}),[]);
});
test('legacy completed records and explicit recommended status remain completed without changing history',()=>{
 const old={...item('old','a','2026-11-01','REASSESSMENT_RECOMMENDED'),source:'LEGACY_JSON' as const};const before=JSON.stringify(old);
 const rows=buildEvaluationManagement(people,[old],today,60);assert.equal(rows[0].completedCount,1);assert.equal(rows[0].suggested,false);assert.equal(JSON.stringify(old),before);
});
test('empty and invalid preferences default to disabled, validation rejects coercion',()=>{
 for(const value of [null,{},undefined,{evaluationReminderDays:7},{evaluationReminderDays:'30'}])assert.equal(savedEvaluationReminderDays(value),0);
 for(const value of [0,30,60,90])assert.equal(validEvaluationReminderDays(value),true);
 for(const value of ['30',null,NaN,1,-1,undefined])assert.equal(validEvaluationReminderDays(value),false);
});
