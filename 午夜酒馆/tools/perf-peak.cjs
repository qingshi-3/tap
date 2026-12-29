// Full chapter-eight build. Fixed hand, real boss HP, intent, relic effects,
// forecast, in-engine animations and end-of-round resolution.
'use strict';
const assert=require('node:assert/strict');
module.exports=async function peak(page,measure){
  await page.tap('#btn-title-age');
  await page.tap('#rm-close-btn');
  const setup=await page.evaluate(()=>{
    const a=MT.app,D=MT.V14_DATA;
    Object.assign(a.meta.data,{tutorialDone:true,tipsOff:true});
    a.startNewRun('hero_01',true);
    document.querySelector('[data-expedition-id]')?.click();
    const run=a.run, evo=MT.V14_META.HERO_EVOLUTIONS.hero_01;
    run.heroEvolutions=[evo.w3,evo.w6[0]];
    run.activeThemes=['hand','poison','frost'];
    const hand=[
      ['t_poi_fang','w_vuln','s_double'],
      ['c_shadow_follow','w_poison','s_double'],
      ['u_core_executioner','w_frost','s_double'],
      ['t_hnd_bridge','w_poison','s_resonance'],
      ['u_hnd_ambusher','w_frost','s_volley'],
      ['u_frz_wisp','w_poison','s_volley']
    ].map(([id,...marks])=>{
      const h=D.makeHeroInstance(id);
      for(const mark of marks){
        if(D.inscriptionBlockReason(h,D.getInscription(mark)))throw Error(mark);
        D.equipInscriptionOnHero(h,mark);
      }
      return h;
    });
    run.roster=[...hand,...D.createStarterRoster(run.activeThemes)];
    run.relics=[];
    for(const id of ['r_first_encore','r_loop_ring','r_poi_spread','r_l2_chain','r_l2_deepchill']){
      const tpl=D.getActiveRelics(run.activeThemes,run).find(r=>r.id===id);
      if(!tpl)throw Error('Relic unavailable '+id);
      run.relics.push(D.makeRelicInstance(tpl));
    }
    run.encounterSeq={...run.encounterSeq,bossAffix:Array.from({length:8},()=>[]),boss:Array(8).fill('b_chaosknight'),bossTraits:Array.from({length:8},()=>['siege'])};
    run.waveScene={wave:8,mapId:'storm_belfry',weather:'arcane_storm',biome:'ice'};
    a.startWaveBattle(8,'boss');
    if(a.meta._writeFailed || a.meta._checkpointPending || a.meta.data.activeRun?.wave!==8)throw Error('Invalid test checkpoint');
    const b=a.battle;
    Object.assign(b,{hand,slots:[null,null,null],drawPile:run.roster.slice(6),discardPile:[],exhaustPile:[],bossPoison:0,bossFrost:0,squadHp:74});
    a.syncBattleUI();
    return {boss:b.bossCfg.id,hp:b.bossHp,intent:b.intent.kind,hand:b.handLimit,relics:run.relics.length};
  });
  assert.deepEqual(setup,{boss:'b_chaosknight',hp:36180,intent:'shield',hand:6,relics:5});
  await page.evaluate(()=>{MT.app.run.speedUnlocked=true; MT.app.syncBattleSpeed?.();});
  await page.tap('#bt-speed-btn');
  await page.waitForTimeout(900);
  const origin=await page.evaluate(()=>{
    const a=MT.app,stage=a.battleStage;
    if(stage.speed!==2 || document.hidden)throw Error('Expected 2x foreground');
    const q=window.__peak={events:{},renders:0,calls:0,hudMs:0,particles:0,popups:0,activeVfx:0,progress:0};
    const play=stage.playEvents, render=stage.render, sync=a.syncBattleHudOnly;
    new MutationObserver(rows=>q.progress+=rows.length).observe(document.getElementById('bt-wave-pips'),{childList:true});
    stage.playEvents=function(events,...args){
      if(events.some(e=>e.type==='strike')){
        q.strikeEvents=events.length;
        q.poison=a.battle.bossPoison;
        q.frost=a.battle.bossFrost;
        q.shield=a.battle.squadShield;
      }
      for(const e of events)q.events[e.type]=(q.events[e.type]||0)+1;
      return play.call(this,events,...args);
    };
    stage.render=function(...args){
      q.renders++;
      for(const key of ['particles','popups','activeVfx'])q[key]=Math.max(q[key],this[key].length);
      return render.apply(this,args);
    };
    a.syncBattleHudOnly=function(...args){
      const start=performance.now();
      const value=sync.apply(this,args);
      q.hudMs+=performance.now()-start;
      q.calls++;
      return value;
    };
    return performance.now();
  });
  await measure('满秘宝和双铭文布阵',async()=>{
    for(let i=0;i<3;i++){
      await page.evaluate(i=>MT.app.deployCardToSlot(MT.app.battle.hand[i].uid,i),i);
      await page.waitForTimeout(175);
    }
    const dmg=await page.evaluate(()=>{
      const a=MT.app;
      return MT.V14_ENGINE.forecast(a.battle,a.battle.slots,a.getRemainingHand()).directDmg;
    });
    assert.equal(dmg,5146);
  });
  await measure('八章混沌黑骑出击和魔盾',async()=>{
    await page.tap('#btn-bt-strike');
    await page.waitForFunction(()=>!MT.app.busy && MT.app.battle.round===2,null,{timeout:60000});
  });
  const r=await page.evaluate(()=>({...window.__peak,hp:MT.app.battle.bossHp,
    hpText:document.getElementById('bt-boss-hp-text').textContent,end:performance.now()}));
  assert.deepEqual([r.strikeEvents,r.events.strike,r.events.hero_slash,r.events.poison_apply,r.events.boss_shield,r.events.poison_tick],
                   [109,20,10,63,1,1]);
  assert.deepEqual([r.poison,r.frost,r.shield,r.hp],[506,32,54,25974]);
  assert(r.hpText==='25974 / 36180 (+7236魔盾)'&&r.renders>100 && r.activeVfx>0 && r.particles>0);
  if(!process.env.PERF_BASELINE)assert.equal(r.progress,0);
  const windowMs=45000;
  const slack=origin+windowMs-r.end;
  assert(slack>0,'Attack exceeded measurement window');
  console.log('Peak strike',r);
  await page.waitForTimeout(slack+100);
  return {origin,windowMs,...r};
};
