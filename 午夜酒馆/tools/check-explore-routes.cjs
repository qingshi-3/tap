// Structural and repeatability tests, including unreachable or forced branches.
'use strict';
const assert=require('node:assert/strict'),vm=require('node:vm'),fs=require('node:fs');
const {loadGame}=require('../sim/lib/loadGame');
const D=loadGame({seed:18}).D;
const MT={V14_DATA:D};
for(const file of ['expedition','exploreEvents','exploration','honorRecords']){
  vm.runInNewContext(fs.readFileSync(require.resolve('../js/'+file+'.js'),'utf8'),{window:{MT}});
}
const seen=new Set(), layouts=new Set(), kinds=new Set(), paths=[];
for(let seed=0;seed<2000;seed++){
 const r={roster:D.createStarterRoster(['discard','poison','frost']),squadHp:100,squadMaxHp:100,gold:12,
  activeThemes:['discard','poison','frost']};
 MT.Exploration.init(r,seed,1);
 const {columns}=r.explore;
 assert.equal(columns.length,8);
 const map=JSON.stringify(columns);
 MT.Exploration.init(r,seed,1);
 assert.equal(JSON.stringify(r.explore.columns),map);
 const camps=columns.flat().filter(n=>n.kind==='camp').map(n=>n.id);
 assert(['4s,6s','6s,8s'].includes(camps.join(',')));
 layouts.add(columns.map(c=>c.map(n=>n.next.join('')).join(',')).join('|'));
 const events=columns.flat().filter(n=>n.event).map(n=>n.event);
 assert.equal(new Set(events).size,7);
 const ways={'1p':1};
 for(const [i,col] of columns.entries()){
  for(const n of col){
   assert(ways[n.id]>0);
   if(i!==7){
    assert(n.next.length>=2);
    assert(n.next.includes((i+2)+'p'));
    if(i===1||i===4)assert(n.next.includes((i+2)+'s'));
    for(const dest of n.next)ways[dest]=(ways[dest]||0)+ways[n.id];
   }
   if(n.event)seen.add(n.event);
   if(MT.ExploreEvents.chains.includes(n.event)){
    r.wave=i+1;
    kinds.add(n.event+'-'+r.wave);
    assert(MT.ExploreEvents.apply(r,n.event,0,null));
    assert.equal(MT.ExploreEvents.arrive(r,r.wave+1),'');
    assert(MT.ExploreEvents.arrive(r,r.wave+2));
    assert.equal(MT.ExploreEvents.arrive(r,r.wave+2),'');
   }
  }
 }
 paths.push(columns[7].reduce((v,n)=>v+ways[n.id],0));
}
assert.equal(seen.size,13);
const r={runId:'run_10000_abc',ascension:5,chaptersCleared:8,explore:{version:1}};
for(const type of ['win','boss','floor','loss','abandon'])assert.equal(MT.HonorRecords.update({},{type,run:r}),false);
console.log({seeds:paths.length,edgeLayouts:layouts.size,minPaths:Math.min(...paths),maxPaths:Math.max(...paths),events:seen.size,chains:Array.from(kinds)});

// Even older saves with every mystery marked visible must use today's rules.
const old={wave:2,stage:'outpost',hero:{},journey:{rewards:{}},
  encounterSeq:D.rollEncounterSeq(8,Math.random,{themes:['poison','frost','discard']})};
D.initExpedition(old.encounterSeq,['poison','frost','discard']);
MT.Exploration.init(old,71,1);
const selected=old.explore.columns[1].find(n=>n.kind==='story');
let opaque;
for(const id of [...MT.ExploreEvents.chains,...MT.ExploreEvents.stories]){
  selected.event=id;
  selected.unknown=false;
  const {columns}=MT.Exploration.view(JSON.parse(JSON.stringify(old)));
  assert.ok(columns[1].boss);
  assert(columns.slice(2).every(c=>c.boss===null));
  for(const c of columns.slice(1))for(const n of c.nodes){
    assert(!n.enemy && n.key==null);
    if(n.kind==='story')assert(n.unknown && n.title==='未知奇遇');
  }
  const question=JSON.stringify(columns[1].nodes.find(n=>n.kind==='story'));
  opaque??=question;
  assert.equal(question,opaque);
}
old.explore.chosen.push(selected.id);
old.stage='boss';
const mystery=()=>MT.Exploration.view(old).columns[1].nodes.find(n=>n.kind==='story');
assert.equal(JSON.stringify(mystery()),opaque);
old.explore.resolved[2]={id:selected.event,index:2};
assert.equal(mystery().title,MT.ExploreEvents.describe(selected.event).title);
console.log('PASS old flags, 10 indistinguishable random events, future encounters, unchosen paths and reveal after resolution');

// The v2 board is a layered graph. Verify both route extremes for every seed,
// not just the greedy route, and check the order of the ends of every edge.
const layouts2=new Set();
for(let seed=0;seed<2000;seed++){
  const r={...old,phase:'shop',wave:2,stage:'outpost'};
  MT.Exploration.init(r,seed);
  const frozen=JSON.stringify(r.explore);
  MT.Exploration.init(r,seed);
  assert.equal(JSON.stringify(r.explore),frozen);
  const {steps,available}=MT.Exploration.view(r);
  assert.equal(steps.length,30);
  assert.equal(available.length,2);
  layouts2.add(steps.flatMap(x=>x.nodes.map(n=>n.kind)).join(':'));
  const spans={'1p':[0,0]};
  for(const [i,step] of steps.entries()){
    const next=steps[i+1]?.nodes||[];
    let last=-1;
    for(const n of step.nodes){
      const [lo,hi]=spans[n.id];
      if(step.wave>2||step.wave===2&&n.kind!=='boss'){
        assert(!n.enemy&&!n.foe&&!n.event);
        if(n.kind==='story')assert.equal(n.title,'未知奇遇');
      }
      if([3,6].includes(step.wave)&&step.kind==='support')assert(n.next.includes(step.wave+'s'));
      const cost=['camp','bypass'].includes(n.kind)?0:1;
      for(const id of n.next){
        const rank=next.findIndex(t=>t.id===id);
        assert(rank>=0&&rank>=last);
        last=rank;
        const [a,b]=spans[id]||[Infinity,0];
        spans[id]=[Math.min(a,lo+cost),Math.max(b,hi+cost)];
      }
      if(!n.next.length){
        assert.equal(n.id,'8b');
        assert.deepEqual([lo+cost,hi+cost],[26,30]);
      }
    }
  }
  for(let i=1;i<8;i++){
    const ids=[...r.explore.approaches[i],...r.explore.supports[i]].map(n=>n.foe).filter(Boolean);
    assert.equal(ids.length,new Set(ids).size);
    assert(!ids.includes(r.encounterSeq.outpost[i]));
  }
}
console.log('PASS 2000 three-act boards, 26–30 battles, no crossed edges, two removals, no spoilers, layouts:',layouts2.size);

// A declined or unaffordable draft must never spend gold or change the party.
for(let w=2;w<=8;w++)for(const [kind,cost] of [['rescue',2],['relay',3]]){
 const themes=['discard','poison','frost'];
 const test={wave:w,activeThemes:themes,explore:{seed:w*86,flags:{}},roster:D.createStarterRoster(themes),gold:cost-1,squadHp:64,squadMaxHp:100};
 const size=test.roster.length;
 const uid=kind==='relay'?test.roster[0].uid:null;
 const before=JSON.stringify(test);
 assert.equal(MT.ExploreEvents.apply(test,kind,0,uid),null);
 assert(MT.ExploreEvents.apply(test,kind,2,null));
 assert.equal(JSON.stringify(test),before);
 test.gold=cost;
 assert(MT.ExploreEvents.apply(test,kind,0,uid));
 assert.equal(test.gold,0);
 assert.equal(test.roster.length,size+Number(kind==='rescue'));
}
console.log('PASS support prices, insufficient funds and decline');
