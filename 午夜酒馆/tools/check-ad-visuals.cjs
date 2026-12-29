// node tools/check-ad-visuals.cjs [release-directory]
// No browser, network or saved data. Run the actual bridge with a fake host.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = fs.readFileSync(path.resolve(__dirname, '..', process.argv[2] || '.', 'js/v14TapBridge.js'),'utf8');
const flush = () => new Promise(resolve => setImmediate(resolve));
function setup({mock=false, broken=false, missing=false} = {}) {
  const calls = [], covers = [], mutes = [], results = [];
  const ad = {
    onLoad() {},
    onError(fn) { this.error = fn; },
    onClose(fn) { this.close = fn; },
    load() { calls.push('load'); return Promise.resolve(); },
    show() { calls.push('show'); return Promise.resolve(); }
  };
  const MT = {
    audio: {setExternalMute: v => mutes.push(v)},
    perf: {coverVisuals(key,v) {
      covers.push([key,v]);
      if (broken) throw Error('test: drawing unavailable');
    }}
  };
  const tap = mock ? undefined : {createRewardedVideoAd() {
    if (missing) throw Error('unavailable');
    return ad;
  }};
  vm.runInNewContext(source,{window:{MT},tap,location:{hostname:'localhost'}});
  const bridge = MT.V14_TAP.bridge;
  const request = opts => bridge.requestRewardedAd({
    onGranted: ({mode})=>results.push(mode),
    onCancelled: (_,cancelled)=>results.push(cancelled?'cancel':'fail'),
    ...opts
  });
  function check(result) {
    assert.deepEqual(results,[result]);
    assert.deepEqual(covers,mock||missing?[]:[['rewarded',true],['rewarded',false]]);
    assert.deepEqual(mutes,mock||missing?[false]:[true,false]);
    assert.equal(bridge.adBusy,false);
    assert.equal(bridge._activeAdCallbacks,null);
  }
  return {calls,ad,bridge,request,check,covers};
}
// Exercise the host boundary with an independent view of native listeners.
// Freeze delays callbacks without advancing the host's native playback clock.
function session(legacy=false) {
  const timers = new Map(), instances = [], covers = [], outcomes = [];
  let seq=0, now=0, registrations=0, destroyed=0;
  const document={hidden:false};
  const MT={perf:{
    coverVisuals(key,flag){assert.equal(key,'rewarded');covers.push(flag)},
    lifecycleHidden:()=>document.hidden
  }};
  const tap={createRewardedVideoAd(opts) {
    if (legacy && opts.multiton) throw Error('unsupported');
    if (legacy && instances.length) return instances[0];
    if (!legacy) assert.equal(opts.multiton,true);
    const ad={
      onClose(cb){this.close=cb;registrations++},
      onError(cb){this.error=cb;registrations++},
      show(){return Promise.resolve()},
      load(){return Promise.resolve()}
    };
    if (!legacy) Object.assign(ad,{
      offClose(cb){assert.equal(cb,this.close);this.detached=true},
      offError(cb){assert.equal(cb,this.error);this.errorsDetached=true},
      destroy(){assert.ok(this.detached && this.errorsDetached);destroyed++}
    });
    instances.push(ad);
    return ad;
  }};
  vm.runInNewContext(source,{
    window:{MT,document},tap,
    Date:class extends Date {static now(){return now}},
    setTimeout(cb,delay){timers.set(++seq,{cb,at:now+delay});return seq},
    clearTimeout(id){timers.delete(id)}
  });
  const bridge=MT.V14_TAP.bridge;
  function play(contextCheck){
    bridge.requestRewardedAd({
      contextCheck,
      onGranted:({reqId})=>outcomes.push(reqId),
      onCancelled:(_,cancelled)=>outcomes.push(cancelled?'cancel':'fail')
    });
    return instances.at(-1);
  }
  function advance(ms){
    const end=now+ms;
    while(timers.size){
      const [id,task]=[...timers].sort((a,b)=>a[1].at-b[1].at)[0];
      if(task.at>end)break;
      timers.delete(id);
      now=task.at;
      task.cb();
    }
    now=end;
  }
  function hide(){document.hidden=true;bridge.suspendAdView()}
  function resume(trusted=false){document.hidden=false;bridge.recoverAdView(trusted)}
  function done(expected){
    assert.deepEqual(outcomes,expected);
    assert.equal(timers.size,0);
    assert.equal(bridge.adBusy,false);
    assert.equal(registrations,legacy?2:expected.length*2);
    assert.equal(destroyed,legacy?0:expected.length);
    assert.deepEqual(covers,expected.flatMap(()=>[true,false]));
  }
  return {instances,play,advance,hide,resume,done,covers,outcomes};
}
async function lifecycleTests(){
  {
    const s=session(), first=s.play();
    first.close({isEnded:false});
    const second=s.play();
    first.close({isEnded:true});
    first.error({});
    s.hide();
    first.close({isEnded:false});
    assert.deepEqual(s.outcomes,['cancel']);
    second.close({isEnded:true});
    s.resume();
    const third=s.play();
    second.close({isEnded:true});
    assert.deepEqual(s.outcomes,['cancel',2]);
    third.close({isEnded:false});
    third.close({isEnded:true});
    s.done(['cancel',2,'cancel']);
  }
  {
    const s=session(), ad=s.play();
    s.hide();s.advance(300000);s.resume();
    s.advance(1199);
    assert.deepEqual(s.covers,[true]);
    s.advance(1);
    assert.deepEqual(s.covers,[true,false]);
    s.advance(9000);
    s.hide();s.advance(300000);s.resume();
    s.advance(3100);
    assert.deepEqual(s.outcomes,[]);
    ad.close({isEnded:true});
    s.done([1]);
  }
  {
    const s=session(), ad=s.play();
    await flush();
    s.resume();s.advance(11000);s.resume();s.advance(1000);
    ad.close({isEnded:true});
    s.play();await flush();
    s.resume(true);
    assert.deepEqual(s.covers,[true,false,true,false]);
    s.advance(2999);
    assert.deepEqual(s.outcomes,['fail']);
    s.resume(true);s.advance(9001);
    s.play();s.advance(180000);
    s.done(['fail','fail','fail']);
  }
  {
    const s=session(), ad=s.play();
    s.hide();s.resume();s.resume(true);
    s.advance(5000);
    assert.deepEqual(s.outcomes,[]);
    ad.close({isEnded:true});
    s.done([1]);
  }
  {
    const s=session(), ad=s.instances[0];
    let loaded;
    ad.show=()=>new Promise(resolve=>{loaded=resolve});
    s.play();s.resume(true);s.advance(20000);
    loaded();await flush();
    s.advance(30000);
    ad.close({isEnded:true});
    s.done([1]);
  }
  {
    const s=session(true), ad=s.play();
    ad.close({isEnded:false});
    s.play();s.hide();
    ad.close({isEnded:false});
    await flush();
    s.advance(30000);
    ad.close({isEnded:true});
    s.resume();
    s.done(['cancel',2]);
  }
  {
    // SDK exposing offClose but no offError. The detached closure stays dead
    // even when the SDK reuses the exact same instance on the next request.
    const s=session(true), ad=s.play();
    ad.offClose=cb=>assert.equal(cb,ad.close);
    const old=ad.close;
    old({isEnded:true});
    s.play();
    old({isEnded:true});
    assert.deepEqual(s.outcomes,[1]);
    ad.close({isEnded:false});
    assert.deepEqual(s.outcomes,[1,'cancel']);
  }
  {
    const s=session(true), ad=s.play();
    ad.close({isEnded:false});
    ad.close({isEnded:true});
    s.play();s.hide();
    ad.close({isEnded:false});
    s.resume();s.advance(400);
    ad.close({isEnded:true});
    s.play();ad.close({isEnded:false});
    s.play();s.hide();
    ad.close({isEnded:false});
    ad.close({isEnded:true});
    s.resume();s.advance(800);
    ad.close({isEnded:true});
    s.done(['cancel',2,'cancel','cancel']);
  }
  {
    const s=session(), ad=s.instances[0];
    let unlock, shows=0;
    ad.show=()=>{shows++;return Promise.reject(Error('unavailable'))};
    ad.load=()=>new Promise(resolve=>{unlock=resolve});
    s.play();await flush();
    s.resume(true);s.advance(180000);
    const next=s.play(()=>{throw Error('invalid')});
    unlock();await flush();
    assert.equal(shows,1);
    next.close({isEnded:true});
    s.done(['fail','fail']);
  }
}
(async()=>{
  await lifecycleTests();
  for (const broken of [true,false]) {
    const t=setup({broken});
    t.request();
    assert.deepEqual(t.covers,[['rewarded',true]]);
    let rejected=0;
    t.request({onCancelled:()=>rejected++});
    assert.equal(rejected,1);
    t.ad.close({isEnded:true});
    t.ad.close({isEnded:false});
    t.ad.error({});
    t.check('taptap');
  }
  for (const [op,result] of [['close','cancel'],['error','fail'],['invalid','fail'],['throw','fail'],['sync','taptap']]) {
    const t=setup();
    if(op==='throw') t.ad.show=()=>{throw Error('synchronous')};
    if(op==='sync') t.ad.show=()=>{t.ad.close({isEnded:true});return Promise.resolve()};
    t.request({contextCheck:()=>op!=='invalid'});
    if(op==='close') t.ad.close({isEnded:false});
    if(op==='error') t.ad.error({errCode:1});
    if(op==='invalid') t.ad.close({isEnded:true});
    t.check(result);
  }
  for (const op of ['success','noFill','loadError','closeAtLoad']) {
    const t=setup();
    let count=0;
    t.ad.show=()=>++count===1||op==='noFill'?Promise.reject(Error('ad unavailable')):Promise.resolve();
    t.ad.load=()=>{
      if(op==='loadError') throw Error('loading error');
      if(op==='closeAtLoad') t.ad.close({isEnded:false});
      return Promise.resolve();
    };
    t.request();
    await flush();
    if(op==='success') {
      assert.deepEqual(t.covers,[['rewarded',true]]);
      t.ad.close({isEnded:true});
    }
    assert.equal(count,['success','noFill'].includes(op)?2:1);
    t.check(op==='success'?'taptap':op==='closeAtLoad'?'cancel':'fail');
  }
  const absent=setup({missing:true});
  absent.request();
  absent.check('fail');
  const mock=setup({mock:true});
  mock.request({onMockShow:(_,done)=>done(true)});
  mock.check('local_mock');
  console.log('PASS rewarded ad lifecycle: isolation, legacy singleton, stale callbacks, missing close, freeze, close, cancellation, duplicate, invalid context, errors, retry, sync, mock and broken rendering');
})().catch(err=>{console.error(err);process.exitCode=1});
