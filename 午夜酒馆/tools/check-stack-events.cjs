// node tools/check-stack-events.cjs — 使用真实战斗引擎检查飘字依据的事件。
'use strict';
const assert = require('node:assert/strict');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const game = loadGame({seed:12});
const {D,E} = game;
const make = id => D.makeHeroInstance(id);

function battle() {
  const sim = new SimRun(game,{themes:['discard','poison','frost'],heroId:'hero_02',noAffix:true});
  sim.startNewRun();
  sim.startWaveBattle(1);
  const b = sim.battle;
  return Object.assign(b,{
    bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:0},bossHp:1e8,bossMaxHp:1e8,
    bossShield:0,bossPoison:6,hand:[],slots:[null,null,null],slotMods:{},
    pendingKnives:[],relics:[],intent:{kind:'prep',cat:'prep',dmg:0}
  });
}

for (const amplified of [false,true]) {
  const b = battle();
  if (amplified) b.relics.push(D.makeRelicInstance(D.RELICS.find(r=>r.id==='r_l2_deepchill')));
  const h = b.slots[0] = make('u_poi_corroder');
  const events = E.executeStrike(b,b.slots,[],[h]).events;
  const p = events.find(e=>e.type==='poison_apply');
  assert.equal(p.poisonBefore,6);
  assert.equal(p.poisonFactor,amplified ? 3 : 2);
  assert.equal(p.poisonDouble,amplified ? undefined : true);
  assert.equal(p.stacks,amplified ? 12 : 6);
  assert.equal(p.total,amplified ? 18 : 12);
  assert.equal(b.bossPoison,p.total);
}

// 自定义被弃行模拟同一效果移到另一张卡。固定 +6 和向上取整 +25% 都可能碰巧翻倍。
for (const [value,start,factor] of [['poison',6,2],['6',6,undefined],['ceil(poison*0.25)',1,undefined]]) {
  const b = battle();
  b.bossPoison = start;
  const h = {...make('st_guard'),tplId:'test_poison',effects:[{trigger:'被弃',action:'挂毒',value}]};
  const p = E.onDiscard(b,[h],[],[h]).events.find(e=>e.type==='poison_apply');
  assert.equal(p.total,2*start);
  assert.equal(p.poisonFactor,factor);
  assert.equal(p.poisonDouble,factor ? true : undefined);
}

{
  const b = battle();
  const discard = () => {
    const h = make('t_disc_knife');
    return E.onDiscard(b,[h],[],[h]).events.find(e=>e.type==='knife_gain').total;
  };
  b.pendingKnives.push({hero:make('st_guard'),shots:8});
  assert.equal(discard(),10);
  assert.equal(discard(),12);
  b.pendingKnives.splice(0,1);
  assert.equal(discard(),6);
  b.pendingKnives.pop();
  assert.equal(discard(),6);
  b.pendingKnives.length = 0;
  assert.equal(discard(),2);
  b.pendingKnives = JSON.parse(JSON.stringify(b.pendingKnives));
  assert.equal(discard(),4);
}

{
  const b = battle();
  const attacker = b.slots[0] = make('st_blade'), reserve = make('st_guard');
  b.slotMods = {slot1:['sm_knife'],hand:['hm_knife']};
  const events = E.executeStrike(b,b.slots,[reserve],[attacker,reserve]).events;
  const gains = Array.from(events.filter(e=>e.type==='knife_gain'),e=>[e.heroUid,e.amount,e.total]);
  assert.deepEqual(gains,[[attacker.uid,2,2],[reserve.uid,1,1]]);
  assert.equal(events.filter(e=>e.type==='strike' && e.isKnife).length,3);
  assert.equal(b.pendingKnives.length,0);
}

{
  const b = battle(), brew = make('t_poi_brew');
  b.bossHp = 1;
  const events = E.onBossActAndRoundEnd(b,b.slots,[],b.intent,[brew]);
  assert.equal(b.bossHp,0);
  const growth = events.find(e=>e.type==='stack_growth');
  assert.ok(events.findIndex(e=>e.type==='poison_tick')>=0);
  assert.deepEqual([growth.heroUid,growth.kind,growth.amount,growth.total],[brew.uid,'poison',2,6]);
}
console.log('PASS 施毒倍率、固定及取整加毒、原地删刀与读档、出手和手末蓄刀、回合末毒杀成长');

// 成长和荆棘会隔开攻击与施毒。出手前强化、手末加毒须留在各自动作上。
{
  const b=battle(), hand=['t_poi_fang','u_poi_corroder','t_poi_blood','st_guard','st_scout','st_guard'].map(make);
  hand[1].soulSeal='s_frenzy';
  Object.assign(b,{hand,slots:hand.slice(0,3),bossPoison:0,bossThorns:true,slotMods:{slot2:['sm_poison'],hand:['hm_poison']}});
  const events=E.executeStrike(b,b.slots,hand.slice(3),hand).events;
  const gains=Array.from(events.filter(e=>e.type==='poison_apply'),e=>[e.stacks,e.poisonHit]);
  assert.deepEqual(gains,[[7,1],[4,undefined],[11,2],[3,2],[3,3],[9,undefined]]);
  assert.equal(events.find(e=>e.poisonSpent===12).heroUid,hand[2].uid);
  console.log('PASS 荆棘、战狂印、阵位加毒、吞毒归属和手末加毒');
}
