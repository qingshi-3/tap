// node tools/check-chaos-rewards.cjs [dist]
// Isolated VM, fake SDK, clock and storage. Reboot from exact storage snapshots
// at write boundaries. No external service, browser, or persistent player data.
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'), path=require('node:path'), vm=require('node:vm');
const root=path.resolve(__dirname,'..',process.argv[2]||'.','js');
const scripts=['v14TapBridge','v14Meta'].map(n=>new vm.Script(fs.readFileSync(path.join(root,n+'.js'),'utf8'),{filename:n+'.js'}));
const primary='mt_v14_2_meta_v1', retry=primary+'_reward_retry';
const owner='mt_honor_owner_v1', seed=0x24ad2026;
let state=seed, boots=0;
function rnd(n){state=(Math.imul(state,1664525)+1013904223)>>>0;return Math.floor(state*n/4294967296)}
const wallet=d=>d.orbs*10+d.shards;
const nextDay=86400000;
function boot(f){
  boots++;
  const timers=new Map();
  let seq=0;
  class Clock extends Date {
    constructor(...args){super(...(args.length?args:[f.now]));}
    static now(){return f.now;}
  }
  const ctx=vm.createContext({
    Date:Clock,document:{hidden:false},
    tap:{createRewardedVideoAd(){
      const ad={onClose(fn){ad.close=fn},onError(fn){ad.error=fn},show(){},load(){},destroy(){}};
      f.ad=ad;
      return ad;
    }},
    setTimeout(fn,delay=0){timers.set(++seq,{fn,at:f.now+delay});return seq},
    clearTimeout(id){timers.delete(id)},
    localStorage:{
      getItem:k=>f.disk.get(k)??null,
      setItem(k,v){
        if(k===retry && f.fault==='reject-retry')throw Object.assign(Error('full'),{name:'QuotaExceededError'});
        if(k===retry && f.fault==='silent-retry')return;
        if(f.fault==='all'||(k===primary && f.fault==='throw'))throw Error('simulated storage refusal');
        if(k===primary && f.fault==='silent')return;
        f.disk.set(k,String(v));
        if(f.capture)f.capture(k);
      },
      removeItem(k){f.disk.delete(k);if(f.capture)f.capture(k)}
    },
    MT:{V14_RNG:{rollInt(){f.rolls++;return f.amount}}}
  });
  ctx.window=ctx;
  vm.runInContext('Math.random=()=>0.47',ctx);
  for (const script of scripts)script.runInContext(ctx);
  f.ctx=ctx;f.m=ctx.MT.V14_META.manager;f.b=ctx.MT.V14_TAP.bridge;
  f.tick=ms=>{
    const end=f.now+ms;
    for(let limit=100;limit>0;limit--){
      const t=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(!t||t[1].at>end){f.now=end;return;}
      timers.delete(t[0]);f.now=t[1].at;t[1].fn();
    }
    throw Error('timer loop');
  };
  return f;
}
function fixture(i) {
  const f={disk:new Map(),now:+new Date(2026,11,1+rnd(24),12),amount:5+rnd(6),rolls:0};
  if(i%2===0)f.disk.set(owner,JSON.stringify({openid:'fixture'}));
  boot(f);
  const d=f.m.data;
  d.orbs=10+rnd(300);d.shards=rnd(10);
  d.giftReceipts=['paid-before-upgrade'];
  d.activeRun={hero:{id:'hero_01'},roster:[],wave:3,runId:'run-'+i};
  d.endlessChest={day:f.m.endlessChestStatus().day,tier:10+5*rnd(9),paid:0};
  f.m.save(true);
  f.initial=wallet(d);f.offer=f.m.endlessChestStatus();f.run=d.activeRun.runId;
  return f;
}
function replay(f,disk){return boot({disk:new Map(disk),now:f.now,amount:f.amount,rolls:f.rolls,initial:f.initial,run:f.run,offer:f.offer})}
function verify(f,delta,ads,wave=3) {
  const d=JSON.parse(f.disk.get(primary));
  for(const x of [d,f.m.data]){
    assert.equal(wallet(x),f.initial+delta,'wallet');
    assert.equal(x.totalAdsWatched,ads,'ad count');
    assert.equal(x.activeRun?.runId,f.run,'run ID');
    assert.equal(x.activeRun?.wave,wave,'checkpoint');
    assert.equal(x.giftReceipts.join(':'),'paid-before-upgrade','prior receipt');
  }
}
function request(f,action,valid=()=>true){
  const counters={paid:0,cancel:0};
  f.b.requestRewardedAd({
    contextCheck:valid,
    onGranted(){counters.paid++;action()},
    onCancelled(){counters.cancel++}
  });
  return counters;
}
function adStorm(f,i){
  const mode=i%8, ad=f.ad;
  const before=f.m.data.dailyDate;
  const c=request(f,()=>f.m.claimDailyCheckin(true,true),()=>{
    f.m.checkDailyReset();
    return mode!==4 && before===f.m.data.dailyDate;
  });
  const busy=request(f,()=>assert.fail('concurrent grant'));
  assert.equal(busy.cancel,1);
  if(mode===0)ad.close({isEnded:false});
  if(mode===1)ad.error({errCode:9});
  if(mode===2)ad.close({isEnded:'true'});
  if(mode===3)f.tick(180001);
  if(mode===5)f.now+=nextDay;
  if(mode===6||mode===7){
    f.ctx.document.hidden=true; f.b.suspendAdView();f.tick(240000);
    assert(f.b.adBusy);
    if(mode===6){f.ctx.document.hidden=false;f.b.recoverAdView(true);f.tick(rnd(11999));}
  }
  ad.close({isEnded:true});
  for(let n=1+rnd(11);n;n--)rnd(2)?ad.close({isEnded:!!rnd(2)}):ad.error({});
  assert(!f.b.adBusy);
  assert.equal(c.paid,Number(mode>=6));assert.equal(c.paid+c.cancel,1);
  f.ctx.document.hidden=false;
  const b=request(f,()=>f.m.claimEndlessChest(f.offer,true,true));
  ad.close({isEnded:true});ad.error({});
  assert.equal(b.paid+b.cancel,0,'late callback leaked to next ad');
  f.ad.close({isEnded:false});
  assert.equal(b.cancel,1);
  verify(boot(f),c.paid*f.amount*2,c.paid);
}
function rejectedGrant(f,i){
  const chest=!!(i%2), extra=!chest && i%4===0;
  if(extra)assert(f.m.claimDailyCheckin());
  const claim=()=>chest?f.m.claimEndlessChest(f.offer,true,true):
    extra?f.m.doubleDailyCheckin(true):f.m.claimDailyCheckin(true,true);
  const mode=['throw','silent','all'][Math.floor(i/2)%3];
  f.fault=mode;
  const before=f.disk.get(primary);
  const c=request(f,()=>assert(!claim()));
  f.ad.close({isEnded:true});f.ad.close({isEnded:true});
  assert.equal(c.paid,1);assert.equal(f.disk.get(primary),before);
  f.fault=null;
  if(mode!=='all')boot(f); // complete storage outage only permits same-session retry
  assert(chest?f.m.pendingChestReward(f.offer):f.m.pendingDailyReward(),'confirmed video lost after '+mode);
  assert(chest?f.m.claimEndlessChest(f.offer,true):f.m.retryDailyReward());
  assert(!claim());
  verify(boot(f),2*(chest?f.offer.base:f.amount),1);
  if(!chest)assert.equal(f.rolls,1,'retry changed daily roll');
}
function receiptQuota(f,i){
  const chest=i%2===0;
  const claim=()=>chest?f.m.claimEndlessChest(f.offer,true,true):f.m.claimDailyCheckin(true,true);
  if(i%8>=4){
    // A previously journaled reward can itself be the final outstanding payment.
    f.fault='throw';
    assert(!claim());
    f.fault=null;
    boot(f);
    assert(f.disk.has(retry));
  }
  f.fault=i%4<2?'reject-retry':'silent-retry';
  assert(claim(),'failed auxiliary write must not block a fully payable primary');
  f.fault=null;
  verify(boot(f),2*(chest?f.offer.base:f.amount),1);
  assert(!claim());
  assert(!f.m.pendingDailyReward() && !f.m.pendingChestReward(f.offer));
}
function cutCheckpoint(f,i){
  f.fault='throw';
  assert(!f.m.claimDailyCheckin(true,true));
  assert(!f.m.claimEndlessChest(f.offer,true,true));
  f.fault=null;
  const before=new Map(f.disk);
  let cut;
  f.capture=k=>{if(k===primary&&!cut)cut=new Map(f.disk)};
  const paying=i%3;
  if(!paying){f.m.data.activeRun.wave=4;f.m.save(true)}
  else if(paying===1)assert(f.m.retryDailyReward());
  else assert(f.m.claimEndlessChest(f.offer,true));
  assert(cut,'no primary checkpoint');
  for(const snapshot of [before,cut,f.disk]){
    const x=replay(f,snapshot);
    const d=x.m.data, wave=snapshot!==before&&!paying?4:3;
    if(!d.dailyCheckedIn)assert(x.m.retryDailyReward(),'pending daily lost across interrupted checkpoint');
    if(!d.endlessChest.paid)assert(x.m.claimEndlessChest(x.offer,true),'pending chest lost across interrupted checkpoint');
    verify(boot(x),2*(f.offer.base+f.amount),2,wave);
    assert(!x.m.retryDailyReward());assert(!x.m.claimEndlessChest(x.offer,true,true));
  }
}
function settlement(f,i){
  const delta=1+rnd(170), mode=i%5;
  const prior=new Map(f.disk), boundaries=[];
  f.capture=k=>boundaries.push([k,new Map(f.disk)]);
  f.fault=mode===1?'silent':mode===2?'throw':null;
  const apply=()=>f.m.commitSettlement(()=>{
    f.m.addShards(delta);
    f.m.data.activeRun.wave=4;
    if(mode===3)throw Error('settlement abort');
    f.m.save(true);
  });
  if(mode===3)assert.throws(apply,/settlement abort/);else apply();
  const success=mode===0||mode===4;
  assert.equal(boundaries.filter(([k])=>k===primary).length,+success,'partial settlement write');
  verify(replay(f,prior),0,0);
  for(const [,disk] of boundaries)verify(replay(f,disk),success?delta:0,0,success?4:3);
  verify(replay(f,f.disk),success?delta:0,0,success?4:3);
}
function midnight(f,i){
  const base=f.amount, paid=!!(i%2);
  assert(f.m.claimDailyCheckin(paid,paid));
  assert(f.m.claimEndlessChest(f.offer,paid,paid));
  const start=f.now;
  f.now+=nextDay;
  boot(f);
  assert(!f.m.claimEndlessChest(f.offer,true,true));
  assert(f.m.claimDailyCheckin(true,true));
  f.now=start;
  boot(f);
  assert(!f.m.claimDailyCheckin(true,true),'duplicate across clock reversal');
  assert(!f.m.claimEndlessChest(f.offer,true,true));
  verify(f,(base+f.offer.base)*(paid?2:1)+2*base,1+2*Number(paid));
}
function stale(f,i){
  const other=boot({disk:f.disk,now:f.now,amount:f.amount,rolls:0});
  const paid=!!(i%2);
  request(f,()=>assert(!f.m.claimDailyCheckin(true,true)));
  assert(other.m.claimDailyCheckin(paid,paid));
  const expected=new Map(f.disk);
  f.ad.close({isEnded:true});
  assert.deepEqual(f.disk,expected,'old ad rewrote more recent save');
  verify(boot(f),f.amount*(paid?2:1),+paid);
}
(async()=>{
  const faults=[];
  for(const fn of [adStorm,rejectedGrant,cutCheckpoint,settlement,midnight,stale,receiptQuota]){
    let failed=0;
    for(let i=0;i<300;i++){
      const start=state;
      try{fn(fixture(i),i)}catch(err){
        if(!failed++)faults.push({scenario:fn.name,i,state:start,error:err.stack});
      }
      if(i%32===0)await new Promise(r=>setImmediate(r));
    }
    console.log(fn.name,'pass',300-failed,'fail',failed);
  }
  console.log({seed,rounds:2100,boots});
  if(faults.length){console.error(faults);process.exitCode=1}
})().catch(e=>{console.error(e);process.exitCode=1});
