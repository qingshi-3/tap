// node tools/check-battle-rules.cjs — 使用实战结算与固定手牌，不写本地存档。
'use strict';
const assert = require('node:assert/strict');
const { loadGame, checkDrift } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');
const G = loadGame({ seed: 12 });
const { D, E } = G;
assert.deepEqual(checkDrift().changed, []);
const card = id => D.makeHeroInstance(id);
function setup(ids, held = [], heroId = 'hero_02') {
  const sim = new SimRun(G, { themes: ['discard','poison','frost'], heroId, noAffix:true });
  sim.startNewRun();
  sim.startWaveBattle(1);
  const b = sim.battle;
  b.bossCfg = {...b.bossCfg,traits:[],armor:0,bulwarkPct:0};
  b.intent = {kind:'heavy', cat:'hit', dmg:55};
  b.squadHp = 74;
  b.bossHp = b.bossMaxHp = 9999;
  b.slots = ids.map(id => id ? card(id) : null);
  const hand = held.map(card);
  b.hand = [...b.slots.filter(Boolean), ...hand];
  b.drawPile=[]; b.discardPile=[]; b.exhaustPile=[];
  sim.run.roster = b.hand.slice();
  return { sim, b, hand };
}
function strike({sim,b,hand}) {
  const before = JSON.stringify(b);
  const fc = E.forecast(b,b.slots,hand);
  assert.equal(JSON.stringify(b),before,'预估应保持原手牌、计数与护盾');
  const result = E.executeStrike(b,b.slots,hand,sim.run.roster);
  assert.equal(fc.directDmg,result.directDmg);
  assert.equal(fc.shieldTotal,result.shieldTotal);
  return { fc, result };
}
for(const kind of ['block','break','heal','keep','mountain']){
  const state = setup(['st_scout','st_blade','st_guard']);
  const {sim,b,hand}=state;
  const fx = b.heroPassive.evoFx;
  if(kind==='heal') fx.blockHealPct=.25;
  if(kind==='block') b.intent.dmg=30;
  if(kind==='keep'||kind==='mountain') b.intent={kind:'prep',cat:'prep',dmg:0};
  if(kind==='mountain') fx.mods={...fx.mods,'护盾保留':1};
  E.heroSkillClick(b);
  const {fc,result}=strike(state);
  const casts=result.events.filter(ev=>ev.kind==='aegis_wall');
  assert.equal(casts.length,1);
  assert.equal(casts[0].amount,fc.defTotal);
  assert.equal(b.fightBashUsed,1);
  assert.equal(b.skillArmed,false);
  const events=E.onBossActAndRoundEnd(b,b.slots,hand,b.intent,sim.run.roster);
  assert.equal(fc.retainedShield,b.squadShield);
  if(b.intent.cat==='hit'){
    const impact=events.find(ev=>ev.type==='boss_attack');
    assert.equal(impact.blocked, Math.min(b.intent.dmg,fc.shieldTotal));
    assert.equal(impact.hpLost,fc.incomingLost);
    assert.equal(impact.healed,fc.incomingHealed);
    assert.equal(impact.healed,kind==='heal'?10:0);
    assert.equal(b.squadHp,74-impact.hpLost+impact.healed);
    assert.equal(b.squadShield,0);
  }else{
    const keep=events.find(e=>e.kind==='aegis_ward');
    assert.equal(keep.beforeShield,26);
    assert.equal(keep.keepAll,kind!=='keep');
    assert.equal(keep.shield,kind==='keep'?13:26);
  }
}
{
  const state=setup(['st_blade','u_disc_juggler',null], ['st_guard','st_scout']);
  const { b }=state;
  b.pendingKnives=[{hero:card('st_blade'),shots:2}];
  b.slotMods={hand:['hm_knife']};
  const {result}=strike(state);
  assert.equal(result.events.filter(e=>e.isKnife).length,5,'已蓄2把、后排1把、手末2把');
  assert.equal(b.pendingKnives.length,0);
}
{
  const state=setup(['st_blade','u_sac_glutton','u_sac_imp'],['st_guard','st_blade']);
  const {result}=strike(state);
  assert.ok(!result.events.some(e=>e.type==='sacrifice'),'先吞噬后余4张，应停止献祭');
}
{
  const {b,sim}=setup([null,null,null],['st_guard','st_blade']);
  b.relics=[D.makeRelicInstance(D.RELICS.find(r=>r.id==='r_duo_soulpact'))];
  const cards=b.hand; b.hand=[];
  const result=E.onDiscard(b,cards,[],sim.run.roster);
  E.placeDiscards(b,cards,result);
  assert.equal(b.exhaustPile[0].uid,cards[0].uid);
  assert.equal(b.discardPile[0].uid,cards[1].uid);
  assert.equal(b.exhaustPile.length+b.discardPile.length,2);
}
{
  const {b,sim}=setup([null,null,null],['st_guard','st_blade'],'hero_03');
  b.heroPassive.evoFx.pickDraw=true;
  b.drawPile=[card('st_drummer')];
  E.afterSwap(b,[],new Set(),sim.run.roster);
  assert.equal(b.drawPile.length,0);
  assert.ok(!b.roundClimax,'恰好抽空没有发生洗牌');
  b.roundClimax=1;
  assert.ok(E.afterSwap(b,[],new Set(),sim.run.roster).some(e=>e.kind==='climax'));
}
{
  const {b,hand,sim}=setup(['t_dic_coin',null,null],['u_dic_chaser','u_dic_roulette']);
  const archer=hand[0];
  E.onCardsDrawn(b,[hand[1]],sim.run.roster);
  assert.ok(!Object.keys(archer.fx).some(k=>k.startsWith('@回合.#')),'抽到运势牌不能占用追打次数');
  const result=E.executeStrike(b,b.slots,hand,sim.run.roster);
  assert.ok(result.events.some(e=>e.type==='strike' && e.heroUid===archer.uid));
}
console.log('✓ 克莱尔五种结算、预估、飞刀、吞噬献祭、招魂紫符、洗牌高潮和判定追打通过');

// 演出事件按实际伤害和实际再动者填写。逐项对照预估、事件和战斗状态。
for (const cap of [0, .01]) {
  const state = setup(['st_blade','st_blade','st_guard'], [], 'hero_01');
  const { b } = state;
  b.roundWeak = true;
  b.bossCfg = {...b.bossCfg, bulwarkPct:cap};
  b.bossShield = 17;
  const {fc, result} = strike(state);
  const hits = result.events.filter(e => ['strike','hero_slash'].includes(e.type));
  assert.equal(hits[0].dmg, 60);
  assert.equal(hits.filter(e=>e.type === 'hero_slash').length, 1);
  assert.equal(hits.reduce((s,e)=>s+e.dmg,0), 9999-b.bossHp+17-b.bossShield);
  assert.equal(fc.directDmg,9999-b.bossHp+17-b.bossShield);
  if (cap) assert.equal(fc.directDmg,117,'100 点壁垒上限另计 17 盾');
}
for (const markIdx of [-1,0,2]) {
  const state = setup(['st_blade','c_grand_drummer','st_guard']);
  if (markIdx >= 0) state.b.intent = {kind:'mark',markIdx};
  const { events } = strike(state).result;
  const cast = events.find(e => e.type==='amp_cast');
  const repeats = events.filter(e=>e.type==='strike' && e.isRetrigger);
  assert.deepEqual([...cast.targets], [0,2].filter(i=>i!==markIdx));
  assert.deepEqual([...cast.targets], Array.from(repeats,e=>e.slotIdx));
  assert.ok(events.indexOf(cast) < events.indexOf(repeats[0]));
}
for (const markIdx of [0,1]) {
  const state = setup(['st_blade','st_app_hand','st_guard'], [], 'hero_06');
  state.b.heroPassive.evoFx.echoTrio = true;
  state.b.intent = {kind:'mark',markIdx};
  const ribbon = strike(state).result.events.find(e=>e.kind==='echo_ribbon');
  if (markIdx===1) assert.ok(!ribbon);
  else assert.equal(ribbon.otherIdx,-1);
}
{
  const state = setup(['u_poi_miasma',null,null]);
  state.b.bossPoison = 30;
  const {events} = strike(state).result;
  assert.equal(events.filter(e=>e.type==='poison_detonate').length,1);
  assert.equal(events.filter(e=>e.type==='fx_damage').length,0);
  assert.equal(events.find(e=>e.type==='poison_detonate').dmg,450);
  assert.equal(state.b.bossPoison,20);
}
{
  const state = setup(['st_blade',null,null], [], 'hero_04');
  state.b.gold = 3;
  E.heroSkillClick(state.b);
  const {events} = strike(state).result;
  assert.equal(events.find(e=>e.kind==='goldRain').gold,3);
  assert.equal(events.filter(e=>e.source==='goldRain').length,1);
  const rain = events.find(e=>e.source==='goldRain');
  assert.equal(rain.ignoreShield,true);
  assert.equal(rain.dmg,30);
  assert.equal(state.b.gold,0);
}
{
  const {b,sim} = setup([null,null,null],['st_guard','st_blade'],'hero_03');
  b.heroPassive.evoFx.climaxReplay=true;
  b.roundClimax = 1;
  const discard = () => E.afterSwap(b,[],new Set(),sim.run.roster).find(e=>e.kind==='climax');
  assert.equal(discard().encore,true);
  assert.equal(discard().encore,false);
}
{
  const state = setup(['st_blade',null,null], [], 'hero_07');
  const {b,sim,hand}=state;
  b.intent = {kind:'prep',cat:'prep',dmg:0};
  b.bossPoison = 12;
  b.heroPassive.evoFx.poisonFloor = 10;
  b.heroPassive.evoFx.poisonTemper = .03;
  b.bossCfg = {...b.bossCfg,bulwarkPct:.01};
  const {fc}=strike(state);
  const tick=E.onBossActAndRoundEnd(b,b.slots,hand,b.intent,sim.run.roster).find(e=>e.type==='poison_tick');
  assert.equal(tick.dmg,fc.poisonEndDmg);
  assert.equal(fc.directDmg+tick.dmg,100);
  assert.equal(tick.rootStacks,10);
  assert.equal(tick.temperAtk,2);
}
console.log('✓ 追斩、破绽、壁垒、双侧再动、点名回声、毒爆、金币雨、满堂彩、毒根及淬炼与实际结算一致');
for(const [hero,id,hit] of [['hero_01','st_blade','strike'],['hero_04','st_blade','fx_damage'],['hero_07','u_poi_miasma','poison_detonate']]) {
  const state=setup([id,null,null],[],hero);
  const b=state.b;
  Object.assign(b,{intent:{kind:'charge',cat:'prep',dmg:0},bossCharging:true,
    bossBreakProgress:0,bossBreakThreshold:30,bossPoison:30,gold:3});
  if (hero==='hero_04') {
    b.heroPassive.evoFx.rainBreak=true;
    E.heroSkillClick(b);
  }
  const {fc,result}=strike(state);
  assert.equal(fc.willBreak,true);
  assert.equal(result.willBreak,true);
  const index=result.events.findIndex(e=>e.type==='boss_break');
  assert.equal(result.events[index-1].type,hit);
  if (hero==='hero_07') assert.equal(result.events[index-1].poisonAfter,15);
}
console.log('✓ 普攻、金币雨、消耗毒层引爆都在伤害之后播放破招');
// 实际的 v2 蓄力 → 蓄力斩意图。由实战 prepareBossIntent 生成，保留比例削减。
for (const evolved of [false,true]) {
  const state=setup(['st_blade',null,null],[],'hero_04');
  const {sim,b}=state;
  b.bossCfg={...b.bossCfg,heavyDmg:80,cycle:['charge','chargehit']};
  b.bossBreakThreshold=2800;
  b.bossMaxHp=b.bossHp=10000;
  b.wave=b.chapter=8;
  b.gold=8;
  b.heroPassive.evoFx.rainBreak=evolved;
  sim.prepareBossIntent();
  assert.equal(b.intent.kind,'charge');
  assert.equal(b.bossCharging,false);
  E.heroSkillClick(b);
  const {fc,result}=strike(state);
  assert.equal(fc.directDmg,4040);
  assert.equal(fc.willBreak,evolved);
  assert.equal(result.willBreak,evolved);
  assert.equal(fc.chargeLeft,evolved ? 0 : 2760);
  assert.equal(b.bossStunned,false);
  const breaks=result.events.filter(e=>e.type==='boss_break');
  assert.equal(breaks.length,Number(evolved));
  if(evolved) assert.equal(breaks[0].chargeOnly,true);
  b.round=2;
  sim.prepareBossIntent();
  assert.equal(b.intent.kind,'chargehit');
  assert.equal(b.intent.dmg===0,evolved);
}
{
  const state=setup(['st_blade','c_grand_drummer','st_guard'],[],'hero_06');
  const {events}=strike(state).result;
  const at=events.findIndex(e=>e.kind==='echo_ribbon');
  assert.ok(at>0);
  assert.equal(events[at+1].type,'amp_cast');
  assert.deepEqual([...events[at+1].targets],[0,2]);
  assert.equal(events.filter(e=>e.type==='amp_cast').length,2);
}
for (const cap of [0, 0.0001]) {
  const state=setup(['u_bld_count',null,null]);
  const {b}=state;
  b.roundWeak=true;
  b.squadHp=50;
  b.bossCfg={...b.bossCfg,bulwarkPct:cap};
  const {result}=strike(state);
  assert.equal(result.directDmg,cap ? 1 : 125);
  assert.equal(b.squadHp,cap ? 58 : 61);
}
console.log('✓ 实战意图下金雨破阵、回声传到双侧再动、红魔猿按实际伤害回血');

// 刻位铁壁在出手前生效，角色自带同类兵纹时优先使用自己的。
for(const own of [false,true]){
  const state=setup(['st_scout','st_blade','st_guard'],[],'hero_08');
  const {b}=state;
  b.slotRunes=[{w:'w_poison'},{w:'w_iron',s:'s_frenzy'},{w:'w_iron'}];
  if(own)b.slots[1].weaponRune='w_iron';
  const {result}=strike(state);
  const gains=result.events.filter(e=>e.type==='shield_gain' && e.runeGuard);
  assert.deepEqual(Array.from(gains,e=>e.slotIdx),own?[2]:[1,2]);
  for(const g of gains){
    assert.equal(g.runeDual,g.slotIdx===1);
    const hit=result.events.find(e=>e.type==='strike' && e.slotIdx===g.slotIdx);
    assert(hit.runeGuard && result.events.indexOf(g)<result.events.indexOf(hit));
  }
}
console.log('✓ 塞拉铁壁按战位展示，双纹、自带同类兵纹与预估一致');
