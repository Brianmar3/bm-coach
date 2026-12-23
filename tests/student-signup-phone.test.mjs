import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { PGlite } from '@electric-sql/pglite';
import { signupPhoneIdentity } from '../lib/student-signup-phone.ts';
const require=createRequire(import.meta.url),ts=require('typescript');
const variants=['3404632146','+54 9 3404 632146','+54 3404 632146','0054 9 3404 632146','03404 15 632146','3404-632146'];
test('variantes argentinas equivalentes; números incompletos y extranjeros no se adivinan',()=>{for(const phone of variants)assert.equal(signupPhoneIdentity(phone),'5493404632146');assert.equal(signupPhoneIdentity('011 15 5555 1234'),'5491155551234');assert.equal(signupPhoneIdentity('0341 15 5551234'),'5493415551234');assert.equal(signupPhoneIdentity('632146'),'632146');assert.equal(signupPhoneIdentity('+1 415 555 1234'),'14155551234');});
test('consulta real: acceso global, ficha propia, ficha ajena, exclusión al habilitar y legado',async()=>{
 const db=new PGlite();await db.exec('CREATE TABLE students(id text PRIMARY KEY,"workspaceId" text,"phoneNormalized" text,data jsonb);CREATE TABLE student_portal_credentials("studentId" text PRIMARY KEY);');
 const query=async(parts,...values)=>(await db.query(parts.reduce((s,p,i)=>s+(i?'$'+i:'')+p,''),values)).rows;
 const client={$queryRaw:query};const code=ts.transpileModule(readFileSync(new URL('../lib/student-access-phone.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;const mod={exports:{}};
 new Function('require','module','exports',code)(id=>id==='server-only'?{}:id==='@/lib/prisma'?{prisma:client}:id==='./student-signup-phone.ts'?{signupPhoneIdentity,SIGNUP_PHONE_CONFLICT:'Conflicto genérico'}:require(id),mod,mod.exports);
 const {assertStudentAccessPhoneAvailable:check,StudentAccessPhoneConflict:Conflict,lockStudentAccessPhone:lock}=mod.exports;
 try{
 await db.query('INSERT INTO students VALUES($1,$2,$3,$4)', ['sheet','own',null,{phone:'03404 15 632146'}]);
 await check(variants[1],'other');await assert.rejects(check(variants[1],'own'),Conflict);await check(variants[1],'own','sheet');
 await db.exec("INSERT INTO student_portal_credentials VALUES('sheet')");
 for(const phone of variants)await assert.rejects(check(phone,'other'),Conflict);
 const row=(await db.query('SELECT data FROM students')).rows[0];assert.deepEqual(row.data,{phone:'03404 15 632146'});
 const keys=[];for(const phone of variants)await lock({$executeRaw:async(parts,...values)=>keys.push(values[0])},phone);assert.equal(new Set(keys).size,1);
 }finally{await db.close();}
});

test('prevalidación exige origen e invitación, limita consultas y no revela datos personales',async()=>{
 const source=ts.transpileModule(readFileSync(new URL('../app/api/student-invitations/[token]/phone/route.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 for(const mode of ['ok','origin','expired','limit','conflict','invalid','disabled']){
 let checked=0;class Conflict extends Error{};const mod={exports:{}};
 const mocks={'@/lib/portal-auth':{validRequestOrigin:()=>mode!=='origin'},'@/lib/student-invitations-server':{activeStudentInvitation:async()=>({id:'fake',workspaceId:'own',inviterId:'coach'}),invitationUnavailableMessage:()=>mode==='expired'?'Invitación vencida':null,studentInvitationWorkspaceAccess:async()=>true},'@/lib/student-recovery-mail':{recoveryMailConfig:()=>mode==='disabled'?null:{apiKey:'fictional'}},'@/lib/student-recovery':{allowRecoveryRequest:async()=>mode!=='limit',recoveryNetwork:()=> 'fake-network'},'@/lib/student-access-phone':{assertStudentAccessPhoneAvailable:async()=>{checked++;if(mode==='conflict')throw new Conflict();},StudentAccessPhoneConflict:Conflict,studentAccessPhoneResponse:()=>Response.json({error:'No podemos crear otro acceso.',code:'ACCOUNT_ACCESS_REQUIRED'},{status:409})}};
 new Function('require','module','exports',source)(id=>mocks[id],mod,mod.exports);
 const r=await mod.exports.POST(new Request('https://example.test/api',{method:'POST',body:JSON.stringify({phone:mode==='invalid'?'abc':'+54 9 3404 632146'})}),{params:Promise.resolve({token:'fictional'})});
 assert.equal(r.status,{ok:200,origin:403,expired:410,limit:429,conflict:409,invalid:400,disabled:503}[mode]);assert.equal(checked,['ok','conflict'].includes(mode)?1:0);const data=await r.json();assert.ok(Object.keys(data).every(key=>['available','error','code'].includes(key)));
 }
});
