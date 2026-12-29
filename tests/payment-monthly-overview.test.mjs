import test from 'node:test';import assert from 'node:assert/strict';import{createRequire}from'node:module';import{readFileSync,existsSync}from'node:fs';import path from'node:path';
const require=createRequire(import.meta.url),ts=require('typescript');
function loader(mocks={},DateClass=Date){const cache=new Map();function load(file){if(cache.has(file))return cache.get(file);const m={exports:{}};new Function('require','module','exports','Date',ts.transpileModule(readFileSync(file,'utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,target:ts.ScriptTarget.ES2022}}).outputText)(id=>{if(id in mocks)return mocks[id];if(id.startsWith('@/')||id.startsWith('.')){const base=id.startsWith('@/')?id.slice(2):path.join(path.dirname(file),id);return load([base,base+'.ts',base+'.tsx'].find(existsSync));}return require(id);},m,m.exports,DateClass);cache.set(file,m.exports);return m.exports;}return load;}
const load=loader(),finance=load('lib/payment-monthly-overview.ts'),dates=load('lib/payment-dates.ts');
test('calendar caps next-month due dates, year rollover and leap-day windows without changing status',()=>{
 const a={status:'VENCE_PRONTO',nextDueDate:'2026-12-31'};assert.equal(finance.monthlyDueSoon(a,'2026-12-28'),true);assert.equal(finance.monthlyDueSoon({...a,nextDueDate:'2027-01-01'},'2026-12-28'),false);assert.equal(finance.monthlyDueSoon({...a,nextDueDate:'2027-01-02'},'2027-01-01'),true);assert.equal(finance.monthlyDueSoon(a,'2026-12-01'),false);assert.equal(a.status,'VENCE_PRONTO');
 assert.equal(finance.monthlyAttentionThrough('2024-02-28',5),'2024-02-29');assert.equal(finance.monthlyAttentionThrough('2025-02-28',5),'2025-02-28');assert.equal(finance.monthlyAttentionThrough('2026-04-29',5),'2026-04-30');assert.equal(finance.monthlyAttentionThrough('2026-12-31',5),'2026-12-31');
});
test('workspace time zones define cash-month boundaries including DST and year changes',()=>{
 const date=new Date('2027-01-01T01:00:00Z');assert.equal(finance.financialDateKey(date,'America/Argentina/Buenos_Aires'),'2026-12-31');assert.equal(finance.financialDateKey(date,'Europe/Madrid'),'2027-01-01');assert.equal(finance.financialBoundary('2024-03-01','America/New_York').toISOString(),'2024-03-01T05:00:00.000Z');assert.equal(finance.financialBoundary('2024-04-01','America/New_York').toISOString(),'2024-04-01T04:00:00.000Z');assert.equal(finance.financialTimeZone('invalid-zone'),'America/Argentina/Buenos_Aires');
});
test('pending uses existing monthly obligations and allocated payments, not next fee estimates or old debts',()=>{
 const accounts=[{studentId:'a',monthlyFee:300,nextDueDate:'2027-01-02'},{studentId:'b',monthlyFee:400,nextDueDate:'2027-01-02'}],obligations=[{studentId:'a',expectedAmount:300,dueDate:'2026-12-31',status:'PENDING'},{studentId:'b',expectedAmount:400,dueDate:'2027-01-02',status:'PENDING'}];
 const pay=(id,amount,period='2026-12-01',status='PAGADO')=>({id,studentId:'a',amount,billingPeriod:period,status,paidDate:'2026-12-28',method:'',createdAt:''});
 const result=finance.monthlyPending(accounts,obligations,[pay('p',100),pay('p',100),pay('old',800,'2026-11-01'),pay('void',900,undefined,'ANULADO')],'2026-12-28');assert.deepEqual(result,{amount:200,knownAmount:200,missingCount:0,exclusions:{unconfigured:0,missingObligation:0,invalidAmount:0,invalidDate:0},studentIds:['a']});assert.equal(finance.monthlyPending(accounts,obligations,[pay('over',999)],'2026-12-28').amount,0);
 const unknown=finance.monthlyPending([{studentId:'unknown',monthlyFee:50,nextDueDate:'2026-11-01'}],[],[],'2026-12-28');assert.equal(unknown.amount,null);assert.equal(unknown.missingCount,1);
 assert.equal(finance.monthlyPending([{studentId:'zero',monthlyFee:0,nextDueDate:''}],[],[],'2026-12-28').amount,null);assert.equal(finance.monthlyPending(accounts,[{...obligations[0],status:'VOID'}],[],'2026-12-28').amount,0);
});
test('default sorting prioritizes overdue, month due, unconfigured/no-pay then next-month dates',()=>{const account=(id,status,date)=>({studentId:id,student:id,status,nextDueDate:date});const rows=[account('jan','VENCE_PRONTO','2027-01-02'),account('none','SIN_CONFIGURAR',''),account('dec','VENCE_PRONTO','2026-12-31'),account('old','VENCIDA','2026-11-01')];assert.deepEqual(rows.sort((a,b)=>finance.comparePaymentAccounts(a,b,'2026-12-28')).map(r=>r.studentId),['old','dec','none','jan']);});

test('server read model is isolated, read-only, excludes inactive accounts and counts actual cash payments',async()=>{
 let workspaceId='a';const queries=[];const time='2026-12-28T12:00:00Z';class Clock extends Date{constructor(...args){super(...(args.length?args:[time]));}}
 const payment=(id,studentId,amount,period='2026-12-01',paidDate=time,status='PAGADO')=>({id,studentId,amount,billingPeriod:dates.dateKeyToDatabase(period),paidDate:new Date(paidDate),status,createdAt:new Date(paidDate)});
 const rows=[{id:'active',workspaceId:'a',data:{firstName:'Activa',status:'activo',monthlyFee:300,dueDate:'2026-12-31'},payments:[payment('part','active',100)]},{id:'inactive',workspaceId:'a',data:{status:'inactivo',monthlyFee:900,dueDate:'2026-12-31'},payments:[payment('inactive-paid','inactive',90)]},{id:'foreign',workspaceId:'b',data:{status:'activo',monthlyFee:500,dueDate:'2026-12-31'},payments:[payment('foreign-paid','foreign',50)]}];
 const payments=rows.flatMap(r=>r.payments);const byWorkspace=id=>rows.filter(r=>r.workspaceId===id);
 const db={workspace:{findUnique:async({where})=>{queries.push(where);return{timeZone:'America/Argentina/Buenos_Aires'};}},studentRecord:{findMany:async({where})=>{queries.push(where);assert.ok(where.AND);return byWorkspace(where.workspaceId);}},studentPayment:{aggregate:async({where})=>{queries.push(where);assert.equal(where.paidDate.gte.toISOString(),'2026-12-01T03:00:00.000Z');assert.equal(where.paidDate.lt.toISOString(),'2027-01-01T03:00:00.000Z');const ids=new Set(byWorkspace(where.student.workspaceId).map(r=>r.id)),paid=payments.filter(p=>ids.has(p.studentId)&&p.status==='PAGADO'&&p.paidDate>=where.paidDate.gte&&p.paidDate<where.paidDate.lt);return{_sum:{amount:paid.reduce((s,p)=>s+p.amount,0)},_count:{_all:paid.length}};},findMany:async({where})=>{queries.push(where);assert.equal(dates.databaseDateKey(where.billingPeriod),'2026-12-01');const ids=new Set(byWorkspace(where.student.workspaceId).map(r=>r.id));return payments.filter(p=>ids.has(p.studentId)&&p.status==='PAGADO'&&+p.billingPeriod===+where.billingPeriod);}},monthlyStudentObligation:{findMany:async()=>{throw Error('Pagos must not depend on monthly obligations');}}};
 const read=loader({'@/lib/prisma':{prisma:db},'@/lib/coached-students':{coachedStudentsWhere:{coached:true}},'@/lib/trainer-workspace':{requireTrainerWorkspace:async()=>({workspaceId})}},Clock);const{paymentDashboard}=read('lib/payments.ts');let result=await paymentDashboard();assert.equal(result.asOf,'2026-12-28');assert.deepEqual(result.students.map(s=>s.studentId),['active']);assert.equal(result.summary.collectedThisMonth,190);assert.equal(result.summary.paymentCountThisMonth,2);assert.equal(result.summary.pendingThisMonth,200);assert.equal(result.summary.dueSoonCount,1);
 rows[0].payments.push(payment('rest','active',200));payments.push(rows[0].payments.at(-1));result=await paymentDashboard();assert.equal(result.summary.pendingThisMonth,0);assert.equal(result.summary.collectedThisMonth,390);
 workspaceId='b';result=await paymentDashboard();assert.equal(result.summary.pendingThisMonth,450);assert.equal(result.summary.collectedThisMonth,50);assert.deepEqual(result.students.map(s=>s.studentId),['foreign']);assert.ok(queries.length<=15);
});

test('partial pending preserves known obligations across month boundaries and explains exclusions without duplicates',()=>{
 const a=(studentId,monthlyFee=100,nextDueDate='2026-12-31')=>({studentId,monthlyFee,nextDueDate});
 const o=(studentId,expectedAmount=100,dueDate='2026-12-31')=>({studentId,expectedAmount,dueDate,status:'PENDING'});
 const accounts=[a('overdue'),a('later'),a('unconfigured',0,''),a('unconfigured',0,''),a('missing'),a('bad-amount'),a('bad-date'),a('future',100,'2027-01-01')];
 const obligations=[o('overdue',100,'2026-12-01'),o('overdue',100,'2026-12-01'),o('later',200),o('bad-amount',NaN),o('bad-date',100,'invalid'),o('future',999,'2027-01-01'),o('foreign',999)];
 const payment={id:'partial',studentId:'overdue',amount:40,billingPeriod:'2026-12-01',status:'PAGADO',paidDate:'2026-12-02',method:'',createdAt:''};
 const result=finance.monthlyPending(accounts,obligations,[payment,payment],'2026-12-02');
 assert.equal(result.amount,260);assert.deepEqual(result.studentIds,['overdue','later']);assert.equal(result.missingCount,4);assert.deepEqual(result.exclusions,{unconfigured:1,missingObligation:1,invalidAmount:1,invalidDate:1});
 const paid=finance.monthlyPending([a('overdue'),a('unconfigured',0,'')],[o('overdue')],[{...payment,amount:100}],'2026-12-31');assert.equal(paid.amount,0);assert.equal(paid.missingCount,1);
 assert.equal(finance.monthlyPending([a('unconfigured',0,'')],[],[],'2027-01-01').amount,null);
 assert.equal(finance.monthlyPending([],[],[],'2027-01-01').amount,0);
 assert.equal(finance.monthlyPending([a('leap',100,'2024-02-29')],[o('leap',100,'2024-02-29')],[],'2024-02-01').amount,100);
});

test('current estimate uses configured installments without monthly obligations, including the full month',()=>{
 const account=(studentId,monthlyFee,nextDueDate='2026-12-31')=>({studentId,monthlyFee,nextDueDate});
 const accounts=[account('Lauti',35000,'2026-12-05'),account('Estefi',30000,'2026-12-24'),account('Maria',35000),account('January',90000,'2027-01-01'),account('Old',80000,'2026-11-30'),account('Missing',0,'')];
 const result=finance.currentMonthlyEstimate(accounts,[],'2026-12-01');assert.equal(result.amount,100000);assert.equal(result.missingCount,1);assert.deepEqual(result.studentIds,['Lauti','Estefi','Maria']);
 const payment=(id,amount,extra={})=>({id,studentId:'Lauti',amount,status:'PAGADO',paidDate:'2026-12-02',billingPeriod:'2026-12-01',dueDate:'2026-12-05',method:'',createdAt:'',...extra});
 const partial=payment('p',10000);assert.equal(finance.currentMonthlyEstimate([...accounts,accounts[0]],[partial,partial,payment('void',99999,{status:'ANULADO'}),payment('previous-cycle',99999,{dueDate:'2026-12-01'})],'2026-12-28').amount,90000);
 assert.equal(finance.currentMonthlyEstimate([accounts[0]],[payment('full',35000)],'2026-12-28').amount,0);
 assert.equal(finance.currentMonthlyEstimate([accounts[0]],[payment('over',40000)],'2026-12-28').amount,0);
 assert.equal(finance.currentMonthlyEstimate([accounts[0]],[payment('legacy',10000,{dueDate:undefined})],'2026-12-28').amount,25000);
 assert.equal(finance.currentMonthlyEstimate([accounts[0]],[payment('old',35000,{dueDate:undefined,billingPeriod:'2026-11-01'})],'2026-12-28').amount,35000);
 assert.equal(finance.currentMonthlyEstimate([accounts[5]],[],'2026-12-28').amount,null);
 assert.equal(finance.currentMonthlyEstimate([accounts[3]],[],'2026-12-28').amount,0);
 assert.equal(finance.currentMonthlyEstimate([accounts[3]],[],'2027-01-01').amount,90000);
 assert.equal(finance.currentMonthlyEstimate([account('Leap',123,'2024-02-29')],[],'2024-02-01').amount,123);
 assert.equal(finance.currentMonthlyEstimate([accounts[0]],[payment('foreign',35000,{studentId:'other-workspace'})],'2026-12-28').amount,35000);
});
