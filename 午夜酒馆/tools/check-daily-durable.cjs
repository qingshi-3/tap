// node tools/check-daily-durable.cjs [dist] — memory-only storage, clock, ads and cloud.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const src = fs.readFileSync(path.resolve(__dirname,'..',process.argv[2]||'.','js/v14Meta.js'),'utf8');
const key='mt_v14_2_meta_v1', retry=key+'_reward_retry', owner='mt_honor_owner_v1';
const store=new Map();
let blocked,day=1,rolls=0,uploads=0;
const localStorage={
  getItem:k=>store.get(k)??null, removeItem:k=>store.delete(k),
  setItem(k,v){if(blocked==='all'||(blocked && k===key))throw Error('write denied');store.set(k,v)}
};
class Clock extends Date {
  constructor(){super(2026,11,day,12)}
  static now(){return +new Clock()}
}
function load(bridge={scheduleCloudSync(){uploads++}}){
  const window={MT:{V14_TAP:{bridge},V14_RNG:{rollInt(){rolls++;return 7}}}};
  vm.runInNewContext(src,{window,localStorage,Date:Clock,console});
  return Object.assign(window.MT.V14_META.manager,{retains:window.MT.V14_META.retainsRewards});
}
const value=m=>10*m.data.orbs+m.data.shards;
const clean=()=>{
  blocked=false; store.clear(); day=1;
  const m=load();
  m.data.activeRun={hero:{id:'hero_01'},wave:8,roster:[],secret:'local-test-run'};
  m.data.shards=6;
  m.save(true);
  m.save(true);
  return m;
};
function fail(m,claim,mode=true){
  const snapshot=JSON.stringify(m.data),primary=store.get(key),backup=store.get(key+'_backup'),before=uploads;
  blocked=mode;
  assert(!claim());
  assert.equal(JSON.stringify(m.data),snapshot);
  assert.equal(store.get(key),primary);
  assert.equal(store.get(key+'_backup'),backup);
  assert.equal(uploads,before);
  blocked=false;
}
for (const kind of ['free','double','extra','skip-ad']) {
  let m=clean();
  const extra=kind==='extra', doubled=kind!=='free',countAd=doubled && kind!=='skip-ad';
  const start=value(m);
  rolls=0;
  if(extra)assert.equal(m.claimDailyCheckin().base,7);
  fail(m,()=>extra?m.doubleDailyCheckin(true):m.claimDailyCheckin(doubled,countAd));
  assert(!store.get(retry).includes('local-test-run'));
  assert.equal(m.pendingDailyReward().extra,extra);
  assert.equal(m.pendingDailyReward().doubled,doubled);
  // A later checkpoint must not invalidate the completed video.
  m.data.activeRun.wave=9; m.save(true);
  m=load();
  assert.equal(m.pendingDailyReward().base,7);
  const result=m.retryDailyReward();
  assert.equal(extra?result.extra:result.base,7);
  assert.equal(rolls,1);
  assert(!store.has(retry));
  assert.equal(m.retryDailyReward(),null);
  m=load();
  assert.equal(value(m),start+(doubled?14:7));
  assert.equal(m.data.totalAdsWatched,countAd?1:0);
  assert.equal(m.data.activeRun.wave,9);
  assert.equal(m.claimDailyCheckin(true,true),null);
  if(doubled)assert.equal(m.doubleDailyCheckin(true),null);
}
let m=clean();
fail(m,()=>m.claimDailyCheckin(true,true),'all');
assert(!store.has(retry));
assert(m.retryDailyReward());
assert.equal(load().data.totalAdsWatched,1);
m=clean();
for (const action of ['inspect','bind','save','restart']) {
  m=clean();
  m.data.endlessChest={day:20261201,tier:25,paid:0};
  m.save(true);
  const offer=m.endlessChestStatus(), initial=value(m);
  fail(m,()=>m.claimDailyCheckin(true,true));
  fail(m,()=>m.claimEndlessChest(offer,true,true));
  m.save(true);
  assert.equal(JSON.parse(store.get(retry)).owner,'');
  store.set(owner,JSON.stringify({openid:'first-player',id:'1'}));
  if (action==='bind') m.onFirstOwnerBound();
  if (action==='save') m.save(true);
  if (action==='restart') m=load();
  assert.equal(m.getLocalSaveSnapshot().reason,'pending_reward');
  assert(m.pendingDailyReward() && m.pendingChestReward(offer));
  assert(JSON.parse(store.get(retry)).owner);
  assert(!store.get(retry).includes('first-player'));
  const prior=store.get(retry);
  store.set(owner,JSON.stringify({openid:'other-player',id:'1'}));
  m.onFirstOwnerBound();
  assert(!m.pendingDailyReward() && !load().pendingChestReward(offer));
  assert.equal(load().getLocalSaveSnapshot().reason,'owner_changed');
  assert.equal(store.get(retry),prior);
  store.set(owner,JSON.stringify({openid:'first-player',id:'1'}));
  m=load();
  assert(m.retryDailyReward());
  assert(m.claimEndlessChest(offer,true));
  assert.equal(value(load()),initial+54);
  assert.equal(load().data.totalAdsWatched,2);
}
m=clean();
store.set(owner,JSON.stringify({openid:'fixture-account'}));
fail(m,()=>m.claimDailyCheckin(true,true));
assert(!store.get(retry).includes('fixture-account'));
store.set(owner,JSON.stringify({openid:'other-account'}));
assert(!m.retryDailyReward());
assert(!load().pendingDailyReward());
m=clean();
fail(m,()=>m.claimDailyCheckin(true,true));
m.data={...m.data};
assert(!m.retryDailyReward());
const invalid=JSON.parse(store.get(retry));
invalid.daily.base=999;
store.set(retry,JSON.stringify(invalid));
assert(!load().pendingDailyReward());
store.set(retry,'{');
m=load();
assert(!m.pendingDailyReward());
assert(m.claimDailyCheckin());
assert.equal(m.data.totalAdsWatched,0);
m=clean();
fail(m,()=>m.claimDailyCheckin(true,true));
day++;
assert(!m.retryDailyReward());
assert(!load().pendingDailyReward());
m=clean();
fail(m,()=>m.claimDailyCheckin(true,true));
let newer=JSON.parse(store.get(key)); newer.orbs++; newer.revision++;
store.set(key,JSON.stringify(newer));
assert(!m.retryDailyReward());
assert.equal(store.get(key),JSON.stringify(newer));
assert(!load().pendingDailyReward());
function cloudAttempt(compatible, patch={}, duringRead=()=>{}) {
  const remote={...JSON.parse(store.get(key)),...patch};
  remote.revision++;remote.orbs+=20;
  let complete,changed=false;
  const bridge={pullCloudSave(_,cb){complete=cb},scheduleCloudSync(){}};
  const current=load(bridge);
  current.syncFromCloud(()=>{changed=true});
  duringRead(current,bridge);
  const snapshot=JSON.stringify(current.data), disk=[...store];
  // Even compatible, newer saves now need a choice when a local branch exists.
  const envelope={schemaVersion:2,revision:remote.revision,savedAt:remote.savedAt,meta:remote};
  assert.equal(complete(envelope),false);
  assert.equal(changed,false);
  assert.equal(JSON.stringify(current.data),snapshot);
  assert.deepEqual([...store],disk);
  const held=current.pendingDailyReward() || current.pendingChestReward(current.data.endlessChest);
  if (!held && !bridge.adBusy) assert.equal(current.retains(current.data,remote),compatible);
  if (compatible) {
    const choice=current.prepareSaveChoice(current.getLocalSaveSnapshot(),envelope,'cloud');
    assert(choice.ok && choice.apply());
    assert.equal(load().data.orbs,remote.orbs);
  } else if (held || bridge.adBusy) {
    const choice=current.prepareSaveChoice(current.getLocalSaveSnapshot(),envelope,'cloud');
    assert.equal(choice.reason,held?'pending_reward':'busy');
    assert.deepEqual([...store],disk);
  }
  return current;
}
m=clean();
cloudAttempt(false,{},(_,bridge)=>{bridge.adBusy=true});
cloudAttempt(false,{},current=>fail(current,()=>current.claimDailyCheckin(true,true)));
assert(cloudAttempt(false).pendingDailyReward());
assert(load().retryDailyReward());
cloudAttempt(false,{totalAdsWatched:0});
cloudAttempt(false,{dailyCheckedIn:false});
cloudAttempt(false,{dailyCheckinDoubled:false});
cloudAttempt(false,{dailyCheckinBase:5});
cloudAttempt(true,{dailyDate:'2026-11-30',dailyCheckedIn:false,dailyCheckinDoubled:false,
  checkinReceipts:[{date:'2026-12-1',base:7,doubled:true}]});
m=clean();
assert(m.claimDailyCheckin());
cloudAttempt(false,{dailyCheckedIn:false});
cloudAttempt(true,{dailyCheckinDoubled:true,totalAdsWatched:1});
m=clean();
m.data.endlessChest={day:20261201,tier:25,paid:0};m.save(true);
fail(m,()=>m.claimEndlessChest(m.endlessChestStatus(),true,true));
assert(cloudAttempt(false).pendingChestReward(m.endlessChestStatus()));
m=load();
assert(m.claimEndlessChest(m.endlessChestStatus(),true));
cloudAttempt(false,{endlessChest:null});
cloudAttempt(false,{endlessChest:{day:20261201,tier:25,paid:20}});
cloudAttempt(true);
day++;
cloudAttempt(true,{endlessChest:null});
m=clean();
m.data.endlessChest={day:20261201,tier:25,paid:0};m.save(true);
const offer=m.endlessChestStatus(),start=value(m);
fail(m,()=>m.claimEndlessChest(offer,true,true));
fail(m,()=>m.claimDailyCheckin(true,true));
m=load();
assert(m.pendingChestReward(offer));
assert(m.retryDailyReward());
m=load();
assert(m.pendingChestReward(offer));
assert(m.claimEndlessChest(offer,true));
assert(!m.pendingChestReward(offer));
m=load();
assert.equal(value(m),start+14+40);
assert.equal(m.data.totalAdsWatched,2);
assert(!m.claimEndlessChest(offer,true,true));
m=clean();
fail(m,()=>m.commitReward({activeRun:{...m.data.activeRun,wave:10}},true));
assert(m.commitReward({activeRun:{...m.data.activeRun,wave:10}},true));
assert.equal(load().data.activeRun.wave,10);
assert.equal(load().data.totalAdsWatched,1);
m=clean();
m.heroTrialStatus=()=> 'ad';
m.previewRunThemes=()=>({canUnlockWish:!m.data.prepWishUnlocked});
fail(m,()=>m.markHeroTrialed('hero_02',true));
fail(m,()=>m.grantPrepWish(null,true));
assert(m.markHeroTrialed('hero_02',true));
assert(m.grantPrepWish(null,true));
assert(!m.grantPrepWish(null,true));
m=load();
assert(m.data.prepWishUnlocked);
assert(m.data.dailyTrialHeroes.includes('hero_02'));
assert.equal(m.data.dailyAdTrials,1);
assert.equal(m.data.totalAdsWatched,2);
console.log('PASS daily/free/extra, chest, checkpoint, retry, ads, trial, wish, midnight, account, cloud and stale writer');
