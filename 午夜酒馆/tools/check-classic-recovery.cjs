// Run against an isolated --tapdb-web build on localhost. Inject only battle outcomes.
// node tools/check-classic-recovery.cjs PORT [screenshot-directory]
'use strict';
const {chromium}=require('playwright-core');
const assert=require('node:assert/strict'),fs=require('node:fs');
const base='http://127.0.0.1:'+Number(process.argv[2]||8091)+'/';
const out=process.argv[3];
if(out)fs.mkdirSync(out,{recursive:true});
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const ctx=await browser.newContext({viewport:{width:844,height:390},isMobile:true,hasTouch:true,serviceWorkers:'block'});
  const errors=[],events=[];
  await ctx.route('**/*',async route=>{
    const req=route.request();
    if(req.url()===base+'__tapdb_test_sink'){
      const {name,properties}=req.postDataJSON();
      events.push({event:name.replace(/^#/,''),...Object.fromEntries(Object.entries(properties).map(([k,v])=>[k.replace(/^#/,''),v]))});
      return route.fulfill({status:200,body:'1'});
    }
    return req.url().startsWith(base)?route.continue():route.abort();
  });
  const p=await ctx.newPage();
  p.on('pageerror',e=>errors.push(e.message));
  p.setDefaultTimeout(8000);
  await p.addInitScript(()=>{window.__mtTestCollector=true;window.tap={}});
  const shot=async name=>{if(out){await p.waitForTimeout(330);await p.screenshot({path:out+'/'+name+'.png'})}};
  const boot=async resume=>{
    await p.goto(base);
    await p.waitForSelector('#boot-preloader',{state:'hidden'});
    await p.evaluate(resume=>{
      window.a=MT.app;
      a.transition.play=(_,go)=>go();
      a.playDnfAwakeningCutIn=async()=>{};
      Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
      if(resume)a.resumeSavedRun();
      else a.startNewRun('hero_01');
    },resume);
    if(!resume)await p.locator('[data-expedition-id]').first().tap();
  };
  const win=hp=>p.evaluate(hp=>{
    const b=a.battle;b.squadHp=hp;b.bossHp=0;
    a.finishBattle(true);a.finishBattle(true);
    return a.run.squadHp;
  },hp);
  const depart=()=>p.evaluate(async()=>{
    document.querySelector('#po-next-btn').click();
    if(a.run.pendingHeroEvoStage)await document.querySelector('[data-evo-idx="0"]').onclick();
    a.startNextWaveBattle();
  });
  const pick=id=>p.locator('[data-expedition-id="'+id+'"]').tap();
  const hp=()=>p.evaluate(()=>[a.run.squadHp,a.battle.squadHp,a.meta.data.activeRun.squadHp]);
  const preview=()=>p.locator('.exp-heal-preview').innerText();
  const toggle=()=>p.tap('.exp-heal-toggle');
  await boot(false);
  const run=await p.evaluate(()=>a.run.runId);
  const rows=name=>events.filter(e=>e.event===name&&e.run_id===run);
  assert.deepEqual(await p.evaluate(()=>{
    const X=MT.Expedition, r=a.run;
    const test=(overrides={},wave=3)=>X.restHeal({...r,...overrides},{wave,squadMaxHp:120});
    return [test(),test({hero:{evoFx:{extraRestHealPct:0.1}}}),test({},8),test({journey:{}}),
      test({explore:{version:3}}),test({kings:{}}),test({isTutorial:true}),test({endless:{}})];
  }),[8,20,36,36,36,36,36,36]);
  assert.equal(await win(70),70);await depart();
  assert.equal(await win(50),58);
  assert.match(await p.locator('#po-boss-banner').textContent(),/50 → 58\/100.*\(\+8\)/);
  await depart();
  assert.match(await preview(),/58 → 83.*\+25/);await shot('01-heal');
  await boot(true);assert.match(await preview(),/58 → 83/);
  await toggle();assert.match(await preview(),/保持 58/);await shot('02-skip');
  await toggle();await pick('post');
  assert.deepEqual(await hp(),[83,83,83]);
  await boot(true);assert.deepEqual(await hp(),[83,83,83]);
  const want=[[2,'heal',58,100,25]];
  for(const [ch,end,choice,after] of [[3,17,'skip',25],[4,80,'heal',100],[5,97,'full',100],
      [6,45,'heal',78],[7,25,'heal',58],[8,60,'elite',68]]){
    const before=Math.min(100,end+8);
    assert.equal(await win(60),60);await depart();
    assert.equal(await win(end),before);await depart();
    if(choice==='skip')await toggle();
    if(ch===4){assert.match(await preview(),/88 → 100.*\+12/);await shot('03-cap')}
    if(ch===5){assert.match(await preview(),/生命已满/);assert.equal(await p.locator('.exp-heal-toggle').count(),0)}
    await pick(choice==='elite'?'elite':'post');
    assert.deepEqual(await hp(),[after,after,after]);
    if(ch===6){
      await p.evaluate(()=>{
        a.battle.squadHp=0;a.finishBattle(false);
        a.playRewardedAd=(_,grant)=>grant(false);
        document.querySelector('#btn-po-revive').click();
      });
      assert.deepEqual(await hp(),[50,50,50]);
    }
    want.push([ch,choice,before,100,after-before]);
  }
  await p.evaluate(()=>{a.startWaveBattle(8,'boss');a.run.chaptersCleared=7});
  assert.equal(await win(12),42);
  await p.evaluate(()=>MT.tapDBWeb.flush());
  for(let i=0;i<60&&(!rows('run_end').length||rows('run_build').length!==rows('run_end')[0].part_total);i++)await p.waitForTimeout(80);
  const picks=rows('route_pick').sort((a,b)=>a.chapter-b.chapter);
  assert.deepEqual(picks.map(e=>[e.chapter,e.route_heal_choice,e.route_hp_before,e.squad_max_hp,e.route_heal]),want);
  for(const e of picks){
    assert.equal(e.test_build,'h5_web_1228_recovery');
    assert.equal(e.route,e.route_heal_choice==='elite'?'elite':'post');
    assert.equal(e.route_hp_after,e.route_hp_before+e.route_heal);
    assert.equal(rows('shop_exit').find(x=>x.chapter===e.chapter&&x.stage==='outpost').squad_hp,e.route_hp_before);
  }
  const chunks=rows('run_build').sort((a,b)=>a.part_index-b.part_index);
  assert(chunks.every(x=>Buffer.byteLength(x.build_data)<=240));
  assert.deepEqual(chunks.flatMap(x=>JSON.parse(x.build_data).routes||[]),want);
  assert.equal(rows('run_end')[0].squad_hp,12);
  // A defeat or replacement has no victory snapshot, but keeps its own route history.
  for(const outcome of ['loss','abandon']){
    await boot(false);
    const id=await p.evaluate(()=>a.run.runId);
    await win(70);await depart();await win(50);await depart();await pick('post');
    await p.evaluate(outcome=>{
      if(outcome==='loss'){a.battle.squadHp=0;a.finishBattle(false)}
      else a.startNewRun('hero_01');
    },outcome);
    await p.evaluate(()=>MT.tapDBWeb.flush());
    const parts=()=>events.filter(e=>e.run_id===id&&e.event==='run_build'&&e.result===outcome);
    for(let i=0;i<50&&(!parts().length||parts().length!==parts()[0].part_total);i++)await p.waitForTimeout(60);
    assert.deepEqual(parts().flatMap(e=>JSON.parse(e.build_data).routes||[]),[want[0]]);
  }
  assert.deepEqual(errors,[]);
  console.log('PASS classic heal, opt out, cap, elite, modal reload, battle reload, revive, legacy/modes, seven SDK choices, win/loss/abandon snapshots');
 }finally{await browser.close()}
})().catch(err=>{console.error(err);process.exitCode=1});
