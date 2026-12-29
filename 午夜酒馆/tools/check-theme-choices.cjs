// node tools/check-theme-choices.cjs
// 同一手牌先看预估，再执行实战。仅在测试沙箱里固定抛币与掷骰结果。
'use strict';
const assert = require('node:assert/strict');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const G = loadGame({seed:1212});
const {D,E,RNG} = G;
const card = id => id && D.makeHeroInstance(id);
const relic = id => D.makeRelicInstance(D.RELICS.find(r => r.id===id));
function setup(ids, held=[], items=[]) {
  const sim = new SimRun(G, {themes:['discard','frost','poison'], heroId:'hero_02', noAffix:true});
  sim.startNewRun();
  sim.run.relics = items.map(relic);
  sim.startWaveBattle(1);
  const b = sim.battle;
  b.bossCfg = {...b.bossCfg, traits:[], armor:0, bulwarkPct:0};
  b.intent = {kind:'heavy',cat:'hit',dmg:20};
  b.bossHp = b.bossMaxHp = 9999;
  b.squadHp = b.squadMaxHp = 100;
  b.gold = 10;
  b.slots = Array.from({length:3}, (_,i)=>card(ids[i] || null));
  b.hand = [...b.slots.filter(Boolean),...held.map(card)];
  b.drawPile=[]; b.discardPile=[]; b.exhaustPile=[];
  return b;
}

function play(b, win=false) {
  const held = b.hand.filter(h => !b.slots.includes(h));
  const before = JSON.stringify(b);
  const fc = E.forecast(b,b.slots,held,{luck:win?'win':'lose'});
  assert.equal(JSON.stringify(b),before,'预估应保留所有原始状态');
  const {chance,rollInt}=RNG;
  let res;
  try {
    RNG.chance = () => win;
    RNG.rollInt = (lo,hi) => win ? hi : lo;
    res = E.executeStrike(b,b.slots,held,b.hand);
  } finally { Object.assign(RNG,{chance,rollInt}); }
  const label = b.hand.map(h=>h.tplId).concat(b.relics.map(r=>r.id)).join('/');
  for (const k of ['directDmg','shieldTotal','incomingLost','poisonEndDmg','hits']) {
    assert(Number.isFinite(fc[k]),label+' '+k);
    assert.equal(res[k],fc[k],label+' '+k);
  }
  return {...res,strikes:res.events.filter(e=>e.type==='strike')};
}
function marked(id,ins,text) {
  const h = card(id);
  assert.equal(D.unitDescMarked(h),D.ALL_HERO_MAP[id].desc);
  const s = D.unitDescMarked(h,ins);
  assert(s.includes(D.GOLD_OPEN+text+D.GOLD_CLOSE),s);
}

for (const [n,amount] of [[1,68],[2,54],[3,40]]) {
  const ids = Array(n).fill('st_blade');
  const r=play(setup(ids,['u_hnd_bard']));
  assert.equal(r.strikes[0].dmg,amount);
  assert.equal(play(setup(ids,['t_hnd_steel'])).strikes[0].dmg,50);
}
assert.equal(play(setup(['st_blade'], ['u_hnd_bard','u_hnd_hiddenking'])).directDmg,96);
marked('u_hnd_bard','s_resonance','70');
console.log('✓ 留手：满阵、空一位、空两位与白霜晶豹对照，炽刃王与共鸣印');

for (const win of [false,true]) {
  const b = setup(['u_dic_cardsharp']);
  const r=play(b,win);
  assert.equal(r.directDmg,win?61:47);
  assert.equal(r.shieldTotal-r.defTotal,win?0:20);
  assert.equal(b.waveBadLuck||0,win?0:1);
  const stone=play(setup(['t_dic_coin']),win);
  assert(stone.directDmg>r.directDmg);
  assert.equal(stone.shieldTotal,stone.defTotal);
  for (const [id,profit] of [['u_dic_luckycat',win?2:0],['u_hnd_purse',1]]) {
    const h=setup(['st_blade'],[id]);
    play(h,win);
    assert.equal(h.gold,10+profit);
    const on=setup([id]);
    play(on,win);
    assert.equal(on.gold,10);
  }
}
marked('u_dic_cardsharp','w_solar','140');
marked('u_dic_cardsharp','w_solar','60');
const pity = setup(['u_dic_cardsharp']);
pity.waveBadLuck=3;
assert.equal(play(pity).directDmg,61);
assert.equal(pity.waveBadLuck,0);
console.log('✓ 奇运与通用：两种抛币方向、厄运必中、正反面护盾、稳定与随机留手收入');

for(const hp of [1,30,31,100]) {
  const b = setup(['u_bld_cutthroat']);
  b.squadHp = hp;
  const r = play(b);
  assert.equal(r.shieldTotal-r.defTotal,hp<=30?24:0);
  assert.equal(r.directDmg,hp<=30?68:38);
  assert.equal(b.squadHp,hp);
}
marked('u_bld_cutthroat','w_solar','2.6');
{
  const b = setup(['u_bld_berserker','u_bld_cutthroat']);
  b.squadHp=35;
  const r=play(b);
  assert.equal(b.squadHp,30);
  assert.equal(r.shieldTotal-r.defTotal,24);
}
console.log('✓ 燃血：出手时血线判定、前一人压到阈值、低血无需再扣血');

for (const n of [0,14,15,30]) {
  const b=setup(['u_poi_burst']); b.bossPoison=n;
  const r=play(b);
  assert.equal(r.hits,n>=15?2:1);
  assert.equal(b.bossPoison,n);
}
for (const right of [true,false]) {
  const ids=['st_app_poison','u_poi_burst'];
  const b=setup(right?ids:ids.reverse()); b.bossPoison=10;
  const hero=b.slots[right?1:0];
  hero.weaponRune='w_poison';
  const n=right?2:1;
  const r=play(b);
  assert.equal(r.strikes.filter(e=>e.heroUid===hero.uid).length,n);
  assert.equal(b.bossPoison,15+n*D.INS_NUM.poison);
}
console.log('✓ 剧毒：0/14/15/30 层、学徒先后手、每次再动独立触发兵纹且不消耗毒');

{
  const b = setup(['u_sac_lich']);
  // 先由别人退场，再抽到冥魔后。本场计数追溯，退场者自己的技能只在事件当时检查光环。
  const slots=b.slots, hand=b.hand;
  b.slots=[null,null,null]; b.hand=[];
  const victim=card('t_sac_legacy');
  E.triggerExhaustHooks(b,victim,[victim],[],false);
  b.slots=slots; b.hand=hand;
  assert.equal(b.waveExhaustCount,1);
  assert.equal(b.fightTeamAtkBonus,20);
  assert.equal(play(b).directDmg,60);
}
for (const seal of [null,'s_resonance']) {
  const b=setup(['t_sac_legacy','u_sac_glutton'],['u_sac_lich']);
  b.hand[2].soulSeal=seal;
  play(b);
  assert.equal(b.waveExhaustCount,1);
  assert.equal(b.fightTeamAtkBonus,seal?60:40);
}
marked('u_sac_lich','s_resonance','2');
marked('u_sac_lich','w_solar','30');
console.log('✓ 献祭：后抽追溯伤害，已结算的遗言不补发，在手时放大新退场者的遗言');

for (const freezer of ['st_app_frost','u_frz_chisel']) {
  const b=setup([freezer]);
  const h=card('u_frz_warden');
  E.onDiscard(b,[h],b.hand,[h,...b.hand]);
  assert.equal(b.bossFrost,8);
  assert(play(b).enemySkip);
  assert.equal(b.bossFrost,0);
  assert.equal(E.freezeAtOf(b),12);
}
for (const n of [0,1,3]) {
  const b=setup(['u_frz_warden'],[],['r_duo_iceknife']);
  if(n) b.pendingKnives=[{hero:card('st_blade'),shots:n}];
  play(b);
  assert.equal(b.bossFrost,3+n*2);
}
console.log('✓ 换牌与极寒：弃蓝焰狂蛮接两种冻结，后续门槛，多把飞刀与普通命中');

// 共鸣只作用于广播被动。临时卡不叠加，单位与站位都有印时也只加一次。
for (const [king,temporary,damage] of [[false,false,96],[true,false,124],[true,true,68]]) {
  const b=setup(['st_blade'],king?['u_hnd_bard','u_hnd_hiddenking']:['u_hnd_bard']);
  Object.assign(b.hand[1],{soulSeal:'s_resonance',isTemporary:temporary});
  assert.equal(play(b).directDmg,damage);
}
for(const onCard of [true,false]) {
  const b=setup(['st_blade','u_core_squire']);
  if(onCard) b.slots[1].soulSeal='s_resonance';
  b.slotRunes=[{}, {s:'s_resonance'}, {}];
  assert.equal(play(b).strikes[0].dmg,72);
}
{
  const b=setup(['st_blade'],['u_hnd_ambusher','u_dic_luckycat','u_frz_queen']);
  for(const h of b.hand.slice(1)) h.soulSeal='s_resonance';
  const r=play(b,true);
  assert.equal(r.hits,3);
  assert.equal(b.gold,12,'共鸣不放大金币行');
  assert.equal(E.freezeAtOf(b),2);
  assert.equal(G.FX.limitPips(b.hand[1],b)[0].max,2);
  const guard=card('u_disc_shieldtoss');
  guard.soulSeal='s_resonance';
  const before=b.squadShield;
  E.onDiscard(b,[guard],b.hand,b.hand);
  assert.equal(b.squadShield-before,24);
}
for(const id of ['st_blade','u_disc_shieldtoss','u_poi_burst','u_core_peddler','u_hnd_purse'])
  assert(!D.unitInsUsable(card(id),'s_resonance'),id);
console.log('✓ 共鸣：光环、炽刃王、临时卡、站位、常驻乘法、追打上限、金币、被弃与无效目标');

for(const h of D.SHOP_HEROES) {
  for (const ins of [null,'w_solar','s_resonance']) {
    const desc = D.unitDescMarked(card(h.id),ins);
    assert(desc && !/[{}]|undefined|NaN/.test(desc), h.id);
    if(ins && D.unitInsUsable(h,ins)) assert(desc.includes(D.GOLD_OPEN),h.id+' '+ins);
  }
  play(setup(['st_scout',h.id,'st_blade'],['st_app_poison','st_guard']));
  play(setup(['st_scout','st_blade'],[h.id]));
}
for(const r of D.RELICS) play(setup(['st_scout','st_blade','st_drummer'],['st_guard'],[r.id]));
console.log('✓ 预估与实战一致：'+D.SHOP_HEROES.length+' 张招募单位逐张上阵、留手与三种描述，'+D.RELICS.length+' 件秘宝逐件装入');

// 先应用的增伤倍率不能覆盖连抛累计的正面数。
for (let wins=0; wins<=3; wins++) {
  const b=setup(['u_dic_jester']);
  const h=b.slots[0], base=h.atk;
  let tosses=0;
  const chance=RNG.chance;
  try {
    RNG.chance=()=>tosses++<wins;
    E.executeStrike(b,b.slots,[],b.hand);
  } finally { RNG.chance=chance; }
  assert.equal(tosses,Math.min(wins+1,3));
  assert.equal(h.atk-base,wins*6);
}
console.log('✓ 碧钢重装机连抛 0 至 3 次正面，永久攻击分别增加 0、6、12、18');
