const fs=require('fs'),ts=require('typescript'),vm=require('vm'),test=require('node:test'),assert=require('node:assert/strict');
function boot({reduced=false,hidden=false}={}){
 let effect, image, timer, disposed=false; const events={},animationEvents={},root={dataset:{}};
 const element={addEventListener:(name,fn)=>animationEvents[name]=fn,removeEventListener:name=>delete animationEvents[name]};
 const document={documentElement:root,hidden,addEventListener:(name,fn)=>events[name]=fn,removeEventListener:name=>delete events[name]};
 const context={exports:{},require:name=>name==='react'?{useEffect:fn=>effect=fn,useRef:()=>({current:element})}:name==='@/lib/platform-brand'?{AREZGES:{name:'ArezGES',monogram:'/brand/arezhub-ah.png'}}:{jsx:()=>null,jsxs:()=>null},window:{Image:class{constructor(){image=this;this.complete=false;this.naturalWidth=0;}}},document,matchMedia:()=>({matches:reduced}),setTimeout:fn=>{timer=fn;return 1},clearTimeout:()=>disposed=true};
 vm.runInNewContext(ts.transpileModule(fs.readFileSync('componentes/bm-training-splash.tsx','utf8'),{compilerOptions:{module:ts.ModuleKind.CommonJS,jsx:ts.JsxEmit.ReactJSX}}).outputText,context);
 context.exports.BmTrainingSplash();const cleanup=effect();
 return {root,document,cleanup,events,load:()=>{image.complete=true;image.naturalWidth=1238;image.onload()},fail:()=>image.onerror(),ended:()=>animationEvents.animationend({target:element,animationName:'bm-splash-exit'}),fallback:()=>timer(),disposed:()=>disposed};
}
test('el logo se carga antes de animar y animationend libera el overlay',()=>{const app=boot();assert.equal(app.root.dataset.bmSplashStarted,undefined);app.load();assert.equal(app.root.dataset.bmSplashStarted,'true');assert.equal(app.root.dataset.bmSplashFinished,undefined);app.ended();assert.equal(app.root.dataset.bmSplashFinished,'true');app.cleanup();assert.ok(app.disposed());});
test('el modo reducido termina inmediatamente y un fallo de imagen no bloquea',()=>{const app=boot({reduced:true});app.load();assert.equal(app.root.dataset.bmSplashFinished,'true');app.cleanup();const failure=boot();failure.fail();assert.equal(failure.root.dataset.bmSplashFinished,'true');failure.cleanup();});
test('la animación espera a que el documento sea visible y no se repite al volver',()=>{const app=boot({hidden:true});app.load();assert.equal(app.root.dataset.bmSplashStarted,undefined);app.document.hidden=false;app.events.visibilitychange();app.ended();app.events.visibilitychange();assert.equal(app.root.dataset.bmSplashFinished,'true');app.cleanup();assert.equal(app.events.visibilitychange,undefined);});
test('el respaldo de seguridad retira la capa si no llega animationend',()=>{const app=boot();app.load();app.fallback();assert.equal(app.root.dataset.bmSplashFinished,'true');app.cleanup();});
