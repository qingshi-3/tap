// node tools/test-journey-camp.cjs — 只读本体脚本，在隔离的游戏实例里结算。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const {loadGame} = require('../sim/lib/loadGame');
const {SimRun} = require('../sim/lib/flow');
const G = loadGame({seed:31});
const {D,E,FX,sandbox} = G;
vm.runInContext(fs.readFileSync(path.join(__dirname,'../js/journeyCamp.js'),'utf8'),sandbox);
const C = sandbox.MT.JourneyCamp;
const copy = x => JSON.parse(JSON.stringify(x));
const card = id => D.makeHeroInstance(id);
const run = (roster,wave=1) => ({explore:{version:4},roster,wave,squadHp:81,squadMaxHp:100,gold:7,relics:[]});
const train = (r,h) => assert.ok(C.apply(r,'train',h.uid),h.id);
const relic = id => D.makeRelicInstance(D.RELICS.find(t=>t.id===id));
const starters = Object.values(D.STARTER_TEMPLATES);
const all = starters.concat(D.SHOP_HEROES);

for (const version of [null,1,2,3]) {
  const r=run([card('st_blade')],7);
  r.explore=version && {version};
  r.roster[0].baseLv=6;
  const before=JSON.stringify(r);
  C.sync(r);
  assert.equal(C.apply(r,'train',r.roster[0].uid),null);
  assert.equal(C.apply(r,'heal'),null);
  assert.equal(JSON.stringify(r),before);
  assert.equal(D.levelUpBaseCards(r.roster)[0].baseLv,7);
}
{
  const r=run([card('st_guard')]);
  assert.equal(C.apply(r,'leave'),null);
  assert.match(C.apply(r,'heal'),/19/);
  assert.equal(r.squadHp,100);
  assert.equal(C.apply(r,'heal'),null);
  assert.equal(C.apply(r,'leave'),null);
  train(r,r.roster[0]);
  assert.ok(C.apply(r,'leave'));
  r.squadHp=1;
  assert.match(C.apply(r,'heal'),/30/);
  assert.equal(r.squadHp,31);
  assert.equal(r.gold,7);
  assert.equal(C.apply(r,'train','unknown'),null);
}
for (const tpl of starters) {
  const a=card(tpl.id),b=card(tpl.id),r=run([a,b]);
  train(r,a);
  for(const [i,lv] of [1,1,1,3,3,3,5,5].entries()){
    r.wave=i+1;
    C.sync(r);
    assert.equal(a.baseLv,lv+3);
    assert.equal(b.baseLv,lv);
    assert.equal(C.apply(r,'train',a.uid),null);
    const stored=JSON.stringify(r);
    C.sync(r);
    assert.equal(JSON.stringify(r),stored);
    const fromSave=copy(r);
    fromSave.roster.forEach(h=>D.refreshHeroFromTpl(h));
    C.sync(fromSave);
    assert.deepEqual(Array.from(fromSave.roster,h=>h.baseLv),[lv+3,lv]);
    assert.equal(D.cloneHeroInstance(a).baseLv,lv);
    assert.equal(D.makeShadowInstance(a).baseLv,lv+3);
    assert.equal(D.makePhantomInstance(a).baseLv,lv+3);
  }
  train(r,b);
  assert.equal(a.baseLv,b.baseLv);
  assert.equal(a.short,b.short);
  D.fuseHeroes(r.roster,b);
  C.sync(r);
  assert.equal(r.roster.length,1);
  assert.equal(b.baseLv,8);
  r.kings={}; r.wave=1; C.sync(r);
  assert.equal(b.baseLv,8);
  assert.equal(C.apply(r,'heal'),null);
}
for (const tpl of all) {
  const a=card(tpl), b=card(tpl), r=run([a,b],4);
  const original=JSON.stringify(tpl);
  C.sync(r);
  for (const [weapon,soul] of [[null,null],['w_solar',null],[null,'s_resonance'],['w_solar','s_resonance']]) {
    a.weaponRune=weapon; a.soulSeal=soul;
    const before=JSON.stringify(r);
    const p=C.preview(r,a);
    assert.equal(JSON.stringify(r),before);
    assert.ok(p && p.from!==p.to,tpl.id+' has no preview delta');
    assert.doesNotMatch(p.from+p.to,/\{|\}|undefined|NaN/);
  }
  a.atk+=40;
  a.fx['成长']=3;
  train(r,a);
  const restored=copy(a);
  D.refreshHeroFromTpl(restored);
  assert.equal(D.unitDescMarked(restored),D.unitDescMarked(a),a.id);
  assert.equal(restored.atk,tpl.atk+40);
  assert.equal(restored.fx['成长'],3);
  assert.equal(restored.soulSeal,'s_resonance');
  assert.equal(restored.weaponRune,'w_solar');
  assert.equal(JSON.stringify(tpl),original);
  assert.ok(C.eligible(b));
  assert.equal(C.eligible(a),false);
  assert.equal(C.eligible(D.makeShadowInstance(b)),false);
  assert.equal(C.apply(r,'train',a.uid),null);
  assert.equal(C.preview(r,a),null);
  assert.equal(JSON.stringify(FX.effectsOf(b)),JSON.stringify(tpl.effects));
  if (a.kind==='shop') {
    assert.notEqual(JSON.stringify(FX.effectsOf(a)),JSON.stringify(tpl.effects),a.id);
    for(const e of FX.effectsOf(a))assert.equal(FX.validateEffect(e).length,0,a.id+' '+FX.validateEffect(e).join(','));
    assert.equal(FX.tplOf(a).id,a.id);
    if (a.journeyGoldOnce) {
      assert.match(a.short,/首次/);
      assert.match(D.unitDescMarked(a),/金币每战限领一次/);
      assert.match(D.unitDescMarked(D.makeShadowInstance(a)),/金币每战限领一次/);
      const challenge=run([restored],8);
      challenge.kings={};
      C.sync(challenge);
      assert.doesNotMatch(D.unitDescMarked(restored),/限领/);
      assert.equal(restored.short,FX.tplOf(restored).short);
    } else assert.equal(a.short,FX.tplOf(a).short);
  }
  const clone=D.cloneHeroInstance(a);
  assert.ok(!clone.journeyTrained);
  assert.equal(clone.weaponRune,null);
  assert.equal(clone.soulSeal,null);
  assert.equal(clone.fx['成长'],3);
  assert.equal(clone.atk,a.atk);
  assert.equal(FX.effectsOf(clone),tpl.effects);
  assert.equal(FX.effectsOf(D.makeShadowInstance(a)),FX.effectsOf(a));
  assert.equal(FX.effectsOf(D.makePhantomInstance(a)),FX.effectsOf(a));
  assert.equal(D.fuseHeroes(r.roster,b),a);
  assert.equal(b.journeyTrained,true);
  assert.equal(FX.effectsOf(b),FX.effectsOf(a));
}
function setup(ids,heldIds=[],wave=1) {
  const sim=new SimRun(G,{themes:['discard','poison','frost'],heroId:'hero_02',noAffix:true});
  sim.startNewRun();
  sim.startWaveBattle(1);
  const b=sim.battle;
  b.bossCfg={...b.bossCfg,traits:[],armor:0,bulwarkPct:0};
  b.intent={kind:'heavy',cat:'hit',dmg:55};
  b.squadHp=74;
  b.bossHp=b.bossMaxHp=99999;
  b.slots=ids.map(id=>id?card(id):null);
  const held=heldIds.map(card);
  b.hand=[...b.slots.filter(Boolean),...held];
  b.drawPile=[]; b.discardPile=[]; b.exhaustPile=[];
  b.relics=[];
  const r=run(b.hand.slice(),wave);
  C.sync(r);
  function hit() {
    const before=JSON.stringify(b);
    const fc=E.forecast(b,b.slots,held);
    assert.equal(JSON.stringify(b),before);
    const actual=E.executeStrike(b,b.slots,held,r.roster);
    assert.equal(fc.directDmg,actual.directDmg);
    assert.equal(fc.shieldTotal,actual.shieldTotal);
    return actual;
  }
  return {r,b,held,hit};
}
// 特殊触发条件各不相同。这里逐卡检查上阵、留手两条整手结算路径能正常运行。
for (const tpl of D.SHOP_HEROES) for (const inHand of [true,false]) {
  const {r,b,held}=setup(['st_blade',inHand?'st_guard':tpl.id,'st_drummer'],
    [inHand?tpl.id:'st_scout','st_guard','st_blade'],7);
  b.bossPoison=42;
  b.bossFrost=3;
  b.squadHp=25;
  b.gold=8;
  const unit=inHand?held[0]:b.slots[1];
  train(r,unit);
  const before=JSON.stringify(b);
  const estimate=E.forecast(b,b.slots,held);
  assert.equal(JSON.stringify(b),before,tpl.id);
  const result=E.executeStrike(b,b.slots,held,r.roster);
  for (const v of [estimate.directDmg,estimate.shieldTotal,result.directDmg,result.shieldTotal]) assert.ok(Number.isFinite(v),tpl.id);
}
{
  const {r,b}=setup([null,null,null],['u_hnd_purse']);
  const h=r.roster[0];
  train(r,h);
  const shadow=D.makeShadowInstance(h);
  shadow.storyOwner=h.uid;
  b.story={paid:[]};
  b.gold=0;
  let shields=0;
  const bv={state:b,hand:[h,shadow],slots:[],events:[],api:{addShield(n){shields+=n}}};
  FX.fire(bv,'手末',{});
  FX.fire(bv,'手末',{});
  assert.equal(b.gold,1);
  assert.equal(shields,40);
}
for (const trained of [false,true]) {
  for(const cup of [false,true]) for(const fork of [false,true]){
    const {r,b}=setup([null,null,null],['u_frz_warden']);
    const h=r.roster[0];
    r.relics=b.relics=[];
    if(cup) r.relics.push(relic('r_l2_deepchill'));
    if(fork) r.relics.push(relic('r_disc_double'));
    const mult=(cup?2:1)*(fork?2:1);
    if(mult>1) assert.ok(C.preview(r,h).bonus.includes(8*mult+' → '+10*mult));
    if(trained) train(r,h);
    E.onDiscard(b,[h],[],r.roster);
    assert.equal(b.bossFrost,(trained?10:8)*mult);
  }
  {
    const {r,b,hit}=setup(['st_guard',null,null]);
    const h=b.slots[0];
    if (trained) train(r,h);
    const result=hit();
    assert.equal(result.shieldTotal-D.unitDefOf(h,b),trained?22:13);
  }
  {
    const {r,b,hit}=setup(['st_app_poison',null,null],[],7);
    b.bossPoison=200;
    if(trained) train(r,b.slots[0]);
    hit();
    assert.equal(b.bossPoison,trained?280:250);
  }
  {
    const {r,b,hit}=setup(['u_disc_mirror',null,null],['st_guard'],7);
    if(trained) train(r,r.roster[1]);
    hit();
    assert.equal(b.hand.find(h=>h.isShadow)?.baseLv,trained?8:5);
  }
  {
    const {r,b,hit}=setup(['u_core_recruit',null,null]);
    const h=b.slots[0],before=h.atk;
    if(trained) train(r,h);
    hit();
    assert.equal(h.atk-before,trained?7:5);
  }
}
console.log('Journey camp OK · '+starters.length+' starters / '+D.SHOP_HEROES.length+' recruits · 8 chapters, copy, fusion, save, previews and combat');
