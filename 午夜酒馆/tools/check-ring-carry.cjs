'use strict';
const assert = require('node:assert/strict');
const {SimRun}=require('../sim/lib/flow');
const game=require('../sim/lib/loadGame').loadGame({seed:1});
const {D,E,META}=game;
for(const slots of [[1,1,1],[1,0,1],[0,1,1],[1,1,0]]) {
  const sim=new SimRun(game,{themes:['poison','discard','frost'],forceRelics:['r_loop_ring']});
  sim.startNewRun(); sim.startWaveBattle(1);
  const b=sim.battle;
  b.bossMaxHp=b.bossHp=9999;
  b.bossCfg.traits=[];
  const hand=slots.map(on=>on?D.makeHeroInstance('st_guard'):null);
  const forecast=E.forecast(b,hand,[]);
  const actual=E.executeStrike(b,hand,[],sim.run.roster);
  assert.equal(forecast.directDmg,actual.directDmg);
  const hits=Array.from(actual.events).filter(e=>e.type==='strike').map(e=>e.slotIdx);
  const expected=slots.flatMap((on,i)=>on?[i]:[]);
  if(slots[0]&&slots[2])expected.push(0);
  if(slots.every(Boolean))expected.push(1);
  assert.deepEqual(hits,expected);
}
const current=META.HERO_EVOLUTIONS.hero_07.w6.find(e=>e.route==='A');
assert.match(current.desc,/4,000/);
for(const evo of [current,{id:current.id,fx:{poisonCarry:0.5}},{id:current.id,fx:{poisonCarry:.2,poisonCarryCap:20}}]){
  const heroPassive=META.buildEffectiveHero({id:'hero_07'},[evo]);
  for(const [n,outpost,expected] of [[4,false,2],[55,false,27],[999999,false,499999],[200,true,0]]){
    const run={};
    E.onHeroBattleWon({heroPassive,bossPoison:n,isOutpost:outpost},run);
    assert.equal(run.carryPoison||0,expected);
    const next={heroPassive,bossPoison:3};
    E.applyHeroBattleSetup(next,run);
    assert.equal(next.bossPoison,3+expected);
    assert.equal(run.carryPoison||0,0);
  }
  const b={heroPassive};
  E.applyHeroBattleSetup(b,{carryPoison:99999});
  assert.equal(b.bossPoison,99999);
  const endless={endless:{floor:1},carryPoison:88888};
  const first={heroPassive};
  E.applyHeroBattleSetup(first,endless);
  assert.equal(first.bossPoison,4000);
  assert.equal(endless.carryPoison,0);
  for (const [poison,expected] of [[7999,3999],[8000,4000],[8002,4000],[33333,4000]]) {
    E.onHeroBattleWon({heroPassive,bossPoison:poison},endless);
    assert.equal(endless.carryPoison,expected);
    const next={heroPassive,bossPoison:8};
    E.applyHeroBattleSetup(next,endless);
    assert.equal(next.bossPoison,8+expected);
    assert.equal(endless.carryPoison,0);
  }
}
console.log('PASS ring targets, forecast, poison carry cap, old saves, outposts, consume once');
