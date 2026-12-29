'use strict';
const assert=require('node:assert/strict');
const {chromium}=require('playwright-core');
const url='http://127.0.0.1:'+Number(process.argv[2]||8927)+'/';
(async()=>{
 const browser=await chromium.launch({channel:'chrome',headless:true});
 try{
  const p=await browser.newPage({viewport:{width:960,height:480}});
  await p.route('**/*',r=>r.request().url().startsWith(url)?r.continue():r.abort());
  await p.goto(url);
  await p.waitForSelector('#boot-preloader',{state:'hidden'});
  await p.waitForTimeout(950);
  const curves=await p.evaluate(()=>{
    window.events=[];
    MT.V14_ANALYTICS={track:(name,props)=>events.push({name,...props})};
    MT.app.startNewRun('hero_01',false);
    return MT.V14_META.ASCENSIONS.map(a=>Array.from({length:8},(_,i)=>{
      const c=MT.V14_META.battleAscension(a.lv,i+1);
      return [c.hpMult,c.dmgMult,c.curseCards,c.firstClearOrbs];
    }));
  });
  curves.forEach((c,l)=>{
    assert.deepEqual(c[2],[[1,1,0,0],[1.15,1,0,3],[1.18,1,0,4],[1.26,1.1,0,5],[1.32,1.1,1,6],[1.35,1.15,2,8]][l]);
    assert.deepEqual(c[7].slice(0,2),[[1,1],[1.15,1],[1.25,1.05],[1.4,1.1],[1.6,1.15],[1.9,1.25]][l]);
    for(let i=1;i<8;i++)assert(c[i][0]>=c[i-1][0]&&c[i][1]>=c[i-1][1]);
  });
  await p.locator('#expedition-choice [data-expedition-id]').first().click();
  await p.waitForFunction(()=>MT.app.battle&&!MT.app.busy);
  await p.evaluate(()=>{
    const a=MT.app;
    Object.assign(a.run,{wave:6,chapter:6,chaptersCleared:5,ascension:5,gold:100,stage:'outpost'});
    a.openHeroEvolutionModal(3,()=>a.openShop());
    document.querySelector('[data-evo-idx="0"]').click();
  });
  await p.waitForFunction(()=>MT.app.shop&&MT.app.run.phase==='shop');
  const log=await p.evaluate(()=>{
    const a=MT.app;
    a.shop.goodsOffers[0]={kind:'relic',tpl:MT.V14_DATA.RELICS.find(r=>r.id==='r_loop_ring')};
    a.buyGoodsOffer(0);
    // 新版前哨强制挑战，旧存档仍按原规则保留跳过。
    a.skipOutpost();
    if(a.run.stage!=='outpost'||events.some(e=>e.name==='outpost_skip'))throw Error('新版意外跳过前哨');
    delete a.run.journey;
    a.skipOutpost();
    return events;
  });
  const ev=log.find(e=>e.name==='hero_evolution');
  assert(ev.evolution_id&&ev.evolution_tier===3&&ev.after_chapter===5);
  const buy=log.find(e=>e.name==='relic_change');
  assert(buy.has_loop_ring&&buy.chapter===6&&buy.relic_id==='r_loop_ring');
  assert(log.some(e=>e.name==='outpost_skip'&&e.has_loop_ring));
  console.log('PASS curves, evolution, shop ring, skip');
 }finally{await browser.close()}
})().catch(e=>{console.error(e);process.exitCode=1});
