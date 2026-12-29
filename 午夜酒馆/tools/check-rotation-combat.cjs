'use strict';
// node tools/check-rotation-combat.cjs — independent in-memory production combat tests.
const assert = require('node:assert/strict');
const { loadGame } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');
const G = loadGame({seed: 1709});
const { D, E, FX } = G;
const ada = G.META.HERO_EVOLUTIONS.hero_09;
const blade = 'st_blade';
const make = id => id && Object.assign(D.makeHeroInstance(id), {atk: 100});
let plays = 0;

function setup(keys, {heroId = 'hero_09', stage = 'B', rotation = 0,
  slots = [null, blade, null], held = 0} = {}) {
  const sim = new SimRun(G, {heroId, themes: ['hand', 'dice', 'blood'], noAffix: true});
  sim.startNewRun();
  const r = sim.run;
  if (heroId === 'hero_09' && stage !== 'base') {
    r.heroEvolutions = [ada.w3];
    if (stage !== 'II') r.heroEvolutions.push(ada.w6.find(e => e.route === stage));
  }
  r.rotationIdx = rotation;
  r.relics = keys.map(key => {
    const tpl = D.RELICS.find(t => t.id === 'r_' + key);
    assert(tpl, key);
    return D.makeRelicInstance(tpl);
  });
  sim.startWaveBattle(1, 'boss');
  const b = sim.battle;
  const hand = Array.from({length: held}, () => make(blade));
  Object.assign(b, {
    bossCfg: {...b.bossCfg, traits: [], armor: 0, bulwarkPct: 0, heavyDmg: 20, hitMult: 1},
    bossMaxHp: 1e8, bossHp: 1e8, bossShield: 0,
    squadMaxHp: 100, squadHp: 100, squadShield: 0, gold: 25,
    slots: slots.map(make), drawPile: [], discardPile: [], exhaustPile: [],
    intent: {kind: 'heavy', cat: 'hit', dmg: 20}
  });
  b.hand = [...b.slots.filter(Boolean), ...hand];
  r.roster = b.hand.slice();

  function play() {
    const before = JSON.stringify([b, r.roster]);
    const forecast = E.forecast(b, b.slots, hand);
    assert.equal(JSON.stringify([b, r.roster]), before, '预估改变了战斗状态或成长值');
    const result = E.executeStrike(b, b.slots, hand, r.roster);
    assert.equal(result.directDmg, forecast.directDmg, '预估伤害与实际出手不一致');
    assert.equal(result.shieldTotal, forecast.shieldTotal, '预估护盾与实际出手不一致');
    const hits = Array.from(result.events).filter(e => e.type === 'strike');
    assert.equal(result.directDmg, hits.reduce((sum, e) => sum + e.dmg, 0));
    for (const hit of hits) {
      const last = hit.relicSteps.at(-1);
      if (last) assert.equal(last.afterMult, hit.finalMult, '战报末步与实际倍率不一致');
    }
    plays++;
    return hits;
  }
  function next() {
    E.onBossActAndRoundEnd(b, b.slots, hand, b.intent, r.roster);
    b.round++;
    E.onRoundStart(b, r.roster);
  }
  const count = (i, key) => FX.getCounter(FX.ownerFromRelic(b.relics[i], i), key, b);
  return {b, play, next, count};
}

const damage = hits => hits.map(h => h.dmg);
const multipliers = hit => Array.from(hit.relicSteps, x => x.mult);

// 非艾达、基础轮值、鉴宝。满阵时藏锋王牌扇始终不生效。
assert.deepEqual(damage(setup(['hnd_mult', 'solo_drum'], {heroId: 'hero_02'}).play()), [240, 240]);
{
  const {b, play} = setup(['hnd_mult'], {stage: 'base'});
  assert.equal(E.heroSkillInfo(b).title, '轮值 2次');
  assert.deepEqual(multipliers(play()[0]), [2.4, 2]);
}
assert.deepEqual(multipliers(setup(['hnd_mult'], {stage: 'II'}).play()[0]), [2.4, 2, 2]);
assert.deepEqual(damage(setup(['hnd_mult'], {slots: [blade, blade, blade]}).play()), [100, 100, 100]);

{
  const {b, play, next} = setup(['hnd_mult', 'solo_drum']);
  assert.equal(E.heroSkillInfo(b).title, '双轮值 3次');
  assert.match(E.heroSkillInfo(b).sub, /藏锋王牌扇.*独奏战鼓/);
  const hits = play();
  assert.deepEqual(damage(hits), [960, 960, 960, 960]);
  assert.deepEqual(multipliers(hits[0]), [2.4, 2, 2]);
  assert.deepEqual(Array.from(hits[0].relicSteps, x => x.afterMult), [2.4, 4.8, 9.6]);
  assert.deepEqual(Array.from(hits[0].relicSteps, x => x.label),
    ['×2.4 藏锋王牌扇', '×2 藏锋王牌扇', '×2 藏锋王牌扇']);
  assert.equal(b.squadShield - b.roundDefTotal, 35);
  next();
  E.heroSkillClick(b);  // 轮值最后一格，不回绕到首格
  assert.equal(E.heroSkillInfo(b).title, '轮值 3次');
  assert.deepEqual(damage(play()), [240, 240, 240, 240]);
  assert.equal(b.squadShield - b.roundDefTotal, 35);
}

// 典藏两件同名秘宝独立结算，双镜复制原倍率一次。
{
  const {b, play} = setup(['hnd_mult', 'hnd_mult'], {stage: 'A'});
  assert(b.heroPassive.evoFx.allowDupRelics);
  const [hit] = play();
  assert.deepEqual(multipliers(hit), [2.4, 2, 2, 2.4]);
  assert.equal(hit.dmg, 2304);
  assert.notEqual(b.relics[0].uid, b.relics[1].uid);
}
{
  const {b, play} = setup(['copy_right', 'hnd_mult', 'solo_drum'], {rotation: 1});
  const hits = play();
  assert.deepEqual(damage(hits), [2304, 2304, 2304, 2304]);
  assert.deepEqual(multipliers(hits[0]), [2.4, 2.4, 2, 2]);
  assert.equal(hits[0].relicSteps[0].relicUid, b.relics[0].uid);
}

// 实际触发一次致命、一次厄运必中，验证另外两条倍率以及单位自身 ×3。
{
  const {b, play, next} = setup(['bld_immortal']);
  b.squadHp = 1;
  assert.deepEqual(damage(play()), [100]);
  next();
  assert.equal(b.squadHp, 1);
  const [hit] = play();
  assert.deepEqual(multipliers(hit), [3, 2, 2]);
  assert.equal(hit.dmg, 1200);
  next();
  assert.equal(b.squadHp, 0, '不灭血十字每场只能锁血一次');
}
{
  const {b, play} = setup(['dic_jackpot'], {slots: [null, 'u_dic_highroller', null]});
  b.waveBadLuck = E.badLuckThresholdOf(b);
  b.waveGambleWins = 1;
  const [hit] = play();
  assert.equal(hit.baseMult, 3);
  assert.deepEqual(multipliers(hit), [2.2, 2, 2]);
  assert.equal(hit.dmg, 2640);
}

// 普通加攻与百分比增伤保留叠加，限次仍共享。混合时战报应含之前的增伤。
assert.deepEqual(damage(setup(['gold_chip']).play()), [400]);
assert.deepEqual(damage(setup(['rest_banner', 'hnd_mult']).play()), [1440]);
{
  const {b, play, count} = setup(['spend_scale']);
  E.onShopSpend(b.relics, b.hand, 12);
  assert.equal(count(0, '花费'), 2);
  assert.equal(count(0, '攻'), 8);
  assert.deepEqual(damage(play()), [124]);
}

// 真实再动 3 次，每次记录 10%，三倍轮值时每击递增 30%。
{
  const {b, play, next, count} = setup(['retrig_scale', 'solo_drum']);
  assert.deepEqual(damage(play()), [100, 130, 160, 190]);
  assert.equal(count(0, '波.倍'), 0.3);
  next();
  E.heroSkillClick(b);
  assert.deepEqual(damage(play()), [130, 140, 150, 160]);
  assert.equal(count(0, '波.倍'), 0.6);
}
{
  const {b, play, next, count} = setup(['wave_scale', 'gold_chip']);
  b.gold = 0;
  E.onWaveClear(b.relics, b, b.hand);
  assert.equal(count(0, '倍'), 0.24);
  assert.deepEqual(damage(play()), [172]);
  next();
  E.heroSkillClick(b);
  assert.deepEqual(damage(play()), [124]);
}
{
  const {b, play, count} = setup(['wave_scale', 'wave_scale'], {stage: 'A'});
  E.onWaveClear(b.relics, b, b.hand);
  assert.equal(count(0, '倍'), 0.24);
  assert.equal(count(1, '倍'), 0.24);
  assert.deepEqual(damage(play()), [196]);
}
{
  const {play, next, count} = setup(['hnd_scale'], {held: 4});
  assert.deepEqual(damage(play()), [100]);
  assert.equal(count(0, '攻'), 1.5);
  next();
  assert.deepEqual(damage(play()), [103]);
  assert.equal(count(0, '攻'), 3);
  next();
  assert.deepEqual(damage(play()), [109]);
}
{
  const {play, count} = setup(['frz_scale'], {slots: ['t_frz_shard', blade, null]});
  const hits = play();
  assert.equal(count(0, '波.攻'), 2);
  assert.equal(hits[1].finalBaseAtk, 106);
}
{
  const {play, count} = setup(['bld_beat'], {slots: ['t_bld_bridge', blade, null]});
  const hits = play();
  assert.equal(count(0, '手.扣'), 1);
  assert.equal(hits[1].dmg, 145);
}
console.log('PASS 艾达轮值，直接倍率、五件成长、限次、复制、切换、预估和战报，共 ' + plays + ' 手');
