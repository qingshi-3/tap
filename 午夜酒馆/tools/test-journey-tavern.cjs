'use strict';
// No browser or persistence needed. Use the same data, RNG and shop-spend
// interpreter as the game. The DOM stub checks callback wiring, not layout.
const assert=require('node:assert/strict'),fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const G=require('../sim/lib/loadGame').loadGame({seed:31229});
const {sandbox,D}=G,MT=sandbox.MT;
for(const script of ['journeyCamp','journeyStories','journeyV4','journeyTavern','relicHud']){
  vm.runInContext(fs.readFileSync(path.resolve(__dirname,'../js/'+script+'.js'),'utf8'),sandbox,{filename:script+'.js'});
}
const T=MT.JourneyTavern;
const clone=x=>JSON.parse(JSON.stringify(x));
const fresh=(activeThemes=['discard','poison','frost'])=>({
  phase:'shop',wave:2,activeThemes,hero:{evoFx:{slotEngrave:2}},gold:100,squadHp:74,squadMaxHp:100,
  explore:{version:4,departed:[]},roster:D.createStarterRoster(activeThemes),relics:[],maxRelicSlots:5
});
const shop=r=>T.prepare(r,{id:'s2'});
function take(r,kind,index=0,target,extra={}){
  const p=r.explore.loot||r.explore.tavern;
  const o=Array.isArray(p[kind])?p[kind][index]:p[kind];
  return T.apply(r,{op:'take',kind,index,id:o?.id,target,...extra});
}
const skip=(r,kind)=>T.apply(r,{op:'skip',kind});
const leave=r=>T.apply(r,{op:'leave'});
const themes=Object.keys(D.THEMES).filter(x=>x!=='core');
// This fixture is independent of the production effect classifier.
const growing=new Set([
  'c_shadow_follow','c_veteran','c_gold_broker','t_disc_knife','t_disc_sharp',
  't_poi_brew','t_poi_blood','t_frz_shatter','t_sac_devour','t_bld_slash','t_dic_dice',
  'u_core_recruit','u_disc_gambit','u_hnd_reserve','u_hnd_mentor','u_sac_acolyte',
  'u_sac_imp','u_sac_glutton','u_bld_painbound','u_dic_oracle','u_dic_jester'
]);
let draws=0;
for(const a of themes)for(const b of themes)for(const c of themes){
  if(!(a<b&&b<c))continue;
  for(let z=0;z<12;z++){
    draws++;
    const r=fresh([a,b,c]);
    const t=shop(r);
    assert.equal(t.units.length,5);
    assert.equal(new Set(t.units.map(x=>x.id)).size,5);
    assert.equal(t.units.filter(x=>x.half).length,1);
    assert.deepEqual(clone(t.units.slice(0,4).map(x=>D.ALL_HERO_MAP[x.id].theme)),[a,b,c,'core']);
    assert.equal(new Set(t.relics.map(x=>x.id)).size,2);
    for(const x of t.units)assert.equal(x.price,Math.ceil(({B:4,A:6,S:9,SSS:12})[D.ALL_HERO_MAP[x.id].tier]/(x.half?2:1)));
    for(const x of t.relics)assert.equal(x.price,({B:9,A:9,S:12,SSS:15})[D.RELICS.find(v=>v.id===x.id).tier]);
    const resume=clone(r);shop(resume);assert.deepEqual(resume.explore.tavern,clone(t));
    assert(leave(r));
    assert(!r.explore.tavern);
    const l=T.reward(r,{wave:1,elite:true,recruit:true});
    assert.equal(new Set(l.units.map(x=>x.id)).size,3);
    assert.equal(new Set(l.relics.map(x=>x.id)).size,2);
    assert(l.units.every(x=>!x.price));
    const saved=clone(r);T.reward(saved,{wave:5,elite:true});assert.deepEqual(saved,clone(r));
    assert(take(saved,'units'));assert(take(saved,'relics'));assert(!saved.explore.loot);
    assert.equal(saved.roster.length,9);assert.equal(saved.gold,100);
    assert.equal(saved.roster.at(-1).weaponRune,null);assert.equal(saved.roster.at(-1).soulSeal,null);
  }
}
{
  const r=fresh(),t=shop(r),first=r.roster[0];
  first.journeyTrained=true;first.atk+=30;D.equipWeaponRune(first,'w_iron');
  const one=t.units[0];
  assert.equal(take(r,'farewell',0,first.uid),null);
  r.gold=one.price+5;const before=clone(r);
  assert.equal(take(r,'units',0,first.uid),null);assert.deepEqual(clone(r),before);
  r.gold+=1;assert(take(r,'units',0,first.uid));
  assert.equal(r.gold,0);assert.equal(r.roster.length,8);
  assert.equal(r.explore.paidFarewells,1);assert.deepEqual(r.explore.departed,[first]);
  assert(t.farewell.sold&&one.sold);
  r.gold=200;assert.equal(take(r,'units',0),null);assert(take(r,'units',1));
  assert.equal(take(r,'units',2,r.roster[0].uid),null);assert.equal(take(r,'farewell',0,r.roster[0].uid),null);
  assert(take(r,'supply'));assert.equal(r.explore.supply,t.supply.id);
  assert(leave(r));assert.equal(shop(r).farewell.price,8);assert.equal(take(r,'supply'),null);
  assert(take(r,'farewell',0,r.roster[0].uid));assert.equal(r.roster.length,8);
  assert(leave(r));assert.equal(shop(r).farewell.price,10);
}
{
  const r=fresh();
  r.hero.firstRelicDiscount=2;
  r.relics.push(D.makeRelicInstance(D.RELICS[0]));r.maxRelicSlots=1;
  const t=shop(r);
  assert(!t.relics.some(o=>o.id===r.relics[0].id));
  assert.equal(take(r,'relics'),null);assert.equal(take(r,'relics',0,'bogus'),null);
  assert(take(r,'relics',0,r.relics[0].uid));assert.equal(r.gold,102-t.relics[0].price);
  assert.equal(r.relics.length,1);assert(take(r,'relics',1,r.relics[0].uid));
  assert.equal(r.gold,102-t.relics[0].price-t.relics[1].price);
  assert(leave(r));T.reward(r,{wave:3,elite:true,recruit:true});
  const ids=clone(r.explore.loot.units.map(o=>o.id));
  assert(skip(r,'units'));assert.equal(skip(r,'units'),null);
  assert.deepEqual(clone(r.explore.skippedRecruits),[ids]);
  assert(take(r,'relics',0,r.relics[0].uid));assert.equal(r.explore.loot,null);
}
{
  const r=fresh();
  r.relics.push(D.makeRelicInstance(D.RELICS.find(x=>x.id==='r_spend_scale')));
  const t=shop(r);assert(take(r,'units',0,r.roster[1].uid));
  const cost=t.units[0].price+6;
  assert.equal(r.relics[0].state.攻,Math.floor(cost/5)*4);
  assert.equal(r.relics[0].state.花费,cost%5);
  assert.equal(take(r,'units',0),null);
  assert.equal(r.relics[0].state.攻,Math.floor(cost/5)*4);
}
{
  const r=fresh();
  r.hero.evoFx.allowDupRelics=true;
  const old=D.getActiveRelics;
  const pair=old(r.activeThemes,r).slice(0,2);
  r.relics=pair.map(x=>D.makeRelicInstance(x));
  D.getActiveRelics=()=>pair;
  const t=shop(r);
  D.getActiveRelics=old;
  assert.equal(t.relics.length,2);
  const duplicate=t.relics[0].id;
  r.hero.evoFx.allowDupRelics=false;
  assert.equal(take(r,'relics'),null);
  r.hero.evoFx.allowDupRelics=true;
  assert(take(r,'relics'));
  assert.equal(r.relics.filter(x=>x.id===duplicate).length,2);
  assert(leave(r));
  const l=T.reward(r,{wave:7,elite:true});
  assert(l.relics.every(o=>!r.relics.some(x=>x.id===o.id)));
}
{
  const r=fresh(),l=T.reward(r,{wave:6,weave:true});
  assert.equal(new Set(l.runes.map(x=>x.id)).size,3);
  for(const {id} of l.runes)assert.notEqual(D.getInscription(id).slot,'scroll');
  assert.equal(take(r,'runes',0,'bogus'),null);
  const h=r.roster.find(h=>!D.inscriptionBlockReason(h,D.getInscription(l.runes[0].id)));
  const id=l.runes[0].id;
  assert(take(r,'runes',0,h.uid));assert([h.weaponRune,h.soulSeal].includes(id));
  r.hero.evoFx.bonusInscripOption=1;
  const again=T.reward(r,{wave:6,weave:true});
  assert.equal(new Set(again.runes.map(x=>x.id)).size,4);
  again.runes=[{id:'w_hone',price:0},{id:'w_iron',price:0}];
  assert.equal(take(r,'runes',0,1),null);assert(take(r,'runes',1,1));
  assert.equal(r.slotRunes[1].w,'w_iron');assert.equal(r.explore.loot,null);
}
{
  const r=fresh(),t=shop(r);
  t.chest={i:0,id:D.getActiveShopHeroes(r.activeThemes).find(x=>!t.units.some(o=>o.id===x.id)).id};
  t.crate=true;
  const id=t.chest.id,price=t.units[0].price;
  assert(take(r,'units',0,null,{op:'exchange'}));assert.equal(t.units[0].id,id);assert.equal(t.units[0].price,price);
  assert(take(r,'units',0,null,{op:'coupon'}));assert.equal(t.units[0].price,Math.max(0,price-5));
  assert.equal(T.apply(r,{op:'crate',target:'shield'}),null);
  assert(leave(r));
  const l=T.reward(r,{wave:5,recruit:true});l.pair=l.units.slice(0,2).map(x=>x.id);
  assert(take(r,'units',0,null,{pair:true}));assert.equal(r.roster.length,10);assert.equal(r.gold,96);
}
{
  const r=fresh();shop(r);
  r.relics=[D.makeRelicInstance(D.RELICS[0]),D.makeRelicInstance(D.RELICS[1])];
  const target=r.relics[0].uid;
  assert.equal(T.apply(r,{op:'move',target,step:-1}),null);
  assert(T.apply(r,{op:'move',target,step:1}));
  assert.equal(r.relics[1].uid,target);
  assert.equal(r.gold,100);
}
{
  let root;
  sandbox.document={createElement(){return {addEventListener(){},setAttribute(){},focus(){},remove(){this.isConnected=false},querySelector(){return null},style:{setProperty(){}}}}};
  const run=fresh(),game={run,stage:{appendChild(el){root=el;el.isConnected=true}}};
  const commit=fn=>{
    const copy=clone(run);
    assert(fn(copy));Object.assign(run,copy);T.close();T.pending(game,commit);
  };
  function click(label){
    const buttons=[...root.innerHTML.matchAll(/<button [^>]*?data-act="(\d+)"[^>]*>([\s\S]*?)<\/button>/g)];
    const found=buttons.find(b=>b[2].replace(/<[^>]*>/g,'').includes(label));
    assert(found,'未找到 '+label);
    const button={dataset:{act:found[1]}};
    root.contains=()=>true;
    root.onclick({target:{closest:()=>button}});
  }
  assert(!T.pending(game,commit));
  const t=shop(run);
  t.units[0]={id:'u_frz_warden',price:6};
  run.relics.push(D.makeRelicInstance(D.RELICS.find(x=>x.id==='r_l2_deepchill')));
  assert(T.pending(game,commit));assert.equal((root.innerHTML.match(/jt-card /g)||[]).length,9);
  click('蓝焰狂蛮');assert(root.innerHTML.includes('8 → 16'));
  click('查看队伍');click('← 返回');assert.equal(run.gold,100);
  click('招募 6 金');assert.equal(run.gold,94);assert(root.innerHTML.includes('售罄'));
  click('离开酒馆');assert.equal(run.explore.tavern,null);
  const l=T.reward(run,{wave:3,elite:true,recruit:true});
  l.units[0]={id:'u_hnd_purse',price:0};l.units[1]={id:'u_dic_luckycat',price:0};
  assert(T.pending(game,commit));
  assert(root.innerHTML.includes('每战首次 +1 金')&&root.innerHTML.includes('每战首次正面 +2 金'));
  click('沙骨荒兽');assert(root.innerHTML.includes('本战仅首次成功时获得金币'));click('← 返回');
  click('跳过招募');assert(root.innerHTML.includes('跳过秘宝'));
  click('跳过秘宝');assert.equal(run.explore.loot,null);
  run.relics=D.RELICS.slice(0,5).map(x=>D.makeRelicInstance(x));
  run.roster=D.createStarterRoster(run.activeThemes);
  let previews=0;
  for(const [k,pool] of [['units',D.SHOP_HEROES],['relics',D.RELICS],['runes',D.INSCRIPTIONS.filter(x=>!x.legacy&&x.slot!=='scroll')]]){
    for(const tpl of pool){
      run.explore.loot={wave:3,units:[],relics:[],runes:[],[k]:[{id:tpl.id,price:0}]};
      T.pending(game,()=>assert.fail('查看时触发提交'));
      click(tpl.shortName||tpl.short);
      assert(root.innerHTML.includes('jt-preview')&&!root.innerHTML.includes('undefined'),tpl.id);
      if(k==='units')assert.equal(root.innerHTML.includes('常规战后招募会跳过同名队员'),growing.has(tpl.id),tpl.id);
      T.close();previews++;
    }
  }
  console.log(previews,'detail previews with a full relic rack');
}
{
  // Visit the first real tavern along the raid fork. Check the live map's
  // save validator, cross-node commitments, one-use coupons and hero flags.
  const r=fresh();
  r.encounterSeq={expedition:1};
  MT.JourneyV4.init(r,42);
  r.gold=25;
  const m=r.explore,steps=m.steps;
  m.trail.push(steps[1].nodes.find(n=>n.kind==='raid').id,steps[2].nodes[0].id,steps[3].nodes[0].id);
  r.stage='approach';
  MT.JourneyStories.beforeBattle(r);
  m.stories.offer={crate:true};
  const t=T.prepare(r,steps[3].nodes[0]);
  assert(t.crate);assert(!m.stories.offer);
  assert(MT.JourneyV4.valid(clone(r)));
  assert(T.apply(r,{op:'crate',target:'shield'}));
  assert.equal(m.supply,'shield');assert.equal(r.gold,27);
  assert.equal(T.apply(r,{op:'crate',target:'swap'}),null);
  assert(MT.JourneyV4.valid(clone(r)));
  assert(leave(r));assert(MT.JourneyV4.valid(clone(r)));
  m.stories.ad={pair:['u_hnd_purse','u_dic_luckycat']};
  const l=T.reward(r,{wave:2,recruit:true});
  const i=l.units.findIndex(h=>h.id==='u_dic_luckycat');
  assert(i>=0&&!m.stories.ad);
  assert(take(r,'units',i,null,{pair:true}));
  MT.JourneyCamp.sync(r);
  for(const h of r.roster.slice(-2)){
    assert(h.journeyGoldOnce);
    assert.equal((D.unitDescMarked(h).match(/金币每战限领一次/g)||[]).length,1);
  }
}
{
  const rng=MT.V14_RNG,weighted=rng.pickWeighted;
  const eligible=new Set(),excluded=new Set();
  let combinations=0;
  for(const a of themes)for(const b of themes)for(const c of themes){
    if(!(a<b&&b<c))continue;
    combinations++;
    const r=fresh([a,b,c]),pool=D.getActiveShopHeroes(r.activeThemes);
    for(const h of pool){
      const member=D.makeHeroInstance(h.id);
      member.journeyTrained=true;
      member.atk+=12;
      r.roster.push(member);
      if(growing.has(h.id))excluded.add(h.id);
    }
    for(const wave of [1,2,3,4,6,8]){
      const l=T.reward(r,{wave,recruit:true});
      assert.equal(new Set(l.units.map(h=>h.id)).size,3);
      for(const {id} of l.units){
        assert(!growing.has(id),id);
        eligible.add(id);
      }
      assert(skip(r,'units'));
    }
  }
  assert.equal(combinations,35);
  assert.deepEqual(excluded,growing);
  assert(eligible.has('t_disc_scav')); // teammate growth comes from training only

  // Restrict the fixture to a single tier so every theme has a candidate.
  const activePool=D.getActiveShopHeroes,r=fresh();
  const pool=activePool(r.activeThemes).filter(h=>h.tier==='B');
  const weights=[];
  try{
    D.getActiveShopHeroes=()=>pool;
    rng.pickWeighted=(keys,weight)=>{
      weights.push(Object.fromEntries(keys.map(key=>[key,weight(key)])));
      return [weights.length===1?'discard':'core'];
    };
    const l=T.reward(r,{wave:4,recruit:true});
    assert.deepEqual(weights,[
      {discard:2,poison:2,frost:2,core:3},
      {discard:1,poison:2,frost:2,core:3},
      {discard:1,poison:2,frost:2,core:1.5}
    ]);
    assert.equal(new Set(l.units.map(h=>h.id)).size,3);
  }finally{
    D.getActiveShopHeroes=activePool;
    rng.pickWeighted=weighted;
  }
}
{
  const r=fresh(),id='t_disc_sharp';
  const first=D.makeHeroInstance(id);
  first.atk+=48;r.roster.push(first);
  // A pre-update save may already offer the same unit. Claim it unchanged.
  r.explore.loot={wave:2,units:[{id,price:0}],relics:[],runes:[]};
  const old=clone(r);
  T.reward(r,{wave:2,recruit:true});assert.deepEqual(clone(r),old);
  assert(take(r,'units'));assert.equal(r.roster.at(-1).atk,first.baseAtk);
  assert.notEqual(r.roster.at(-1).uid,first.uid);
  const t=shop(r);t.units[0]={id,price:4};
  assert(take(r,'units'));assert.equal(r.gold,96);assert(leave(r));
  MT.JourneyStories.beforeBattle(r);
  r.explore.stories.ad={pair:[id,'u_disc_herald']};
  const l=T.reward(r,{wave:3,recruit:true});
  assert(l.units.findIndex(h=>h.id===id)>=3);
  assert(skip(r,'units'));
  r.explore.departed=r.roster.filter(h=>h.tplId===id);
  r.roster=r.roster.filter(h=>h.tplId!==id);
  const activePool=D.getActiveShopHeroes;
  try{
    D.getActiveShopHeroes=()=>[id,'u_disc_herald','u_disc_juggler'].map(key=>D.ALL_HERO_MAP[key]);
    assert(T.reward(r,{wave:4,recruit:true}).units.some(h=>h.id===id));
  }finally{D.getActiveShopHeroes=activePool}
}
console.log('PASS journey tavern:',draws,'seeded shops and dual rewards, 35 theme combinations, growth exclusions, weighted picks, reloads, purchases, dismissals, relics, runes, stories and UI callbacks');
