// No network or disk writes. Test SDK callback order, identity, receipts and storage isolation.
const fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const defsCtx={location:{hostname:'localhost'},window:{}};
for (const name of ['v14TapBridge','achievementRecords'])vm.runInNewContext(fs.readFileSync(__dirname+'/../js/'+name+'.js','utf8'),defsCtx);
const defs=defsCtx.window.MT.V14_TAP.ACHIEVEMENTS;
const ids=Object.fromEntries(defs.map((a,i)=>[a.id,String(9007199254740993n+BigInt(i))]));
const primary='mt_v14_2_meta_v1',key='mt_achievement_sync_v1';
const source=fs.readFileSync(__dirname+'/../js/achievementSync.js','utf8');
const timers=new Map(),storage=new Map(),calls=[];
let switchAfter=false,displayOnly=false;
let identity='A',listener,instances=0,sequence=0,fail,show=0;
const doc={hidden:false,addEventListener(){}};
const bridge={caps:{}},m={},MT={V14_META:{manager:m},V14_TAP:{bridge,ACHIEVEMENTS:defs},ACHIEVEMENT_IDS:ids,
 HonorSync:{verifiedOwner:async()=>identity,hasOwner:()=>!!identity}};
const w={MT,document:doc,addEventListener(){},localStorage:{
 getItem:k=>storage.get(k)??null,setItem(k,v){assert.equal(k,key);storage.set(k,v)}
},tap:{createAchievementManager(opts){
 assert.equal(opts.toastEnable,false);instances++;
 return {registerListener(l){listener=l},showAchievements(){show++},unlockAchievement({achievementId:id}){
  calls.push(id);
  if(switchAfter){identity='B';switchAfter=false;}
  if(displayOnly && !id.startsWith('ach_')){listener.onAchievementFailure(id,80020,'invalid');return}
  if(fail){listener.onAchievementFailure(id,80030,'offline');return}
  listener.onAchievementSuccess(0,{achievementId:'wrong'});
  listener.onAchievementSuccess(0,{achievementId:id});
  listener.onAchievementSuccess(0,{achievementId:id});
 }};
}},setTimeout(f,ms){if(ms===300){queueMicrotask(f);return 0;}timers.set(++sequence,f);return sequence},clearTimeout(i){timers.delete(i)}};
w.window=w;
function save(count){
 m._lastGood=JSON.stringify({achievementCatalog:1,orbs:12,shards:3,unlockedAchievements:defs.slice(0,count).map(a=>a.id)});
 storage.set(primary,m._lastGood);
}
vm.runInNewContext(source,w);
const sync=MT.AchievementSync;
(async()=>{
 save(39);
 sync.schedule();assert.equal(timers.size,0);
 bridge.localWriteFailed=true;await sync.confirm();assert.equal(calls.length,0);
 bridge.localWriteFailed=false;bridge.cloudFrozen=true;await sync.confirm();assert.equal(calls.length,0);
 bridge.cloudFrozen=false;await sync.confirm();assert.equal(calls.length,39);assert.equal(instances,1);
 assert.equal(JSON.parse(storage.get(key)).sent.length,39);assert.equal(storage.get(primary),m._lastGood);
 save(40);
 identity='B';await sync.confirm();assert.equal(calls.length,39);
 identity='A';fail=true;await sync.confirm();assert.equal(calls.length,40);
 assert.equal(JSON.parse(storage.get(key)).sent.length,39);
 fail=false;await sync.confirm();assert.equal(calls.length,41);assert.equal(calls.at(-1),calls.at(-2));
 assert.equal(new Set(calls).size,40);assert.equal(instances,1);
 await sync.confirm();assert.equal(calls.length,41);assert.equal(storage.get(primary),m._lastGood);
 sync.open();assert.equal(show,1);assert.equal(sync.state().text,'已同步');
 storage.delete(key);identity=null;save(1);sync.schedule();assert.equal(timers.size,0);
 await sync.confirm();assert.equal(calls.length,42);assert(!storage.has(key));
 identity='A';save(6);switchAfter=true;
 await sync.confirm();assert.equal(calls.length,43);
 assert.equal(JSON.parse(storage.get(key)).sent.length,0);
 identity='A';displayOnly=true;
 await sync.confirm();assert.equal(calls.length,55);assert.equal(JSON.parse(storage.get(key)).sent.length,6);
 assert.equal(storage.get(primary),m._lastGood);assert.equal(sync.state().text,'已同步');
 console.log('PASS switch during first ACK, display ID fallback, 40 string IDs, persisted-only, single listener, ACK dedup, mismatch, offline retry, consent, no wallet writes');
})().catch(e=>{console.error(e);process.exitCode=1});
