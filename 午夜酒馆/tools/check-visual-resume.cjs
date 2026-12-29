// Deterministic WebView failure modes that a normal browser doesn't expose.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

function events(target) {
  const listeners = new Map();
  target.addEventListener = (name, fn) => {
    if (!listeners.has(name)) listeners.set(name, []);
    listeners.get(name).push(fn);
  };
  target.fire = (type, isTrusted = true) => {
    for (const fn of listeners.get(type) || []) fn({type, isTrusted});
  };
  return target;
}
function host() {
  return {onHide(fn) { this.hide = fn; }, onShow(fn) { this.show = fn; }};
}
let time = 0, id = 0, draws = 0, focused = true, suspended = 0;
const probes = [], frames = new Map(), classes = new Set();
const document = events({
  hidden: false, hasFocus: () => focused,
  documentElement: {classList: {toggle(name, on) { if (on) classes.add(name); else classes.delete(name); }}}
});
const env = events({
  document, navigator: {}, location: {search: '?perf=high'}, console, clearTimeout,
  MT: {V14_TAP:{bridge:{
    recoverAdView: trusted => probes.push(trusted),
    suspendAdView: () => suspended++
  }}},
  tap: host(), wx: host(), performance: {now: () => time},
  requestAnimationFrame(fn) { frames.set(++id, fn); return id; },
  cancelAnimationFrame(key) { frames.delete(key); }
});
env.window = env;
vm.createContext(env);
for (const name of ['perf.js', 'v14RunClock.js']) {
  vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', name), 'utf8'), env, {filename:name});
}
const {perf, RunClock} = env.MT;
const draw = () => draws++;
function take() {
  assert.equal(frames.size, 1);
  const [[key, fn]] = frames;
  frames.delete(key);
  return fn;
}
function input(trusted = true) {
  env.fire('pointerdown', trusted);
  document.fire('pointerdown', trusted);
}

// No hide notification. A native frame actually ran while hidden.
perf.requestVisualFrame(draw);
document.hidden = true;
take()(time);
assert.equal(draws, 0);
document.hidden = false;
document.fire('visibilitychange');
take()(time);
assert.equal(draws, 1);

// Entire native queue lost without a hide or a show. Late callbacks must
// leave replacements intact and stable handles must still cancel them.
const ticket = perf.requestVisualFrame(draw);
const lost = take();
input(false);
assert.equal(frames.size, 0);
time += 500;
input();
const latest = id;
input();
assert.equal(id, latest);
lost(time);
assert.equal(draws, 1);
assert.equal(frames.size, 1);
perf.cancelVisualFrame(ticket);
assert.equal(frames.size, 0);
perf.requestVisualFrame(draw);
const stale = take();
env.fire('pageshow');
const replaced = take();
env.tap.show();
stale(time);
replaced(time);
take()(time);
assert.equal(draws, 2);

// Native platforms, page lifecycle and ad are independent.
perf.requestVisualFrame(draw);
probes.length = 0;
env.tap.hide();
env.tap.hide();
env.wx.hide();
env.fire('pagehide');
document.fire('freeze');
document.hidden = true;
document.fire('visibilitychange');
perf.coverVisuals('ad', true);
assert.equal(suspended, 5);
const canceled = perf.requestVisualFrame(draw);
perf.cancelVisualFrame(canceled);
env.fire('focus');
input();
document.fire('resume');
env.fire('pageshow');
document.hidden = false;
document.fire('visibilitychange');
env.wx.show();
assert.equal(perf.lifecycleHidden(), true);
assert.equal(frames.size, 0);
assert.deepEqual(probes, []);
env.tap.show();
assert.equal(perf.lifecycleHidden(), false);
assert.deepEqual(probes, [false]);
input(false);
assert.deepEqual(probes, [false]);
input();
assert.deepEqual(probes, [false,true]);
assert.equal(perf.visualBlocked(), true);
assert(classes.has('visual-background'));
assert.equal(frames.size, 0);
perf.coverVisuals('ad', false);
assert(!classes.has('visual-background'));
take()(time);
assert.equal(draws, 3);

// Lost host show. Unfocused pages and synthesized taps don't clear it.
env.tap.hide();
perf.requestVisualFrame(draw);
focused = false;
env.fire('focus');
input(false);
assert.equal(frames.size, 0);
focused = true;
env.fire('focus');
take()(time);
assert.equal(draws, 4);

// Lost pageshow and visible event. Keep independent scene and ad blockers,
// and count time from the first real gesture, excluding the entire absence.
let covered = true;
const scene = {closest: () => covered};
RunClock.start({wave: 1, battleSpeed: 2}, true);
time += 1000;
env.fire('pagehide');
document.hidden = true;
document.fire('visibilitychange');
perf.requestVisualFrame(draw, scene);
time += 60000;
document.hidden = false;
input(false);
assert.equal(perf.lifecycleHidden(), true);
input();
assert.equal(perf.lifecycleHidden(), false);
assert.equal(frames.size, 0);
time += 200;
assert.equal(RunClock.read().fast_ms, 1200);
RunClock.setAd(true);
env.fire('pagehide');
input();
time += 20000;
assert.equal(RunClock.read().active_ms, 1200);
RunClock.setAd(false);
time += 100;
assert.equal(RunClock.read().active_ms, 1300);
covered = false;
input();
take()(time);
assert.equal(draws, 5);
assert.equal(frames.size, 0);
console.log('PASS dropped/late frames, cancellation, independent covers, focus, trusted input, ad handoff and foreground clock');
