// node tools/check-expedition-sign.cjs [optional baseline zip or dist directory]
// Production manager and bridge, isolated clocks, memory-only storage and TapTap SDK.
'use strict';
const assert = require('node:assert/strict');
const {readFileSync, statSync} = require('node:fs');
const {execFileSync} = require('node:child_process');
const path = require('node:path');
const vm = require('node:vm');
const primary = 'mt_v14_2_meta_v1';
const day = 86400000, start = Date.parse('2027-02-17T12:00:00+08:00');
const midnight = Date.parse('2027-02-18T00:00:00+08:00');
const end = midnight + 15 * day;
const config = {id:'unit-fixture', start, end, redeemEnd:end + 2 * day, tapUrl:''};
const baseline = process.argv[2], root = path.join(__dirname, '..');
const scripts = ['v14TapBridge.js', 'v14Meta.js', 'expeditionSign.js'].map(file => {
  const base = baseline && file !== 'expeditionSign.js' ? baseline : root;
  const source = statSync(base).isDirectory()
    ? readFileSync(path.join(base, 'js', file), 'utf8')
    : execFileSync('unzip', ['-p', base, 'dist/js/' + file], {encoding:'utf8'});
  return new vm.Script(source, {filename:file});
});

function boot(store = new Map(), cloud = null) {
  const h = {now:start, store};
  const timers = new Map(), files = new Map();
  let seq = 0;
  const upload = o => {
    cloud.save = JSON.parse(files.get(o.archiveFilePath));
    o.success({uuid:'slot'});
  };
  const context = vm.createContext({
    Date:class extends Date {
      constructor(...args) { super(...(args.length ? args : [h.now])); }
      static now() { return h.now; }
    },
    setTimeout(fn) { timers.set(++seq, fn); return seq; },
    clearTimeout(id) { timers.delete(id); },
    localStorage:{
      getItem:k => store.get(k) ?? null,
      setItem(k, v) {
        if (h.reject && k === primary) throw Error('disk full');
        store.set(k, String(v));
      },
      removeItem:k => store.delete(k)
    },
    tap:cloud && {
      env:{USER_DATA_PATH:'/mock'},
      getCloudSaveManager:() => ({
        getArchiveList:o => o.success({saves:cloud.save ? [{name:'main_save', uuid:'slot', fileId:1}] : []}),
        getArchiveData(o) {
          files.set(o.targetFilePath, JSON.stringify(cloud.save));
          o.success({filePath:o.targetFilePath});
        },
        createArchive:upload, updateArchive:upload
      }),
      getFileSystemManager:() => ({
        writeFile(o) { files.set(o.filePath, o.data); o.success({}); },
        readFile:o => o.success({data:files.get(o.filePath)})
      })
    }
  });
  context.window = context;
  for (const script of scripts) script.runInContext(context);
  const mt = context.MT;
  mt.expeditionConfig = {...config};
  h.flush = () => {
    const cb = timers.get(h.bridge.syncTimer);
    assert.ok(cb, 'expected cloud upload');
    timers.delete(h.bridge.syncTimer);
    cb();
  };
  return Object.assign(h, {mt, sign:mt.expeditionSign, manager:mt.V14_META.manager, bridge:mt.V14_TAP.bridge});
}

{
  const h = boot(), {sign, mt} = h;
  delete mt.expeditionConfig;
  assert.equal(sign.claim().ok, false);
  mt.expeditionConfig = {...config};
  h.now = start - 1;
  assert.equal(sign.claim().ok, false);
  assert.equal(h.store.size, 0);
  h.now = start;
  const {active,dayKey,claimed,today,canClaim,daysLeft,reason} = sign.state();
  assert.deepEqual({active,dayKey,claimed,today,canClaim,daysLeft,reason},
    {active:true, dayKey:'2027-02-17', claimed:0, today:false, canClaim:true, daysLeft:16, reason:''});
  h.now = midnight - 1;
  assert.equal(sign.claim().amount, 1);
  assert.equal(sign.claim().ok, false);
  h.now++;
  assert.equal(sign.state().daysLeft, 15);
  assert.equal(sign.state().dayKey, '2027-02-18');
  assert.equal(sign.claim().amount, 1);
  h.now += 2 * day;
  assert.equal(sign.claim().amount, 1);
  h.now -= day; // unclaimed day during rollback
  assert.equal(sign.state().today, false);
  assert.equal(sign.claim().ok, false);
  h.now = end - 1;
  assert.equal(sign.state().daysLeft, 1);
  assert.equal(sign.claim().amount, 1);
  h.now = end;
  assert.equal(sign.state().active, false);
  assert.equal(sign.claim().ok, false);
  assert.equal(sign.state().claimed, 4);
  mt.expeditionConfig.end += 1;
  assert.equal(sign.state().daysLeft, 1);
  assert.equal(sign.claim().ok, true);
}

{
  const gift = 'a'.repeat(64);
  const old = {revision:0, orbs:9, shards:7, unlockedHeroes:['hero_01'], giftReceipts:[gift]};
  const store = new Map([[primary, JSON.stringify(old)]]);
  const amounts = [1,1,1,1,1,1,3,1,1,1,1,1,1,5];
  for (const [i, amount] of amounts.entries()) {
    const h = boot(store);
    h.now += day * i;
    assert.equal(h.sign.state().claimed, i);
    assert.equal(h.sign.claim().amount, amount);
    assert.equal(h.sign.claim().amount, 0);
    assert.equal(h.sign.state().today, true);
  }
  const h = boot(store);
  h.now += 14 * day;
  assert.equal(h.sign.claim().ok, false);
  const d = JSON.parse(store.get(primary));
  assert.equal(d.orbs, 29);
  assert.equal(d.shards, 7);
  assert.equal(d.giftReceipts[0], gift);
  assert.equal(d.giftReceipts.length, 15);
  assert.equal(d.revision, 14);
  h.mt.expeditionConfig.id = 'next-event';
  assert.equal(h.sign.state().claimed, 0);
  assert.equal(h.sign.claim().amount, 1);
  h.manager.data.giftReceipts = {};
  assert.equal(h.sign.claim().ok, false);
}

{
  const h = boot(), stale = boot(h.store);
  const before = JSON.stringify(h.manager.data);
  h.reject = true;
  assert.equal(h.sign.claim().ok, false);
  assert.equal(JSON.stringify(h.manager.data), before);
  assert.equal(h.store.has(primary), false);
  h.reject = false;
  assert.equal(h.sign.claim().amount, 1);
  const saved = h.store.get(primary);
  assert.equal(stale.sign.claim().ok, false);
  assert.equal(h.store.get(primary), saved);
  assert.equal(boot(h.store).sign.claim().ok, false);
}

{
  const cloud = {}, a = boot(new Map(), cloud);
  assert.equal(a.sign.claim().ok, false);
  a.manager.syncFromCloud();
  for (const flag of ['initialRead','cloudFrozen','choiceBusy','cloudUncertain']) {
    a.bridge[flag] = true;
    assert.equal(a.sign.claim().ok, false);
    a.bridge[flag] = false;
  }
  a.reject = true;
  assert.equal(a.sign.claim().ok, false);
  assert.ok(!a.bridge.pendingSyncPayload);
  a.reject = false;
  assert.equal(a.sign.claim().amount, 1);
  a.flush();
  assert.equal(cloud.save.meta.giftReceipts.length, 1);
  const b = boot(new Map(), cloud);
  b.manager.syncFromCloud();
  assert.equal(b.sign.state().today, true);
  assert.equal(b.sign.claim().ok, false);
  b.now += day;
  assert.equal(b.sign.claim().amount, 1);
  b.flush();
  assert.equal(cloud.save.meta.giftReceipts.length, 2);
  const stale = boot(a.store, cloud);
  stale.now += day;
  stale.manager.syncFromCloud();
  assert.ok(stale.bridge.cloudFrozen);
  assert.equal(stale.sign.claim().ok, false);
  assert.equal(cloud.save.meta.giftReceipts.length, 2);
}

function makeup(h, watched = true) {
  return h.sign.applyMakeup(h.sign.state().makeupKey, watched);
}

{
  const h = boot();
  assert.equal(h.sign.claim().ok, true);
  assert.equal(h.sign.state().missed, 0);
  assert.equal(makeup(h).ok, false); // no future days
  h.now = midnight + 2 * day;
  assert.equal(h.sign.state().missed, 2);
  assert.equal(makeup(h).ok, false); // take today's free reward first
  assert.equal(h.sign.claim().ok, true);
  const offer = h.sign.state();
  assert.equal(offer.remaining, 2);
  assert.equal(makeup(h, false).ok, false);
  const stale = boot(h.store);
  stale.now = h.now;
  const before = JSON.stringify(h.manager.data);
  h.reject = true;
  const fail = makeup(h);
  assert.equal(fail.ok, false);
  assert.equal(fail.retryable, true);
  assert.equal(JSON.stringify(h.manager.data), before);
  h.reject = false;
  assert.equal(h.sign.applyMakeup(offer.makeupKey, true).amount, 1);
  assert.equal(h.sign.applyMakeup(offer.makeupKey, true).ok, false); // duplicate SDK callback
  assert.equal(makeup(stale).ok, false);
  assert.equal(stale.manager.data.totalAdsWatched, 0);
  assert.ok(stale.manager.saveWarning);
  const next = h.sign.state().makeupKey;
  h.now += day;
  assert.equal(h.sign.claim().ok, true);
  assert.equal(h.sign.applyMakeup(next, true).ok, false); // stale ad after midnight
  assert.equal(makeup(h).amount, 1);
  assert.equal(h.sign.state().claimed, 5);
  assert.equal(h.sign.state().remaining, 0);
  assert.equal(makeup(h).ok, false);
  h.now -= day;
  assert.equal(makeup(h).ok, false);
  assert.equal(h.manager.data.totalAdsWatched, 2);
}

{
  // A half-funded milestone can become today's free reward. Keep the unused
  // ticket, even across devices, and spend it before offering another video.
  const cloud = {}, a = boot(new Map(), cloud);
  a.now += 8 * day;
  a.manager.syncFromCloud();
  assert.ok(a.sign.claim().ok);
  for (let i=0; i<5; i++) assert.equal(makeup(a).amount, 1);
  assert.equal(a.sign.state().cost, 2);
  const milestone = a.sign.state().makeupKey;
  const first = makeup(a);
  assert.ok(first.ok);
  assert.equal(first.amount, 0);
  assert.equal(a.sign.state().tickets, 1);
  assert.equal(a.sign.applyMakeup(milestone, true).ok, false);
  assert.equal(makeup(a, false).ok, false);
  a.flush();
  assert.equal(cloud.save.meta.totalAdsWatched, 6);
  const b = boot(new Map(), cloud);
  b.now = a.now + day;
  b.manager.syncFromCloud();
  assert.equal(b.sign.state().tickets, 1);
  assert.equal(b.sign.state().canMakeup, false);
  assert.equal(b.sign.claim().amount, 3);
  const offer = b.sign.state();
  assert.equal(offer.cost, 1);
  assert.equal(offer.tickets, 1);
  assert.equal(makeup(b, true).ok, false);
  for (const flag of ['cloudFrozen','choiceBusy','initialRead','cloudUncertain']) {
    b.bridge[flag] = true;
    assert.equal(makeup(b, false).ok, false);
    b.bridge[flag] = false;
  }
  assert.equal(makeup(b, false).amount, 1);
  assert.equal(b.sign.state().tickets, 0);
  assert.equal(b.sign.applyMakeup(offer.makeupKey, false).ok, false);
  b.flush();
  assert.equal(cloud.save.meta.totalAdsWatched, 6);
  assert.equal(cloud.save.meta.orbs, 20);
  assert.equal(makeup(b).amount, 1);
  b.manager.data.giftReceipts.push(b.manager.data.giftReceipts.at(-1));
  assert.equal(b.sign.state().canMakeup, false);
  assert.equal(b.sign.state().canClaim, false);
}

{
  // Last-day first visit: 1 free + 13 makeups from 15 completed videos.
  let h = boot();
  h.now = end - 1;
  assert.equal(h.sign.state().missed, 13);
  assert.equal(makeup(h).ok, false);
  assert.equal(h.sign.claim().amount, 1);
  assert.equal(h.sign.state().remaining, 13);
  const payouts = [1,1,1,1,1,0,3,1,1,1,1,1,1,0,5];
  let total = 1;
  for (const [i, expected] of payouts.entries()) {
    const s = h.sign.state();
    assert.ok(s.canMakeup);
    assert.equal(s.remaining, 14 - s.claimed);
    const r = makeup(h);
    assert.equal(r.ok, true);
    assert.equal(r.amount, expected);
    total += r.amount;
    assert.equal(h.sign.applyMakeup(s.makeupKey, true).ok, false);
    h = boot(h.store);
    h.now = end - 1;
    assert.equal(h.manager.data.orbs, 10 + total);
    assert.equal(h.manager.data.totalAdsWatched, i + 1);
    assert.equal(h.sign.state().tickets, expected ? 0 : 1);
    assert.equal(h.sign.state().claimed, s.claimed + (expected ? 1 : 0));
  }
  assert.equal(total, 20);
  assert.equal(h.sign.state().claimed, 14);
  assert.equal(h.sign.state().remaining, 0);
  assert.equal(h.sign.state().cost, 0);
  assert.equal(makeup(h).ok, false);
  assert.equal(h.sign.claim().ok, false);
}

{
  const h = boot();
  h.now = end - 1;
  assert.ok(h.sign.claim().ok);
  const s = h.sign.state();
  h.now = end;
  assert.equal(h.sign.applyMakeup(s.makeupKey, true).ok, false);
  assert.equal(h.manager.data.totalAdsWatched, 0);
}
console.log('PASS expedition sign: Beijing clock, free + 13 makeups / 15 videos / 20 orbs, ticket carry, retries, old saves and cloud conflicts');
