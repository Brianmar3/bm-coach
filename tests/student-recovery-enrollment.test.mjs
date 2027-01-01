import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { createHash } from 'node:crypto';
import { PGlite } from '@electric-sql/pglite';
import ts from 'typescript';
import { recoveryEmail } from '../lib/recovery-email.ts';
import { parseStudentInvitationRegistration } from '../lib/student-invitations.ts';
import { parseRegistration } from '../lib/self-service.ts';
const require=createRequire(import.meta.url);
function load(file,mocks={},globals={}){
 const code=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;
 const mod={exports:{}};new Function('require','module','exports',...Object.keys(globals),code)(id=>id==='@/lib/student-access-email'?({assertStudentAccessEmailAvailable:async()=>{},lockStudentAccessEmail:async()=>{},StudentAccessEmailConflict:class extends Error{}}):id in mocks?mocks[id]:require(id),mod,mod.exports,...Object.values(globals));return mod.exports;
}
const hash=s=>createHash('sha256').update(s).digest('hex');
async function database(t){const db=new PGlite({parsers:{1114:value=>new Date(value+'Z')}});t.after(()=>db.close());await db.exec(`CREATE TABLE student_portal_credentials ("studentId" TEXT PRIMARY KEY,"active" BOOLEAN DEFAULT true,"mustChangePassword" BOOLEAN DEFAULT false,"passwordHash" TEXT DEFAULT 'old',"failedLoginAttempts" INTEGER DEFAULT 0,"lockedUntil" TIMESTAMP); CREATE TABLE sessions (student TEXT); INSERT INTO student_portal_credentials ("studentId") VALUES ('legacy'),('pending'),('verified'),('other'),('temporary');`);await db.exec(readFileSync(new URL('../prisma/migrations/20261222130000_student_password_recovery/migration.sql',import.meta.url),'utf8'));await db.exec(readFileSync(new URL('../prisma/migrations/20261223090000_student_recovery_enrollment/migration.sql',import.meta.url),'utf8'));return db;}
function adapter(db){
 const whereClause=(where,args)=>Object.entries(where).map(([key,value])=>{if(value===null)return '"'+key+'" IS NULL';if(typeof value==='object'&&value instanceof Date===false){args.push(value.lte);return '"'+key+'" <= $'+args.length;}args.push(value);return '"'+key+'" = $'+args.length;}).join(' AND ');
 const credentials={
 findUnique:async({where})=>{const a=[];return(await db.query('SELECT * FROM student_portal_credentials WHERE '+whereClause(where,a),a)).rows[0]??null;},
 update:async({where,data})=>{const a=Object.values(data);const set=Object.keys(data).map((key,i)=>'"'+key+'"=$'+(i+1)).join(',');const condition=whereClause(where,a);return(await db.query('UPDATE student_portal_credentials SET '+set+' WHERE '+condition+' RETURNING *',a)).rows[0];},
 updateMany:async({where,data})=>{const a=Object.values(data);const set=Object.keys(data).map((key,i)=>'"'+key+'"=$'+(i+1)).join(',');const condition=whereClause(where,a);return {count:(await db.query('UPDATE student_portal_credentials SET '+set+' WHERE '+condition+' RETURNING "studentId"',a)).rows.length};},
 };
 return {$queryRaw:async(strings,...values)=>(await db.query(strings.reduce((sql,part,i)=>sql+(i?'$'+i:'')+part,''),values)).rows,$transaction:fn=>db.transaction(tx=>fn(adapter(tx))),studentPortalCredential:credentials,studentRecoveryToken:{
 findUnique:async({where,include})=>{const r=(await db.query('SELECT * FROM student_recovery_tokens WHERE "tokenHash"=$1',[where.tokenHash])).rows[0];if(r&&include)r.credential=await credentials.findUnique({where:{studentId:r.studentId}});return r??null;},
 create:async({data})=>{await db.query('INSERT INTO student_recovery_tokens ("tokenHash","studentId",purpose,email,"credentialProof","expiresAt") VALUES ($1,$2,$3,$4,$5,$6)',[data.tokenHash,data.studentId,data.purpose,data.email,data.credentialProof,data.expiresAt]);},
 deleteMany:async({where})=>{const a=[];return db.query('DELETE FROM student_recovery_tokens WHERE '+whereClause(where,a),a);},
 },studentPortalSession:{deleteMany:async({where})=>db.query('DELETE FROM sessions WHERE student=$1',[where.studentId])}};
}
test('migración aditiva conserva cuentas y no convierte correos de contacto; aviso atómico entre dispositivos y sesiones activas',async t=>{
 const db=await database(t),prisma=adapter(db);const claim=load('../lib/student-recovery-notice.ts',{'server-only':{},'@/lib/prisma':{prisma}}).claimRecoveryNotice;
 assert.deepEqual((await db.query('SELECT "pendingRecoveryEmail","recoveryNoticePresentedAt","recoveryEmail" FROM student_portal_credentials WHERE "studentId"=\'legacy\'')).rows,[{pendingRecoveryEmail:null,recoveryNoticePresentedAt:null,recoveryEmail:null}]);
 await db.exec(`UPDATE student_portal_credentials SET "pendingRecoveryEmail"='pending@example.test' WHERE "studentId"='pending'; UPDATE student_portal_credentials SET "recoveryEmail"='verified@example.test' WHERE "studentId"='verified'; UPDATE student_portal_credentials SET "mustChangePassword"=true WHERE "studentId"='temporary'; INSERT INTO sessions VALUES ('legacy'),('legacy');`);
 const routes=[];for(let i=0;i<2;i++)routes.push(load('../app/api/portal/recovery-notice/route.ts',{'@/lib/portal-auth':{validRequestOrigin:()=>true,getPortalSession:async()=>({studentId:'legacy',id:'existing-session-'+i})},'@/lib/student-recovery-mail':{recoveryMailConfig:()=>({})},'@/lib/student-recovery-notice':{claimRecoveryNotice:claim}}));
 const replies=await Promise.all(routes.map(route=>route.POST(new Request('https://app.example.test',{method:'POST',body:JSON.stringify({studentId:'other'})}))));assert.equal((await Promise.all(replies.map(r=>r.json()))).filter(r=>r.show).length,1);
 assert.equal(await claim('legacy'),false);assert.equal(await claim('verified'),false);assert.equal(await claim('temporary'),false);assert.equal(await claim('pending'),true);assert.equal(await claim('other'),true);
 assert.equal((await db.query('SELECT count(*)::int AS n FROM sessions')).rows[0].n,2);
});
test('aviso exige sesión y origen; desactivado no consume la presentación',async()=>{
 for(const mode of ['anonymous','origin','disabled']){let calls=0;const route=load('../app/api/portal/recovery-notice/route.ts',{'@/lib/portal-auth':{validRequestOrigin:()=>mode!=='origin',getPortalSession:async()=>mode==='anonymous'?null:{studentId:'a'}},'@/lib/student-recovery-mail':{recoveryMailConfig:()=>mode==='disabled'?null:{}},'@/lib/student-recovery-notice':{claimRecoveryNotice:async()=>{calls++;return true;}}});const r=await route.POST(new Request('https://app.example.test',{method:'POST'}));assert.equal(r.status,mode==='anonymous'?401:mode==='origin'?403:200);assert.equal(calls,0);assert.match(r.headers.get('cache-control'),/no-store/);}
});
test('correo pendiente no recupera; corregir y reenviar anulan enlaces anteriores; fallo del proveedor no confirma envío ni cambia verificado',async t=>{
 const db=await database(t),prisma=adapter(db),outgoing=[];let fail=false;
 const service=load('../lib/student-recovery.ts',{'server-only':{},'@/lib/prisma':{prisma},'@/lib/portal-auth':{sessionTokenHash:hash},'@/lib/student-recovery-mail':{RECOVERY_LINK_MINUTES:30,sendRecoveryLink:async(_cfg,email,_purpose,token)=>{if(fail)throw Error('provider rejected');outgoing.push({email,token});}}});
 const credential={studentId:'legacy',passwordHash:'old'};const config={};
 await service.issueRecoveryLink(config,'VERIFY','first@example.test',credential);
 assert.equal((await prisma.studentPortalCredential.findUnique({where:{studentId:'legacy'}})).recoveryEmail,null);
 await service.issueRecoveryLink(config,'VERIFY','corrected@example.test',credential);
 await assert.rejects(service.consumeRecoveryLink(outgoing[0].token,{purpose:'VERIFY',studentId:'legacy'}),service.InvalidRecoveryLink);
 await service.issueRecoveryLink(config,'VERIFY','corrected@example.test',credential);
 await assert.rejects(service.consumeRecoveryLink(outgoing[1].token,{purpose:'VERIFY',studentId:'legacy'}),service.InvalidRecoveryLink);
 await service.consumeRecoveryLink(outgoing[2].token,{purpose:'VERIFY',studentId:'legacy'});
 await assert.rejects(service.consumeRecoveryLink(outgoing[2].token,{purpose:'VERIFY',studentId:'legacy'}),service.InvalidRecoveryLink);
 const confirmed=await prisma.studentPortalCredential.findUnique({where:{studentId:'legacy'}});assert.equal(confirmed.recoveryEmail,'corrected@example.test');assert.equal(confirmed.pendingRecoveryEmail,null);
 fail=true;await assert.rejects(service.issueRecoveryLink(config,'VERIFY','new@example.test',credential),/provider rejected/);
 assert.equal((await prisma.studentPortalCredential.findUnique({where:{studentId:'legacy'}})).recoveryEmail,'corrected@example.test');assert.equal((await db.query('SELECT count(*)::int AS n FROM student_recovery_tokens')).rows[0].n,0);
 await service.issueRecoveryLink(config,'VERIFY','another@example.test',{studentId:'temporary',passwordHash:'wrong'}).then(()=>assert.fail('stale proof accepted'),()=>{});
});
const invitation={firstName:'Ana',lastName:'Paz',phone:'3415551234',username:'ana.paz',email:' ANA@example.test ',password:'Password123',confirmPassword:'Password123'};
test('altas con acceso exigen correo válido; invitación normaliza y el registro público conserva su cierre',()=>{
 assert.equal(parseStudentInvitationRegistration(invitation).input.email,'ana@example.test');
 for(const email of [undefined,'','no-email','a..b@example.test','a@example.test\nBcc: other@example.test']){assert.equal(parseStudentInvitationRegistration({...invitation,email}).input,null);assert.equal(parseRegistration({firstName:'Ana',lastName:'Paz',phone:'3415551234',email,password:'Password123',confirmPassword:'Password123'}),null);}
 assert.equal(recoveryEmail('ANA@example.test'),'ana@example.test');
});
test('crear acceso desde entrenador exige correo separado de la ficha y nunca lo verifica ni altera el contacto',async()=>{
 let created=null;const student={firstName:'Ana',lastName:'Paz',phone:'3415551234',email:'contact@example.test'};
 const prisma={studentPortalCredential:{findUnique:async()=>null,create:async({data})=>{created=data;return {...data,createdAt:new Date(),updatedAt:new Date()};}},studentRecord:{findUnique:async()=>({data:student})}};
 prisma.$transaction=fn=>fn(prisma);
 const route=load('../app/api/admin/alumnos/[id]/acceso/route.ts',{'@/lib/student-access-phone':{lockStudentAccessPhone:async()=>{},assertStudentAccessPhoneAvailable:async()=>{},StudentAccessPhoneConflict:class extends Error{},studentAccessPhoneResponse:()=>Response.json({error:'Conflict'},{status:409})},'@/lib/trainer-workspace':{requireTrainerWorkspace:async()=>({workspaceId:'own'}),assertStudentInWorkspace:async(id,workspace)=>{assert.equal(id,'a');assert.equal(workspace,'own');}},'@/lib/prisma':{prisma},'@/lib/portal-auth':{hashPassword:async()=> 'fixture-hash',normalizeUsername:s=>s,temporaryPassword:()=> 'Temporary123',validRequestOrigin:()=>true},'@/lib/recovery-email':{recoveryEmail}});
 const ctx={params:Promise.resolve({id:'a'})};for(const body of [undefined,{}, {email:''},{email:'invalid'}]){const r=await route.POST(new Request('https://app.example.test',{method:'POST',body:body?JSON.stringify(body):undefined}),ctx);assert.equal(r.status,400);assert.equal(created,null);}
 const r=await route.POST(new Request('https://app.example.test',{method:'POST',body:JSON.stringify({email:' OWNER@example.test '})}),ctx);assert.equal(r.status,201);assert.equal(created.pendingRecoveryEmail,'owner@example.test');assert.equal(created.recoveryEmail,undefined);assert.equal(created.mustChangePassword,true);assert.equal(student.email,'contact@example.test');
});

test('aviso opcional: espera a Inicio sin acciones; Vincular lleva a Seguridad y Ahora no lo descarta sin almacenamiento local',async()=>{
 const React=require('react');
 async function fixture({training=false,editing=false,modal=false,hidden=false,offline=false,scrolled=false,show=true}={}){
  let visible=false,effect,cleanup,mounted=false,calls=0;const timers=new Map(),listeners=new Map();let seq=0;
  const document={visibilityState:hidden?'hidden':'visible',activeElement:{matches:()=>editing},querySelector:()=>modal?{}:null,addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:()=>{}};
  const window={scrollY:scrolled?250:0,addEventListener:(event,fn)=>listeners.set(event,fn),removeEventListener:()=>{}};
  const {StudentRecoveryNotice}=load('../componentes/student-recovery-notice.tsx',{
   react:{...React,useState:()=>[visible,value=>{visible=value;}],useEffect:callback=>{if(!mounted){effect=callback;mounted=true;}}},
   'next/link':{__esModule:true,default:'a'},'@/componentes/rest-timer-provider':{useExerciseRestTimer:()=>({timer:training?{status:'running'}:null})},
  },{document,window,navigator:{onLine:!offline},setTimeout:fn=>{timers.set(++seq,fn);return seq;},clearTimeout:id=>timers.delete(id),fetch:async()=>{calls++;return Response.json({show});}});
  const render=()=>StudentRecoveryNotice({studentId:'fixture'});render();cleanup=effect();
  const tick=async()=>{const tasks=[...timers.values()];timers.clear();tasks.forEach(fn=>fn());await new Promise(setImmediate);};
  await tick();return {render,tick,document,window,listeners,cleanup,calls:()=>calls};
 }
 for(const blocked of [{training:true},{editing:true},{modal:true},{hidden:true},{offline:true},{scrolled:true}]){const f=await fixture(blocked);assert.equal(f.calls(),0);assert.equal(f.render(),null);f.cleanup?.();}
 const f=await fixture({editing:true});f.document.activeElement.matches=()=>false;f.listeners.get('focusout')();await f.tick();assert.equal(f.calls(),1);
 const view=f.render();assert.equal(view.type,'aside');assert.equal(view.props.role,undefined);
 const controls=view.props.children[1].props.children;const [link,later]=controls;
 assert.equal(link.props.href,'/portal/perfil/seguridad#correo-recuperacion');assert.equal(later.props.children,'Ahora no');later.props.onClick();assert.equal(f.render(),null);
 f.listeners.get('pointerup')();await f.tick();assert.equal(f.calls(),1);assert.equal(f.render(),null);f.cleanup();
 const verified=await fixture({show:false});assert.equal(verified.render(),null);assert.equal(verified.calls(),1);verified.cleanup();
});

test('Seguridad presenta recuperación primero, con estados claros y conserva el cambio de contraseña debajo',()=>{
 const React=require('react'),{renderToStaticMarkup}=require('react-dom/server');
 const state={email:null,pendingEmail:'pending@example.test',enabled:true};let calls=0;
 const mocks={react:{...React,useEffect:()=>{},useRef:()=>({current:false}),useState:initial=>[calls++===0?state:calls===2?(state.pendingEmail??initial):initial,()=>{}]},'@/componentes/password-field':{PasswordField:()=>React.createElement('input',{type:'password','aria-label':'Contraseña actual'})}};
 const Component=load('../componentes/student-recovery-email.tsx',mocks).StudentRecoveryEmail;
 let html=renderToStaticMarkup(React.createElement(Component));assert.match(html,/Pendiente de verificación/);assert.match(html,/pending@example.test/);assert.match(html,/todavía no permite recuperar/);assert.match(html,/Enviar o reenviar/);assert.match(html,/id="correo-recuperacion"/);
 calls=0;state.email='verified@example.test';html=renderToStaticMarkup(React.createElement(Component));assert.match(html,/Verificado/);assert.match(html,/conserva su validez/);assert.match(html,/Nuevo correo/);
 calls=0;state.email=null;state.pendingEmail=null;html=renderToStaticMarkup(React.createElement(Component));assert.match(html,/Sin correo verificado/);
 const source=readFileSync(new URL('../componentes/student-profile-settings-page.tsx',import.meta.url),'utf8');assert.match(source,/<StudentRecoveryEmail\s*\/><ChangePasswordCard\s*\/>/);
 const shell=readFileSync(new URL('../componentes/portal-shell.tsx',import.meta.url),'utf8');assert.match(shell,/isHome && studentId && <StudentRecoveryNotice/);
});

