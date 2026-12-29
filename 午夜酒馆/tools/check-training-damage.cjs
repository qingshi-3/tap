'use strict';
// Exercise the live engine and the controller's drawToHandSize via the headless runner.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const { loadGame } = require('../sim/lib/loadGame');
const { SimRun } = require('../sim/lib/flow');
const G = loadGame({seed:12});
const {E} = G;
const source = fs.readFileSync(require.resolve('../js/v14Main.js'),'utf8');
const hp = Number(source.match(/if \(this.run.isTutorial && chapter === 1\) \{[^}]*bossCfg.maxHp = (\d+);/)[1]);
const draw = new Function('return ({' + source.match(/    _tutorialDrawPile\(roster\) \{[\s\S]*?\n    \}/)[0] + '})._tutorialDrawPile')();
function training() {
  const sim = new SimRun(G,{themes:['discard','frost','poison'],heroId:'hero_01'});
  sim.startNewRun();
  Object.assign(sim.run,{isTutorial:true,encounterSeq:null,relics:[]});
  // 在第一回合开始前装入教学牌堆与意图，避免普通关的焚牌先把同一张牌放进弃牌堆。
  sim.beginRound = function () {
    const b = this.battle;
    if (b.round === 1) {
      b.bossCfg.traits = [];
      b.bossCfg.cycle = b.bossCfg.pattern = ['prep','heavy','prep','heavy'];
      b.bossMaxHp = b.bossHp = b.bossCfg.maxHp = hp;
      b.drawPile = draw(this.run.roster);
    }
    SimRun.prototype.beginRound.call(this);
  };
  return sim;
}
function checkDeck(b, roster) {
  const ids = cards => Array.from(cards,h=>h.uid).sort();
  assert.deepEqual(ids([...b.hand,...b.drawPile,...b.discardPile,...b.exhaustPile]),ids(roster));
}
// 逐一试摆换牌前的阵型，确认找盾确实有意义。
function checkBeforeSwap(b, slots = [], best = {damage:0,blocked:0}) {
  if (slots.length === 3) {
    if (!slots.some(Boolean)) return;
    const f = E.forecast(b, slots, b.hand.filter(h => !slots.includes(h)));
    assert.ok(f.directDmg < b.bossHp, '换牌前已有斩杀解');
    assert.ok(f.incomingLost > 0, '换牌前已有无伤解');
    best.damage = Math.max(best.damage, f.directDmg);
    best.blocked = Math.max(best.blocked, f.incomingBlocked);
    return;
  }
  const choices = [null, ...b.hand.filter(h => !slots.includes(h))];
  for (const h of choices) checkBeforeSwap(b, [...slots, h], best);
  return best;
}
let maxBeforeSwap;
for (const copy of [0,1]) {
  const sim = training();
  sim.startWaveBattle(1,'boss');
  const b = sim.battle;
  const boss = b.bossCfg;
  assert.equal(b.intent.kind,'prep');
  const roster = sim.run.roster;
  checkDeck(b,roster);
  const pick = id => b.hand.find(h=>h.id === id);
  assert.equal(sim.strike(['st_scout','st_blade','st_drummer'].map(pick)), 'continue');
  assert.equal(hp-b.bossHp,210);
  assert.equal(b.intent.kind,'heavy');
  assert.equal(b.intent.dmg,21);
  if (copy === 0) maxBeforeSwap = checkBeforeSwap(b);
  assert(!pick('st_guard') && pick('st_scout'));
  assert.equal(b.drawPile.at(-1).id, 'st_guard');
  sim.discard([pick('st_scout').uid]);
  assert(pick('st_guard') && !pick('st_scout'));
  checkDeck(b,roster);
  const blades = b.hand.filter(h=>h.id === 'st_blade');
  assert.equal(blades.length,2);
  const slots = [null,null,pick('st_guard')];
  const partial = E.forecast(b,slots,b.hand.filter(h => !slots.includes(h)));
  assert.deepEqual([partial.incomingBlocked,partial.incomingLost],[18,3]);
  slots[0] = blades[copy];
  const hand = b.hand.filter(h => !slots.includes(h));
  const result = E.forecast(b,slots,hand);
  assert.equal(result.directDmg,110);
  assert.deepEqual([result.shieldTotal,result.incomingDmg,result.incomingBlocked,result.incomingLost],[21,21,21,0]);
  // 旁听真实受击，交给模拟器完成回合收尾与下一轮抽牌。
  const hits = [];
  sim.E = {...E, onBossActAndRoundEnd(...args) {
    const events = E.onBossActAndRoundEnd(...args);
    hits.push(...events.filter(e=>e.type==='boss_attack'));
    return events;
  }};
  assert.equal(sim.strike(slots),'continue');
  assert.equal(hits.length,1);
  const hit = hits[0];
  assert.deepEqual([hit.rawDmg,hit.blocked,hit.hpLost,hit.hpBefore,hit.hpAfter],[21,21,0,100,100]);
  assert.equal(b.squadHp,hit.hpAfter);
  assert.equal(b.bossCfg,boss);
  assert.deepEqual([b.wave,b.round,b.intent.kind,b.bossHp],[1,3,'prep',80]);
  checkDeck(b,roster);
  const pair = b.hand.filter(h=>h.id==='st_blade');
  assert.equal(pair.length,2);
  assert.equal(pair[0], blades[1-copy]);
  assert.equal(pair[1], blades[copy]);
  const finish = [pair[copy],pair[1-copy],null];
  const kept = b.hand.filter(h=>!finish.includes(h));
  const preview = E.forecast(b,finish,kept);
  assert.deepEqual([preview.hits,preview.directDmg,preview.willDirectKill],[2,80,true]);
  const lethal = E.executeStrike(b,finish,kept,roster);
  assert.deepEqual(Array.from(lethal.events.filter(e=>e.type==='strike'),e=>e.dmg),[40,40]);
  assert.equal(b.bossHp,0);
}
console.log({hp,maxBeforeSwap,choices:2,blocked:21,hpLost:0,finish:[40,40]});
