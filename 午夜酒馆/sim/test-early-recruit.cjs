// node sim/test-early-recruit.cjs — headless shop accounting and saved runs.
'use strict';
const assert = require('node:assert/strict');
const { loadGame } = require('./lib/loadGame');
const { SimRun } = require('./lib/flow');
const { options } = require('./lib/stage-options.cjs');
const G = loadGame({ seed: 1227 });
const cfg = { heroId: 'hero_01', themes: ['poison', 'frost', 'hand'] };
const clone = value => JSON.parse(JSON.stringify(value));

function shop(wave = 1, lastClearedStage = 'outpost') {
  const s = new SimRun(G, cfg);
  s.startNewRun();
  assert.equal(s.run.earlyRecruitAvailable, true);
  Object.assign(s.run, { wave, lastClearedStage, gold: 30 });
  s.openShop();
  s.shop.packOffers = [];
  return s;
}
function offer(s, id, free = false, packId = 'pack_hero') {
  const contents = { type: 'hero', instances: [s.D.makeHeroInstance(id)] };
  const slot = s.shop.packOffers.push({ packId, free, contents }) - 1;
  return s.openPack(slot);
}
function buy(s, id, cost, bonus) {
  const gold = s.run.gold, count = s.run.roster.length;
  const pack = offer(s, id, !cost, cost === 6 ? 'pack_hero_deluxe' : 'pack_hero');
  assert.equal(s.run.gold, gold - cost);
  const pick = clone(pack.instances[0]);
  assert.equal(s.pickPackHero(pick), bonus);
  assert.equal(s.pickPackHero(pick), 0);
  assert.equal(s.run.gold, gold - cost + bonus);
  assert.equal(s.run.roster.length, count + 1);
}
const common = 't_poi_fang';
for (const [wave, last, bonus] of [
  [1,'outpost',2], [2,'boss',2], [2,'outpost',2], [3,'boss',2], [3,'outpost',0], [4,'boss',0]
]) {
  const s = shop(wave, last);
  buy(s, common, 0, 0);
  buy(s, 't_poi_brew', 4, 0);
  buy(s, 'u_poi_corroder', 4, 0);
  assert.equal(s.run.earlyRecruitAvailable, true);
  buy(s, common, 6, bonus);
  buy(s, common, 4, 0);
}
for (const patch of [{isTutorial:true}, {endless:{floor:1}}, {earlyRecruitAvailable:undefined}]) {
  const s = shop();
  Object.assign(s.run, patch);
  buy(s, common, 4, 0);
}
const s = shop();
s.run.gold = 3;
assert.equal(offer(s, common), null);
s.run.gold = 4;
const opened = offer(s, common);
assert.equal(s.run.gold, 0);
const restored = new SimRun(G, cfg);
Object.assign(restored, clone({ run:s.run, shop:s.shop }));
assert.equal(restored.pickPackHero(clone(opened.instances[0])), 2);
assert.equal(restored.run.gold, 2);
assert.equal(restored.run.earlyRecruitAvailable, false);

// Stage inventories log net cost. A second purchase can use the two gold
// immediately, even if the wallet initially covered only the pack.
const rows = options(G, 0, 0, 1, false, 1227);
assert(rows.some(x => x.label.includes('返2金')));
const cash = rows.find(x => x.label === '本店留金').run.gold;
for (const x of rows) assert.equal(x.run.gold + x.spent, cash);
console.log('首招返金通过：章节边界、免费、稀有、传说、重复领取、教学、无尽、旧局、存读与分支账目。');
