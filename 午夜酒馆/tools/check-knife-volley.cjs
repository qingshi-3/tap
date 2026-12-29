// Run from the project root: node tools/check-knife-volley.cjs
// --baseline uses the pre-change source snapshot in scratch/knife-audit/base.
// --speed4 checks the full 4× path including repeated volleys, a real strike and interruption.
// --quick runs a shorter smoke pass; --low forces the game's mobile rendering path.
// This never opens a game server or reuses a player profile. Pending knives are
// fixtures. Damage, status, growth events, UI hooks and playback use the game code.
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..'),base='http://127.0.0.1:19152';
const {chromium}=require(require.resolve('playwright-core',{paths:[root,path.join(root,'scratch/check20/layla-ui')]}));
const old=process.argv.includes('--baseline'),quick=process.argv.includes('--quick');
const low=process.argv.includes('--low'), turbo=process.argv.includes('--speed4');
const rate=Number(process.env.KNIFE_CPU_RATE || 1);
if(turbo && old) throw Error('The old snapshot has no 4× mode');
const out=path.join(root,turbo?'outputs/战斗4倍速/测试':'outputs/战斗体验验收/飞刀');
const capture=process.argv.includes('--shots'),focus=process.argv.includes('--focus');
const name=(old?'baseline':'current')+(low?'-low':'')+(quick?'-quick':'')+(capture?'-shots':'')+(focus?'-focus':'')+(turbo?'-4x-cpu'+rate:'');
const snapshot=path.join(root,'scratch/knife-audit/base');
const rows=[],errors=[],report={name,rows,errors,created:new Date().toISOString()};
const save=()=>fs.writeFileSync(path.join(out,name+'.json'),JSON.stringify(report,null,2));
async function start(page){
  await page.route('**/*',r=>{
    const url=new URL(r.request().url()),file=decodeURIComponent(url.pathname.slice(1))||'index.html';
    if(url.origin!==base||! /^(index\.html$|js\/|assets\/|vendor\/|css\/|data\/)/.test(file)||file.includes('..'))return r.abort();
    const f=old&&fs.existsSync(path.join(snapshot,file))?path.join(snapshot,file):path.join(root,file);
    return fs.statSync(f,{throwIfNoEntry:false})?.isFile()?r.fulfill({path:f}):r.abort();
  });
  page.on('pageerror',e=>{errors.push(e.stack||e.message);console.error(e.message)});
  await page.goto(base+(low?'/?perf=low':''));
  await page.waitForFunction(()=>window.MT?.app);
  await page.waitForSelector('#boot-preloader',{state:'hidden'});
  await page.evaluate(()=>{
    const a=MT.app;a.tap=null;
    Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
    a.startNewRun('hero_03',true);
  });
  await page.locator('.exp-card').first().waitFor();
  await page.evaluate(()=>{let r=MT.app.run;r.encounterSeq.outpost[0]='o_towershield';r.encounterSeq.outpostTraits[0]=[]});
  await page.locator('.exp-card').first().tap();
  await page.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
  await page.waitForSelector('#hero-sortie-veil',{state:'hidden'});
  await page.evaluate(install);
  await page.waitForTimeout(500);
}
function install(){
  const a=MT.app,s=a.battleStage,D=MT.V14_DATA,E=MT.V14_ENGINE,seed=structuredClone(a.battle);
  const make=id=>D.makeHeroInstance(id),now=()=>performance.now(),round=x=>Math.round(x*100)/100;
  MT.tips.clear();
  const render=s.render,sync=a.syncBattleHudOnly;
  let m;
  const stalls=[];
  if(PerformanceObserver.supportedEntryTypes.includes('long-animation-frame')){
    new PerformanceObserver(list=>{
      for(const f of list.getEntries())if(f.duration>=75)stalls.push({
        start:f.startTime,ms:round(f.duration),blockingMs:round(f.blockingDuration),
        js:f.scripts.map(script=>[script.sourceFunctionName,script.sourceURL.split('/').at(-1),round(script.duration)])
      });
    }).observe({type:'long-animation-frame'});
  }
  s.render=function(...args){
    if(!m)return render.apply(this,args);
    const t=now();
    if(m.last)m.gaps.push(t-m.last);
    m.last=t;
    for(const key of ['popups','particles','projectiles','activeVfx','shockwaves'])m.peak[key]=Math.max(m.peak[key]||0,this[key]?.length||0);
    const v=this.knifeVolley;
    if(v){
      if(!m.first)m.first=t;
      m.end=t;m.peakVolley=Math.max(m.peakVolley||0,v.N||0);
      m.grade=v.grade;
      m.maxLanded=Math.max(m.maxLanded||0,v.landed||0);
    }
    const result=render.apply(this,args);m.draws.push(now()-t);return result;
  };
  a.syncBattleHudOnly=function(...args){
    const t=now(),result=sync.apply(this,args);
    if(m){m.hudMs+=now()-t;m.hudCalls++}
    return result;
  };
  const fields=b=>[b.bossHp,b.bossShield,b.bossPoison,b.bossFrost,b.fightTeamAtkBonus||0,b.squadShield,
    b.hand.find(c=>c.tplId==='c_veteran')?.atk||0,b.revivedAt||0];
  const stats=values=>{
    const xs=[...values].sort((a,b)=>a-b),q=p=>round(xs[Math.max(0,Math.ceil(p*xs.length)-1)]||0);
    return {n:xs.length,p50:q(.5),p95:q(.95),max:q(1),over50:xs.filter(x=>x>=50).length};
  };
  const pendingRefs=[];
  window.heldEventLists=()=>pendingRefs.filter(ref=>!!ref.deref()).length;
  window.audit=async function([n,speed,kind='plain',button=false]){
    if(document.hidden||!s.running||a.busy)throw Error('Inactive battle');
    Object.assign(a.run,{battleSpeed:speed,speedUnlocked:true,speed4Unlocked:speed===4});a.syncBattleSpeed();
    const b=a.battle=structuredClone(seed),hand=['st_blade','st_guard','st_drummer','st_guard','st_blade','st_guard'].map(make);
    const relicIds=kind==='poison'?['r_duo_venomknife']:kind==='ice'?['r_duo_iceknife']:
      kind==='combo'?['r_duo_venomknife','r_duo_iceknife','r_frz_scale','r_combo_mult']:[];
    if(kind==='combo')hand[1]=make('c_veteran');
    const relics=relicIds.map(id=>D.makeRelicInstance(D.RELICS.find(r=>r.id===id)));
    const source=make('t_disc_knife');
    if(kind==='combo')D.equipWeaponRune(source,'w_poison');
    const hp=['kill','revive'].includes(kind)?307:kind==='cap'?1000:kind==='combo'?1e11:1000000;
    const pendingKnives=kind==='mixed'?[{hero:source,shots:2},{hero:make('u_disc_juggler'),shots:n-2}]:[{hero:source,shots:n}];
    Object.assign(b,{bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:kind==='cap'?.1:0,
      ...(kind==='revive'?{elite:11}:{})},bossHp:hp,bossMaxHp:hp,bossShield:kind==='kill'?20:0,
      bossPoison:0,bossFrost:0,hand,slots:[hand[0],null,null],handLimit:6,relics,
      pendingKnives,drawPile:[],discardPile:[source],exhaustPile:[],slot3Locked:false,disarmedUid:null,
      intent:{kind:'prep',cat:'prep',dmg:0,skillName:'蓄势'}});
    if(kind==='multi'){
      b.slots[1]=hand[1]=make('u_disc_juggler');
      b.slotMods.hand=['hm_knife'];
    }
    a.run.roster=hand.concat(source);a.run.relics=relics;
    if(kind==='live'||kind==='stop'||button){
      b.drawPile=['st_guard','st_blade','st_guard','st_drummer'].map(make);
      b.dnfCutInUsedThisWave=true;
      a.syncBattleUI();
      return;
    }
    const t0=now();a.syncBattleUI();const setup=now()-t0;
    const snap=a.snapshotBattleHud(),left=a.getRemainingHand();
    const t1=now(),fc=E.forecast(b,b.slots,left),forecast=now()-t1;
    const t2=now(),res=E.executeStrike(b,b.slots,left,a.run.roster),engine=now()-t2;
    const events=res.events,knives=events.filter(e=>e.type==='strike'&&e.isKnife);
    pendingRefs.push(new WeakRef(events));
    // An inscription can prepend events to a knife, and an on-hit effect can
    // append more. The batch must account for those in the original order.
    const batches=[];
    for(let i=0;i<events.length;i++){
      if(!events[i].knifeBatchLength)continue;
      const end=i+events[i].knifeBatchLength;
      let pos=i,num=0;
      while(pos<end){
        const len=events[pos]?.knifeStrikeLength;
        if(!(len>0)||pos+len>end||events.slice(pos,pos+len).filter(e=>e.type==='strike'&&e.isKnife).length!==1)
          throw Error('Invalid per-knife event boundaries');
        num++;pos+=len;
      }
      batches.push(num);
    }
    const before=JSON.stringify(events);
    snap.handSeq=b.handSeq;
    const hooks=a.makePlayEventHooks(snap);a.syncBattleHudOnly(snap);
    document.getElementById('battle-view').classList.add('scoring-active');
    s.beginScoringTally(snap.bossHp+snap.bossShield,hooks);
    m={draws:[],gaps:[],peak:{},hudCalls:0,hudMs:0};
    const t3=now();await s.playEvents(events,hooks);const elapsed=now()-t3;
    const score=s.scoring.totalDmg,metrics=m;
    if(s.knifeVolley){
      const v=s.knifeVolley;
      metrics.maxLanded=Math.max(metrics.maxLanded||0,v.landed||0);
      metrics.grade=v.grade;metrics.peakVolley=Math.max(metrics.peakVolley||0,v.N||0);
    }
    m=null;
    s.endScoringTally();document.getElementById('battle-view').classList.remove('scoring-active');
    return {n,speed:s.speed,kind,setupMs:round(setup),forecastMs:round(forecast),engineMs:round(engine),playMs:round(elapsed),
      volleyMs:round(metrics.end-metrics.first||0),peakVolley:metrics.peakVolley,grade:metrics.grade,maxLanded:metrics.maxLanded,
      hudCalls:metrics.hudCalls,hudMs:round(metrics.hudMs),drawMs:stats(metrics.draws),gapMs:stats(metrics.gaps),peak:metrics.peak,
      knives:knives.length,events:events.length,knifeDamage:knives.reduce((n,e)=>n+e.dmg,0),score,engineDamage:res.directDmg,fc:fc.directDmg,
      expected:fields(b),displayed:fields(snap),lethal:!!b.lethalCutInPlayedThisWave,remaining:b.pendingKnives.length,
      stalls:stalls.filter(f=>f.start>=t3),batches,unchanged:before===JSON.stringify(events),released:!s._waiters.length&&!s._tweens.length};
  };
}
async function main(){
  fs.mkdirSync(out,{recursive:true});
  if(old)assert(fs.existsSync(path.join(snapshot,'js/v14Battle.js')));
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try{
    const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
    page.setDefaultTimeout(18000);
    await start(page);
    report.env=await page.evaluate(()=>({newFx:!!MT.KnifeVolley,low:MT.perf?.low,scale:MT.app.battleStage.renderScale,ua:navigator.userAgent}));
    console.log(report.env);
    if(capture){
      await page.evaluate(()=>window.audit([1364,1,'combo',true]));
      await page.tap('#btn-bt-strike');
      for(const [label,t] of [['start',.25],['mid',.79],['late',1.22],['end',1.54],['settle',1.92]]){
        await page.waitForFunction(t=>MT.app.battleStage.knifeVolley?.t>=t,t,{timeout:6500});
        await page.screenshot({path:path.join(out,'combo-1364-'+label+'.png')});
      }
      await page.waitForFunction(()=>!MT.app.busy&&MT.app.battle.round===2);
      assert.deepEqual(errors,[]);
      return;
    }
    const cdp=await page.context().newCDPSession(page);
    async function heap(){
      await cdp.send('HeapProfiler.collectGarbage');
      const {usedSize,backingStorageSize}=await cdp.send('Runtime.getHeapUsage');
      return {usedSize,backingStorageSize,...await cdp.send('Memory.getDOMCounters')};
    }
    if(rate>1) await cdp.send('Emulation.setCPUThrottlingRate',{rate});
    report.heapStart=await heap();
    assert.equal(report.env.newFx,!old);
    if(low)assert.equal(report.env.scale,.75);
    const cases=turbo?[[100,2],[100,4],[100,4,'poison'],[100,4,'ice'],[100,4,'kill'],[100,4,'revive'],
      [4,4,'mixed'],[10,4,'cap'],[5,4,'multi'],[1364,2,'combo'],[1364,4,'combo']]:focus?Array.from({length:10},(_,i)=>[i%2===0?100:1364,2,'combo']):
      quick?[[4,1],[8,2,'poison'],[100,2,'kill']]:
      [[4,1],[100,1],[100,2,'poison'],[100,2,'kill'],[440,2],[1364,2]];
    if(!turbo&&!old&&!quick&&!focus)cases.push([100,2],[440,1],[1364,1],[100,2,'ice'],[100,2,'combo'],[1364,2,'combo'],
      [4,2,'mixed'],[10,2,'cap'],[100,2,'revive'],[5,2,'multi'],
      ...[1,3,9,10,24,25,49,50,99,299,300].map(n=>[n,2]));
    for(const params of cases){
      const row=await page.evaluate(params=>window.audit(params),params);
      rows.push(row);save();
      console.log(row.n,row.kind,row.speed,row.engineMs,row.playMs,row.hudCalls,row.drawMs.p95,row.gapMs.p95,row.knives,row.score,row.engineDamage);
      assert.deepEqual(row.displayed,row.expected,'Playback HUD diverged from engine');
      assert.equal(row.released,true);assert.equal(row.remaining,0);
      assert(row.unchanged,'Playback modified source events');
      assert.equal(row.score,row.engineDamage);
      assert.equal(row.speed,params[1]);
      if(['kill','revive'].includes(row.kind)){
        assert(row.lethal&&row.knives>0&&row.knives<row.n);
        assert.equal(row.expected[0],0);assert.equal(row.knives,row.kind==='kill'?8:9);
      }else{assert.equal(row.knives,row.n+(row.kind==='multi'?5:0));assert.equal(row.fc,row.engineDamage)}
      if(row.kind==='poison')assert.equal(row.expected[2],4*row.knives);
      if(row.kind==='ice')assert.equal(row.expected[3],2*row.knives);
      if(row.kind==='cap')assert.equal(row.engineDamage,100);
      if(row.kind==='mixed')assert.equal(row.knifeDamage,152);
      if(row.kind==='combo'){
        assert.equal(row.expected[2],11*row.knives);
        assert.equal(row.expected[3],2*row.knives);
        assert.equal(row.expected[6],40+3*(1+row.knives));
      }
      if(!old){
        assert.deepEqual(row.batches,row.kind==='multi'?[5,1,4]:[row.knives]);
        if(row.kind!=='multi'){
          const grade=[3,9,24,49,99,299,Infinity].findIndex(q=>row.knives<=q);
          assert.equal(row.grade,grade);assert.equal(row.maxLanded,row.knives);
          assert.equal(row.peakVolley,row.knives);
          assert(row.hudCalls<=20,'HUD redraw count should scale by beat, not knife count');
        }
        await page.waitForFunction(()=>!MT.app.battleStage.knifeVolley,null,{timeout:3000});
      }
      await page.waitForTimeout(120);
    }
    if(!old&&!quick&&!focus){
      // Identical workload after cache warm-up. Check for retained event lists and
      // leftover timers independently from short-term JS heap fluctuations.
      report.heapSamples=[];
      for(let i=0;i<6;i++){
        const row=await page.evaluate(speed=>window.audit([1364,speed,'plain']),turbo?4:2);
        assert.deepEqual(row.expected,row.displayed);
        await page.waitForFunction(()=>!MT.app.battleStage.knifeVolley,null,{timeout:3000});
        const sample={...await heap(),held:await page.evaluate(()=>window.heldEventLists())};
        report.heapSamples.push(sample);
        assert.equal(sample.held,0,'Strike list retained after volley');
      }
      await page.evaluate(speed=>window.audit([100,speed,'live']),turbo?4:2);
      await page.tap('#btn-bt-strike');
      await page.waitForFunction(()=>!MT.app.busy&&MT.app.battle.round===2);
      report.live=await page.evaluate(()=>{
        const a=MT.app,b=a.battle;
        return {hp:b.bossHp,round:b.round,remaining:b.pendingKnives.length,busy:a.busy};
      });
      assert.deepEqual(report.live,{hp:995960,round:2,remaining:0,busy:false});
      await page.evaluate(speed=>window.audit([440,speed,'stop']),turbo?4:1);
      await page.tap('#btn-bt-strike');
      await page.waitForFunction(()=>MT.app.battleStage.knifeVolley?.landed>0);
      report.interrupted=await page.evaluate(async()=>{
        const a=MT.app,s=a.battleStage;
        a._battleToken++;s.stop();
        await new Promise(resolve=>setTimeout(resolve,200));
        return {running:s.running,volley:!!s.knifeVolley,waiters:s._waiters.length,tweens:s._tweens.length};
      });
      assert.deepEqual(report.interrupted,{running:false,volley:false,waiters:0,tweens:0});
    }
    await page.waitForTimeout(2000);report.heapEnd=await heap();
    assert.deepEqual(errors,[]);report.passed=true;save();
  }finally{await browser.close()}
}
main().catch(e=>{errors.push(e.stack||e.message);save();console.error(e);process.exitCode=1});
