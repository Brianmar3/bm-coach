import assert from 'node:assert/strict';
import test from 'node:test';
import { personalizedWeeklyGoal, personalizedMissionView } from '../lib/personalized-weekly-goal.ts';
import { canAttendGroupClasses } from '../lib/student-service.ts';
import { serviceWeeklyBonus } from '../lib/service-weekly-bonus.ts';
import { buildSportsPointEvents, sportsTrainingDays, type SportsContract } from '../lib/sports-point-policy.ts';
import { combinedConstancy } from '../lib/student-consistency.ts';
import { mergePortalRefresh } from '../lib/portal-weekly-mission-refresh.ts';
import type { PortalData } from '../types/portal.ts';

const routine={id:'routine-a',days:[1,2,3].map(dayNumber=>({id:'day-'+dayNumber,dayNumber}))};
const session=(day=1,date='2026-12-28',status='COMPLETED')=>({id:'session-'+day,routineId:routine.id,dayId:'day-'+day,routineDayNumberSnapshot:day,date,status});
const today='2026-12-30';
test('group eligibility distinguishes services, inactive clients and leaves',()=>{
 for(const service of ['CLASSES','PERSONALIZED','MIXED'] as const) assert.equal(canAttendGroupClasses(service,{status:'activo'}),service!=='PERSONALIZED');
 for(const status of ['inactivo','suspendido']) assert.equal(canAttendGroupClasses('MIXED',{status}),false);
 assert.equal(canAttendGroupClasses('CLASSES',{status:'activo',lifecycleStatus:'suspendido'}),false);
});
test('a three-day routine defines 0/3, 1/3, 2/3 and 3/3 regardless of commercial frequency',()=>{
 for(let count=0;count<=3;count++) {const goal=personalizedWeeklyGoal(today,routine,Array.from({length:count},(_,index)=>session(index+1)));const view=personalizedMissionView(goal,5);assert.equal(view.target,3);assert.equal(view.progress,count);assert.equal(view.percentage,[0,33,67,100][count]);assert.equal(view.state,count===3?'COMPLETED':'ACTIVE');}
});
test('starting, sets and repeated saves are not extra sessions; only completed routine days count',()=>{
 const completed=session();const logs=[completed,{...completed,id:'duplicate',date:'2026-12-29'},session(2,undefined,'IN_PROGRESS'),session(3,undefined,'PENDING'),{...session(2),routineId:'foreign-routine'},session(3,'2027-01-04')];
 assert.equal(personalizedWeeklyGoal(today,routine,logs).progress,1);
 assert.equal(personalizedWeeklyGoal(today,routine,logs.filter(log=>log.id!==completed.id && log.id!=='duplicate')).progress,0);
 assert.equal(personalizedWeeklyGoal(today,routine,[{...session(2),dayId:null}]).progress,1);
});
test('no routine or frequency is informational, new plan and new Monday recalculate without deleting history',()=>{
 assert.equal(personalizedWeeklyGoal(today,null,[]).target,0);assert.ok(personalizedMissionView(personalizedWeeklyGoal(today,null,[]),5).unavailable);
 assert.equal(personalizedWeeklyGoal(today,{...routine,days:[]},[]).target,0);
 const logs=[session(1),session(2),session(3)];assert.equal(personalizedWeeklyGoal('2027-01-04',routine,logs).progress,0);
 assert.equal(personalizedWeeklyGoal(today,{...routine,id:'new-routine'},logs).progress,0);assert.equal(logs.length,3);
});
test('personalized bonus is one +5 per week and uses the routine, not the two-day commercial plan',()=>{
 const contracts:SportsContract[]=[{start:'2026-12-01',end:null,serviceType:'PERSONALIZED',active:true,frequencyDays:2}];
 const days=sportsTrainingDays([28,29,30].map(day=>({id:String(day),date:'2026-12-'+day,kind:'routine' as const,hasWeight:false})),contracts,'PERSONALIZED');
 const base=buildSportsPointEvents({start:'2026-12-01',today,days,contracts,achievements:[]});
 for(let count=0;count<=3;count++) {
 const goal=personalizedWeeklyGoal(today,routine,Array.from({length:count},(_,i)=>session(i+1)));
 const ledger=new Map<string,number>();for(let save=0;save<4;save++) {const result=serviceWeeklyBonus(base,{today,start:'2026-12-01',serviceType:'PERSONALIZED',contracts,goal,previous:[...ledger.keys()].map(eventKey=>({eventKey,active:true}))});for(const event of result.events.filter(event=>event.eventType==='WEEKLY_MISSION')) ledger.set(event.eventKey,event.points);}
 assert.equal(ledger.size,count===3?1:0);assert.equal([...ledger.values()].reduce((sum,n)=>sum+n,0),count===3?5:0);
 }
});
test('mixed bonus preserves its existing combined distinct-day rule and is never doubled',()=>{
 const contracts:SportsContract[]=[{start:'2026-12-01',end:null,serviceType:'MIXED',active:true,frequencyDays:2}];
 const days=sportsTrainingDays([{id:'class',date:'2026-12-28',kind:'class',hasWeight:false},{id:'routine',date:'2026-12-28',kind:'routine',hasWeight:true},{id:'routine-2',date:'2026-12-29',kind:'routine',hasWeight:false}],contracts,'MIXED');assert.equal(days.length,2);
 const base=buildSportsPointEvents({start:'2026-12-01',today,days,contracts,achievements:[]});const resolved=serviceWeeklyBonus(base,{today,start:'2026-12-01',serviceType:'MIXED',contracts,goal:personalizedWeeklyGoal(today,routine,[session()]),previous:[]});assert.deepEqual(resolved.events.filter(event=>event.eventType==='WEEKLY_MISSION').map(event=>event.points),[5]);
 const closed=serviceWeeklyBonus([],{today,start:'2026-12-01',serviceType:'PERSONALIZED',contracts:[{...contracts[0],serviceType:'PERSONALIZED'}],goal:null,previous:[{eventKey:'sports:weekly:2026-12-21',active:true}]});assert.deepEqual(closed.preserved,['sports:weekly:2026-12-21']);
});
test('mixed constancy keeps sources separate and unknown planning does not create risk',()=>{
 const week=(present:number,reason:string|null=null)=>({start:'2026-12-21',target:3,present,reason});
 const row=combinedConstancy([week(3)],[week(0)]);assert.equal(row.modality,'PERSONALIZED');assert.equal(row.state,'RISK');assert.equal(row.classWeeks[0].present,3);
 assert.equal(combinedConstancy([week(3)],[week(0,'Sin planificación histórica')]).state,'UNASSESSED');
});
test('refresh accepts reduced progress and informational states, including personalized service',()=>{
 const goal=personalizedMissionView(personalizedWeeklyGoal(today,routine,[session(),session(2)]),5);
 const data=(mission:typeof goal)=>({profile:{id:'client',serviceType:'PERSONALIZED',status:'activo'},home:{weeklyMission:mission}} as PortalData);
 const removed=personalizedMissionView(personalizedWeeklyGoal(today,routine,[session()]),5);assert.equal(mergePortalRefresh(data(goal),data(removed),today).home.weeklyMission?.progress,1);
 const noPlan=personalizedMissionView(personalizedWeeklyGoal(today,null,[]),5);assert.equal(mergePortalRefresh(data(goal),data(noPlan),today).home.weeklyMission?.target,0);
});
