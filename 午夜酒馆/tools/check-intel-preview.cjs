// node tools/check-intel-preview.cjs — 对照真实出手、敌人行动和回合末事件。
'use strict';
const assert = require('node:assert/strict');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const G = loadGame({seed:1224});
const {D,E} = G;
const blade = 'st_blade';
let count = 0;

function play(kind, {state={}, cfg={}, ids=[blade], held=3, mark, skipRows=false}={}) {
  const sim = new SimRun(G,{themes:['frost','poison','summon'],heroId:'hero_02',noAffix:true});
  sim.startNewRun();
  sim.run.relics=[];
  sim.startWaveBattle(1);
  const b=sim.battle;
  Object.assign(b,{
    round:1, chapter:4, hitCount:0, squadHp:90, squadMaxHp:100, squadShield:0,
    bossHp:800, bossMaxHp:1000, bossShield:0, bossPoison:0, bossBreakThreshold:100,
    bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:0,heavyDmg:40,hitMult:1,
      shieldGain:90,cycle:[kind],...cfg},
    drawPile:[], discardPile:[], exhaustPile:[], slots:[null,null,null],
    hand:Array.from({length:held},()=>D.makeHeroInstance(blade)), ...state
  });
  sim.prepareBossIntent();
  assert.equal(b.intent.kind,kind);
  if (mark!=null) b.intent.markIdx=b.roundMarkIdx=mark;
  E.onRoundStart(b,sim.run.roster);
  const hand=b.hand.slice();
  b.slots.splice(0,ids.length,...ids.map(id=>id && D.makeHeroInstance(id)));
  b.hand.push(...b.slots.filter(Boolean));
  sim.run.roster=b.hand.slice();
  const snapshot=JSON.stringify(b);
  const f=E.forecast(b,b.slots,hand);
  assert.equal(JSON.stringify(b),snapshot,kind+' 预估污染战局');
  assert.ok((skipRows || f.intel.length>0) && f.intel.length<=3,kind+' 情报条数');
  for (const row of f.intel) {
    assert.equal(row.length,2);
    assert.ok(row.every(v=>typeof v==='string' && v && !/NaN|undefined|null/.test(v)));
  }
  const info=Object.fromEntries(f.intel);
  const r=E.executeStrike(b,b.slots,hand,sim.run.roster);
  const end=b.bossHp<=0?[]:E.onBossActAndRoundEnd(b,b.slots,hand,b.intent,sim.run.roster);
  const attack=end.find(e=>e.type==='boss_attack');
  assert.equal(f.incomingDmg,attack?.rawDmg||0);
  count++;
  return {b,f,info,attack,end,r};
}
for (const kind of Object.keys(D.BOSS_ACTIONS)) play(kind);
{
  const {info,attack}=play('weak',{state:{bossShield:20,bossPoison:8}});
  assert.deepEqual(info,{'敌方失血':'40'});
  assert.equal(attack.rawDmg,10);
  assert.equal(play('weak',{state:{bossHp:5},skipRows:true}).f.intel.length,0);
  assert.equal(play('weak',{state:{bossFrozen:true,frozenSkip:true},skipRows:true}).f.intel.length,0);
}
{
  const {info,r}=play('thorns',{state:{bossHp:10},ids:[blade,blade],cfg:{thornDamage:7}});
  assert.equal(info.反刺次数,r.events.filter(e=>e.type==='thorns_hit').length+'次');
  assert.equal(info.每次反伤,'7');
  assert.equal(play('thorns',{state:{bossFrozen:true,frozenSkip:true},ids:['u_disc_juggler']}).info.反刺次数,'1次');
}
{
  const {info,attack}=play('sweep');
  assert.equal(info.留手牌,'3张');
  assert.equal(info.横扫增伤,'+30%');
  assert.equal(attack.rawDmg,52);
  const multi=play('multi',{cfg:{multiShare:.25}});
  assert.equal(multi.info.连斩,'12 × '+multi.attack.segs+'段');
  assert.equal(multi.info.每段用盾,'25%');
}
{
  const {info,end}=play('channel',{cfg:{cycle:['channel','heavy'],channelPct:.2},state:{bossPoison:4}});
  assert.equal(info.回复上限,'200');
  assert.equal(info.本轮回复,String(end.find(e=>e.type==='boss_heal').amount));
  assert.equal(info.打断还差,'60');
  assert.equal(play('channel',{state:{bossPoison:4}}).info.打断还差,'20');
  const charge=play('charge',{state:{bossPoison:4}});
  assert.equal(charge.info.打断还差,String(100-charge.b.chargeDealt));
  assert.equal(charge.info.蓄力斩削弱,'80%');
  assert.equal(play('chargehit',{state:{chargeDealt:80}}).info.蓄力斩削弱,'80%');
}
{
  const shield=play('shield',{state:{bossShield:90}});
  assert.equal(shield.info.回合末盾,String(shield.b.bossShield));
  const hit=play('heavy',{state:{bossShield:100,bossShieldGained:100}});
  assert.equal(hit.info.魔盾增伤,'+30%');
  assert.equal(hit.attack.rawDmg,52);
  const siege=play('siege',{ids:[blade,'u_sac_glutton',blade]});
  assert.equal(siege.info.空位,'1个');
  assert.equal(siege.b.nextHitBonusPct,.25);
  assert.equal(play('siege',{cfg:{middleTrap:true}}).info.围堵增伤,'+0%');
  const rage=play('rage',{state:{bossRagePct:.2}});
  assert.equal(rage.info.蓄怒后增伤,'+'+Math.round(rage.b.bossRagePct*100)+'%');
  const drain=play('drain',{state:{squadShield:20}});
  assert.equal(drain.info.敌方吸血,String(drain.end.find(e=>e.type==='boss_heal').amount));
  assert.equal(play('mark',{mark:0}).info.承伤比例,'50%');
  assert.equal(play('mark',{mark:2}).info.承伤比例,'100%');
}
{
  const frozen = play('weak',{state:{bossFrozen:true,frozenSkip:true},cfg:{traits:['oppress'],expedition:true},held:2});
  assert.deepEqual(frozen.info,{'受威压':'2张'});
  assert.equal(play('mirror').info.阵位互换, '1 ↔ 3');
  const hunt = play('prep',{cfg:{elite:9,eliteActions:['寻敌','追影斩'],cycle:['prep','heavy']}});
  assert.equal(hunt.info.下回合,'追影斩');
}
for (let elite=0;elite<12;elite++) {
  const round=[1,1,1,1,1,3,2,1,2,2,2,1][elite];
  const kind=round===2?'heavy':'prep';
  const {b,info,attack}=play(kind,{cfg:{elite},state:{round,bossPoison:8,swapActions:3,squadShield:50,lamps:7}});
  if (elite===1) assert.equal(info.下轮减半,(b.echoIndex+1)+'号位');
  if (elite===2) assert.equal(info.剩余熔甲,b.plates+'层');
  if (elite===5) assert.equal(info.蜕皮余毒,b.bossPoison+'层');
  if (elite===6) assert.equal(info.追击增伤,'+40%');
  if (elite===7) assert.equal(info.取回还差,'30');
  if (elite===8) assert.equal(info.震盾后,String(attack.blocked));
  if (elite===9) assert.equal(info.追猎增伤,'+0%');
  if (elite===10) assert.equal(info.齐射增伤,'+50%');
  if (elite===11) assert.equal(info.还魂上限,'250');
}
console.log('敌人情报预估与实战对照通过',count,'场，覆盖 22 招和 12 位精英');
