// node tools/check-endless-chest.cjs [dist]. Fake clock, storage and cloud only.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.resolve(__dirname,'..',process.argv[2]||'.','js/v14Meta.js'),'utf8');
const key='mt_v14_2_meta_v1';
const store=new Map();
let blocked=false, envelope, day=1;
const localStorage={
  getItem:k=>store.get(k)??null, removeItem:k=>store.delete(k),
  setItem(k,v){if(blocked)throw Error('write denied');store.set(k,v)}
};
class Clock extends Date {
  constructor(){super(2026,11,day,12)}
  static now(){return +new Clock()}
}
function load(){
  const bridge={scheduleCloudSync(v){envelope=JSON.parse(JSON.stringify(v))}};
  const window={MT:{V14_TAP:{bridge}}};
  vm.runInNewContext(src,{window,localStorage,Date:Clock});
  return window.MT.V14_META.manager;
}
const value=m=>10*m.data.orbs+m.data.shards;
function run(){return {hero:{id:'hero_01'},wave:8,roster:[],endless:{floor:1}}}
function win(m,r,n){
 r.endless.floor=n;
 m.recordEndlessTier(r,n);
 r.endless.floor++;
 m.saveActiveRun(r);
}
for(const [n,base] of [[10,5],[15,10],[20,15],[25,20],[30,25],[35,30],[40,35],[45,40],[50,50]]){
  for(const double of [false,true]){
    store.clear();
    const m=load(),r=run();
    m.data.shards=8;
    win(m,r,9);assert.equal(m.endlessChestStatus().base,0);
    win(m,r,n);const c=m.endlessChestStatus();
    const before=value(m),expected=before+base*(double?2:1);
    assert.equal(c.base,base);
    assert(m.claimEndlessChest(c,double));
    assert.equal(value(m),expected);
    assert.equal(envelope.meta.endlessChest.paid,expected-before);
    assert.deepEqual(envelope.meta.activeRun,r);
    assert(!m.claimEndlessChest(c,!double));
    const reload=load();
    win(reload,run(),50);
    assert(!reload.claimEndlessChest(reload.endlessChestStatus(),true));
    assert.equal(value(reload),expected);
  }
}
store.clear();
let m=load(),r=run();
m.data.endlessBest=50;
m.data.giftReceipts=['kept'];
r.endless.floor=30;
m.saveActiveRun(r);
m=load();
assert.equal(m.endlessChestStatus().base,0);
win(m,r,30);
const old=m.endlessChestStatus();
win(m,run(),15);assert.equal(m.endlessChestStatus().tier,30);
win(m,r,35);assert(!m.claimEndlessChest(old,true));
const offer=m.endlessChestStatus(),before=value(m);
blocked=true;assert(!m.claimEndlessChest(offer,true));blocked=false;
assert.equal(value(m),before);assert.equal(m.endlessChestStatus().paid,0);
assert(m.claimEndlessChest(offer,false));
day++;
m=load();r=m.data.activeRun;
assert.equal(m.endlessChestStatus().next,40);
assert(!m.claimEndlessChest(offer,true));
for(const floor of [35,36,37,38,39])win(m,r,floor);
assert.equal(m.endlessChestStatus().base,0);
win(m,r,40);m.clearActiveRun();
m=load();assert.equal(m.endlessChestStatus().tier,40);
const stale=m.endlessChestStatus();
day++;assert(!m.claimEndlessChest(stale,true));assert.equal(m.endlessChestStatus().tier,0);
win(m,run(),50);assert(m.claimEndlessChest(m.endlessChestStatus(),true));
day--;win(m,run(),50);assert(!m.claimEndlessChest(m.endlessChestStatus(),true));
day+=2;win(m,run(),55);assert.equal(m.endlessChestStatus().base,0);
assert.equal(value(m),before+30+100);assert.equal(m.data.giftReceipts[0],'kept');
console.log('PASS 9 tiers x2, old saves, claim once, failure, reload, midnight, clock rollback, 50+ cap, cloud receipt');
