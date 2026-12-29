// node tools/check-frost-rework.cjs
// 只用实战模板和结算引擎，分别检查真伤、常规出手、再动和冰封跨回合的边界。
'use strict';
const assert = require('node:assert/strict');
const { loadGame } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');
const game = loadGame({ seed: 123 });
const { D, E, META } = game;
const star = 'r_frz_nova';
const witch = 'u_frz_avalanche';
const chisel = 'u_frz_chisel';
const tree = 't_frz_shard';
const card = id => D.makeHeroInstance(id);

function setup({ relics = [star], heroId = 'hero_03', evolutions = [], hp = 100000, frost = 8, shield = 0 } = {}) {
  game.reseed(123);
  const sim = new SimRun(game, { heroId, themes: ['frost', 'discard', 'poison'], forceRelics: relics });
  sim.startNewRun();
  sim.run.heroEvolutions = evolutions;
  sim.startWaveBattle(1, 'boss');
  const b = sim.battle;
  b.bossCfg = { ...b.bossCfg, traits: [], armor: 0, bulwarkPct: 0 };
  Object.assign(b, { bossMaxHp:hp, bossHp:hp, bossFrost:frost, bossShield:shield, rotationIdx:0,
    drawPile:[], discardPile:[], exhaustPile:[], intent:{ kind:'heavy', cat:'hit', dmg:55 } });
  return b;
}

function strike(b, slots, held = []) {
  b.slots = slots;
  b.hand = [...slots.filter(Boolean), ...held];
  const before = JSON.stringify(b);
  const preview = E.forecast(b, slots, held);
  assert.equal(JSON.stringify(b), before, '预估改动了战斗状态');
  const result = E.executeStrike(b, slots, held, b.hand);
  for (const k of ['directDmg', 'enemySkip', 'incomingDmg']) {
    assert.equal(result[k], preview[k], '预估和结算不一致 ' + k);
  }
  const hits = Array.from(result.events).filter(e => e.type === 'strike');
  return { hits, dmg:hits.map(e => e.dmg), extra:Array.from(result.events).filter(e => e.type === 'fx_damage') };
}

// 无冻结时两件都不触发。按位出手时，冻结之前的普通攻击也不会追溯加成。
{
  const b = setup({ frost:0 });
  const row = [chisel, tree, tree].map(card);
  const { dmg, extra } = strike(b, row, [card(witch)]);
  assert.deepEqual(dmg, row.map(h => h.atk));
  assert.equal(extra.length, 0);
  assert(!b.bossFrozen);
}

// 第三位才触发冻结，本击即受八芒星加成。护盾只吸收普通攻击。
for (const hp of [100000, 1000000]) {
  for (const resonance of [false, true]) {
    const b = setup({ hp, frost:0, shield:2000 });
    const w = card(witch);
    if (resonance) D.equipInscriptionOnHero(w, 's_resonance');
    w.atk += 66;
    const row = [tree, tree, chisel].map(card);
    const { dmg, extra } = strike(b, row, [w]);
    assert.equal(b.waveFreezeCount, 1);
    assert.deepEqual(dmg, [row[0].atk, row[1].atk, row[2].atk * 2]);
    assert.equal(2000 - b.bossShield, dmg.reduce((a, v) => a + v, 0));
    assert.equal(extra.length, resonance ? 2 : 1);
    assert(extra.every(e => e.dmg === w.atk * 4 && e.ignoreShield));
    assert.equal(hp - b.bossHp, w.atk * 4 * extra.length);
  }
}

// 女巫在场同样能触发。八芒星与双棱霜晶分别覆盖常规出手和再动。
for (const retrigBonus of [false, true]) {
  const relics = [star, 'r_first_encore'];
  if (retrigBonus) relics.push('r_frz_retrig');
  const b = setup({ relics });
  const row = [chisel, witch, tree].map(card);
  const { hits, dmg, extra } = strike(b, row);
  assert.deepEqual(hits.map(e => e.isRetrigger), [false,true,false,false]);
  assert.deepEqual(dmg, [row[0].atk * 2, Math.round(row[0].atk * (retrigBonus ? 1.7 : 1)), row[1].atk * 2, row[2].atk * 2]);
  assert.deepEqual(extra.map(e => e.dmg), [row[1].atk * 4]);
}

// 飞刀的第一刀未标记为再动，也须排除。被队友提前叫出的再动不占用常规首击。
{
  const knife = [chisel, 'u_disc_juggler', tree].map(card);
  const a = strike(setup(), knife);
  assert(a.hits[2].isKnife && !a.hits[2].isRetrigger);
  assert.equal(a.dmg[1], knife[1].atk * 2);
  assert.equal(a.dmg[2], knife[1].atk);
  const echo = [chisel, 'u_core_echo', tree].map(card);
  const b = strike(setup(), echo);
  assert.deepEqual(b.hits.slice(2).map(e => [e.slotIdx, e.isRetrigger, e.dmg]), [
    [2, true, echo[2].atk], [2, false, echo[2].atk * 2]
  ]);
}

// 冻结跳过当次敌方行动，下一手仍有增伤。解冻时不会再打一次女巫真伤。
{
  const b = setup();
  const row = [chisel, tree, tree].map(card);
  const held = [card(witch)];
  assert.equal(strike(b, row, held).extra.length, 1);
  const end = () => {
    const events = E.onBossActAndRoundEnd(b, b.slots, held, b.intent, b.hand);
    b.round++;
    E.onRoundStart(b, b.hand);
    return events;
  };
  assert(end().some(e => e.type === 'frozen_skip'));
  assert(b.bossFrozen);
  const second = strike(b, row, held);
  assert.deepEqual(second.dmg, row.map(h => 2 * h.atk));
  assert.equal(second.extra.length, 0);
  assert(end().some(e => e.type === 'shatter'));
  assert(!b.bossFrozen);
  const last = [tree, tree, tree].map(card);
  assert.deepEqual(strike(b, last, held).dmg, last.map(h => h.atk));
}

// 轮值给选中秘宝额外的加算次数。鉴宝和典藏的仿品不会令倍率连乘。
{
  const cfg = META.HERO_EVOLUTIONS.hero_09;
  for (const [evolutions, copies, multiplier] of [
    [[], 1, 3], [[cfg.w3], 1, 4], [[cfg.w3, cfg.w6[0]], 3, 6]
  ]) {
    const b = setup({ heroId:'hero_09', evolutions, relics:Array(copies).fill(star) });
    const row = [chisel, tree, tree].map(card);
    const { dmg, extra } = strike(b, row);
    assert.deepEqual(dmg, row.map(h => h.atk * multiplier));
    assert.equal(extra.length, 0);
  }
}
console.log('PASS 冰环霜女巫、极冬八芒星、共鸣印、再动、轮值、跨回合和预估');
