// A fake monotonic clock exercises the actual module without browser, network or save access.
'use strict';
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, '../js/v14RunClock.js'), 'utf8');
const clone = x => JSON.parse(JSON.stringify(x));
function fixture() {
  let t = 0, id = 0;
  const timers = new Map(), listeners = {};
  function listen(event, fn) {
    assert(!listeners[event], 'duplicate listener: ' + event);
    listeners[event] = fn;
  }
  const window = { addEventListener: listen }, document = { hidden: false, addEventListener: listen };
  const env = vm.createContext({
    window, document, performance: { now: () => t },
    setTimeout(fn, delay) { timers.set(++id, { at: t + delay, fn }); return id; },
    clearTimeout(key) { timers.delete(key); }
  });
  vm.runInContext(source, env);
  vm.runInContext(source, env);
  function tick(ms) {
    const end = t + ms;
    for (;;) {
      const first = [...timers.entries()].sort((a,b) => a[1].at - b[1].at)[0];
      if (!first || first[1].at > end) break;
      timers.delete(first[0]);
      t = first[1].at;
      first[1].fn();
    }
    t = end;
  }
  const c = window.MT.RunClock;
  function check(active, chapter, fast, chapterFast, run) {
    assert.deepEqual(clone(c.read(run)), {
      active_ms: active, chapter_ms: chapter, fast_ms: fast, chapter_fast_ms: chapterFast
    });
  }
  return { c, tick, check, timers, listeners, document, visibility(hidden) {
    document.hidden = hidden;
    listeners.visibilitychange();
  } };
}
{
  const {c,tick,check,document,visibility} = fixture();
  document.hidden = true;
  c.start({wave:1,battleSpeed:2},true);
  tick(10000); check(0,0,0,0);
  visibility(false); tick(400);
  check(400,400,400,400);
}
{
  const {c,tick,check} = fixture();
  c.start({wave:1,battleSpeed:4},true);
  tick(600); c.setSpeed(1); tick(200); c.setSpeed(4); tick(300);
  c.setAd(true); tick(800); c.setAd(false); tick(100);
  check(1200,1200,1000,1000);
}
const run = { runId:'a', wave:1 };
{
  const {c,tick,check,visibility,listeners,timers} = fixture();
  const saves = [];
  c.onCheckpoint(r => saves.push(clone(r.playClock)));
  check(0,0,0,0);
  c.start(run,true);
  tick(1000); c.setSpeed(2); tick(2000); c.setBattle(false); tick(3000);
  check(6000,6000,2000,2000);
  c.start(run,true); tick(1000); c.setAd(true);
  assert.equal(saves.length,1);
  tick(500); visibility(true); tick(8000); c.setAd(false); tick(2000);
  c.pause(); visibility(false); listeners.pageshow(); tick(2000);
  check(7000,7000,3000,3000);
  c.resume(); tick(1000); listeners.pagehide(); tick(3000);
  visibility(false); tick(2000); listeners.pageshow(); tick(500);
  check(8500,8500,4500,4500);
  c.setSpeed(1); tick(500); run.wave=2; c.start(run,true);
  check(9000,0,4500,0);
  tick(100); c.setSpeed(2); tick(200); c.stop(); tick(100000);
  check(9300,300,4700,200,run);
  assert.equal(saves.at(-1).chapter_fast_ms,200);
  assert.equal(timers.size,0);
  c.start({isTutorial:true,wave:1},true); tick(30000); check(0,0,0,0);
}
{
  const {c,tick,check} = fixture();
  const saved = {...clone(run),battleSpeed:2};
  c.start(saved,true); tick(500);
  check(9800,800,5200,700);
  c.start(clone(saved),false); tick(200);
  check(10000,1000,5200,700);
  c.start({runId:'b',wave:1},true); tick(100);
  check(100,100,0,0);
  c.start({runId:'c',wave:2,playClock:{wave:1,active_ms:50,chapter_ms:50,fast_ms:80}},false);
  check(50,0,50,0);
}
{
  const {c,tick,check,timers,listeners} = fixture();
  let saved = 0;
  c.onCheckpoint(r => { saved++; if (saved === 1) throw Error('storage unavailable'); c.read(r); });
  c.start({wave:1},true);
  tick(240000); check(90000,90000,0,0);
  assert.equal(saved,3);
  assert.equal(timers.size,0);
  listeners.pointerdown(); listeners.touchstart(); tick(1000); c.pause();
  check(91000,91000,0,0);
  tick(5000); listeners.keydown(); tick(500); c.resume();
  tick(60000); listeners.wheel(); tick(60000);
  check(211000,211000,0,0);
  c.onCheckpoint(null); c.stop();
  assert.equal(timers.size,0);
}
console.log('PASS: expedition clock, chapter switches, battle speed, lifecycle, ads, idle cutoff, checkpoints and resume');
