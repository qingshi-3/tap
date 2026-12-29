'use strict';
const assert = require('node:assert/strict');
const { loadGame } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');
const game = loadGame({ seed: 1 });
const { META } = game;
const pick = META.HERO_EVOLUTIONS.hero_03.w3;
const choices = META.pickHeroEvolutionOptions('hero_03', 3, [pick.id]).options;
const trick = choices.find(e => e.id === 'evo_h03_w6');
const replay = choices.find(e => e.id === 'evo_h03_w6b');
assert.match(trick.desc, /额外获得 3 次换牌/);
assert.equal(trick.fx.extraDiscards, 3);
assert.equal(replay.fx.climaxReplay, true);
const legacy = { ...trick, desc: '路线 A：每场额外获得 99 次换牌。', fx: { extraDiscards: 99 } };
for (const ascension of [0, 5]) {
  for (const [evos, expected, relics = []] of [
    [[], 7], [[pick], 7], [[pick, replay], 7], [[pick, trick], 10],
    [[pick, legacy], 10], [[pick, legacy], 11, ['r_disc_extra']]
  ]) {
    game.reseed(1);
    const sim = new SimRun(game, { heroId:'hero_03', ascension, themes:['discard','frost','poison'], forceRelics:relics });
    sim.startNewRun();
    sim.waveStats = [];
    const r = sim.run;
    Object.assign(r, { wave:8, chapter:8, chaptersCleared:7, stage:'boss',
      encounterSeq:{boss:{7:'b_skyfall'}}, heroEvolutions:JSON.parse(JSON.stringify(evos)) });
    if (evos.includes(legacy)) r.hero.extraDiscards = 101;
    const saved = JSON.stringify(r);
    sim.run = JSON.parse(saved);
    sim.startWaveBattle(8, 'boss');
    const b = sim.battle;
    assert.equal(b.maxDiscards, expected);
    assert.equal(b.discardsLeft, expected);
    if (evos.includes(legacy)) {
      assert.equal(sim.run.heroEvolutions[1].desc, trick.desc);
      assert.equal(sim.run.heroEvolutions[1].fx.extraDiscards, 3);
      assert.equal(sim.refreshEffectiveHero().extraDiscards, 5);
      assert.equal(JSON.stringify(r), saved);
    }
    for (let i = 0; i < expected; i++) {
      assert.equal(sim.discard([b.hand[0].uid]), 'continue');
      assert.equal(b.discardsLeft, expected - i - 1);
    }
    assert(b.reshuffleCount > 0);
    assert.equal(sim.waveStat.discards, expected);
    sim.discard([b.hand[0].uid]);
    assert.equal(sim.waveStat.discards, expected);
  }
}
console.log('PASS Layla discard limits, both routes, legacy +99, relic stacking and reshuffles (standard and A5)');
