// Only in-memory saves and a stubbed host bridge.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const src = fs.readFileSync(path.resolve(__dirname,'..',process.argv[2] || '.', 'js/v14Meta.js'),'utf8');
const key = 'mt_v14_2_meta_v1', backup = key + '_backup';
const store = new Map();
let quota = false, blocked = false, denyArchive = false;
const localStorage = {
  getItem(k) { return store.get(k) ?? null; },
  setItem(k,v) {
    if (blocked) throw new Error('blocked');
    if (denyArchive && k.startsWith(key+'_choice_')) throw new Error('archive blocked');
    if (quota && (k === backup || store.has(backup))) throw Object.assign(new Error(),{name:'QuotaExceededError'});
    store.set(k,v);
  },
  removeItem(k) { store.delete(k); }
};
function load(){
  const bridge = {scheduleCloudSync(){},setSyncStatus(s){this.status=s;},
    pullCloudSave(start,cb){this.start=start;this.resolve=cb;}};
  const window = {MT:{V14_TAP:{bridge}}};
  vm.runInNewContext(src, {window, localStorage});
  return {m:window.MT.V14_META.manager,bridge,window};
}
const {m} = load();
m.data.orbs = 78;
m.saveActiveRun({hero:{id:'hero_01'},roster:[],wave:4});
const good = store.get(key);
m.data.orbs = 99;
m.save();
assert.equal(store.get(backup),good);
store.set(key,'{"damaged":');
denyArchive=true;
const refused=load();
refused.m.save();
assert(refused.m.saveWarning && refused.bridge.cloudFrozen);
assert.equal(store.get(key),'{"damaged":');
assert.equal(store.get(backup),good);
denyArchive=false;
for(const corrupt of [null,'{','{}','[]',JSON.stringify({...m.data,activeRun:{}})]) {
  if(corrupt) store.set(key,corrupt); else store.delete(key);
  const {m:r}=load();
  assert.equal(r.data.orbs,78);
  assert.equal(r.data.activeRun.wave,4);
  assert.equal(store.get(backup),good);
  assert.equal(JSON.parse(store.get(key)).revision,r.data.revision);
  if(corrupt)assert([...store].some(([k,v])=>k.startsWith(key+'_choice_')&&JSON.parse(v).raw===corrupt));
}
const {m:a,bridge:b,window:w}=load();
quota=true;
a.data.orbs=82;
a.save();
assert.equal(JSON.parse(store.get(key)).orbs,82);
quota=false; blocked=true;
a.data.orbs=85;
a.save();
assert.equal(b.localWriteFailed,true);
assert.equal(b.status,'本机保存失败');
blocked=false;
a.save();
assert.equal(b.localWriteFailed,false);
assert.equal(JSON.parse(store.get(backup)).orbs,82);
const remote={revision:100,meta:{...a.data,revision:100,orbs:100}};
a.syncFromCloud();
assert.equal(b.start.fresh,false);
a.save();
assert.equal(b.resolve(remote),false);
a.syncFromCloud();
w.MT.app={run:{}};
assert.equal(b.resolve(remote),false);
w.MT.app.run=null;
assert.equal(b.resolve({revision:100,meta:{}}),false);
assert.equal(b.resolve({...remote,revision:200}),false);
blocked=true;
assert.equal(b.resolve(remote),false);
assert.equal(a.data.orbs,85);
blocked=false;
assert.equal(b.resolve(remote),false);
const previousPrimary = store.get(key), previousBackup = store.get(backup);
const envelope={...remote,savedAt:remote.meta.savedAt,schemaVersion:2};
const choice=a.prepareSaveChoice(a.getLocalSaveSnapshot(),envelope,'cloud');
assert(choice.ok && choice.apply());
assert.equal(load().m.data.orbs,100);
const archived=[...store].filter(([k])=>k.startsWith(key+'_choice_')).map(([,v])=>JSON.parse(v));
assert(archived.some(x=>x.side==='local' && x.raw===previousPrimary));
assert(archived.some(x=>x.side==='cloud' && x.raw===JSON.stringify(envelope)));
assert.equal(a.data.revision,100);
assert.equal(JSON.parse(store.get(key)).revision,100);
assert.equal(store.get(backup),previousBackup);
store.set(key,JSON.stringify({...a.data,dailyDate:'yesterday'}));
assert.equal(load().m.data.revision,100);
store.clear();
const fresh=load();
fresh.m.syncFromCloud();
assert.equal(fresh.bridge.start.fresh,true);
assert.equal(fresh.bridge.resolve({revision:1,meta:{...a.data,revision:1}}),true);
assert.equal(fresh.m.data.orbs,100);
console.log('PASS backup rotation, recovery, quota, write failure, cloud validation, revision, in-flight edits, fresh install');
// Corrupt route data must fall back to the last playable snapshot. A clear must
// never leave a backup that contains both the reward and an unfinished boss.
store.clear();
const tx=load().m;
const seq={expedition:1,routeChoices:['post'],elites:[null,1,2,4,5,6,9,11],boss:Array(8).fill('b'),outpost:Array(8).fill('o')};
const run={hero:{id:'hero_01'},roster:[],wave:8,stage:'boss',poolConsumed:true,encounterSeq:seq,
  journey:{choices:['unit'],starter:'unit',receipts:{},rewards:{}}};
tx.data.orbs=8;tx.data.shards=2;tx.data.giftReceipts=['fixture'];
tx.saveActiveRun(run);
const start=store.get(key);
tx.commitSettlement(()=>{tx.addShards(9);tx.clearActiveRun({completedBattle:true})});
assert.equal(store.get(backup),start);
assert.equal(JSON.parse(store.get(key)).activeRun,null);
assert.equal(JSON.parse(store.get(key)).orbs,9);
assert.equal(JSON.parse(store.get(key)).shards,1);
for(const change of [
  r=>delete r.encounterSeq.elites,
  r=>r.encounterSeq.elites[6]=0,
  r=>delete r.encounterSeq.routeChoices,
  r=>r.journey.rewards[7]=44,
  r=>delete r.journey.receipts,
  r=>delete r.journey.choices
]){
 const broken=JSON.parse(start);change(broken.activeRun);
 store.set(key,JSON.stringify(broken));store.set(backup,start);
 const restored=load().m.data;
 assert.deepEqual(Array.from(restored.activeRun.encounterSeq.elites),seq.elites);
 assert.equal(restored.giftReceipts[0],'fixture');
 assert.equal(restored.orbs,8);
}
console.log('PASS expedition recovery and single-write settlement');
