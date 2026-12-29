'use strict';
// Indices match stage-builds.profiles. Order denotes selection priority, not a fixed battle formation.
// Each pair substitutes one slot in isolation. Candidates are hypotheses, not assigned strength tiers.
module.exports = {
  0: {
    title:'剧毒翻倍与保层引爆',
    why:'薇洛以初始毒启动孢囊，青环巨角龙每回合翻倍一次，翠角戟酋引爆不耗毒。碧甲裂爪龙留手保层，淬炼把回合末毒伤转为全队攻击。',
    units:['u_poi_corroder','t_poi_lord','u_poi_venomlord'],
    relics:['r_poi_spread','r_poi_mult','r_l2_deepchill','r_first_encore','r_poi_fuse'],
    uAlt:[['t_poi_brew','u_poi_dart'],['u_poi_miasma','u_poi_toxblade'],['t_poi_fang','u_poi_apothecary']],
    rAlt:[['r_poi_keep','r_poi_scale'],['r_poi_furnace','r_wave_scale'],['r_poi_scale','r_gold_chip'],['r_loop_ring','r_combo_mult'],['r_poi_furnace','r_retrig_scale']]
  },
  1: {
    title:'盾山蓄盾与积霜反攻',
    why:'霜角铁枷骑站一号位，多次出手叠盾叠冰。幽蓝雪狼补盾，黑甲霜魔将收尾。盾山在敌人未出伤时保留护盾，黑甲霜魔将依靠冰层打伤害。',
    units:['t_frz_bridge','u_frz_iceguard','u_frz_lancer'],
    relics:['r_l2_bulwark','r_first_encore','r_l2_deepchill','r_frz_keep','r_frz_mult'],
    uAlt:[['u_core_vanguard','u_disc_shieldtoss'],['u_disc_shieldtoss','t_frz_shard'],['t_frz_lord','u_core_tactician']],
    rAlt:[['r_frz_armor','r_frz_scale'],['r_loop_ring','r_retrig_scale'],['r_frz_scale','r_gold_chip'],['r_frz_armor','r_wave_scale'],['r_finisher_mask','r_combo_mult']]
  },
  2: {
    title:'低阈值冻结与回响',
    why:'冰晶岩魔和初始牌寒戟冰蛇女负责冻结，狼灵冰剑姬降低阈值，冰环霜女巫触发真伤。冻结后常规出手吃八芒星，再动吃双棱霜晶。',
    units:['u_frz_chisel','u_frz_queen','u_frz_avalanche'],
    relics:['r_l2_deepchill','r_frz_nova','r_first_encore','r_frz_retrig','r_frz_mult'],
    uAlt:[['u_frz_warden','t_frz_shard'],['u_frz_wisp','u_frz_iceguard'],['u_frz_lancer','t_frz_shatter']],
    rAlt:[['r_frz_keep','r_frz_scale'],['r_wave_scale','r_finisher_mask'],['r_loop_ring','r_combo_mult'],['r_retrig_scale','r_gold_chip'],['r_frz_scale','r_wave_scale']]
  },
  3: {
    title:'弃牌增攻与多段收割',
    why:'换掉金轮扇影客叠加全队攻击，青刃绯披风蓄飞刀，双韵音叉多触发一次被弃效果。青焰双刃将按本场触发次数放大伤害，千术增加可换次数。',
    units:['t_disc_sharp','t_disc_knife','t_disc_reaper'],
    relics:['r_disc_mult','r_disc_double','r_disc_vuln','r_first_encore','r_disc_scale'],
    uAlt:[['u_disc_herald','u_disc_gambit'],['u_disc_juggler','t_disc_scav'],['u_disc_maelstrom','u_core_tactician']],
    rAlt:[['r_wave_scale','r_combo_mult'],['r_disc_extra','r_ghost_invite'],['r_vuln_mult','r_finisher_mask'],['r_loop_ring','r_retrig_scale'],['r_spend_scale','r_gold_chip']]
  },
  4: {
    title:'单人出阵与留手借攻',
    why:'紫翼蚀月灵单独站一号位，借手中最高攻击并叠加同心金桥牌。苍蓝雄狮留手养攻，黑金炽刃王增强在手触发，琳恩独行补足攻击次数。',
    units:['u_hnd_borrow','c_veteran','u_hnd_hiddenking'],
    relics:['r_hnd_mult','r_hnd_bridge','r_first_encore','r_hnd_grow','r_hnd_steel'],
    uAlt:[['c_lone_wolf','t_hnd_lord'],['u_hnd_reserve','c_gold_broker'],['u_hnd_bard','u_hnd_conductor']],
    rAlt:[['r_wave_scale','r_core_crown'],['r_gold_chip','r_spend_scale'],['r_retrig_scale','r_combo_mult'],['r_hnd_scale','r_spend_scale'],['r_wave_scale','r_gold_chip']]
  }
};
