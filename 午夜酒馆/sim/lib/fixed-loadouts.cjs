'use strict';
const {profile,spec,fight}=require('./fixed-combat.cjs'),{SimRun}=require('./flow'),assert=require('node:assert/strict');
const clone=x=>JSON.parse(JSON.stringify(x));
const weapons=['w_poison','w_iron','w_frost','w_hone','w_glass','w_glass','w_blood','w_lucky','w_glass','w_frost','w_iron'];
const seals=['s_double','s_double','s_double','s_tactic','s_double','s_double','s_double','s_double','s_double','s_double','s_double'];
const weakU=['u_core_peddler','u_core_squire','u_hnd_purse','u_core_archer','u_dic_luckycat'];
const weakR=['r_vuln_mult','r_retrig_scale','r_finisher_mask','r_core_crown','r_combo_mult','r_gold_chip','r_wave_scale','r_spend_scale','r_first_encore','r_loop_ring','r_ghost_invite'];
function plan(G,i,w,t){
 const c=spec[i],p=profile(i),D=G.D;
 const u=weakU.filter(id=>!c.units.includes(id)),r=weakR.filter(id=>!c.relics.includes(id)&&D.getActiveRelics(p.themes).some(x=>x.id===id));
 const U=[0,1,2,3,3][t],R=(w===3?[0,0,1,1,2]:[0,1,2,3,5])[t],count=w===3?2:5;
 const units=c.units.slice(0,U).concat(u.slice(0,3-U));
 const relics=c.relics.slice(0,R).concat(r.slice(0,5-R)).slice(0,count);
 const inscriptions=w===3?[]:[[0,weapons[i]],[0,seals[i]],[1,i===4?'s_temper':'s_frenzy'],[2,'w_hone']];
 if(w===8)inscriptions.push([1,'w_vuln'],[2,i===8?'s_tactic':'s_double']);
 if(i===8&&w>=6){inscriptions[2]=[1,'s_tactic'];if(w===8)inscriptions.splice(4,1)}
 if(t===0)inscriptions.length=0;
 if(t===1)inscriptions.length=Math.min(1,inscriptions.length);
 if(t===2)inscriptions.length=Math.min(2,inscriptions.length);
 // Second-layer relics must be unlocked before buying them. Use an explicitly recorded substitute otherwise.
 const roster=D.createStarterRoster(p.themes).concat(units.map(x=>D.makeHeroInstance(x))),held=[];
 for(let j=0;j<relics.length;j++){
  if(!D.getActiveRelics(p.themes,{roster,relics:held}).some(x=>x.id===relics[j])){
   if(t===4)throw Error('gated '+i+' '+relics[j]);
   relics[j]=weakR.find(x=>!relics.includes(x));
  }
  held.push(D.makeRelicInstance(D.RELICS.find(x=>x.id===relics[j])));
 }
 return {units,relics,inscriptions};
}
function create(G,i,w,t,plan,depth=3){
 const {units,relics,inscriptions}=plan,{D,E,META:M}=G,p=profile(i);
 G.reseed(3500+i);const sim=new SimRun(G,{...p,ads:false,ascension:0,newBossRules:true});sim.startNewRun();
 const r=sim.run;let cost=0;
 const spend=n=>{cost+=n;E.onShopSpend(r.relics,r.roster,n)};
 r.rainLevel=0;
 // Only sample permanent growth. Prior probes never select or filter survivors.
 const earned=[];
 for(let k=1;k<=w*2-1;k++){
  const ch=Math.ceil(k/2),post=k%2===1;
  r.wave=r.chapter=ch;r.stage=post?'outpost':'boss';r.squadHp=Math.round(.8*r.squadMaxHp);r.gold=i===8?12:6;
  const tmp=clone(r);
  fight(G,tmp,i,D.getStageEncounter(ch,r.stage,r.encounterSeq),6107+k*819+i,k>5?2:1,depth);
  for(let j=0;j<r.roster.length;j++){
   let h=r.roster[j],m=tmp.roster[j];assert.equal(h.id,m.id);h.atk=m.atk;h.fx=m.fx;
  }
  r.relics.forEach((a,j)=>a.state=tmp.relics[j].state);
  E.onWaveClear(r.relics,{isOutpost:post,chapter:ch,wave:ch,heroPassive:r.hero},r.roster);
  if(!post){
   D.levelUpBaseCards(r.roster);r.chaptersCleared++;
   const step=M.heroEvoStageAfter(p.heroId,ch);
   if(step)sim.heroEvolutionStep(step,{chooseEvolution(s,opts){const x=opts.find(o=>o.kind==='exclusive'&&(!o.route||o.route===p.route));assert(x);return x}});
  }
  if([1,3,5].includes(k)){
   const id=units[(k-1)/2];assert(D.getActiveShopHeroes(r.activeThemes).some(x=>x.id===id));
   spend(4);r.roster.push(D.makeHeroInstance(id));
  }
  const rs=w===3?[3,5]:[3,5,7,9,11],j=rs.indexOf(k);
  if(j>=0){
   const x=D.RELICS.find(a=>a.id===relics[j]);spend(x.cost);r.relics.push(D.makeRelicInstance(x));
  }
  const ix=[4,6,8,10,12,14].indexOf(k);
  if(ix>=0&&inscriptions[ix]){
   const [slot,id]=inscriptions[ix];assert(D.isInscriptionUsable(id,[r.roster[8+slot]]),[i,id,slot]);spend(4);D.equipInscriptionOnHero(r.roster[8+slot],id);
  }
  if(i===8&&[6,10,14].includes(k)){spend(E.rainInvestment(r.rainLevel).cost);r.rainLevel++}
  earned.push(cost);
 }
 // Two banish scrolls on late-game focused decks. Preserve minimum 8.
 if(w===8&&t>=3){for(let k=0;k<2;k++){spend(4);r.roster.splice(r.roster.findIndex(h=>h.id==='st_blade'),1)}}
 r.wave=r.chapter=w;r.stage='boss';r.gold=i===8&&w>3?12:6;
 sim.refreshEffectiveHero();r.squadHp=Math.round(.8*r.squadMaxHp);
 delete r.encounterSeq;
 for(const h of [...r.roster,...r.relics]){
  const state=h.fx||h.state;
  for(const k of Object.keys(state||{}))if(k.startsWith('@'))delete state[k];
 }
 r.roster.forEach((x,j)=>x.uid='hero'+j);r.relics.forEach((x,j)=>x.uid='art'+j);
 return {r,cost,earned};
}
function valid(G,i,P,w){
 const {D}=G,p=profile(i),roster=D.createStarterRoster(p.themes).concat(P.units.map(id=>D.makeHeroInstance(id))),relics=[];
 for(const [j,id] of P.inscriptions)if(!D.isInscriptionUsable(id,[roster[8+j]]))return false;
 if(w===8)roster.splice(0,2);
 for(const [index,id] of P.relics.entries()){
  const prev=P.inscriptions[index-1];
  if(prev)D.equipInscriptionOnHero(roster[roster.length-3+prev[0]],prev[1]);
  const tpl=D.getActiveRelics(p.themes,{roster,relics}).find(x=>x.id===id);if(!tpl)return false;
  relics.push(D.makeRelicInstance(tpl));
 }
 return true;
}
function loadouts(G,i,w,swaps=true){
 const c=spec[i],out=[];
 for(let t=0;t<=4;t++){
  const P=plan(G,i,w,t),x=create(G,i,w,t,P);
  out.push({i,w,t,v:'base',P,...x});
 }
 if(!swaps)return out;
 const base=out[4];
 function variant(v,changes){
  const P=clone(base.P);
  for(const [type,j,id]of changes)P[type][j]=id;
  if(!valid(G,i,P,w))return false;
  const fresh=create(G,i,w,4,P),r=clone(base.r);
  for(const [type,j]of changes){
   if(type==='units'){const pos=r.roster.length-3+j;r.roster[pos]=fresh.r.roster[pos]}
   else r.relics[j]=fresh.r.relics[j];
  }
  out.push({i,w,t:4,v,changes,P,r,cost:fresh.cost});return true;
 }
 for(const [type,a] of [['units',c.uAlt],['relics',c.rAlt]]){
  for(let j=0;j<base.P[type].length;j++){
   const opts=[...new Set([...a[j],...(type==='units'?weakU:weakR)])].filter(id=>!base.P[type].includes(id));
   let m=0;
   for(const id of opts){
    if(variant(type[0]+j+'-'+m,[[type,j,id]]))m++;
    if(m===2)break;
   }
   assert.equal(m,2,'replacements '+i+' '+type+j);
  }
 }
 for(const [a,b]of [['u0','r0'],['u0','u1'],['r0','r1'],['u1','r1']]){
  const get=x=>out.find(y=>y.v===x+'-0').changes[0];
  if(get(a)[2]!==get(b)[2])variant(a+'+'+b,[get(a),get(b)]);
 }
 return out;
}
module.exports={loadouts,valid,create};
