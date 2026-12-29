// node tools/check-honor-records.cjs [dist]
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname,'..',process.argv[2] || '.','js/honorRecords.js'),'utf8');
const hero = {id:'hero_01', name:'露西娅'}, red = {id:'hero_11', name:'红叶'};
const window = {MT:{V14_META:{HEROES_META:[hero,red]}}};
vm.runInNewContext(source,{window});
const {update,snapshot,period} = window.MT.HonorRecords;
const may = Date.parse('2026-06-01T00:00:00+08:00') - 1; // Sunday
const june = may + 1;
const week2 = june + 7*86400000;
const july = Date.parse('2026-07-01T00:00:00+08:00');
for (const [a,b,week,month] of [[may,june,false,false],[june,week2,false,true],[july-1,july,true,false]]) {
  assert.equal(period('endless.week',a)===period('endless.week',b),week);
  assert.equal(period('floors.month',a)===period('floors.month',b),month);
  assert.equal(period('wins.all',a),'all');
}
const old = {
  endlessBest: 555, clearedAscensions: [0,3,5], orbs: 17,
  endlessRecords: [
    {id:'a',heroName:hero.name,asc:5,floor:128}, {id:'b',heroName:red.name,asc:5,floor:80},
    {id:'a',heroName:hero.name,asc:5,floor:110}, {id:'low',heroName:red.name,asc:3,floor:555},
    {id:'bad',heroName:hero.name,asc:5,floor:9e35}, null
  ],
  activeRun:{runId:'b',hero:red,ascension:5,chaptersCleared:8,endless:{floor:83}}
};
function clone(v){return JSON.parse(JSON.stringify(v))}
let data=clone(old);
const migrate=()=>update(data,{type:'migrate',now:may});
const run=(runId,extras={})=>({runId,hero,ascension:5,chaptersCleared:8,...extras});
const send=(type,r,extras={})=>update(data,{type,run:r,now:may,...extras});
function check(expected,now=may) {
  const before=JSON.stringify(data);
  const scores=snapshot(data,now);
  assert.equal(Object.keys(scores).length,20);
  for(const [key,n] of Object.entries(expected))assert.equal(scores[key],n,key);
  assert.equal(before,JSON.stringify(data),'snapshot did not mutate the save');
}
check({'wins.all':2,'endless.all':128,'hero_01.all':128,'hero_11.all':82});
assert(migrate());
assert.deepEqual({...data,honorRecords:undefined},{...old,honorRecords:undefined});
data=clone(data);
assert(!migrate());
check({'wins.all':2,'endless.week':0,'boss.month':0,'streak.all':0,'speed.all':0,'floors.month':0,'wins.month':0});
assert(!send('win',run('a')));
assert(!send('floor',data.activeRun,{floor:82}));
assert(send('floor',data.activeRun,{floor:83}));
check({'wins.all':2,'hero_11.all':83,'endless.week':83,'floors.month':1,'endless.all':128});
assert(!send('floor',data.activeRun,{floor:83,now:june}));
check({'endless.week':0,'floors.month':0},june);
assert(send('floor',data.activeRun,{floor:84,now:june}));
check({'endless.week':84,'floors.month':1,'hero_11.all':84},june);
check({'endless.week':0,'floors.month':1},week2);
data={clearedAscensions:[5]};
assert(migrate());check({'wins.all':1,'wins.month':0});
data={activeRun:run('cur',{chaptersCleared:4})};
assert(migrate());
for(const extras of [{ascension:4},{ascension:6},{isTutorial:true},{runId:''}]){
  for(const type of ['boss','win','loss','abandon','floor']) assert(!send(type,run('skip',extras),{floor:1}));
}
for(let i=4;i<=7;i++){
  const r=run('cur',{chaptersCleared:i});
  assert.equal(send('boss',r),i!==4);
  assert(!send('boss',r));
}
assert(send('win',run('cur'),{timeMs:7001}));
assert(!send('win',run('cur'),{timeMs:5000}));
assert(!send('loss',run('cur')));
check({'boss.month':4,'wins.month':1,'wins.all':1,'streak.all':1,'speed.all':7001});
data=clone(data);
const endless=run('cur',{endless:{floor:1}});
assert(send('floor',endless,{floor:1,now:june}));
assert(!send('loss',endless,{now:june}));
assert(!send('abandon',endless,{now:june}));
assert(send('win',run('two',{clockPartial:true}),{timeMs:1,now:june}));
assert(send('loss',run('lost',{chaptersCleared:2}),{now:june}));
assert(send('win',run('three'),{timeMs:9000,now:june}));
assert(!send('loss',run('lost'),{now:june}));
assert(send('abandon',run('quit',{chaptersCleared:1}),{now:june}));
assert(send('win',run('four'),{timeMs:6500,now:june}));
assert(!send('win',run('quit'),{timeMs:1,now:june}));
check({'boss.month':3,'wins.month':3,'wins.all':4,'speed.all':6500,'streak.all':2,'floors.month':1},june);
assert.equal(data.honorRecords.streak,1);
assert(!send('win',run('four'),{timeMs:1,now:july}));
check({'wins.month':0,'boss.month':0,'floors.month':0,'wins.all':4},july);
for (const bad of [{version:1},{version:2},{version:1,heroes:null,runs:[]}]){
  data={...clone(old),honorRecords:bad};
  assert(!migrate());
  assert(!send('win',run('skip')));
  assert.equal(data.honorRecords,bad);
  check({'endless.all':128,'wins.all':2});
}
data={};
const productionRun=i=>run('run_'+(june+i)+'_test');
for (let i=0;i<1000;i++) assert(send('win',productionRun(i)));
data=clone(data);
assert.equal(Object.keys(data.honorRecords.runs).length,64);
assert(!send('win',productionRun(0)));
assert(!send('win',productionRun(997)));
assert(send('floor',productionRun(999),{floor:1}));
check({'wins.all':1000,'floors.month':1});
console.log('PASS: 20 boards, legacy floors and proven wins, active-run migration, mode filtering, receipt replay, speed, streak, UTC+8 weekly/monthly boundaries, malformed saves, 1000-run compaction.');
