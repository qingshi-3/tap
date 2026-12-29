// node tools/check-stack-performance.cjs [--compare] [--low] [--quick] [--volley]
// node tools/check-stack-performance.cjs --mixed [--low] [--compare]
// --mixed runs 96 consecutive rAF batches and 3 x 100 + 1 x 1000 real volleys per speed.
// Its optional comparison uses the pre-optimization files in scratch/stack-v2/before.
// --compare additionally loads js/, css/ and index.html from scratch/stack-perf/baseline.
// The synthetic bursts exercise the real event player. Volley cases use engine-generated
// events, a poisoned knife build and actual scoring / HUD / render paths.
'use strict';
const fs = require('node:fs');
const path = require('node:path');
const assert = require('node:assert/strict');
const root = path.resolve(__dirname, '..');
const { chromium } = require(require.resolve('playwright-core', {paths:[root, path.join(root, 'scratch/check20/layla-ui')]}));
const mixed = process.argv.includes('--mixed');
const out = path.join(root, mixed ? 'scratch/stack-v2' : 'scratch/stack-perf');
const origin = 'http://127.0.0.1:18469';
const quick = process.argv.includes('--quick'), low = process.argv.includes('--low');
const compare = process.argv.includes('--compare'), volleyOnly=process.argv.includes('--volley');
if (mixed && (quick || volleyOnly)) throw Error('--mixed is a full, separate benchmark. Use only --low or --compare with it.');
const report = {date:new Date().toISOString(), low, quick, mixed, rows:[], errors:[]};
const save = () => fs.writeFileSync(path.join(out, (low?'low':'high')+(mixed?'-mixed':'')+(quick?'-quick':'')+(volleyOnly?'-volley':'')+'.json'), JSON.stringify(report,null,2));
async function prepare(page, old) {
  const snapshot = path.join(out,mixed?'before':'baseline');
  if (old) assert(fs.existsSync(path.join(snapshot,'js/v14Battle.js')), 'Save baseline before --compare');
  page.on('pageerror', e=>report.errors.push(e.stack||e.message));
  await page.route('**/*', r=>{
    const url = new URL(r.request().url());
    const file = decodeURIComponent(url.pathname.slice(1)) || 'index.html';
    if (url.origin!==origin || !/^(index\.html$|js\/|css\/|assets\/|vendor\/|data\/)/.test(file) || file.includes('..')) return r.abort();
    const useSnapshot = old && /^(index\.html$|js\/|css\/)/.test(file) && (!mixed || fs.existsSync(path.join(snapshot,file)));
    const abs = path.join(useSnapshot ? snapshot : root, file);
    return fs.statSync(abs,{throwIfNoEntry:false})?.isFile() ? r.fulfill({path:abs}) : r.abort();
  });
  await page.goto(origin+'/?perf='+(low?'low':'high'));
  await page.waitForFunction(()=>window.MT?.app);
  await page.waitForSelector('#boot-preloader',{state:'hidden'});
  await page.evaluate(()=>{
    const a=MT.app;
    a.tap=null;
    Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
    a.startNewRun('hero_03',true);
  });
  await page.locator('.exp-card').first().waitFor();
  await page.evaluate(()=>{
    const r=MT.app.run;
    r.encounterSeq.outpost[0]='o_towershield';
    r.encounterSeq.outpostTraits[0]=[];
  });
  await page.locator('.exp-card').first().tap();
  await page.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
  await page.waitForSelector('#hero-sortie-veil',{state:'hidden'});
  await page.evaluate(install);
  await page.waitForTimeout(500);
}
function install() {
  const a=MT.app, s=a.battleStage, D=MT.V14_DATA, seed=structuredClone(a.battle);
  const make=id=>D.makeHeroInstance(id);
  const now=()=>performance.now(), frame=()=>new Promise(resolve=>requestAnimationFrame(resolve));
  const round=x=>Math.round(x*100)/100;
  const stats=xs=>{
    xs.sort((a,b)=>a-b);
    const pct=p=>round(xs[Math.ceil(xs.length*p)-1]||0);
    return {n:xs.length, p95:pct(.95), p99:pct(.99), max:round(xs.at(-1)||0), over50:xs.filter(t=>t>50).length};
  };
  MT.tips.clear();
  const render=s.render, sync=a.syncBattleHudOnly, wait=s.waitSec;
  let m;
  const refs=[];
  window.retainedBursts=()=>refs.filter(r=>r.deref()).length;
  const audio=MT.audio, track=audio._trackVoice;
  audio._trackVoice=function(node){
    const result=track.call(this,node);
    if(m){
      m.voicesCreated++;
      m.peak.voices=Math.max(m.peak.voices,this.activeVoices);
    }
    return result;
  };
  function sample() {
    const items=s.stackFx?.items||[];
    m.peak.items=Math.max(m.peak.items,items.length);
    for(const item of items) {
      if (m.kind==='mixed') {
        if(item.kind==='knife') m.knifeTotal=item.total;
        m.peak.origins=Math.max(m.peak.origins,item.origins?.length||0);
        continue;
      }
      if(item.kind!==m.kind && !(m.kind==='volley'&&item.kind==='poison')) continue;
      if(!m.stack || item.total>=m.stack.total)
        m.stack={kind:item.kind,total:item.total,amount:item.amount,grade:item.grade};
    }
    for (const key of ['popups','particles','projectiles','shockwaves','activeVfx','_waiters','_tweens'])
      m.peak[key]=Math.max(m.peak[key]||0,s[key].length);
    if(s.knifeVolley) m.landed=Math.max(m.landed,s.knifeVolley.landed);
  }
  s.render=function(...args){
    if(!m) return render.apply(this,args);
    const t=now();
    if(m.last) m.gaps.push(t-m.last);
    m.last=t;
    sample();
    const result=render.apply(this,args);
    m.draw.push(now()-t);
    return result;
  };
  a.syncBattleHudOnly=function(...args){
    if(m) m.hud++;
    return sync.apply(this,args);
  };
  s.waitSec=function(t){
    if(m) m.wait+=t;
    return wait.call(this,t);
  };
  window.stackRun=async({old,kind,n,speed})=>{
    if(!s.running||a.busy||document.hidden) throw Error('Inactive battle');
    Object.assign(a.run,{speedUnlocked:true,battleSpeed:speed});
    a.syncBattleSpeed();
    const b=a.battle=structuredClone(seed);
    const hand=['st_blade','st_guard','st_drummer','st_guard','st_blade','st_guard'].map(make);
    const source=make('t_disc_knife'), volley=kind==='volley';
    const relics=volley?[D.makeRelicInstance(D.RELICS.find(r=>r.id==='r_duo_venomknife'))]:[];
    Object.assign(b,{bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:0},bossHp:1e9,bossMaxHp:1e9,
      bossShield:0,bossPoison:0,bossFrost:0,hand,slots:[hand[0],null,null],handLimit:6,relics,
      pendingKnives:volley?[{hero:source,shots:n}]:[],drawPile:[],discardPile:[source],exhaustPile:[],
      slot3Locked:false,disarmedUid:null,intent:{kind:'prep',cat:'prep',dmg:0,skillName:'蓄势'}});
    a.run.roster=hand.concat(source);a.run.relics=relics;
    a.syncBattleUI();
    const snap=a.snapshotBattleHud();
    let events,expectedDamage,tossOrigins;
    const stream=kind==='mixed';
    if(volley) {
      const res=MT.V14_ENGINE.executeStrike(b,b.slots,a.getRemainingHand(),a.run.roster);
      events=res.events;
      expectedDamage=res.directDmg;
    } else if(stream) {
      // Prebuild outside the timing window. Four discarded cards share one action;
      // keep the high-tier burst active across many renders and alternate in consumption.
      const cards=[source,make('t_disc_knife'),make('t_disc_knife'),make('t_disc_knife')];
      tossOrigins=new Map(cards.map((card,i)=>[String(card.uid),{cx:250+170*i,cy:580}]));
      let poison=0, knives=0;
      events=Array.from({length:n},(_,i)=>{
        const batch=cards.map(card=>({type:'knife_gain',amount:25,total:knives+=25,heroUid:card.uid,name:card.shortName}));
        for(let j=0;j<4;j++) batch.push({type:'poison_apply',stacks:50,total:poison+=50});
        if(i%6===0) {
          batch.push({type:'stack_growth',kind:'knife',heroUid:source.uid,name:'青刃绯披风',amount:1},
            {type:'stack_growth',kind:'poison',heroUid:hand[0].uid,name:'毒牙',amount:1});
        }
        if(i%8===7) batch.push({type:'boss_status',poisonSpent:8,poison:poison-=8});
        refs.push(new WeakRef(batch));
        return batch;
      });
      b.bossPoison=poison;
      b.pendingKnives=[{hero:source,shots:knives}];
    } else {
      events=Array.from({length:n},(_,i)=>kind==='poison'
        ? {type:'poison_apply',stacks:1,total:i+1}
        : old ? {type:'toast',text:'飞刀蓄势 +1 把（队员出手后或手末齐射）'}
        : {type:'knife_gain',amount:1,total:i+1,heroUid:source.uid,name:source.shortName});
      if(kind==='poison') b.bossPoison=n;
      else b.pendingKnives=[{hero:source,shots:n}];
    }
    refs.push(new WeakRef(events));
    snap.handSeq=b.handSeq;
    const hooks=a.makePlayEventHooks(snap,{tossOrigins});
    a.syncBattleHudOnly(snap);
    if(volley){
      document.getElementById('battle-view').classList.add('scoring-active');
      s.beginScoringTally(snap.bossHp+snap.bossShield,hooks);
    }
    await frame();await frame();
    m={kind,draw:[],gaps:[],voicesCreated:0,peak:{items:0,voices:audio.activeVoices},hud:0,wait:0,landed:0};
    const batches=[];
    async function pump(){
      m.peak.origins=0;
      for(const batch of events) {
        await frame();
        const t=now();
        await s.playEvents(batch,hooks);
        batches.push(now()-t);
      }
    }
    const start=now();
    let timer;
    try {
      await Promise.race([stream?pump():s.playEvents(events,hooks),new Promise((_,reject)=>{
        timer=setTimeout(()=>reject(Error('Playback timeout for '+kind+' '+n)),8000);
      })]);
    } finally {clearTimeout(timer)}
    const playMs=round(now()-start);
    sample();
    const score=volley?s.scoring.totalDmg:undefined;
    if(volley){
      s.endScoringTally();
      document.getElementById('battle-view').classList.remove('scoring-active');
    }
    // Sample through retirement, independent of how long the event player blocks.
    const pending=()=>s.stackFx?.items?.length||s.knifeVolley||s.popups.length||s.activeVfx.length||s.particles.length||s.projectiles.length||s.shockwaves.length;
    do {await frame()} while((pending()||m.draw.length<4)&&now()-start<6000);
    const row={old,kind,n,speed:s.speed,playMs,settledMs:round(now()-start),waitMs:round(m.wait*1000),hud:m.hud,
      drawMs:stats(m.draw),gapMs:stats(m.gaps),peak:m.peak,voicesCreated:m.voicesCreated,stack:m.stack,poison:snap.bossPoison,landed:m.landed,score,expectedDamage,
      clean:!pending()&&!s._waiters.length&&!s._tweens.length};
    // Stream playMs includes intentional rAF pacing. batchMs excludes that pacing.
    if(stream) Object.assign(row,{batchMs:stats(batches),knifeTotal:m.knifeTotal,tailMs:round(row.settledMs-playMs)});
    m=null;
    return row;
  };
}
async function main() {
  fs.mkdirSync(out,{recursive:true});
  const browser=await chromium.launch({channel:'chrome',headless:true});
  try {
    report.browser=browser.version();
    for(const old of compare?[true,false]:[false]){
      const page=await browser.newPage({viewport:{width:844,height:390},deviceScaleFactor:1,isMobile:true,hasTouch:true,serviceWorkers:'block'});
      await prepare(page,old);
      assert.equal(await page.evaluate(()=>MT.perf.low),low);
      const run=p=>page.evaluate(p=>window.stackRun(p),{old,...p});
      await run({kind:'poison',speed:2,n:1});
      for(const speed of quick?[2]:[1,2]){
        for(const kind of mixed?['mixed','volley']:volleyOnly?['volley']:['poison','knife','volley']){
          const ns=mixed?(kind==='mixed'?[96]:[100,100,100,1000]):
            kind==='volley'?(quick?[100]:[100,1000]):(old?[1,10]:quick?[1,10000]:[1,10,100,1000,10000]);
          for(const n of ns){
            const r=await run({kind,speed,n});
            report.rows.push(r);save();
            console.log(old?'old':'new',speed,kind,n,r.playMs,r.settledMs,r.hud,r.drawMs.p95,r.gapMs.p95,r.peak.items);
            assert.deepEqual(report.errors,[]);
            assert.equal(r.speed,speed);
            // Historic volley sounds could bypass the shared voice cap. Enforce it on the updated build.
            if(!old) assert(r.peak.voices<=30,'Exceeded audio voice limit');
            assert(r.clean,'Residual visual or timer');
            if(kind==='mixed'){
              assert.equal(r.batchMs.n,n);
              assert.equal(r.knifeTotal,100*n);
              assert.equal(r.poison,200*n-8*Math.floor(n/8));
              assert.equal(r.waitMs,0,'Stack feedback added a gameplay wait');
              assert(r.drawMs.n>=n/3,'Too few rendered frames during mixed input');
              assert(r.peak.items>=3&&r.peak.items<=8,'Expected bounded concurrent feedback');
              assert.equal(r.peak.origins,4,'Missing discarded card origins');
              continue;
            }
            assert.equal(r.poison,kind==='poison'?n:kind==='volley'?n*4:0);
            if(kind==='volley'){
              assert.equal(r.landed,n);
              assert.equal(r.score,r.expectedDamage);
              if(!old) {
                assert.equal(r.stack?.amount,n*4,'Drift in poison applied by volley');
                assert.equal(r.stack?.total,n*4,'Drift in poison total after volley');
              }
            }else if(!old){
              assert.equal(r.stack?.amount,n,'Drift in burst amount');
              assert.equal(r.stack?.total,n,'Drift in burst total');
              assert(r.peak.items>0&&r.peak.items<=8,'Expected bounded visible stack feedback');
              assert(r.waitMs<=150&&r.hud<=4,'Burst playback must not scale waits or HUD writes by event count');
            }
          }
        }
      }
      const cdp=await page.context().newCDPSession(page);
      await cdp.send('HeapProfiler.collectGarbage');
      const held=await page.evaluate(()=>window.retainedBursts());
      report[old?'oldRetained':'newRetained']=held;
      assert.equal(held,0,'Retained event lists');
      await page.close();
    }
  } finally {await browser.close();save();}
}
main().catch(e=>{console.error(e);process.exitCode=1;});
