// Read the previous stage probe. Isolate 12 elite kits against the same HP and base damage.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,Worker,parentPort}=require('node:worker_threads');
const {loadGame,mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const {profiles,inventory}=require('./lib/stage-builds.cjs'),{StagePlayer}=require('./lib/stage-player.cjs'),{install,configure}=require('./lib/stage-elite.cjs');
const isolate=process.env.SNAKE==='1';
const dir=process.argv[2]||(isolate?'scratch/stage-snake':'scratch/stage-fields');
if(isMainThread){
 fs.mkdirSync(dir,{recursive:true});const file=dir+'/data.jsonl';fs.writeFileSync(file,'');
 const q=fs.readFileSync(process.argv[3]||'scratch/stage-v2/results.jsonl','utf8').trim().split('\n').map(JSON.parse)
 .filter(({t})=>[3,5,8].includes(t.wave)&&[0,1,...(t.g==='常规'?[2,3]:[])].includes(t.rep));
 assert.equal(q.length,432);
 if(isolate)for(let j=q.length-1;j>=0;j--)if(q[j].t.wave!==5)q.splice(j,1);
 for(let j=0;j<3;j++){
   const w=new Worker(__filename),next=()=>q.length?w.postMessage(q.shift()):w.terminate();
   w.on('message',m=>{fs.appendFileSync(file,JSON.stringify(m)+'\n');next()});next();
 }
}else{
 const G=loadGame(),D=G.D,clone=x=>JSON.parse(JSON.stringify(x));install(G);
 function run({t,rows}){
   const {profile:i,lv,wave:w,seed,rep}=t,p=profiles[i],h=inventory(G,i,lv,seed,w,true);
   const bs=20261220+w*1000000+i*10000+rep*57;
   const seq=D.rollEncounterSeq(8,mulberry32(bs+99),{themes:p.themes});
   const basic=D.getStageEncounter(w,'outpost',seq),ref=D.WAVE_CONFIG[w-1].outpost;
   function fight(k,control){
     const f=new SimRun(G,{...p,ascension:lv,ads:false});f.run=clone(h.run);f.waveStats=[];
     const cfg={...clone(basic),maxHp:ref.hp,heavyDmg:ref.heavyDmg,ultDmg:ref.heavyDmg,reward:ref.baseReward};
     configure(f,cfg,'elite',k);
     if(control==='heavy')cfg.cycle=cfg.pattern=['prep','heavy'];
     if(control==='noSkill')delete cfg.elite;
     if(control==='noWeak'||control==='noShed')cfg.control=control;
     if(control===true){
       delete cfg.elite;cfg.cycle=cfg.pattern=['prep','heavy'];
       cfg.hitMult=basic.hitMult;
     }
     f.D={...D,getStageEncounter:()=>cfg};
     f.refreshEffectiveHero();f.run.squadHp=Math.round(f.run.squadMaxHp*.8);G.reseed(bs+37*i);
     f.startWaveBattle(w,'outpost');
     const b=f.battle,ai=new StagePlayer();let steps=0,status='continue';
     while(status==='continue'){assert(++steps<65);const a=ai.chooseBattleAction(f);status=a.type==='discard'?f.discard(a.uids):f.strike(a.slots)}
     return [Number(f.waveStat.won),Math.max(0,b.squadHp),b.round,Math.max(0,b.bossHp)];
   }
   const kits=rows.filter(y=>y.kind==='elite'&&(!isolate||y.index===5)).map(y=>{
     const stats=fight(y.index,false);assert.deepEqual(stats,[y.win,y.end,y.round,y.left]);
     const parts=isolate?Object.fromEntries(['heavy','noSkill','noWeak','noShed'].map(k=>[k,fight(y.index,k)])):{};
     return {k:y.index,stats,base:fight(y.index,true),...parts};
   });
   return {i,team:p.name,lv,w,seed,rep,g:t.g,kits};
 }
 parentPort.on('message',t=>{try{parentPort.postMessage(run(t))}catch(e){console.error(t);throw e}});
}
