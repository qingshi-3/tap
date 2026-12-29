'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const batches=[], timers=new Map();
let user='A',link=null,achievement=null;
const localStorage={getItem:key=>key==='mt_honor_owner_v1'?link:key==='mt_achievement_sync_v1'?achievement:null,
 setItem:(key,v)=>{assert.equal(key,'mt_honor_owner_v1');link=v}};
let first=true, now=Date.parse('2026-05-31T23:59:00+08:00'), n=0;
const api={
 submitScores({scores,callback}){
  batches.push(Array.from(scores,s=>s.leaderboardId));assert(scores.length<=5);
  if(first){first=false;callback.onFailure('offline');return;}
  callback.onSuccess({results:scores.map(s=>({leaderboardId:s.leaderboardId,openid:user,scoreResult:{rawScore:s.score}}))});
 },
 loadLeaderboardScores({callback}) {callback.onSuccess({scores:[{rank:1,score:100}]});},
 loadCurrentPlayerLeaderboardScore({callback}){callback.onSuccess({currentUserScore:{score:0,rank:6,user:{openid:user}}});}
};
const MT={},window={MT,localStorage,addEventListener(){},tap:{getLeaderboardManager:()=>api}};
function load(name){
 vm.runInNewContext(fs.readFileSync(__dirname+'/../js/'+name+'.js','utf8'),{
   window,Date:class extends Date{static now(){return now}},
   setTimeout:(f,ms)=>{timers.set(++n,{f,ms});return n},clearTimeout:i=>timers.delete(i)
 });
}
load('honorRecords');
const d={};MT.HonorRecords.update(d,{type:'migrate'});
const snap=()=>MT.HonorRecords.snapshot(d);
load('honorIds');
const ids=MT.HONOR_BOARD_IDS;
assert.deepEqual(Object.keys(ids).sort(),Object.keys(snap()).sort());
assert.equal(new Set(Object.values(ids)).size,20);
load('honorSync');
const sync=()=>MT.HonorSync.schedule(d);
const tick=async delay=>{
 assert.equal(timers.size,1,'one pending submission or retry');
 const [id,{f,ms}]=timers.entries().next().value;
 if(delay!=null)assert.equal(ms,delay);
 timers.delete(id);await f();await new Promise(resolve=>setImmediate(resolve));
};
(async()=>{
 sync();assert.equal(timers.size,0,'empty saves do not bind an account');
 for(let i=1;i<=12;i++){
  const run={ascension:5,hero:{id:'hero_'+String(i).padStart(2,'0')},runId:'game'+i,chaptersCleared:8};
  MT.HonorRecords.update(d,{type:'win',run,timeMs:12000});
  MT.HonorRecords.update(d,{type:'floor',run,floor:i});
 }
 sync();sync();assert.equal(batches.length,0);
 const lookup=api.loadCurrentPlayerLeaderboardScore;
 api.loadCurrentPlayerLeaderboardScore=opts=>{sync();lookup(opts)};
 await tick(450);
 api.loadCurrentPlayerLeaderboardScore=lookup;
 assert.deepEqual(batches,[[ids['endless.all']]]);
 assert.equal(link,null);
 await tick();
 assert.deepEqual(batches[1],batches[0],'retry the failed first score automatically');
 assert.equal(JSON.parse(link).openid,'A');
 assert.equal(new Set(batches.flat()).size,19);
 assert.equal(batches.slice(1).flat().length,19);
 assert.equal(timers.size,0);
 assert(!batches.flat().includes(ids['endless.week']));
 batches.length=0;first=true;
 load('honorSync');
 sync();user='B';await tick();assert.equal(batches.length,0);
 assert.equal(JSON.parse(link).openid,'A');assert.equal(timers.size,0);
 user='A';sync();await tick();
 assert.equal(batches.length,4);assert.equal(new Set(batches.flat()).size,19);
 now+=120000;await tick();
 assert(batches.slice(4).every(b=>b.length===1),'isolate failed rows');
 assert.deepEqual(batches.slice(4).flat(),batches[0].filter(k=>Object.keys(ids).some(key=>ids[key]===k&&key.endsWith('.all'))));
 const recovered=batches.length;sync();assert.equal(timers.size,0);assert.equal(batches.length,recovered);
 const page=await MT.HonorSync.read('wins.all');
 assert.equal(page.rows[0].rank,1);assert.equal(page.me.rank,6);
 load('honorSync');
 MT.V14_TAP={bridge:{localWriteFailed:true}};
 sync();await tick();assert.equal(batches.length,recovered);
 MT.V14_TAP.bridge.localWriteFailed=false;
 user='B';await tick();assert.equal(batches.length,recovered);
 d.honorRecords.version=2;user='A';sync();assert.equal(timers.size,0);
 d.honorRecords.version=1;
 link=JSON.stringify({openid:'A',id:ids['boss.month'],periodToken:'expired'});
 const normal=api.loadCurrentPlayerLeaderboardScore;
 api.loadCurrentPlayerLeaderboardScore=opts=>opts.periodToken?opts.callback.onFailure(500000):normal(opts);
 load('honorSync');sync();await tick();
 assert.notEqual(JSON.parse(link).id,ids['boss.month']);
 // The previous month has expired and this month's board is still empty.
 // Wait for a permanent record to identify the owner before writing anything.
 link=JSON.stringify({openid:'A',id:ids['boss.month'],periodToken:'expired'});
 let permanentReady=false;
 const queries=[], priorCount=batches.length;
 api.loadCurrentPlayerLeaderboardScore=opts=>{
  queries.push(opts.leaderboardId);
  if(opts.periodToken)return opts.callback.onFailure(500000);
  if(opts.leaderboardId===ids['boss.month'] || !permanentReady)return opts.callback.onSuccess({});
  normal(opts);
 };
 load('honorSync');sync();await tick(450);
 assert.deepEqual(queries,[ids['boss.month'],ids['boss.month'],ids['wins.all']]);
 assert.equal(batches.length,priorCount);
 assert.equal(JSON.parse(link).id,ids['boss.month']);
 permanentReady=true;
 await tick(4000);
 assert.equal(batches.length,priorCount+4);
 assert.equal(JSON.parse(link).openid,'A');
 assert.notEqual(JSON.parse(link).id,ids['boss.month']);
 api.loadCurrentPlayerLeaderboardScore=normal;
 // Never associate a save with an account when the server did not echo
 // a valid best score. No other leaderboard may be sent using that receipt.
 link=null;
 const submit=api.submitScores;
 api.submitScores=({scores,callback})=>{
  batches.push(Array.from(scores,s=>s.leaderboardId));
  callback.onSuccess({results:[{leaderboardId:scores[0].leaderboardId,openid:user,scoreResult:{rawScore:0}}]});
 };
 const before=batches.length;
 achievement=JSON.stringify({owner:'B'});
 load('honorSync');sync();await tick(450);
 assert.equal(link,null);assert.equal(batches.length,before,'respect a different achievement owner');
 achievement=null;
 sync();await tick();
 assert.equal(link,null);assert.equal(batches.length,before+1);
 assert.equal(batches.at(-1).length,1);
 api.submitScores=submit;
 await tick();assert.equal(JSON.parse(link).openid,'A');
 const count=batches.length;
 localStorage.getItem=()=>{throw Error('blocked')};
 load('honorSync');sync();assert.equal(timers.size,0);
 assert.equal(batches.length,count);
 console.log('PASS automatic first score and retry, expired monthly identity, blocked storage, account switch, failed save, unknown schema, 19 active boards / 4 batches, partial outage, retry after period reset, confirmed dedup, own rank');
})().catch(e=>{console.error(e);process.exitCode=1});
