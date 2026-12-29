'use strict';

// node --test sim/test-viola-rain.cjs
const test = require('node:test');
const assert = require('node:assert/strict');
const { loadGame } = require('./lib/loadGame');
const { SimRun } = require('./lib/flow');
const G = loadGame({ seed: 101 });
const { D, E, META } = G;
const evo = META.HERO_EVOLUTIONS.hero_04;

function encounter({ level, gold = 40, route, chapter = 8 } = {}) {
  G.reseed(101);
  const sim = new SimRun(G, { heroId: 'hero_04', themes: ['frost', 'hand', 'poison'] });
  sim.startNewRun();
  if (level !== undefined) sim.run.rainLevel = level;
  if (route) sim.run.heroEvolutions = [evo.w3, evo.w6.find(e => e.route === route)];
  sim.run.gold = gold;
  sim.startWaveBattle(chapter, 'boss');
  const b = sim.battle;
  // Remove boss-specific damage modifiers. Full deployment disables lone wolf's empty-slot bonus.
  b.bossCfg = { ...b.bossCfg, traits: [], armor: 0, bulwarkPct: 0 };
  b.intent = { kind: 'prep' };
  b.bossMaxHp = b.bossHp = 100000;
  const slots = Array.from({ length: 3 }, () => Object.assign(D.makeHeroInstance('c_lone_wolf'), { atk: 100 }));
  D.equipInscriptionOnHero(slots[0], 's_double');
  return { b, slots, cast: () => E.executeStrike(b, slots, [], slots) };
}

test('投资四级、三档投入、各章节基础伤害，无尽不随敌人血量放大', () => {
  const base = [10, 15, 20, 30, 50, 120, 250, 500];
  for (const [level, cost, bonus, pct] of [[0, 5, 0, 0], [1, 8, 20, 2], [2, 12, 40, 5], [3, 0, 60, 8]]) {
    const inv = E.rainInvestment(level);
    assert.deepEqual([inv.cost, inv.bonus, inv.pct], [cost, bonus, pct]);
    for (const [index, value] of base.entries()) {
      const { b } = encounter({ level, chapter: index + 1 });
      assert.equal(b.rainLevel, level);
      for (const choice of [4, 8, 12]) {
        const { gold, dmg, pct: total } = E.goldRainInfo(b, choice);
        assert.deepEqual([gold, dmg, total], [choice, choice * value * (100 + bonus) / 100, choice * pct]);
      }
      if (index === 7) {
        b.bossMaxHp = b.bossHp = 50000000;
        assert.equal(E.goldRainInfo(b, 12).dmg, 6000 * (100 + bonus) / 100);
      }
    }
  }
});

test('预选、改档、取消和反复预览不扣款，实战仅各阵位首击加算，直伤穿盾', () => {
  const { b, slots, cast } = encounter({ level: 3 });
  b.roundTeamPct = 0.25;
  b.bossShield = 1000;
  E.heroSkillClick(b, 4);
  assert.equal(E.heroSkillInfo(b).gold, 4);
  E.heroSkillClick(b, 8);
  assert.equal(E.heroSkillInfo(b).gold, 8);
  E.heroSkillClick(b, 0);
  assert.equal(E.heroSkillInfo(b).armed, false);
  assert.equal(E.forecast(b, slots, []).directDmg, 500);
  E.heroSkillClick(b, 12);
  const info = E.heroSkillInfo(b);
  assert.deepEqual([info.gold, info.dmg, info.pct], [12, 9600, 96]);
  const total = 9600 + 221 * 3 + 125;
  for (let i = 0; i < 2; i++) assert.equal(E.forecast(b, slots, []).directDmg, total);
  assert.deepEqual([b.gold, b.bossHp, b.bossShield, b.fightRainSpent || 0, b.skillArmed], [40, 100000, 1000, 0, true]);
  const result = cast();
  assert.equal(result.directDmg, total);
  const strikes = Array.from(result.events).filter(e => e.type === 'strike');
  assert.deepEqual(strikes.map(e => e.dmg), [221, 125, 221, 221]);
  assert.deepEqual([b.gold, b.bossHp, b.bossShield, b.fightRainSpent], [28, 90400, 212, 12]);
  E.heroSkillClick(b, 4);
  assert.equal(E.heroSkillInfo(b).enabled, false);
  assert.equal(b.skillArmed, false);
  b.round++;
  E.onRoundStart(b, slots);
  assert.equal(E.heroSkillInfo(b).enabled, true);
  assert.equal(cast().directDmg, 400);
  assert.equal(E.onWaveClear([], b, slots), 0);
});

test('资金不足只按实际支出计伤，借贷不低于负 10 金', () => {
  for (const [route, balance, spent] of [['A', 3, 3], ['B', 2, 12], ['B', -7, 3], ['B', -10, 0]]) {
    const { b, cast } = encounter({ level: 3, route, gold: balance });
    const quote = E.goldRainInfo(b, 12);
    assert.deepEqual([quote.gold, quote.dmg, quote.pct], [spent, 800 * spent, 8 * spent]);
    E.heroSkillClick(b, 12);
    assert.equal(cast().directDmg, 400 + spent * (800 + 3 * 8));
    assert.deepEqual([b.gold, b.fightRainSpent || 0], [balance - spent, spent]);
  }
});

test('旧档缺少投资字段时按零级结算，旧版复利也使用新上限', () => {
  const { b, cast } = encounter();
  assert.equal(D.interestOf(500, b.heroPassive).amount, 5);
  E.heroSkillClick(b, 8);
  assert.equal(cast().directDmg, 4400);
  const legacy = { id: 'evo_h04_w6', tier: 3, kind: 'exclusive', route: 'A', fx: { noInterestCap: true } };
  const oldHero = META.buildEffectiveHero(G.HEROES.find(h => h.id === 'hero_04'), [evo.w3, legacy]);
  for (const hero of [oldHero, encounter({ route: 'A' }).b.heroPassive]) {
    assert.equal(D.interestOf(500, hero).amount, 8);
    assert.equal(D.interestOf(500, hero, true).amount, 10);
  }
});

test('选档后换牌产金不多扣，重新选档才提高支出', () => {
  const { b, cast } = encounter({ level: 3, gold: 6 });
  E.heroSkillClick(b, 8);
  assert.equal(E.heroSkillInfo(b).gold, 6);
  b.gold += 8;
  assert.equal(E.goldRainInfo(b, 12).gold, 12);
  assert.equal(E.heroSkillInfo(b).gold, 6);
  cast();
  assert.equal(b.fightRainSpent, 6);
  assert.equal(b.gold, 8);
});
