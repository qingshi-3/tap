// In-memory gameplay checks against real app methods and the local save manager.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs'),path=require('node:path');
const store=new Map(), key='mt_v14_2_meta_v1',noop=()=>{};
let writes=0;
const node=()=>({append:noop,setAttribute:noop,classList:{add:noop,remove:noop}});
const toast={...node(),dataset:{},replaceChildren(...nodes){this.lines=nodes.map(n=>n.textContent)}};
const ctx=vm.createContext({console,localStorage:{
  getItem:k=>store.get(k)??null,removeItem:k=>store.delete(k),
  setItem(k,v){if(k===key)writes++;store.set(k,String(v))}
},document:{createElement:node,getElementById:id=>id==='toast-banner'?toast:node()},setTimeout:noop,clearTimeout:noop});
ctx.window=ctx;
for (const file of ['v14TapBridge','honorRecords','achievementRecords','v14Rng','v14Meta','v14Effects','content.gen','v14Data','v14Engine','expedition','v14Main']) {
  let code=fs.readFileSync(path.resolve(__dirname,'../js/'+file+'.js'),'utf8');
  if(file==='v14Main')code=code.replace(/  window\.addEventListener\('DOMContentLoaded'[\s\S]*$/,'window.App=V14App; })();');
  vm.runInContext(code,ctx,{filename:file});
}
const mt=ctx.MT,meta=mt.V14_META.manager,catalog=mt.V14_TAP.ACHIEVEMENTS;
const app=Object.assign(Object.create(ctx.App.prototype),{meta,endlessChest:{show:noop,refresh:noop}});
const has=id=>meta.data.unlockedAchievements.includes('ach_'+id);
const balance=()=>10*meta.data.orbs+meta.data.shards;
const start=balance();
app.run={hero:meta.getHero('hero_01'),ascension:5,chaptersCleared:8,isTutorial:true,relics:[]};
app._awardStrikeAchievements({directDmg:1e6,events:[]},{});
app._awardClearAchievements(100,1);
app._awardFloorAchievements(100,1);
assert.equal(balance(),start);
app.run.isTutorial=false;
app.run.chaptersCleared=7;
app._awardClearAchievements(100,1);
assert.equal(balance(),start);
app._awardStrikeAchievements({directDmg:999999,events:[]},{});
assert(!has('million'));
app._awardStrikeAchievements({directDmg:1e6,events:[]},{});
assert(has('million'));
app.run.chaptersCleared=8;
app.run.relics=[{}];
app.run.ascension=4;
app._awardFloorAchievements(9,2);
assert(!has('endless_10'));
app._awardFloorAchievements(100,2);
assert(has('endless_30')&&!has('endless_50')&&!has('endless_100'));
app._awardClearAchievements(99,2);
assert(!has('rich')&&!has('no_relic')&&!has('one_hp'));
app.run.relics=[];
for(const hero of mt.V14_META.HEROES_META){
  app.run.hero=hero;
  app._awardClearAchievements(100,2);
  assert(has('clear_'+hero.id));
}
for (let i=1;i<=30;i++){
  app.run.ascension=5;app.run.runId='win'+i;
  const old=writes;
  meta.commitSettlement(()=>{
    meta.recordHonor('win',app.run,{timeMs:10000});
    app._awardClearAchievements(100,2);
  });
  assert.equal(writes-old,1);
  assert.equal(has('streak_3'),i>=3);
  assert.equal(has('wins_30'),i===30);
}
for(let i=1;i<=5;i++){
  app.run.ascension=i;
  app._awardClearAchievements(100,2);
  assert(has('asc_'+i));
}
const themes=['hand','frost','discard'];
Object.assign(app.run,{wave:8,chapter:8,maxWaves:8,stage:'boss',phase:'battle',squadHp:63,squadMaxHp:100,
  heroEvolutions:[],gold:27,poolConsumed:true,adRerollLeft:0,activeThemes:themes,
  encounterSeq:mt.V14_DATA.rollEncounterSeq(8,Math.random,{themes}),roster:mt.V14_DATA.createStarterRoster(themes),
  endless:{floor:100,risk:false,seed:100,chestTier:50}});
meta.saveActiveRun(app.run);
const old=writes,pre=balance(),raw=store.get(key);
app.battle={gold:27,bossCfg:{name:'Test',reward:7},squadHp:1,squadMaxHp:100,hitsLanded:12};
app.finishEndless(true);app.finishEndless(true);
assert.equal(writes-old,1);
assert.equal(store.get(key+'_backup'),raw);
assert.equal(balance()-pre,88);
assert.equal(JSON.parse(store.get(key)).activeRun.endless.floor,101);
for(const a of catalog.filter(a=>a.group>0))assert(meta.data.unlockedAchievements.includes(a.id),a.id);
assert.equal(balance()-start,catalog.filter(a=>meta.data.unlockedAchievements.includes(a.id)).reduce((n,a)=>n+a.shards,0));
app._gains={achievements:[{ach:catalog.find(a=>a.id==='ach_endless_100'),mergedOrbs:5},
  {ach:catalog.find(a=>a.id==='ach_one_hp'),mergedOrbs:1}]};
app._showGains();
assert.match(toast.lines[0],/\+5 宝珠.*\+8 碎片.*合成 1 宝珠/);
console.log('PASS 28 triggers, tutorial, tier gates, 30 wins, atomic endless settlement, duplicate receipt, mixed reward text');
