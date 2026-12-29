// Paired, affordable purchases on one actual shelf. No simulated earlier battles.
'use strict';
const fs=require('node:fs'),assert=require('node:assert/strict');
const {isMainThread,Worker,parentPort}=require('node:worker_threads');
const {loadGame,mulberry32}=require('./lib/loadGame'),{SimRun}=require('./lib/flow');
const {profiles,inventory}=require('./lib/stage-builds.cjs'),{StagePlayer}=require('./lib/stage-player.cjs'),{install,configure}=require('./lib/stage-elite.cjs');
const dir=process.argv[2]||'scratch/stage-combos',seed0=20261220;
const shops=[4,8,9,10,14];
const clone=x=>JSON.parse(JSON.stringify(x));
// Restore the immutable relic templates (including their factory functions).
function copyShop(shop){
 const shell=clone(shop);
 shell.goodsOffers.forEach((o,i)=>{if(o.kind==='relic')o.tpl=shop.goodsOffers[i].tpl});
 return shell;
}
if(isMainThread){
 fs.mkdirSync(dir,{recursive:true});const file=dir+'/data.jsonl';fs.writeFileSync(file,'');
 const q=[];let z=0,tests=0;const start=Date.now();
 if(process.env.REPLAY)q.push(...JSON.parse(fs.readFileSync(process.env.REPLAY,'utf8')));
 else for(let i=0;i<profiles.length;i++)for(const lv of [0,5])q.push({i,lv});
 for(let j=0;j<Math.min(8,q.length);j++){
   const w=new Worker(__filename),next=()=>q.length?w.postMessage(q.shift()):w.terminate();
   w.on('message',m=>{if(m.tasks)q.push(...m.tasks);
    else{fs.appendFileSync(file,JSON.stringify(m)+'\n');tests+=m.variants.length*m.n;if(++z%20===0||!q.length)console.log(z,tests,Math.round((Date.now()-start)/1000))}
    next()});next();
 }
}else{
 const G=loadGame(),D=G.D;install(G);
 const open=SimRun.prototype.openShop;
 let capture,record;
 SimRun.prototype.openShop=function(){
   open.call(this);
   if(this.run.totalKills===capture)record={run:clone(this.run),shop:copyShop(this.shop)};
 };
 function sample(i,lv){
   const pool=Array.from({length:80},(_,k)=>inventory(G,i,lv,seed0+10000*i+k,8,true).snapshots);
   const tasks=[];
   for(const shop of shops){
     // Snapshot immediately before the reward, before seeing the new shop.
     const rows=pool.map(a=>a[shop-1]).sort((a,b)=>a.score-b.score||a.seed-b.seed);
     for(const [band,ranks] of [['偏缺',[12]],['常规',[35,45]],['顺手',[68]]])for(const rank of ranks){
       const m=rows[rank];tasks.push({i,lv,shop,band,seed:m.seed,rank,n:4});
     }
   }
   return tasks;
 }
 function run(task){
   const {i,lv,shop,band,seed,rank,n}=task,p=profiles[i],w=Math.floor(shop/2)+1,isBoss=shop%2===1;
   capture=shop;record=null;
   const history=inventory(G,i,lv,seed,w,!isBoss);
   const {run:r,shop:sh}=record;assert.equal(r.wave,w);assert.equal(r.stage,isBoss?'boss':'outpost');
   assert.equal(history.log.at(-1).entry+history.log.at(-1).base+history.log.at(-1).bonus+history.log.at(-1).interest+history.log.at(-1).extra-history.log.at(-1).rainSpent,r.gold);
   function make(){const s=new SimRun(G,{...p,ascension:lv,ads:false});s.run=clone(r);s.shop=copyShop(sh);return s}
   const s=make(),variants=[];
   const bs=seed0+w*1000000+10000*i+57*(rank===45?1:0);
   const seq=D.rollEncounterSeq(8,mulberry32(bs+99),{themes:p.themes});
   const idx=D.OUTPOST_POOL.findIndex(o=>o.id===seq.outpost[w-1]);
   const template=D.getStageEncounter(w,r.stage,seq);if(!isBoss)configure(s,template,'post',idx);
   function fight(state,seed){
     const f=new SimRun(G,{...p,ascension:lv,ads:false});f.run=clone(state);f.waveStats=[];
     const cfg=clone(template);f.D={...G.D,getStageEncounter:()=>cfg};
     f.refreshEffectiveHero();f.run.squadHp=Math.round(f.run.squadMaxHp*.8);G.reseed(seed);
     f.startWaveBattle(w,r.stage);
     const b=f.battle,ai=new StagePlayer();let steps=0,status='continue';
     while(status==='continue'){assert(++steps<65);const a=ai.chooseBattleAction(f);status=a.type==='discard'?f.discard(a.uids):f.strike(a.slots)}
     assert(Number.isFinite(b.squadHp)&&Number.isFinite(b.bossHp));
     return [+f.waveStat.won,Math.max(0,b.squadHp),b.round,Math.max(0,b.bossHp)];
   }
   const packs=sh.packOffers.flatMap((o,k)=>{
     const pk=D.PACKS.find(y=>y.id===o.packId);
     return pk.kind==='hero'?[{k,cost:o.free?0:s.getPackCost(pk,o),name:pk.name}]:[];
   });
   // Choose one cheapest recruitment pack by price, before looking inside.
   const pack=packs.sort((a,b)=>a.cost-b.cost)[0];
   const goods=sh.goodsOffers.flatMap((o,k)=>o.kind==='relic'?[{k,cost:s.getGoodsOfferCost(o),id:o.tpl.id,name:o.tpl.shortName}]:[]);
   const sells=r.relics.length>=r.maxRelicSlots?r.relics:[null];
   function add(pos,g,sale){
     if(task.verify && (!g||pos===null||(sale?.shortName||'')!==task.verify.sale||g.cost!==task.verify.cost))return;
     const a=make();let refund=0,recruitRefund=0,unit=null;
     if(sale){assert(a.sellRelic(sale.uid));refund=a.run.gold-r.gold}
     if(pos!==null){
       const c=a.openPack(pack.k);if(!c)return;
       unit=clone(c.instances[pos]);assert(unit);D.refreshHeroFromTpl(unit);recruitRefund=a.pickPackHero(unit);
     }
     if(g&&!a.buyGoodsOffer(g.k))return;
     const left=a.run.gold;
     assert.equal(left,r.gold+refund+recruitRefund-(g?.cost||0)-(unit?pack.cost:0));
     assert(left>=0&&a.run.relics.length<=r.maxRelicSlots);
     assert.equal(a.run.roster.length,r.roster.length+Number(!!unit));
     const results=Array.from({length:n},(_,j)=>fight(a.run,bs+37*i+190019*(j+(task.offset||0))));
     variants.push({pos,u:unit?.shortName,uid:unit?.id,mark:[unit?.weaponRune,unit?.soulSeal].filter(Boolean),g:g?.name,gid:g?.id,sale:sale?.shortName,refund,recruitRefund,left,results});
   }
   for(const pos of [null,...(pack?sh.packOffers[pack.k].contents.instances.map((_,k)=>k):[])]){
     add(pos,null,null);
     for(const g of goods)for(const sale of sells)add(pos,g,sale);
   }
   return {...task,w,team:p.name,enemy:template.name,traits:template.traits,wallet:r.gold,pack,goods,deck:r.roster.map(x=>x.shortName),relics:r.relics.map(x=>x.shortName),history:history.log.slice(0,-1),variants};
 }
 parentPort.on('message',t=>{try{parentPort.postMessage(t.shop?run(t):{tasks:sample(t.i,t.lv)})}catch(e){console.error(t);throw e}});
}
