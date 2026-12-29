'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {engine,fight}=require('./lib/fixed-combat.cjs'),{create}=require('./lib/fixed-loadouts.cjs');
const G=engine(),dir=process.env.OUT||'scratch/fixed',data=JSON.parse(fs.readFileSync(dir+'/inputs.json'));
const x=data.snapshots['2_8_4_base'],rows=[];
for(const id of ['u_frz_queen','c_shadow_follow'])for(const seal of [true,false])for(const late of [true,false]){
 const p=JSON.parse(JSON.stringify(x.P));p.units[1]=id;
 if(!seal)p.inscriptions=p.inscriptions.map(([j,s])=>[j,s==='s_frenzy'?'s_tactic':s]);
 const state=JSON.parse(JSON.stringify(x.r));state.ascension=5;
 const h=late?G.D.makeHeroInstance(id,{weaponRune:'w_vuln',soulSeal:seal?'s_frenzy':'s_tactic'}):create(G,2,8,4,p).r.roster[7];
 h.uid='hero7';state.roster[7]=h;const frozen=JSON.stringify(state);
 const scores=[];
 for(let k=0;k<8;k++){
  let wins=0,time=0;
  for(let j=0;j<40;j++){
   const row=fight(G,JSON.parse(frozen),2,data.foes[8][2][k],8017337+997*j,2,99,false,1112053+593*k+10027*j);
   wins+=row[0];time+=row[0]?row[1]:17;
  }
  scores.push([wins,time]);
 }
 const wins=scores.reduce((s,x)=>s+x[0],0);
 rows.push({id,seal,late,atk:h.atk,wins,n:320,scores});console.log(id,seal,late,h.atk,wins);
 if(!late&&seal&&id==='u_frz_queen')assert.equal(wins,28);
}
fs.writeFileSync(dir+'/blade.jsonl',rows.map(x=>JSON.stringify(x)+'\n').join(''));
