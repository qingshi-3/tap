// node tools/perf-run.cjs <dist> <results-directory> [stability,portraits,combat,peak,frost,soak,controls,focus,packs,catalog,rounds,menus,audio,shop,reduced,expedition,idle,memory,static] [CPU throttle] [cycles]
'use strict';
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const [dir,out,scenarios='focus,rounds,menus,audio,shop,reduced,expedition,idle',speed='4',count='2']=process.argv.slice(2);
assert(dir && out && +speed>=1 && +count>=1);
const root=path.resolve(dir);
const hupu=fs.readFileSync(path.join(root,'index.html'),'utf8').includes('window.MT.HUPU_ACHIEVEMENTS');
const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp',jpg:'image/jpeg',png:'image/png',mp3:'audio/mpeg',woff2:'font/woff2'};
const server=http.createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  const type=mime[file.split('.').pop()];
  if(!type||file.includes('..')||!fs.existsSync(path.join(root,file)))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':type});
  fs.createReadStream(path.join(root,file)).pipe(res);
});
async function menus(p,measure,cycles){
 const tap=sel=>p.locator(sel).first().tap();
 for(let i=0;i<cycles;i++){
   for(const key of ['age','ach','wiki','board','hands'])await measure(key,async()=>{
    await tap('#btn-title-'+key);
    await p.waitForSelector('#rm-close-btn');
    await p.waitForTimeout(400);
    if(key==='hands'){
      await tap('[data-atlas-collection=frost]');await p.waitForTimeout(300);
      await tap('[data-codex-theme=all]');await p.waitForTimeout(400);
    }
    await tap('#rm-close-btn');
   });
 }
 await p.evaluate(()=>{MT.app.meta.data.tutorialDone=true});
 await measure('prep',async()=>{await tap('#btn-title-enter');await p.waitForSelector('[data-pick-hero]');await p.waitForTimeout(1100)});
 for(let i=0;i<cycles;i++)await measure('heroes',async()=>{
   for(let id of ['02','01']){await tap('[data-pick-hero=hero_'+id+']');await p.waitForTimeout(460)}
 });
 await measure('themes',async()=>{await tap('#btn-prep-goto-th');await p.waitForTimeout(900)});
}
async function run(b,name,url,trial=0){
 const reduced=['reduced','static'].includes(name);
 const collect=['memory','static'].includes(name);
 const p=await b.newPage({reducedMotion:reduced?"reduce":"no-preference",viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block'});
 p.setDefaultTimeout(12000);
 const errors=[],sections=[],memory=[];
 if(process.env.PERF_DEBUG)p.on('console',m=>console.log(m.text().slice(0,450)));
 p.on('crash',()=>errors.push('page crash'));
 p.on('response',r=>{if(r.status()>=400 && r.url().includes('/assets/'))errors.push(r.url())});
 p.on('pageerror',e=>errors.push(e.message));
 await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
 const c=await p.context().newCDPSession(p);
 await c.send('Emulation.setCPUThrottlingRate',{rate:+speed});
 await p.addInitScript(({collect,soak})=>{
   const q=window.__perfTest={marks:[],vis:[[0,document.visibilityState]],frames:[],tasks:[],loaf:[]};
   window.ShaperPerformance={markReady(){q.marks.push(performance.now())}};
   document.addEventListener('visibilitychange',()=>q.vis.push([performance.now(),document.visibilityState]));
   // Heap runs only retain a frame count. Traces themselves would grow every cycle.
   if(collect){
     q.frameCount=0;
     requestAnimationFrame(function count(){q.frameCount++;requestAnimationFrame(count)});
     return;
   }
   let last;
   // Retain long intervals and per-second frame counts for extended runs.
   if(soak)q.seconds=[];
   requestAnimationFrame(function tick(t){
     if(last!=null){
       if(!soak||t-last>50)q.frames.push([last,t]);
       if(soak){
         const i=Math.floor(t/1000);
         q.seconds[i]=(q.seconds[i]||0)+1;
       }
     }
     last=t;
     requestAnimationFrame(tick);
   });
   for(const type of ['longtask','long-animation-frame']){
     if(!PerformanceObserver.supportedEntryTypes.includes(type))throw Error('Missing '+type);
     new PerformanceObserver(list=>{for(const e of list.getEntries()){
       if(type==='longtask')q.tasks.push([e.startTime,e.duration]);
       else q.loaf.push([e.startTime,e.duration,e.blockingDuration,e.scripts.map(s=>[s.sourceURL.split('/').pop().split('?')[0],s.sourceFunctionName,s.invoker.slice(0,70),s.duration,s.forcedStyleAndLayoutDuration])]);
     }}).observe({type});
   }
 },{collect,soak:name==="soak"});
 try{
  const quality=name==='stability'?(trial%3===0?'high':'low'):(process.env.PERF_QUALITY || 'auto');
 assert(['auto','high','low'].includes(quality));
 await p.goto(url+(quality==='auto'?'':'?perf='+quality));
 await p.waitForFunction(isHP=>document.visibilityState==='visible'&&window.MT?.app?.sprites?.ready&&document.querySelector('#boot-preloader')?.classList.contains('hidden')&&document.querySelector('#btn-title-enter')?.onclick&&(!isHP||__perfTest.marks.length),hupu);
 if(collect)await p.evaluate(()=>performance.setResourceTimingBufferSize(5000));
 const now=()=>p.evaluate(()=>[performance.now(),MT.perf.low,document.visibilityState,performance.memory?.usedJSHeapSize]);
 const begin=await now();
 async function measure(label,fn){
   const start=await now();
   const value=await fn();
   const end=await now();sections.push({label,start,end});
   if(collect && label.endsWith('首页续局')){
     await c.send('HeapProfiler.collectGarbage');
     const {usedSize}=await c.send('Runtime.getHeapUsage');
     const dom=await c.send('Memory.getDOMCounters');
     const state=await p.evaluate(()=>({
       liveElements:document.getElementsByTagName('*').length,
       resources:new Set(performance.getEntriesByType('resource').map(e=>e.name)).size,
       shopActions:MT.app.run._telemetry?.shopActions.length,
       saveChars:JSON.stringify(MT.app.meta.data.activeRun || {}).length,
       particles:MT.app.tavernShopStage.sparkles.length
     }));
     memory.push({usedSize,...dom,...state});
   }
   return value;
 }
 const scene=name==='menus'?menus:require('./perf-'+(collect||reduced?'shop':name)+'.cjs');
 const extra=await scene(p,measure,+count,trial);
 const end=await now();await p.waitForTimeout(300);
 const d=await p.evaluate(()=>__perfTest);
 const sum=a=>Math.round(a.reduce((t,n)=>t+n,0));
 function stats(from,to){
   const f=d.frames.filter(([a,z])=>a>=from&&z<=to);
   const excess=f.map(([a,z])=>z-a-50).filter(n=>n>0);
   const fg=!d.vis.some(([t,v])=>t>=from&&t<to&&v!=='visible');
   return {ms:Math.round(to-from),foreground:fg,frames:d.seconds?d.seconds.slice(Math.ceil(from/1000),Math.floor(to/1000)).reduce((n,x)=>n+(x||0),0):f.length,long:excess.length,excess:sum(excess),blocking:sum(d.tasks.filter(([t,v])=>t>=from&&t+v<=to).map(([,v])=>Math.max(0,v-50)))};
 }
 const result={name,quality,hupu,chrome:b.version(),rate:+speed,cycles:+count,begin,end,errors,extra,memory,summary:collect?{ms:Math.round(end[0]-begin[0]),frames:d.frameCount,foreground:d.vis.every(x=>x[1]==='visible'),heapOnly:true}:extra?.windowMs?stats(extra.origin,extra.origin+extra.windowMs):stats(begin[0],end[0]),sections:collect?sections:sections.map(s=>({...s,...stats(s.start[0],s.end[0])})),...d};
 const file=name==='stability'?'stability-'+trial:name;
 fs.writeFileSync(path.join(out,file+'.json'),JSON.stringify(result));
 console.log(name,result.summary,name==='soak'?extra.rows.length:extra||'');
 assert.deepEqual(errors,[]);
 assert(result.summary.foreground && result.summary.frames>0);
 if(hupu)assert(d.marks.length===1 && d.marks[0]<=begin[0]);
 if(reduced && !process.env.PERF_BASELINE)
   assert(extra.afterResume.every(s=>s.reducedMotion && s.sparkles<=22),'static particles retained');
 if(name==='audio' && !process.env.PERF_BASELINE)assert.equal(extra.unlock.noiseMs,0);
 }catch(e){await p.screenshot({path:path.join(out,name+'-failure.png')}).catch(()=>{});throw e}
 finally{await p.context().close()}
}
(async()=>{
 fs.mkdirSync(out,{recursive:true});await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const b=await chromium.launch({channel:'chrome'});
 try{for(const name of scenarios.split(',')){assert(/^[a-z]+$/.test(name));for(let i=0;i<(name==='stability'?+count:1);i++)
    await run(b,name,'http://127.0.0.1:'+server.address().port+'/',i)}}
 finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
