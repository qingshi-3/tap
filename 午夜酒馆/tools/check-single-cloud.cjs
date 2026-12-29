// Deterministic TapTap simulator. All files, session state and SDK calls stay in memory.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const path = require('node:path');
const source = fs.readFileSync(path.resolve(__dirname, '..', process.argv[2] || '.', 'js/v14TapBridge.js'), 'utf8');
const metaSource = fs.readFileSync(path.resolve(__dirname, '..', process.argv[2] || '.', 'js/v14Meta.js'), 'utf8');
function save(revision) {
  const savedAt = 10000 + revision;
  return { schemaVersion: 2, revision, savedAt, meta: {
    revision, savedAt, orbs: revision, unlockedHeroes: ['hero_01'], activeRun: null
  }};
}
function host(initial = 3) {
  let now = 100000, sequence = 0, bridge;
  const timers = new Map(), storage = new Map(), files = new Map();
  const slot = {name: 'main_save', uuid: 'actual', fileId: 33};
  const h = {events:[], lists: 0, downloads: 0, uploads: [], deletes: [], results: [], slot,
    remote: initial ? save(initial) : null};
  const filesAPI = {
    writeFile(o) { files.set(o.filePath, o.data); o.success({}); },
    readFile(o) { o.success({data: files.get(o.filePath)}); }
  };
  function upload(method, o) {
    const data = JSON.parse(files.get(o.archiveFilePath));
    h.uploads.push({method, uuid:o.archiveUUID, time:now, data, name:o.archiveMetaData.name});
    if (h.upload) return h.upload(o, data);
    h.remote = data;
    o.success({uuid:slot.uuid});
  }
  h.cloud = {
    getArchiveList(o) {
      h.lists++;
      if (h.list) return h.list(o);
      o.success({saves:h.remote ? [slot] : []});
    },
    getArchiveData(o) {
      h.downloads++;
      if (h.download) return h.download(o);
      files.set(o.targetFilePath, JSON.stringify(h.remote));
      o.success({filePath:o.targetFilePath});
    },
    createArchive(o) { upload('create', o); },
    updateArchive(o) { upload('update', o); },
    deleteArchive(o) { h.deletes.push(o.archiveUUID); }
  };
  h.boot = (revision = 3, apply) => {
    timers.clear();
    const context = vm.createContext({
      tap:{env:{USER_DATA_PATH:'/mock'},getCloudSaveManager:()=>h.cloud,getFileSystemManager:()=>filesAPI},
      localStorage:{getItem:k=>storage.get(k)??null,setItem:(k,v)=>storage.set(k,String(v)),removeItem:k=>storage.delete(k)},
      Date:class extends Date {constructor(...args){super(...(args.length?args:[2026,2,h.day||9]));}static now(){return now;}},
      setTimeout(cb,delay){timers.set(++sequence,{at:now+delay,cb});return sequence;},
      clearTimeout(id){timers.delete(id);}
    });
    context.window = context;
    vm.runInContext(source,context);
    vm.runInContext(metaSource,context);
    bridge = h.bridge = context.MT.V14_TAP.bridge;
    context.MT.health=(...args)=>{h.events.push(args);if(h.broken)throw Error('telemetry');};
    bridge.onSyncStatusChange=()=>{if(h.broken)throw Error('listener')};
    bridge.pullCloudSave(typeof revision==='number'?save(revision):revision, r=>{h.results.push(r);return apply?.(r);});
  };
  h.push = rev=>bridge.scheduleCloudSync(typeof rev==='number'?save(rev):rev);
  h.tick = ms=>{
    const end = now + ms;
    for (let limit=1000; ; limit--) {
      assert(limit>0,'timer runaway');
      const next = [...timers.entries()].sort((a,b)=>a[1].at-b[1].at)[0];
      if (!next || next[1].at > end) break;
      timers.delete(next[0]);
      now = next[1].at;
      next[1].cb();
    }
    now=end;
    assert.deepEqual(h.deletes,[]);
    h.uploads.forEach(({name,method,uuid,time},i)=>{
      assert.equal(name,'main_save');
      if (method==='update') assert.equal(uuid,slot.uuid);
      if (i) assert(time-h.uploads[i-1].time>=62000,'upload interval');
    });
  };
  h.expect = (...ops)=>assert.deepEqual(h.uploads.map(x=>x.method+':'+x.data.revision),ops);
  return h;
}
function test(label, run) {
  try { run(); console.log('PASS',label); }
  catch (e) { process.exitCode=1; console.error('FAIL',label,e.message); }
}
test('one create, latest pending update, restart preserves UUID',()=>{
  const h=host(null);
  h.boot(); h.push(4); h.tick(1000); h.expect('create:4');
  h.push(5); h.push(6); h.tick(61000); h.expect('create:4');
  h.tick(2000); h.expect('create:4','update:6');
  h.tick(63000); h.boot(6); h.push(7); h.tick(2000); h.expect('create:4','update:6','update:7');
});
test('slow list gates writes',()=>{
  const h=host(); let list;
  h.list=o=>{list=o;};
  h.boot(); h.push(4); h.tick(12000); h.expect();
  h.list=null; list.success({saves:[h.slot]}); h.tick(2000); h.expect('update:4');
});
test('list timeout, delayed stale empty response ignored',()=>{
  const h=host(); let stale;
  h.list=o=>{stale=o; h.list=null;};
  h.boot(); h.push(4); h.tick(17000); h.expect();
  h.tick(30000); assert(h.lists>=2); h.expect('update:4');
  stale.success({saves:[]}); h.push(5); h.tick(70000); h.expect('update:4','update:5');
});
for (const [label,method] of [
  ['list failure',o=>o.fail({})],['malformed list',o=>o.success({})],
  ['invalid main UUID',o=>o.success({saves:[{name:'main_save',fileId:43}]})]
]) test(label+' preserves pending writes',()=>{
  const h=host(); h.list=method;
  h.boot(); h.push(4); h.tick(12000); h.expect();
  h.list=null; h.push(5); h.tick(150000); h.expect('update:5');
});
test('failed download blocks overwrite until verified',()=>{
  const h=host(); h.download=o=>o.fail({});
  h.boot(); h.push(4); h.tick(20000); h.expect();
  h.download=null; h.tick(150000); h.expect('update:4');
});
test('damaged remote blocks replacement',()=>{
  const h=host(); h.remote={};
  h.boot(); h.push(4); h.tick(150000); h.expect();
});
test('missing update never creates',()=>{
  const h=host(); delete h.cloud.updateArchive;
  h.boot(); h.push(4); h.tick(150000); h.expect();
});
test('duplicate slots never create or delete',()=>{
  const h=host(); h.list=o=>o.success({saves:[h.slot,{...h.slot,uuid:'another'}]});
  h.boot(); h.push(4); h.tick(150000);
  assert(h.uploads.every(u=>u.method==='update'));
});
for (const mode of ['fail','timeout','no-uuid']) test('ambiguous create '+mode+' reconciles server slot',()=>{
  const h=host(null);
  h.upload=(o,data)=>{
    h.remote=data;
    h.upload=null;
    if (mode==='fail') o.fail({errCode:400006});
    if (mode==='no-uuid') o.success({});
  };
  h.boot(); h.push(4); h.tick(5000); h.expect('create:4');
  h.push(5); h.tick(180000);
  assert(h.lists>=2); h.expect('create:4','update:5');
});
test('ambiguous update waits for confirmation before another upload',()=>{
  const h=host(); h.upload=o=>{h.upload=null;o.fail({errCode:400006});};
  h.boot(); h.push(4); h.tick(200000); h.expect('update:4');
  assert(h.bridge.cloudUncertain);
  h.remote=save(4);h.push(5);h.tick(180000);h.expect('update:4','update:5');
});
test('explicit rate rejection retries update after cooldown',()=>{
  const h=host();h.upload=o=>{h.upload=null;o.fail({errCode:400001});};
  h.boot();h.push(4);h.tick(200000);h.expect('update:4','update:4');
});
test('remote application veto freezes uploads',()=>{
  const h=host(20); h.boot({...save(3),fresh:true},()=>false); h.push(4); h.tick(150000); h.expect();
  assert(h.results.some(x=>x?.revision===20));
});
test('other device created a slot between startup and first save',()=>{
  const h=host(null); h.boot(); h.remote=save(3);
  h.push(4); h.tick(100000); h.expect('update:4');
});
test('server lost create acknowledgement and list still empty',()=>{
  const h=host(null); h.upload=()=>{};
  h.boot(); h.push(4); h.tick(5000); h.expect('create:4');
  h.push(5); h.tick(300000); h.expect('create:4');
  assert(h.lists>2);
});
test('known slot disappearing never creates replacement',()=>{
  const h=host(); h.boot(); h.remote=null;
  h.push(4); h.tick(120000); h.expect();
});
test('remote revision newer than pending local save',()=>{
  const h=host(30); let complete;
  h.download=o=>{complete=o;};
  h.boot(3); h.push(4); h.tick(2000); h.expect();
  complete.fail({}); h.download=null; h.tick(150000); h.expect();
});
test('legacy envelope lagging behind meta uses actual meta revision',()=>{
  const h=host(11); h.remote.revision=2; h.remote.savedAt=10002;
  h.boot({...save(5),fresh:true}); h.tick(1000);
  assert.equal(h.results[0]?.revision,11);
  assert.equal(h.results[0]?.savedAt,10011);
  h.push(12); h.tick(120000); h.expect('update:12');
});
test('guard retained after restarting with an uncertain create',()=>{
  const h=host(null); h.upload=()=>{};
  h.boot(); h.push(4); h.tick(20000); h.expect('create:4');
  h.boot(4); h.push(5); h.tick(200000); h.expect('create:4');
});
test('previous UUID differs after restart',()=>{
  const h=host(); h.boot(); h.tick(1000);
  h.slot.uuid='different'; h.boot(); h.push(4); h.tick(120000); h.expect();
});
test('same revision with divergent timestamps freezes writes',()=>{
  const h=host(); h.remote.savedAt=h.remote.meta.savedAt=22222;
  h.boot(); h.push(4); h.tick(120000); h.expect();
});
test('newer remote before write freezes stale client',()=>{
  const h=host(); h.boot(); h.remote=save(20);
  h.push(4); h.tick(120000); h.expect();
});
test('explicit rate limit retries creation after fresh server check',()=>{
  const h=host(null); h.upload=o=>{h.upload=null;o.fail({errCode:400001});};
  h.boot(); h.push(4); h.tick(2000); h.expect('create:4');
  const lists=h.lists;
  h.push(5); h.tick(190000); h.expect('create:4','create:5');
  assert(h.lists>lists);
});
test('preserve cloud-only receipts against local overwrite',()=>{
  const h=host(2); h.remote.meta.giftReceipts=['redeemed'];
  h.boot(3); h.push(4); h.tick(100000); h.expect();
});
test('later revision with earlier timestamp is not auto-applied',()=>{
  const h=host(11); h.remote.savedAt=h.remote.meta.savedAt=999;
  h.boot(3); h.push(4); h.tick(100000); h.expect();
  assert(!h.results.some(r=>r?.revision===11));
});

test('older remote with newer schema is protected',()=>{
  const h=host(2);h.remote.meta.schemaVersion=99;
  h.boot(3);h.push(4);h.tick(40000);h.expect();
  assert(h.bridge.cloudFrozen);assert(h.events.some(e=>e[3]==='unsupported_remote'));
});
test('conflict while listing interrupts a pending upload',()=>{
  const h=host();h.boot();let pending;h.list=o=>pending=o;
  h.push(4);h.tick(1000);h.bridge.cloudFrozen=true;
  pending.success({saves:[h.slot]});h.tick(30000);h.expect();
  assert(!h.bridge.syncInFlight);
});
test('cloud failure, retry and recovery do not depend on diagnostics or UI',()=>{
  const h=host();h.broken=true;
  h.list=o=>{h.list=null;o.fail({errno:400001,errMsg:'private-detail'})};
  h.boot();h.tick(20000);h.push(4);h.tick(2000);h.expect('update:4');
  assert(h.events.some(e=>e[1]==='cloud_list'&&e[2]==='retry'&&e[4].code===400001));
  assert(h.events.some(e=>e[1]==='cloud_read'&&e[2]==='recovered'));
  assert(!JSON.stringify(h.events).includes('private-detail'));
});
// A higher revision alone must not erase a completed video or today's receipt.
function earnedSave(revision, patch={}) {
  const s=save(revision);
  Object.assign(s.meta,{totalAdsWatched:4,dailyDate:'2026-3-9',dailyCheckedIn:true,
    dailyCheckinBase:6,dailyCheckinDoubled:true,endlessChest:{day:20260309,tier:20,paid:30}},patch);
  return s;
}
for(const [reason,patch] of [
  ['ad_count',{totalAdsWatched:3}],
  ['ad_count',{totalAdsWatched:-1}],
  ['checkin_receipt',{dailyCheckinDoubled:false}],
  ['checkin_receipt',{dailyCheckedIn:false}],
  ['checkin_receipt',{dailyCheckinBase:5}],
  ['chest_receipt',{endlessChest:{day:20260309,tier:20,paid:0}}],
  ['chest_receipt',{endlessChest:{day:20260309,tier:15,paid:20}}]
]) test('protect '+reason+' against restore and upload '+JSON.stringify(patch),()=>{
  const a=host();a.remote=earnedSave(6,patch);a.boot(earnedSave(4));
  assert(a.bridge.cloudFrozen);assert(!a.results.length);
  assert(a.events.some(e=>e[3]===reason));
  const b=host();b.remote=earnedSave(3);b.boot(earnedSave(3));b.boot(earnedSave(4));
  b.push(earnedSave(5,patch));b.tick(1000);b.expect();
  assert(b.bridge.cloudFrozen);assert(b.events.some(e=>e[3]===reason));
  const c=host();c.remote=earnedSave(3);c.boot(earnedSave(4,patch));
  c.push(earnedSave(5,patch));c.tick(1000);c.expect();
  assert(c.bridge.cloudFrozen);assert(c.events.some(e=>e[3]===reason));
});
test('same-day upgrade, next-day reset and older saves without counters are allowed',()=>{
  const a=host();a.remote=earnedSave(5);a.boot({...earnedSave(4,{dailyCheckinDoubled:false,totalAdsWatched:3}),fresh:true});
  assert.equal(a.results[0]?.revision,5);
  const next=earnedSave(6,{dailyDate:'2026-3-10',dailyCheckedIn:false,dailyCheckinDoubled:false,
    dailyCheckinBase:0,endlessChest:{day:20260310,tier:10,paid:0}});
  a.day=10; a.push(next);a.tick(1000);a.expect('update:6');
  const b=host();b.boot();b.push(earnedSave(4));b.tick(1000);b.expect('update:4');
});
test('a pending payload cannot erase a local receipt even with an empty server slot',()=>{
  const a=host(null),base=earnedSave(4);
  a.boot(base);
  base.meta.endlessChest.paid=0;
  a.push(earnedSave(5,{endlessChest:base.meta.endlessChest}));a.tick(1000);a.expect();
  assert(a.bridge.cloudFrozen);assert(a.events.some(e=>e[3]==='chest_receipt'));
});
test('time-zone change preserves today’s previous receipt even if the live save mutates',()=>{
  const a=host(null),base=earnedSave(4,{dailyDate:'2026-3-10',dailyCheckedIn:false,
    dailyCheckinDoubled:false,checkinReceipts:[{date:'2026-3-9',base:6,doubled:true}]});
  a.boot(base);
  base.meta.checkinReceipts[0].doubled=false;
  a.push(earnedSave(5,{dailyCheckinDoubled:false}));a.tick(1000);a.expect();
  assert(a.bridge.cloudFrozen);assert(a.events.some(e=>e[3]==='checkin_receipt'));
});
test('lost upload acknowledgement cannot erase a completed reward when reconciling',()=>{
  const a=host(null);a.boot();
  a.upload=(o,data)=>{a.remote=data;a.upload=null;o.fail({errCode:400006})};
  a.push(earnedSave(4));a.tick(2000);a.expect('create:4');
  a.push(earnedSave(5,{totalAdsWatched:3}));a.tick(180000);a.expect('create:4');
  assert(a.bridge.cloudFrozen);assert(a.events.some(e=>e[3]==='ad_count'));
});

test('existing local save never auto-imports a higher remote counter',()=>{
  const h=host(15); h.boot(5);h.push(6);h.tick(70000);h.expect();
  assert(!h.results.length);assert.equal(h.bridge.cloudConflict,'newer_remote');
});
test('equal revision and time with different game data is a conflict',()=>{
  const h=host(15); h.remote.meta.orbs++; h.boot(15);h.push(16);h.tick(70000);h.expect();
  assert(!h.results.length);assert.equal(h.bridge.cloudConflict,'revision_conflict');
});
test('higher local counter requires a known cloud ancestor',()=>{
  const h=host(3); h.boot(4);h.push(5);h.tick(70000);h.expect();
  assert(!h.results.length);assert.equal(h.bridge.cloudConflict,'unknown_branch');
  const a=host(3);a.boot(3);a.boot(4);a.push(5);a.tick(70000);a.expect('update:5');
});
