'use strict';
// Run locally against the same browser module, without SDK traffic or real saves.
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const logs = [];
const MT = { V14_ANALYTICS: { track(event, data) { logs.push({event, ...data}); } } };
const source = fs.readFileSync(require.resolve('../js/v14BattleMetrics.js'), 'utf8');
const context = vm.createContext({ window:{ MT } });
vm.runInContext(source, context);
const m = MT.BattleMetrics;
const run = Object.freeze({ runId:'run1', wave:8, ascension:3, hero:{id:'hero_07'},
  endless:{floor:3,risk:true}, relics:[{id:'r_loop_ring'}] });
const base = { round:1, bossHp:100, bossMaxHp:100, bossPoison:8, squadHp:80, squadShield:10,
  bossCfg:{id:'b_skyfall'}, stage:'boss' };
const b = {...base};
m.start(run,b,'resume');
const swap = [{type:'shield_gain',total:57},{type:'poison_apply',total:21}];
b.bossHp = 85;
m.discard(run,b,swap);
m.discard(run,b,swap);
m.start(run,b,'duplicate');
b.bossHp = 30;
m.strike(run,b,[{type:'thorns_hit',lost:2,blocked:2}]);
b.bossHp = 25;
b.squadHp = 61;
m.boss(run,b,[{type:'boss_attack',blocked:55,hpLost:20,hpBefore:78,healed:3},
  {type:'poison_tick',effectiveDmg:10,stacks:20},{type:'boss_heal',amount:5}]);
m.boss(run,b,[]);
assert.equal(logs.length,1);
const first = logs[0];
assert.equal(first.event,'battle_round');
assert.equal(first.entry_type,'resume');
assert.equal(first.has_loop_ring,true);
assert.equal(first.endless_floor,3);
assert.equal(first.endless_risk,true);
assert.equal(first.peak_shield,57);
assert.equal(first.peak_poison,21);
assert.equal(first.damage,80);
assert.equal(first.poison_damage,10);
assert.equal(first.discard_damage,15);
assert.equal(first.damage_taken,22);
assert.equal(first.blocked,57);
b.round++;
b.bossHp=0;
b.squadHp=1;
m.boss(run,b,[{type:'boss_attack',hpLost:200,hpBefore:61,saved:true},
  {type:'poison_tick',stacks:12,dmg:125,effectiveDmg:25}]);
assert.equal(m.finish(run,b,true), undefined); // No main-story HP series for endless.
m.finish(run,b,true);
assert.equal(logs.length,3);
const summary = logs[2];
assert.equal(summary.event,'battle_summary');
assert.equal(summary.battle_id,first.battle_id);
assert.equal(summary.result,'win');
assert.equal(summary.damage,105);
assert.equal(summary.peak_damage,80);
assert.equal(summary.peak_damage_taken,60);
assert.equal(summary.damage_taken,82);
assert.equal(summary.poison_damage,35);
assert.equal(summary.squad_hp,1);
assert.equal(summary.peak_poison,21);
assert.deepEqual(Object.keys(b),Object.keys(base));

const restored = Object.freeze({...base,squadHp:0});
m.finish(run,restored,false); // restoringLoss never calls start
const tutorial = {...run,isTutorial:true};
m.start(tutorial,restored);
m.strike(tutorial,restored,[]);
m.finish(tutorial,restored,true);
assert.equal(logs.length,3);

for (const phase of ['strike','discard']) {
  const a = {...base};
  m.start(run,a);
  a.bossHp=0;
  m[phase](run,a,[]);
  m.finish(run,a,true);
  assert.equal(logs.at(-2).damage,100);
  assert.equal(logs.at(-1).discard_damage,phase==='discard'?100:0);
  assert.notEqual(logs.at(-1).battle_id,summary.battle_id);
}
const loss = {...base};
m.start(run,loss);
loss.squadHp=0;
m.boss(run,loss,[{type:'boss_attack',hpLost:500,hpBefore:80}]);
m.finish(run,loss,false);
assert.equal(logs.at(-1).damage_taken,80);
assert.equal(logs.at(-1).result,'loss');
assert.equal(logs.length,9);
const main = {...run, endless:null};
const attempt = {...base};
m.start(main,attempt,'revive');
attempt.squadHp = 22;
m.boss(main,attempt,[]);
m.boss(main,attempt,[]);
attempt.round = 2;
attempt.squadHp = 27;
m.boss(main,attempt,[]);
attempt.round = 3;
attempt.bossHp = 0;
attempt.squadHp = 1;
m.discard(main,attempt,[]);
assert.equal(m.finish(main,attempt,true),'[22,27,1]');
assert.equal(m.finish(main,attempt,true),undefined);
const timed = {...base};
m.start(main,timed,'resume');
for (let i=1;i<=16;i++) {
  timed.round=i; timed.squadHp=100-i;
  m.boss(main,timed,[]);
}
assert.deepEqual(JSON.parse(m.finish(main,timed,false)), Array.from({length:16},(_,i)=>99-i));
MT.V14_ANALYTICS.track = ()=>{ throw Error('offline'); };
m.start(run,restored);
m.finish(run,restored,false);
console.log('PASS battle_round, battle_summary, overkill, healing, poison, discard, lock, duplicate, restore, tutorial, SDK failure');

// Live engine contract: a boss hit followed by a poison overkill in the same round.
const G = require('../sim/lib/loadGame').loadGame({seed:7});
const {SimRun}=require('../sim/lib/flow');
const sim = new SimRun(G,{heroId:'hero_01',themes:['poison','shield','frost']});
sim.startNewRun();
sim.startWaveBattle(1,'boss');
const fight = sim.battle;
Object.assign(fight,{bossHp:30,bossPoison:999,squadHp:50,squadShield:2,bossFrozen:false,bossStunned:false});
MT.V14_ANALYTICS.track=(event,data)=>logs.push({event,...data});
m.start(sim.run,fight);
const events=G.E.onBossActAndRoundEnd(fight,[],[],{kind:'heavy',cat:'hit',dmg:12},sim.run.roster);
m.boss(sim.run,fight,events);
m.finish(sim.run,fight,true);
assert.equal(logs.at(-1).damage,30);
assert.equal(logs.at(-1).damage_taken,10);
assert.equal(logs.at(-1).poison_damage,30);
assert.equal(logs.at(-1).blocked,2);
console.log('PASS live engine HP, mitigation and poison overkill');
