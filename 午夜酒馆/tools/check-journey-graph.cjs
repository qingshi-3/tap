// Static route audit. No game loop, saved runs, browser, or combat outcomes.
// node tools/check-journey-graph.cjs [seed count] [stride]
'use strict';
const assert=require('node:assert/strict');
const {performance}=require('node:perf_hooks');
global.window={};
require('../js/journeyGraph.js');
const {generate,valid}=window.MT.JourneyGraph;
const total=Number(process.argv[2]||2000), stride=Number(process.argv[3]||1);
assert(Number.isSafeInteger(total)&&total>0&&Number.isSafeInteger(stride)&&stride>0);
const special=new Set(['elite','relay','rescue','story']);
const quiet=n=>n.kind==='camp'||n.kind==='story', draft=n=>n.kind==='rescue'||n.kind==='relay';
const fresh=()=>({topologies:new Set(),paths:[],menu:new Set(),firstShopMoves:0,bothMax:0,
  eliteCamp:0,eliteNotLast:0,entrancesDiffer:0,eliteDiffers:0,draftDiffers:0,roomsDiffer:0,
  longestForced:0,leastChoices:Infinity,mostChoices:0});
const stages=[fresh(),fresh(),fresh()], times=[];
const signatures=new Set(), allPaths=[],eliteCaps=new Set();
const first=[];

function auditAct(cols,ref,stats){
  const act=cols[0].act, size=cols.length;
  const topology=cols.map((c,i)=>i===size-1?'end':c.nodes.map(n=>n.next.map(id=>ref.get(id).row).join('')).join(',')).join('|');
  stats.topologies.add(topology);
  const routes=[];
  function visit(i,n,path){
    const p=path.concat(n);
    if(i===size-1)routes.push(p);
    else for(const id of n.next)visit(i+1,ref.get(id).node,p);
  }
  for(const n of cols[0].nodes)visit(0,n,[]);
  const lo=[Infinity,Infinity,Infinity],hi=[0,0,0];
  const firstShop=new Set(), available=new Set();
  let eliteCamp=false,eliteNotLast=false;
  for(const p of routes){
    let streak=0,choices=0,seen=0,markets=0;
    let fights=0,elite=0,drafts=0;
    let firstMarket=-1;
    for(const [i,n] of p.entries()){
      const next=p[i+1];
      if(!quiet(n))fights++;
      if(n.kind==='elite'){
        elite++;
        assert.notEqual(next?.kind,'elite');
        if(next?.kind==='camp')eliteCamp=true;
        if(next&&next.kind!=='boss')eliteNotLast=true;
      }
      if(draft(n))drafts++;
      if(n.kind==='boss'){
        assert.equal(markets,1);
        seen=markets=0;
      }else{
        if(special.has(n.kind)){
          const bit={rescue:1,relay:2,elite:4,story:8}[n.kind];
          assert(!(seen&bit));
          seen|=bit;
        }
        if(n.market){
          markets++;
          if((act!==1||i>=2)&&firstMarket<0)firstMarket=i;
        }
      }
      if(n.next.length>1&&i!==size-1)choices++;
      streak=n.next.length===1?streak+1:0;
      assert(streak<=4,'more than four consecutive forced moves');
      stats.longestForced=Math.max(stats.longestForced,streak);
    }
    stats.leastChoices=Math.min(stats.leastChoices,choices);
    stats.mostChoices=Math.max(stats.mostChoices,choices);
    firstShop.add(firstMarket);
    const counts=[fights,elite,drafts];
    for(let j=0;j<3;j++){
      lo[j]=Math.min(lo[j],counts[j]);
      hi[j]=Math.max(hi[j],counts[j]);
    }
    available.add(counts.join(','));
  }
  assert.equal(lo[0],size-(act===2?2:1));
  assert.equal(hi[0],size);
  assert.equal(lo[1],0);
  assert(hi[1]>=(act===2?2:1));
  assert(routes.length>=6);
  const m=Array.from(available).sort().join('|');
  stats.menu.add(m);stats.paths.push(routes.length);
  if(firstShop.size>1)stats.firstShopMoves++;
  if([...available].some(k=>k.endsWith(','+hi[1]+','+hi[2])))stats.bothMax++;
  if(eliteCamp)stats.eliteCamp++;
  if(eliteNotLast)stats.eliteNotLast++;
  // In the first act the starting choice is after chapter one's fixed boss.
  const begin=act===1?2:0;
  const gate=cols.findIndex((c,i)=>i>=begin&&c.kind==='boss');
  const stop=cols.findIndex((c,i)=>i>gate&&c.kind==='boss');
  const reach=cols[begin].nodes.map(start=>{
    const outcomes=routes.filter(p=>p[begin]===start);
    const kinds=new Set(outcomes.flatMap(p=>p.slice(gate+1,stop).map(n=>n.kind)));
    return {start:start.kind,kinds:[...kinds].sort().join(','),entrance:[...new Set(outcomes.map(p=>p[gate+1].id))].sort().join(','),
      elite:kinds.has('elite'),draft:kinds.has('relay')||kinds.has('rescue')};
  });
  const changes=prop=>new Set(reach.map(row=>row[prop])).size>1;
  if(changes('entrance'))stats.entrancesDiffer++;
  if(changes('kinds'))stats.roomsDiffer++;
  if(changes('elite'))stats.eliteDiffers++;
  if(changes('draft'))stats.draftDiffers++;
  return {routes:routes.length,lo,hi,topology,reach};
}
function audit(steps){
  assert(valid(steps));
  assert.equal(steps.length,30);
  assert.equal(steps[0].nodes[0].kind,'post');
  const ref=new Map(), visited=new Set([steps[0].nodes[0].id]);
  for(const [i,c] of steps.entries()){
    assert.equal(c.act,i<10?1:i<22?2:3);
    for(const [row,node] of c.nodes.entries()){
      assert(!ref.has(node.id));
      ref.set(node.id,{node,i,row});
    }
  }
  let wave=1,foes=0;
  for(const [i,c] of steps.entries()){
    let last=-1;
    assert.equal(c.wave,wave);
    if(c.kind==='boss'){
      assert([1,3,6,8].includes(wave)?c.nodes.length===1:c.nodes.length>=2);
      assert(foes<=9);
      wave++;foes=0;
    }else assert.equal(new Set(c.nodes.map(n=>n.kind)).size,c.nodes.length);
    for(const n of c.nodes){
      assert(visited.has(n.id));
      if(n.kind==='elite'||n.kind==='post')assert(n.market);
      if(n.market)assert(['elite','post','rescue','relay'].includes(n.kind));
      if(!quiet(n)&&n.kind!=='boss'&&!n.market)foes++;
      assert.equal(new Set(n.next).size,n.next.length);
      if(steps[i+1]?.kind==='boss')assert.equal(n.next.length,1);
      assert.equal(n.next.length>0,i<29);
      for(const id of n.next){
        const dest=ref.get(id);
        assert.equal(dest.i,i+1);
        assert(dest.row>=last);
        last=dest.row;visited.add(id);
      }
    }
  }
  assert.equal(wave,9);
  for(const i of [9,21])assert.equal(steps[i].nodes[0].next.length,steps[i+1].nodes.length);
  // All routes meet at the two act boundaries. The Cartesian product of
  // per-act routes therefore covers all full-game sequences exactly.
  const results=stages.map((stats,i)=>auditAct(steps.filter(c=>c.act===i+1),ref,stats));
  assert.equal(results.reduce((v,r)=>v+r.lo[0],0),26);
  assert.equal(results.reduce((v,r)=>v+r.hi[0],0),30);
  signatures.add(results.map(r=>r.topology).join('#'));
  allPaths.push(results.reduce((v,r)=>v*r.routes,1));
  eliteCaps.add(results.reduce((v,r)=>v+r.hi[1],0));
  return results[1];
}

for(let i=0;i<total;i++){
  const seed=Math.imul(i,stride)>>>0,t=performance.now(),steps=generate(seed);
  times.push(performance.now()-t);
  if(i<32){
    assert.deepEqual(steps,generate(seed));
    const saved=JSON.parse(JSON.stringify(steps));
    for(const c of saved)for(const n of c.nodes)n.foe='extra-data-is-fine';
    assert(valid(saved));
    for(const bad of [
      g=>{g[0].nodes[0].market=false},
      g=>{g[1].nodes[0].next.length=0},
      g=>{g[7].nodes[0].id='tampered'},
      g=>{g[8].nodes[0].next.push('outside')},
      g=>{g[9].nodes[0].next.reverse()},
      g=>{g[10].nodes[0]=null},
      g=>{g[11].wave=8},
      g=>{g[12].nodes=[]},
      g=>{g[13].nodes[0].kind='unknown'},
      g=>{g[20].nodes[0].market=!g[20].nodes[0].market},
      g=>{g[29].nodes[0].next=['j30_0']}
    ]){
      const broken=structuredClone(saved);bad(broken);assert.equal(valid(broken),false);
    }
  }
  const result=audit(steps);
  if(first.length<2&&new Set(result.reach.map(r=>r.elite)).size>1)first.push({seed,reach:result.reach});
}
function range(arr){
  arr.sort((a,b)=>a-b);
  return [arr[0],arr[Math.floor(arr.length/2)],arr.at(-1)];
}
const generationMs=range(times);
console.log(JSON.stringify({total,stride,fights:[26,30],stores:15,uniqueTopologies:signatures.size,
  pathsMinMedianMax:range(allPaths),eliteCeilings:[...eliteCaps].sort(),generationMs:{
    mean:times.reduce((a,b)=>a+b,0)/total,median:generationMs[1],p95:times[Math.floor(times.length*.95)],max:generationMs[2]},
  acts:stages.map(({topologies,menu,paths,...other})=>({uniqueTopologies:topologies.size,opportunityMenus:menu.size,pathsMinMedianMax:range(paths),...other})),first},null,2));
