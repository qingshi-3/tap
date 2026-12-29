'use strict';
// Paired chapter 6–8 comparison. Keep the actual outpost/boss sequence; no post-5 purchases.
const {loadGame}=require('./lib/loadGame'),{SimRun}=require('./lib/flow'),{HeuristicAI}=require('./lib/ai');
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const assert=require('node:assert/strict');
const presets=require('./lib/endless-defense.cjs');
function run(G,{seed,route,skip,power}){
 const {D,META}=G;
 assert.equal(META.heroEvoStageAfter('hero_07',5),3);
 const deck=presets[power==='temper'?1:0];
 G.reseed(seed);
 const sim=new SimRun(G,{heroId:'hero_07',themes:['poison','frost','discard'],forceRelics:deck.relics.slice(0,power==='lean'?2:5)});
 sim.startNewRun();sim.waveStats=[];
 const r=sim.run,ev=META.HERO_EVOLUTIONS.hero_07;
 r.heroEvolutions=[ev.w3,...ev.w6.filter(o=>o.route===(route==='cap'||route==='cap80'||route==='soft'||route==='quarter'?'A':route))];
 sim.refreshEffectiveHero();
 r.roster=deck.deck.map((id,i)=>{
   if(power==='lean')id=({t_poi_lord:'st_blade',u_poi_venomlord:'st_scout',u_poi_burst:'st_guard'})[id]||id;
   const h=D.makeHeroInstance(id);
   if(deck.seals[i]&&(power!=='lean'||i<2))D.equipInscriptionOnHero(h,deck.seals[i]);
   return h;
 });
 for(let i=0;i<5;i++)D.levelUpBaseCards(r.roster);
 r.slotMods={hand:[]};
 deck.mods.forEach((id,i)=>{r.slotMods['slot'+(i+1)]=[id];r.slotLevels['slot'+(i+1)]=2});
 r.squadHp=r.squadMaxHp;r.chaptersCleared=5;r.gold=10;
 const battles=[];
 for(let wave=6;wave<=8;wave++){
   r.wave=r.chapter=wave;r.stage='outpost';
   if(skip)sim.skipOutpost();
   for(const stage of (skip?['boss']:['outpost','boss'])){
     G.reseed(seed*65537+wave*2+(stage==='boss'?1:0));
     if (r.carryPoison) {
       if(route==='cap80')r.carryPoison=Math.min(80,r.carryPoison);
     if(route==='cap')r.carryPoison=Math.min(200,r.carryPoison);
       if(route==='quarter')r.carryPoison=Math.floor(r.carryPoison/2);
       if(route==='soft')r.carryPoison=Math.min(200,r.carryPoison)+Math.floor(Math.max(0,r.carryPoison-200)*0.2);
     }
     sim.startWaveBattle(wave,stage);
     const ai=new HeuristicAI({topK:3,discardSamples:1}),b=sim.battle;
     let st='continue',steps=0,opening=b.bossPoison;
     if(stage==='boss'&&!skip)assert.equal(opening,8);
     while(st==='continue'){
       assert(++steps<65);
       const act=ai.chooseBattleAction(sim);
       if(act.type==='discard')st=sim.discard(act.uids);
       else{if(act.skillOpt)Object.assign(b,act.skillOpt);st=sim.strike(act.slots)}
     }
     const w=sim.waveStat;
     battles.push({wave,stage,id:b.bossCfg.id,opening,poison:b.bossPoison,hpIn:w.hpStart,hpOut:b.squadHp,round:b.round,win:w.won});
     if(!w.won)return {seed,route,skip,power,battles,win:false};
   }
 }
 return {seed,route,skip,power,battles,win:true};
}
if(isMainThread){
 const queue=[];
 for(let seed=1;seed<=Number(process.argv[2]||8);seed++)for(const power of (process.argv[3]||'carry,lean,temper').split(','))for(const skip of (process.argv[4]?[true]:[true,false]))for(const route of (process.argv[4]||'A,B,off').split(','))queue.push({seed,power,skip,route});
 for(let i=0;i<6;i++){
   const w=new Worker(__filename);
   const next=()=>queue.length?w.postMessage(queue.shift()):w.terminate();
   w.on('message',v=>{console.log(JSON.stringify(v));next()});next();
 }
}else{
 const G=loadGame({seed:1});
 parentPort.on('message',params=>parentPort.postMessage(run(G,params)));
}
