// node tools/check-honor-cloud.cjs [dist]. Only in-memory saves and a mock host.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const key='mt_v14_2_meta_v1';
const script=name=>fs.readFileSync(path.resolve(__dirname,'..',process.argv[2]||'.','js/'+name+'.js'),'utf8');
const copy=x=>JSON.parse(JSON.stringify(x));
const legacy={orbs:22,unlockedHeroes:['hero_01'],clearedAscensions:[5],
  endlessRecords:[{id:'abc',asc:5,heroName:'露西娅',floor:21}]};
function boot(local,remote) {
  const storage = new Map(), sent=[];
  const state = {deny:false,storage,sent};
  const cloud = {
    getArchiveList(o){o.success({saves:[{name:'main_save',uuid:'slot',fileId:12}]})},
    getArchiveData(o){o.success({})}
  };
  const files={
    readFile(o){o.success({data:JSON.stringify({schemaVersion:2,revision:20,savedAt:5000,meta:{...remote,revision:20,savedAt:5000}})})}
  };
  const context=vm.createContext({
    console, setTimeout(){return 1}, clearTimeout(){},
    tap:{env:{USER_DATA_PATH:'/memory'},getCloudSaveManager:()=>cloud,getFileSystemManager:()=>files},
    localStorage:{
      getItem:k=>storage.get(k)??null,
      setItem(k,v){if(state.deny && k===key)throw Error('read-only');storage.set(k,v)},
      removeItem:k=>storage.delete(k)
    }
  });
  context.window=context;
  for(const name of ['v14TapBridge','honorRecords','v14Meta'])vm.runInContext(script(name),context);
  const mt=context.MT;
  const d={...copy(mt.V14_META.manager.data),...copy(local),revision:10,savedAt:4000};
  if(!local.honorRecords)delete d.honorRecords;
  storage.set(key,JSON.stringify(d));
  vm.runInContext(script('v14Meta'),context);
  mt.HonorSync={schedule:data=>sent.push(data)};
  return Object.assign(state,{records:mt.HonorRecords,manager:mt.V14_META.manager,bridge:mt.V14_TAP.bridge});
}
(async()=>{
  const h=boot(legacy,{...legacy,orbs:23});
  const original=h.storage.get(key);
  assert.equal(JSON.parse(original).honorRecords,undefined);
  h.manager.syncFromCloud();
  assert(h.bridge.cloudFrozen);
  assert.equal(h.storage.get(key),original);
  const remote=await h.bridge.inspectCloud();
  await h.bridge.resolveCloud(remote,'cloud',h.manager.getLocalSaveSnapshot());
  await Promise.resolve();
  const restored=JSON.parse(h.storage.get(key));
  assert.equal(restored.orbs,23);
  assert.equal(restored.honorRecords.heroes.hero_01,21);
  assert([...h.storage.values()].some(value=>value===original || value.includes(JSON.stringify(original))));
  assert.equal(h.sent.length,1);
  assert.equal(h.bridge.cloudFrozen,false);
  const base=copy(restored);
  const run={runId:'game',ascension:5,hero:{id:'hero_01'},chaptersCleared:8};
  h.records.update(base,{type:'win',run,timeMs:4444});
  h.records.update(base,{type:'floor',run,floor:22});
  for(const mutate of [
    s=>s.wins--,s=>s.speed++,s=>s.speed=0,s=>s.bestStreak--,s=>s.heroes.hero_01--,
    s=>s.endless--,s=>delete s.runs['@abc'],s=>s.runs['@game']--,s=>s.runs['@game']=-1,
    s=>s.month.floors--,s=>s.week.endless--,s=>s.version=2,s=>s.runs=null,
    (_,d)=>delete d.honorRecords
  ]) {
    const candidate=copy(base);
    mutate(candidate.honorRecords,candidate);
    const test=boot(base,candidate), raw=test.storage.get(key);
    test.manager.syncFromCloud();
    await Promise.resolve();
    assert.equal(test.bridge.cloudFrozen,true,String(mutate));
    assert.equal(test.storage.get(key),raw);
    assert.equal(test.sent.length,0);
  }
  const further=copy(base);
  h.records.update(further,{type:'floor',run,floor:23});
  const ok=boot(base,further);
  ok.manager.syncFromCloud();
  assert.equal(ok.manager.data.honorRecords.endless,22);
  await ok.bridge.resolveCloud(await ok.bridge.inspectCloud(),'cloud',ok.manager.getLocalSaveSnapshot());
  assert.equal(ok.manager.data.honorRecords.endless,23);
  const legacyRemote=boot(base,further);
  legacyRemote.deny=true;
  legacyRemote.manager.syncFromCloud();
  await assert.rejects(async()=>legacyRemote.bridge.resolveCloud(await legacyRemote.bridge.inspectCloud(),
    'cloud',legacyRemote.manager.getLocalSaveSnapshot()), /storage_error/);
  assert(legacyRemote.bridge.cloudFrozen);
  assert.equal(legacyRemote.manager.data.honorRecords.endless,22);
  const blocked=boot(base,base), raw=blocked.storage.get(key);
  blocked.deny=true;
  blocked.manager.recordHonor('floor',run,{floor:23});
  blocked.manager.save();
  await Promise.resolve();
  assert.equal(blocked.storage.get(key),raw);
  assert(blocked.bridge.localWriteFailed);
  assert(!blocked.bridge.pendingSyncPayload);
  assert.equal(blocked.sent.length,0);
  blocked.deny=false;
  blocked.manager.save();
  blocked.manager.recordHonor('floor',run,{floor:24});
  await Promise.resolve();
  assert.equal(blocked.sent.length,1);
  assert.equal(blocked.sent[0].honorRecords.endless,23);
  assert.equal(blocked.bridge.pendingSyncPayload.meta.honorRecords.endless,23);
  console.log('PASS legacy cloud migration, conflict freeze, advancing progress, failed writes and immutable dispatch');
})().catch(e=>{console.error(e);process.exitCode=1});
