// Matched single encounters. No earlier battles, no saves, no knowledge of future rolls.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,Worker,parentPort}=require('node:worker_threads');
const {loadGame,mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const {profiles,inventory}=require('./lib/stage-builds.cjs'),{StagePlayer}=require('./lib/stage-player.cjs');
const {install,configure,eliteNames}=require('./lib/stage-elite.cjs');
const {options}=require('./lib/stage-options.cjs');
const {project}=require('./lib/stage-growth.cjs');
const dir=process.argv[2]||'scratch/rework',base=20261220,mode=process.env.MODE||'main';
const chapters=(process.env.CHAPTERS||({main:'8,5,3,7,6,4,2,1',current:'8,5,3,7,6,4,2,1',isolate:'8',field:'3,5,8',market:'3,5,8',validate:'3,5,8',growth:'5,6,7,8'})[mode]).split(',').map(Number);
const sample=(mode==='isolate'?'2':process.env.PROFILES||'0,1,2,3,4,5,6,7,8').split(',').map(Number);
if(isMainThread){
 fs.mkdirSync(dir,{recursive:true});const file=dir+'/'+mode+'.jsonl';fs.writeFileSync(file,'');
 const q=[];let z=0,tests=0;const start=Date.now();
 for(const w of chapters)for(const i of sample)for(const lv of mode==='isolate'?[0]:[0,5]){if(mode==='isolate'){for(let k=0;k<8;k++)q.push({i,lv,w,foe:k})}else q.push({i,lv,w})}
 for(let j=0;j<Math.min(Number(process.env.JOBS||7),q.length);j++){
   const w=new Worker(__filename),next=()=>q.length?w.postMessage(q.shift()):w.terminate();
   w.on('message',m=>{fs.appendFileSync(file,m.map(x=>JSON.stringify(x)+'\n').join(''));tests+=2*m.length;
   if(++z%9===0||!q.length)console.log(z,tests,Math.round((Date.now()-start)/1000));next()});next();
 }
}else{
 const screened=new Map();
 if(mode==='validate') {
   const rows=fs.readFileSync(dir+'/market.jsonl','utf8').trim().split('\n').map(JSON.parse);
   for(const x of rows){
     const id=[x.w,x.i,x.lv,x.rank].join('-');
     if(!screened.has(id))screened.set(id,[]);
     screened.get(id).push(x);
   }
   assert.equal(screened.size,216);
 }
 const G=loadGame(),D=G.D,clone=x=>JSON.parse(JSON.stringify(x));
 if(mode==='field')install(G);
 function run({i,lv,w,foe}){
   const p=profiles[i],out=[],band=w<4?1:w<7?2:3,atPost=mode==='field';
   const market=['market','validate','isolate'].includes(mode);
   const pool=Array.from({length:80},(_,k)=>inventory(G,i,lv,base+10000*i+k,w,atPost,mode!=='current').snapshots.at(market?-2:-1)).sort((a,b)=>a.score-b.score||a.seed-b.seed);
   const bosses=D.BOSS_POOL.filter(x=>x.band===band);
   const ranks=mode==='isolate'?[68]:['main','current'].includes(mode)?Array.from({length:32},(_,k)=>k<8?8+k:k<24?24+k:40+k):
     market?[12,35,45,68]:mode==='growth'?Array.from({length:16},(_,k)=>32+k):[10,13,34,37,41,44,66,69];
   function fight(cfg,state,deal,kind,k,rev){
     const s=new SimRun(G,{...p,ascension:lv,ads:false});s.run=clone(state);s.waveStats=[];
     const c=clone(cfg);
     if(atPost)configure(s,c,kind,k,rev);
     s.D={...D,getStageEncounter:()=>c};s.refreshEffectiveHero();s.run.squadHp=Math.round(s.run.squadMaxHp*.8);
     G.reseed(deal);s.startWaveBattle(w,atPost?'outpost':'boss');
     const b=s.battle,ai=new StagePlayer();let steps=0,status='continue',trap=0,dodge=0;
     const first=b.hand.map(h=>h.id).join('/');
     while(status==='continue'){
       assert(++steps<65);const a=ai.chooseBattleAction(s);
       if(a.type==='discard')status=s.discard(a.uids);
       else{
         if(c.middleTrap&&b.intent.kind==='siege'){trap++;if(!a.slots[1])dodge++}
         status=s.strike(a.slots);
       }
     }
     assert(Number.isFinite(b.squadHp)&&Number.isFinite(b.bossHp));
     return {win:+s.waveStat.won,hp:Math.max(0,b.squadHp),left:Math.max(0,b.bossHp),round:b.round,hits:b.hitsLanded||0,first,trap,dodge,name:c.name};
   }
   for(const [j,rank] of ranks.entries()){
     const seed=mode==='isolate'?20281240:pool[rank].seed,g=rank<20?'偏缺':rank>=60?'顺手':'常规';
     const rep=['main','current'].includes(mode)?j%8:mode==='field'?j%2:market?0:j%8;
     const bs=base+w*1000000+i*10000+rep*57;
     const entries=market?options(G,i,lv,w,false,seed):null;
     const h=entries?null:inventory(G,i,lv,seed,w,atPost,mode!=='current');
     if(mode==='growth')project(h);
     const variants=entries||[{run:h.run,label:'默认采购',spent:h.snapshots.at(-1).spent}];
     function match(x,kind,k,boss,deal){
       const seq=D.rollEncounterSeq(8,mulberry32(deal+99),{themes:p.themes,forceBoss:boss?{[w]:boss.id}:null});
       const orig=D.getStageEncounter(w,atPost?'outpost':'boss',seq);
       const after=D.getStageEncounter(w,atPost?'outpost':'boss',{...seq,bossRules:1});
       if(atPost&&kind==='post')k=D.OUTPOST_POOL.findIndex(t=>t.id===orig.id);
       if(kind==='elite'){
         const ref=D.WAVE_CONFIG[w-1].outpost;
         for(const obj of [orig,after])Object.assign(obj,{maxHp:ref.hp,heavyDmg:ref.heavyDmg,ultDmg:ref.heavyDmg,reward:ref.baseReward});
       }
       assert.equal(orig.maxHp,after.maxHp);assert.equal(orig.heavyDmg,after.heavyDmg);
       const a=fight(orig,x.run,deal,kind,k,false),b=fight(after,x.run,deal,kind,k,true);
       assert.equal(a.first,b.first);assert.equal(a.name,b.name);
       const r=x.run,enemy=kind==='elite'?eliteNames[k]:a.name;
       delete a.first;delete b.first;delete a.name;delete b.name;
       out.push({i,team:p.name,lv,w,rank,g,seed,deal,kind,k,enemy,traits:kind==='elite'?[]:orig.traits,spent:x.spent,gold:r.gold,label:x.label,
         units:r.roster.map(y=>y.shortName),relics:r.relics.map(y=>y.shortName),a,b});
     }
     if(mode==='isolate'){
       const test=variants.filter(x=>x.label.startsWith('卖双棱霜晶回收3金，买')&&x.label.endsWith('（5金）'));
       assert.equal(test.length,2);assert.equal(test[0].run.gold,test[1].run.gold);
       assert.deepEqual(test[0].run.roster.map(x=>x.id),test[1].run.roster.map(x=>x.id));
       for(let j=0;j<12;j++)for(const x of test)match(x,'shop',foe,bosses[foe],871392+foe*7781+j*101);
     }else if(atPost){
       for(let z=0;z<2;z++)match(variants[0],'post',-1,null,bs+z*13973);
       for(let z=(band-1)*4;z<band*4;z++)match(variants[0],'elite',z,null,bs);
     }else if(mode==='validate'){
       // Each shop's provisional choice is fixed before testing vs all eight bosses.
       const screenedRows=screened.get([w,i,lv,rank].join('-'));
       assert.deepEqual(variants.map(x=>x.label),screenedRows.map(x=>x.label));
       const rating=({b})=>b.win?1e6+b.hp*100-b.round:-b.left;
       const choice=screenedRows.reduce((best,x,k)=>rating(x)>rating(screenedRows[best])?k:best,0);
       for(let k=0;k<8;k++) {
         const deal=bs+1302707+rank*2137+k*397;
         match(variants[0],'default',0,bosses[k],deal);
         match(variants[choice],'choice',choice,bosses[k],deal);
       }
     }else if(mode==='market'){
       // Same store, enemy, affixes, shuffle. Enumerate all offers, no post-fight selection.
       const boss=bosses[(i+j*3+w)%8];
       for(const x of variants)match(x,'shop',0,boss,bs+37*i);
     }else{
       const target=bosses[(rep+i+w)%8];
       match(variants[0],'boss',0,target,bs+37*i);
     }
   }
   return out;
 }
 parentPort.on('message',t=>{try{parentPort.postMessage(run(t))}catch(e){console.error(t);throw e}});
}
