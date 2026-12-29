'use strict';
// 真实货架与开局可抽范围。只用内存实例，不载入存档。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const {loadGame, GAME_ROOT} = require('../sim/lib/loadGame');
const G=loadGame({seed:621}), {D}=G;
const themes=G.META.THEME_PACKS_META.filter(x=>x.live).map(x=>x.id);
const relic=id => D.RELICS.find(x=>x.id===id);
const possible=new Set(), sizes=[], unitCounts=[];
assert.equal(D.RELICS.length,new Set(D.RELICS.map(x=>x.id)).size);
for (const x of D.RELICS) {
  assert(x.shopMult>0 && Number.isFinite(x.shopMult),x.id);
  assert(fs.existsSync(path.join(GAME_ROOT,x.icon)),x.icon);
}
let combinations=0;
for(const [i,a] of themes.entries())for(const [j,b] of themes.entries())for(const [k,c] of themes.entries()){
  if(i>=j||j>=k)continue;
  combinations++;
  const activeThemes=[a,b,c], units=D.getActiveShopHeroes(activeThemes);
  unitCounts.push(units.length);
  const roster=D.createStarterRoster(activeThemes);
  const replaceIndex=roster.findIndex(x=>x.id==='st_blade');
  for(const h of units.filter(h=>h.tier==='B'&&h.theme!=='core')){
    roster[replaceIndex]=D.makeHeroInstance(h.id);
    const pool=D.getActiveRelics(activeThemes,{roster,relics:[]});
    sizes.push(pool.length);
    assert(pool.every(r=>r.theme.split('+').every(t=>t==='core'||activeThemes.includes(t))));
  }
  const rich={roster:units.map(h=>D.makeHeroInstance(h.id)),relics:[]};
  rich.roster.slice(0,2).forEach(h=>h.weaponRune='w_iron');
  for (const x of D.getActiveRelics(activeThemes,rich)) possible.add(x.id);
}
assert.equal(combinations,35);
assert.deepEqual([Math.min(...sizes),Math.max(...sizes)],[46,55]);
assert.deepEqual([Math.min(...unitCounts),Math.max(...unitCounts)],[57,59]);
for(const x of D.RELICS.slice(72))assert(possible.has(x.id),'无可达来源 '+x.id);
const pair=[relic('r_gold_chip'),relic('r_spend_scale')];
const n=16000;
let gold=0;
for(let i=0;i<n;i++)if(D.weightedPick(pair,1)[0]===pair[0])gold++;
assert(Math.abs(gold/n-.55/1.55)<.015);
for(const extra of [false,true]){
 const activeThemes=['discard','poison','frost'];
 const m={...G.mainMethods,run:{activeThemes,roster:D.createStarterRoster(activeThemes),relics:[D.makeRelicInstance(pair[0])]},shop:{},hasContract:()=>extra};
 let previous=[];
 for(let j=0;j<600;j++){
  m.rollShopOffers(j>0,false);
  const ids=m.shop.goodsOffers.map(o=>o.tpl.id);
  assert.equal(ids.length,extra?4:3);assert.equal(new Set(ids).size,ids.length);
  assert(!ids.includes('r_gold_chip'));assert(!ids.some(x=>previous.includes(x)));
  previous=ids;
 }
}
console.log('✓',combinations,'组三派，',sizes.length,'种开局，单件权重、已购排除、跨屏与扩展货架去重通过');
