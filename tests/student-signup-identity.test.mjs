import test from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { createRequire } from 'node:module';
import ts from 'typescript';
const dependency = createRequire(import.meta.url);
const input = { firstName:'Ana', lastName:'Paz', phone:'3415551234', email:'ANA@example.test', username:'ana.paz', password:'Password123', confirmPassword:'Password123' };
const origin = 'https://test.example';
const request = body => new Request(origin, {method:'POST',headers:{origin,'Content-Type':'application/json'},body:JSON.stringify(body)});

function fixture() {
  let rows = [], invitations = [], tokens = [], sessionId = null, configured = true, proof = true, serial = Promise.resolve();
  const cookies = new Map(), outgoing = [], jobs = [], limits = new Map();
  const invitationsByToken = new Map();
  const equal = (a,b) => String(a??'').toLowerCase() === String(b).toLowerCase();
  const match = (row,where) => Object.entries(where).every(([key,value]) => value === null ? row[key] == null : value instanceof Date ? row[key] === value : typeof value === 'object' ? 'not' in value ? row[key] !== value.not : 'lte' in value ? row[key] <= value.lte : equal(row[key],value.equals) : row[key] === value);
  const prisma = {
    $executeRaw: async()=>{}, $queryRaw: async()=>[],
    $transaction: callback => {
      const result = serial.catch(()=>{}).then(async()=>{
        const saved = structuredClone({rows,invitations,tokens});
        try {return await callback(prisma);} catch(error) {rows=saved.rows;invitations=saved.invitations;tokens=saved.tokens;throw error;}
      }); serial=result; return result;
    },
    studentPortalCredential: {
      findFirst: async({where}) => rows.find(row => (!where.studentId || row.studentId !== where.studentId.not) && where.OR.some(condition => match(row,condition)))??null,
      findUnique: async({where}) => rows.find(row=>match(row,where))??null,
      update: async({where,data}) => {const row=rows.find(row=>match(row,where));Object.assign(row,data);return row;},
    },
    studentInvitation:{findUnique:async({where})=>invitations.find(row=>row.tokenHash===where.tokenHash)??null,updateMany:async({where,data})=>{const row=invitations.find(row=>row.id===where.id&&row.status==='PENDING'&&!row.usedAt&&row.expiresAt>new Date());if(!row)return {count:0};Object.assign(row,data);return {count:1};}},
    studentRecord:{create:async({data})=>{const credential={studentId:data.id,...data.portalCredential.create,student:{workspaceId:data.workspaceId},failedLoginAttempts:0};rows.push(credential);return data;}},
    studentSignupEmailChallenge:{deleteMany:async()=>{}},
    studentRecoveryLimit:{deleteMany:async()=>{}},
    studentRecoveryToken:{
      deleteMany:async({where})=>{tokens=tokens.filter(row=>!match(row,where));},
      create:async({data})=>tokens.push(data),
      findUnique:async({where,include})=>{const token=tokens.find(row=>match(row,where));return token?{...token,...(include?{credential:rows.find(row=>row.studentId===token.studentId)}:{})}:null;},
    },
    studentPortalSession:{deleteMany:async()=>{}},
  };
  let consumed = 0;
  const mocks = {
    'server-only':{}, '@/lib/prisma':{prisma},
    'next/headers':{cookies:async()=>({get:key=>cookies.has(key)?{value:cookies.get(key)}:undefined,set:(key,value)=>cookies.set(key,value)})},
    'next/server':{after:job=>jobs.push(job)},
    '@/lib/portal-auth':{validRequestOrigin:req=>req.headers.get('origin')===origin,hashPassword:async value=>'hash:'+value,sessionTokenHash:value=>dependency('node:crypto').createHash('sha256').update(value).digest('hex'),verifyPassword:async(value,hash)=>'hash:'+value===hash,passwordValidationError:()=>null,getPortalSession:async()=>{const credential=rows.find(row=>row.studentId===sessionId);return credential?{studentId:sessionId,credential}:null;}},
    '@/lib/student-access-phone':{lockStudentAccessPhone:async()=>{},assertStudentAccessPhoneAvailable:async()=>{},StudentAccessPhoneConflict:class extends Error{},studentAccessPhoneResponse:()=>Response.json({},{status:409})},
    '@/lib/student-enrollment':{normalizePhone:phone=>phone.replace(/\D/g,''),duplicatePhone:async()=>false,studentJsonData:data=>data},
    '@/lib/student-history':{recordInitialStudentHistory:async()=>{}},
    '@/lib/trainer-plan-limits-server':{assertTrainerCanAddStudent:async()=>{},TrainerStudentLimitError:class extends Error{}},
    '@/lib/student-signup-email':{SignupEmailError:class extends Error {status=400;},signupCookieName:()=> 'proof',signupCookieOptions:()=>({}),validSignupSecret:()=>true,newSignupSecret:()=> 'secret',sendSignupCode:async(_config,_id,_secret,email)=>{outgoing.push({purpose:'CODE',email});return {sent:true,retryAfter:60,expiresAt:new Date(Date.now()+600000).toISOString()};},verifySignupCode:async()=>({verified:true,expiresAt:new Date(Date.now()+600000).toISOString()}),consumeSignupEmail:async()=>{consumed++;if(!proof)throw new mocks['@/lib/student-signup-email'].SignupEmailError('Verificá el correo.');}},
    '@/lib/student-recovery-mail':{recoveryEmail:null,recoveryMailConfig:()=>configured?{apiKey:'test-key',origin,from:'test@example.test'}:null,RECOVERY_LINK_MINUTES:30,sendRecoveryLink:async(_config,email,purpose,token)=>outgoing.push({email,purpose,token})},
  };
  const cache = new Map();
  function load(file) {
    file=path.resolve(file);if(cache.has(file))return cache.get(file).exports;
    const mod={exports:{}};cache.set(file,mod);
    const resolve = name => {
      if(name in mocks)return mocks[name];
      if(!name.startsWith('@/')&&!name.startsWith('.'))return dependency(name);
      const base=name.startsWith('@/')?path.resolve(name.slice(2)):path.resolve(path.dirname(file),name);
      return load([base,base+'.ts'].find(file=>fs.existsSync(file)&&fs.statSync(file).isFile()));
    };
    new Function('require','module','exports',ts.transpileModule(fs.readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(resolve,mod,mod.exports);return mod.exports;
  }
  mocks['@/lib/student-recovery-mail'].recoveryEmail=load('lib/recovery-email.ts').recoveryEmail;
  const recovery=load('lib/student-recovery.ts');
  mocks['@/lib/student-recovery']={...recovery,allowRecoveryRequest:async(_secret,scope,subject,limit)=>{const key=scope+':'+subject;const n=(limits.get(key)??0)+1;limits.set(key,n);return n<=limit;},recoveryNetwork:()=> 'test'};
  mocks['@/lib/student-invitations-server']={activeStudentInvitation:async token=>invitations.find(row=>row.id===invitationsByToken.get(token))??null,invitationUnavailableMessage:row=>!row||row.status!=='PENDING'||row.expiresAt<=new Date()?'Invitación no disponible.':null,studentInvitationWorkspaceAccess:async()=>true};
  const email=load('app/api/student-invitations/[token]/email/route.ts').POST,register=load('app/api/student-invitations/[token]/route.ts').POST,recover=load('app/api/portal/password-recovery/route.ts');
  function invite(workspaceId='w1') {const token=(invitations.length?'b':'a').repeat(43),row={id:'i'+invitations.length,workspaceId,inviterId:'coach',serviceType:'CLASSES',status:'PENDING',usedAt:null,expiresAt:new Date(Date.now()+86400000)};invitations.push(row);invitationsByToken.set(token,row.id);return {params:Promise.resolve({token})};}
  return {email,register,recover,invite,outgoing,jobs,limits,rows:()=>rows,invitations:()=>invitations,seed:(email,workspace='w1',username='existing')=>rows.push({studentId:'existing',username,recoveryEmail:email,pendingRecoveryEmail:null,passwordHash:'hash:Password123',active:true,mustChangePassword:false,student:{workspaceId:workspace}}),session:id=>{sessionId=id;},configured:value=>{configured=value;},proof:value=>{proof=value;},consumed:()=>consumed};
}

for(const workspace of ['w1','other-workspace'])test(`conflicto global ${workspace}: no envía ni permite diferir y devuelve mensaje genérico`,async()=>{
  const f=fixture(),ctx=f.invite();f.seed('ana@example.test',workspace);
  const before=structuredClone(f.rows());
  for(const action of ['send','verify','defer']) {const result=await f.email(request({action,email:' ANA@example.test ',code:'123456'}),ctx);assert.equal(result.status,409);const body=await result.json();assert.equal(body.code,'REGISTRATION_DATA_CONFLICT');assert.doesNotMatch(body.error,/existente@|workspace|otra cuenta|ya existe/);}
  assert.equal(f.outgoing.length,0);assert.deepEqual(f.rows(),before);
  const created=await f.register(request({...input,emailVerification:'later'}),ctx);assert.equal(created.status,409);assert.deepEqual(f.rows(),before);
});
test('un correo usado como usuario tampoco permite crear una identidad paralela',async()=>{const f=fixture(),ctx=f.invite();f.seed(null,'other','ana@example.test');assert.equal((await f.email(request({action:'send',email:input.email}),ctx)).status,409);assert.equal(f.outgoing.length,0);});
test('correo nuevo se normaliza antes de enviarlo; los contactos pendientes no prueban propiedad',async()=>{const f=fixture(),ctx=f.invite();f.seed(null);f.rows()[0].pendingRecoveryEmail='ana@example.test';assert.equal((await f.email(request({action:'send',email:' ANA@example.test '}),ctx)).status,200);assert.equal(f.outgoing[0].email,'ana@example.test');});
for(const email of ['ana@example.test',''])test(`alta independiente ${email?'pendiente':'sin correo'}: no consume prueba ni habilita recuperación ni aviso inicial`,async()=>{
  const f=fixture(),ctx=f.invite();f.configured(false);f.proof(false);
  assert.equal((await f.email(request({action:'defer',email}),ctx)).status,200);
  assert.equal((await f.register(request({...input,email,emailVerification:'later'}),ctx)).status,201);
  const row=f.rows()[0];assert.equal(row.recoveryEmail,null);assert.equal(row.pendingRecoveryEmail,email||null);assert.ok(row.recoveryNoticePresentedAt);assert.equal(f.consumed(),0);assert.equal(f.outgoing.length,0);
  f.configured(true);const result=await f.recover.POST(request({action:'request',email:'ana@example.test'}));assert.equal(result.status,202);for(const job of f.jobs)await job();assert.equal(f.outgoing.length,0);
});
test('diferir no elude invitación expirada ni los límites y no admite un usuario con formato de correo',async()=>{
  const f=fixture(),ctx=f.invite();for(let i=0;i<6;i++)assert.equal((await f.email(request({action:'defer',email:''}),ctx)).status,200);assert.equal((await f.email(request({action:'defer',email:''}),ctx)).status,429);
  f.invitations()[0].expiresAt=new Date(0);assert.equal((await f.register(request({...input,emailVerification:'later'}),ctx)).status,410);
  const g=fixture();assert.equal((await g.register(request({...input,username:input.email,emailVerification:'later'}),g.invite())).status,400);
});
test('un correo como usuario exige la prueba del mismo correo, no la de otra dirección',async()=>{
  const f=fixture();assert.equal((await f.register(request({...input,username:'unverified@example.test'}),f.invite())).status,400);
  const g=fixture();assert.equal((await g.register(request({...input,username:'ana@example.test'}),g.invite())).status,201);
});
test('verificación posterior exige sesión y contraseña propias; sólo entonces habilita recuperación',async()=>{
  const f=fixture();await f.register(request({...input,emailVerification:'later'}),f.invite());const id=f.rows()[0].studentId;
  assert.equal((await f.recover.POST(request({action:'enroll',email:input.email,currentPassword:input.password}))).status,401);
  f.session(id);assert.equal((await f.recover.POST(request({action:'enroll',email:input.email,currentPassword:'wrong'}))).status,400);
  const status=await f.recover.GET();assert.equal(status.status,200);const state=await status.json();assert.equal(state.email,null);assert.equal(state.pendingEmail,'ana@example.test');
  assert.equal((await f.recover.POST(request({action:'enroll',email:input.email,currentPassword:input.password}))).status,200);
  const link=f.outgoing.find(mail=>mail.purpose==='VERIFY');assert.ok(link);assert.equal(f.rows()[0].recoveryEmail,null);
  f.seed('other@example.test');f.session('existing');assert.equal((await f.recover.POST(request({action:'verify',token:link.token}))).status,400);
  f.session(id);assert.equal((await f.recover.POST(request({action:'verify',token:link.token}))).status,200);assert.equal(f.rows()[0].recoveryEmail,'ana@example.test');assert.equal(f.rows()[0].pendingRecoveryEmail,null);
  assert.equal((await f.recover.POST(request({action:'verify',token:link.token}))).status,400);
  assert.equal((await f.recover.POST(request({action:'request',email:input.email}))).status,202);for(const job of f.jobs)await job();assert.ok(f.outgoing.some(mail=>mail.purpose==='RESET'));
});
test('conflicto aparecido después del preflight se revalida al crear sin consumir la invitación',async()=>{const f=fixture(),ctx=f.invite();assert.equal((await f.email(request({action:'defer',email:input.email}),ctx)).status,200);f.seed('ana@example.test','other');assert.equal((await f.register(request({...input,emailVerification:'later'}),ctx)).status,409);assert.equal(f.invitations()[0].status,'PENDING');assert.equal(f.rows().length,1);});
test('dos invitaciones concurrentes no crean dos correos verificados ni consumen la invitación perdedora',async()=>{const f=fixture(),a=f.invite(),b=f.invite('other');const results=await Promise.all([f.register(request(input),a),f.register(request({...input,username:'otra.persona',phone:'3415559999'}),b)]);assert.deepEqual(results.map(result=>result.status).sort(),[201,409]);assert.equal(f.rows().length,1);assert.equal(f.invitations().filter(row=>row.status==='USED').length,1);});

test('correo que se ocupa durante la verificación posterior no se apropia ni modifica al dueño',async()=>{
  const f=fixture();await f.register(request({...input,emailVerification:'later'}),f.invite());const id=f.rows()[0].studentId;f.session(id);
  await f.recover.POST(request({action:'enroll',email:input.email,currentPassword:input.password}));const link=f.outgoing.find(mail=>mail.purpose==='VERIFY');
  f.seed('ana@example.test','other');const owner=structuredClone(f.rows()[1]);
  assert.equal((await f.recover.POST(request({action:'verify',token:link.token}))).status,400);assert.deepEqual(f.rows()[1],owner);assert.equal(f.rows()[0].recoveryEmail,null);
});
