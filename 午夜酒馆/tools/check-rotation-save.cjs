// Run with node tools/check-rotation-save.cjs. Each launch gets a fresh JS context.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { mulberry32 } = require('../sim/lib/loadGame');
const copy = v => JSON.parse(JSON.stringify(v));
const store = new Map();
const key = 'mt_v14_2_meta_v1';
const noop = () => {};

function launch() {
  const ctx = vm.createContext({
    console, performance, random: mulberry32(819),
    localStorage: {
      getItem: k => store.get(k) ?? null,
      setItem: (k,v) => store.set(k,String(v)),
      removeItem: k => store.delete(k)
    },
    document: {getElementById: () => ({classList: {add: noop, remove: noop}})}
  });
  ctx.window = ctx;
  vm.runInContext('Math.random = random', ctx);
  for (const name of ['v14Rng','v14Meta','v14Effects','content.gen','v14Data','v14Engine','expedition','shopServices','v14Main']) {
    let js = fs.readFileSync(path.join(__dirname,'../js',name+'.js'),'utf8');
    // Skip the visual boot sequence. Use the actual resume and shop methods.
    if (name === 'v14Main') js = js.replace(/  window\.addEventListener\('DOMContentLoaded'[\s\S]*$/, 'window.App = V14App; })();');
    vm.runInContext(js,ctx,{filename:name+'.js'});
  }
  const {V14_META:M,V14_DATA:D,V14_ENGINE:E,V14_FX:FX,Expedition:X} = ctx.MT;
  const app = Object.assign(Object.create(ctx.App.prototype), {
    meta:M.manager, audio:{ensure:noop}, transition:{warm:noop},
    _stopBattleStage:noop, _stopMusterStage:noop, _stopLiveDomPortraits:noop,
    _closePayoutModal:noop, closeShopInspector:noop, renderShop:noop
  });
  return {app,M,D,E,FX,X};
}

function seedOldShop() {
  const {app,M,D,X} = launch();
  const themes = ['hand','frost','discard'];
  const oldEvos = [
    {...M.HERO_EVOLUTIONS.hero_09.w3, desc:'轮值的秘宝效果 ×3（原为翻倍）。', fx:{rotationK:3}, source:'old'},
    {...M.HERO_EVOLUTIONS.hero_09.w6.find(e => e.route === 'B'), desc:'路线 B：轮值同时作用于选中秘宝和它右边的一件。', fx:{rotationPair:true}}
  ];
  const relic = id => D.RELICS.find(r => r.id === id);
  const run = app.run = {
    hero:{...app.meta.getHero('hero_09'),desc:'旧版轮值说明'}, heroEvolutions:oldEvos,
    wave:6,chapter:6,stage:'boss',phase:'shop',squadHp:63,gold:27,ascension:5,rotationIdx:1,
    roster:D.createStarterRoster(themes),activeThemes:themes,adRerollLeft:0,
    encounterSeq:D.rollEncounterSeq(8, mulberry32(610), {themes,newBossRules:true}),
    relics:['r_solo_drum','r_wave_scale','r_hnd_scale'].map(id => D.makeRelicInstance(relic(id)))
  };
  X.init(run);
  run.journey.starter = run.journey.choices[0];
  run.roster[0] = D.makeHeroInstance(run.journey.starter);
  run.relics[1].state.倍 = 1.2;
  run.relics[2].state.攻 = 16.5;
  app.shop = {
    rerollCost:4,baseRerollCost:4,freeRerollLeft:1,firstRelicBought:true,
    goodsOffers:['r_solo_drum','r_gold_chip','r_hnd_mult'].map((id,i) => ({tpl:relic(id),sold:i===0})),
    packOffers:['pack_hero','pack_upgrade','pack_inscription'].map((packId,i) => ({packId,sold:i===0}))
  };
  app.activePackState = {type:'hero',packId:'pack_hero',cost:4,
    instances:['u_hnd_bard','u_frz_chisel','t_disc_sharp'].map(id => D.makeHeroInstance(id))};
  Object.assign(app.meta.data,{unlockedHeroes:['hero_01','hero_09'],giftReceipts:['fixture'],orbs:97});
  app._saveShopState();
  return JSON.parse(store.get(key)).activeRun;
}

const old = seedOldShop();
function resume(cup,seed,pos) {
  const game = launch(), {app,M} = game;
  app.resumeSavedRun();
  const r = app.run;
  assert.equal(game.X.recovery(r),undefined);
  assert.equal(game.X.restHeal(r,{wave:6,squadMaxHp:100}),30);
  assert.equal(r.earlyRecruitAvailable, undefined, '旧局不补发首次招募优惠');
  assert.equal(app.meta.data.orbs,97);
  assert.deepEqual(copy(app.meta.data.giftReceipts),['fixture']);
  assert.deepEqual(copy(app._serializeShopState()),old.savedShop);
  assert.deepEqual(copy(app._serializePackState()).instances.map(h=>h.uid),old.savedPack.instances.map(h=>h.uid));
  for (const field of ['journey','encounterSeq','gold','squadHp']) assert.deepEqual(copy(r[field]),old[field]);
  assert.deepEqual(copy(r.relics.map(x=>x.uid)),old.relics.map(x=>x.uid));
  assert.equal(r.adRerollLeft, undefined);
  assert.deepEqual([r.adShopRerollLeft,r.adPackRerollLeft],[0,0]);
  assert.equal(r.rotationIdx,pos);
  assert.equal(r.hero.evoFx.rotationK,3);
  assert.equal(r.hero.evoFx.rotationPair,true);
  assert.equal(r.hero.desc,app.meta.getHero('hero_09').desc);
  assert.equal(r.heroEvolutions[0].desc,M.HERO_EVOLUTIONS.hero_09.w3.desc);
  assert.equal(r.heroEvolutions[0].source,'old');
  assert.equal(r.heroEvolutions[1].desc,M.HERO_EVOLUTIONS.hero_09.w6.find(e=>e.route==='B').desc);
  assert.equal(r.relics[1].state.倍,cup);
  assert.equal(r.relics[2].state.攻,seed);
  return game;
}

const {app,E,FX} = resume(1.2,16.5,1);
const r = app.run;
const state = {heroPassive:r.hero,rotationIdx:r.rotationIdx,relics:r.relics,wave:6,round:1,isOutpost:false};
const bv = {state,hand:r.roster.slice(0,4),slots:[null,null,null],roster:r.roster,events:[],api:{}};
FX.fire(bv,'手末',{});
E.onWaveClear(r.relics,state,r.roster);
assert.equal(r.relics[2].state.攻,18);
assert.ok(Math.abs(r.relics[1].state.倍-1.32)<1e-9);
function attackBonus() {
  let attack = 0, pct = 0;
  bv.strike = {add(o,n){attack+=n;}, addPct(o,n){pct+=n;}};
  FX.fire(bv,'任意出手',{});
  return [attack,Math.round(pct*100)];
}
assert.deepEqual(attackBonus(),[54,396]);
E.heroSkillClick(state); // Last slot, only the seed is boosted.
assert.deepEqual(attackBonus(),[54,132]);
E.heroSkillClick(state); // Drum and cup, seed no longer boosted.
assert.deepEqual(attackBonus(),[18,396]);
E.onHeroBattleWon(state,r);
assert.deepEqual(copy(app.meta.data.activeRun),old);
app._saveShopState();
assert.deepEqual(JSON.parse(store.get(key+'_backup')).activeRun,old);
resume(r.relics[1].state.倍,18,0);
console.log('PASS old rotation save, shop and pack resume, persistent growth, retarget, backup and reload');

// Verify the legacy shared allowance takes precedence over any stale split fields.
for (const [fields, expected, rerolled] of [
  [{adRerollLeft:1,adShopRerollLeft:0,adPackRerollLeft:0},[1,1]],
  [{adRerollLeft:0,adShopRerollLeft:1,adPackRerollLeft:1},[0,0]],
  [{adRerollLeft:0},[1,0],true],
  [{adShopRerollLeft:0,adPackRerollLeft:1},[0,1]],
  [{adShopRerollLeft:2,adPackRerollLeft:0},[1,0]]
]) {
  const seed = copy(old);
  delete seed.adRerollLeft;
  seed.savedPack.isAdReroll = !!rerolled;
  const game = launch();
  game.app.meta.data.activeRun = Object.assign(seed,fields);
  game.app.resumeSavedRun();
  game.app._saveShopState();
  const next = launch().app;
  next.resumeSavedRun();
  assert.deepEqual([next.run.adShopRerollLeft,next.run.adPackRerollLeft],expected);
  assert.equal(next.run.adRerollLeft,undefined);
}
console.log('PASS reroll migration and reload');
