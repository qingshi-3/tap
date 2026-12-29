'use strict';
// Retest high-performing reduced cores with no inscriptions and new prior growth.
const fs=require('node:fs'),assert=require('node:assert/strict');
const {engine,fight}=require('./lib/fixed-combat.cjs'),{create,valid}=require('./lib/fixed-loadouts.cjs');
const G=engine(),dir=process.env.OUT||'scratch/fixed',data=JSON.parse(fs.readFileSync(dir+'/inputs.json'));
const masks=fs.readFileSync(dir+'/joint.jsonl','utf8').trim().split('\n').map(JSON.parse),cand=masks.filter(x=>x.hold);
const rows=[];
for(let i=0;i<11;i++){
 const group=cand.filter(a=>a.i===i).sort((a,b)=>a.kept-b.kept);
 const best=group.find(a=>a.wins>=340);
 const targets=group.filter(x=>x.kept===8||x===best);
 if([0,3].includes(i))for(const q of masks.filter(a=>a.i===i&&!a.hold&&a.kept===3&&(a.mask&best.mask)===a.mask))targets.push(q);
 for(const a of targets){
  const P=JSON.parse(JSON.stringify(a.P));P.inscriptions=[];
  assert(valid(G,i,P,8));const {r,cost}=create(G,i,8,4,P);
  r.ascension=5;
  const state=JSON.stringify(r);let wins=0,time=0;
  for(let k=0;k<8;k++)for(let j=0;j<50;j++){
   const id=j+4700;
   const row=fight(G,JSON.parse(state),i,data.foes[8][i][k],90211+1009*id,2,99,false,518047+971*k+10177*(id%8));
   wins+=row[0];time+=row[0]?row[1]:17;
  }
  rows.push({i,kept:a.kept,mask:a.mask,cost,atk:r.roster.slice(-3).map(h=>h.atk),before:a.hold?a.wins:null,keep:[...a.P.units,...a.P.relics].filter((_,k)=>a.mask&(1<<k)),wins,n:400,time});
 }
}
fs.writeFileSync(dir+'/plain.jsonl',rows.map(x=>JSON.stringify(x)+'\n').join(''));
