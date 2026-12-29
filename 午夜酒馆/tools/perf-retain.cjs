// Fixed shop workload. Run only with a disposable local build and storage.
// NODE_PATH=/tmp/ace-qa/node_modules node tools/perf-retain.cjs <dist> <new-directory> [cycles] [normal|reduce]
'use strict';
const {chromium}=require('playwright-core');
const fs=require('node:fs'),path=require('node:path'),http=require('node:http'),assert=require('node:assert/strict');
const [dir,out,cycles='30',motion='reduce']=process.argv.slice(2);
assert(dir && out && Number.isInteger(+cycles) && +cycles>0 && ['normal','reduce'].includes(motion));
const root=path.resolve(dir);
const mime={html:'text/html; charset=utf-8',css:'text/css',js:'text/javascript',webp:'image/webp',jpg:'image/jpeg',png:'image/png',mp3:'audio/mpeg',woff2:'font/woff2'};
const server=http.createServer((req,res)=>{
  const file=new URL(req.url,'http://localhost').pathname.slice(1)||'index.html';
  const type=mime[file.split('.').pop()];
  if(!type||file.includes('..')||!fs.existsSync(path.join(root,file)))return res.writeHead(404).end();
  res.writeHead(200,{'Content-Type':type});
  fs.createReadStream(path.join(root,file)).pipe(res);
});
async function run(b){
  const p=await b.newPage({viewport:{width:844,height:390},hasTouch:true,isMobile:true,serviceWorkers:'block',reducedMotion:motion==='reduce'?'reduce':'no-preference'});
  const url='http://127.0.0.1:'+server.address().port+'/';
  const errors=[],rows=[];
  p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.waitForFunction(()=>document.visibilityState==='visible'&&window.MT?.app?.sprites?.ready&&document.querySelector('#boot-preloader')?.classList.contains('hidden'));
  await p.evaluate(()=>{
    performance.setResourceTimingBufferSize(4000);
    for (const [name,base] of [['openShop',4812],['rollShopOffers',1584]]) {
      const original=MT.app[name];
      MT.app[name]=function(...args){
        let n=base+(name==='rollShopOffers'?this.shop.rerollCost:0);
        const old=Math.random;
        Math.random=()=>((n=Math.imul(n,1664525)+1013904223>>>0)/4294967296);
        try{return original.apply(this,args)}finally{Math.random=old}
      };
    }
  });
  const c=await p.context().newCDPSession(p);
  await c.send('HeapProfiler.enable');
  async function measure(label, fn){
    await fn();
    if(!label.endsWith('首页续局'))return;
    const i=rows.length+1;
    await c.send('HeapProfiler.collectGarbage');
    const {usedSize,embedderHeapUsedSize,backingStorageSize}=await c.send('Runtime.getHeapUsage');
    const dom=await c.send('Memory.getDOMCounters');
    const state=await p.evaluate(()=>({
      shelf:MT.app.shop.goodsOffers.map(t=>t.tpl?.id||t.slotId),
      packs:MT.app.shop.packOffers.map(t=>t.packId),
      elements:document.getElementsByTagName('*').length,
      resources:new Set(performance.getEntriesByType('resource').map(e=>e.name)).size,
      saveChars:JSON.stringify(MT.app.meta.data.activeRun||{}).length,
      visibility:document.visibilityState,
      particles:MT.app.tavernShopStage.sparkles.length
    }));
    rows.push({i,usedSize,embedderHeapUsedSize,backingStorageSize,...dom,...state});
    fs.writeFileSync(path.join(out,'metrics.json'),JSON.stringify({dir,chrome:b.version(),motion,rows,errors},null,2));
    console.log(i,usedSize,dom.nodes,dom.jsEventListeners,state.resources,state.shelf.join(','),state.packs.join(','));
    assert.equal(state.visibility,'visible');
    assert.deepEqual(state.shelf,rows[0].shelf,'固定商品序列变化');
    assert.deepEqual(state.packs,rows[0].packs,'固定卡包序列变化');
    if (motion==='reduce') assert(state.particles<=22);
    if(i%10===0||i===+cycles){
      const fd=fs.openSync(path.join(out,i+'.heapsnapshot'),'wx');
      const save=({chunk})=>fs.writeSync(fd,chunk);
      c.on('HeapProfiler.addHeapSnapshotChunk',save);
      try{await c.send('HeapProfiler.takeHeapSnapshot',{reportProgress:false})}
      finally{c.off('HeapProfiler.addHeapSnapshotChunk',save);fs.closeSync(fd)}
    }
  }
  await require('./perf-shop.cjs')(p,measure,+cycles);
  assert.deepEqual(errors,[]);
}
(async()=>{
 fs.mkdirSync(out);await new Promise(r=>server.listen(0,'127.0.0.1',r));
 const b=await chromium.launch({channel:'chrome'});
 try{await run(b)}finally{await b.close()}
})().catch(e=>{console.error(e);process.exitCode=1}).finally(()=>server.close());
