// node tools/perf-startup.cjs <before dist> <after dist> [pairs=5]
// Cold, disposable profiles. Only serve the two local builds. No external requests.
'use strict';
const {chromium}=require('playwright-core');
const http=require('node:http'), fs=require('node:fs'), path=require('node:path');
const assert=require('node:assert/strict');
const [before,after,n='5']=process.argv.slice(2);
assert(before && after && Number.isInteger(+n) && +n>0);
const roots={before:path.resolve(before),after:path.resolve(after)};
const types={js:'text/javascript',css:'text/css',html:'text/html',woff2:'font/woff2',mp3:'audio/mpeg',jpg:'image/jpeg',webp:'image/webp',png:'image/png'};
const server=http.createServer((req,res)=>{
  const [,version,...parts]=new URL(req.url,'http://localhost').pathname.split('/');
  const rel=parts.join('/')||'index.html', type=types[rel.split('.').pop()];
  if(!Object.hasOwn(roots,version)||!type||rel.includes('..'))return res.writeHead(404).end();
  fs.readFile(path.join(roots[version],rel),(err,data)=>{
    if(err)return res.writeHead(404).end();
    res.writeHead(200,{'Content-Type':type,'Cache-Control':'public,max-age=3600'}).end(data);
  });
});

async function measure(browser,version,flow) {
  const p=await browser.newPage({viewport:{width:844,height:390},isMobile:true,hasTouch:true,
    deviceScaleFactor:2,serviceWorkers:'block'});
  const origin='http://127.0.0.1:'+server.address().port;
  const cdp=await p.context().newCDPSession(p);
  await cdp.send('Emulation.setCPUThrottlingRate',{rate:4});
  await cdp.send('Network.enable');
  await cdp.send('Network.setBlockedURLs',{urls:['https://*','http://*:*/*/__tapdb*']});
  const errors=[];
  p.on('pageerror',e=>errors.push(e.message));
  p.on('response',r=>{if(r.status()>=400 && r.url().includes('/assets/'))errors.push(r.url())});
  await p.addInitScript(()=>{
    performance.setResourceTimingBufferSize(2000);
    const observer=new MutationObserver(()=>{
      if(!document.querySelector('#boot-preloader.is-done'))return;
      observer.disconnect();
      const ms=performance.now(), entries=performance.getEntriesByType('resource');
      const images=entries.filter(e=>/\.(png|jpg|webp)(\?|$)/.test(e.name));
      window.sample={ms:Math.round(ms),resources:entries.length,images:images.length,
        imageBytes:images.reduce((s,e)=>s+e.encodedBodySize,0),sprites:MT.sprites.duelystImages.size,
        pinnedPortraits:MT.app._preloadedPortraits?.length||0};
    });
    observer.observe(document,{subtree:true,attributes:true,attributeFilter:['class']});
  });
  try {
    await p.goto(origin+'/'+version+'/?perf=low',{waitUntil:'domcontentloaded'});
    await p.waitForFunction(()=>window.sample && MT.app.titleRain.warband.length===3);
    const data=await p.evaluate(()=>({...sample,domReady:Math.round(performance.getEntriesByType('navigation')[0].domContentLoadedEventStart)}));
    if(version==='after'){
      assert.equal(data.pinnedPortraits,0);
      assert(data.sprites<=6);
    }
    if(flow) {
      await p.waitForSelector('#boot-preloader.hidden',{state:'attached'});
      await p.waitForTimeout(600);
      const settled=()=>p.waitForFunction(()=>!MT.app.transition.active);
      await p.tap('#btn-title-enter');
      await p.waitForSelector('#btn-prep-start');
      await settled();
      await p.waitForFunction(()=>document.querySelector('[data-pick-hero].is-active img')?.naturalWidth);
      if(version==='after')await p.evaluate(()=>{
        const original=MT.AceArt.warm;
        window.warmedCards=0;
        MT.AceArt.warm=dc=>{original(dc);window.warmedCards++};
      });
      await p.tap('#btn-prep-start');
      await p.waitForSelector('#expedition-choice .exp-card');
      await settled();
      if(flow==='wait')await p.waitForTimeout(1600);
      data.warm=await p.evaluate(()=>{
        const r=MT.app.run, id=MT.V14_DATA.getStageEncounter(1,'outpost',r.encounterSeq).unitId;
        const keys=MT.sprites.duelystImages;
        return {idle:keys.has(id+':idle'),attack:keys.has(id+':attack'),
          cast:performance.getEntriesByType('resource').some(e=>e.name.includes('/cast/'+r.hero.id+'.png'))};
      });
      if(version==='after'){
        data.cards=await p.evaluate(()=>[warmedCards,new Set(MT.app.run.roster.map(h=>h.tplId||h.id)).size]);
        if(flow==='wait')assert.equal(data.cards[0],data.cards[1]);
      }
      await p.locator('#expedition-choice .exp-card').first().tap();
      await p.waitForFunction(()=>MT.app.battle?.hand.length && !MT.app.busy);
      await p.waitForTimeout(350);
      if(version==='after' && flow==='wait')assert.deepEqual(data.warm,{idle:true,attack:true,cast:true});
    }
    assert.deepEqual(errors,[]);
    return data;
  }finally{await p.close()}
}
(async()=>{
  await new Promise(resolve=>server.listen(0,'127.0.0.1',resolve));
  const browser=await chromium.launch({channel:'chrome',args:['--host-resolver-rules=MAP * ~NOTFOUND, EXCLUDE 127.0.0.1']});
  try {
    const results={before:[],after:[]};
    for(let i=0;i<+n;i++)for(const v of i%2?['after','before']:['before','after']){
      const row=await measure(browser,v,i===0?'wait':i===1?'fast':null);
      results[v].push(row);
      console.log(JSON.stringify({version:v,...row}));
    }
    for(const [v,rows] of Object.entries(results)){
      const sorted=rows.map(r=>r.ms).sort((a,b)=>a-b);
      console.log(v, 'median ms', (sorted[Math.floor((rows.length-1)/2)]+sorted[Math.floor(rows.length/2)])/2);
    }
  }finally{await browser.close();server.close()}
})().catch(err=>{console.error(err);server.close();process.exitCode=1});
