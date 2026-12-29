// node tools/check-sprite-cache.cjs [unpacked dist]
// Exercise the same public map used by title guests, animated portraits and battle.
'use strict';
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const assert=require('node:assert/strict');
const root=path.resolve(process.argv[2] || path.join(__dirname,'..'));
const code=fs.readFileSync(path.join(root,'js/sprites.js'),'utf8');
const settle=()=>new Promise(resolve=>setImmediate(resolve));
const bitmap=(id,w=120,h=166)=>({id,naturalWidth:w,naturalHeight:h});
const actor=unitId=>({unitId});
async function run(low){
  const calls=new Map(),frames=[],app={},events=[];
  const MT={app,perf:{low,gate:()=>true,onVisualChange:fn=>events.push(fn),requestVisualFrame:fn=>frames.push(fn)}};
  const unit=(id,action)=>id==='fallback'&&action==='attack'?null:{id,action};
  const kit={unit,image:async clip=>{
    const count=(calls.get(clip.id)||0)+1;
    calls.set(clip.id,count);
    if(clip.id==='retry'&&count===1)throw Error('decode');
    return bitmap(clip.id);
  },frame:()=>({sx:0,sy:0,width:100,height:50})};
  let paints=0;
  const g={clearRect(){},drawImage(){paints++},fillRect(){}};
  const document={createElement:()=>({width:0,height:0,style:{},isConnected:true,getContext:()=>g,
    appendChild(el){this.child=el}})};
  vm.runInNewContext(code,{window:{MT},document,performance,setTimeout});
  const s=MT.sprites,cache=s.duelystImages;
  s.kit=kit;
  const cap=low?24:48;
  const fill=(n=100)=>{for(let i=0;i<n;i++)cache.set('u'+i+':idle',bitmap(i))};
  fill();
  assert.equal(cache.size,cap);
  const keep='u'+(100-cap)+':idle';
  cache.get(keep);
  cache.set('recent:idle',bitmap('recent'));
  assert(cache.has(keep));
  cache.clear();
  for(let i=0;i<200;i++)cache.set('big'+i+':attack',bitmap(i,1024,512));
  assert.equal(cache.size,low?4:8);
  assert.equal(cache.area,cache.size*1024*512);
  cache.clear();
  app.run={wave:1,stage:'outpost',journey:{}};
  MT.V14_DATA={getStageEncounter:()=>actor('warm')};
  s.getDuelystClip('warm','idle');s.getDuelystClip('warm','attack');
  await settle();fill();
  assert(cache.has('warm:idle')&&cache.has('warm:attack'));
  app.run.journey.starter='chosen';fill();
  assert(!cache.has('warm:idle')&&!cache.has('warm:attack'));
  let callbacks=0;
  const listener=dc=>{assert.equal(dc.img.id,'fallback');assert.equal(dc.action,'idle');callbacks++};
  for(let i=0;i<80;i++)s.getDuelystClip('fallback','attack',listener);
  s.getDuelystClip('fallback','idle',dc=>{assert(dc.img);callbacks++});
  await settle();
  assert.equal(callbacks,2);
  assert.equal(calls.get('fallback'),1);
  assert.equal(s._pendingSheets.size,0);
  fill();
  assert(!cache.has('fallback:idle'));
  s.getDuelystClip('fallback','attack');
  await settle();
  assert.equal(calls.get('fallback'),2);
  s.getDuelystClip('retry');await settle();
  assert.equal(s._pendingSheets.size,0);
  s.getDuelystClip('retry');await settle();
  assert(s.getDuelystClip('retry'));
  const portrait={unitId:'preview',canvas:{isConnected:true}};
  Object.assign(app,{run:{hero:actor('hero'),phase:'battle'},battle:{hand:[actor('hand')]},
    battleStage:{running:true,boss:actor('boss'),ghostUnit:actor('ghost'),slotUnits:[null,actor('deployed')]},
    titleRain:{warband:[actor('guest')]},_livePortraitEntries:[portrait],
    tavernShopStage:{running:true,campSquad:[actor('camp')],campBoss:actor('shopBoss')}});
  const pinned=['hero:idle','boss:attack','deployed:idle','ghost:attack','guest:attack','preview:idle','camp:idle','shopBoss:idle','hand:attack'];
  for(const key of pinned)cache.set(key,bitmap(key));
  const wrap=s.createDomSprite('dom');
  const paint=()=>frames.splice(0).forEach(f=>f(1));
  await settle();paint();
  assert(paints>0);
  fill();
  for(const key of [...pinned,'dom:idle'])assert(cache.has(key),key);
  const item=s.domCanvases[0];
  item.hidden=true;item.staticDone=false;item.lastImg=null;
  app.run=null;app.battleStage.running=false;app.tavernShopStage.running=false;
  app.titleRain.warband=[];portrait.canvas.isConnected=false;
  fill();
  for(const key of [...pinned,'dom:idle'])assert(!cache.has(key),key);
  const before=paints;
  item.hidden=false;
  s.startDomCanvasTicker();paint();await settle();paint();
  assert(paints>before);
  assert.equal(calls.get('dom'),2);
  wrap.child.isConnected=false;
  s.startDomCanvasTicker();paint();
  assert.equal(s.domCanvases.length,0);
  for(let i=0;i<512;i++)s._getOutlinedCell(String(i),{},0,0,64,64,'white');
  assert.equal(s._outlineCache.size,low?256:480);
  console.log('PASS',low?'low':'high',cap,'sheet budget, LRU, area cap, active actors, hidden DOM return, dedup, retry and outlines');
}
run(true).then(()=>run(false)).catch(e=>{console.error(e);process.exitCode=1});
