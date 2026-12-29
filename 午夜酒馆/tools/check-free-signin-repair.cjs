// node tools/check-free-signin-repair.cjs [dist] — isolated game instances sharing an in-memory device.
'use strict';
const assert = require('node:assert/strict');
const {test} = require('node:test');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const filename = path.resolve(__dirname, '..', process.argv[2] || '.', 'js/v14Meta.js');
const script = new vm.Script(fs.readFileSync(filename, 'utf8'), {filename});
const primary = 'mt_v14_2_meta_v1', retry = primary + '_reward_retry';
const account = 'mt_honor_owner_v1';
const copy = value => JSON.parse(JSON.stringify(value));
const value = data => data.orbs * 10 + data.shards;

function device(existing = true, bound = true, {legacyWebView = false} = {}) {
  const store = new Map([['unrelated','keep']]);
  if (bound) store.set(account,JSON.stringify({openid:'original'}));
  const state = {store, day:1, deny:null, rolls:0, cloud:0};
  class Clock extends Date {
    constructor() { super(2026, 11, state.day, 12); }
    static now() { return +new Clock(); }
  }
  function write(k, v) {
    if (state.deny === k || state.deny === '*') throw Error('storage denied');
    if (state.refuseChangedPrimary && k === primary && v !== store.get(k)) {
      throw Error('only identical main-save writes are accepted');
    }
    if (state.ignore === k) return;
    if (v === null) store.delete(k);
    else store.set(k,v);
  }
  const localStorage = {
    getItem:k=>store.get(k) ?? null, setItem:write, removeItem:k=>write(k,null)
  };
  state.boot = () => {
    const bridge={scheduleCloudSync(){state.cloud++;}};
    if (legacyWebView) Object.assign(bridge,{caps:{canCloud:true},emptyVerified:true});
    const window={localStorage, MT:{V14_TAP:{bridge}, V14_RNG:{rollInt(){state.rolls++;return 5;}}}};
    const context=vm.createContext({window, localStorage, Date:Clock, console});
    if (legacyWebView) vm.runInContext('delete Object.hasOwn',context);
    script.runInContext(context);
    return window.MT.V14_META.manager;
  };
  const m = state.m = state.boot();
  if (existing) {
    Object.assign(m.data, {orbs:48,shards:7,totalAdsWatched:3,giftReceipts:['kept'],
      activeRun:{hero:{id:'hero_01'},wave:6,roster:[],runId:'keep-this-run'},
      endlessChest:{day:20261201,tier:25,paid:0}});
    m.save(true);
    m.save(true);
    assert.equal(state.boot().data.orbs,48);
  }
  state.fail = (claim=()=>m.claimDailyCheckin(), denied=primary) => {
    const before = copy(m.data), disk = store.get(primary);
    state.deny = denied;
    assert(!claim());
    state.deny = null;
    assert.deepEqual(copy(m.data),before);
    assert.equal(store.get(primary),disk);
    assert(m._writeFailed);
  };
  return state;
}

function repair(s, expected, m=s.m, ...args) {
  const before = copy(m.data), {cloud,rolls} = s;
  const result = m.repairFreeCheckin(...args);
  assert.equal(result.ok,expected,JSON.stringify(result));
  assert.equal(typeof result.reason,'string');
  assert.equal(s.cloud,cloud,'repair queued a cloud write');
  assert.equal(s.rolls,rolls,'repair rerolled the reward');
  assert.equal(s.store.get('unrelated'),'keep');
  const progress = data => {
    const {revision,savedAt,playtimeSec,...rest} = copy(data);
    return rest;
  };
  assert.deepEqual(progress(m.data),progress(before));
  if (expected) {
    assert(!m._writeFailed);
    assert(!m.pendingDailyReward());
    assert(!m.data.dailyCheckedIn);
    assert.deepEqual(progress(JSON.parse(s.store.get(primary))),progress(before));
    const reloaded = s.boot();
    assert.deepEqual(progress(reloaded.data),progress(before));
    assert(!reloaded.pendingDailyReward());
    assert(!reloaded.saveWarning);
  }
}

for (const existing of [false,true]) {
  const label = existing ? 'existing save' : 'first write';
  test(label + ': recover without paying, then claim once',()=>{
    const s = device(existing);
    s.fail();
    assert.equal(s.m.pendingDailyReward().base,5);
    repair(s,true);
    assert(s.m.getLocalSaveSnapshot().ok);
    const fresh=s.boot(), start=value(fresh.data);
    assert(fresh.getLocalSaveSnapshot().ok);
    assert.equal(fresh.claimDailyCheckin().base,5);
    assert(!fresh.claimDailyCheckin());
    assert.equal(value(s.boot().data),start+5);
  });
  test(label + ': continued refusal retains the offer',()=>{
    const s = device(existing);
    s.fail();
    const disk = new Map(s.store);
    s.deny='*';
    repair(s,false);
    assert.deepEqual(s.store,disk);
    assert.equal(s.m.pendingDailyReward().base,5);
    s.deny=null;
    repair(s,true);
  });
  test(label + ': a second window committed newer progress',()=>{
    const s=device(existing);
    s.fail();
    const other=s.boot();
    assert(other.commitReward({orbs:77}));
    const disk=new Map(s.store);
    repair(s,false);
    assert.deepEqual(s.store,disk);
    assert.equal(s.boot().data.orbs,77);
  });
}

test('an unbound new player without room for a retry receipt',()=>{
  const s=device(false,false);
  s.fail(undefined,'*');
  assert(!s.store.has(retry));
  repair(s,true);
  assert.equal(s.boot().data.orbs,10);
});

test('a previously unbound receipt follows the first verified account',()=>{
  const s=device(true,false);
  s.fail();
  s.store.set(account,JSON.stringify({openid:'original'}));
  s.m.onFirstOwnerBound();
  repair(s,true);
});

test('repair a session-only receipt on a device with an existing save',()=>{
  const s=device();
  s.fail(undefined,'*');
  assert(!s.store.has(retry));
  repair(s,true);
});

test('repair a receipt restored after restart; preserve a paid-video chest',()=>{
  const s=device(), m=s.m, offer=m.endlessChestStatus(), start=value(m.data);
  s.fail(()=>m.claimEndlessChest(offer,true,true));
  s.fail();
  const loaded=s.boot();
  assert(loaded.pendingDailyReward() && loaded.pendingChestReward(offer));
  repair(s,true,loaded);
  assert(loaded.pendingChestReward(offer));
  const after=s.boot();
  assert(after.pendingChestReward(offer));
  assert(after.claimEndlessChest(offer,true));
  assert(!after.claimEndlessChest(offer,true));
  assert.equal(value(s.boot().data),start+2*offer.base);
  assert.equal(s.boot().data.totalAdsWatched,4);
});

test('refuse to discard the video chest when its receipt cannot be updated',()=>{
  const s=device(), m=s.m, offer=m.endlessChestStatus();
  s.fail(()=>m.claimEndlessChest(offer,true,true));
  s.fail();
  s.deny=retry;
  repair(s,false);
  assert(m.pendingDailyReward() && m.pendingChestReward(offer));
  s.deny=null;
  const after=s.boot();
  assert(after.pendingDailyReward() && after.pendingChestReward(offer));
  repair(s,true,after);
  assert(s.boot().pendingChestReward(offer));
});

test('a second window replaced the receipt without advancing the primary',()=>{
  const s=device();
  s.fail();
  const other=s.boot();
  s.fail(()=>other.claimDailyCheckin(true,true));
  assert(other.pendingDailyReward().doubled);
  const disk=new Map(s.store);
  repair(s,false);
  assert.deepEqual(s.store,disk);
  assert(s.boot().pendingDailyReward().doubled);
});

test('a second window changed the save selection while keeping the same primary',()=>{
  const s=device();
  s.fail();
  s.store.set(primary+'_selected',JSON.stringify({version:1,owner:'',side:'cloud',stamp:'changed'}));
  const disk=new Map(s.store);
  repair(s,false);
  assert.deepEqual(s.store,disk);
});

test('a silently dropped first write never reports successful repair',()=>{
  const s=device(false);
  s.fail();
  s.ignore=primary;
  repair(s,false);
  assert(!s.store.has(primary));
  assert.equal(s.m.data.shards,0);
  assert.equal(s.m.data.dailyCheckedIn,false);
});

test('persist the unsaved tutorial and its reward before clearing the free offer',()=>{
  const s=device(), m=s.m, prior=s.store.get(primary);
  s.deny=primary;
  m.completeTutorial(10);
  assert.equal(s.store.get(primary),prior);
  assert.equal(m.data.orbs,49);
  assert(m.data.tutorialDone && m.data.tutorialRewarded);
  s.fail();
  const preview=m.getLocalSaveSnapshot();
  assert.equal(preview.reason,'pending_reward');
  assert.equal(preview.meta.orbs,48);
  repair(s,true,m,preview,{remote:null});
  const after=s.boot();
  assert.equal(after.data.orbs,49);
  assert(after.data.tutorialDone && after.data.tutorialRewarded);
  assert.equal(after.completeTutorial(10).shards,0);
  assert.equal(after.data.orbs,49);
});

test('a failed first tutorial skip still exposes repair through the local snapshot',()=>{
  const s=device(false,false), m=s.m;
  s.deny=primary;
  m.skipTutorial();
  assert(!s.store.has(primary));
  assert(m.data.tutorialDone);
  s.fail();
  const preview=m.getLocalSaveSnapshot();
  assert.equal(preview.reason,'pending_reward');
  assert.equal(preview.meta,null);
  repair(s,true,m,preview,{remote:null});
  const after=s.boot();
  assert(after.data.tutorialDone && !after.data.tutorialRewarded);
  assert(after.getLocalSaveSnapshot().ok);
  assert.equal(after.claimDailyCheckin().base,5);
  assert.equal(value(s.boot().data),105);
});

for (const dirty of [false,true]) {
  test('refuse identical-only main-save writes '+(dirty?'with':'without')+' unsaved tutorial progress',()=>{
    const s=device(), m=s.m;
    s.refuseChangedPrimary=true;
    if (dirty) m.completeTutorial(10);
    assert(!m.claimDailyCheckin());
    const disk=new Map(s.store);
    assert(m.pendingDailyReward());
    repair(s,false);
    assert.deepEqual(s.store,disk);
    assert.equal(m.pendingDailyReward().base,5);
    assert.equal(s.boot().pendingDailyReward().base,5);
    s.refuseChangedPrimary=false;
    repair(s,true);
  });
}

test('verify the empty cloud result even on WebViews without Object.hasOwn',()=>{
  const s=device(false,false,{legacyWebView:true}),m=s.m;
  s.fail();
  const preview=m.getLocalSaveSnapshot();
  repair(s,false,m,preview,Object.create({remote:null}));
  assert(m.pendingDailyReward());
  repair(s,true,m,preview,{remote:null,uuid:null});
  assert(s.boot().getLocalSaveSnapshot().ok);
});

for (const scenario of ['nothing pending','double','extra','account change','save warning','checkpoint','next day']) {
  test('refuse: '+scenario,()=>{
    const s=device(), m=s.m;
    if (scenario==='extra') assert(m.claimDailyCheckin());
    if (scenario!=='nothing pending') {
      s.fail(()=>scenario==='extra' ? m.doubleDailyCheckin(true) : m.claimDailyCheckin(scenario==='double',scenario==='double'));
      assert(m.pendingDailyReward());
    }
    if (scenario==='account change') s.store.set(account,JSON.stringify({openid:'different'}));
    if (scenario==='save warning') m.saveWarning='protected';
    if (scenario==='checkpoint') m._checkpointPending=()=>false;
    if (scenario==='next day') s.day++;
    const disk=new Map(s.store);
    repair(s,false);
    assert.deepEqual(s.store,disk);
    if (scenario==='extra' || scenario==='double') {
      assert(m.pendingDailyReward().doubled);
      assert(s.boot().pendingDailyReward().doubled);
    }
  });
}
