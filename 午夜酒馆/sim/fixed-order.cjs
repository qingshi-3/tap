'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict'),{engine,fight}=require('./lib/fixed-combat.cjs'),G=engine();
const dir=process.env.OUT||'scratch/fixed',inputs=JSON.parse(fs.readFileSync(dir+'/inputs.json'));
const raw=fs.readFileSync(dir+'/matrix.jsonl','utf8').trim().split('\n').map(JSON.parse);
fs.writeFileSync(dir+'/order.jsonl','');
for(let i of [2,5,6,8,10])for(let w of [8,6]){
 const z=i+'_'+w+'_4_base',x=inputs.snapshots[z];x.r.ascension=5;
 const ref=raw.filter(y=>y.mode===2&&y.z===z&&y.lv===5).sort((a,b)=>a.k-b.k);
 const frozen=JSON.stringify(x.r);
 for(const order of ['012','021','102','120','201','210']){
  let wins=0,turns=0;
  for(let k=0;k<8;k++)for(let j=0;j<32;j++){
   const row=fight(G,JSON.parse(frozen),i,inputs.foes[w][i][k],90211+1009*j,2,99,false,517904+971*k+317*w,[...order].map(Number));
   if(order===(i===5?'201':'012'))assert.deepEqual(row.slice(0,7),ref[k].data[j]);
   wins+=row[0];turns+=row[0]?row[1]:17;
  }
  fs.appendFileSync(dir+'/order.jsonl',JSON.stringify({i,w,order,wins,turns,n:256})+'\n');
 }
}
