// Offline independent encounters, no SimRun.play and no saves.
// node sim/stage-probe.cjs [replicates per band] [output directory]
'use strict';
const fs=require('node:fs'),path=require('node:path'),assert=require('node:assert/strict');
const {isMainThread,Worker,workerData,parentPort}=require('node:worker_threads');
const {loadGame,mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow'),{HeuristicAI}=require('./lib/ai');
const {profiles,inventory}=require('./lib/stage-builds.cjs'),{install,configure,eliteNames}=require('./lib/stage-elite.cjs');
const n=+(workerData?.n||process.argv[2]||10),out=process.argv[3]||'scratch/stage-probe';
const chapters=(process.env.CHAPTERS||'2,3,4,5,6,7,8').split(',').map(Number);
const levels=(process.env.LEVELS||'0,5').split(',').map(Number);
const samples=+(process.env.SAMPLES||80);
const hp=+(process.env.HP||80);
const groups=['偏缺','常规','顺手'];
const bands=[.15,.50,.85];
const base=20261220;
function describe(G,obj){
 const r=obj.run,m=obj.snapshots.at(-1);
 return {...m,team:profiles[m.profile].name,hero:r.hero.name,evo:r.heroEvolutions.map(x=>x.name),draft:obj.draft,log:obj.log,
  cards:r.roster.map(x=>x.shortName),units:r.roster.filter(x=>x.kind!=='starter').map(x=>x.shortName),
  relicNames:r.relics.map(x=>x.shortName),mods:r.slotMods,rain:r.rainLevel,
  marks:r.roster.filter(h=>h.weaponRune||h.soulSeal).map(h=>[h.shortName,h.weaponRune,h.soulSeal].filter(Boolean).join('/')),keyNames:m.cores.map(id=>(G.D.ALL_HERO_MAP[id]||G.D.RELICS.find(r=>r.id===id)).shortName)};
}
function select(G,i,lv){
 const pool=Array.from({length:samples},(_,j)=>inventory(G,i,lv,base+10000*i+j).snapshots);
 const picks=[];
 for(const wave of chapters){
  const order=pool.map(ss=>ss[2*wave-2]).sort((a,b)=>a.score-b.score||a.seed-b.seed);
  for(const [g,q] of bands.entries()) for(let rep=0;rep<(g===1?2*n:n);rep++){
   const index=Math.floor(q*order.length)+ (g===1 && rep>=n ? (rep-n<n/2 ? rep-2*n : rep-n) : rep-Math.floor(n/2));
   if(process.env.GROWTH && g!==1)continue;
   const m=order[index];assert(m);picks.push({...m,g:groups[g],rep,rank:index+1});
  }
 }
 return picks;
}
function run(G,t){
 const {profile:i,lv,wave:w,seed,g,rep}=t,p=profiles[i],{D}=G;
 const pre=inventory(G,i,lv,seed,w,true),post=inventory(G,i,lv,seed,w,false);
 assert.equal(pre.log.length,2*w-2);assert.equal(post.log.length,2*w-1);
 assert.deepEqual(pre.log,post.log.slice(0,-1)); assert.equal(t.spent,pre.snapshots.at(-1).spent);
 if(process.env.GROWTH){for(const snap of [pre,post])require("./lib/stage-growth.cjs").project(snap)}
 const band=w<4?0:w<7?1:2,rows=[];
 const pairSeed=base+1000000*w+10000*i+57*rep;
 const seq=D.rollEncounterSeq(8,mulberry32(pairSeed+99),{themes:p.themes});
 const idx=D.OUTPOST_POOL.findIndex(x=>x.id===seq.outpost[w-1]);
 const basic=D.getStageEncounter(w,'outpost',seq);
 const boss=D.getStageEncounter(w,'boss',seq);
 function fight(kind,index,source){
   const isBoss=kind==='boss', s=new SimRun(G,{...p,ascension:lv,ads:false});
   s.run=JSON.parse(JSON.stringify((isBoss?post:pre).run)); s.waveStats=[];
   const cfg=structuredClone(source);
   if(kind==='post'||kind==='elite')configure(s,cfg,kind,index);
   s.D={...D,getStageEncounter:()=>cfg};
   s.refreshEffectiveHero(); s.run.squadHp=Math.round(s.run.squadMaxHp*hp/100);
   G.reseed(pairSeed+37*i);
   s.startWaveBattle(w,isBoss?'boss':'outpost');
   const b=s.battle,ai=process.env.DEEP?new HeuristicAI({topK:3,discardSamples:1}):new (require('./lib/stage-player.cjs').StagePlayer)();
   let status='continue',steps=0,poison=0;
   const initial=b.hand.map(x=>x.id).join(' ');
   let freezeT=0, shed=0, shedCount=0;
   const originalEnd=s.E.onBossActAndRoundEnd;
   s.E={...s.E,onBossActAndRoundEnd(state,...rest){
     const before=state.bossPoison;
     const result=originalEnd(state,...rest);
     if(state===b&&kind==='elite'&&index===5&&b.round%3===0&&b.bossHp>0){
       const old=result.filter(x=>x.type==='poison_tick').at(-1)?.poisonAfter??before;
       if(old>b.bossPoison){shed+=old-b.bossPoison;shedCount++}
     }
     return result;
   }};
   while(status==='continue'){
     assert(++steps<65);
     const a=ai.chooseBattleAction(s);
     if(a.type==='discard')status=s.discard(a.uids);
     else{
       if(a.skillOpt)Object.assign(b,a.skillOpt);
       status=s.strike(a.slots);
     }
     poison=Math.max(poison,b.bossPoison||0);if(!freezeT&&b.waveFreezeCount)freezeT=s.waveStat.rounds;
   }
   assert(Number.isFinite(b.squadHp)&&Number.isFinite(b.bossHp));
   rows.push({kind,index,enemy:cfg.name,traits:cfg.traits,win:+s.waveStat.won,round:b.round,
     start:s.waveStat.hpStart,end:Math.max(0,b.squadHp),loss:s.waveStat.hpStart-Math.max(0,b.squadHp),
     bossHP:b.bossMaxHp,left:Math.max(0,b.bossHp),hits:b.hitsLanded||0,swaps:s.waveStat.discards,poison,freezeT,shed,shedCount,freezes:b.waveFreezeCount||0,initial});
 }
 fight('old',idx,basic);fight('post',idx,basic);
 const ref=D.WAVE_CONFIG[w-1].outpost;
 for(let k=band*4;k<band*4+4;k++)fight('elite',k,{...basic,maxHp:ref.hp,heavyDmg:ref.heavyDmg,ultDmg:ref.heavyDmg,reward:ref.baseReward});
 fight('boss',-1,boss);
 return {t,team:p.name,before:describe(G,pre),after:describe(G,post),rows};
}
if(isMainThread){
 assert(n>0&&n%2===0&&n<=samples/5);fs.mkdirSync(out,{recursive:true});
 const start=Date.now();let done=0;
 const queue=[];for(const lv of levels)for(let i=0;i<profiles.length;i++)queue.push({i,lv});
 const total=queue.length*chapters.length*n*(process.env.GROWTH?2:4);
 fs.writeFileSync(out+'/results.jsonl','');
 for(let j=0;j<Math.min(+(process.env.JOBS||7),profiles.length*levels.length);j++){
  const worker=new Worker(__filename,{workerData:{n}});
  const next=()=>queue.length?worker.postMessage(queue.shift()):worker.terminate();
  worker.on('message',v=>{if(v.batch){queue.push(...v.batch);next();return}
   fs.appendFileSync(out+'/results.jsonl',JSON.stringify(v)+'\n');done++;
   if(done%10===0||done===total||done===1) console.log(done,total,((Date.now()-start)/1e3).toFixed(1)+'s');
   next()});
  next();
 }
}else{
 const G=loadGame();install(G);
 parentPort.on('message',q=>{try{parentPort.postMessage(q.profile===undefined?{batch:select(G,q.i,q.lv)}:run(G,q))}catch(e){console.error(q);throw e}});
}
