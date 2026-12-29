// Independent snapshots only. All instrumentation and variants are confined to the test VM.
'use strict';
const {Worker,isMainThread,parentPort}=require('node:worker_threads'),fs=require('node:fs'),vm=require('node:vm'),assert=require('node:assert/strict');
const {loadGame,mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const {inventory,profiles}=require('./lib/stage-builds.cjs'),{StagePlayer}=require('./lib/stage-player.cjs');
const clone=x=>JSON.parse(JSON.stringify(x));
const output=process.argv[2]||'scratch/pressure';
const depth=Number(process.env.TURNS||3);
const replay=process.env.REPLAY==='1';
if(isMainThread){
 fs.mkdirSync(output,{recursive:true});
 const records=fs.readFileSync('scratch/rework/current.jsonl','utf8').trim().split('\n').map(JSON.parse);
 const tasks=new Map(),waves=(process.env.WAVES||'3,4,5,6,7,8').split(',').map(Number);
 for(const {w,i,rank,seed,lv,g,enemy,deal,b} of records){
   if(!waves.includes(w)||(replay?g!=='常规':![10,14,33,37,42,46,66,69].includes(rank)))continue;
   const key=[i,lv,seed].join();
   if(!tasks.has(key))tasks.set(key,[]);
   tasks.get(key).push({w,i,rank,seed,lv,g,...(replay?{enemy,deal,ref:b}:{})});
 }
 const queue=Array.from(tasks.values()).sort((a,b)=>b.at(-1).w-a.at(-1).w);
 const dest=output+'/results.jsonl';fs.writeFileSync(dest,'');const start=Date.now();let n=0;
 for(let j=0;j<Number(process.env.JOBS||8);j++){
   const worker=new Worker(__filename);
   const next=()=>queue.length?worker.postMessage(queue.shift()):worker.terminate();
   worker.on('message',rows=>{for(const r of rows){fs.appendFileSync(dest,JSON.stringify(r)+'\n');if(++n%48===0)console.log(n,Math.round((Date.now()-start)/1000))}next()});next();
 }
}else{
 const G=loadGame(),D=G.D;
 let source=fs.readFileSync(require.resolve('../js/v14Engine.js'),'utf8');
 function patch(a,b,n=1){assert.equal(source.split(a).length,n+1);source=source.replaceAll(a,b)}
 const assign='h.fightAtkPenalty = (h.fightAtkPenalty || 0) + pen;'
 patch(assign,`{
   const rule=state.bossCfg.measure;
   h.pressCount=(h.pressCount||0)+1;
   if(rule==='card') h.fightAtkPenalty=Math.min(Math.floor(h.atk*.5),(h.fightAtkPenalty||0)+Math.round(h.atk*.2));
   else if(rule==='fixed'||!rule) ${assign}
 }`,2);
 const calc='let finalDmg = Math.max(1, Math.round(sk.dmg * sk.mult * (1 + (sk.pct || 0))));';
 patch(calc,`
    const stacks = hero.pressCount||0;
    const base=sk.dmg+(hero.fightAtkPenalty||0);
    if(state.bossCfg.measure==='total' && stacks)sk.dmg*=1-Math.min(.45,.15*stacks);
    if(!isDryRun && state.bossCfg.measure && !isKnife && !ctx.isHeroSlash && !ctx.isHeroUnit){
       window.traceStrike(hero.id,hero.atk,base,sk.dmg,stacks,sk.mult*(1+(sk.pct||0)),state.round);
    }
    ${calc}`);
 vm.runInContext(source,G.sandbox,{filename:'pressure-test-vm.js'});
 Object.assign(G.E,G.sandbox.MT.V14_ENGINE);G.sandbox.MT.V14_ENGINE=G.E;
 function run(tasks){
   tasks.sort((a,b)=>a.w-b.w);
   const {i,seed,lv}=tasks[0],p=profiles[i],end=tasks.at(-1).w;
   // Recreate the same shop stream up to selected independent pre-battle snapshots.
   const storeStates=new Map();
   function snapshot(w,atPost){
     const pos=w*2-(atPost?2:1);
     if(!storeStates.has(pos))storeStates.set(pos,inventory(G,i,lv,seed,w,atPost,false).run);
     return clone(storeStates.get(pos));
   }
   const atkGrowth=[],heroFx=[],artFx=[];
   function apply(r){
     for(const [j,h] of r.roster.entries()){
       h.atk+=atkGrowth[j]||0;
       if(heroFx[j])for(const [k,v]of Object.entries(heroFx[j]))h.fx[k]=(h.fx[k]||0)+v;
     }
     for(const [j,x]of r.relics.entries())if(artFx[j])for(const [k,v]of Object.entries(artFx[j]))x.state[k]=(x.state[k]||0)+v;
   }
   function fight(state,cfg,deal,rule){
     const sim=new SimRun(G,{...p,ascension:lv,ads:false}),r=sim.run=clone(state);
     sim.waveStats=[];
     if(cfg)sim.D={...D,getStageEncounter:()=>({...clone(cfg),measure:rule})};
     else{r.encounterSeq.bossRules=1;sim.finishBattle=won=>won?'win':'lose'}
     sim.refreshEffectiveHero();r.squadHp=Math.round(r.squadMaxHp*.8);G.reseed(deal);
     sim.startWaveBattle(r.wave,r.stage);
     const b=sim.battle,ai=new StagePlayer();
     const hits=[];G.sandbox.traceStrike=(...a)=>hits.push(a);
     let stateCode='continue',k=0;
     // Rob chooses the highest-ATK card *after* dealing; growth can legitimately change its target.
     const first=b.hand.concat(b.robbedCard?[b.robbedCard]:[]).map(x=>x.id);
     if(b.robbedCard)first.sort();
     while(stateCode==='continue'&&(cfg||b.round<=depth)){
       assert(++k<60);const a=ai.chooseBattleAction(sim);
       stateCode=a.type==='discard'?sim.discard(a.uids):sim.strike(a.slots);
     }
     if(!cfg)return r;
     return {win:+sim.waveStat.won,hp:Math.max(0,b.squadHp),round:b.round,left:Math.max(0,b.bossHp),first,hits};
   }
   function counterGain(orig,now,acc){
     for(const [k,v]of Object.entries(now||{})){
       if(!Number.isFinite(v))continue;const diff=v-(orig?.[k]||0);
       if(diff)acc[k]=(acc[k]||0)+diff;
     }
   }
   const result=[];
   for(let pos=0;pos<2*end;pos++){
     const w=1+Math.floor(pos/2),state=snapshot(w,pos%2===0),t=tasks.find(t=>t.w===w);
     const before=clone(state);apply(state);
     if(pos%2===1&&t){
       const deal=replay?t.deal:seed*17+w*761+lv*2371;
       const id=replay?D.BOSS_POOL.find(y=>y.name===t.enemy).id:w<=3?'b_protector':w<=6?'b_malyk':'b_skyfall';
       const seq=D.rollEncounterSeq(8,mulberry32(deal+(replay?99:53)),{themes:p.themes,newBossRules:true,forceBoss:{[w]:id}});
       const cfg=D.getStageEncounter(w,'boss',seq);
       if(!replay&&w===3)cfg.traits.push('oppress'); // synthetic early control, excluded from the live skill comparisons
       assert(replay||cfg.pressureOnCurse||cfg.traits.includes('oppress'));
       const measures={};
       for(const rule of replay?['fixed','untrained']:['off','fixed','card','total','untrained']){
         const x=fight(rule==='untrained'?before:state,cfg,deal,rule==='untrained'?'fixed':rule);
         if(measures[replay?'fixed':'off'])assert.deepEqual(x.first,measures[replay?'fixed':'off'].first);
         if(rule!=='fixed')delete x.hits;measures[rule]=x;
       }
       if(replay)for(const field of ['win','hp','round','left'])assert.equal(measures.untrained[field],t.ref[field]);
       const hit=measures.fixed.hits;
       delete measures.fixed.hits;
       for(const a of Object.values(measures))delete a.first;
       result.push({...t,team:p.name,name:cfg.name,traits:cfg.traits,pen:cfg.oppressAtk,depth,hit,measures,
         deck:state.roster.map((h,j)=>[h.shortName,before.roster[j].atk,h.atk]),relics:state.relics.map(x=>x.shortName)});
     }
     if(pos===2*end-1)break;
     if(!depth)continue;
     const grown=fight(state,null,seed+pos*7919);
     for(const [j,h]of state.roster.entries()){
       const y=grown.roster[j];assert.equal(h.id,y.id);
       atkGrowth[j]=(atkGrowth[j]||0)+y.atk-h.atk;
       counterGain(h.fx,y.fx,heroFx[j]||={});
     }
     for(const [j,x]of state.relics.entries())counterGain(x.state,grown.relics[j].state,artFx[j]||={});
   }
   return result;
 }
 parentPort.on('message',t=>{try{parentPort.postMessage(run(t))}catch(e){console.error(t);throw e}});
}
