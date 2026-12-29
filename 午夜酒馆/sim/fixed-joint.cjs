'use strict';
// Every keep/replace mask for three units and five relics. Re-grow from scratch to avoid
// crediting a replacement deck with permanent stats triggered by the removed components.
const fs=require('node:fs'),{Worker,isMainThread,parentPort}=require('node:worker_threads');
const {engine,fight}=require('./lib/fixed-combat.cjs'),{create,valid}=require('./lib/fixed-loadouts.cjs');
const G=engine(),dir=process.env.OUT||'scratch/fixed',data=JSON.parse(fs.readFileSync(dir+'/inputs.json'));
function evaluate(i,mask,hold){
 const full=data.snapshots[i+'_8_4_base'],loose=data.snapshots[i+'_8_0_base'];
 const P=JSON.parse(JSON.stringify(full.P));
 for(let j=0;j<8;j++)if(!(mask&(1<<j))){
  const key=j<3?'units':'relics',idx=j<3?j:j-3;
  P[key][idx]=loose.P[key][idx];
 }
 if(!valid(G,i,P,8))return null;
 const {r,cost}=create(G,i,8,4,P);
 r.ascension=5;
 const state=JSON.stringify(r),scores=[];
 for(let k=0;k<8;k++){
  let won=0,time=0,hits=0;
  for(let j=0;j<(hold?50:6);j++){
   const id=j+(hold?4700:3550);
   const row=fight(G,JSON.parse(state),i,data.foes[8][i][k],90211+1009*id,2,99,false,518047+971*k+10177*(id%8));
   won+=row[0];time+=row[0]?row[1]:17;hits+=row[4];
  }
  scores.push([won,time,hits]);
 }
 return {i,mask,kept:mask.toString(2).replace(/0/g,'').length,hold,n:hold?400:48,P,cost,scores,atk:r.roster.map(x=>x.atk),wins:scores.reduce((a,x)=>a+x[0],0),time:scores.reduce((a,x)=>a+x[1],0)};
}
if(isMainThread){
 const path=dir+'/joint.jsonl';fs.writeFileSync(path,'');
 const seq=Array.from({length:11},(_,i)=>i),start=Date.now();
 for(let k=0;k<+(process.env.JOBS||4);k++){
  const worker=new Worker(__filename);
  function next(){if(!seq.length)worker.terminate();else worker.postMessage(seq.shift())}
  worker.on('message',rows=>{fs.appendFileSync(path,rows.map(x=>JSON.stringify(x)+'\n').join(''));console.log(rows[0].i,rows.length,(Date.now()-start)/1000);next()});next();
 }
}else parentPort.on('message',i=>{
 const rows=[];
 for(let mask=0;mask<256;mask++){const x=evaluate(i,mask,false);if(x)rows.push(x)}
 const selected=new Set([0,255]);
 for(let k=1;k<8;k++){
  const z=rows.filter(x=>x.kept===k).sort((a,b)=>b.wins-a.wins||a.time-b.time);
  if(z.length)selected.add(z[0].mask);
 }
 for(const mask of selected){const x=evaluate(i,mask,true);if(x)rows.push(x)}
 parentPort.postMessage(rows);
});
