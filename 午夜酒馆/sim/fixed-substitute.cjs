'use strict';
// Screen the entire unlocked single-slot pool. Freeze other participants, growth, wallet and boss.
// Rerank on independent hands, with multiple skill seeds and the same draw/skill pairs per arm.
const fs=require('node:fs'),assert=require('node:assert/strict'),{Worker,isMainThread,parentPort}=require('node:worker_threads');
const {engine,profile,fight}=require('./lib/fixed-combat.cjs'),{create,valid}=require('./lib/fixed-loadouts.cjs');
const dir=process.env.OUT||'scratch/fixed',G=engine(),{D}=G,clone=x=>JSON.parse(JSON.stringify(x));
const data=JSON.parse(fs.readFileSync(dir+'/inputs.json')),base=i=>data.snapshots[i+'_8_4_base'];
const field={u:'units',r:'relics',m:'inscriptions'};
function apply(P,changes){
 const p=clone(P);
 for(const [slot,id]of changes){
  const j=Number(slot[1]);
  if(slot[0]==='m')p.inscriptions[j][1]=id;else p[field[slot[0]]][j]=id;
 }
 return p;
}
function candidates(i){
 const t=profile(i).themes,P=base(i).P,out=[{i,changes:[],label:'base'}];
 for(const [prefix,name] of Object.entries(field)){
  P[name].forEach((x,j)=>{
   const slot=prefix+j;
   const pool=prefix==='u'?D.getActiveShopHeroes(t):prefix==='r'?D.getActiveRelics(t):D.INSCRIPTIONS.filter(y=>!y.legacy&&y.slot===D.getInscription(x[1]).slot);
   for(const alt of pool){
    if(alt.id===(prefix==='m'?x[1]:x)||prefix==='r'&&P.relics.includes(alt.id))continue;
    const changes=[[slot,alt.id]],p=apply(P,changes);
    if(valid(G,i,p,8))out.push({i,changes,label:slot+'-'+alt.id});
   }
  });
 }
 return out;
}
function swap(i,changes){
 const {r,P}=base(i);
 const q=apply(P,changes);
 assert(valid(G,i,q,8));const y=create(G,i,8,4,q),state=clone(r);
 for(const [slot]of changes){
  const j=Number(slot[1]),idx=slot[0]==='m'?P.inscriptions[j][0]:j;
  if(slot[0]==='r')state.relics[j]=y.r.relics[j];
  else state.roster[idx+6]=y.r.roster[idx+6];
 }
 for(const [j,h]of state.roster.slice(-3).entries())assert(h.id===q.units[j]);
 return {state,cost:y.cost};
}
function test({i,changes,label},hold){
 const {state,cost}=changes.length?swap(i,changes):{state:base(i).r,cost:base(i).cost};
 state.ascension=5;
 const frozen=JSON.stringify(state),out=[];
 for(let k=0;k<8;k++){
  const cfg=data.foes[8][i][k],record=[];
  for(let j=0;j<(hold?32:6);j++){
   const index=(hold?2000:500)+j;
   const result=fight(G,JSON.parse(frozen),i,cfg,90211+1009*index,2,99,false,517904+971*k+317*8+10177*(index%8));
   record.push(result.slice(0,5));
  }
  out.push(record);
 }
 const all=out.flat(),wins=all.filter(x=>x[0]).length,turns=all.reduce((a,x)=>a+(x[0]?x[1]:17),0);
 return {i,label,changes,cost,wins,turns,n:all.length,out};
}
function holdout(rows){
 const jobs=[];
 for(let i=0;i<11;i++){
  const sub=rows.filter(x=>x.i===i);
  jobs.push({i,changes:[],label:'base'});
  const best=[];
  for(const slot of new Set(sub.flatMap(x=>x.changes.map(c=>c[0])))){
   const ranked=sub.filter(x=>x.changes[0]?.[0]===slot).sort((a,b)=>b.wins-a.wins||a.turns-b.turns||a.label.localeCompare(b.label));
   if(slot[0]!=='m')best.push(ranked[0].changes[0]);
   for(const {label,changes}of ranked.slice(0,2))jobs.push({i,label,changes});
  }
  assert.equal(best.length,8);
  for(const [j,a] of best.entries())for(const b of best.slice(j+1)){
   const changes=[a,b],p=apply(base(i).P,changes);
   if(new Set(p.relics).size<5||!valid(G,i,p,8))continue;
   jobs.push({i,changes,label:a[0]+'+'+b[0]});
  }
 }
 return jobs;
}
if(!isMainThread)parentPort.on('message',({job,hold})=>parentPort.postMessage(test(job,hold)));
else{
 const workers=Array.from({length:+(process.env.JOBS||6)},()=>new Worker(__filename));
 function run(jobs,hold){
  const start=Date.now(),file=dir+(hold?'/confirm.jsonl':'/screen.jsonl'),rows=[];
  // Allow verified continuation of the same fixed benchmark, e.g. after adding shop entries.
  if(process.env.RESUME && fs.existsSync(file)){
   const signature=({i,changes,label})=>JSON.stringify([i,changes,label]);
   const known=new Map(fs.readFileSync(file,'utf8').trim().split('\n').filter(Boolean).map(r=>{const obj=JSON.parse(r);return [signature(obj),obj]}));
   jobs=jobs.filter(j=>{const prev=known.get(signature(j));if(prev)rows.push(prev);return !prev});
  }
  let a=0; const total=jobs.length+rows.length;
  console.log(file,total,'remaining',jobs.length);fs.writeFileSync(file,rows.map(r=>JSON.stringify(r)+'\n').join(''));
  if(!jobs.length)return Promise.resolve(rows);
  return new Promise(resolve=>{
   for(const worker of workers){
    worker.removeAllListeners('message');
    function next(){if(a<jobs.length)worker.postMessage({job:jobs[a++],hold})}
    worker.on('message',r=>{
     rows.push(r);fs.appendFileSync(file,JSON.stringify(r)+'\n');
     if(rows.length%100===0||rows.length===total)console.log(rows.length,(Date.now()-start)/1000);
     if(rows.length===total)resolve(rows);else next();
    });next();
   }
  });
 }
 (async()=>{
  const rows=await run(Array.from({length:11},(_,i)=>candidates(i)).flat(),false);
  await run(holdout(rows),true);
  workers.forEach(w=>w.terminate());
 })();
}
