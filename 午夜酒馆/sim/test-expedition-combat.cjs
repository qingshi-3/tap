// Production encounters without stage-elite's comparison shim.
'use strict';
const assert=require('node:assert/strict');
const {loadGame}=require('./lib/loadGame');
const {SimRun}=require('./lib/flow');
const G=loadGame({seed:31415}),{D,E}=G;
const card=(atk=100,id='st_blade')=>Object.assign(D.makeHeroInstance(id),{atk});
function encounter(id) {
 const s=new SimRun(G,{heroId:'hero_04',themes:['discard','poison','frost']});
 s.startNewRun();
 const seq=D.initExpedition(s.run.encounterSeq);
 const chapter=[2,4,8][Math.floor(id/4)];
 seq.elites[chapter-1]=id;
 seq.routeChoices[chapter-1]='elite';
 s.run.gold=10;
 s.startWaveBattle(chapter,'outpost');
 assert.equal(s.battle.bossCfg.elite,id);
 assert(s.battle.bossCfg.expedition);
 return s;
}
function advance(s,round) {
 s.battle.round=round;
 s.beginRound();
}
function inspect(s,slots,held=[]){
 const b=s.battle;b.slots=slots;
 const before=JSON.stringify([b,held,s.run.roster]);
 const f=E.forecast(b,slots,held);
 assert.equal(JSON.stringify([b,held,s.run.roster]),before);
 const a=E.executeStrike(b,slots,held,s.run.roster);
 assert.equal(f.directDmg,a.directDmg);
 assert.equal(f.willDirectKill,b.bossHp===0);
 const events=b.bossHp ? E.onBossActAndRoundEnd(b,slots,held,b.intent,s.run.roster) : [];
 const hit=events.find(e=>e.type==='boss_attack');
 assert.equal(f.incomingLost,hit?.hpLost||0);
 assert.equal(f.incomingBlocked,hit?.blocked||0);
 assert.equal(f.incomingDmg,hit?.rawDmg||0);
 assert.equal(f.willPoisonKill,!f.willDirectKill&&b.bossHp===0);
 return f;
}
for(let i=0;i<12;i++){
 const s=encounter(i),b=s.battle;
 assert(E.eliteHint(b));
 assert.equal(D.speedBonusOf(b),0);
 assert.equal(b.intent.skillName,b.bossCfg.eliteActions[0]);
 b.bossHp=b.bossMaxHp=1e6;
 b.squadHp=b.squadMaxHp=1e6;
 for(let turn=1;turn<=4;turn++){
  if(turn>1)advance(s,turn);
  b.squadShield=21;
  inspect(s,[card(10),card(10),card(10)]);
 }
}
let s=encounter(0),b=s.battle;
assert.equal(b.gold,7);
assert.equal(b.escrow,3);
advance(s,3);inspect(s,[card(),null,null]);
assert.equal(b.escrow,0);
s=encounter(1);inspect(s,[card(100),card(10),null]);
advance(s,2);
assert.equal(inspect(s,[card(100),null,null]).directDmg,50);
s=encounter(2);
assert.equal(inspect(s,[card(),card(),card()]).directDmg,180);
s=encounter(3);advance(s,3);
assert.equal(s.battle.intent.skillName,'钟震');
s=encounter(4);b=s.battle;b.bossFrost=100;
inspect(s,[card(10,'u_frz_chisel'),null,null]);
assert(!b.bossFrozen);
advance(s,3);inspect(s,[card(10,'u_frz_chisel'),null,null]);assert(b.bossFrozen);
s=encounter(5);advance(s,3);b=s.battle;b.bossPoison=17;b.roundCatalyzed=true;
inspect(s,[card(),null,null]);assert.equal(b.bossPoison,9);
s=encounter(6);b=s.battle;
for(let j=1;j<=5;j++){
 s.discard([b.hand[0].uid]);
 assert.equal(b.swapActions,j);
}
advance(s,2);assert.equal(inspect(s,[card(),null,null]).incomingDmg,Math.round(b.intent.dmg*1.6));
s=encounter(7);b=s.battle;
const captive=b.captive;
assert(captive&&!b.hand.includes(captive));
inspect(s,[card(Math.ceil(b.bossMaxHp*.16)),null,null]);
assert(b.hand.includes(captive));
assert(!b.captive);
s=encounter(8);advance(s,2);s.battle.squadShield=30;
const shield=inspect(s,[card(),null,null]);
assert.equal(shield.incomingBlocked,Math.floor(shield.shieldTotal*.6));
s=encounter(9);advance(s,2);b=s.battle;
const hunted=b.hand.find(x=>x.uid===b.hunted);
assert(E.cardThreat(hunted,b).includes('追猎'));
assert.equal(inspect(s,[hunted,null,null]).incomingDmg,Math.round(b.intent.dmg*1.5));
s=encounter(10);inspect(s,[null,card(),null]);b=s.battle;
assert.equal(b.lamps,7);advance(s,2);
assert.equal(inspect(s,[card(),null,card()]).incomingDmg,Math.round(b.intent.dmg*1.25));
s=encounter(11);b=s.battle;b.bossHp=1;
inspect(s,[card(),card(),null]);
assert.equal(b.bossHp,Math.round(b.bossMaxHp/4)-100);
advance(s,2);assert.equal(b.intent.skillName,'招魂');
advance(s,3);assert.equal(b.intent.skillName,'吸血斩');
inspect(s,[card(1e6),null,null]);assert.equal(b.bossHp,0);
s=encounter(11);b=s.battle;b.bossHp=20;b.bossPoison=100;
const f=inspect(s,[card(1),null,null]);assert(!f.willPoisonKill&&b.revivedAt===1);
s=encounter(11);advance(s,2);b=s.battle;b.bossHp=1;
assert(inspect(s,[card(),null,null]).enemySkip);
s=encounter(2);b=s.battle;
delete b.bossCfg.elite;
b.bossCfg.traits=['oppress'];
b.bossCfg.pressureOnCurse=true;
const h=card(),curse={isCurse:true};
b.roundTeamAtkBonus=0;
for(let n=1;n<=4;n++){
 b.round=n;
 E.onBossActAndRoundEnd(b,[null,null,null],[h,curse],{kind:'curse',cat:'self'},s.run.roster);
 assert.equal(h.pressCount,Math.min(n,3));
 assert.equal(curse.pressCount,undefined);
 assert.equal(E.forecast(b,[h,null,null],[]).directDmg,100-15*Math.min(n,3));
}
assert.equal(E.cardThreat(h,b),'威压3 −45%');
E.applyHeroBattleSetup(b,{roster:[h]});
assert(!E.cardThreat(h,b));
b.bossCfg.expedition=false;b.bossCfg.pressureOnCurse=false;b.bossCfg.oppressAtk=10;
E.onBossActAndRoundEnd(b,[null,null,null],[h],{kind:'prep'},s.run.roster);
assert.equal(h.fightAtkPenalty,10);assert(!h.pressCount);
for (const endless of [false,true]) {
 const r={endless},heroPassive={evoFx:{poisonCarry:.5}};
 E.onHeroBattleWon({heroPassive,bossPoison:20001},r);
 assert.equal(r.carryPoison,endless?4000:10000);
 const next={heroPassive};r.carryPoison=99999;
 E.applyHeroBattleSetup(next,r);
 assert.equal(next.bossPoison,endless?4000:99999);
 assert.equal(r.carryPoison,0);
}
console.log('PASS 12 live elites, action names, dry-run isolation, pressure stacks and legacy saves, endless carry');
