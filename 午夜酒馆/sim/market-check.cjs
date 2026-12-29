'use strict';
const assert = require('node:assert/strict');
const {run} = require('./market-run.cjs');
const {judge,breakdown} = require('./lib/market-criteria.cjs');
const {D} = require('./lib/loadGame').loadGame();
const byId = new Set([...D.SHOP_HEROES,...D.RELICS].map(x=>x.id));
for(const [, ...roles] of breakdown)for(const role of roles)for(const id of role.split(' '))assert(byId.has(id),id);
const templates={...require('./lib/ceiling-left.cjs'),...require('./lib/ceiling-right.cjs')};
for(const [i,t] of Object.entries(templates)){
 const goal=['剧毒','冰盾','冻结','换牌','留手','献祭','燃血','奇运','高攻再动','冰毒','盾阵再动'][i];
 assert(judge(t.units,t.relics).goals.some(g=>g[0]===goal),goal);
}
const knife='t_disc_knife',fork='r_disc_double',chain='r_combo_mult';
assert(!judge([knife],[fork,chain]).flags[0]);
assert(judge([knife,knife],[fork,chain]).flags[1]);
assert(!judge([knife,knife],[fork,fork]).goals.length);
assert(!judge([knife,'t_disc_sharp'],[fork]).goals.length);
assert(judge([knife,'t_disc_sharp'],[fork]).flags[0]);
for(let i=0;i<12;i++){
 const d=run(i,'flex');
 assert.deepEqual(d,run(i,'flex'));
 for(const mode of ['pivot','hold'])assert.deepEqual(d.shops.slice(0,5),run(i,mode).shops.slice(0,5));
 assert.equal(d.shops.length,15);
 assert(d.shops.every(s=>s.g>=0&&s.deck>=8));
 assert.deepEqual(d.shops.map(s=>s.fast),Array.from({length:15},(_,i)=>2*(i%2)));
}
console.log('PASS: 11 reference builds, distinct roles and duplicates, 12 heroes, matched early shops and seeded replay');
