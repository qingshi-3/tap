'use strict';
// Isolated economy experiment. Neither combat nor previous win rates enter the policy.
const {loadGame}=require('./lib/loadGame');
const {SimRun}=require('./lib/flow');
const {createBuyer}=require('./lib/market-buyer.cjs');
const assert=require('node:assert/strict');
const fs=require('node:fs'),path=require('node:path');
const G=loadGame(),{D,META,E}=G,M=META.manager,baseBuyer=createBuyer(G),flatBuyer=createBuyer(G,true);
const relics=Object.fromEntries(D.RELICS.map(x=>[x.id,x]));
const packs=Object.fromEntries(D.PACKS.map(x=>[x.id,x]));
const id=x=>x.id;
function preference(r,themes,core,buyer){
 const total=t=>r.roster.concat(r.relics).reduce((v,x)=>{
  const q=buyer.index[x.id];
  return v+(q?.tags.includes(t)?1+q.value:0);
 },t===core ? .4:0);
 return [...themes].sort((a,b)=>total(b)-total(a))[0];
}
function chooseIns(s,items,rank,direction,thin){
 const r=s.run,sorted=[...r.roster].sort((a,b)=>rank(b)-rank(a)),best=sorted[0],weak=sorted.at(-1);
 const choices=[];
 for(const x of items){
  const offer=(v,t,extra)=>choices.push({v,x,t,extra});
  if(x.slot==='weapon'||x.slot==='soul'){
   const target=sorted.find(h=>!(x.slot==='weapon'?h.weaponRune:h.soulSeal)&&D.isInscriptionUsable(x,[h],r.activeThemes));
   if(target)offer(1+rank(target)*.33+Number(x.id==='s_frenzy'&&target.id==='c_shadow_follow'),target);
  }else if(x.id==='sc_convert'){
   const h=[...sorted].reverse().find(h=>rank(h)<1.8&&D.canConvertHeroToTheme(h,direction));
   if(h)offer(2.4,h,direction);
  }else if(x.id==='sc_promote'){
   const h=[...sorted].reverse().find(h=>h.theme===direction&&rank(h)<2.2&&D.canPromoteHero(h));
   if(h)offer(2.65,h);
  }else if(x.id==='sc_fuse'&&sorted.length>=(thin?10:11)){
   const h=sorted.find(h=>h.id!=='t_disc_knife'&&D.getFusePartner(sorted,h));
   if(h)offer(thin?5:2.5,h);
  }
  else if(x.id==='sc_banish'&&sorted.length>(thin?9:10))offer(thin?5:2.6,weak);
  else if(x.id==='sc_inherit'&&sorted.length>9)offer(thin?5:3,weak,best);
  else if(x.id==='sc_drill')offer(1.25,sorted.slice(0,2));
  else if(x.id==='sc_mirror'&&!thin&&sorted.length<12&&rank(best)>2.4)offer(best.id==='t_disc_knife'?4:1.65,best);
 }
 for(const c of choices.sort((a,b)=>b.v-a.v))if(s.applyInscription(c.x,c.t,c.extra))return c.x.id;
}
function run(i,mode,bonus=1,ascension=5,onSnapshot=null){
 const thin=mode==='thin';
 const buyer=mode==='flat'?flatBuyer:baseBuyer;
 const seed=(phase)=>G.reseed((Math.imul(i+1,0x9e3779b1)+Math.imul(phase+1,0x85ebca77))>>>0);
 const heroId='hero_'+String(i%12+1).padStart(2,'0');
 M.data.unlockedThemes=META.THEME_PACKS_META.filter(t=>t.live).map(id);
 M.data.pendingThemeOrder=[];
 seed(0);
 const {themes,coreTheme}=M.resolveRunThemes(heroId);
 seed(1);
 const s=new SimRun(G,{heroId,themes,ascension,ads:false,newBossRules:true,noEvo:true});
 s.startNewRun();
 const r=s.run;
 r.rainLevel=0;r.slotUpgradesSeen=0;
 let strict=mode==='fixed',focus=strict?themes[0]:coreTheme;
 const analyze=()=>buyer.analyze(r.roster,r.relics,focus,strict,r.wave<5).assess;
 const ai={chooseEvolution(_,opts){
  if(opts.some(x=>x.fx?.grantRelicId)){
   const rate=analyze(),cost=x=>x.fx.contractCost==='c_bounty'?1.5:0;
   const choices=opts.filter(x=>x.fx?.grantRelicId).map(x=>({x,v:rate(relics[x.fx.grantRelicId],true)-cost(x)})).sort((a,b)=>b.v-a.v);
   const no=opts.find(x=>x.id==='contract_decline');
   if(no&&(choices[0].v<1||r.relics.length>=r.maxRelicSlots))return no;
   return choices[0].x;
  }
  const route=['hero_07','hero_12','hero_10'].includes(heroId)?'B':'A';
  return opts.find(x=>x.kind==='exclusive'&&(!x.route||x.route===route))||opts[0];
 }};
 if(heroId==='hero_10'){seed(2);s.heroEvolutionStep(2,ai)}
 const start=r.gold,shops=[];
 if(onSnapshot)onSnapshot(0,JSON.parse(JSON.stringify(r)));
 for(let k=1;k<=15;k++){
  seed(100*k);
  const post=k%2===1,w=r.wave;
  assert.equal(r.stage,post?'outpost':'boss');
  const cfg=D.getStageEncounter(w,r.stage,r.encounterSeq);
  const base=Math.max(1,cfg.reward+(r.hero.rewardDelta||0));
  const rain=heroId==='hero_04'&&!post&&w>=3&&r.gold>=4 ? 4 : 0;
  r.gold-=rain;
  const interest=D.interestOf(r.gold,r.hero,s.hasContract('c_compound_ledger')).amount;
  const fast=D.speedBonusOf({bossCfg:cfg,isOutpost:post,hitsLanded:2-bonus});
  if(!post)D.levelUpBaseCards(r.roster);
  const extra=E.onWaveClear(r.relics,{isOutpost:post,wave:w,chapter:w,heroPassive:r.hero},r.roster);
  r.gold+=base+interest+fast+extra;
  r.totalKills++;
  r.lastClearedStage=r.stage;r.stage=post?'boss':'outpost';
  if(!post){
   r.chaptersCleared++;r.wave++;r.chapter++;
   const stage=META.heroEvoStageAfter(heroId,w);
   if(stage)s.heroEvolutionStep(stage,ai);
  }
  seed(100*k+1);
  s.openShop();
  const log=[],enter=r.gold;
  let rolls=0,bought=0,spent=0,sales=0,skips=0;
  const keep=heroId==='hero_04'&&post&&w>=3&&w<8 ? 4 : 0;
  const reserve=keep+(k===15?0:mode==='save'?Math.min(20,5*Math.ceil(k/2),6*(15-k)):5);
  const contract=s.shop.contractOffer?.tpl;
  if(contract&&r.gold>=contract.cost+reserve&&((k<=8&&contract.id!=='c_relic_cabinet')||
    (contract.id==='c_relic_cabinet'&&r.relics.length>=4&&k<=12))){
   assert(s.buyContract());log.push(contract.id);
  }
  if(heroId==='hero_04'){
   if([4,8,12].includes(k)){
    const cost=E.rainInvestment(r.rainLevel).cost;
    if(cost&&r.gold>=cost+reserve){s.spendGold(cost);r.rainLevel++;log.push('invest')}
   }

  }
  for(let n=0;n<40;n++){
   assert(r.gold>=0&&r.relics.length<=r.maxRelicSlots&&r.roster.length>=D.MIN_DECK);
   const rate=analyze(),rank=h=>rate(h,false,true),size=r.roster.length;
   const full=r.relics.length>=r.maxRelicSlots;
   const old=full?[...r.relics].sort((a,b)=>rate(a,true,true)-rate(b,true,true))[0]:null;
   const refund=old?Math.max(2,Math.floor(old.cost/2)):0;
   const options=[];
   for(const [j,o] of s.shop.goodsOffers.entries()){
    if(o.sold)continue;
    const cost=s.getGoodsOfferCost(o);
    if(o.kind==='slot'){
     if(r.gold>=cost+reserve&&(k>=6||r.gold>=20)&&o.slotId!=='hand')options.push({j,score:1.15,cost,slot:true});
     continue;
    }
    const value=rate(o.tpl,true),gain=value-(old?rate(old,true,true):0);
    if(value<1.12||gain<.48||r.gold+refund<cost+(value>=3.7&&mode!=='save'?keep:reserve))continue;
    options.push({j,score:value-.065*cost,cost});
   }
   // Blind purchase. Only public fields are used to price an unopened pack.
   for(const {idx,packId,sold,free} of s.shop.packOffers){
    if(sold)continue;
    const p=packs[packId],cost=free?0:s.getPackCost(p);
    const recruit=p.kind==='hero';
    if(r.gold<cost+(k===1&&recruit?0:reserve))continue;
    const count=r.roster.filter(h=>h.kind!=='starter').length;
    let score=recruit?(count<2?3.25:count<5?2.22:1.12)-Math.max(0,size-11)*.53+(p.count||2)*.15:
     p.kind==='inscription'?(count?1.3+Math.max(0,size-10)*.32+(free?3:0):0):k>=6?1:0;
    if(thin&&recruit&&(size>=11||(k>=10&&size>=10)))continue;
    if(thin&&p.kind==='inscription'&&size>=10)score+=1.2;
    if(score>.6)options.push({idx,score,cost});
   }
   const choice=options.sort((a,b)=>b.score-a.score)[0];
   const fee=s.shop.freeRerollLeft?0:s.shop.rerollCost;
   if((!choice||choice.score<(r.relics.length<4&&size>=10?2.37:1.45))&&rolls<(k<6?1:k<15?2:4)&&(!fee||r.gold>=reserve+fee+6)){
    seed(100*k+10+rolls);assert(s.rerollShop());rolls++;spent+=fee;continue;
   }
   if(!choice)break;
   if(choice.j!==undefined){
    const o=s.shop.goodsOffers[choice.j];
    if(!choice.slot&&old){assert(s.sellRelic(old.uid));log.push('-'+old.id);sales++}
    assert(s.buyGoodsOffer(choice.j));log.push(choice.slot?o.slotId:o.tpl.id);
   }else{
    const pack=s.openPack(choice.idx);assert(pack);
    let item;
    if(pack.type==='hero'){
     bought++;
     const h=pack.instances.slice().sort((a,b)=>rate(b,false)-rate(a,false))[0];
     if(h&&(!thin||size<10||rate(h,false)>=2.7)&&rate(h,false)>=(size<=9 ? .85:size<=11?1.62:size<=12?3.25:4.65)){
      s.pickPackHero(h);item=h.id;
     }
    }else if(pack.type==='inscription')item=chooseIns(s,pack.picks,rank,strict&&strict!=='pivot'?focus:preference(r,themes,coreTheme,buyer),thin);
    else if(pack.picks.length&&s.applyUpgradePick(pack.picks[0],[...r.roster].sort((a,b)=>rank(b)-rank(a))[0]))item=pack.picks[0].id;
    if(!item){r.gold+=2;skips++}
    log.push(item||'pass');
   }
  }
  if(k===5&&mode==='pivot')strict='pivot';
  if(k===5&&mode==='hold'){strict=true;focus=preference(r,themes,coreTheme,buyer)}
  if((mode==='lock'||mode==='soft')&&k===4){strict=mode==='lock'?true:'soft';focus=preference(r,themes,coreTheme,buyer)}
  if(onSnapshot)onSnapshot(k,JSON.parse(JSON.stringify(r)));
  shops.push({base,rain,interest,fast,extra,enter,g:r.gold,rolls,spent,sales,skips,bought,log,
   u:r.roster.filter(h=>h.kind!=='starter').map(id),r:r.relics.map(id),deck:r.roster.length,
   ins:r.roster.filter(h=>h.weaponRune||h.soulSeal).map(id),frenzy:r.roster.some(h=>h.id==='c_shadow_follow'&&h.soulSeal==='s_frenzy')});
 }
 return {i,heroId,themes,focus,start,shops};
}
module.exports={run};
if(require.main===module){
 const [lo,hi,dir='scratch/market',sens=0]=process.argv.slice(2);
 fs.mkdirSync(dir,{recursive:true});
 const out=fs.createWriteStream(path.join(dir,lo+'.jsonl.gz'));
 const z=require('node:zlib').createGzip({level:2});z.pipe(out);
 (async()=>{
 for(let i=+lo;i<+hi;i++){
  const data={};
  for(const mode of ['fixed','flex','lock','save','hold','pivot','flat','thin'])data[mode]=run(i,mode);
  if(i<+sens){data.soft=run(i,'soft');data.low=run(i,'flex',0);data.high=run(i,'flex',2);data.normal=run(i,'flex',1,0)}
  for(const m of ['pivot','hold'])assert.deepEqual(data.flex.shops.slice(0,5),data[m].shops.slice(0,5));
  assert.deepEqual(data.flex.shops.slice(0,4),data.lock.shops.slice(0,4));
  for(const d of Object.values(data))assert.deepEqual(d.themes,data.flex.themes);
  if(!z.write(JSON.stringify(data)+'\n'))await require('events').once(z,'drain');
 }
 z.end();
 })();
}
