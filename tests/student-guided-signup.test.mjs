import assert from 'node:assert/strict';
import test from 'node:test';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import ts from 'typescript';
import { initialSignupForm, signupStepError } from '../lib/student-signup-form.ts';
import { invitationPasswordRequirements } from '../lib/student-invitation-password.ts';
import { workspaceOnboardingVariables } from '../lib/workspace-branding.ts';
const require=createRequire(import.meta.url),React=require('react');
function load(file,mocks={}){const code=ts.transpileModule(readFileSync(new URL(file,import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;const mod={exports:{}};new Function('require','module','exports',code)(key=>key in mocks?mocks[key]:require(key),mod,mod.exports);return mod.exports;}
function fixture({rejectProof=false,exhaust=false,phoneConflict=false,emailConflict=false,finalEmailConflict=false}={}){
 const states=[];let cursor=0;const requests=[];const react={...React,useState:initial=>{const i=cursor++;if(!(i in states))states[i]=initial;return[states[i],value=>{states[i]=typeof value==='function'?value(states[i]):value;}];},useRef:initial=>{const i=cursor++;if(!(i in states))states[i]={current:initial};return states[i];},useEffect:()=>{}};
 const icons={BmBackIcon:()=>null,BmEyeIcon:()=>null,BmEyeOffIcon:()=>null};const guide=load('../componentes/student-guide.tsx',{'@/componentes/icons':icons});
 const fetch=async(url,options)=>{const data=JSON.parse(options.body);requests.push({url,data});if(url.endsWith('/phone'))return phoneConflict?Response.json({error:'No podemos crear otro acceso.',code:'ACCOUNT_ACCESS_REQUIRED'},{status:409}):Response.json({available:true});if(url.endsWith('/email')){if(emailConflict)return Response.json({error:'No se puede continuar con esos datos.',code:'REGISTRATION_DATA_CONFLICT'},{status:409});if(data.action==='defer')return Response.json({canDefer:true});if(data.action==='send')return Response.json({sent:true,retryAfter:60,expiresAt:new Date(Date.now()+600000).toISOString()});return data.code==='123456'&&!exhaust?Response.json({verified:true,expiresAt:new Date(Date.now()+600000).toISOString()}):Response.json({error:'Código inválido',remainingAttempts:exhaust?0:4},{status:400});}if(url.endsWith('/login'))return Response.json({error:'login unavailable'},{status:503});if(finalEmailConflict)return Response.json({error:'Revisá los datos.',code:'REGISTRATION_DATA_CONFLICT'},{status:409});return rejectProof?Response.json({error:'Verificá el correo',code:'EMAIL_VERIFICATION_REQUIRED'},{status:400}):Response.json({loginUrl:'/portal/login?mode=student'},{status:201});};
 const compiled=ts.transpileModule(readFileSync(new URL('../componentes/student-invitation-form.tsx',import.meta.url),'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText;const mod={exports:{}};
 const deps={react,'next/link':{__esModule:true,default:'a'},'next/image':{__esModule:true,default:'img'},'@/componentes/workspace-brand-logo':{WorkspaceBrandLogo:()=>null},'@/componentes/student-guide':guide,'@/lib/workspace-branding':{workspaceOnboardingVariables},'@/lib/student-invitation-password':{invitationPasswordRequirements},'@/lib/student-signup-form':{initialSignupForm,signupStepError},'@/lib/offline-training-client':{finishOfflineLogout:async()=>{},reconcileOfflineLogin:async()=>{}},'@/componentes/icons':icons};new Function('require','module','exports','fetch',compiled)(key=>key in deps?deps[key]:require(key),mod,mod.exports,fetch);
 function tree(){cursor=0;return mod.exports.StudentInvitationForm({token:'a'.repeat(43),branding:{accentColor:'#d7b36d',logoMode:'DEFAULT',displayName:'ArezGES'}});}
 function walk(value,result=[]){if(Array.isArray(value)){value.forEach(x=>walk(x,result));return result;}if(!value||typeof value!=='object')return result;if(typeof value.type==='function'){walk(value.type(value.props),result);return result;}result.push(value);walk(value.props?.children,result);return result;}
 function text(value){if(Array.isArray(value))return value.map(text).join('');if(typeof value==='string'||typeof value==='number')return String(value);return value?.props?text(value.props.children):'';}
 const nodes=()=>walk(tree());const find=predicate=>{const node=nodes().find(predicate);assert.ok(node,'Expected element');return node;};
 return {requests,nodes,text,input:(name,value)=>find(e=>e.type==='input'&&(e.props.name===name||e.props.id===name)).props.onChange({target:{value}}),value:name=>find(e=>e.type==='input'&&e.props.name===name).props.value,button:label=>find(e=>e.type==='button'&&text(e).startsWith(label)),submit:()=>find(e=>e.type==='form').props.onSubmit({preventDefault(){}})};
}
async function basics(f){for(const [key,value]of Object.entries({firstName:'Ana',lastName:'Paz',phone:'3415551234'}))f.input(key,value);await f.submit();}
async function email(f){f.input('email','ana@example.test');await f.button('Enviar código').props.onClick();await new Promise(setImmediate);f.input('signup-code','123456');await f.button('Confirmar código').props.onClick();await new Promise(setImmediate);await f.submit();}

test('tres pasos preservan los siete campos al retroceder, confirman correo antes del alta y no duplican cuenta si falla login',async()=>{
 const f=fixture();await basics(f);assert.equal(f.button('Continuar').props.disabled,true);await f.submit();assert.equal(f.requests.length,1);
 await email(f);for(const[key,value]of Object.entries({username:'ana.paz',password:'Password123',confirmPassword:'Password123'}))f.input(key,value);
 f.button('Atrás').props.onClick();f.button('Atrás').props.onClick();assert.equal(f.value('firstName'),'Ana');assert.equal(f.value('lastName'),'Paz');assert.equal(f.value('phone'),'3415551234');await f.submit();assert.equal(f.value('email'),'ana@example.test');await f.submit();assert.equal(f.value('password'),'Password123');assert.equal(f.value('username'),'ana.paz');assert.equal(f.value('confirmPassword'),'Password123');await f.submit();
 const created=f.requests.filter(x=>!x.url.endsWith('/email')&&!x.url.endsWith('/login')&&!x.url.endsWith('/phone'));assert.equal(created.length,1);assert.deepEqual(Object.keys(created[0].data).sort(),['firstName','lastName','phone','email','username','password','confirmPassword','emailVerification'].sort());assert.equal(f.nodes().filter(x=>x.type==='form').length,0);assert.ok(f.nodes().some(x=>x.type==='a'&&x.props.href==='/portal/login?mode=student'));
});

test('corregir correo invalida confirmación y conserva espera de reenvío; cinco intentos bloquean confirmar',async()=>{
 const f=fixture();await basics(f);await email(f);f.button('Atrás').props.onClick();f.input('email','corrected@example.test');assert.equal(f.button('Continuar').props.disabled,true);assert.equal(f.button('Reenviar en').props.disabled,true);assert.equal(f.nodes().some(x=>f.text(x)==='Correo verificado'),false);
 const g=fixture({exhaust:true});await basics(g);g.input('email','ana@example.test');await g.button('Enviar código').props.onClick();await new Promise(setImmediate);g.input('signup-code','999999');await g.button('Confirmar código').props.onClick();await new Promise(setImmediate);assert.equal(g.button('Confirmar código').props.disabled,true);assert.equal(g.button('Continuar').props.disabled,true);
});

test('si el servidor rechaza una prueba vencida, vuelve al correo sin perder credenciales ni otros datos',async()=>{
 const f=fixture({rejectProof:true});await basics(f);await email(f);for(const[key,value]of Object.entries({username:'ana.paz',password:'Password123',confirmPassword:'Password123'}))f.input(key,value);await f.submit();assert.equal(f.value('email'),'ana@example.test');assert.equal(f.button('Continuar').props.disabled,true);f.button('Atrás').props.onClick();assert.equal(f.value('firstName'),'Ana');
});

test('validaciones y experiencia móvil mantienen flujo de documento, tamaño de texto, componentes compartidos y perfil posterior sin datos repetidos',()=>{
 assert.match(signupStepError({...initialSignupForm,firstName:'Ana',lastName:'Paz',phone:'123'},1),/teléfono/);assert.match(signupStepError({...initialSignupForm,email:'invalid'},2),/correo/);
 const source=readFileSync(new URL('../componentes/student-invitation-form.tsx',import.meta.url),'utf8');assert.doesNotMatch(source,/localStorage|sessionStorage|position:\s*fixed|fixed bottom/);assert.match(source,/autoComplete="one-time-code"/);assert.match(source,/StudentGuideProgress/);
 const onboarding=readFileSync(new URL('../componentes/student-onboarding.tsx',import.meta.url),'utf8');assert.match(onboarding,/StudentGuideField as Field/);assert.match(onboarding,/StudentGuideProgress step=\{step\} total=\{4\}/);assert.doesNotMatch(onboarding,/name="(?:firstName|lastName|phone|email|username|password)"/);for(const field of ['onboarding-birth-date','onboarding-height','onboarding-weight','trainingCurrently','experienceLevel','trainingExperience','hasLimitations'])assert.ok(onboarding.includes(field));
 const css=readFileSync(new URL('../app/globals.css',import.meta.url),'utf8');assert.match(css,/signup-guide.*100dvh/);assert.match(css,/signup-guide.*font-size:16px/);assert.match(css,/safe-area-inset-bottom/);
});

test('teléfono registrado conserva los datos y ofrece acceso sin pie redundante',async()=>{const f=fixture({phoneConflict:true});assert.equal(f.nodes().some(x=>f.text(x)==='Ingresar como alumno'),false);assert.equal(f.nodes().filter(x=>x.type==='button'&&f.text(x)==='Atrás').length,0);await basics(f);assert.equal(f.value('firstName'),'Ana');assert.equal(f.value('phone'),'3415551234');assert.ok(f.nodes().some(x=>x.props?.href==='/portal/recuperar-contrasena'));assert.equal(f.requests.length,1);});

test('el conflicto se muestra en el paso 2 tanto al enviar como al diferir, sin borrar datos',async()=>{
 for(const label of ['Enviar código','Verificar más tarde']){const f=fixture({emailConflict:true});await basics(f);f.input('email','ana@example.test');await f.button(label).props.onClick();await new Promise(setImmediate);assert.equal(f.value('email'),'ana@example.test');assert.equal(f.nodes().some(x=>x.props?.role==='alert'),true);assert.equal(f.requests.some(x=>x.data.password),false);f.button('Atrás').props.onClick();assert.equal(f.value('firstName'),'Ana');assert.equal(f.value('phone'),'3415551234');}
});
for(const address of ['ana@example.test',''])test(`Verificar más tarde ${address?'con correo':'sin correo'} conserva tres pasos y declara el modo al servidor`,async()=>{
 const f=fixture();await basics(f);f.input('email',address);await f.button('Verificar más tarde').props.onClick();await new Promise(setImmediate);
 for(const[key,value]of Object.entries({username:'ana.paz',password:'Password123',confirmPassword:'Password123'}))f.input(key,value);
 await f.submit();const created=f.requests.find(x=>x.data.password);assert.equal(created.data.emailVerification,'later');assert.equal(created.data.email,address);assert.equal(f.requests.some(x=>x.data.action==='send'),false);assert.equal(f.nodes().filter(x=>x.type==='form').length,0);
});
test('un conflicto posterior devuelve al paso 2 conservando los datos del acceso',async()=>{
 const f=fixture({finalEmailConflict:true});await basics(f);f.input('email','ana@example.test');await f.button('Verificar más tarde').props.onClick();await new Promise(setImmediate);
 for(const[key,value]of Object.entries({username:'ana.paz',password:'Password123',confirmPassword:'Password123'}))f.input(key,value);
 await f.submit();assert.equal(f.value('email'),'ana@example.test');await f.button('Verificar más tarde').props.onClick();await new Promise(setImmediate);assert.equal(f.value('username'),'ana.paz');assert.equal(f.value('password'),'Password123');
});
