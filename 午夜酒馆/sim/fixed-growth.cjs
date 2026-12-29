'use strict';
// Independent rematch of the most promising alternative, including sensitivity to prior growth duration.
const fs=require('node:fs'),{Worker,isMainThread,parentPort}=require('node:worker_threads'),assert=require('node:assert/strict');
const {engine,fight}=require('./lib/fixed-combat.cjs'),{create}=require('./lib/fixed-loadouts.cjs');
const G=engine(),dir=process.env.OUT||'scratch/fixed',data=JSON.parse(fs.readFileSync(dir+'/inputs.json'));
const path=dir+'/growth.jsonl';
if(isMainThread){
 const rows=fs.readFileSync(dir+'/confirm.jsonl','utf8').trim().split('\n').map(JSON.parse);
 const seq=Array.from({length:11},(_,i)=>{
  const v=rows.filter(x=>x.i===i&&x.changes.length===1&&x.label[0]!=='m').sort((a,b)=>b.wins-a.wins||a.turns-b.turns||a.label.localeCompare(b.label));
  assert.equal(v.length,16);return v[0];
 });
 fs.writeFileSync(path,'');
 for(let k=0;k<4;k++){
  const worker=new Worker(__filename);
  function next(){if(!seq.length)worker.terminate();else worker.postMessage(seq.shift())}
  worker.on('message',rows=>{fs.appendFileSync(path,rows.map(x=>JSON.stringify(x)+'\n').join(''));console.log(rows[0].i);next()});next();
 }
}else parentPort.on('message',({i,changes:[[slot,id]]})=>{
 const rows=[],orig=data.snapshots[i+'_8_4_base'].P;
 for(const depth of [1,3,5])for(const updated of [false,true]){
  const P=JSON.parse(JSON.stringify(orig));
  if(updated)P[slot[0]==='u'?'units':'relics'][+slot[1]]=id;
  const {r}=create(G,i,8,4,P,depth);
  r.ascension=5;
  const state=JSON.stringify(r),scores=[];
  for(let k=0;k<8;k++){
   let won=0,time=0;
   for(let j=0;j<40;j++){
    const row=fight(G,JSON.parse(state),i,data.foes[8][i][k],8017337+997*j,2,99,false,1112053+593*k+10027*j);
    won+=row[0];time+=row[0]?row[1]:17;
   }
   scores.push([won,time]);
  }
  rows.push({i,slot,id,depth,updated,n:320,scores,atk:r.roster.slice(-3).map(x=>x.atk),wins:scores.reduce((a,x)=>a+x[0],0),time:scores.reduce((a,x)=>a+x[1],0)});
 }
 parentPort.postMessage(rows);
});
