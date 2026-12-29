// node tools/check-save-protection.cjs [dist] — in-memory storage, no real account or network.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const scripts = path.resolve(__dirname,'..',process.argv[2] || '.','js');
const key = 'mt_v14_2_meta_v1', backup = key+'_backup', legacy = 'mt_v14_1_meta_v1';
const entry = {orbs:75, shards:4, revision:9, savedAt:12000, unlockedHeroes:['hero_01'], unknown:'DO_NOT_SEND',
  giftReceipts:['SECRET'], activeRun:{hero:{id:'hero_01'},wave:2,roster:[]}};
const raw = JSON.stringify(entry);
function boot(entries,opts={}) {
  const store = new Map(entries), events=[], writes=[], uploads=[];
  const bridge={
    setSyncStatus(s){this.status=s},
    scheduleCloudSync(payload){uploads.push(payload)},
    pullCloudSave(local,apply){this.local=local;this.apply=apply}
  };
  const w={MT:{V14_TAP:{bridge},health(...args){
    events.push(args);if(opts.brokenTelemetry)throw Error('broken analytics');
  }},localStorage:{
    getItem(k){if(opts.readError===k)throw Object.assign(Error('PRIVATE'),{code:18});return store.get(k)??null},
    setItem(k,v){
      if(opts.quota===k)throw Object.assign(Error('PRIVATE'),{name:'QuotaExceededError',code:22});
      writes.push(k);store.set(k,v);
    },
    removeItem(k){store.delete(k)}
  }};
  w.window=w;vm.createContext(w);
  for(const file of ['honorRecords','v14Meta'])vm.runInContext(fs.readFileSync(path.join(scripts,file+'.js'),'utf8'),w);
  const m=w.MT.V14_META.manager;
  const has=(stage,result,reason)=>events.some(e=>e[1]===stage&&e[2]===result&&e[3]===reason);
  return {m,bridge,store,events,writes,uploads,has};
}
const remote={revision:9,meta:entry};
for(const broken of ['','{','null','[]','{}',JSON.stringify({...entry,activeRun:{}})]) {
  const initial=[[key,broken],[backup,'[']];
  const h=boot(initial);
  assert(h.has('load','blocked','no_readable_copy'));
  h.m.save(); h.m.save(true); assert.equal(h.m._persist(h.m.data),false);
  assert.deepEqual([...h.store],initial); assert.equal(h.uploads.length,0);
  h.m.syncFromCloud();assert(h.bridge.local.fresh);assert(!h.bridge.cloudFrozen);
  assert.equal(h.bridge.apply({revision:9,meta:{...entry,activeRun:{}}}),false);
  assert.equal(h.bridge.apply({revision:9,meta:{...entry,schemaVersion:4}}),false);
  assert.equal(h.bridge.apply(null),true);h.m.save();assert.deepEqual([...h.store],initial);
  assert.equal(h.bridge.apply(remote),true);
  assert(h.has('restore','recovered','cloud'));assert(!h.m.saveWarning);assert(!h.bridge.localWriteFailed);
  assert.equal(h.m.data.orbs,75);assert.equal(h.m.data.activeRun.wave,2);
  assert.equal(JSON.parse(h.store.get(key)).unknown,entry.unknown);
  h.m.save();assert.equal(h.uploads.length,1);
}
for(const initial of [
  [[key,'{'],[backup,'['],[legacy,raw]],
  [[key,JSON.stringify({...entry,honorRecords:{version:1,heroes:{}}})],[backup,raw]]
]) {
  const h=boot(initial);h.m.save();assert(h.m.saveWarning);
  assert.deepEqual([...h.store],initial);assert.equal(h.uploads.length,0);
}
for(const newer of [{schemaVersion:4},{achievementCatalog:2},{honorRecords:{version:2}}]) {
  const initial=[[key,JSON.stringify({...entry,...newer,activeRun:{future:true}})],[backup,raw]];
  const h=boot(initial);assert(h.has('primary','blocked','future_version'));
  h.m.syncFromCloud();assert.equal(h.bridge.apply(remote),false);
  h.m.save();assert.equal(h.writes.length,0);assert.deepEqual([...h.store],initial);assert(h.bridge.cloudFrozen);
}
for(const readError of [key,backup,legacy]) {
  const h=boot([[readError,raw]],{readError});
  h.m.save();assert(h.bridge.cloudFrozen);assert.equal(h.writes.length,0);
  assert.equal(h.events[0][3],'read_error');assert.equal(h.events[0][4].code,18);
}
{
  const h=boot([[key,'{']]);h.m.syncFromCloud();h.store.set(key,'repaired elsewhere');
  assert.equal(h.bridge.apply(remote),false);assert.equal(h.store.get(key),'repaired elsewhere');
  assert(h.has('write','blocked','other_window'));assert(h.bridge.cloudFrozen);
}
{
  const h=boot([[key,'['],[backup,raw]],{brokenTelemetry:true});
  assert(h.has('restore','ok','backup'));assert.equal(h.m.data.orbs,75);assert.equal(h.store.get(backup),raw);
  h.m.save();assert.equal(h.uploads.length,1);
}
{
  const h=boot([[legacy,raw]]);assert(h.has('legacy','ok','loaded'));h.m.save();assert.equal(h.m.data.orbs,75);
  const empty=boot([]);assert(empty.has('load','ok','fresh'));empty.m.save();assert.equal(empty.uploads.length,1);
}
{
  const opts={quota:key};
  const initial=[[key,raw],[backup,'older']];
  const h=boot(initial,opts);h.m.save();assert.deepEqual([...h.store],initial);
  assert.equal(h.uploads.length,0);assert(h.has('write','failed','quota'));
  opts.quota=backup;h.m.save();assert(h.has('write','recovered','local'));
  assert(h.has('backup','failed','rotation'));assert.equal(h.uploads.length,1);
  for (const [domain,stage,result,reason,details] of h.events) {
    assert.equal(domain,'save');
    for (const value of [stage,result,reason])assert.match(value,/^[a-z_]+$/);
    assert.deepEqual(Object.keys(details),['code']);assert(Number.isSafeInteger(details.code));
  }
  assert.doesNotMatch(JSON.stringify(h.events),/PRIVATE|SECRET|DO_NOT_SEND/);
}
console.log('PASS damaged copies, guarded cloud rescue, future formats, read failures, window conflict, backups, legacy/fresh, quota recovery and telemetry isolation');
