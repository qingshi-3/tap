// node tools/check-forecast.cjs
// 真实 prepareBossIntent → 预估 → 我方出手 → 首领行动与回合末。
// 对照事件与实际战局，避免只比对预估和出手返回的同源字段。
'use strict';
const assert = require('node:assert/strict');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const G = loadGame({seed:1212});
const {D,E} = G;
const blade = 'st_blade';
const card = id => id && D.makeHeroInstance(id);
const errors = [];
let total = 0;
function test(label, fn) {
  total++;
  try { fn(); }
  catch (e) { errors.push(label + ' — ' + e.message); }
}

function battle(kind, opts={}) {
  const sim = new SimRun(G,{themes:['frost','poison','summon'],heroId:opts.hero || 'hero_02',noAffix:true});
  sim.startNewRun();
  sim.run.relics=(opts.relics||[]).map(id=>D.makeRelicInstance(D.RELICS.find(r=>r.id===id)));
  sim.startWaveBattle(1);
  const b=sim.battle;
  Object.assign(b,{
    round:1, chapter:4, hitCount:0, squadHp:90, squadMaxHp:100, squadShield:0,
    bossHp:800, bossMaxHp:1000, bossShield:0, bossPoison:3, bossBreakThreshold:100,
    bossCfg:{...b.bossCfg,traits:[],armor:0,bulwarkPct:0,heavyDmg:40,hitMult:1,
      shieldGain:90,cycle:[kind,kind==='charge'?'chargehit':'heavy'],...opts.cfg},
    drawPile:[], discardPile:[], exhaustPile:[], slots:[null,null,null],
    hand:Array.from({length:6},()=>card(blade)), ...opts.state
  });
  Object.assign(b.heroPassive.evoFx,opts.fx);
  sim.run.roster=b.hand.slice();
  sim.prepareBossIntent();
  assert.equal(b.intent.kind,kind,'实际招式');
  E.onRoundStart(b,sim.run.roster);
  if (opts.ids) {
    b.slots=opts.ids.map(card);
    b.hand=[...b.slots.filter(Boolean),...(opts.held||[]).map(card)];
    sim.run.roster=b.hand.slice();
  } else {
    const free=b.hand.filter(h=>h.uid!==b.disarmedUid);
    b.slots=[free[0],free[1],null];
  }
  const hand=b.hand.filter(h=>!b.slots.includes(h));
  if (opts.mark!=null) b.intent.markIdx=b.roundMarkIdx=opts.mark;
  return {sim,b,hand};
}

function play({sim,b,hand}) {
  const {slots,intent}=b;
  const before=JSON.stringify([b,hand,sim.run.roster]);
  const fc=E.forecast(b,slots,hand);
  assert.equal(JSON.stringify([b,hand,sim.run.roster]),before,'预估污染战局');
  const r=E.executeStrike(b,slots,hand,sim.run.roster);
  const killed=b.bossHp<=0;
  assert.equal(fc.willDirectKill,killed,'直接击杀');
  // 多名队员提前击杀时，预估保留整队的输出潜力。该情形单独验证。
  if (!killed) {
    assert.equal(fc.directDmg,r.directDmg,'直接伤害');
    assert.equal(fc.beforeHitHp,b.squadHp,'首领出手前生命');
    assert.equal(fc.shieldTotal,b.squadShield,'首领出手前护盾');
    assert.equal(fc.enemySkip,Boolean(b.bossStunned || (b.bossFrozen && b.frozenSkip)),'跳过行动');
    const thorn=r.events.filter(e=>e.type==='thorns_hit');
    assert.equal(fc.thornBlocked,thorn.reduce((n,e)=>n+e.blocked,0),'反刺格挡');
    assert.equal(fc.thornLost,thorn.reduce((n,e)=>n+e.lost,0),'反刺掉血');
  }
  const end=killed?[]:E.onBossActAndRoundEnd(b,slots,hand,intent,sim.run.roster);
  const attack=end.find(e=>e.type==='boss_attack');
  assert.equal(fc.incomingDmg,attack?.rawDmg??0,'出伤');
  assert.equal(fc.incomingBlocked,attack?.blocked??0,'格挡');
  assert.equal(fc.incomingLost,attack?.hpLost??0,'破盾伤害');
  assert.equal(fc.incomingHealed,attack?.healed??0,'回春');
  assert.equal(fc.survivesHit,b.squadHp>0,'致命与锁血');
  if (!killed) assert.equal(fc.retainedShield,b.squadShield,'回合末实际留盾');
  assert.equal(fc.channelHeal,end.find(e=>e.type==='boss_heal'&&e.label==='读条回复')?.amount??0,'读条回复量');
  const ticks=end.filter(e=>e.type==='poison_tick');
  assert.equal(fc.poisonEndDmg,ticks.reduce((n,e)=>n+e.dmg,0),'实际结算的毒伤');
  assert.equal(fc.willPoisonKill,!killed&&b.bossHp<=0&&ticks.length>0,'毒杀');
  if (intent.kind==='charge'&&!killed) {
    const broke=[...r.events,...end].some(e=>e.type==='boss_break'&&e.chargeOnly);
    assert.equal(fc.willBreak,broke,'蓄力打断');
    assert.equal(fc.chargeLeft,Math.max(0,b.bossBreakThreshold-b.chargeDealt),'蓄力剩余');
  }
  return {fc,r,end,attack,ticks};
}

const actions=Object.keys(D.BOSS_ACTIONS);
assert.equal(actions.length,22);
for (const kind of actions) {
  test(D.BOSS_ACTIONS[kind].name,()=>{
    const s=battle(kind), {b,hand}=s;
    const {r,end,attack}=play(s);
    if (b.intent.cat==='hit') assert.ok(attack);
    if (kind==='prep') assert.equal(attack,undefined);
    if (kind==='heavy') assert.equal(attack.rawDmg,40);
    if (kind==='multi') assert.equal(attack.segs,4);
    if (kind==='burn') assert.equal(b.discardPile.length,2);
    if (kind==='disarm') assert.ok(hand.some(h=>h.uid===b.disarmedUid));
    if (kind==='curse') assert.equal(b.drawPile.filter(h=>h.isCurse).length,2);
    if (kind==='rob') assert.ok(b.robbedCard&&b.nextHitBonusPct>0);
    if (kind==='oppress') assert.ok(hand.every(h=>h.fightAtkPenalty>0));
    if (kind==='lock3') assert.equal(b.slot3Locked,true);
    if (kind==='seal') assert.equal(b.discardSealed,true);
    if (kind==='mirror') assert.equal(r.events.find(e=>e.type==='strike').heroUid,b.slots[1].uid);
    if (kind==='siege') assert.equal(b.nextHitBonusPct,D.RHYTHM.siegePct);
    if (kind==='shield') assert.equal(b.bossShield,90);
    if (kind==='rage') assert.ok(b.bossRagePct>0);
    if (kind==='drain') assert.ok(end.some(e=>e.type==='boss_heal'&&e.label==='吸血'));
  });
}
const one=[blade,null,null];
function sample(label,kind,opts,verify) {
  test(label,()=>{
    const s=battle(kind,{ids:one,...opts});
    const result=play(s);
    verify?.(result,s);
  });
}
for (const kind of ['heavy','multi','weak']) {
  for (const hp of [25,26]) {
    sample(kind+' · '+hp+' 血满盾',kind,{state:{squadHp:hp,squadShield:100},fx:{blockHealPct:.25}},({attack})=>{
      assert.equal(attack.hpLost>0,hp===25,'25% 血量时破盾');
    });
  }
}
sample('点名空位','mark',{mark:2},({attack})=>assert.equal(attack.rawDmg,40));
sample('点名到场','mark',{mark:0},({attack})=>assert.equal(attack.rawDmg,20));
sample('点名后被吞','mark',{ids:[blade,'u_sac_glutton',null],mark:0});
sample('反刺穿盾','thorns',{ids:['u_core_twinblade',null,null],state:{chapter:1}},({fc})=>{
  assert.ok(fc.thornLost>0&&fc.thornBlocked>0);
});
sample('反刺保底 1 血','thorns',{ids:['u_core_twinblade',null,null],state:{squadHp:1,chapter:1}},({fc})=>{
  assert.equal(fc.beforeHitHp,1); assert.equal(fc.thornLost,0);
});
sample('直接斩杀保留整队潜力','heavy',{ids:[blade,blade,blade],state:{bossHp:15}},({fc,r})=>{
  assert.equal(fc.directDmg,120); assert.equal(r.directDmg,40);
});
sample('旧冻结行动前解除','heavy',{state:{bossFrozen:true,frozenSkip:false,bossFrost:2}},({attack})=>assert.equal(attack.rawDmg,36));
sample('当手冻结阻止重击','heavy',{ids:['u_frz_chisel',null,null],state:{bossFrost:8}},({end})=>assert.ok(end.some(e=>e.type==='frozen_skip')));
sample('蓄力按伤害比例削减','charge',{state:{bossPoison:0}},({fc},{sim,b})=>{
  assert.equal(fc.chargeLeft,60); b.round=2; sim.prepareBossIntent(); assert.equal(b.intent.dmg,36);
});
sample('毒伤打断蓄力','charge',{state:{bossPoison:8}},({fc},{sim,b})=>{
  assert.equal(fc.willBreak,true); b.round=2; sim.prepareBossIntent(); assert.equal(b.intent.dmg,0);
});
sample('穿盾后余伤累积蓄力','charge',{state:{bossShield:20,bossPoison:4}},({fc})=>assert.equal(fc.chargeLeft,40));
sample('破绽先反击后跳毒','weak',{state:{bossPoison:4}},({fc})=>{
  assert.equal(fc.directDmg,60); assert.equal(fc.incomingDmg,14); assert.equal(fc.poisonEndDmg,60);
});
sample('破绽被魔盾完全吸收','weak',{state:{bossShield:100}},({fc})=>assert.equal(fc.incomingDmg,0));
sample('读条首段','channel',{cfg:{cycle:['channel','channel','heavy']}},({fc})=>assert.equal(fc.channelHeal,0));
sample('读条回血先于毒杀','channel',{state:{bossHp:90,bossPoison:8}},({fc})=>{
  assert.equal(fc.channelHeal,72); assert.equal(fc.willPoisonKill,false);
});
sample('读条回复上限','channel',{state:{bossHp:999,bossPoison:0}},({fc})=>assert.equal(fc.channelHeal,41));
sample('冻结阻止读条回血','channel',{state:{bossHp:90,bossPoison:8,bossFrozen:true,frozenSkip:true}},({fc})=>{
  assert.equal(fc.channelHeal,0); assert.equal(fc.willPoisonKill,true);
});
sample('吸血抢在毒杀前','drain',{state:{bossHp:90,bossPoison:8}},({fc})=>assert.equal(fc.willPoisonKill,false));
sample('长夜首跳击杀','prep',{state:{bossHp:90,bossPoison:8},relics:['r_l2_night']},({ticks})=>assert.equal(ticks.length,1));
sample('长夜第二跳击杀','prep',{state:{bossHp:160,bossPoison:8},relics:['r_l2_night']},({ticks,fc})=>{
  assert.equal(ticks.length,2); assert.equal(fc.willPoisonKill,true);
});
sample('长夜与壁垒','prep',{state:{bossPoison:8},cfg:{bulwarkPct:.1},relics:['r_l2_night']},({fc})=>assert.equal(fc.poisonEndDmg,60));
const lethal={squadHp:5,bossPoison:8,bossHp:90,squadShield:30};
sample('小队先阵亡','heavy',{state:lethal},({fc})=>assert.equal(fc.willPoisonKill,false));
sample('回春与血十字锁血','heavy',{state:lethal,fx:{blockHealPct:.25},relics:['r_bld_immortal']},({fc},{b})=>{
  assert.equal(fc.incomingHealed,5); assert.equal(b.squadHp,6); assert.equal(fc.willPoisonKill,true);
});
sample('红叶锁血后毒杀','heavy',{state:lethal,hero:'hero_11',fx:{bloodLock:true}},({fc})=>assert.equal(fc.willPoisonKill,true));
sample('红叶锁血已用','heavy',{state:{...lethal,fightBloodLockUsed:true},hero:'hero_11',fx:{bloodLock:true}},({fc})=>assert.equal(fc.survivesHit,false));
test('不灭血十字同场耗尽、下场重置',()=>{
  const opts={ids:one,state:{...lethal,bossHp:900,bossPoison:0},relics:['r_bld_immortal']};
  const first=battle('heavy',opts);
  assert.equal(play(first).fc.survivesHit,true);
  assert.equal(first.b.squadHp,1);
  first.b.round++;
  first.sim.prepareBossIntent();
  E.onRoundStart(first.b,first.sim.run.roster);
  assert.equal(play(first).fc.survivesHit,false);
  const next=battle('heavy',opts);
  next.sim.run.relics=next.b.relics=first.b.relics;
  assert.equal(play(next).fc.survivesHit,true);
  assert.equal(next.b.squadHp,1);
});
test('读条跨回合，前一回合毒伤计入打断',()=>{
  const s=battle('channel',{ids:one,cfg:{cycle:['channel','channel','heavy']},state:{bossPoison:1}});
  assert.equal(play(s).fc.channelHeal,0);
  assert.equal(s.b.channelDealt,50);
  s.b.round++;
  s.sim.prepareBossIntent();
  E.onRoundStart(s.b,s.sim.run.roster);
  assert.equal(play(s).fc.channelHeal,12);
});
test('催化暂停本回合末毒伤',()=>{
  const s=battle('heavy',{hero:'hero_07',ids:one,state:{bossHp:50,bossPoison:15}});
  E.heroSkillClick(s.b);
  const {fc}=play(s);
  assert.equal(fc.poisonEndDmg,0);
  assert.equal(fc.willPoisonKill,false);
  assert.ok(s.b.bossPoison>15);
  assert.equal(fc.catalyzed,true);
  assert.equal(fc.catalyzeGain,s.b.bossPoison-15);
});
sample('围堵按吞噬后的站位','siege',{ids:[blade,'u_sac_glutton',blade]},({fc},{b})=>{
  assert.equal(fc.emptySlots,1);
  assert.equal(fc.emptySlots,b.lastEmptySlots);
  assert.equal(b.nextHitBonusPct,D.RHYTHM.siegePct);
});
sample('主动冻结仍会反刺','thorns',{ids:['u_frz_chisel',null,null],state:{chapter:1,bossFrost:8}},({fc})=>{
  assert.equal(fc.enemySkip,true);
  assert.equal(fc.thornLost+fc.thornBlocked,4);
});
sample('长夜与毒根保底','prep',{hero:'hero_07',state:{bossPoison:3},relics:['r_l2_night'],fx:{poisonFloor:10}},({fc,ticks})=>{
  assert.equal(ticks.length,2);
  assert.equal(fc.poisonEndDmg,130);
});
// 永夜提灯的第二次毒伤发生在衰减之后。仅仍在场或在手的光环能保留层数。
for (const [scenario,ids,held,dmg] of [
  ['在手',one,['u_poi_venomlord'],208],
  ['在场',['u_poi_venomlord',null,null],[],208],
  ['被吞噬',['u_poi_venomlord','u_sac_glutton',null],[],130]
]) {
  sample('碧甲裂爪龙'+scenario,'prep',{ids,held,state:{bossPoison:8},relics:['r_l2_night']},({fc})=>{
    assert.equal(fc.poisonEndDmg,dmg);
  });
}
sample('净体削减回合末毒伤','prep',{state:{bossPoison:10},cfg:{traits:['purity']}},({fc})=>{
  assert.equal(fc.poisonEndDmg,70);
});
sample('破绽反击先致命','weak',{state:{squadHp:2,bossHp:100,bossPoison:10}},({fc})=>{
  assert.equal(fc.survivesHit,false); assert.equal(fc.willPoisonKill,false);
});
sample('魔盾和抢夺加成','heavy',{state:{bossShieldGained:80,bossShield:80,nextHitBonusPct:.3}},({fc})=>{
  assert.equal(fc.incomingDmg,65);
});
if (errors.length) {
  console.error(errors.join('\n'));
  process.exitCode=1;
}
console.log('首领预估与实战 · '+actions.length+' 招 · '+(total-errors.length)+'/'+total+' 场通过');
