// Compare immediately visible offers at forks. No game instance, rewards or saves.
'use strict';
const assert=require('node:assert/strict');
global.window={};
require('../js/journeyGraph.js');
const {generate}=window.MT.JourneyGraph;
const count=Number(process.argv[2]||2000);
assert(Number.isSafeInteger(count)&&count>0);
const counts={},graphs={},chapterCounts={},sample={};
let forks=0,edges=0,forced=0;
for(let seed=0;seed<count;seed++){
  const steps=generate(seed),seen=new Set();
  for(const [i,step] of steps.entries()){
    if(i===steps.length-1)continue;
    for(const src of step.nodes){
      const options=steps[i+1].nodes.filter(x=>src.next.includes(x.id));
      assert(options.length);
      if(options.length===1){forced++;continue}
      forks++;
      const flags=new Set();
      for(const a of options)for(const b of options){
        if(a===b||a.market||b.market)continue;
        if(a.kind!=='patrol'&&a.kind!=='raid')continue;
        if(a.next.length!==b.next.length||a.next.some((v,j)=>v!==b.next[j]))continue;
        if(!['camp','story','skirmish'].includes(b.kind))continue;
        edges++;
        const key=a.kind+'_'+b.kind;
        flags.add(key);
        flags.add('any');
        sample[key]??={seed,node:src.id,wave:steps[i+1].wave,offer:[a,b]};
      }
      for(const key of flags){
        seen.add(key);
        counts[key]=(counts[key]||0)+1;
        const ch=steps[i+1].wave;
        (chapterCounts[key]??=Array(8).fill(0))[ch-1]++;
      }
    }
  }
  for(const key of seen)graphs[key]=(graphs[key]||0)+1;
}
console.log(JSON.stringify({count,forks,forced,edges,counts,graphs,chapterCounts,sample},null,2));
