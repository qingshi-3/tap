// Matched tests. Disable a support action by waiting in that slot.
// Charge and its strike form a pair, so compare with prep + heavy.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,Worker,parentPort}=require('node:worker_threads');
const {loadGame,mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const {profiles,inventory}=require('./lib/stage-builds.cjs'),{StagePlayer}=require('./lib/stage-player.cjs');
const dir=process.argv[2]||'scratch/stage-enemies',base=20261220;
if(isMainThread){
 fs.mkdirSync(dir,{recursive:true});const file=dir+'/data.jsonl';fs.writeFileSync(file,'');
 const q=[];let z=0,tests=0;const start=Date.now();
 for(const w of [8,5,6,7,3,4]){
   for(let i=0;i<profiles.length;i++)for(const lv of [0,5])q.push({i,lv,w});
 }
 for(let j=0;j<5;j++){
   const w=new Worker(__filename),next=()=>q.length?w.postMessage(q.shift()):w.terminate();
   w.on('message',m=>{fs.appendFileSync(file,m.map(x=>JSON.stringify(x)+'\n').join(''));for(const row of m)tests+=Object.keys(row.res).length;
   if(++z%9===0||!q.length)console.log(z,tests,Math.round((Date.now()-start)/1000));next()});next();
 }
}else{
 const G=loadGame(),D=G.D,clone=x=>JSON.parse(JSON.stringify(x));
 function run({i,lv,w}){
   const p=profiles[i],out=[],full=[3,5,8].includes(w);
   const pool=Array.from({length:80},(_,k)=>inventory(G,i,lv,base+10000*i+k,w,false).snapshots.at(-1)).sort((a,b)=>a.score-b.score||a.seed-b.seed);
   const bosses=D.BOSS_POOL.filter(b=>b.band===(w<4?1:w<7?2:3)&&(full||b.cycle.includes('oppress')));
   for(const [rep,rank] of [12,35,45,68].entries()){
     const seed=pool[rank].seed,h=inventory(G,i,lv,seed,w,false);
     const bs=base+w*1000000+i*10000+rep*57;
     function fight(cfg,deal){
       const f=new SimRun(G,{...p,ascension:lv,ads:false});f.run=clone(h.run);f.waveStats=[];
       f.D={...D,getStageEncounter:()=>clone(cfg)};
       f.refreshEffectiveHero();f.run.squadHp=Math.round(f.run.squadMaxHp*.8);G.reseed(deal);
       f.startWaveBattle(w,'boss');
       const b=f.battle,ai=new StagePlayer();let steps=0,status='continue',attacks=0,raw=0,real=0,played=0,pen=0;
       const orig=f.E.onBossActAndRoundEnd;
       f.E={...f.E,onBossActAndRoundEnd(...args){
         const events=orig(...args);
         for(const e of events)if(e.type==='boss_attack'){attacks++;raw+=e.rawDmg||0;real+=e.hpLost||0}
         return events;
       }};
       while(status==='continue'){
         assert(++steps<65);const a=ai.chooseBattleAction(f);
         if(a.type==='discard')status=f.discard(a.uids);
         else{
           for(const u of a.slots)if(u?.fightAtkPenalty){played++;pen+=u.fightAtkPenalty}
           status=f.strike(a.slots);
         }
       }
       assert(Number.isFinite(b.squadHp)&&Number.isFinite(b.bossHp));
       return {win:+f.waveStat.won,hp:Math.max(0,b.squadHp),round:b.round,left:Math.max(0,b.bossHp),hits:b.hitsLanded||0,attacks,raw,real,played,pen};
     }
     for(const boss of bosses){
       const focus=boss.cycle.includes('oppress');
       for(let j=0;j<(focus?4:1);j++){
         const deal=bs+37*i+190019*j;
         const rnd=mulberry32(deal+99);let seq;
         do{seq=D.rollEncounterSeq(8,rnd,{themes:p.themes})}while(seq.boss[w-1]!==boss.id);
         const cfg=D.getStageEncounter(w,'boss',seq);
         const res={base:fight(cfg,deal)};
         const change=(cycle,passive=true)=>{
           const c={...cfg,cycle,pattern:cycle};
           if(!passive)for(const k of ['traits','baseTraits','affixes'])c[k]=cfg[k].filter(x=>x!=='oppress');
           return fight(c,deal);
         };
         for(const a of new Set(cfg.cycle)){
           if(D.BOSS_ACTIONS[a].cat==='hit'||(j&&a!=='oppress'))continue;
           const neutral=cfg.cycle.map(x=>x===a?'prep':a==='charge'&&x==='chargehit'?'heavy':x);
           res[a]=change(neutral);
           if(a==='oppress'){
             res.noBoth=change(neutral,false);
             res.shorter=change(cfg.cycle.filter(x=>x!==a));
             res.passiveOff=change(cfg.cycle,false);
           }
         }
         out.push({i,team:p.name,lv,w,rank,seed,deal,enemy:boss.name,id:boss.id,cycle:cfg.cycle,traits:cfg.traits,j,res});
       }
     }
   }return out;
 }
 parentPort.on('message',t=>{try{parentPort.postMessage(run(t))}catch(e){console.error(t);throw e}});
}
