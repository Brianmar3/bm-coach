import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { signupPhoneIdentity, SIGNUP_PHONE_CONFLICT } from '../lib/student-signup-phone.ts';
const require=createRequire(import.meta.url),ts=require('typescript');
const uri=process.env.STUDENT_PHONE_TEST_DATABASE_URL;
test('PostgreSQL: dos altas simultáneas en espacios distintos crean un solo acceso', {skip:!uri},async()=>{
 const url=new URL(uri);assert.ok(['localhost','127.0.0.1'].includes(url.hostname)&&url.pathname.startsWith('/phone_'),'Only an isolated local phone_ database is allowed');
 const {PrismaClient,Prisma}=require('@prisma/client');const db=new PrismaClient({datasourceUrl:uri});
 const mod={exports:{}};const source=ts.transpileModule(readFileSync(new URL('../lib/student-access-phone.ts',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText;
 new Function('require','module','exports',source)(id=>id==='server-only'?{}:id==='@/lib/prisma'?{prisma:db}:id==='./student-signup-phone.ts'?{signupPhoneIdentity,SIGNUP_PHONE_CONFLICT}:require(id),mod,mod.exports);
 const {lockStudentAccessPhone:lock,assertStudentAccessPhoneAvailable:check}=mod.exports;
 try{
 await db.$executeRawUnsafe('CREATE TABLE students(id text PRIMARY KEY,"workspaceId" text,"phoneNormalized" text,data jsonb)');
 await db.$executeRawUnsafe('CREATE TABLE student_portal_credentials("studentId" text PRIMARY KEY)');
 async function signup(id,phone){return db.$transaction(async tx=>{await lock(tx,phone);await check(phone,id,undefined,tx);await tx.$executeRaw`INSERT INTO students VALUES(${id},${id},${phone},'{}'::jsonb)`;await tx.$executeRaw`INSERT INTO student_portal_credentials VALUES(${id})`;},{isolationLevel:Prisma.TransactionIsolationLevel.Serializable,timeout:15000});}
 const results=await Promise.allSettled([signup('a','3404632146'),signup('b','+54 9 3404 632146')]);assert.equal(results.filter(r=>r.status==='fulfilled').length,1);
 const failure=results.find(r=>r.status==='rejected').reason;assert.ok(failure.code==='P2034'||failure instanceof mod.exports.StudentAccessPhoneConflict);
 assert.equal(Number((await db.$queryRaw`SELECT count(*) AS n FROM students`)[0].n),1);
 }finally{await db.$disconnect();}
});
