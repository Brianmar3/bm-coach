import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {PGlite} from '@electric-sql/pglite';
import {constancyThreshold,constancyWeek,constancyState,constancyEventKey} from '../lib/student-consistency.ts';
import {publishConstancy} from '../lib/student-consistency-delivery.ts';
function weekly(target,present,status='ABSENT') {return {id:'fake-a',name:'Alumno ficticio',studentType:'',service:'Clases',plan:'Plan ficticio',entries:Array.from({length:target},(_,i)=>({id:String(i),date:`2026-12-${14+i}`,status:i<present?'PRESENT':status,occurrenceId:null,scheduleId:null,startTime:'08:00',endTime:'09:00',discipline:'Clase',recordedAt:null,observation:null,recordedBy:null,method:null})),present,absent:target-present,justified:0,percentage:0,expected:target,completedDays:present,automaticAbsent:0,weekClosed:true};}
const week=(target,present,start='2026-12-14')=>constancyWeek(start,weekly(target,present),true);
test('thresholds match contracted days and proportionally extend from one to seven',()=>{assert.deepEqual([1,2,3,4,5,6,7].map(constancyThreshold),[0,1,1,2,3,3,4]);for(const [target,count]of [[5,3],[3,1],[2,1]])assert.equal(constancyState([week(target,count)]),'FOLLOW_UP');assert.equal(constancyState([week(5,4)]),'CONSTANT');});
test('zero attendance and sustained decline escalate without looking at an open week',()=>{assert.equal(constancyState([week(5,0)]),'RISK');assert.equal(constancyState([week(5,3),week(5,3,'2026-12-07')]),'RISK');assert.equal(constancyState([week(5,3),week(3,1,'2026-12-07')]),'FOLLOW_UP');const open=weekly(5,0);open.weekClosed=false;assert.equal(constancyState([constancyWeek('2026-12-21',open,true)]),'UNASSESSED');});
test('justified absences, cancellation, unknown attendance and missing opportunities do not accuse a student',()=>{for(const status of ['JUSTIFIED','CANCELLED','NO_RECORD'])assert.equal(constancyState([constancyWeek('2026-12-14',weekly(5,0,status),true)]),'UNASSESSED');const missing=weekly(5,0);missing.entries=[];assert.equal(constancyState([constancyWeek('2026-12-14',missing,true)]),'UNASSESSED');});
test('recent joins, inactive membership, leave and plan transitions can never be evaluated when ineligible',()=>{assert.equal(constancyState([constancyWeek('2026-12-14',weekly(5,0),false)]),'UNASSESSED');assert.equal(constancyState([constancyWeek('2026-12-14',undefined,false)]),'UNASSESSED');});
test('two classes in one day count as one training day, never as confirmations',()=>{const student=weekly(2,2);student.entries[1].date=student.entries[0].date;const result=constancyWeek('2026-12-14',student,true);assert.equal(result.present,1);assert.ok(result.reason);});
test('isolated UTF-8 PostgreSQL-compatible base: migration, concurrent claims, weekly cap, opt-out and tenant isolation',async()=>{
 const db=new PGlite();let sends=0;
 try{
 await db.exec(`CREATE TYPE "StudentNotificationType" AS ENUM ('REMINDER');CREATE TYPE "TrainerNotificationType" AS ENUM ('CLASS_RESPONSE');`);
 await db.exec(readFileSync('prisma/migrations/20261224100000_student_consistency/migration.sql','utf8'));
 await db.exec(`CREATE TABLE students(id text PRIMARY KEY,workspace text NOT NULL);CREATE TABLE student_notifications(student text REFERENCES students(id),key text UNIQUE,body text,type "StudentNotificationType");CREATE TABLE trainer_notifications(workspace text,key text,UNIQUE(workspace,key));INSERT INTO students VALUES ('fake-a','space-a'),('fake-b','space-b');`);
 const report={enabled:true,week:'2026-12-21',students:[{id:'fake-a',name:'Alumno ficticio',state:'FOLLOW_UP',weeks:[week(5,3)]}]};
 function port(workspace){return {student:async(student,key,message)=>{const own=await db.query('SELECT id FROM students WHERE id=$1 AND workspace=$2',[student.id,workspace]);if(!own.rows.length)return false;try{await db.query(`INSERT INTO student_notifications VALUES($1,$2,$3,'CONSISTENCY')`,[student.id,key,message]);sends++;return true;}catch(error){if(error.code==='23505')return false;throw error;}},trainer:async(key)=>{try{await db.query('INSERT INTO trainer_notifications VALUES($1,$2)',[workspace,key]);return true;}catch(error){if(error.code==='23505')return false;throw error;}}};}
 await Promise.all([publishConstancy('space-a',report,port('space-a')),publishConstancy('space-a',report,port('space-a'))]);assert.equal(sends,1);
 await publishConstancy('space-a',report,port('space-a'));assert.equal(sends,1);
 await publishConstancy('space-b',report,port('space-b'));assert.equal(sends,1);
 await publishConstancy('space-a',{...report,enabled:false,week:'2026-12-28'},port('space-a'));assert.equal(sends,1);
 await publishConstancy('space-a',{...report,week:'2026-12-28'},port('space-a'));assert.equal(sends,2);
 const summaries=await db.query('SELECT * FROM trainer_notifications WHERE workspace=$1',['space-a']);assert.equal(summaries.rows.length,2);
 assert.notEqual(constancyEventKey('space-a','fake-a','2026-12-21'),constancyEventKey('space-b','fake-a','2026-12-21'));
 }finally{await db.close();}
});
test('production is gated, authenticated, workspace-filtered and reuses active push subscriptions',()=>{const cron=readFileSync('app/api/cron/student-consistency/route.ts','utf8'),data=readFileSync('lib/student-consistency-data.ts','utf8');assert.match(cron,/CONSISTENCY_NOTIFICATIONS_ENABLED/);assert.match(cron,/CRON_SECRET/);assert.match(cron,/id:student.id,workspaceId/);assert.match(cron,/sendStudentPush/);assert.match(cron,/dispatchTrainerPush/);assert.match(data,/classDaySuspension.findMany\(\{where:\{workspaceId/);assert.match(data,/overlapping.length===1/);assert.match(data,/statusChanged/);});
import {createRequire} from 'node:module';
const require=createRequire(import.meta.url),ts=require('typescript');
function loadDataModule(deps){const mod={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync('lib/student-consistency-data.ts','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(name=>{if(name==='server-only')return {};if(name in deps)return deps[name];throw new Error(name);},mod,mod.exports);return mod.exports;}
test('actual report loader excludes recent joins, inactive accounts, plan transitions, suspensions and other workspaces',async()=>{
 const dates=await import('../lib/weekly-attendance.ts');
 const member={startDate:new Date('2026-01-01Z'),endDate:null,status:'ACTIVE',serviceType:'CLASSES',frequencyDays:5};
 const student=(id,changes={})=>({id,workspaceId:'space-a',data:{firstName:id,lastName:'Ficticio',status:'activo',joinedAt:'2026-01-01'},createdAt:new Date('2026-01-01Z'),membershipHistory:[member],statusEvents:[],...changes});
 const rows=[student('low'),student('constant'),student('recent',{data:{firstName:'Reciente',status:'activo',joinedAt:'2026-12-16'}}),student('inactive',{data:{status:'inactivo'}}),student('changed',{membershipHistory:[{...member,startDate:new Date('2026-12-16Z')},{...member,endDate:new Date('2026-12-15Z')}]}),student('leave',{membershipHistory:[{...member,status:'SUSPENDED'}]}),student('foreign',{workspaceId:'space-b'}),student('justified'),student('status-change',{statusEvents:[{type:'SUSPENSION',eventDate:new Date('2026-12-16Z')}]}),student('suspended-day',{workspaceId:'space-c'})];
 const prisma={coachSettingsRecord:{findFirst:async()=>({data:{consistencyEnabled:true}})},studentRecord:{findMany:async({where})=>{assert.ok(where.workspaceId);return rows.filter(r=>r.workspaceId===where.workspaceId);}},classDaySuspension:{findMany:async({where})=>where.workspaceId==='space-c'?[{date:new Date('2026-12-16Z')}]:[]}};
 const {loadConstancy}=loadDataModule({'@/lib/student-consistency-policy':{consistencyWorkspaceAllowed:()=>true},'@/lib/prisma':{prisma},'@/lib/weekly-attendance-data':{loadWeeklyAttendance:async(reference,workspace)=>{const range=dates.weekRange(reference);return {metadata:range,students:rows.filter(r=>r.workspaceId===workspace).map(r=>({...weekly(5,r.id==='constant'?5:1,r.id==='justified'?'JUSTIFIED':'ABSENT'),id:r.id}))};}},'@/lib/weekly-attendance':dates,'@/lib/payment-dates':{databaseDateKey:date=>date.toISOString().slice(0,10)},'@/lib/coached-students':{coachedStudentsWhere:{}},'@/lib/student-consistency':await import('../lib/student-consistency.ts')});
 const result=await loadConstancy('space-a','2026-12-23'),byId=new Map(result.students.map(s=>[s.id,s]));
 assert.equal(byId.get('low').state,'RISK');assert.equal(byId.get('constant').state,'CONSTANT');assert.ok(!byId.has('foreign'));assert.ok(!byId.has('inactive'));for(const id of ['recent','changed','leave','justified','status-change'])assert.equal(byId.get(id).state,'UNASSESSED',id);
 const suspended=await loadConstancy('space-c','2026-12-23');assert.equal(suspended.students[0].state,'UNASSESSED');
});
