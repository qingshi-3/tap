// Run in memory against the source, or pass a release directory containing js/.
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const dir = path.resolve(__dirname, '..', process.argv[2] || '.', 'js');
const frames = new Map(), timers = new Map(), observers = [], shelf = [];
let time = 20, seq = 0, scans = 0;
class ResizeObserver {
  constructor(fn) { this.fn = fn; this.items = new Set(); observers.push(this); }
  observe(cv) { this.items.add(cv); }
  unobserve(cv) { this.items.delete(cv); }
}
function resize(cv, shown) {
  cv.offsetParent = shown ? {} : null;
  for (const o of observers) {
    if (o.items.has(cv)) o.fn([{target:cv,contentRect:{width:shown?60:0,height:shown?42:0}}]);
  }
}
const classList = {add(){},remove(){},toggle(){},contains(){return false}};
function node() {
  return {style:{}, classList, parentElement:{classList}, offsetParent:{}, isConnected:true,
    draws:0, appendChild(el){this.child=el;},
    getContext(){return {clearRect(){},drawImage:()=>this.draws++};},
    closest(sel){return sel.includes('.under-overlay') && this.covered ? {} : null;}};
}
function step() {
  time+=80;
  const todo=[...frames.values()];frames.clear();
  for (const run of todo) run(time);
}
function idle() { assert.equal(frames.size,0,'unexpected continuous animation'); }
const w = {
  location:{search:'?perf=low'},navigator:{userAgent:'mobile'},performance:{now:()=>time},
  document:{createElement:node,addEventListener(){},documentElement:{classList},
    querySelectorAll(sel){assert.equal(sel,'canvas.lv-fx');scans++;return shelf;}},
  addEventListener(){},ResizeObserver,
  requestAnimationFrame(fn){frames.set(++seq,fn);return seq;},
  cancelAnimationFrame(id){frames.delete(id);},
  setTimeout(fn){timers.set(++seq,fn);return seq;}
};
w.window=w;
vm.createContext(w);
for (const name of ['perf','livingUI','sprites']) vm.runInContext(fs.readFileSync(path.join(dir,name+'.js'),'utf8'),w);
const {perf,livingUI,sprites}=w.MT;
const settle=()=>new Promise(resolve=>setImmediate(resolve));
(async()=>{
  await sprites.load();
  idle();
  let ready, loads=0;
  sprites.kit={unit:(id,anim)=>anim==='idle'?{id}:null,
    image(clip){loads++;return new Promise(resolve=>{ready=resolve;});},
    frame(clip,t){return {width:14,height:24,sx:Math.floor(t),sy:0};}
  };
  const cv=sprites.createDomSprite('late','attack').child;
  resize(cv,true);step();idle();assert.equal(cv.draws,0);assert.equal(loads,1);
  ready({});await settle();step();idle();assert.equal(cv.draws,1);
  const hidden=sprites.createDomSprite('late').child;
  resize(hidden,false);step();idle();assert.equal(hidden.draws,0);
  resize(hidden,true);step();idle();assert.equal(hidden.draws,1);
  const icon=node();icon.dataset={painter:'test'};
  livingUI.PAINTERS.test=()=>icon.draws++;
  shelf.push(icon);
  resize(icon,false);livingUI.rescan();livingUI.rescan();step();idle();
  assert.equal(scans,1);assert.equal(icon.draws,0);
  resize(icon,true);step();idle();assert.equal(icon.draws,1);
  livingUI.rescan();step();idle();assert.equal(icon.draws,1);
  perf.setLow(false);step();step();
  assert(cv.draws>1 && icon.draws>1 && hidden.draws>1);
  resize(cv,false);resize(hidden,false);icon.covered=true;step();step();idle();
  const before=icon.draws;icon.covered=false;livingUI.rescan();resize(cv,true);step();step();
  assert(icon.draws>before);assert(frames.size);
  perf.setLow(true);step();idle();
  const done=cv.draws;sprites.startDomCanvasTicker();step();idle();assert.equal(cv.draws,done);
  cv.isConnected=hidden.isConnected=icon.isConnected=false;shelf.length=0;
  resize(cv,false);resize(hidden,false);resize(icon,false);step();idle();
  assert.equal(sprites.domCanvases.length,0);
  assert(observers.every(o=>!o.items.size));
  const orig=sprites.kit.image;
  sprites.kit.image=()=>Promise.reject(Error('offline'));
  const retry=sprites.createDomSprite('retry').child;
  await settle();idle();assert.equal(timers.size,1);
  sprites.kit.image=orig;[...timers.values()][0]();ready({});await settle();step();idle();
  assert.equal(retry.draws,1);
  console.log('PASS empty boot, static low mode, size wake, overlay, quality changes, async image, transient error, detached canvas cleanup');
})().catch(err=>{console.error(err);process.exitCode=1});
