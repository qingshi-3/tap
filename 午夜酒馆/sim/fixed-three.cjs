'use strict';
const fs=require('node:fs'),{Worker,isMainThread,parentPort}=require('node:worker_threads');
const {engine,profile,fight}=require('./lib/fixed-combat.cjs'),{create,valid}=require('./lib/fixed-loadouts.cjs');
const G=engine(),dir=process.env.OUT||'scratch/fixed',data=JSON.parse(fs.readFileSync(dir+'/inputs.json'));
const orig=fs.readFileSync(dir+'/joint.jsonl','utf8').trim().split('\n').map(JSON.parse).find(x=>x.i===3&&x.mask===19).P;
orig.inscriptions=[];
function test(slot,id,hold){
 const P=JSON.parse(JSON.stringify(orig)),j=+slot[1],f=slot[0]==='u'?'units':'relics';
 if(id)P[f][j]=id;
 if(!valid(G,3,P,8))return null;
 const {r}=create(G,3,8,4,P);r.ascension=5;
 const n=hold?50:8,s=JSON.stringify(r);let wins=0,time=0;
 for(let k=0;k<8;k++)for(let j=0;j<n;j++){
  const row=fight(G,JSON.parse(s),3,data.foes[8][3][k],91581+1009*(j+(hold?9050:8010)),2,99,false,891127+971*k+10177*j);
  wins+=row[0];time+=row[0]?row[1]:17;
 }
 return {slot,id,hold,wins,time,n:n*8,atk:r.roster.slice(-3).map(x=>x.atk)};
}
if(isMainThread){
 const path=dir+'/three.jsonl';fs.writeFileSync(path,'');
 for(const slot of ['u0','u1','r1']){
  const worker=new Worker(__filename);worker.on('message',rows=>{fs.appendFileSync(path,rows.map(x=>JSON.stringify(x)+'\n').join(''));console.log(slot,rows.length);worker.terminate()});worker.postMessage(slot);
 }
}else parentPort.on('message',slot=>{
 const t=profile(3).themes,unit=slot[0]==='u',pool=unit?G.D.getActiveShopHeroes(t):G.D.getActiveRelics(t);
 const rows=pool.filter(a=>unit?a.id!==orig.units[+slot[1]]:!orig.relics.includes(a.id)).map(a=>test(slot,a.id,false)).filter(Boolean).sort((a,b)=>b.wins-a.wins||a.time-b.time);
 for(const x of rows.slice(0,3))rows.push(test(slot,x.id,true));
 if(slot==='u0')rows.push(test(slot,null,true));
 parentPort.postMessage(rows);
});
