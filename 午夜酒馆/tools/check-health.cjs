// No network or disk storage. Exercise the production adapter with a hostile SDK.
'use strict';
const fs = require('node:fs'), vm = require('node:vm'), assert = require('node:assert/strict');
const src = fs.readFileSync(require.resolve('../js/v14TapWeb.js'), 'utf8');
const ids = fs.readFileSync(require.resolve('../js/honorIds.js'), 'utf8');
const drain = () => new Promise(resolve => setImmediate(resolve));
function boot(overrides = {}) {
  const events = [];
  let now = 1000, storage = 0;
  const sdk = {
    init(options) { assert.equal(options.disableAutoLogDeviceLogin, true); },
    logEvent(name, fields) { events.push({name, ...fields}); },
    ...overrides
  };
  const w = {
    tap:{}, MT:{tapDBWeb:sdk}, performance:{now:()=>3}, Date:{now:()=>now},
    console:{ warn() {} }
  };
  w.window = w;
  for (const key of ['localStorage', 'sessionStorage']) {
    Object.defineProperty(w, key, {get(){ storage++; throw Error('storage unavailable'); }});
  }
  vm.createContext(w);
  vm.runInContext(src, w);
  vm.runInContext(ids, w);
  return {events, sdk, health:w.MT.health, launch:w.MT.V14_ANALYTICS.launch,track:w.MT.V14_ANALYTICS.track,
    advance:ms=>{now+=ms;}, storage:()=>storage};
}
(async () => {
  const t=boot();
  const fields={code:400001,attempt:1,total:5,done:1,failed:4,elapsed_ms:2000,blocked_ms:3000,
    board:'hero_01.all',openid:'secret',raw:'secret',user_id:123,meta:{wallet:8},message:'secret'};
  t.health('save','read','error','unavailable',fields);
  t.health('honor','upload','failed','offline',fields);
  fields.total=999;
  assert.equal(t.events.length,0,'SDK calls must be deferred');
  await drain();
  assert.equal(t.events.length,0);t.launch();await drain();
  assert.equal(t.events[0].name,'app_launch');
  assert.deepEqual(t.events[1],{name:'save_health',test_build:'h5_web_1228_recovery',stage:'read',
    result:'error',reason:'unavailable',code:400001,attempt:1,total:5,done:1,failed:4,elapsed_ms:2000,blocked_ms:3000});
  assert.equal(t.events[2].name,'honor_health');
  assert.equal(t.events[2].board,'hero_01.all');
  assert(!JSON.stringify(t.events).includes('secret'));
  t.launch();t.launch();
  assert.equal(t.events.filter(e=>e.name==='app_launch').length,1);
  t.health('honor','upload','failed','bad_record',{board:'constructor',code:'400001',attempt:-1,
    done:NaN,failed:Infinity,elapsed_ms:0.1,blocked_ms:Number.MAX_SAFE_INTEGER+1});
  t.health('honor','upload','failed','unknown',{board:'hero_99.all'});
  for (const bad of ['bad key','name@example.org','a'.repeat(49),'UPPER','abc_12','',{},null]) {
    t.health(bad,'upload','failed','offline');
    t.health('save',bad,'failed','offline');
    t.health('save','upload',bad,'offline');
    t.health('save','upload','failed',bad);
  }
  t.health('save','write','ok','valid',{get code(){throw Error('throwing getter')}});
  await drain();
  assert.equal(t.events.length,5);
  for (const e of t.events.slice(3)) assert.deepEqual(Object.keys(e).sort(),['name','reason','result','stage','test_build']);
  assert.equal(t.storage(),0);
  const h=boot();h.launch();
  for(let i=0;i<1000;i++){
    h.health('save','local','ok','persist');
    h.health('honor','summary','error','offline',{attempt:i});
  }
  for(let i=0;i<100;i++)h.health('honor','read','error','x'+String.fromCharCode(97+Math.floor(i/26),97+i%26));
  h.health('save','local','failed','quota');
  h.health('save','local','recovered','quota');
  h.health('honor','summary','recovered','offline');
  await drain();
  assert.equal(h.events.filter(e=>e.name==='honor_health').length,49);
  assert.deepEqual(h.events.filter(e=>e.name==='save_health').map(e=>e.result),['ok','failed','recovered']);
  h.advance(60000);
  h.health('save','local','ok','persist');
  h.health('save','local','failed','quota');
  await drain();
  assert.deepEqual(h.events.filter(e=>e.name==='save_health').map(e=>e.result),['ok','failed','recovered','failed']);
  assert.equal(h.storage(),0);
  const noisy=boot();
  for(let i=0;i<60;i++)noisy.health('honor','submit','failed','error'+String.fromCharCode(97+(i%26))+String.fromCharCode(97+Math.floor(i/26)));
  noisy.health('save','cloud_read','blocked','revision_conflict');
  noisy.health('honor','gate','blocked','cloud_frozen');
  noisy.launch();
  noisy.track('run_start',{stage:'boss'});
  noisy.health('save','choice','failed','local_changed');
  noisy.health('save','choice','recovered','local');
  noisy.health('save','choice','recovered','local');
  noisy.health('honor','gate','recovered','save_resolved');
  await drain();
  assert.deepEqual(noisy.events.slice(0,2).map(e=>e.name),['app_launch','run_start']);
  assert.equal(noisy.events[0].stage,undefined);
  assert.equal(noisy.events[1].stage,'boss');assert.equal(noisy.events[1].result,undefined);
  assert.deepEqual(noisy.events.filter(e=>e.name==='save_health').map(e=>e.reason),['revision_conflict','local_changed','local']);
  assert.deepEqual(noisy.events.filter(e=>e.stage==='gate').map(e=>e.reason),['cloud_frozen','save_resolved']);
  assert.equal(noisy.storage(),0);
  noisy.advance(5100);noisy.health('save','choice','recovered','local');await drain();
  assert.equal(noisy.events.filter(e=>e.stage==='choice' && e.result==='recovered').length,2);
  const retry=boot();
  retry.launch();
  const send=retry.sdk.logEvent;
  retry.sdk.logEvent=()=>Promise.reject(Error('temporary'));
  retry.health('save','choice','failed','local_changed');await drain();
  retry.sdk.logEvent=send;
  retry.health('save','choice','failed','local_changed');await drain();
  assert.equal(retry.events.filter(e=>e.stage==='choice').length,1);
  for (const fail of [()=>{throw Error('sdk');},()=>Promise.reject(Error('sdk'))]){
    const broken=boot({init:fail,logEvent:fail});
    broken.launch();
    broken.health('save','backup','failed','quota');
    await drain();
    assert.equal(broken.storage(),0);
  }
  console.log('PASS async diagnostics, pre-launch calls, event/field allowlists, 2 independent rate budgets, recovery, storage isolation, SDK throws/rejections');
})().catch(err=>{console.error(err);process.exitCode=1});
