// Condition on having reached a shop. No earlier fight, survival filter, or preview of sealed packs.
'use strict';
const assert=require('node:assert/strict');
const {SimRun}=require('./flow'),{HeuristicAI}=require('./ai');
const profiles=[
 ['剧毒','07','poison frost hand','B','u_poi_corroder t_poi_brew t_poi_lord u_poi_burst r_poi_fuse r_poi_keep r_poi_mult r_poi_spread'],
 ['护盾','02','frost hand discard','A','t_frz_bridge u_frz_iceguard u_frz_lancer u_core_vanguard r_l2_bulwark r_frz_armor r_first_encore r_loop_ring'],
 ['极寒','06','frost poison hand','A','u_frz_warden u_frz_chisel u_frz_avalanche u_frz_queen r_frz_nova r_frz_mult r_frz_keep r_frz_retrig'],
 ['换牌','03','discard frost poison','A','t_disc_reaper u_disc_maelstrom t_disc_sharp t_disc_knife r_disc_mult r_disc_double r_disc_scale r_disc_extra'],
 ['留手','05','hand frost poison','A','u_hnd_borrow u_hnd_conductor u_hnd_hiddenking u_hnd_ambusher r_hnd_mult r_hnd_horn r_hnd_bridge r_hnd_steel'],
 ['献祭','06','summon hand blood','A','u_sac_glutton t_sac_legacy u_sac_necro u_sac_lich r_sac_encore r_sac_mult r_sac_bridge r_l2_requiem'],
 ['燃血','11','blood summon discard','A','t_bld_lord u_bld_berserker u_bld_painbound t_bld_leech r_bld_mult r_bld_bridge r_bld_beat r_l2_bloodoath'],
 ['奇运','12','dice hand discard','B','t_dic_coin u_dic_oracle u_dic_chaser t_dic_lord r_dic_mult r_dic_scale r_dic_lucky r_dic_jackpot'],
 ['高攻金币雨','04','hand frost discard','A','c_lone_wolf c_veteran u_hnd_borrow u_core_twinblade r_loop_ring r_first_encore r_gold_chip r_spend_scale']
].map(([name,h,t,route,c])=>({name,heroId:'hero_'+h,themes:t.split(' '),route,keys:c.split(' ')}));
function inventory(G,profile,lv,seed,last=8,atPost=false,starterDraft=true){
 const p=profiles[profile],{D,META:M,E}=G;
 G.reseed(seed); const s=new SimRun(G,{...p,ascension:lv,ads:false}),ai=new HeuristicAI();
 s.startNewRun();const r=s.run, start=r.gold, rain=p.heroId==='hero_04', log=[], snapshots=[];
 r.rainLevel=0;
 const tier=x=>({B:1,A:2,S:3,SSS:3}[x.tier]||0);
 const fits=x=>String(x.theme||'').split('+').includes(p.themes[0])||p.keys.includes(x.id);
 const priority=x=> (p.keys.includes(x.id)?6:0)+(fits(x)?4:0)+tier(x)+(x.theme==='core'?1:0);
 const pick=t=>{const pool=D.getActiveShopHeroes(r.activeThemes).filter(x=>x.tier==='B'&&x.theme===t);return pool[Math.floor(G.random()*pool.length)]};
 const draft=starterDraft?r.activeThemes.map(pick):[];
 if(starterDraft)r.roster[r.roster.findIndex(x=>x.id==='st_blade')]=D.makeHeroInstance(draft[0]);
 assert.equal(r.roster.length,8);
 const snapshot=()=>{
   const bought=r.roster.filter(o=>o.kind!=='starter'),items=bought.concat(r.relics);
   const cores=[...new Set(items.filter(x=>p.keys.includes(x.id)).map(x=>x.id))];
   const score=cores.length*10+items.reduce((a,x)=>a+(fits(x)?1+tier(x)*0.35:0),0);
   snapshots.push({profile,lv,seed,wave:r.wave,stage:r.stage,score,cores,spent:log.reduce((a,x)=>a+x.spent,0),start,deck:r.roster.length,relics:r.relics.length,gold:r.gold,steps:log.length,legend:bought.filter(x=>fits(x)&&tier(x)===3).length});
 };
 for(let shop=1;shop<=last*2;shop++){
   snapshot();if(shop===last*2-Number(atPost)) break;
   const post=shop%2===1,w=r.wave,entry=r.gold;
   const rainSpent=rain&&!post&&w>=3?Math.min(4,r.gold):0;
   r.gold-=rainSpent;
   const base=(post?D.WAVE_CONFIG[w-1].outpost:D.WAVE_CONFIG[w-1]).baseReward+(r.hero.rewardDelta||0);
   const bonus=post?0:2,interest=D.interestOf(r.gold,r.hero,false).amount;
   if(!post) D.levelUpBaseCards(r.roster);
   const extra=E.onWaveClear(r.relics,{isOutpost:post,wave:w,chapter:w,heroPassive:r.hero},r.roster);
   r.gold+=base+bonus+interest+extra;
   r.totalKills++;r.lastClearedStage=post?'outpost':'boss';r.stage=post?'boss':'outpost';
   if(!post){
     r.chaptersCleared++;r.wave++;r.chapter++;
     const step=M.heroEvoStageAfter(p.heroId,w);
     if(step)s.heroEvolutionStep(step,{chooseEvolution(_s,opts){let e=opts.find(x=>x.kind==='exclusive'&&(!x.route||x.route===p.route));assert(e,JSON.stringify(opts));return e}});
   }
   s.openShop();const available=r.gold, buys=[];
   const reserve=rain?Math.min(12,4+Math.floor(shop/3)*2):5;
   const target=Math.min(7,Math.ceil(shop/2)),relTarget=Math.min(5,Math.floor((shop+1)/2));
   if(rain && r.rainLevel<3&&shop>=[3,7,11][r.rainLevel]){
    const cost=E.rainInvestment(r.rainLevel).cost;
    if(r.gold>=cost+reserve){s.spendGold(cost);r.rainLevel++;buys.push(['投资',r.rainLevel,cost])}
   }
   let rerolled=false;
   for(let k=0;k<8;k++){
     const actions=[];
     s.shop.packOffers.forEach((o,i)=>{
       if(o.sold)return;
       const pk=D.PACKS.find(y=>y.id===o.packId),cost=s.getPackCost(pk,o);
       if(pk.kind==='hero'&&r.roster.length-8>=target)return;
       const v=pk.kind==='hero'?(shop===1?50:12):pk.kind==='upgrade'?5:6;
       actions.push({i,cost,v:v+(pk.size==='big'?0.6:0),pack:pk.kind});
     });
     s.shop.goodsOffers.forEach((o,i)=>{
       if(o.sold)return; const cost=s.getGoodsOfferCost(o);
       if(o.kind==='slot'){actions.push({i,cost,v:7});return}
       if(r.relics.length>=relTarget)return;
       const x=o.tpl;
       if(!fits(x)&&!['r_spend_scale','r_wave_scale','r_first_encore','r_combo_mult','r_loop_ring','r_retrig_scale','r_gold_chip','r_finisher_mask'].includes(x.id))return;
       actions.push({i,cost,v:8+priority(x)*0.55+(r.relics.length===0&&shop>1?5:0)});
     });
     const a=actions.filter(a=>a.cost<=r.gold-(shop===1?4:reserve)).sort((a,b)=>b.v-a.v)[0];
     if(!rerolled&&shop>=3&&r.relics.length<relTarget&&(!a||a.v<7)&&r.gold>=reserve+s.shop.rerollCost+5){
       const c=s.shop.rerollCost;assert(s.rerollShop());buys.push(['刷新','货架',c]);rerolled=true;continue;
     }
     if(!a) break;
     if(!a.pack){const o=s.shop.goodsOffers[a.i];assert(s.buyGoodsOffer(a.i));buys.push([o.kind,o.modId||o.tpl.id,a.cost]);continue}
     const content=s.openPack(a.i);assert(content);let id='放弃',refund=0;
     const value=h=>priority(h)+(h.weaponRune||h.soulSeal?1:0)-(r.roster.some(x=>x.id===h.id)?2:0);
     if(content.type==='hero'){
       const unit=content.instances.sort((x,y)=>value(y)-value(x))[0];assert(unit);refund=s.pickPackHero(unit);id=unit.id;
     }else if(content.type==='upgrade'){
       const target=r.roster.slice().sort((x,y)=>value(y)-value(x))[0];
       const pref=['uu_mult','uu_atk','uu_shield','uu_'+p.themes[0]];
       const up=content.picks.slice().sort((x,y)=>(pref.includes(y.id)?1:0)-(pref.includes(x.id)?1:0))[0];
       if(up&&s.applyUpgradePick(up,target))id=up.id+'@'+target.id;
     }else{
       const mv=ai.bestInscriptionMove(s,content.picks.filter(x=>['weapon','soul'].includes(x.slot)));
       if(mv&&s.applyInscription(mv.ins,mv.t,mv.extra))id=mv.ins.id+'@'+mv.t.id;
     }
     buys.push([a.pack,id,a.cost-refund]);
   }
   assert(r.gold>=0&&r.relics.length<=5);
   assert.equal(available-r.gold,buys.reduce((a,x)=>a+x[2],0));
   log.push({shop,entry,rainSpent,base,bonus,interest,extra,spent:available-r.gold,buys,left:r.gold});
 }
 return {snapshots,log,run:r,draft:draft.map(o=>o.id)};
}
module.exports={profiles,inventory};
