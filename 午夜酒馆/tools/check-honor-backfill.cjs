// node tools/check-honor-backfill.cjs [dist]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname, '..', process.argv[2] || '.', 'js/honorRecords.js'), 'utf8');
const heroes = '露西娅 克莱尔 莱拉 维奥拉 琳恩 尤莉 薇洛 塞拉 艾达 卡米拉 红叶 洛蒂'
  .split(' ').map((name, i) => ({name, id:'hero_' + String(i+1).padStart(2,'0')}));
const window = {MT:{V14_META:{HEROES_META:heroes}}};
vm.runInNewContext(source, {window});
const {backfill, snapshot, update} = window.MT.HonorRecords;
const now = Date.parse('2026-06-30T18:00:00+08:00');
const next = Date.parse('2026-07-06T00:00:00+08:00');
function freeze(obj) {
  if (obj && typeof obj === 'object') {
    Object.values(obj).forEach(freeze);
    Object.freeze(obj);
  }
  return obj;
}
function check(data, expected, time=now) {
  const before = JSON.stringify(data);
  const scores = backfill(freeze(data), time);
  assert.deepEqual(Object.keys(scores), Object.keys(snapshot(data, time)));
  for (const [k, v] of Object.entries(expected)) assert.equal(scores[k], v, k);
  assert.deepEqual(backfill(data, time), scores, 'repeatable');
  assert.equal(JSON.stringify(data), before);
}
const old = {
  orbs:42, revision:31, savedAt:123, giftReceipts:['gift'], clearedAscensions:[5],
  endlessBest:800,
  endlessRecords:[
    {id:'a',heroName:'露西娅',floor:46,asc:5},
    {id:'a',heroName:'露西娅',floor:44,asc:5},
    {id:'b',heroName:'莱拉',floor:17,asc:5},
    {id:'other',heroName:'红叶',floor:800,asc:4},
    {id:'',heroName:'洛蒂',floor:500,asc:5},
    {id:'bad',heroName:'洛蒂',floor:1e32,asc:5},
    null
  ],
  activeRun:{runId:'b',hero:heroes[2],ascension:5,endless:{floor:22}}
};
const expected = {'wins.all':2,'hero_01.all':46,'hero_03.all':21,'endless.all':46,
  'hero_11.all':0,'hero_12.all':0,'wins.month':0,'endless.week':0,'floors.month':0};
check(old, expected);
const d = {};
const run = {runId:'a',ascension:5,hero:heroes[0],chaptersCleared:8};
update(d,{type:'win',run,now,timeMs:34567});
update(d,{type:'floor',run,now,floor:8});
const s = d.honorRecords;
check({...old,...d}, {...expected,'wins.month':1,'floors.month':1,'endless.week':8,'speed.all':34567,'streak.all':1});
check({...old,...d}, expected, next);
check({...old,honorRecords:{...s,wins:250,retiredUntil:now,heroes:{hero_01:72},endless:72}},
  {'wins.all':250,'hero_01.all':72,'hero_03.all':21,'endless.all':72});
check({...old,honorRecords:{...s,runs:{'@a':16,'@c':83,'@d':-1,'@e':7}}},
  {'wins.all':3,'endless.all':75,'hero_01.all':46});
const empty = {};
update(empty,{type:'migrate'});
for (const hero of heroes) {
  check({...empty,endlessRecords:[{id:'m',heroName:hero.name,floor:29,asc:5}]},
    {[hero.id+'.all']:29,'endless.all':29,'wins.all':1});
}
for (const bad of [null,[],{...old,honorRecords:{version:2}},{...old,honorRecords:{...s,heroes:null}}]) {
  assert.deepEqual(Object.keys(backfill(freeze(bad), now)),[]);
}
console.log('PASS read-only historical backfill: 12 heroes, mixed saves, duplicate/compacted wins, active run, period boundaries, unsupported data.');
