// Post-purchase measurement only. The buyer never receives these recipes.
'use strict';
const breakdown=[
 ['剧毒','u_poi_corroder t_poi_brew','t_poi_fang t_poi_lord u_poi_miasma u_poi_venomlord u_poi_apothecary u_poi_dart','r_poi_spread r_l2_deepchill r_poi_keep','r_poi_mult r_poi_furnace r_poi_scale r_first_encore r_loop_ring'],
 ['换牌','t_disc_knife t_disc_sharp','t_disc_knife t_disc_sharp u_disc_gambit u_disc_herald u_disc_juggler t_disc_reaper u_disc_maelstrom','r_disc_double r_disc_mult r_disc_vuln','r_disc_scale r_disc_extra r_disc_double r_disc_mult r_combo_mult r_disc_vuln r_duo_oldnew'],
 ['冰盾','t_frz_bridge u_frz_iceguard','u_frz_lancer t_frz_lord t_frz_shard u_frz_chisel u_frz_warden','r_frz_mult r_frz_scale r_l2_deepchill','r_frz_keep r_l2_bulwark r_first_encore r_loop_ring r_frz_armor'],
 ['冻结','u_frz_chisel u_frz_queen','u_frz_avalanche t_frz_shatter u_frz_warden u_frz_chisel t_frz_shard','r_frz_nova r_frz_retrig','r_l2_deepchill r_first_encore r_loop_ring r_frz_mult r_frz_retrig r_frz_nova'],
 ['留手','u_hnd_borrow c_lone_wolf t_hnd_lord','c_veteran u_hnd_reserve u_hnd_hiddenking u_hnd_bard u_hnd_mentor t_hnd_steel','r_hnd_mult r_hnd_bridge','r_hnd_steel r_first_encore r_hnd_grow r_hnd_bridge r_hnd_mult r_hnd_scale'],
 ['献祭','t_sac_lord u_sac_lich u_sac_necro u_sac_acolyte','u_sac_imp u_sac_glutton t_sac_devour u_sac_bomber u_sac_lantern','r_sac_mult r_sac_bridge r_sac_encore','r_sac_gold r_sac_scale r_l2_requiem r_sac_bridge r_sac_encore r_sac_mult r_first_encore'],
 ['燃血','t_bld_lord u_bld_painbound u_bld_berserker','u_bld_pact u_bld_berserker t_bld_lord t_bld_bridge t_bld_slash u_bld_cutthroat','r_bld_immortal r_bld_mult r_l2_bloodoath','r_bld_bridge r_bld_mult r_bld_immortal r_bld_beat r_bld_scale r_l2_bloodoath r_first_encore'],
 ['奇运','u_dic_jester t_dic_lord u_dic_chaser','u_dic_jester t_dic_coin u_dic_oracle u_dic_cardsharp t_dic_dice','r_dic_jackpot r_l2_destiny','r_dic_scale r_dic_mult r_first_encore r_dic_bridge r_dic_jackpot r_l2_destiny'],
 ['追击','c_shadow_follow u_core_twinblade','c_grand_drummer u_core_echo u_core_conductor u_core_tactician t_frz_bridge u_frz_chisel u_core_recruit t_dic_bridge','r_first_encore r_loop_ring','r_l2_chain r_combo_mult r_retrig_scale r_copy_right r_first_encore r_loop_ring'],
 ['冰毒','u_poi_corroder t_poi_brew u_poi_apothecary t_poi_fang','u_frz_chisel t_frz_shard u_frz_warden t_frz_bridge','r_duo_frostvenom','r_poi_keep r_poi_spread r_l2_deepchill r_poi_mult r_first_encore r_frz_retrig'],
 ['毒刀','t_disc_knife u_disc_juggler','u_poi_corroder t_poi_brew t_poi_lord u_poi_venomlord','r_duo_venomknife','r_disc_double r_combo_mult r_l2_deepchill r_poi_mult r_poi_keep'],
 ['冰刀','t_disc_knife u_disc_juggler','u_frz_lancer u_frz_chisel t_frz_bridge','r_duo_iceknife','r_disc_double r_combo_mult r_l2_deepchill r_frz_mult r_frz_keep'],
 ['献祭','t_sac_lord u_sac_lich u_sac_necro u_sac_acolyte','t_sac_lord u_sac_lich u_sac_necro u_sac_acolyte','r_sac_bridge','r_sac_mult r_sac_encore r_l2_requiem'],
 ['盾阵再动','t_frz_bridge','c_grand_drummer','r_first_encore r_loop_ring','r_combo_mult r_retrig_scale r_finisher_mask'],
 ['高攻再动','c_gold_broker u_core_recruit c_shadow_follow','c_amp_mage c_grand_drummer u_core_echo u_core_squire','r_loop_ring r_first_encore','r_gold_chip r_combo_mult r_retrig_scale r_l2_chain r_spend_scale r_core_crown']
];
const clauses=breakdown.map(([name,...roles])=>roles.map(s=>new Set(s.split(' '))));
function pair(a,b,items){
 for(let i=0;i<items.length;i++)if(a.has(items[i]))for(let j=0;j<items.length;j++)if(i!==j&&b.has(items[j])&&(items[i]!==items[j]||items[i]==='t_disc_knife'))return [items[i],items[j]];
}
function judge(units,relics){
 const goals=[];
 for(let i=0;i<clauses.length;i++){
  const [a,b,c,d]=clauses[i],u=pair(a,b,units),r=u&&pair(c,d,relics);
  if(r)goals.push([breakdown[i][0],...u,...r]);
 }
 const h=new Set(units.concat(relics)),knife=units.filter(x=>x==='t_disc_knife').length;
 const three=knife>=1&&h.has('r_disc_double')&&(knife>=2||['t_disc_sharp','u_disc_herald','u_disc_gambit'].some(x=>h.has(x)));
 const flags=[three,three&&h.has('r_combo_mult'),['u_poi_corroder','u_poi_venomlord','r_poi_mult','r_l2_deepchill'].every(x=>h.has(x)),
 ['u_frz_chisel','u_poi_corroder','r_l2_deepchill','r_poi_spread','r_poi_keep'].every(x=>h.has(x)),
 ['t_bld_lord','u_bld_painbound','r_l2_bloodoath','r_bld_bridge','r_bld_immortal','r_first_encore'].every(x=>h.has(x))];
 if(flags[3])goals.push(['冰毒','u_frz_chisel','u_poi_corroder','r_l2_deepchill','r_poi_spread','r_poi_keep']);
 return {goals,flags:flags.map(Number)};
}
module.exports={judge,breakdown};
