'use strict';
// 理想成型模板，非通关样本。铭文按队员顺序对应，未列出的位置为空。
function build(id,name,hero,route,deck,relics,seals,mods,notes) {
  const units = deck.split(' ');
  const marks = seals.split(' ');
  return {id,name,hero:'hero_'+hero,route,deck:units,relics:relics.split(' '),
    seals:units.map((_,i)=>marks[i] || null),mods:mods.split(' '),notes};
}

module.exports = [
  build('discard','换牌','03','B',
    't_disc_reaper u_disc_maelstrom t_disc_sharp t_disc_knife t_disc_scav u_disc_shieldtoss u_disc_juggler u_core_twinblade',
    'r_disc_double r_disc_mult r_disc_scale r_disc_vuln r_disc_extra',
    's_double s_double s_tactic s_tactic','sm_atk sm_shield sm_mult',
    '洗牌重触发弃牌技，堆叠本场倍率，让收割位多动。'),
  build('frost','极寒','06','A',
    'u_frz_lancer t_frz_shard u_frz_queen u_frz_warden u_frz_avalanche u_frz_chisel st_app_frost u_core_twinblade',
    'r_frz_nova r_frz_mult r_frz_keep r_frz_retrig r_frz_armor',
    's_double s_double s_resonance w_frost','sm_frost sm_frost sm_shield',
    '岩魔和冰蛇女触发冻结，女巫追加真伤，八芒星强化常规首击，双棱霜晶强化再动。'),
  build('hand','留手','06','A',
    'u_hnd_borrow c_lone_wolf u_hnd_ambusher t_hnd_steel u_hnd_bard u_hnd_conductor c_veteran t_hnd_bridge',
    'r_hnd_mult r_hnd_steel r_hnd_bridge r_hnd_grow r_hnd_horn',
    's_double s_double s_frenzy s_resonance','sm_shield sm_mult sm_atk',
    '空位增幅配合场下追击，留手养攻供前排借力。'),
  build('summon','献祭','06','A',
    't_sac_lord u_sac_lich u_sac_ashes t_sac_legacy u_sac_glutton u_sac_bomber u_sac_necro t_sac_bridge',
    'r_sac_encore r_sac_mult r_sac_bridge r_sac_gold r_l2_requiem',
    's_double s_double s_exit s_exit','sm_atk sm_mult sm_shield',
    '退场触发全队加攻与护盾，召灵叠倍率，三号位追加出手。'),
  build('blood','燃血','11','A',
    't_bld_lord u_bld_berserker t_bld_bridge u_bld_painbound u_bld_cutthroat t_bld_leech u_bld_pact u_bld_medic',
    'r_bld_bridge r_bld_mult r_bld_beat r_l2_bloodoath r_bld_scale',
    's_double s_double w_iron s_frenzy','sm_shield sm_blood sm_shield',
    '压低生命触发红叶锁血和低血增伤，靠盾与吸血再战。'),
  build('dice','奇运','12','B',
    'u_dic_jester u_dic_chaser t_dic_coin u_dic_oracle t_dic_lord u_dic_cardsharp t_dic_dice u_dic_roulette',
    'r_l2_destiny r_dic_jackpot r_dic_scale r_dic_mult r_dic_bridge',
    's_double w_iron s_double s_frenzy','sm_shield sm_atk sm_mult',
    '提高正面概率，连抛带动追击与全队增伤。'),
  build('combo','连击','01','A',
    'u_core_twinblade u_core_tactician c_grand_drummer u_core_conductor u_core_echo u_core_executioner u_core_marker c_shadow_follow',
    'r_first_encore r_retrig_scale r_combo_mult r_loop_ring r_core_crown',
    's_double s_double w_iron s_frenzy','sm_shield sm_atk sm_mult',
    '连动叠加后段伤害，露西娅每两段追斩。')
];
