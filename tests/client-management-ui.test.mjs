import test,{afterEach} from 'node:test';import assert from 'node:assert/strict';import{createRequire}from'node:module';import{readFileSync,existsSync}from'node:fs';import{JSDOM}from'jsdom';
const require=createRequire(import.meta.url),renderer=createRequire(require.resolve('@testing-library/react')),React=renderer('react'),ts=require('typescript');
const dom=new JSDOM('<html><body></body></html>',{url:'https://qa.test/alumnos',pretendToBeVisual:true});for(const name of ['window','document','navigator','location','HTMLElement','Element','Node','Event','MouseEvent'])Object.defineProperty(globalThis,name,{configurable:true,value:dom.window[name]});globalThis.IS_REACT_ACT_ENVIRONMENT=true;globalThis.requestAnimationFrame=window.requestAnimationFrame.bind(window);globalThis.cancelAnimationFrame=window.cancelAnimationFrame.bind(window);window.scrollTo=()=>{};
const{render,screen,fireEvent,waitFor,within,cleanup}=renderer('@testing-library/react'),originalFetch=globalThis.fetch;let rows,followCalls,failFollow; const replacements=[];const cache=new Map();
const stub=()=>null;const mocks={
 'next/navigation':{useRouter:()=>({replace:href=>replacements.push(href)})},
 '@/lib/trainer-back-layers':{afterTrainerLayersClose:action=>action()},
 'react':React,'react/jsx-runtime':renderer('react/jsx-runtime'),'react-dom':renderer('react-dom'),
 'next/link':{default:({children,href,...props})=>React.createElement('a',{href,...props},children)},
 '@/componentes/module-shell':{ModuleShell:({children,title})=>React.createElement('main',null,React.createElement('h1',null,title),children),inputClass:''},
 '@/componentes/icons':new Proxy({},{get:()=>()=>React.createElement('svg',{'aria-hidden':true})}),
 '@/componentes/keyboard-dialog':{KeyboardDialog:({as='div',children,...props})=>{delete props.onClose;delete props.dismissible;return React.createElement(as,props,children);}},
 '@/componentes/async-states':{ListSkeleton:()=>React.createElement('p',null,'Cargando'),ErrorState:({title})=>React.createElement('p',null,title)},
 '@/componentes/trainer-floating-actions':{TrainerFloatingActions:({enabled,actions})=>enabled?React.createElement('button',{'data-trainer-floating-trigger':true,onClick:actions[0].onSelect},actions[0].label):null},
 '@/componentes/quick-student-enrollment':{QuickStudentEnrollment:({created,close})=>React.createElement('button',{onClick:()=>{const added={...rows[0],id:'new',firstName:'Nueva',lastName:'Ficticia',status:'activo'};rows=[added,...rows];created([added]);close();}},'Guardar alta ficticia')},
 '@/componentes/student-bulk-plan':{StudentBulkPlan:({students,applied})=>React.createElement('button',{onClick:()=>{const ids=new Set(students.map(s=>s.id));rows=rows.map(s=>ids.has(s.id)?{...s,status:'activo'}:s);applied(rows.filter(s=>ids.has(s.id)));}},'Confirmar reactivación ficticia')},
 '@/componentes/trainer-filters':{TrainerFilters:({search,filters,action})=>React.createElement('div',null,search,...filters.map(f=>React.createElement('select',{key:f.label,'aria-label':f.label,value:f.value,onChange:e=>f.change(e.target.value)},f.options.map(([value,label])=>React.createElement('option',{key:value,value},label)))),React.createElement('button',{onClick:action.onClick},action.label))},
};
function load(file){if(cache.has(file))return cache.get(file);const m={exports:{}};new Function('require','module','exports',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022,jsx:ts.JsxEmit.ReactJSX}}).outputText)(id=>{
 if(mocks[id])return mocks[id];if(id.endsWith('.css'))return{default:new Proxy({},{get:(_o,k)=>String(k)})};
 if(id.startsWith('@/componentes/')&&!['@/componentes/use-client-followup','@/componentes/client-indicators'].includes(id))return new Proxy({},{get:()=>stub});
 if(id.startsWith('@/')){const base=id.slice(2);return load([base+'.ts',base+'.tsx',base+'/index.ts'].find(existsSync));}return require(id);
},m,m.exports);cache.set(file,m.exports);return m.exports;}
const Page=load('app/alumnos/page.tsx').default;
function setup(){replacements.length=0;window.history.replaceState(null,'','/alumnos');followCalls=0;failFollow=false;window.confirm=()=>true;const base={phone:'1123456789',email:'',birthDate:'',weight:0,height:0,goal:'',plan:'Plan A',planId:'p',monthlyFee:100,joinedAt:'2026-12-01',dueDate:'2026-12-30',serviceType:'CLASSES',notes:'',studentType:'Adulto'};rows=[{...base,id:'a',firstName:'Ana',lastName:'Ficticia',status:'activo'},{...base,id:'b',firstName:'Beto',lastName:'Ficticio',status:'activo',serviceType:'PERSONALIZED'},{...base,id:'c',firstName:'Caro',lastName:'Ficticia',status:'inactivo'}];globalThis.fetch=async(url,options={})=>{
 if(url==='/api/admin/client-followup'){followCalls++;if(failFollow)return Response.json({error:'ficticio'},{status:503});return Response.json({today:'2026-12-28',newStudentIds:rows.filter(s=>s.id==='new'||s.id==='a').map(s=>s.id),dueSoonStudentIds:rows.filter(s=>s.status==='activo'&&s.id==='a').map(s=>s.id),lowActivityStudentIds:rows.filter(s=>s.status==='activo'&&s.serviceType==='CLASSES').map(s=>s.id)});}
 if(url==='/api/alumnos/opciones')return Response.json({plans:[{id:'p',name:'Plan A',price:100,frequencyDays:2,selectionKey:'id:p'}],schedules:[]});
 if(options.method==='PUT'){const id=url.split('/').pop();rows=rows.map(row=>row.id===id?{...row,...JSON.parse(options.body)}:row);return Response.json(rows.find(row=>row.id===id));}
 if(options.method==='DELETE'){const id=url.split('/').pop();rows=rows.map(s=>s.id===id?{...s,status:'inactivo'}:s);return Response.json({student:rows.find(s=>s.id===id)});}
 if(url==='/api/alumnos')return Response.json(rows);return Response.json([]);
};}
afterEach(()=>{cleanup();globalThis.fetch=originalFetch;});
const summary=()=>within(screen.getByRole('region',{name:'Resumen de clientes'}));const cards=()=>[...document.querySelectorAll('article[data-status]')];
test('indicators filter without changing portfolio totals; search/service/plan and new focus can be cleared',async()=>{
 setup();render(React.createElement(Page));await screen.findByRole('heading',{name:'Clientes'});await waitFor(()=>assert.equal(summary().getByRole('button',{name:/Nuevos este mes/}).disabled,false));
 assert.match(summary().getByRole('button',{name:/Activos/}).textContent,/2/);assert.equal(cards().length,3);
 fireEvent.click(summary().getByRole('button',{name:/Inactivos/}));assert.equal(cards().length,1);assert.match(cards()[0].textContent,/Caro/);assert.match(summary().getByRole('button',{name:/Total/}).textContent,/3/);
 fireEvent.click(summary().getByRole('button',{name:/Nuevos este mes/}));assert.equal(cards().length,1);assert.match(cards()[0].textContent,/Ana/);
 fireEvent.click(screen.getByRole('button',{name:/Baja actividad/}));assert.equal(cards().length,1);assert.ok(window.location.search.includes('seguimiento=actividad'));
 fireEvent.change(screen.getByRole('combobox',{name:'Servicio'}),{target:{value:'PERSONALIZED'}});assert.equal(cards().length,0);fireEvent.click(screen.getAllByRole('button',{name:'Limpiar filtros'})[0]);assert.equal(cards().length,3);
 fireEvent.change(screen.getByRole('searchbox',{name:'Buscar clientes'}),{target:{value:'Beto'}});fireEvent.keyDown(screen.getByRole('searchbox',{name:'Buscar clientes'}),{key:'Enter'});assert.equal(cards().length,1);assert.match(cards()[0].textContent,/Beto/);assert.match(summary().getByRole('button',{name:/Total/}).textContent,/3/);
 for(const[value,count]of [['112345',3],['Ficticia',2]]){fireEvent.change(screen.getByRole('searchbox',{name:'Buscar clientes'}),{target:{value}});fireEvent.keyDown(screen.getByRole('searchbox',{name:'Buscar clientes'}),{key:'Enter'});assert.equal(cards().length,count);}
 fireEvent.change(screen.getByRole('combobox',{name:'Plan'}),{target:{value:screen.getByRole('combobox',{name:'Plan'}).options[1].value}});assert.equal(cards().length,2);
 window.history.replaceState(null,'','/alumnos?seguimiento=nuevos');fireEvent.popState(window);assert.equal(cards().length,1);assert.match(cards()[0].textContent,/Ana/);
});
test('deactivation, quick creation and bulk reactivation refresh indicators through existing callbacks',async()=>{
 setup();render(React.createElement(Page));await waitFor(()=>assert.equal(cards().length,3));await waitFor(()=>assert.equal(summary().getByRole('button',{name:/Nuevos este mes/}).disabled,false));
 fireEvent.click(within(cards()[0]).getByRole('button',{name:'Dar de baja'}));await waitFor(()=>assert.equal(cards()[0].dataset.status,'inactivo'));await waitFor(()=>assert.match(summary().getByRole('button',{name:/Activos/}).textContent,/1/));
 fireEvent.click(screen.getByRole('button',{name:'Nuevo cliente'}));fireEvent.click(screen.getByRole('button',{name:/Carga rápida/}));fireEvent.click(screen.getByRole('button',{name:'Guardar alta ficticia'}));await waitFor(()=>assert.match(summary().getByRole('button',{name:/Total/}).textContent,/4/));await waitFor(()=>assert.match(summary().getByRole('button',{name:/Nuevos este mes/}).textContent,/2/));
 fireEvent.click(screen.getByRole('button',{name:'Selección múltiple'}));fireEvent.click(within(cards().find(c=>c.textContent.includes('Caro'))).getByRole('checkbox'));fireEvent.click(screen.getByRole('button',{name:'Asignar plan y activar'}));fireEvent.click(screen.getByRole('button',{name:'Confirmar reactivación ficticia'}));await waitFor(()=>assert.match(summary().getByRole('button',{name:/Activos/}).textContent,/3/));assert.ok(followCalls>=3);
});
test('followup failure offers retry and does not claim a zero count',async()=>{
 setup();failFollow=true;render(React.createElement(Page));await screen.findByRole('alert');assert.match(screen.getByRole('alert').textContent,/No se pudieron actualizar/);assert.equal(summary().getByRole('button',{name:/Nuevos este mes/}).disabled,true);
 failFollow=false;fireEvent.click(screen.getByRole('button',{name:'Reintentar'}));await waitFor(()=>assert.equal(summary().getByRole('button',{name:/Nuevos este mes/}).disabled,false));assert.equal(screen.queryByRole('alert'),null);
});
test('profile opened from low activity closes to the validated origin with scroll',async()=>{
 setup();window.history.replaceState(null,'','/alumnos?studentId=a&returnTo='+encodeURIComponent('/asistencias?view=low-activity&scroll=420'));render(React.createElement(Page));await screen.findByLabelText('Ficha de Ana Ficticia');fireEvent.click(screen.getByRole('button',{name:'Cerrar',exact:true}));assert.deepEqual(replacements,['/asistencias?view=low-activity&scroll=420']);
});
test('direct editing retains unsaved guard and returns only after confirmed save',async()=>{
 setup();window.history.replaceState(null,'','/alumnos?studentId=a&editar=datos&returnTo='+encodeURIComponent('/asistencias?view=low-activity&scroll=210'));render(React.createElement(Page));await screen.findByRole('heading',{name:'Editar cliente'});fireEvent.click(screen.getByRole('button',{name:/Datos personales/}));const name=screen.getByLabelText('Nombre *');fireEvent.change(name,{target:{value:'Ana modificada'}});window.confirm=()=>false;fireEvent.click(screen.getByRole('button',{name:'Volver',exact:true}));assert.equal(replacements.length,0);fireEvent.click(screen.getByRole('button',{name:'Guardar cambios',exact:true}));await waitFor(()=>assert.deepEqual(replacements,['/asistencias?view=low-activity&scroll=210']));assert.equal(rows[0].firstName,'Ana modificada');
});
