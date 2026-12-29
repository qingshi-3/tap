// node tools/check-turn-choices.cjs，正式战斗数据，完全在内存中运行。
'use strict';
const assert = require('node:assert/strict');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const G = loadGame({seed: 1212});
const {D,E} = G;
const unit = id => D.makeHeroInstance(id);
function battle(cards, relics = []) {
  const s = new SimRun(G, {themes:['discard','frost','poison'],heroId:'hero_01'});
  s.startNewRun();
  s.startWaveBattle(1);
  const b = s.battle;
  b.hand = cards.map(unit);
  b.slots = [b.hand[0], null, null];
  b.relics = relics.map(id => D.makeRelicInstance(D.RELICS.find(r => r.id === id)));
  b.bossCfg.traits = [];
  return b;
}
const ids = list => Array.from(list,h=>h.uid);
const slots = b => new Set(ids(b.slots.filter(Boolean)));
function compare(b, cards) {
  const picks = new Set(ids(cards));
  const before = JSON.stringify(b);
  const pv = E.forecastDiscard(b,picks);
  assert(pv);
  assert.deepEqual(E.forecastDiscard(b,picks),pv);
  assert.equal(JSON.stringify(b),before);
  const old = JSON.parse(before);
  const discarded = b.hand.filter(h=>picks.has(h.uid));
  b.hand = b.hand.filter(h=>!picks.has(h.uid));
  b.discardsLeft--;
  const out = E.onDiscard(b, discarded, b.hand.filter(h=>!slots(b).has(h.uid)));
  const diff = key => (b[key]||0)-(old[key]||0);
  for (const [key,prop] of Object.entries({bossPoison:'poison',bossFrost:'frost',fightTeamAtkBonus:'teamAtk',roundTeamAtkBonus:'roundAtk',squadShield:'shield'}))
    assert.equal(pv[prop],diff(key),key);
  assert.equal(pv.teamPct,Math.round(diff('fightTeamPct')*100));
  assert.equal(pv.roundPct,Math.round(diff('roundTeamPct')*100));
  assert.equal(pv.exhausted,out.exhaustedUids.length);
  assert.equal(pv.knives,b.pendingKnives.reduce((s,k)=>s+k.shots,0));
  return pv;
}
{
  const b = battle(['st_blade','u_frz_warden','u_poi_plaguerat','u_disc_shieldtoss','u_disc_juggler']);
  const pv = compare(b,b.hand.slice(1).reverse());
  assert.deepEqual([pv.frost,pv.poison,pv.shield,pv.knives],[8,8,24,2]);
}
{
  const b = battle(['st_blade','tok_soul'], ['r_duo_soulpact']);
  assert.equal(compare(b,[b.hand[1]]).roundPct,15);
}
{
  const b = battle(['st_blade','st_app_discard','t_disc_sharp','u_disc_gambit','st_scout']);
  const pv = compare(b,b.hand.slice(1,4));
  assert.equal(pv.teamPct,7);
  assert.equal(pv.growth.length,2);
}
{
  const b = battle(['st_blade','st_guard','st_drummer','st_scout','u_hnd_bard','u_frz_wisp','st_app_discard']);
  assert.equal(E.sparePicks(b).length,4);
  b.hand[1].unitMods = ['uu_hand'];
  b.hand[2].soulSeal = 's_temper';
  b.slots[0].sacTargetUid = b.hand[3].uid;
  assert.deepEqual(ids(E.sparePicks(b)),[b.hand[6].uid]);
  b.discardSealed = true;
  assert.equal(E.sparePicks(b).length,0);
  assert.equal(E.forecastDiscard(b,new Set(ids(b.hand.slice(-1)))),null);
  b.discardSealed = false;
  b.discardsLeft = 0;
  assert.equal(E.sparePicks(b).length,0);
}
{
  const b = battle(['t_dic_coin','st_blade','st_guard'],['r_dic_bridge']);
  b.waveBadLuck = 99;
  G.reseed(928);
  const expected = G.random();
  G.reseed(928);
  E.forecast(b,b.slots,b.hand.slice(1),{luck:'win'});
  assert.equal(G.random(),expected,'奇运预览不消耗随机数');
}
assert.equal(D.interestOf(10,{},false).amount,2);
assert.equal(D.interestOf(9,{},false).amount,1);
assert.equal(D.interestOf(38,{},true).amount,7);
assert.equal(D.interestOf(38,{},false).amount,5);
console.log('换牌预估和实战、留手保护、祭品、禁换、奇运随机序列、利息通过');
