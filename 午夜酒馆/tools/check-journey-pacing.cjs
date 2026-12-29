// Pure map statistics, unweighted by player preference. No enemy draws or battles.
'use strict';
const assert=require('node:assert/strict');
global.window={};require('../js/journeyGraph.js');
const total=2000;
const rows=Array.from({length:8},(_,i)=>({chapter:i+1,minFights:{},maxFights:{},maxPreMarket:{},allWithoutCamp:0,forcedElite:0}));
const add=(t,n)=>t[n]=(t[n]||0)+1;
for(let seed=0;seed<total;seed++){
 const g=window.MT.JourneyGraph.generate(seed);
 for(const row of rows){
   const block=g.filter(t=>t.wave===row.chapter);
   const options=[];
   function walk(i,node,fights,pre,elite,camp){
     if(node.kind==='boss'){options.push({fights:fights+1,pre,elite,camp});return}
     const battle=+!['story','camp'].includes(node.kind);
     const before=pre??(node.market?fights+battle:null);
     for(const key of node.next){
       walk(i+1,block[i+1].nodes.find(n=>n.id===key),fights+battle,before,elite||node.kind==='elite',camp||node.kind==='camp');
     }
   }
   for(const n of block[0].nodes)walk(0,n,0,null,false,false);
   const fights=options.map(t=>t.fights);
   assert(options.length&&options.every(t=>t.pre>=1&&t.pre<t.fights));
   add(row.minFights,Math.min(...fights));add(row.maxFights,Math.max(...fights));add(row.maxPreMarket,Math.max(...options.map(t=>t.pre)));
   row.allWithoutCamp+=+options.every(t=>!t.camp);
   row.forcedElite+=+options.every(t=>t.elite);
 }
}
console.log(JSON.stringify({total,rows},null,2));
