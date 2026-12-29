// A shop policy whose inputs are visible item descriptions and already-owned items.
// No access to the success criteria, later shops or the unopened packs.
'use strict';
const tagGroups={
 discard:'r_disc_double t_disc_knife u_disc_juggler',
 poison:'r_l2_deepchill',
 frost:'r_l2_deepchill r_l2_bulwark',
 dice:'r_l2_destiny',
 blood:'r_l2_bloodoath',
 summon:'r_l2_requiem',
 hand:'r_l2_night c_lone_wolf',
 echo:'c_shadow_follow u_core_conductor c_grand_drummer u_core_twinblade u_core_tactician u_core_echo t_dic_bridge r_first_encore r_loop_ring r_l2_chain r_retrig_scale r_combo_mult r_copy_right',
 scale:'u_core_squire c_veteran c_gold_broker c_amp_mage u_core_recruit c_shadow_follow r_hnd_grow r_first_encore r_loop_ring r_core_crown r_gold_chip r_spend_scale u_hnd_borrow',
 blade:'t_disc_knife u_disc_juggler u_disc_bladestorm r_duo_iceknife r_duo_venomknife r_combo_mult r_disc_double',
 chill:'u_frz_chisel u_frz_queen u_frz_avalanche t_frz_shatter r_frz_retrig r_frz_nova r_duo_frostvenom',
 repeat:'t_frz_bridge u_frz_chisel u_poi_corroder u_dic_jester t_bld_lord u_bld_painbound r_first_encore r_loop_ring'
};
const quality={};
for(const [v,ids] of [
 [1.5,'t_disc_knife u_poi_corroder u_dic_jester u_bld_painbound c_shadow_follow r_l2_deepchill r_disc_double r_first_encore r_loop_ring r_bld_immortal'],
 [1.05,'t_disc_sharp t_poi_brew u_poi_venomlord t_frz_bridge u_frz_chisel u_frz_lancer t_bld_lord u_hnd_borrow u_sac_lich t_sac_lord c_veteran c_gold_broker c_grand_drummer u_core_twinblade u_dic_chaser r_combo_mult r_disc_mult r_poi_spread r_poi_mult r_frz_mult r_hnd_mult r_dic_jackpot r_sac_mult r_bld_mult r_duo_frostvenom r_duo_venomknife r_duo_iceknife'],
 [.65,'r_wave_scale r_spend_scale r_gold_chip r_disc_scale r_disc_vuln r_hnd_grow r_frz_keep r_hnd_bridge r_bld_bridge r_l2_destiny r_l2_bloodoath r_l2_bulwark c_amp_mage t_poi_lord t_dic_lord t_disc_reaper u_disc_herald t_disc_scav u_dic_oracle u_hnd_reserve u_sac_necro u_sac_acolyte t_sac_devour u_bld_berserker u_core_recruit u_disc_juggler u_frz_iceguard']
])for(const id of ids.split(' '))quality[id]=v;
function createBuyer(G,flat=false){
 const index={},tags=Object.entries(tagGroups).map(([t,ids])=>[t,new Set(ids.split(' '))]);
 for(const tpl of G.D.SHOP_HEROES.concat(G.D.RELICS)){
  const facets=new Set(tpl.theme.split('+').filter(t=>t!=='core'));
  for(const [k,ids] of tags)if(ids.has(tpl.id))facets.add(k);
  index[tpl.id]={tags:[...facets],value:(flat ? .55 : quality[tpl.id]||0)+({B:.25,A:.45,S:.6,SSS:.7}[tpl.tier]||0)};
 }
 function analyze(units,relics,focus,strict,early){
  const u={},r={},qty={};
  function add(x,counts){
   qty[x.id]=(qty[x.id]||0)+1;
   for(const k of index[x.id]?.tags||[])counts[k]=(counts[k]||0)+1;
  }
  for(const h of units)if(h.kind!=='starter')add(h,u);
  for(const x of relics)add(x,r);
  // Later in the run, a premium off-theme enabler can outrank a fifth
  // same-theme card. Once an alternative has both pieces, prefer its payoffs.
  const explore=strict==='pivot';
  // Direction follows the current inventory, including a second useful theme.
  function assess(x,isRelic,owned=false){
   const q=index[x.id];if(!q)return .1;
   const n=(qty[x.id]||0)-Number(owned);
   let best=0,second=0;
   for(const k of q.tags){
    const a=(u[k]||0)-Number(owned&&!isRelic),b=(r[k]||0)-Number(owned&&isRelic);
    const link=(isRelic?a:b),peer=(isRelic?b:a);
    let v=Math.min(2,link)*.95+Math.min(2,peer)*.45+(k===focus ? .38:0);
    if(explore){
     const theme=['poison','frost','discard','hand','summon','dice','blood'].includes(k);
     if(!owned&&theme&&q.value>=1.25&&peer<2&&link<2)v+=link?1.35:1.65;
     if(peer>=2&&link>=2)v-=.7;
     if(owned&&q.value<.95)v-=.65;
    }else if(k===focus&&strict)v+=strict==='soft' ? .7:2.2;
    if(v>best){second=best;best=v}else second=Math.max(second,v);
   }
   let rating=q.value+best+second*.37;
   if(strict===true&&!q.tags.includes(focus))rating*=.52;
   if(n>0)rating-=x.id==='t_disc_knife'&&n===1 ? .35:2.4*n;
   if(x.id==='u_core_peddler')rating+=early?1.65:-.5;
   if(x.weaponRune||x.soulSeal)rating+=.42;
   return rating;
  }
  return {assess};
 }
 return {index,analyze};
}
module.exports={createBuyer};
