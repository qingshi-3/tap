// node sim/endless.cjs original 10 1 35 > scratch/endless/original.jsonl
'use strict';
const {loadGame}=require('./lib/loadGame'),{SimRun}=require('./lib/flow'),{HeuristicAI}=require('./lib/ai');
const rules=require('../js/endless'),assert=require('node:assert/strict');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const [key='original',N='5',start='1',cap='35',filter='.',mode='shop']=process.argv.slice(2);
const builds=[...require('./lib/endless-defense.cjs'),...require('./lib/endless-other.cjs')].filter(b=>new RegExp(filter).test(b.id));
function run(G,p,seed){
 const {D,E,META}=G;
 G.reseed(seed);
 const sim=new SimRun(G,{heroId:p.hero,themes:['poison','frost','discard'],forceRelics:p.relics});
 sim.startNewRun();sim.waveStats=[];
 const r=sim.run,ev=META.HERO_EVOLUTIONS[p.hero];
 r.heroEvolutions=[ev.w3,ev.w6.find(o=>o.route===p.route)];
 assert(r.heroEvolutions.every(Boolean));
 sim.refreshEffectiveHero();
 assert.equal(p.deck.length,8);assert.equal(r.relics.length,5);
 r.roster=p.deck.map((id,i)=>{
   assert(D.ALL_HERO_MAP[id],id);
   const h=D.makeHeroInstance(id),ins=p.seals[i];
   if(ins){D.equipInscriptionOnHero(h,ins);assert(h.soulSeal===ins||h.weaponRune===ins,ins)}
   return h;
 });
 for(let k=0;k<7;k++)D.levelUpBaseCards(r.roster);
 r.slotMods={hand:[]};
 p.mods.forEach((id,i)=>{assert(D.SLOT_MOD_MAP[id],id);r.slotMods['slot'+(i+1)]=[id];r.slotLevels['slot'+(i+1)]=2});
 r.squadHp=r.squadMaxHp;r.gold=10;
 const ai=new HeuristicAI({topK:3,discardSamples:1});
 const battles=[];
 // Use authentic wave 8 engine, avoiding the legacy chapter>8 multiplier.
 const mapSeed=Math.imul(seed,2654435761)>>>0;
 for(let f=1;f<=+cap;f++){
   G.reseed(mapSeed+f*1399);
   const cfg=rules.encounter(D,mapSeed,f,key);
   sim.D={...D,getStageEncounter:()=>cfg};
   if(mode!=='fixed'&&f%2===1){
     const slot='slot'+(1+Math.floor((f-1)/2)%3);
     const cost=D.getSlotUpgradeCost(slot,r.slotLevels[slot]);
     if(r.gold>=cost){r.gold-=cost;r.slotMods[slot].push(D.rollSlotMod(slot).id);r.slotLevels[slot]++}
   }
   G.reseed(mapSeed+f*7919);
   sim.startWaveBattle(8,'boss');
   const b=sim.battle;
   let st='continue',steps=0,poison=0,shield=0;
   while(st==='continue'){
     assert(++steps<65);
     const act=ai.chooseBattleAction(sim);
     if(act.type==='discard')st=sim.discard(act.uids);
     else{
       if(act.skillOpt)Object.assign(b,act.skillOpt);
       st=sim.strike(act.slots);
     }
     poison=Math.max(poison,b.bossPoison||0);shield=Math.max(shield,b.squadShield||0);
   }
   const w=sim.waveStat;
   assert(Number.isFinite(b.bossHp)&&Number.isFinite(b.squadHp));
   battles.push({f,id:cfg.id,hp:cfg.maxHp,left:b.bossHp,hpIn:w.hpStart,hpOut:b.squadHp,round:b.round,blocked:w.shieldBlocked,poison,shield,win:w.won});
   if(!w.won)break;
   E.onHeroBattleWon(b,r);
   if(r.carryPoison){
     if(mode==='quarter')r.carryPoison=Math.floor(r.carryPoison/2);
     if(mode==='cap80')r.carryPoison=Math.min(80,r.carryPoison);
     if(mode==='cap')r.carryPoison=Math.min(200,r.carryPoison);
     if(mode==='soft')r.carryPoison=Math.min(200,r.carryPoison)+Math.floor(Math.max(0,r.carryPoison-200)*0.2);
   }
 }
 return {id:p.id,name:p.name,seed,key,mode,cleared:battles.filter(x=>x.win).length,battles};
}
if(isMainThread){
 const todo=[];
 for(let i=0;i<+N;i++)for(const p of builds)todo.push({p,seed:+start+i});
 assert(todo.length);
 for(let i=0;i<Math.min(8,todo.length);i++){
   const w=new Worker(__filename,{argv:process.argv.slice(2)});
   const next=()=>todo.length?w.postMessage(todo.shift()):w.terminate();
   w.on('message',v=>{console.log(JSON.stringify(v));next()});next();
 }
}else{
 const G=loadGame({seed:1});
 parentPort.on('message',({p,seed})=>{try{parentPort.postMessage(run(G,p,seed))}catch(e){console.error(p.id,seed);throw e}});
}
