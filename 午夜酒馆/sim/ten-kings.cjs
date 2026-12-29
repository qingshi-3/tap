// node sim/ten-kings.cjs kings 5 1 10 > scratch/explore/kings.jsonl
'use strict';
const {loadGame}=require('./lib/loadGame'),{SimRun}=require('./lib/flow'),{HeuristicAI}=require('./lib/ai');
const rules=require('../js/tenKings'),assert=require('node:assert/strict');
const {Worker,isMainThread,workerData,parentPort}=require('node:worker_threads');
const [key='kings',N='5',start='1',cap='10',filter='.',mode='fixed']=process.argv.slice(2);
const builds=[...require('./lib/endless-defense.cjs'),...require('./lib/endless-other.cjs')].filter(b=>new RegExp(filter).test(b.id));
function run(G,p,seed){
 const {D,E,META}=G;
 G.reseed(seed);
 const sim=new SimRun(G,{heroId:p.hero,themes:['poison','frost','discard'],forceRelics:p.relics});
 sim.startNewRun();sim.waveStats=[];
 // Match the locked challenge: never run SimRun's normal gold, relic or level grants.
 sim.finishBattle=function(won){
   const w=this.waveStat,b=this.battle;
   Object.assign(w,{won,hpEnd:b.squadHp,rounds:b.round});
   return won?'cleared':'loss';
 };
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
 const ai=new HeuristicAI({topK:mode==='deep'?12:3,discardSamples:mode==='deep'?3:1});
 const battles=[];
 // Use authentic wave 8 engine, avoiding the legacy chapter>8 multiplier.
 const mapSeed=Math.imul(seed,2654435761)>>>0;
 let state=mapSeed;
 rules.init(D,r,()=>{
   state=(Math.imul(state,1664525)+1013904223)>>>0;
   return state/4294967296;
 });
 for(let f=1;f<=Math.min(10,+cap);f++){
   G.reseed(mapSeed+f*1399);
   const cfg=rules.encounter(D,r.kings);
   sim.D={...D,getStageEncounter:()=>cfg};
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
   if(f<10)rules.advance(D,E,r,b);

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
