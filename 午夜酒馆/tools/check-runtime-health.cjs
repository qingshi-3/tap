// node tools/check-runtime-health.cjs <unpacked TapDB H5 dist>
// Virtual localhost. All SDK events go to a memory-only collector.
'use strict';
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(process.argv[2]||'dist'), {chromium}=require('playwright-core');
async function monitor(){
  let now=100, tick, reset;
  const events=[], listeners={}, addEventListener=(k,f)=>listeners[k]=f;
  const MT={previousBootIncomplete:true,V14_ANALYTICS:{track:(_,o)=>events.push(o)},perf:{onVisualChange:f=>reset=f}};
  const window={MT,addEventListener},document={addEventListener};
  vm.runInNewContext(fs.readFileSync(path.join(root,'js/runtimeHealth.js'),'utf8'),{
    window,document,sessionStorage:{removeItem(){}},performance:{now:()=>now},
    setTimeout:f=>{tick=f;return 1}
  });
  const h=MT.RuntimeHealth,stage={running:true,canvas:{isConnected:true}};
  listeners.error({target:{tagName:'SCRIPT'}});
  assert.equal(events.length,0);
  h.onReady();h.onReady();h.battleStart(stage);h.battleFrame(stage);h.battleFrame(stage);
  document.hidden=true;now+=7000;tick();
  document.hidden=false;reset();now+=2000;tick();
  MT.app={tap:{adBusy:true}};now+=7000;tick();MT.app.tap.adBusy=false;
  await Promise.resolve();
  assert(!events.some(e=>e.reason==='frame_stall'));
  now+=4100;tick();now+=2000;tick();await Promise.resolve();
  for(const k of ['boot_interrupted','asset_failed','home_ready','battle_ready','frame_stall'])
    assert.equal(events.filter(e=>e.reason===k).length,1,k);
  stage.running=false;const last=tick;tick=null;last();assert.equal(tick,null);
  for(let i=0;i<110;i++)h.record('bad'+i);
  await Promise.resolve();assert.equal(events.length,40);
  console.log('PASS boot buffer, interrupt, foreground stall, background/ad exclusion, timer release and event budget');
}
async function integration(){
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try {
  const base='http://127.0.0.1:39479/', events=[], errors=[];
  const p=await browser.newPage({isMobile:true,hasTouch:true,viewport:{width:844,height:390},serviceWorkers:'block'});
  p.setDefaultTimeout(9000);p.on('pageerror',e=>errors.push(e.message));
  await p.route('**/*',r=>{
    const req=r.request();
    if(!req.url().startsWith(base))return r.abort();
    if(req.url()===base+'__tapdb_test_sink'){
      const {name,properties}=req.postDataJSON();
      events.push({type:name.replace(/^#/,''),...Object.fromEntries(Object.entries(properties).map(([k,v])=>[k.replace(/^#/,''),v]))});
      return r.fulfill({status:200,body:'1'});
    }
    const f=path.resolve(root,decodeURIComponent(new URL(req.url()).pathname.slice(1))||'index.html');
    return f.startsWith(root+path.sep)&&fs.existsSync(f)?r.fulfill({path:f}):r.abort();
  });
  await p.addInitScript(()=>{window.__mtTestCollector=true;window.tap={};sessionStorage.setItem('mt_boot_incomplete_v1','1')});
  await p.goto(base+'?perf=high');await p.waitForSelector('#boot-preloader.hidden',{state:'attached'});
  assert.equal(await p.evaluate(()=>sessionStorage.getItem('mt_boot_incomplete_v1')),null);
  const reward=await p.evaluate(()=>{
    window.a=MT.app;Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
    a.transition.play=(_,fn)=>fn();a.playDnfAwakeningCutIn=async()=>{};MT.tips?.clear?.();
    const prior=a.tap,start=a.meta.data.totalAdsWatched||0;
    let watched=0,attempt=0;
    a.tap={requestRewardedAd({onGranted}){watched++;onGranted()}};
    const apply=()=>a.playRewardedAd({placement:'hero_trial'},count=>!!attempt++ && a.meta.commitReward({},count),()=>true);
    apply();apply();a.tap=prior;
    for(let i=0;i<2;i++)window.dispatchEvent(new ErrorEvent('error',{filename:location.origin+'/js/v14Main.js?private',message:'SENSITIVE_TEST',lineno:56}));
    window.dispatchEvent(new Event('unhandledrejection'));
    document.createElement('canvas');document.querySelector('canvas').dispatchEvent(new Event('contextlost'));
    a.startNewRun('hero_01');document.querySelector('[data-expedition-id]').click();
    return [watched,attempt,a.meta.data.totalAdsWatched-start];
  });
  assert.deepEqual(reward,[1,2,1]);
  await p.waitForFunction(()=>a.battle?.hand.length&&!a.busy&&a.battleStage.running);
  const dims=await p.evaluate(()=>{
    const s=a.battleStage,sizes=()=>[s.canvas.width,s.overlayCanvas.width,s.sceneBuf.width];
    const before=sizes();MT.perf.setLow(true);const during=sizes();
    a.startWaveBattle(2,'outpost');s.render();
    return [before,during,sizes()];
  });
  assert.deepEqual(dims,[[1280,1280,1280],[1280,1280,1280],[960,960,960]]);
  await p.waitForTimeout(300);await p.evaluate(()=>MT.tapDBWeb.flush());
  const of=k=>events.filter(e=>e.type===k);
  for(let i=0;i<60&&!of('runtime_health').some(e=>e.reason==='battle_ready');i++)await p.waitForTimeout(75);
  const signals=of('runtime_health'),rewards=of('reward_result');
  console.log('signals',signals.map(e=>e.reason),'rewards',rewards.map(e=>e.result));
  assert(!JSON.stringify(signals).includes('SENSITIVE_TEST'));
  for(const k of ['boot_start','boot_interrupted','home_ready','battle_ready','script_error','promise_error','canvas_lost'])
    assert.equal(signals.filter(e=>e.reason===k).length,1,k);
  assert.equal(signals.find(e=>e.reason==='script_error').code,56);
  assert.equal(new Set(signals.map(e=>e.page_key)).size,1);
  assert.deepEqual(rewards.map(e=>e.result).sort(),['committed','not_committed']);
  assert.equal(rewards.find(e=>e.result==='committed').retried,true);
  assert.equal(of('ad_request').length,1);
  assert(rewards.every(e=>e.ad_attempt&&e.ad_attempt===of('ad_request')[0].ad_attempt));
  assert.deepEqual(errors,[]);
  console.log('PASS SDK delivery, same reward retried exactly once, resize on battle transition only',dims);
 }finally{await browser.close()}
}
monitor().then(integration).catch(e=>{console.error(e);process.exitCode=1});
