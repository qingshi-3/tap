'use strict';
// node sim/test-stage-elite.cjs — single-battle probes, no campaign runs.
const assert = require('node:assert/strict');
const {loadGame} = require('./lib/loadGame');
const {SimRun} = require('./lib/flow');
const {install, configure, postPattern} = require('./lib/stage-elite.cjs');
const G = loadGame(), raw = loadGame(), {D,E} = G;
install(G);
function encounter(index, kind = 'elite', game = G, revision = false) {
  game.reseed(3421);
  const sim = new SimRun(game,{themes:['discard','poison','frost'],heroId:'hero_06'});
  sim.startNewRun(); sim.waveStats = [];
  const wave = 5;
  const tag = kind === 'boss' ? 'boss' : 'outpost';
  const ids = [];
  if(tag === 'outpost') ids[wave-1] = D.OUTPOST_POOL[index].id;
  const cfg = game.D.getStageEncounter(wave,tag,{outpost:ids,boss:[]});
  if(kind === 'elite') {
    const base = D.WAVE_CONFIG[wave-1].outpost;
    cfg.maxHp = base.hp; cfg.heavyDmg = base.heavyDmg;
  }
  if (kind === 'elite' || kind === 'post') configure(sim,cfg,kind,index,revision);
  sim.D = {...game.D,getStageEncounter:()=>cfg};
  sim.run.gold = 9;
  sim.startWaveBattle(wave,tag);
  return sim;
}
function advance(sim,n) { sim.battle.round=n; sim.beginRound(); }
function end(sim) {
  const b=sim.battle;
  E.onBossActAndRoundEnd(b,b.slots,b.hand,b.intent,sim.run.roster);
}
function hit(sim,i=0,id='st_blade') {
  const b=sim.battle, slots=[null,null,null];
  slots[i]=D.makeHeroInstance(id);
  b.slots=slots;
  return E.executeStrike(b,slots,[],sim.run.roster);
}
function probe(sim,h) {
  const b=sim.battle;
  return E.forecast(b,[h || D.makeHeroInstance('st_blade'),null,null],[]);
}
for(const kind of ['boss','control']) {
  const a=encounter(3,kind), b=encounter(3,kind,raw);
  for (let i=0;i<3;i++) {
    const ra=a.strike(a.battle.hand.slice(0,3)), rb=b.strike(b.battle.hand.slice(0,3));
    assert.deepEqual([ra,a.battle.bossHp,a.battle.squadHp],[rb,b.battle.bossHp,b.battle.squadHp]);
    if(ra!=='continue') break;
  }
}
assert.equal(new Set(postPattern.map((_,i)=>encounter(i,'post').battle.bossCfg.cycle.join('/'))).size,10);
let s=encounter(0);
assert.equal(s.battle.gold,6);
advance(s,3); end(s); assert.equal(s.battle.escrow,0);
advance(s,4); assert.equal(probe(s).incomingDmg,Math.round(s.battle.intent.dmg*1.3));
s=encounter(1); hit(s); end(s); advance(s,2);
assert.equal(s.battle.echoIndex,0);
assert.equal(probe(s).directDmg, Math.round(hit(s,1).directDmg/2));
s=encounter(2); const low=probe(s); assert.equal(s.battle.plates,3);
assert.equal(hit(s).directDmg,low.directDmg); assert.equal(s.battle.plates,2);
assert(hit(s).directDmg>low.directDmg);
s=encounter(3); advance(s,2); assert.equal(s.battle.intent.cat,'self');
advance(s,3); assert.equal(s.battle.intent.cat,'hit');
s=encounter(4); s.battle.bossFrost=100;
for(const r of [1,2,3]) {
  if(r>1) advance(s,r);
  hit(s,0,'u_frz_chisel'); assert.equal(s.battle.bossFrozen,r===3);
  assert.equal(s.battle.waveFreezeCount||0,r===3?1:0);
}
s=encounter(5); advance(s,3); s.battle.bossPoison=17;
const hp=s.battle.bossHp; end(s); assert(s.battle.bossHp<hp); assert(s.battle.bossPoison<=9);
advance(s,6); s.battle.roundCatalyzed=true; s.battle.bossPoison=17;
end(s); assert.equal(s.battle.bossPoison,9);
s=encounter(6); s.discard(s.battle.hand.slice(0,2).map(h=>h.uid)); assert.equal(s.battle.swapActions,1);
advance(s,2); s.discard([s.battle.hand[0].uid]); assert.equal(s.battle.swapActions,2);
assert.equal(probe(s).incomingDmg,Math.round(s.battle.intent.dmg*1.2));
advance(s,3); assert.equal(s.battle.swapActions,0);
s=encounter(7); const card=s.battle.captive; assert(card);
s.battle.roundDealt=s.battle.bossMaxHp*0.15; hit(s);
assert(!s.battle.captive); assert(s.battle.hand.includes(card));
s=encounter(8); advance(s,2); s.battle.squadShield=30;
const p=probe(s); assert.equal(p.incomingBlocked,Math.min(p.incomingDmg,Math.floor(p.shieldTotal*.6)));
s=encounter(9); advance(s,2);
const h=s.battle.hand.find(x=>x.uid===s.battle.hunted);
assert(h); assert.equal(probe(s,h).incomingDmg,Math.round(s.battle.intent.dmg*1.5));
s=encounter(10); hit(s,1); assert.equal(s.battle.lamps,5); end(s); advance(s,2);
hit(s,2); assert.equal(s.battle.lamps,1); assert.equal(probe(s).incomingDmg,s.battle.intent.dmg);
assert.equal(s.battle.lamps,1);
s=encounter(11); s.battle.bossHp=1; probe(s); assert(!s.battle.revivedAt);
hit(s); assert.equal(s.battle.bossHp,Math.round(s.battle.bossMaxHp/4));
end(s); advance(s,2); assert.equal(s.battle.intent.kind,'prep');
advance(s,3); assert.equal(s.battle.intent.kind,'drain');
s.battle.bossHp=1; hit(s); assert.equal(s.battle.bossHp,0);
// Revised rules must coexist with the archive version in the same VM.
const revised=(i,k='elite')=>encounter(i,k,G,true);
for (let j=0; j<30; j++) {
  const a=encounter(j,'post').battle, b=revised(j,'post').battle;
  assert.equal(a.bossMaxHp,b.bossMaxHp);
  assert.equal(a.bossCfg.heavyDmg,b.bossCfg.heavyDmg);
  assert.equal(!!b.bossCfg.middleTrap,postPattern[j]===1);
  assert.equal(a.bossCfg.middleTrap,undefined);
}
for (let j=0;j<12;j++) {
  const a=encounter(j).battle,b=revised(j).battle;
  assert.equal(a.bossMaxHp,b.bossMaxHp);
  assert.equal(a.bossCfg.heavyDmg,b.bossCfg.heavyDmg);
  assert.equal(a.bossCfg.fieldRevision,undefined);
  assert.equal(b.bossCfg.fieldRevision,true);
}
function trap(revision,mid,frozen=false){
  const sim=encounter(2,'post',G,revision), b=sim.battle;
  assert.equal(b.intent.kind,'siege');
  b.slots=[D.makeHeroInstance('st_blade'),mid?D.makeHeroInstance('st_blade'):null,D.makeHeroInstance('st_blade')];
  E.executeStrike(b,b.slots,[],sim.run.roster);
  if(frozen) b.bossFrozen=b.frozenSkip=true;
  end(sim);
  return b.nextHitBonusPct;
}
assert.equal(trap(true,true),.25);
assert.equal(trap(true,false),0);
assert.equal(trap(true,true,true),0);
assert.equal(trap(false,true),0);
assert.equal(trap(false,false),.25);
function damage(k,r,i,revision=true) {
  const sim=encounter(k,'elite',G,revision);
  if (r>1) advance(sim,r);
  const slots=[null,null,null]; slots[i]=D.makeHeroInstance('st_blade');
  const preview=E.forecast(sim.battle,slots,[]).directDmg;
  assert.equal(hit(sim,i).directDmg,preview);
  return preview;
}
for(const r of [1,2,3,4])for(const i of [0,1,2]){
  const normal=damage(4,4,i,false);
  assert.equal(damage(4,r,i), (r===1&&i===0)||(r===2&&i===2)? Math.round(normal/2):normal);
}
s=revised(4); s.battle.bossFrost=100;
for(const r of [1,2,3]){
  if(r>1)advance(s,r);
  hit(s,0,'u_frz_chisel');assert.equal(s.battle.bossFrozen,r===3);
}
s=revised(5);advance(s,2);assert.equal(s.battle.intent.kind,'heavy');
advance(s,3);s.battle.bossPoison=17;
const preShed=s.battle.bossHp;end(s);assert(s.battle.bossHp<preShed);assert(s.battle.bossPoison<=9);
assert.equal(damage(5,4,0),damage(5,1,0));
assert.equal(damage(5,4,0,false),Math.round(damage(5,4,0)*1.25));
s=revised(10);
const middle=[null,D.makeHeroInstance('st_blade'),null];
middle[1].soulSeal='s_double';
E.forecast(s.battle,middle,[]);assert.equal(s.battle.midHits,0);
s.battle.slots=middle;
E.executeStrike(s.battle,middle,[],s.run.roster);
assert.equal(s.battle.midHits,2);assert.equal(s.battle.lamps,5);
end(s);advance(s,2);hit(s,2);assert.equal(s.battle.lamps,1);
assert.equal(probe(s).incomingDmg,s.battle.intent.dmg);assert.equal(s.battle.lamps,1);
end(s);advance(s,3);assert.equal(s.battle.midHits,0);assert.equal(s.battle.lamps,7);
hit(s,1);end(s);advance(s,4);hit(s,0);hit(s,2);assert.equal(s.battle.lamps,2);
assert.equal(probe(s).incomingDmg,Math.round(s.battle.intent.dmg*1.25));
console.log('OK: 12 elite probes, 30 outposts / 10 cycles, unchanged controls, paired trap / guard / snake / lamps.');
