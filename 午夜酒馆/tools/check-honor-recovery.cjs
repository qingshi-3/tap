// In-memory platform and real sync code. No requests, no player files.
const fs=require('node:fs'),path=require('node:path'),vm=require('node:vm'),assert=require('node:assert/strict');
const root=path.resolve(__dirname,'..',process.argv[2]||'.','js');
const primary='mt_v14_2_meta_v1',owner='mt_honor_owner_v1';
const save=n=>JSON.stringify({orbs:43,giftReceipts:['old'],activeRun:{gold:22},
 endlessRecords:[{asc:5,id:'old',heroName:'露西娅',floor:n}]});
function boot(late=false) {
 const store=new Map([[primary,save(17)],[primary+'_backup',save(9)]]),events={},timers=new Map();
 let serial=0;
 const sent=[], remote=new Map(), state={player:'A',sent,store,remote};
 const api={
  loadCurrentPlayerLeaderboardScore({leaderboardId:id,callback:c}){
   state.onLookup?.();
   if(state.brokenId===id)return c.onFailure(500001);
   if(state.anonymous)return c.onSuccess({});
   if(state.lookupError)return c.onFailure(500001);
   c.onSuccess({currentUserScore:{score:remote.get(id)||0,user:{openid:state.player}}});
  },
  loadLeaderboardScores({leaderboardId:id,callback:c}){
   c.onSuccess({scores:[{user:{openid:'stranger'},score:100}],leaderboard:state.hasSelf?
    {score:{score:remote.get(id)||0,user:{openid:state.player}}}:{}});
  },
  submitScores({scores,callback:c}){
   sent.push({player:state.player,scores:Array.from(scores,r=>({...r}))});
   if(state.failBatch && scores.length>1)return c.onFailure(500199);
   const results=scores.map(({leaderboardId:id,score})=>{
    remote.set(id,score);
    return {leaderboardId:id,openid:state.player,scoreResult:{rawScore:String(score)}};
   });
   if(state.interrupt)state.interrupt();
   c.onSuccess(state.noReceipt?{}:{results});
  }
 };
 const on=(n,cb)=>events[n]=cb;
 const w={console,document:{addEventListener:on},addEventListener:on,
  tap:late?{}:{getLeaderboardManager:()=>api},localStorage:{getItem:k=>store.get(k)??null,
   setItem(k,v){assert.equal(k,owner);store.set(k,v)}},
  setTimeout(fn,ms){timers.set(++serial,{fn,ms});return serial},clearTimeout(id){timers.delete(id)}};
 w.window=w;vm.createContext(w);
 for(const f of ['v14TapBridge','honorRecords','honorIds','honorSync'])
  vm.runInContext(fs.readFileSync(path.join(root,f+'.js'),'utf8'),w);
 const mt=w.MT, b=mt.V14_TAP.bridge, sync=mt.HonorSync;
 const manager={_lastGood:store.get(primary),onFirstOwnerBound(){
   state.bound=(state.bound||0)+1;
   state.firstOwner=JSON.parse(store.get(owner)).openid;
 }};
 mt.V14_META={manager,HEROES_META:[{id:'hero_01',name:'露西娅'}]};
 b.initialRead=true;
 events.DOMContentLoaded();
 if(late)w.tap.getLeaderboardManager=()=>api;
 b.onSyncStatusChange=()=>{}; // main app installs its own handler after the sync module
 const release=async()=>{b.initialRead=false;b.setSyncStatus('已同步云端');await Promise.resolve()};
 const tick=async()=>{assert.equal(timers.size,1);const [id,t]=timers.entries().next().value;timers.delete(id);await t.fn()};
 const switchUser=()=>{w.document.hidden=true;events.visibilitychange();state.player='B';w.document.hidden=false;events.visibilitychange()};
 return Object.assign(state,{manager,ids:mt.HONOR_BOARD_IDS,b,sync,tick,release,timers,switchUser});
}
(async()=>{
 const a=boot();
 await a.tick();assert.equal(a.sent.length,0);
 a.store.set(primary,a.manager._lastGood=save(49));
 a.remote.set(a.ids['endless.all'],49);
 await a.release();await a.tick();
 assert.deepEqual(a.sent.flatMap(x=>x.scores.map(r=>r.score)),[1,49]);
 assert.equal(a.remote.get(a.ids['hero_01.all']),49);
 assert.equal(a.bound,1);assert.equal(a.firstOwner,'A');
 assert.equal(a.store.get(primary),save(49));assert.equal(a.store.get(primary+'_backup'),save(9));
 assert.equal(a.timers.size,0);
 const b=boot();b.noReceipt=true;b.failBatch=true;
 await b.release();await b.tick();assert.match(b.sync.state(),/重试/);
 await b.tick();assert.deepEqual(b.sent.map(x=>x.scores.length),[1,2,1,1]);
 assert.equal(b.timers.size,0);assert.equal(b.remote.size,3);
 const c=boot();c.interrupt=c.switchUser;await c.release();await c.tick();await c.sync.retry();
 assert.deepEqual(c.sent.map(x=>x.player),['A']);assert(!c.store.has(owner));
 const anon=boot();anon.interrupt=anon.switchUser;anon.anonymous=true;anon.noReceipt=true;
 await anon.release();await anon.tick();await anon.sync.retry();
 assert.deepEqual(anon.sent.map(x=>x.player),['A']);assert(!anon.store.has(owner));
 const d=boot();d.lookupError=true;await d.release();await d.tick();
 assert.equal(d.sent.length,0);d.hasSelf=true;await d.tick();assert.equal(d.remote.size,3);
 const e=boot();await e.release();e.store.set(primary,save(55));await e.tick();assert.equal(e.sent.length,0);
 const f=boot();f.b.cloudFrozen=true;await f.release();await f.tick();assert.equal(f.sent.length,0);
 assert.match(f.sync.state(),/冲突/);
 // Only the chosen, committed revision may be backfilled, even if a
 // stale callback tries to schedule higher numbers immediately afterwards.
 f.store.set(primary,f.manager._lastGood=save(12));
 f.b.cloudFrozen=false;
 f.sync.saveResolved();
 f.sync.schedule(JSON.parse(save(99)),false,save(99));
 await f.tick();
 assert.equal(f.remote.get(f.ids['hero_01.all']),12);
 assert.equal(f.store.get(primary),save(12));assert.equal(f.store.get(primary+'_backup'),save(9));
 f.sync.saveResolved();assert.equal(f.timers.size,0);
 const g=boot();await g.release();
 g.onLookup=()=>{
   g.onLookup=null;
   g.store.set(primary,g.manager._lastGood=save(22));
   g.sync.saveResolved();
 };
 await g.tick();assert.equal(g.sent.length,0);
 await g.tick();assert.equal(g.remote.get(g.ids['hero_01.all']),22);
 const h=boot();await h.release();
 h.brokenId=h.ids['endless.all'];
 await h.tick();await h.tick();assert.equal(h.sent.length,0);
 await h.tick();assert.equal(h.remote.get(h.ids['hero_01.all']),17);
 const i=boot();await i.release();i.brokenId=i.ids['endless.all'];
 await i.tick();await i.tick();i.anonymous=true;
 await i.tick();assert.equal(i.sent.length,0,'never bootstrap another board anonymously');
 const j=boot();await j.release();j.b.choiceBusy=true;
 await j.tick();assert.equal(j.sent.length,0);
 j.b.choiceBusy=false;j.sync.saveResolved();await j.tick();
 assert.equal(j.remote.get(j.ids['hero_01.all']),17);
 const k=boot(true);k.b.initialRead=false;
 await k.sync.read('hero_01.all');await k.tick();
 assert.equal(k.remote.get(k.ids['hero_01.all']),17);
 // This deliberately hostile fake API blindly replaces every submitted row.
 // An older branch must never send a lower best, even after a fresh boot.
 for(const cold of [false,true]){
   const x=boot();await x.release();
   const board=key=>x.ids[key+'.all'];
   const install=(floor,speed)=>{
     const data=JSON.parse(save(floor));
     data.honorRecords={version:1,wins:1,bestStreak:0,streak:0,speed,endless:floor,
       heroes:{hero_01:floor},runs:{},month:{},week:{}};
     x.store.set(primary,x.manager._lastGood=JSON.stringify(data));
     x.sync.schedule(data);
   };
   x.store.set(owner,JSON.stringify({openid:'A',id:board('endless')}));
   install(12,30000);
   if(cold){x.b.caps.canCloud=true;x.b.cloudBase={};}
   else x.sync.saveResolved();
   for(const [name,n] of Object.entries({endless:88,speed:24000,wins:10,hero_01:40}))
     x.remote.set(board(name),n);
   await x.tick();assert.equal(x.sent.length,0);assert.equal(x.timers.size,0);
   install(18,27000);assert.equal(x.timers.size,0);
   install(43,22000);await x.tick();
   assert.deepEqual(x.sent.flatMap(b=>b.scores.map(r=>r.score)).sort((a,b)=>a-b),[43,22000]);
   assert.equal(x.remote.get(board('endless')),88);assert.equal(x.remote.get(board('wins')),10);
 }
 const y=boot();await y.release();y.sync.saveResolved();y.brokenId=y.ids['hero_01.all'];
 y.remote.set(y.brokenId,99);await y.tick();
 assert.equal(y.remote.get(y.brokenId),99);assert.equal(y.sent.flatMap(b=>b.scores).length,2);
 y.brokenId=null;await y.tick();assert.equal(y.timers.size,0);assert.equal(y.remote.get(y.ids['hero_01.all']),99);
 assert.equal(y.bound,1);
 console.log('PASS cloud recovery, latest committed snapshot, existing best, lost receipt, batch isolation, account switch, identity fallback, external changes, frozen slot');
})().catch(e=>{console.error(e);process.exitCode=1});
