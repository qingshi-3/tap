// node tools/check-poison-balance.cjs [--report]
// Exercise the current game tables and strike engine without balance overrides.
'use strict';
const assert = require('node:assert/strict');
const { loadGame } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');
const G = loadGame({ seed: 1907 });
const { D, E } = G;
const dragon = 't_poi_blood', core = 'r_poi_mult', cup = 'r_l2_deepchill';
const mage = 'st_app_poison', horn = 'u_poi_corroder', stone = 'u_poi_toxblade';
const guard = 'st_guard';
const report = {};

function unit(id, ...inscriptions) {
  const h = D.makeHeroInstance(id);
  for (const ins of inscriptions) {
    assert(D.unitInsUsable(h, ins));
    D.equipInscriptionOnHero(h, ins);
  }
  return h;
}
const relic = id => D.makeRelicInstance(D.RELICS.find(r => r.id === id));
const double = id => unit(id, 's_double');
const lv8 = h => Object.assign(h, { baseLv: 8 });

// An unarmored target allows exact checks of forecast and real damage.
let testBattleId = 0;
function fight(hand, poison, relics = [], extra = {}) {
  const slots = hand.concat(Array(3 - hand.length).fill(null));
  const b = {
    wave: 8, round: 1, _bUid: --testBattleId, bossCfg: { traits: [], armor: 0, maxHp: 1e13 },
    squadHp: 100, squadMaxHp: 100, squadShield: 0, bossHp: 1e13,
    bossMaxHp: 1e13, bossShield: 0, bossPoison: poison, bossFrost: 0,
    slots, hand, drawPile: [], discardPile: [], exhaustPile: [],
    relics: relics.map(relic), slotLevels: {}, slotMods: {}, heroPassive: { evoFx: {} },
    ...extra
  };
  const snapshot = JSON.stringify(b);
  const preview = E.forecast(b, slots, []);
  assert.equal(JSON.stringify(b), snapshot, 'forecast mutated battle state');
  const out = E.executeStrike(b, slots, [], hand);
  // The forecast includes attacks after the killing blow. Execution stops at lethal.
  if (b.bossHp > 0) assert.equal(preview.directDmg, out.directDmg);
  else assert(preview.willDirectKill && preview.directDmg >= out.directDmg);
  return { b, preview, out };
}

report.core = [0, 9, 10, 490, 499, 500, 510, 10000, 1e7].map(poison => {
  const h = unit(guard);
  const base = fight([h], poison).out.directDmg;
  const { b, out } = fight([unit(guard)], poison, [core]);
  assert.equal(base, h.atk);
  assert.equal(out.directDmg, Math.round(base * (1 + Math.min(50, Math.floor(poison / 10)) / 5)));
  assert.equal(b.bossPoison, poison);
  return { poison, base, withCore: out.directDmg };
});
assert.equal(fight([unit(horn)], 500).b.bossPoison, 1000);
assert.equal(fight([unit(horn)], 500, [cup]).b.bossPoison, 1500);
assert.equal(fight([unit(horn)], 500, [core, cup]).b.bossPoison, 1500);
assert.equal(fight([unit('u_poi_dart')], 0, [cup]).b.bossPoison, 12);
for (const stacks of [0,4,5,9,10,500]) {
  const h=unit(stone);
  assert.equal(fight([h],stacks).out.directDmg,h.atk+Math.floor(stacks/5)*11);
}
assert(D.unitDescMarked(unit(stone),'w_solar').includes(D.GOLD_OPEN+'22'+D.GOLD_CLOSE));
const spread = 'r_poi_spread';
assert.equal(fight([unit(guard)],0,[spread]).b.bossPoison,0);
assert.equal(fight([unit(guard)],1,[spread]).b.bossPoison,4);
assert.equal(fight([double(guard)],1,[spread]).b.bossPoison,7);
assert.equal(fight([double(guard)],1,[spread,cup]).b.bossPoison,13);
// The stone golem still scales beyond the relic's cap.
assert(fight([unit(stone)], 1000, [core]).out.directDmg > fight([unit(stone)], 500, [core]).out.directDmg);

report.growth = [0, 1, 3, 100, 2000].map(poison => {
  const h = unit(dragon), ally = unit(guard);
  const start = h.atk;
  const n = poison ? Math.max(1, Math.floor(poison / 2)) : 0;
  const { b, out } = fight([h, ally], poison);
  assert.equal(b.bossPoison, poison - n);
  assert.equal(h.atk, start + 2 * n);
  assert.equal(b.roundTeamAtkBonus || 0, 6 * n);
  const damage = [...out.events].filter(e => e.type === 'strike').map(e => e.dmg);
  assert.deepEqual(damage, [start + 8 * n, ally.atk + 6 * n]);
  E.onRoundStart(b, b.hand);
  assert.equal(b.roundTeamAtkBonus, 0);
  assert.equal(h.atk, start + 2 * n);
  const saved = JSON.parse(JSON.stringify(h));
  saved.desc = '旧文案';
  assert(D.refreshHeroFromTpl(saved));
  assert.equal(saved.desc, D.ALL_HERO_MAP[dragon].desc);
  assert.equal(saved.atk, h.atk);
  assert.equal(fight([saved], 0).out.directDmg, h.atk);
  return { poison, consumed: n, permanent: h.atk - start, partyBonus: damage[1] - ally.atk };
});

// Reconstruct the visible hand from the reported floor 13 kill, excluding
// unobserved hero / knife bonuses. The existing 9207 attack is kept intact.
{
  const h = unit(dragon, 'w_vuln', 's_double');
  h.atk = 9207;
  const hand = [lv8(unit(mage, 'w_vuln', 's_double')), h, lv8(unit('st_drummer', 's_resonance'))];
  const { b, out } = fight(hand, 572,
    ['r_poi_furnace', 'r_disc_mult', 'r_core_crown', 'r_poi_keep', cup], {
      bossHp: 202090, bossMaxHp: 202090, bossShield: 36311,
      bossCfg: { traits: [], armor: 0, maxHp: 202090 },
      fightTeamPct: .42, fightTeamAtkBonus: 259, waveDiscardsCount: 8,
      slotMods: { slot2: ['sm_mult', 'sm_mult', 'sm_poison'] }
    });
  const gains = [...out.events].filter(e => e.type === 'hero_grow').map(e => e.amount);
  assert.deepEqual(gains, [900, 458]);
  assert.equal(h.atk, 9207 + 1358);
  assert.equal(out.hits, 4);
  assert.equal(out.directDmg, 265550);
  assert(b.bossHp <= 0);
  report.screenshot = { gains, finalAttack: h.atk, hits: out.hits, damage: out.directDmg };
}

{
  const hand = () => [lv8(double(mage)), unit(horn), double(stone)];
  const { b } = fight(hand(), 8, [cup, core], {
    heroPassive: { id: 'hero_07', evoFx: { skill: 'catalyze', catalyzeDiv: 15 } }, skillArmed: true
  });
  E.onBossActAndRoundEnd(b, b.slots, [], { kind: 'prep', cat: 'self', dmg: 0 }, b.hand);
  assert.equal(b.bossPoison, 266);
  const second = fight(hand(), b.bossPoison, [cup, core]);
  assert.equal(second.out.directDmg, 86620);
  report.burst = { firstPoison: b.bossPoison, secondDamage: second.out.directDmg };
}

// Same 100 chapter-7 seeds and formation policy as the pre-change experiment.
// Deliberately keep catalyzing every turn to test the positive feedback loop.
const stress = { seeds: 100, rounds: 0, maxRound: 0, maxPoison: 0, maxAttack: 0, unsafePoison: 0, nonFinite: 0 };
for (let seed = 1; seed <= stress.seeds; seed++) {
  G.reseed(seed);
  const s = new SimRun(G, { heroId: 'hero_07', ascension: 0, themes: ['poison','hand','frost'], forceRelics: [cup, core] });
  s.startNewRun();
  s.waveStats = [];
  const roster = s.run.roster = [mage, horn, stone, dragon, 'u_poi_dart', 'u_poi_apothecary', 'u_poi_plaguerat', 't_poi_fang'].map(id => unit(id));
  roster[0].baseLv = 7;
  s.run.squadHp = 100;
  s.run.encounterSeq = { boss: { 6: 'b_gol' }, bossRules: 1, expedition: 1 };
  G.reseed(seed);
  s.startWaveBattle(7, 'boss');
  const b = s.battle;
  assert.equal(b.bossCfg.id, 'b_gol');
  const rank = h => roster.includes(h) ? roster.indexOf(h) : 100;
  let status = 'continue', unsafe = false;
  for (let i = 1; status === 'continue'; i++) {
    assert(i <= 16);
    const slots = b.hand.filter(h => !h.isCurse && h.uid !== b.disarmedUid)
      .sort((x, y) => rank(x) - rank(y)).slice(0, b.slot3Locked ? 2 : 3);
    assert(slots.length);
    b.skillArmed = true;
    status = s.strike(slots);
    stress.rounds++;
    stress.maxRound = Math.max(stress.maxRound, i);
    stress.maxPoison = Math.max(stress.maxPoison, b.bossPoison);
    stress.maxAttack = Math.max(stress.maxAttack, roster[3].atk);
    if (![b.bossPoison, b.bossHp, ...roster.map(h => h.atk)].every(Number.isFinite)) {
      stress.nonFinite++;
      break;
    }
    if (!Number.isSafeInteger(b.bossPoison)) unsafe = true;
  }
  if (unsafe) stress.unsafePoison++;
}
assert.equal(stress.maxRound, 16);
assert.equal(stress.nonFinite, 0);
assert.equal(stress.unsafePoison, 0);
report.stress = stress;
if (process.argv.includes('--report')) {
  const fs = require('node:fs'), path = require('node:path');
  const dir = path.join(__dirname, '../outputs/平衡共创-1227');
  fs.mkdirSync(dir, { recursive: true });
  fs.writeFileSync(path.join(dir, '本地战斗验收.json'), JSON.stringify(report, null, 2) + '\n');
}
console.log('Poison balance checks passed', report);
