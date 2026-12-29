// node tools/check-build-choices.cjs
// 用真实战斗和商店数据复现五项购牌取舍。固定手牌，不写战报、不依赖浏览器。
'use strict';
const assert = require('node:assert/strict');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const G = loadGame({seed: 1212});
const {D, E, FX} = G;
const card = id => D.makeHeroInstance(id);
const relic = id => D.makeRelicInstance(D.RELICS.find(r => r.id === id));

function setup(ids, items=[]) {
  const sim = new SimRun(G, {themes:['summon','discard','poison'], heroId:'hero_02', noAffix:true});
  sim.startNewRun();
  sim.run.relics = items.map(relic);
  sim.startWaveBattle(1);
  const b = sim.battle;
  b.bossCfg = {...b.bossCfg, traits:[], armor:0, bulwarkPct:0};
  b.intent = {kind:'heavy',cat:'hit',dmg:90};
  b.bossHp = b.bossMaxHp = 9999;
  b.slots = ids.map(id => id ? card(id) : null);
  b.hand = b.slots.filter(Boolean);
  b.drawPile=[]; b.discardPile=[]; b.exhaustPile=[];
  sim.run.roster = b.hand.slice();
  return b;
}
function play(b) {
  const before = JSON.stringify(b);
  const fc = E.forecast(b,b.slots,[]);
  assert.equal(JSON.stringify(b),before,'预估应保留原卡攻击、秘宝计数和 Boss 状态');
  const res = E.executeStrike(b,b.slots,[],b.hand);
  for (const k of ['directDmg','shieldTotal','poisonEndDmg','hits']) assert.equal(res[k],fc[k],k);
  return {...res, strikes:res.events.filter(e=>e.type==='strike')};
}

// 相同 40 攻祭品，两种吞噬者都只让一人退场。饕餮魔口额外继承 10 个百分点。
for (const [id, gain, extra] of [['t_sac_devour',6,0],['u_sac_glutton',4,28]]) {
  for (const stomach of [false,true]) {
    const b = setup(['st_blade',id,null], stomach?['r_sac_stomach']:[]);
    b.heroPassive.evoFx.mods = {'开打时触发':1};
    const [victim,eater] = b.slots;
    const atk = eater.atk;
    const r = play(b);
    assert.equal(r.devouredUids.length,1);
    assert.equal(r.devouredUids[0],victim.uid);
    assert.equal(eater.atk,atk+gain+(stomach?4:0));
    assert.equal(r.shieldTotal-r.defTotal,extra);
    assert.equal(r.strikes.length,1);
    assert.equal(r.strikes[0].heroUid,eater.uid);
  }
}
for (const ids of [['u_sac_glutton','st_blade',null],['st_blade',null,'u_sac_glutton']]) {
  const r = play(setup(ids));
  assert.equal(r.devouredUids.length,0);
  assert.equal(r.shieldTotal,r.defTotal,'右邻空缺时不加盾');
}
console.log('✓ 吞噬与守值分列、左右站位、开打重复触发、饕餮魔口');

const blade = 'u_core_executioner';
for (const [ids,count] of [
  [['st_scout',null,blade],2],
  [['st_blade','st_blade',blade],1],
  [['st_scout',blade,null],1],
  [[blade,'st_scout',null],1]
]) {
  const r = play(setup(ids));
  assert.equal(r.strikes.filter(e=>e.templateId===blade).length,count);
}
{
  const b = setup(['st_scout',null,blade],['r_retrig_scale']);
  const sword = b.slots[2], ball=b.relics[0];
  sword.soulSeal='s_double';
  sword.weaponRune='w_poison';
  const hits = play(b).strikes.filter(e=>e.templateId===blade);
  assert.equal(hits.length,3,'本体、易伤额外行动、双击印各一次');
  assert.equal(hits.filter(e=>e.isRetrigger).length,2);
  assert.equal(b.bossPoison,3*D.INS_NUM.poison);
  assert.equal(FX.statusText(ball,b),'本场 +20%');
  assert.equal(FX.statusText(ball,{}),'本场 +0%');
  assert.ok(hits[0].dmg < hits[1].dmg && hits[1].dmg < hits[2].dmg);
}
{
  const hits = play(setup(['st_blade','st_blade','u_core_tactician'])).strikes;
  assert.equal(hits.length,3);
  assert.equal(hits[2].dmg,60,'白衣焰弓手仍按此前两段增伤 50%');
}
console.log('✓ 赤巾客易伤联动、双击印和兵纹、回响晶球递增和跨场归零、白衣焰弓手累积');
for (const n of [0,1,3]) {
  const b = setup(['st_blade',null,null],['r_duo_venomknife']);
  if (n) b.pendingKnives=[{hero:card('st_blade'),shots:n}];
  const r = play(b);
  assert.equal(r.strikes.filter(e=>e.isKnife).length,n);
  assert.equal(b.bossPoison||0,n*4);
}
console.log('✓ 淬毒苦无按每把飞刀结算，普通命中不加毒');

for (const stacks of [0,1,9,30,31]) {
  for (const solar of [false,true]) {
    const b = setup(['u_poi_miasma',null,null]);
    b.bossPoison=stacks;
    const h=b.slots[0];
    if (solar) h.weaponRune='w_solar';
    const desc = D.unitDescMarked(h);
    if (solar) assert.ok(desc.includes(D.GOLD_OPEN+'3'+D.GOLD_CLOSE+' 倍'));
    else assert.equal(desc,D.ALL_HERO_MAP.u_poi_miasma.desc);
    const r=play(b);
    const burst=r.events.filter(e=>e.type==='poison_detonate');
    assert.equal(burst.length,stacks?1:0);
    if (stacks) {
      assert.equal(burst[0].dmg,stacks*D.BASE_POISON_PER_STACK*(solar?3:1.5));
      assert.equal(burst[0].poisonAfter,Math.floor(stacks/2));
    }
    assert.equal(b.bossPoison,Math.floor(stacks/2)+5);
    assert.equal(r.poisonEndDmg,b.bossPoison*D.BASE_POISON_PER_STACK);
  }
}
for (const solar of [false, true]) {
  const b = setup(['t_poi_lord',null,null]);
  const h=b.slots[0];
  if (solar) D.equipInscriptionOnHero(h,'w_solar');
  assert.ok(D.unitDescMarked(h).includes(solar ? D.GOLD_OPEN+'3.2'+D.GOLD_CLOSE+' 倍' : '1.6 倍'));
  b.bossPoison=31;
  const hit=play(b).events.find(e=>e.type==='poison_detonate');
  assert.equal(hit.dmg,solar ? 992 : 496);
  assert.equal(hit.poisonAfter,31);
  assert.equal(b.bossPoison,31);
}
{
  const b=setup(['t_poi_lord','u_poi_venomlord',null],['r_poi_fuse']);
  b.bossPoison=100;
  const result=play(b);
  assert.equal(result.events.find(e=>e.type==='poison_detonate').dmg,2704);
  assert.equal(result.poisonEndDmg,1300);
  assert.equal(b.bossPoison,100);
}
console.log('✓ 獠牙毒犀零层、奇偶层和曜金刃；翠角戟酋仍全留毒');

// 抽包和刻印按钮的目标集合必须一致，兼容塞拉的站位刻印。
for(const id of ['w_solar','s_resonance']) {
  const ins=D.getInscription(id);
  const roster=D.SHOP_HEROES.filter(t=>!D.unitInsUsable(t,id)).slice(0,10).map(t=>D.makeHeroInstance(t));
  assert(roster.length>0);
  assert(!D.isInscriptionUsable(ins,roster));
  const allOthers=D.INSCRIPTIONS.filter(t=>t.id!==id).map(t=>t.id);
  assert.equal(D.rollInscriptionPackIds(roster,[],1,true,allOthers).length,0);
  const slotRun={hero:{evoFx:{slotEngrave:1}}};
  assert.equal(D.rollInscriptionPackIds(roster,[],1,true,allOthers,slotRun)[0],id);
  const slotKey=ins.slot==='weapon'?'w':'s';
  slotRun.slotRunes=Array.from({length:3},()=>({[slotKey]:id}));
  assert(!D.isInscriptionUsable(ins,roster,[],slotRun));
  const target=D.makeHeroInstance(D.SHOP_HEROES.find(t=>!D.inscriptionBlockReason(t,ins)));
  roster.push(target);
  assert(D.isInscriptionUsable(ins,roster));
  D.equipInscriptionOnHero(target,id);
  assert(!D.isInscriptionUsable(ins,roster));
}
console.log('✓ 无可选目标时排除曜金刃和共鸣印，保留塞拉可用站位，排除重复刻印');

// 卡米拉：同一种代价分别在赎罪前后各签一次。旧契约仍占秘宝槽，只有新代价生效。
{
  const M=G.META, hero=M.manager.getHero('hero_10');
  const atone=M.pickHeroEvolutionOptions('hero_10',3,[],{}).options.find(o=>o.fx.atonement);
  const keys=['handLimitBonus','extraDiscards','maxHpBonus','rewardDelta','curseCards','bossDmgPct'];
  const costs=h=>keys.map(k=>h[k]||h.evoFx[k]||0);
  for(const c of M.CONTRACT_COSTS){
    const signed={kind:'contract',fx:{...c.fx,contractCost:c.id,grantRelicId:D.RELICS[0].id}};
    const build=list=>M.buildEffectiveHero(hero,list);
    assert.deepEqual(costs(build([signed,atone])),costs(build([])));
    assert.deepEqual(costs(build([signed,atone,signed])),costs(build([signed])));
    assert.equal(build([signed,atone]).extraRelicSlots,1);
    const run={heroEvolutions:[signed,atone],gold:0};
    M.applyEvolutionGrants(run,atone,D);
    assert.equal(run.gold,6);
  }
}
console.log('✓ 赎罪、保留秘宝槽及重新签约，6 种代价通过');
