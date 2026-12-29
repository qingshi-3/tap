'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{Worker,isMainThread,parentPort}=require('node:worker_threads');
const {engine,spec,profile,bosses,fight}=require('./lib/fixed-combat.cjs'),{loadouts}=require('./lib/fixed-loadouts.cjs');
const dir=process.env.OUT||'scratch/fixed',G=engine();
const block=process.env.BLOCK||'matrix',dest=dir+'/'+block+'.jsonl';
const size=Number(process.env.N||0);
const clone=x=>JSON.parse(JSON.stringify(x));
const key=o=>[o.i,o.w,o.t,o.v].join('_');
if(isMainThread){
 fs.mkdirSync(dir,{recursive:true});
 const snapshots={},foes={};let jobs=[];
 for(const w of [6,8,3]){
  foes[w]=[];
  for(let i=0;i<11;i++){
   foes[w][i]=bosses(G,w,i);assert.equal(foes[w][i].length,8);
   const group=loadouts(G,i,w,w!==3);
   for(const x of group){
    const z=key(x);snapshots[z]=x;
    if(block==='matrix'&&x.v!=='base'||block==='swap'&&(x.t!==4||w===3)||block==='ai'&&(x.v!=='base'||x.t<2||w===3))continue;
    const n=size||(block==='matrix'?(w===6?100:32):block==='ai'?5:20);
    const modes=block==='matrix'?[0,1,2]:block==='ai'?[3]:[2];
    for(const lv of [5,0])for(let k=0;k<8;k++)jobs.push({z,lv,k,n,modes});
   }
  }
 }
 if(block==='matrix')fs.writeFileSync(dir+'/inputs.json',JSON.stringify({snapshots,foes,spec}));
 const inputs=JSON.parse(fs.readFileSync(dir+'/inputs.json'));
 assert.deepEqual(inputs.snapshots,clone(snapshots));assert.deepEqual(inputs.foes,clone(foes));
 const total=jobs.reduce((a,j)=>a+j.n*j.modes.length,0);let count=0,at=0;
 const start=Date.now();console.log({block,total,jobs:jobs.length});fs.writeFileSync(dest,'');
 for(let i=0;i<Number(process.env.JOBS||8);i++){
  const worker=new Worker(__filename);
  function next(){let j=jobs[at++];if(j)worker.postMessage({...j,x:inputs.snapshots[j.z],cfg:inputs.foes[snapshots[j.z].w][snapshots[j.z].i][j.k]});else worker.terminate()}
  worker.on('message',rows=>{
   fs.appendFileSync(dest,rows.map(x=>JSON.stringify(x)+'\n').join(''));
   const last=count;count+=rows.reduce((a,x)=>a+x.data.length,0);
   if(Math.floor(count/10000)>Math.floor(last/10000)||count===total||last===0)console.log(count,((Date.now()-start)/1000).toFixed(1));
   next();
  });next();
 }
}else{
 parentPort.on('message',({x,z,k,lv,n,modes,cfg})=>{
  x.r.ascension=lv;
  const frozen=JSON.stringify(x.r);
  const rows=modes.map(mode=>{
   const data=[];
   for(let j=0;j<n;j++){
    const seed=90211+1009*j;
    const proc=517904+971*k+317*x.w;
    const result=fight(G,JSON.parse(frozen),x.i,cfg,seed,mode,99,false,proc);
    if(j===0&&mode===2&&x.v==='base')assert.deepEqual(result,fight(G,JSON.parse(frozen),x.i,cfg,seed,mode,99,false,proc));
    data.push(result.slice(0,7));
   }
   return {z,k,lv,mode,data};
  });assert.equal(JSON.stringify(x.r),frozen);parentPort.postMessage(rows);
 });
}
