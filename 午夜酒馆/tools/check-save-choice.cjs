// node tools/check-save-choice.cjs [dist]. Isolated storage. No SDK or network calls.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm');
const src=name=>fs.readFileSync(path.resolve(__dirname,'..',process.argv[2]||'.','js',name+'.js'),'utf8');
const primary='mt_v14_2_meta_v1', backup=primary+'_backup', legacy='mt_v14_1_meta_v1';
const owner='mt_honor_owner_v1', prefix=primary+'_choice_';
const copy=v=>JSON.parse(JSON.stringify(v));
const run={runId:'abc',hero:{id:'hero_01'},roster:[],wave:4,gold:23,ascension:5};
const saved={orbs:29,shards:3,unlockedHeroes:['hero_01'],revision:18,savedAt:1000,activeRun:run,
  totalAdsWatched:17,unknown:'KEEP',giftReceipts:['claimed'],
  endlessRecords:[{id:'older',heroName:'露西娅',asc:5,floor:17}]};
const raw=JSON.stringify(saved);
const remote={schemaVersion:2,revision:31,savedAt:3000,meta:{...saved,revision:31,savedAt:3000,orbs:16,
  activeRun:{...run,runId:'remote',gold:7},endlessRecords:[],totalAdsWatched:8,giftReceipts:[]}};
const store=()=>new Map([[primary,raw],[backup,'untouched'],[owner,JSON.stringify({openid:'test-account'})]]);
function boot(disk=store()){
  const api={disk,events:[],writes:[],uploads:[]};
  const bridge={invalidateCloudBase(expected){if(disk.get('mt_cloud_seen_v1')===expected)disk.delete('mt_cloud_seen_v1');},
    pullCloudSave(local,apply){api.start=local;api.complete=apply;},
    scheduleCloudSync(data){api.uploads.push(data);},setSyncStatus(){}};
  const context=vm.createContext({console,MT:{V14_TAP:{bridge},health(...args){api.events.push(args);}},
    localStorage:{
      getItem(key){if(api.readFail===key)throw Error('unavailable');return disk.get(key)??null;},
      removeItem(){throw Error('No quota recovery allowed');},
      setItem(key,value){
        api.writes.push(key);
        if(api.reject?.(key,value))throw Object.assign(Error('full'),{name:'QuotaExceededError'});
        if(!api.drop?.(key,value))disk.set(key,value);
      }
    }
  });
  context.window=context;
  for(const name of ['honorRecords','v14Meta'])vm.runInContext(src(name),context);
  const mt=context.MT,m=mt.V14_META.manager;
  const preview=m.getLocalSaveSnapshot();
  const prepare=(side='cloud',cloud=copy(remote))=>m.prepareSaveChoice(preview,cloud,side);
  return Object.assign(api,{m,bridge,mt,preview,prepare});
}
for(const slot of [backup,legacy]) {
  const disk=new Map([[slot,raw],['mt_cloud_seen_v1','earlier-choice']]);
  const h=boot(disk);
  assert.equal(h.m.data.orbs,29);
  assert(!disk.has('mt_cloud_seen_v1'));
  assert.equal(disk.get(slot),raw);
}
const archives=disk=>[...disk].filter(([k])=>k.startsWith(prefix)).map(([,v])=>JSON.parse(v));
const intact=h=>{assert.equal(h.disk.get(primary),raw);assert.equal(h.disk.get(backup),'untouched')};
{
  const h=boot();
  for(let i=0;i<4;i++){
    h.m.syncFromCloud();
    assert(!h.start.fresh);
    assert.equal(h.complete(copy(remote)),false);
    intact(h);
  }
  assert.equal(h.preview.savedAt,1000);
  assert.equal(h.preview.meta.honorRecords.heroes.hero_01,17);
  const tx=h.prepare();
  assert(tx.ok && tx.valid());
  intact(h);
  const list=archives(h.disk);
  assert.equal(list.length,2);
  assert.equal(list.find(x=>x.side==='local').raw,raw);
  assert.equal(list.find(x=>x.side==='cloud').raw,JSON.stringify(remote));
  assert.doesNotMatch(JSON.stringify(list),/test-account/);
  assert(tx.apply());
  assert(!tx.apply());
  assert.equal(h.disk.get(backup),'untouched');
  assert.deepEqual(archives(h.disk),list);
  assert.equal(h.m.data.orbs,16);
  assert.equal(h.m.data.totalAdsWatched,8);
  assert.equal(h.m.data.activeRun.runId,'remote');
  assert.deepEqual(copy(h.m.data.giftReceipts),[]);
  assert.equal(h.m.data.honorRecords.heroes.hero_01,undefined);
  for(let i=0;i<4;i++){
    const next=boot(h.disk);
    assert.equal(next.m.data.activeRun.runId,'remote');
    assert.equal(next.preview.savedAt,3000);
    next.m.syncFromCloud();
    assert.equal(next.complete({ ...remote,revision:60,meta:{...saved,revision:60} }),false);
    assert.equal(next.m.data.orbs,16);
  }
  assert.deepEqual(archives(h.disk),list);
  assert.equal(h.uploads.length,0);
  assert.doesNotMatch(JSON.stringify(h.events),/test-account|KEEP|claimed/);
}
{
  const h=boot(),tx=h.prepare('local');
  assert(tx.ok && tx.valid() && !tx.apply());
  assert.equal(tx.envelope.savedAt,1000);
  assert.equal(tx.envelope.meta.orbs,saved.orbs);
  assert.equal(tx.envelope.meta.activeRun.runId,'abc');
  assert.equal(tx.envelope.meta.unknown,'KEEP');
  const first=archives(h.disk);
  assert(h.prepare('local').ok);
  assert.deepEqual(archives(h.disk),first);
  const alternate=copy(remote);
  alternate.meta.orbs=15;
  assert(h.prepare('local',alternate).ok);
  assert.equal(archives(h.disk).length,3);
  assert.deepEqual(archives(h.disk).slice(0,2),first);
  intact(h);
}
for(const mode of ['local','cloud','primary','silent','silent_primary','backup_lost']){
  const h=boot();
  h.reject=(k,v)=>mode==='primary'?k===primary:k.startsWith(prefix)&&JSON.parse(v).side===mode;
  h.drop=k=>mode==='silent_primary'?k===primary:mode==='silent' && k.startsWith(prefix);
  const tx=h.prepare();
  if(mode==='primary' || mode==='silent_primary' || mode==='backup_lost'){
    assert(tx.ok);
    if(mode==='backup_lost')h.disk.delete([...h.disk.keys()].find(k=>k.startsWith(prefix)));
    assert(!tx.apply());
  } else assert.equal(tx.reason,'backup_failed');
  intact(h);
  assert.equal(h.m.data.orbs,29);
  assert.equal(h.uploads.length,0);
}
for(const mutate of [
  h=>h.disk.set(primary,'newer'),h=>h.disk.set(backup,'changed'),h=>h.disk.delete(owner),
  h=>h.disk.set(owner,JSON.stringify({openid:'another'})),h=>h.m.data.orbs++,h=>h.bridge.adBusy=true,
  h=>h.mt.app={run:{}},h=>h.m._settling=true,h=>h.readFail=primary,
]){
  const h=boot(),tx=h.prepare();
  mutate(h);
  const before=[...h.disk];
  assert(!tx.valid() && !tx.apply());
  assert(!h.prepare().ok);
  assert.deepEqual([...h.disk],before);
}
{
  const h=boot();
  h.mt.app={run:{},canChooseSave:()=>true};
  assert(h.prepare().valid());
  const tx=h.prepare();
  tx.envelope.meta.orbs++;
  assert(!tx.valid() && !tx.apply());
  intact(h);
}
for(const patch of [{schemaVersion:4},{activeRun:{...run,hero:{id:'unknown'}}},
  {honorRecords:{version:1}},{orbs:null},{revision:40},{savedAt:100}]){
  const h=boot();
  for(const side of ['local','cloud'])assert.equal(h.prepare(side,{...remote,meta:{...remote.meta,...patch}}).reason,'invalid_cloud');
  intact(h);
  assert.equal(h.writes.length,0);
}
{
  const late=boot(new Map());
  late.m.syncFromCloud();
  late.disk.set(backup,raw);
  assert(!late.complete(copy(remote)));
  assert(!late.disk.has(primary));
  assert.equal(late.disk.get(backup),raw);
  const h=boot(new Map());
  assert.equal(h.preview.savedAt,null);
  assert.equal(h.preview.reason,'missing_local');
  assert.equal(h.prepare('local').reason,'missing_local');
  h.m.syncFromCloud();
  assert(h.start.fresh);
  assert(h.complete(copy(remote)));
  assert.equal(h.m.data.orbs,16);
  const old=boot(new Map([[legacy,JSON.stringify({orbs:11,unlockedHeroes:['hero_01']})]]));
  assert.equal(old.preview.savedAt,null);
  assert.equal(old.preview.meta.orbs,11);
  assert.equal(old.m.data.savedAt,0);
  old.m.syncFromCloud();
  assert(!old.complete(copy(remote)));
  assert(old.prepare('cloud').apply());
  assert.equal(JSON.parse(old.disk.get(legacy)).orbs,11);
}
{
  const h=boot();
  const prior={...copy(saved),dailyDate:'2000-1-1',dailyCheckedIn:true,dailyCheckinBase:7};
  const a=h.mt.V14_META.comparable(prior);
  const b=h.mt.V14_META.comparable(a);
  assert.deepEqual(a,b);
  assert.equal(a.savedAt,1000);
  assert.equal(a.dailyCheckedIn,false);
  assert.equal(a.checkinReceipts[0].base,7);
  assert.equal(prior.dailyCheckedIn,true);
  intact(h);
}
console.log('PASS explicit local/cloud choice, raw rescue copies, unchanged rolling backup, four restarts, owner, quota, stale writer, ads, malformed saves, honor and legacy dates');

const selected=primary+'_selected';
for(const failure of ['silent','marker']) {
  const h=boot();
  if (failure==='silent') h.drop=k=>k===primary;
  else h.disk.set(selected,'other instance');
  h.m.data.orbs+=3;h.m.save();
  assert(h.bridge.cloudFrozen && h.m.saveWarning);
  assert.equal(h.uploads.length,0);
  intact(h);
}
const obsolete=JSON.stringify({...saved,orbs:3,revision:99,savedAt:9999,activeRun:{...run,runId:'obsolete'}});
for (const side of ['local','cloud']) for (const failure of [null,'{',JSON.stringify({...saved,activeRun:{}})]) {
  const disk=store();disk.set(backup,obsolete);disk.set(legacy,obsolete);
  const h=boot(disk),tx=h.prepare(side);
  assert(side==='cloud' ? tx.apply() : tx.commitLocal());
  assert(!tx.valid());
  assert.equal(disk.get(backup),obsolete);
  assert(!disk.get(selected).includes('test-account'));
  if (failure===null) disk.delete(primary);
  else disk.set(primary,failure);
  for (let i=0;i<3;i++) {
    const next=boot(disk);
    assert(!next.m.saveWarning);
    assert.equal(next.m.data.orbs,side==='cloud'?16:29);
    assert.equal(next.m.data.activeRun.runId,side==='cloud'?'remote':'abc');
    assert.equal(disk.get(backup),obsolete);
    assert.equal(disk.get(legacy),obsolete);
    if (failure!==null) assert(archives(disk).some(a=>a.raw===failure && a.side==='damaged'));
  }
  const m=boot(disk).m;
  m.data.orbs=51;m.save();
  m.data.orbs=53;m.save();
  disk.delete(primary);
  assert.equal(boot(disk).m.data.orbs,51,'only a verified rotation may supersede the choice');
  disk.set(backup,obsolete);disk.delete(primary);
  assert(boot(disk).m.saveWarning);assert(!disk.has(primary));
}
for (const failure of ['missing','foreign','broken','pending']) {
  const h=boot();
  assert(h.prepare().apply());
  h.disk.set(backup,obsolete);h.disk.delete(primary);
  if(failure==='missing')h.disk.delete([...h.disk].find(([k,v])=>k.startsWith(prefix)&&JSON.parse(v).side==='cloud')[0]);
  if(failure==='foreign')h.disk.set(owner,JSON.stringify({openid:'another'}));
  if(failure==='broken')h.disk.set(selected,'{');
  if(failure==='pending')h.disk.set(selected,JSON.stringify({...JSON.parse(h.disk.get(selected)),pending:true}));
  const blocked=boot(h.disk);
  assert(blocked.m.saveWarning);blocked.m.save();
  assert(!h.disk.has(primary));
  assert.equal(h.disk.get(backup),obsolete);
}
for(const patch of [{revision:0},{savedAt:null},{savedAt:'1234'}]) {
  const disk=store();disk.set(primary,JSON.stringify({...saved,...patch}));
  const h=boot(disk);
  assert.equal(h.prepare('local').reason,'invalid_local');
  assert(!h.writes.length && !h.uploads.length);
  assert(h.prepare('cloud').apply());
}
{
  const h=boot(new Map([[legacy,raw]]));
  const tx=h.prepare('local');
  assert(!h.disk.has(primary));
  assert(tx.commitLocal() && !tx.commitLocal());
  assert.equal(h.m._lastGood,h.disk.get(primary));
  assert.equal(h.disk.get(legacy),raw);
  assert.equal(boot(h.disk).m.data.activeRun.runId,'abc');
}
for (const side of ['local','cloud']) {
  const h=boot();h.reject=k=>k===selected;
  const tx=h.prepare(side);
  if (side==='local') assert.equal(tx.reason,'backup_failed');
  else assert(!tx.apply());
  intact(h);
}
console.log('PASS selected branch survives missing or corrupt primary, rotation provenance, malformed local upload guard, legacy commit and interrupted selection');
for (const side of ['cloud','local']) {
  const h=boot(), tx=h.prepare(side);
  assert(side==='cloud'?tx.apply():tx.commitLocal());
  h.disk.set(owner,JSON.stringify({openid:'second-account'}));
  const before=[...h.disk];
  h.m.data.orbs=82; h.m.save();
  assert(h.m.saveWarning);
  assert.deepEqual([...h.disk],before);
  const other=boot(h.disk);
  assert(other.m.saveWarning);
  other.m.save();
  assert.deepEqual([...h.disk],before);
  h.disk.set(owner,JSON.stringify({openid:'test-account'}));
  assert.equal(boot(h.disk).m.data.orbs,side==='cloud'?16:29);
}
console.log('PASS selected primary and rotation owner remain intact after account change and restart');
