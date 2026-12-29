// node tools/check-stack-feedback.cjs — 档位边界、合批、毒层变化、存档和连锁。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const game = loadGame({seed:12});
const {sandbox, D, E} = game;
for (const file of ['damageNumbers','stackFeedback','v14Battle']) {
  vm.runInContext(fs.readFileSync(require.resolve('../js/'+file+'.js'),'utf8'),sandbox);
}
const MT = sandbox.MT;
const stage = Object.create(MT.V14BattleStage.prototype);
const fx = new MT.StackFeedback();
Object.assign(stage,{stackFx:fx, bladeChargeOrbs:[], speed:1, renderScale:1, running:true});
let calls=0;
MT.audio = {playKnifeGain:()=>calls++, playPoisonApply:()=>calls++};
function find(kind) {return fx.items.find(p=>p.kind===kind)}
for (const [kind, thresholds] of [['knife',[1,4,10,50]], ['poison',[1,10,50,200]]]) {
  for (const [grade, start] of thresholds.entries()) {
    for (const n of [start,(thresholds[grade+1]||1e12)-1]) {
      fx.clear();
      fx.gain(kind,n,n,{});
      fx.update(1/60,stage);
      assert.equal(find(kind).grade,grade);
      assert.ok(find(kind).duration<=.92);
      fx.update(1,stage);
      assert.equal(fx.items.length,0);
    }
  }
}
for (const speed of [1,4,2]) {
  stage.speed=speed;
  fx.clear(); calls=0;
  const group={};
  for(let i=1;i<=120;i++){
    fx.gain('poison',1,i,group);
    fx.update(1/120,stage);
  }
  assert.ok(calls>0 && calls<=(speed===1?8:6));
  assert.equal(find('poison').amount,120);
  assert.equal(fx.items.length,1);
}
const sim = new SimRun(game,{themes:['discard','poison','frost'],heroId:'hero_02',noAffix:true});
sim.startNewRun();
sim.startWaveBattle(1);
const b=sim.battle, make=id=>D.makeHeroInstance(id);
const cloak=make('t_disc_knife'),shadow=make('t_disc_knife'),prior=make('u_disc_juggler');
shadow.isTemporary=true;
Object.assign(b,{relics:[],hand:[cloak,shadow],slots:[null,null,null],pendingKnives:[{hero:prior,shots:5}],discardsLeft:3});
const before=JSON.stringify(b);
assert.equal(E.forecastDiscard(b,new Set([cloak.uid])).knives,2);
assert.equal(JSON.stringify(b),before);
const discard=h=>E.onDiscard(b,[h],[],[cloak,shadow]).events;
const first=discard(cloak);
assert.equal(first.find(e=>e.type==='knife_gain').total,7);
assert.equal(first.find(e=>e.type==='stack_growth').total,3);
const temp=discard(shadow);
assert.equal(temp.find(e=>e.type==='knife_gain').total,9);
assert.ok(!temp.some(e=>e.type==='stack_growth'));
b.pendingKnives=JSON.parse(JSON.stringify(b.pendingKnives));
assert.equal(discard(cloak).find(e=>e.type==='knife_gain').total,12);
b.pendingKnives=[];
assert.equal(discard(cloak).find(e=>e.type==='knife_gain').total,4);
(async()=>{
  fx.clear();
  let status=0,hud=0;
  const hooks={onBossStatus(ev){status=ev.poison??status+ev.addPoison;hud++}};
  const gain=(stacks,total)=>({type:'poison_apply',stacks,total});
  const spend=(poisonSpent,poison)=>({type:'boss_status',poisonSpent,poison});
  await stage.playEvents([gain(3,3),gain(4,7),spend(3,4)],hooks);
  fx.update(.016,stage);
  assert.equal(status,4);
  assert.equal(hud,2);
  assert.equal(find('spent').text,'吞毒 3');
  assert.equal(find('poison').amount,7);
  await stage.playEvents([{...gain(4,8),poisonDouble:true},gain(3,11),spend(5,6)],hooks);
  fx.update(.016,stage);
  assert.equal(status,6);
  assert.equal(find('poison').text,'剧毒 ×2 +3');
  assert.equal(find('poison').detail,'4 → 11');
  assert.equal(find('spent').text,'吞毒 5');
  fx.settlePoison(3);
  assert.equal(find('poison').detail,'结算 11 → 3 层');
  fx.clear();
  await stage.playEvents([{...gain(12,18),poisonBefore:6,poisonFactor:3},gain(4,22)],hooks);
  fx.update(.016,stage);
  assert.equal(find('poison').text,'剧毒 ×3 +4');
  assert.equal(find('poison').detail,'6 → 22');
  await stage.playEvents([spend(11,11)],hooks);
  assert.equal(find('poison'),undefined);
  assert.equal(find('spent').detail,'剩 11 层');
  await stage.playEvents([gain(1,12)],hooks);
  fx.settlePoison(8,12);
  fx.update(.016,stage);
  assert.equal(find('spent'),undefined);
  assert.equal(find('poison').detail,'结算 12 → 8 层');
  const group={};
  fx.growth({kind:'knife',heroUid:1,name:'披风',amount:1},group);
  fx.growth({kind:'knife',heroUid:2,name:'斥候',amount:2},group);
  fx.update(.001,stage);
  assert.match(find('knifeGrowth').text,/2张牌.*合计\+3/);
  fx.update(.48,stage);
  assert.equal(find('poison'),undefined,'2× 旧提示需及时退场');
  fx.clear();assert.equal(fx.items.length,0);
  for(let i=1;i<=10000;i++) fx.growth({kind:'knife',heroUid:i,name:'披风',amount:1},group);
  assert.equal(find('knifeGrowth').text,undefined);
  fx.update(.016,stage);
  assert.equal(find('knifeGrowth').text,'披风×10000  永久蓄刀各+1');
  assert.equal(fx.items.length,1);
  fx.clear();
  console.log('PASS 四档边界、音效频率、读档续蓄、影子牌、增减分离、翻倍追毒、毒爆余量');
})().catch(e=>{console.error(e);process.exitCode=1});
