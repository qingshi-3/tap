// Paired late-game stress test. Run from the repository root, e.g.
// node sim/ascension-ring.cjs 16 1 > scratch/asc-study/ring.jsonl
'use strict';
const {Worker,isMainThread,parentPort}=require('node:worker_threads');
const {loadGame}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const assert=require('node:assert/strict');
const builds=[...require('./lib/endless-defense.cjs'),...require('./lib/endless-other.cjs')];
const [n='8',first='1',threads='6',mode='B']=process.argv.slice(2);
const ring='r_loop_ring',control='r_l2_engrave';
const stats={old:[[1,1.15,1.18,1.26,1.32,1.35],[1,1,1,1.10,1.10,1.15]],B:[[1,1.15,1.25,1.4,1.6,1.9],[1,1,1.05,1.1,1.15,1.25]]};
function fight(G,{p,seed,lv,version,has}){
 const {D,E,META}=G;
 G.reseed(seed*7919);
 const relics=p.relics.filter(k=>k!==ring).slice(0,4).concat(has?ring:control);
 assert.equal(new Set(relics).size,5);
 const th=p.id.split('_')[0];
 const themes=[...new Set([{shield:'frost',combo:'discard',summon:'summon'}[th]||th,'poison','frost','discard'])].slice(0,3);
 const sim=new SimRun(G,{heroId:p.hero,ascension:lv,themes,forceRelics:relics,_seed:seed});
 const [hp,dmg]=stats[version]||stats.B;
 if(version!=='ramp')sim.getAscension=level=>({...META.ASCENSIONS[level],hpMult:hp[level],dmgMult:dmg[level]});
 sim.startNewRun();sim.waveStats=[];
 const r=sim.run,ev=META.HERO_EVOLUTIONS[p.hero];
 r.heroEvolutions=[ev.w3,ev.w6.find(o=>o.route===p.route)];
 sim.refreshEffectiveHero();
 // Two basic cards kept to avoid an ideal eight-card deck.
 r.roster=[...p.deck,'st_guard','st_blade'].map((id,i)=>{
   const h=D.makeHeroInstance(id);if(p.seals[i])D.equipInscriptionOnHero(h,p.seals[i]);return h;
 });
 for(let k=0;k<5;k++)D.levelUpBaseCards(r.roster);
 r.slotMods={hand:[]};p.mods.forEach((id,i)=>{r.slotMods['slot'+(i+1)]=[id];r.slotLevels['slot'+(i+1)]=2});
 r.squadHp=r.squadMaxHp;r.chaptersCleared=5;r.gold=10;
 const rank=h=>r.roster.indexOf(h);
 const battle=[];
 for(let wave=6;wave<=8;wave++){
   r.wave=r.chapter=wave;r.stage='outpost';sim.skipOutpost();sim.phaseSeed(1);
   sim.startWaveBattle(wave,'boss');
   const b=sim.battle;
   let st='continue',steps=0;
   while(st==='continue'){
     assert(++steps<65);
     const hand=b.hand.filter(h=>h.uid!==b.disarmedUid).sort((a,b)=>rank(a)-rank(b));
     const spare=hand.slice(3).filter(h=>rank(h)>=5||h.isCurse);
     if(!b.discardSealed&&b.discardsLeft>0&&spare.length&&b.drawPile.length&&!b.roundUsedDiscard){
       st=sim.discard(spare.map(h=>h.uid));continue;
     }
     const skill=E.heroSkillInfo(b);
     if(skill?.enabled&&skill.kind==='starDice')E.heroSkillClick(b);
     const forms=[[0,1,2],[1,0,2],[0,2,1],[2,1,0],[0,1,3],[1,2,3]];
     if(p.id==='hand')forms.push([0],[1],[0,1]);
     let best=-Infinity,slots;
     for(const form of forms){
       const s=[0,1,2].map(i=>i===2&&b.slot3Locked?null:hand[form[i]]||null);
       if(!s.some(Boolean))continue;
       const fc=E.forecast(b,s,b.hand.filter(h=>!s.includes(h)));
       const score=(fc.willDirectKill?1e8:0)+(fc.survivesHit?1e6:0)+fc.directDmg+fc.poisonEndDmg-200*fc.incomingLost;
       if(score>best){best=score;slots=s}
     }
     assert(slots,p.id+' '+seed+' '+wave);
     st=sim.strike(slots);
   }
   battle.push([b.bossCfg.id,b.round,b.squadHp,sim.waveStat.won]);
   if(!sim.waveStat.won)break;
 }
 return {id:p.id,seed,lv,version,has,battle,win:battle.length===3&&battle[2][3]};
}
if(isMainThread){
 const q=[];
 for(let seed=+first;seed<+first + +n;seed++)for(const p of builds)for(const lv of [5,0,4,1,3,2])for(const version of mode==='ramp'?['ramp']:lv<2?['B']:['old','B'])for(const has of [false,true])q.push({seed,p,lv,version,has});
 for(let i=0;i<+threads;i++){
  const w=new Worker(__filename);
  const next=()=>q.length?w.postMessage(q.shift()):w.terminate();
  w.on('message',v=>{console.log(JSON.stringify(v));next()});next();
 }
}else{
 const G=loadGame({seed:1});
 parentPort.on('message',params=>{try{parentPort.postMessage(fight(G,params))}catch(e){console.error(params);throw e}});
}
