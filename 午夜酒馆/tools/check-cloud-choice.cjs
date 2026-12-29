// node tools/check-cloud-choice.cjs [dist]. All files, host APIs and user saves are in memory.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const scripts=['v14TapBridge','honorRecords','v14Meta'].map(file=>
  fs.readFileSync(path.resolve(__dirname,'..',process.argv[2]||'.','js/'+file+'.js'),'utf8'));
const key='mt_v14_2_meta_v1', backup=key+'_backup', day=86400000;
const start=new Date(2026,11,24,13).getTime();
const copy=data=>JSON.parse(JSON.stringify(data));
function save(revision,orbs=revision) {
  return {revision,savedAt:start-day+revision,orbs,unlockedHeroes:['hero_01'],dailyDate:'2026-12-24',
    activeRun:{wave:3,hero:{id:'hero_01'},roster:[],runId:'test-'+orbs}};
}
const envelope=meta=>({schemaVersion:2,revision:meta.revision,savedAt:meta.savedAt,meta});
function device(local=save(5), remote=save(9)) {
  const files=new Map(),store=new Map(),timers=new Map(),uploads=[],events=[];
  if (local) {
    store.set(key,JSON.stringify(local));
    store.set(backup,JSON.stringify(save(2)));
  }
  let time=start, id=0;
  const d={store,uploads,events,downloads:[],remote:remote&&envelope(remote),
    slot:{name:'main_save',uuid:'original',fileId:3,modifiedTime:start/1000},reads:0};
  const upload=(op,o)=>{
    const file=JSON.parse(files.get(o.archiveFilePath));
    uploads.push({op,file});
    if (d.onUpload) return d.onUpload(o,file);
    if (op==='update') assert.equal(o.archiveUUID,d.slot.uuid);
    d.remote=file;d.slot.fileId++;
    o.success({uuid:d.slot.uuid});
  };
  const cloud={
    getArchiveList(o){d.reads++; if(d.list)return d.list(o);o.success({saves:d.remote?[d.slot]:[]});},
    getArchiveData(o){
      const data=JSON.stringify(d.remote);
      d.downloads.push({after:uploads.length,data});
      files.set(o.targetFilePath,data);
      o.success({filePath:o.targetFilePath});
    },
    createArchive:o=>upload('create',o),updateArchive:o=>upload('update',o)
  };
  const fileSystem={
    writeFile(o){files.set(o.filePath,o.data);d.onWrite?.();o.success({});},
    readFile(o){o.success({data:files.get(o.filePath)});}
  };
  d.boot=(auto=true)=>{
    timers.clear();
    const ctx=vm.createContext({
      tap:{env:{USER_DATA_PATH:'/fake'},getCloudSaveManager:()=>cloud,getFileSystemManager:()=>fileSystem},
      localStorage:{
        getItem:k=>store.get(k)??null,
        setItem(k,v){if(d.deny?.(k))throw Error('quota');store.set(k,String(v));},
        removeItem:k=>store.delete(k)
      },
      Date:class extends Date {constructor(...args){super(...(args.length?args:[time]));}static now(){return time;}},
      setTimeout(fn,ms){timers.set(++id,{fn,at:time+ms});return id;},clearTimeout:k=>timers.delete(k)
    });
    ctx.window=ctx;
    for(const source of scripts)vm.runInContext(source,ctx);
    d.mt=ctx.MT; d.b=d.mt.V14_TAP.bridge;d.m=d.mt.V14_META.manager;
    d.mt.health=(...payload)=>events.push(payload);
    if(auto)d.m.syncFromCloud();
  };
  d.tick=ms=>{
    const end=time+ms;
    for(let limit=100; ; limit--){
      assert(limit>0);
      const task=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(!task||task[1].at>end)break;
      timers.delete(task[0]);time=task[1].at;task[1].fn();
    }
    time=end;
  };
  d.local=()=>JSON.parse(store.get(key));
  d.preview=async()=>[await d.b.inspectCloud(),d.m.getLocalSaveSnapshot()];
  d.choose=async(side,[snapshot,local])=>d.b.resolveCloud(snapshot,side,local);
  d.pair=()=>[store.get(key),store.get(backup)];
  d.archives=()=>[...store].filter(([k])=>k.startsWith(key+'_choice_')).map(([,v])=>JSON.parse(v));
  d.boot();
  return d;
}
let passed=0;
async function test(label,fn) {
  try {await fn();passed++;console.log('PASS',label);}
  catch(err){console.error('FAIL',label,err);process.exitCode=1;}
}
(async()=>{
  await test('read-only inspection presents host timestamp, does not import, and keeps both files',async()=>{
    const d=device(), before=[...d.store];
    const [snap,local]=await d.preview();
    assert.equal(local.savedAt,start-day+5);
    assert.equal(snap.updatedAt,start);
    assert.equal(snap.remote.savedAt,start-day+9);
    assert(d.b.cloudFrozen); assert.deepEqual([...d.store],before);assert(!d.uploads.length);
    delete d.slot.modifiedTime;
    assert.equal((await d.b.inspectCloud()).updatedAt,0);
  });
  for(const side of ['local','cloud'])await test(side+' choice survives three restarts, daily rollover and normal progress',async()=>{
    const d=device(),pair=d.pair(),raw=JSON.stringify(d.remote);
    await d.choose(side,await d.preview());
    const orbs=side==='local'?5:9;
    assert.equal(d.local().orbs,orbs);assert.equal(d.remote.meta.orbs,orbs);
    assert.equal(d.pair()[1],pair[1]);
    assert.equal(d.archives().length,2);
    assert(d.archives().some(v=>v.side==='local' && v.raw===pair[0]));
    assert(d.archives().some(v=>v.side==='cloud' && v.raw===raw));
    assert.equal(d.uploads.length,side==='local'?1:0);
    if(side==='local')assert.deepEqual(d.downloads.at(-1),{after:1,data:JSON.stringify(d.remote)});
    assert(d.events.some(e=>e[1]==='choice'&&e[2]==='recovered'&&e[3]===side));
    for(let i=0;i<3;i++){
      d.tick(day);d.boot();
      assert(!d.b.cloudFrozen,d.b.cloudConflict);assert.equal(d.local().orbs,orbs);
      assert.equal(d.m.data.activeRun.runId,'test-'+orbs);
    }
    d.m.data.orbs+=1;d.m.save();d.tick(1000);
    assert.equal(d.remote.meta.orbs,orbs+1);
    d.boot();assert(!d.b.cloudFrozen,d.b.cloudConflict);
    d.m.data.orbs+=1;d.m.save();d.boot(); // process killed before queued write
    assert(!d.b.cloudFrozen,d.b.cloudConflict);assert.equal(d.local().orbs,orbs+2);
    d.tick(180000);assert.equal(d.remote.meta.orbs,orbs+2);
  });
  await test('legacy replay without optional playtime verifies the serialized envelope',async()=>{
    const d=device(save(5),save(5));
    d.store.set(key,JSON.stringify(save(6)));
    d.boot();d.tick(180000);
    assert.equal(d.uploads.length,1);
    assert.equal(d.remote.meta.orbs,6);
    assert(!d.b.cloudFrozen,d.b.cloudConflict);
    assert.equal(d.b.syncStatus,'已同步云端');
  });
  await test('remote and local identical unfreeze without backup or server writes',async()=>{
    const d=device();d.remote=envelope(save(5));const preview=await d.preview();
    assert(d.b.sameSave(preview[1],preview[0].remote));
    await d.choose('same',preview);
    assert(!d.b.cloudFrozen);assert(!d.uploads.length);assert(!d.archives().length);
    d.m.save();d.tick(1000);assert.equal(d.uploads.length,1);
  });
  await test('new device accepts selected cloud, stale device with a higher revision cannot replace it',async()=>{
    const d=device();await d.choose('local',await d.preview());
    const fresh=device(null,null);fresh.remote=copy(d.remote);fresh.boot();
    assert.equal(fresh.local().orbs,5);
    fresh.boot();assert(!fresh.b.cloudFrozen);
    fresh.m.save();fresh.tick(2000);assert.equal(fresh.remote.selection,d.remote.selection);
    const old=device(save(12),save(12));old.remote=copy(d.remote);old.boot();
    old.m.save();old.tick(70000);assert(!old.uploads.length);assert(old.b.cloudFrozen);
  });
  await test('identical clocks on a modified cloud parent cannot bypass the choice',async()=>{
    const d=device(save(9),save(9));d.m.save();d.remote.meta.orbs++;d.boot();
    assert(d.b.cloudFrozen);assert(!d.uploads.length);
  });
  for (const side of ['cloud','local'])await test(side+' rejects remote change after preview, including same file id and clocks',async()=>{
    const d=device(),p=await d.preview(),pair=d.pair();
    d.remote.meta.orbs+=1;
    await assert.rejects(d.choose(side,p),/remote_changed/);
    assert.deepEqual(d.pair(),pair);assert(!d.uploads.length);assert(!d.archives().length);
  });
  await test('candidate changed while writing temp file is rechecked before upload',async()=>{
    const d=device();d.onWrite=()=>d.slot.fileId++;
    await assert.rejects(d.choose('local',await d.preview()),/remote_changed/);
    assert(!d.uploads.length);
  });
  for(const reason of ['local','backup','archive','owner'])await test(reason+' change during temp write prevents submission',async()=>{
    const d=device();d.onWrite=()=>{
      if(reason==='local')d.store.set(key,JSON.stringify(save(20)));
      if(reason==='backup')d.store.set(backup,JSON.stringify(save(20)));
      if(reason==='archive')d.store.delete([...d.store.keys()].find(k=>k.startsWith(key+'_choice_')));
      if(reason==='owner')d.store.set('mt_honor_owner_v1',JSON.stringify({openid:'switched'}));
    };
    await assert.rejects(d.choose('local',await d.preview()),/local_changed/);
    assert(!d.uploads.length);
  });
  await test('quota refusal on the second archive preserves both originals',async()=>{
    const d=device(),pair=d.pair();let n=0;
    d.deny=k=>k.startsWith(key+'_choice_')&&++n===2;
    await assert.rejects(d.choose('local',await d.preview()),/backup_failed/);
    assert.deepEqual(d.pair(),pair);assert(!d.uploads.length);
  });
  await test('first manual upload creates once and stale delayed queue is discarded',async()=>{
    const d=device(save(5),null);d.m.data.orbs++;d.m.save();
    await d.choose('local',await d.preview());
    d.tick(100000);assert.deepEqual(d.uploads.map(x=>x.op),['create']);assert.equal(d.remote.meta.orbs,6);
    d.m.save();d.tick(100000);assert.deepEqual(d.uploads.map(x=>x.op),['create','update']);
  });
  await test('ambiguous create never issues a second create even after restart',async()=>{
    const d=device(save(5),null);d.onUpload=o=>o.fail({errCode:400006});
    await assert.rejects(d.choose('local',await d.preview()),/upload_failed/);
    d.boot();d.m.save();d.tick(120000);assert.equal(d.uploads.length,1);
    await assert.rejects(d.b.inspectCloud(),/slot_missing/);
  });
  await test('timeout and late list callback never enter the next request',async()=>{
    const d=device();let late;d.list=o=>late=o;
    const p=d.b.inspectCloud();
    await assert.rejects(d.b.inspectCloud(),/busy/);
    d.tick(16000);await assert.rejects(p,/timeout/);
    d.list=null;await d.choose('cloud',await d.preview());late.success({saves:[]});
    assert(!d.b.cloudFrozen);assert.equal(d.local().orbs,9);
  });
  await test('ad playback and active battle reject a pending decision',async()=>{
    const d=device(),p=await d.preview();
    d.b.adBusy=true;await assert.rejects(d.choose('local',p),/busy/);
    d.b.adBusy=false;d.mt.app={run:{}};
    await assert.rejects(d.choose('cloud',p),/busy/);
    assert.equal(d.local().orbs,5);assert(!d.uploads.length);
  });
  await test('an unresolved lower backup stays frozen after local revision overtakes the cloud',async()=>{
    const d=device(save(5),save(5));
    d.store.set(key,JSON.stringify(save(3)));
    d.boot();
    assert(d.b.cloudFrozen);
    d.m.data.orbs=42;
    for(let i=0;i<3;i++)d.m.save();
    d.boot();d.m.save();d.tick(1000);
    assert(d.b.cloudFrozen);assert.equal(d.b.cloudConflict,'unknown_branch');
    assert(!d.uploads.length);assert.equal(d.remote.meta.orbs,5);
    await d.choose('local',await d.preview());
    d.boot();assert(!d.b.cloudFrozen);assert.equal(d.remote.meta.orbs,42);
  });
  for (const change of ['newer','same_clocks','file','uuid','branch','marker','selection','primary','create']) {
    await test('automatic upload rechecks '+change+' after writing the temporary file',async()=>{
      const d=device(save(5),change==='create'?null:save(5));
      d.m.data.orbs=6; d.m.save();
      d.onWrite=()=>{
        if(change==='newer'||change==='create') d.remote=envelope(save(12,75));
        if(change==='same_clocks') d.remote.meta.orbs=33;
        if(change==='file')d.slot.fileId++;
        if(change==='uuid')d.slot.uuid='new';
        if(change==='branch')d.remote.selection='other';
        if(change==='marker')d.store.set('mt_cloud_seen_v1','new-window');
        if(change==='selection')d.store.set(key+'_selected','new-choice');
        if(change==='primary')d.store.set(key,JSON.stringify(save(30)));
      };
      d.tick(500);assert(d.b.cloudFrozen);assert(!d.uploads.length);
      if(change==='marker')assert.equal(d.store.get('mt_cloud_seen_v1'),'new-window');
      if(change==='selection')assert.equal(d.store.get(key+'_selected'),'new-choice');
      if(change==='newer'||change==='create')assert.equal(d.remote.meta.orbs,75);
    });
  }
  await test('explicit throttle rejection permits manual creation after cooldown',async()=>{
    const d=device(save(5),null);d.onUpload=o=>o.fail({errCode:400001});
    await assert.rejects(d.choose('local',await d.preview()),/rate_limited/);
    assert.equal(d.store.get('mt_cloud_slot_v1'),'');
    await assert.rejects(d.choose('local',await d.preview()),/rate_limited/);
    assert.equal(d.uploads.length,1);
    d.tick(62000);d.onUpload=null;await d.choose('local',await d.preview());
    assert.equal(d.remote.meta.orbs,5);assert.equal(d.uploads.length,2);
  });
  await test('newer pending local save supersedes the file before upload',async()=>{
    const d=device(save(5),save(5));
    d.m.data.orbs=6;d.m.save();
    d.onWrite=()=>{d.onWrite=null;d.m.data.orbs=7;d.m.save();};
    d.tick(1200);assert.equal(d.uploads.length,1);assert.equal(d.remote.meta.orbs,7);
  });
  for (const side of ['cloud','local']) for (const failure of ['missing','damaged'])
    await test(side+' choice survives '+failure+' primary and excludes an old higher rolling backup',async()=>{
      const d=device(save(102),save(5)), chosen=side==='cloud'?5:102;
      d.store.set(backup,JSON.stringify(save(101)));
      await d.choose(side,await d.preview());
      if(failure==='missing')d.store.delete(key);
      else d.store.set(key,'{"revision":105,');
      d.boot();
      assert.equal(d.local().orbs,chosen);
      assert.equal(d.m.data.activeRun.runId,'test-'+chosen);
      if(failure==='damaged')assert(d.archives().some(v=>v.raw==='{"revision":105,'));
      d.m.save();d.tick(70000);d.boot();
      assert.equal(d.local().orbs,chosen);
      assert.equal(d.remote.meta.orbs,chosen);
      assert(d.uploads.every(u=>u.file.meta.orbs===chosen && u.file.meta.activeRun.runId==='test-'+chosen));
    });
  console.log(passed,'cloud choice tests passed');
})().catch(e=>{console.error(e);process.exitCode=1;});
