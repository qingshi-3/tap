// node tools/check-battle-attack-display.cjs — 固定手牌，核对战斗显示、伤害预估和实战出手。
'use strict';
const assert = require('node:assert/strict');
const { loadGame } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');
const game = loadGame({ seed: 12 });
const { D, E } = game;
const card = id => D.makeHeroInstance(id);

function setup(ids, draws = 2, heroId = 'hero_02') {
  const sim = new SimRun(game, { themes: ['discard', 'poison', 'frost'], heroId, noAffix: true });
  sim.startNewRun();
  sim.startWaveBattle(1);
  const b = sim.battle;
  b.bossCfg = { ...b.bossCfg, traits: [], armor: 0, bulwarkPct: 0 };
  b.bossHp = b.bossMaxHp = 9999;
  b.hand = ids.map(card);
  b.handLimit = b.hand.length;
  b.drawPile = Array.from({ length: draws }, () => card('st_guard'));
  b.discardPile = [];
  b.exhaustPile = [];
  sim.run.roster = b.hand.concat(b.drawPile);
  return { sim, b, cards: b.hand.slice() };
}

function display(b, hero, expected) {
  const before = JSON.stringify([b, hero]);
  for (let i = 0; i < 2; i++) assert.equal(E.battleAttack(hero, b), expected, hero.shortName);
  assert.equal(JSON.stringify([b, hero]), before, '反复读取战斗攻击应保持原始战斗与队员数据');
}

function strike(sim, slots, expectedHits) {
  const b = sim.battle;
  b.slots = slots;
  const kept = sim.getRemainingHand();
  const before = JSON.stringify(b);
  const fc = E.forecast(b, slots, kept);
  assert.equal(JSON.stringify(b), before, '预估不应提前叠加攻击');
  const res = E.executeStrike(b, slots, kept, sim.run.roster);
  assert.equal(fc.directDmg, res.directDmg);
  assert.deepEqual(Array.from(res.events.filter(e => e.type === 'strike'), e => e.dmg), expectedHits);
  return res.events;
}

{
  const { sim, b, cards: [blade, out, boar] } = setup(['st_blade', 'u_disc_herald', 'u_disc_herald']);
  display(b, blade, 40);
  sim.discard([out.uid]);
  display(b, blade, 50);
  display(b, b.hand.at(-1), 40); // 新抽到的盾卫也吃到本场 +10。
  display(b, card('curse_hex'), 0);
  display(b, card('curse_ascension'), 0);
  const events = strike(sim, [boar, blade, null], [52, 58]);
  assert.equal(events.find(e => e.type === 'team_atk' && e.scope === 'round').amount, 8);
  display(b, blade, 58);
  b.round++;
  sim.beginRound();
  display(b, blade, 50);
  assert.equal(blade.atk, 40);
}

{
  const { sim, b, cards: [blade, fist, fan] } = setup(['st_blade', 'u_disc_gambit', 't_disc_sharp']);
  b.hand = [blade];
  const out = [fist, fan];
  const result = E.onDiscard(b, out, b.hand, sim.run.roster);
  E.placeDiscards(b, out, result);
  for (const [type, target, gain] of [['hand_grow', blade, 15], ['hero_grow', fan, 12]]) {
    const event = result.events.find(e => e.type === type && e.heroUid === target.uid);
    assert.equal(event.name, target.shortName);
    assert.equal(event.amount, gain);
  }
  assert.equal(blade.atk, 55, '赤肤拳魔给留手剑客永久 +15');
  assert.equal(b.discardPile.find(h => h.uid === fan.uid).atk, 50, '金轮扇影客被弃后自身永久 +12');
  assert.equal(b.fightTeamAtkBonus, 13);
  display(b, blade, 68);
  strike(sim, [blade, null, null], [68]);
  sim.startWaveBattle(2);
  display(sim.battle, sim.run.roster.find(h => h.uid === blade.uid), 55);
  display(sim.battle, sim.run.roster.find(h => h.uid === fan.uid), 50);
}

{
  const { sim, b, cards: [blade, boar, spare] } = setup(['st_blade', 'u_disc_herald', 'st_blade'], 1, 'hero_03');
  sim.discard([boar.uid]);
  assert.equal(b.roundClimax, 0, '刚好抽空时尚未洗牌');
  display(b, blade, 50);
  sim.discard([spare.uid]);
  assert.equal(b.roundClimax, 1);
  display(b, blade, 69); // 本场 +10，莱拉本回合 +(34 + 40) × 25% 四舍五入。
  strike(sim, [blade, null, null], [69]);
  b.round++;
  sim.beginRound();
  display(b, blade, 50);
}

{
  const { sim, b, cards: [blade, boar, apprentice] } = setup(['st_blade', 'u_disc_herald', 'st_app_discard']);
  sim.discard([boar.uid, apprentice.uid]);
  assert.equal(E.teamDamagePct(b), 7);
  display(b, blade, 50);
  strike(sim, [blade, null, null], [54]); // +7% 增伤只在伤害结算时应用。
}

{
  const { sim, b, cards: [blade] } = setup(['st_blade']);
  blade.fightAtkPenalty = 5;
  b.nextRoundTeamAtk = 12;
  display(b, blade, 35);
  b.round++;
  sim.beginRound();
  display(b, blade, 47);
  strike(sim, [blade, null, null], [47]);
  b.round++;
  sim.beginRound();
  display(b, blade, 35);
}

for (const mirror of [false, true]) {
  const { sim, b, cards:[lead, next, held] } = setup(['st_blade','st_blade','st_blade']);
  lead.soulSeal = 's_vanguard';
  b.slotMods.slot1 = ['sm_rally'];
  if (mirror) b.intent = {kind:'mirror', cat:'slot'};
  const events = strike(sim, mirror ? [null,next,lead] : [lead,next,null], [40,81]);
  assert.deepEqual(Array.from(events.filter(e=>e.scope==='slots'), e=>e.slots[1]),[16,41]);
  display(b, lead, 40);
  display(b, next, 81);
  display(b, held, 40);
  b.round++;
  sim.beginRound();
  display(b, next, 40);
}

console.log('✓ 战斗攻击显示与实战一致：固定加攻、永久成长、回合与场次重置、莱拉洗牌、诅咒与百分比增伤');
