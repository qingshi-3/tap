// node tools/check-counter-forecast.cjs
// 比较预估和独立实战事件，覆盖反击、逐段反刺和提前斩杀。
'use strict';
const assert = require('node:assert/strict');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const G = loadGame({seed:1224});
const {D,E} = G;
const blade = 'st_blade';
let total = 0;

function check(kind, state, expected, {ids=[blade], relics=[], fx={}, cfg={}}={}) {
  const sim = new SimRun(G,{themes:['frost','poison','summon'],heroId:'hero_02',noAffix:true});
  sim.startNewRun();
  sim.run.relics = relics.map(id => D.makeRelicInstance(D.RELICS.find(r=>r.id===id)));
  sim.startWaveBattle(1);
  const b = sim.battle;
  Object.assign(b,{
    round:1, chapter:4, hitCount:0, squadHp:90, squadMaxHp:100, squadShield:0,
    bossHp:800, bossMaxHp:1000, bossShield:0, bossPoison:0, bossBreakThreshold:100,
    bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:0,heavyDmg:40,hitMult:1,
      cycle:[kind,'heavy'],...cfg},
    drawPile:[], discardPile:[], exhaustPile:[], slots:[null,null,null],
    hand:ids.map(id=>D.makeHeroInstance(id)), ...state
  });
  Object.assign(b.heroPassive.evoFx,fx);
  sim.run.roster=b.hand.slice();
  sim.prepareBossIntent();
  assert.equal(b.intent.kind,kind);
  E.onRoundStart(b,sim.run.roster);
  b.slots.splice(0,ids.length,...b.hand);
  const before = JSON.stringify(b);
  const f = E.forecast(b,b.slots,[]);
  assert.equal(JSON.stringify(b),before);
  if (f.hasGamble) {
    const high = E.forecast(b,b.slots,[],{luck:'win'});
    assert.ok(f.survivesHit && high.survivesHit);
    const risk = E.counterRisk(b,b.slots,[],f,high);
    assert.equal(risk.hit.directDmg,238);
    assert.equal(risk.hit.afterHitHp,0);
    assert.equal(JSON.stringify(b),before);
    return;
  }
  const r = E.executeStrike(b,b.slots,[],sim.run.roster);
  const thorns = r.events.filter(e=>e.type==='thorns_hit');
  for (const [key,field] of [['thornDamage','dmg'],['thornLost','lost'],['thornBlocked','blocked']]) {
    assert.equal(f[key],thorns.reduce((sum,e)=>sum+e[field],0),key);
  }
  assert.equal(f.beforeHitHp,b.squadHp,'反击前血量');
  const end = b.bossHp<=0 ? [] : E.onBossActAndRoundEnd(b,b.slots,[],b.intent,sim.run.roster);
  const hit = end.find(e=>e.type==='boss_attack');
  assert.equal(f.afterHitHp,b.squadHp,'反击后血量');
  assert.equal(f.hitSaved,!!hit?.saved,'本次触发锁血');
  assert.equal(f.incomingDmg,hit?.rawDmg||0);
  assert.equal(f.survivesHit,b.squadHp>0);
  assert.equal(f.willPoisonKill,b.bossHp<=0 && end.some(e=>e.type==='poison_tick'));
  for (const [key,value] of Object.entries(expected)) assert.equal(f[key],value,key);
  total++;
}

const lethal = {squadHp:5,bossHp:90,bossPoison:8};
check('weak',lethal,{afterHitHp:0,willPoisonKill:false});
check('weak',lethal,{hitSaved:true,afterHitHp:1,willPoisonKill:true},{fx:{bloodLock:true}});
check('weak',{...lethal,fightBloodLockUsed:true},{hitSaved:false,afterHitHp:0},{fx:{bloodLock:true}});
check('weak',{...lethal,squadShield:30},{hitSaved:true,afterHitHp:3},{fx:{blockHealPct:.25},relics:['r_bld_immortal']});
check('weak',{squadShield:30},{incomingLost:0,incomingBlocked:14});
check('weak',{bossShield:100},{incomingDmg:0});
check('weak',{bossFrost:8},{enemySkip:true,incomingDmg:0},{ids:['u_frz_chisel']});
check('weak',{bossFrozen:true,frozenSkip:false},{enemySkip:false,incomingDmg:14});
check('weak',{bossHp:15},{willDirectKill:true,incomingDmg:0});
check('thorns',{squadHp:1},{thornLost:0,thornDamage:4});
check('thorns',{bossFrost:8},{enemySkip:true,thornDamage:4},{ids:['u_frz_chisel']});
check('thorns',{}, {thornDamage:4,hits:2},{ids:['u_disc_juggler']});
check('thorns',{bossHp:15},{thornDamage:9,directDmg:120},{ids:[blade,blade,blade],cfg:{thornDamage:9}});
for (const kind of ['weak','thorns']) {
  check(kind,{bossHp:15},{willDirectKill:true},{ids:[blade,'t_bld_slash']});
}
check('weak',{squadHp:8,bossBreakThreshold:300,bossHp:250},{},{ids:['t_dic_coin','t_dic_coin']});
console.log('奇运混合结果致命预警通过');
console.log('反击与反刺预估实战对照通过',total,'场');
