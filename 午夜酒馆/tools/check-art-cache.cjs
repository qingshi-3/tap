// node tools/check-art-cache.cjs <unpacked RC3 dist>
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict'),vm=require('node:vm');
const root=path.resolve(process.argv[2]||'.');
async function check(weak){
  let loads=0, failed=false;
  const seen=[];
  class Image{
    constructor(){this.naturalWidth=this.naturalHeight=100}
    set src(url){this.url=url;loads++;seen.push(url);queueMicrotask(()=>failed?this.onerror?.():this.onload?.())}
    decode(){return Promise.resolve()}
  }
  const units={}, heroes=[],relics=[];
  for(let i=0;i<90;i++){
    const id='role'+i;
    units[id]={actions:{idle:{path:id+'.png'},attack:{path:id+'-attack.png'}}};
    heroes.push({id,unitId:id});
    relics.push({id:'rel'+i,icon:'rel'+i+'.png'});
  }
  const observer=class{observe(){} unobserve(){}};
  const MT={perf:{low:true},FrostScene:{},AtlasScene:{},V14_DATA:{SHOP_HEROES:heroes,RELICS:relics}};
  const world=vm.createContext({URL,Image,WeakRef:weak?WeakRef:undefined,window:{MT},IntersectionObserver:observer,ResizeObserver:observer,
    requestAnimationFrame(){},matchMedia:()=>({}),document:{baseURI:'https://example.invalid/',addEventListener(){},createElement:()=>({getContext:()=>({})})}});
  const run=name=>vm.runInContext(fs.readFileSync(path.join(root,name),'utf8'),world,{filename:name});
  run('assets/duelyst/duelyst-h5.js');
  const kit=world.DuelystH5.create({manifest:{version:1,units}});
  MT.app={sprites:{kit,initKit:()=>kit}};
  run('js/frostArt.js');
  const {load,trimCatalog}=MT.FrostArt;
  const warm=await load('role0');
  const shared=await Promise.all(Array.from({length:80},(_,i)=>load('role1','idle',!!(i%2))));
  assert.equal(loads,2);assert(shared.every(x=>x===shared[0]));
  const clip=kit.unit('role2','attack');
  const raw=kit.image(clip);
  assert.equal(raw,kit.image(clip));await raw;
  failed=true;await assert.rejects(load('role3'));failed=false;
  await load('role3');assert.equal(loads,5);
  const held=await load('rel0','idle',true);
  for(let i=1;i<55;i++)await load('rel'+i,'idle',true);
  assert.notEqual(await load('rel0','idle',true),held);
  const old=load('rel80','idle',true);
  trimCatalog();const late=await old;
  assert.notEqual(await load('rel80','idle',true),late);
  const first=load('rel81','idle',true);
  trimCatalog();const again=load('rel81');
  assert.equal(first,again);assert.equal(await first,await load('rel81'));
  for(let i=4;i<90;i++)await load('role'+i,'attack',true);
  trimCatalog();assert.equal(await load('role0'),warm);assert.equal(await load('role1'),shared[0]);
  assert.equal(seen.filter(u=>u.endsWith('/role0.png')).length,1);
  if(weak)assert.equal(await kit.image(kit.unit('role0','idle')),warm.img);
  console.log('PASS',weak?'weak':'legacy','URL sharing, failure retry, LRU eviction, late arrivals, cross-view promotion, battle warmup protection');
}
check(true).then(()=>check(false)).catch(e=>{console.error(e);process.exitCode=1});
