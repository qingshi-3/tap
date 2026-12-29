// node tools/check-achievement-records.cjs [dist] — synthetic storage only.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const key='mt_v14_2_meta_v1', oldKey='mt_v14_1_meta_v1';
const script=name=>fs.readFileSync(path.resolve(__dirname,'..',process.argv[2]||'.','js/'+name+'.js'),'utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
const raw={orbs:19,shards:8,revision:5,unlockedHeroes:['hero_01'],
  unlockedAchievements:['ach_clear_w8','ach_asc_2','future_achievement'],
  clearedAscensions:[0,2,5],reviewGuide:{lastRunId:'proven'},
  dailyDate:new Date().toLocaleDateString('sv-SE'),
  endlessRecords:[{id:'e1',asc:0,heroName:'露西娅',floor:100},{id:'e2',asc:5,heroName:'红叶',floor:50}],
  activeRun:{hero:{id:'hero_04'},roster:[],wave:8,ascension:5,runId:'e3',endless:{floor:100}},
  giftReceipts:['keep'],unknownFutureField:{alive:true}};
function boot(saved=raw,remote=null,storeKey=key) {
  const storage=new Map(),state={storage,writes:0};
  const cloud={
    getArchiveList(o){o.success({saves:[{name:'main_save',uuid:'slot',fileId:12}]})},
    getArchiveData(o){o.success({})}
  };
  const files={readFile(o){o.success({data:JSON.stringify({schemaVersion:2,revision:remote.revision,savedAt:5000,meta:{...remote,savedAt:5000}})})}};
  const context=vm.createContext({
    console,setTimeout(){return 1},clearTimeout(){},
    tap:remote ? {env:{USER_DATA_PATH:'/memory'},getCloudSaveManager:()=>cloud,getFileSystemManager:()=>files} : {},
    localStorage:{
      getItem:k=>storage.get(k)??null,
      setItem(k,v){
        if(state.deny && k===key)throw Object.assign(Error('full'),{name:'QuotaExceededError'});
        if(k===key)state.writes++;
        storage.set(k,v);
      },
      removeItem:k=>storage.delete(k)
    }
  });
  context.window=context;
  for(const name of ['v14TapBridge','honorRecords','achievementRecords','v14Meta'])vm.runInContext(script(name),context);
  const mt=context.MT;
  if(saved){
    storage.set(storeKey,JSON.stringify({...saved,dailyDate:mt.V14_META.manager.data.dailyDate}));
    vm.runInContext(script('v14Meta'),context);
  }
  mt.V14_TAP.bridge.getLocalBoard=()=>[
    {runId:'unknown',heroName:'琳恩',kills:8,peakHit:9999999},
    {runId:'proven',heroName:'克莱尔',kills:8,peakHit:5000}
  ];
  return Object.assign(state,{m:mt.V14_META.manager,bridge:mt.V14_TAP.bridge,list:mt.V14_TAP.ACHIEVEMENTS});
}
const h=boot();
assert.equal(h.list.length,40);
assert.equal(new Set(h.list.map(a=>a.id)).size,40);
assert.equal(h.list.filter(a=>a.hidden).length,4);
assert.equal(h.list.reduce((sum,a)=>sum+a.shards,0),415);
const before=h.storage.get(key),writes=h.writes;
const awards=h.m.grantLegacyAchievements();
const ids=copy(awards.map(a=>a.id));
assert.deepEqual(ids,[
 'ach_first_w1','ach_clear_w4','ach_hit_1k','ach_hit_5k','ach_hero_3','ach_asc_5',
 'ach_clear_hero_01','ach_clear_hero_02','ach_clear_hero_04','ach_clear_hero_11',
 'ach_endless_10','ach_endless_20','ach_endless_30','ach_endless_50'
]);
assert.equal(h.writes,writes+1);
assert.equal(h.storage.get(key+'_backup'),before);
const after=JSON.parse(h.storage.get(key));
assert.equal(after.orbs*10+after.shards,198+awards.reduce((n,a)=>n+a.shards,0));
assert.deepEqual(after.unlockedAchievements,[...raw.unlockedAchievements,...ids]);
for(const field of ['activeRun','giftReceipts','unknownFutureField'])assert.deepEqual(after[field],raw[field]);
assert.equal(h.m.grantLegacyAchievements().length,0);
assert.equal(boot(after).m.grantLegacyAchievements().length,0);
assert.equal(boot(null).m.grantLegacyAchievements().length,0);
assert.equal(boot(raw,null,oldKey).m.grantLegacyAchievements().length,ids.length);
const unsupported=boot({...raw,activeRun:{...raw.activeRun,hero:{id:'hero_legacy'}}});
assert.equal(unsupported.m.grantLegacyAchievements().length,0);
assert.equal(JSON.parse(unsupported.storage.get(key)).activeRun.hero.id,'hero_legacy');
unsupported.m.save();
assert.equal(unsupported.writes,0);
const other=boot();
const upgraded=JSON.stringify(after);
other.storage.set(key,upgraded);
other.storage.set(key+'_backup',before);
other.m.save();
assert.equal(other.storage.get(key),upgraded);
assert.equal(other.storage.get(key+'_backup'),before);
assert.equal(other.bridge.cloudFrozen,true);
assert.equal(other.bridge.localWriteFailed,true);
const future=boot({...raw,schemaVersion:4});
future.m.save();
assert.equal(future.writes,0);
const concurrent=boot(null);
concurrent.storage.set(key,upgraded);
concurrent.m.save();
assert.equal(concurrent.storage.get(key),upgraded);
const unsaved=boot();
unsaved.m.data.orbs++;
assert.equal(unsaved.m.grantLegacyAchievements().length,0);
const stale=boot();
stale.storage.set(key,'other');
assert.equal(stale.m.grantLegacyAchievements().length,0);
assert.equal(stale.storage.get(key),'other');
const blocked=boot(),orig=copy(blocked.m.data);
blocked.storage.set(key+'_backup','precious');
blocked.deny=true;
assert.equal(blocked.m.grantLegacyAchievements().length,0);
assert.equal(blocked.storage.get(key+'_backup'),'precious');
assert.deepEqual(copy(blocked.m.data),orig);
assert.equal(boot(JSON.parse(blocked.storage.get(key))).m.grantLegacyAchievements().length,ids.length);
for(const [local,remote] of [[after,{...raw,revision:22}],[raw,{...after,revision:1}]]) {
  const test=boot(local,remote),original=test.storage.get(key);
  test.m.syncFromCloud();
  assert(test.bridge.cloudFrozen);
  assert.equal(test.m.grantLegacyAchievements().length,0);
  assert.equal(test.storage.get(key),original);
}
const fresh=boot(null);
fresh.m.commitSettlement(()=>{
  for(const a of fresh.list) {
    assert(fresh.m.unlockAchievement(a.id));
    assert.equal(fresh.m.unlockAchievement(a.id),null);
  }
});
assert.equal(fresh.m.data.orbs,51);
assert.equal(fresh.m.data.shards,5);
assert.equal(fresh.writes,1);
console.log('PASS 40 achievements / 415 shards / 4 secrets, legacy payouts once, save safety, cloud conflicts, rollback and receipts');
