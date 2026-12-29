'use strict';
const assert=require('node:assert/strict');
const {loadGame,mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const G=loadGame(),{D,E}=G,clone=x=>JSON.parse(JSON.stringify(x));
const themes=['discard','poison','frost'];
function setup(id,w,rev=true){
 G.reseed(121);
 const s=new SimRun(G,{heroId:'hero_06',themes,noAffix:true,newBossRules:rev,forceBoss:{[w]:id}});
 s.startNewRun();s.waveStats=[];
 s.run=clone(s.run);
 s.startWaveBattle(w,'boss');
 assert.equal(s.battle.bossCfg.id,id);
 return s;
}
function play(s,mid=false,card='st_blade'){
 const b=s.battle,slots=[D.makeHeroInstance(card),mid?D.makeHeroInstance('st_scout'):null,null];
 b.slots=slots;
 const before=JSON.stringify(b);
 const fc=E.forecast(b,slots,b.hand);
 assert.equal(JSON.stringify(b),before);
 const hit=E.executeStrike(b,slots,b.hand,s.run.roster);
 const events=E.onBossActAndRoundEnd(b,slots,b.hand,b.intent,s.run.roster);
 const attack=events.find(e=>e.type==='boss_attack');
 assert.equal(fc.incomingDmg,attack?.rawDmg||0);
 assert.equal(fc.incomingLost,attack?.hpLost||0);
 assert.equal(fc.directDmg,hit.directDmg);
 assert.equal(fc.thornBlocked,hit.events.filter(x=>x.type==='thorns_hit').reduce((n,x)=>n+x.blocked,0));
 return {hit,fc,events};
}
function go(s,r){s.battle.round=r;s.prepareBossIntent()}
for(const tpl of D.BOSS_POOL){
 const w=[0,3,5,8][tpl.band],seq=D.rollEncounterSeq(8,mulberry32(333),{themes,forceBoss:{[w]:tpl.id}});
 const old=clone(D.getStageEncounter(w,'boss',seq));
 const nu=D.getStageEncounter(w,'boss',{...seq,bossRules:1});
 assert.equal(nu.rework,true);assert.equal(nu.maxHp,old.maxHp);assert.equal(nu.heavyDmg,old.heavyDmg);
 assert.deepEqual(clone(nu.pattern),clone(nu.cycle));
 assert.deepEqual(clone(D.getStageEncounter(w,'boss',seq)),old);
 assert.deepEqual(clone(tpl.cycle),old.cycle);
 assert(!nu.cycle.includes('oppress'));
 for(const a of nu.cycle)assert(D.bossActionText(nu,a));
}
for(const rev of [false,true]){
 const s=setup('b_malyk',5,rev),b=s.battle;
 assert.equal(b.nextIntentKind,rev?'heavy':'oppress');
 play(s);assert.equal(b.hand[0].fightAtkPenalty,rev?10:0);
 const t=setup('b_skyfall',8,rev);play(t);
 assert.equal(t.battle.hand[0].fightAtkPenalty,rev?12:16);
 const v=setup('b_vampire',6,rev);v.battle.bossHp-=3000;
 const start=v.battle.bossHp;const {fc,hit}=play(v);
 assert.equal(v.battle.bossHp,start-hit.directDmg+fc.channelHeal);
 assert.equal(fc.channelHeal>0,rev);
 const f=setup('b_cindera',6,rev);
 const th=play(f);assert.equal(th.hit.events.find(e=>e.type==='thorns_hit').dmg,rev?6:4);
 go(f,2);f.battle.bossPoison=18;
 const tick=play(f).events.find(e=>e.type==='poison_tick');
 assert.equal(f.battle.bossPoison,rev?Math.ceil(tick.poisonAfter/2):tick.poisonAfter);
 const z=setup('b_sandpanther',6,rev);z.battle.bossFrost=200;
 for(const turn of [1,2,3]){
   go(z,turn);if(!rev&&turn!==1)break;
   play(z,false,'u_frz_chisel');assert.equal(z.battle.bossFrozen,!rev||turn===3);
 }
 const multi=setup('b_invader',7,rev);go(multi,3);
 multi.battle.squadShield=10;
 const {fc:cf}=play(multi);
 assert.equal(cf.incomingBlocked,4*Math.floor(cf.shieldTotal*(rev?.35:.5)));
 for(const mid of [false,true]){
   const t=setup('b_chaosknight',8,rev);go(t,2);play(t,mid);
   assert.equal(t.battle.nextHitBonusPct||0,rev?(mid?.25:0):(mid?.25:.5));
 }
}
const doubled=setup('b_malyk',5);doubled.battle.bossCfg.traits.push('oppress');doubled.battle.bossCfg.pressureOnCurse=false;
play(doubled);assert.equal(doubled.battle.hand[0].fightAtkPenalty,10);
const frozen=setup('b_cindera',6);go(frozen,2);
Object.assign(frozen.battle,{bossPoison:20,bossFrozen:true,frozenSkip:true});
const tick=play(frozen).events.find(x=>x.type==='poison_tick');
assert.equal(frozen.battle.bossPoison,tick.poisonAfter);
console.log('PASS 24 boss templates, old/new sequences, pressure, channel, thorns, purge, freeze guard, multi, siege and forecasts');
