'use strict';
// Index 9 uses profile 0, index 10 uses profile 1. Array order is inclusion priority,
// not a forced deployment. Every pair tests one replacement at a time.
module.exports = {
  5: {
    title: '献祭回声',
    why: '亡者石门制造退场，粉刃影舞女召来剑灵，噬魂漩涡累积增伤。优先让白发红匕客站一号位，提灯冥女巫站二号回声位。',
    units: ['t_sac_lord', 'u_sac_necro', 'u_sac_acolyte'],
    relics: ['r_sac_bridge', 'r_sac_mult', 'r_sac_encore', 'r_finisher_mask', 'r_retrig_scale'],
    uAlt: [
      ['u_sac_lich', 'u_core_tactician'],
      ['t_sac_bridge', 't_sac_legacy'],
      ['u_sac_glutton', 'u_core_recruit']
    ],
    rAlt: [
      ['r_first_encore', 'r_sac_gold'],
      ['r_combo_mult', 'r_sac_scale'],
      ['r_l2_chain', 'r_duo_ambushsoul'],
      ['r_core_crown', 'r_gold_chip'],
      ['r_wave_scale', 'r_spend_scale']
    ]
  },
  6: {
    title: '燃血压线',
    why: '幽镰收割姬把生命压到三成，二号位赤瞳黑影犬放大三号位伤害。低血时靠狂怒血刃追加一号位出手，紫影星傀从掉血中成长。',
    units: ['t_bld_lord', 'u_bld_pact', 'u_bld_painbound'],
    relics: ['r_l2_bloodoath', 'r_bld_mult', 'r_bld_bridge', 'r_bld_immortal', 'r_first_encore'],
    uAlt: [
      ['u_bld_berserker', 't_bld_slash'],
      ['c_amp_mage', 't_bld_bridge'],
      ['u_bld_martyr', 'u_bld_cutthroat']
    ],
    rAlt: [
      ['r_bld_beat', 'r_combo_mult'],
      ['r_bld_scale', 'r_wave_scale'],
      ['r_loop_ring', 'r_core_crown'],
      ['r_bld_heal', 'r_gold_chip'],
      ['r_l2_chain', 'r_retrig_scale']
    ]
  },
  7: {
    title: '奇运连抛',
    why: '碧钢重装机在一号位多次连抛，赤发银弓姬追打，双刃星冠巫在判定累积后收尾。天命星轮提高正面概率，尽早启动金星圣樽。',
    units: ['u_dic_jester', 'u_dic_chaser', 't_dic_lord'],
    relics: ['r_l2_destiny', 'r_dic_jackpot', 'r_dic_mult', 'r_first_encore', 'r_dic_scale'],
    uAlt: [
      ['t_dic_coin', 'u_dic_cardsharp'],
      ['u_dic_oracle', 't_hnd_bridge'],
      ['u_dic_rebound', 'u_core_tactician']
    ],
    rAlt: [
      ['r_duo_echodice', 'r_dic_lucky'],
      ['r_combo_mult', 'r_wave_scale'],
      ['r_dic_bridge', 'r_duo_gamblershield'],
      ['r_loop_ring', 'r_l2_chain'],
      ['r_gold_chip', 'r_spend_scale']
    ]
  },
  8: {
    title: '高攻金币雨',
    why: '金盾岚剑靠购物成长，一号位再动。二号位环符白袍巫放大三号位伤害。换掉金轮扇影客叠加全队攻击，再把金币雨的增伤集中到多段出手。',
    units: ['c_gold_broker', 'c_amp_mage', 't_disc_sharp'],
    relics: ['r_first_encore', 'r_disc_double', 'r_l2_chain', 'r_disc_vuln', 'r_disc_mult'],
    uAlt: [
      ['c_veteran', 'u_core_twinblade'],
      ['u_core_echo', 'u_core_squire'],
      ['u_disc_gambit', 'u_disc_herald']
    ],
    rAlt: [
      ['r_loop_ring', 'r_core_crown'],
      ['r_duo_oldnew', 'r_disc_extra'],
      ['r_retrig_scale', 'r_combo_mult'],
      ['r_disc_scale', 'r_hnd_bridge'],
      ['r_spend_scale', 'r_gold_chip']
    ]
  },
  9: {
    title: '冰毒连爆',
    why: '薇洛起手挂毒，青环巨角龙翻毒。弃蓝焰狂蛮叠冰，冰晶岩魔达到阈值后主动冻结，触发冰封毒锥的额外毒爆。',
    units: ['u_frz_chisel', 'u_poi_corroder', 'u_frz_warden'],
    relics: ['r_duo_frostvenom', 'r_l2_deepchill', 'r_poi_spread', 'r_poi_keep', 'r_poi_fuse'],
    uAlt: [
      ['t_poi_lord', 'u_frz_lancer'],
      ['t_poi_brew', 'u_poi_dart'],
      ['u_frz_wisp', 't_frz_shard']
    ],
    rAlt: [
      ['r_l2_night', 'r_frz_nova'],
      ['r_disc_double', 'r_first_encore'],
      ['r_poi_mult', 'r_frz_mult'],
      ['r_poi_furnace', 'r_frz_keep'],
      ['r_poi_scale', 'r_gold_chip']
    ]
  },
  10: {
    title: '盾阵再动',
    why: '霜角铁枷骑在一号位反复叠盾，双盾炎剑将在二号位带动两翼。三号位白衣焰弓手利用前面累积的出手次数和朱金鬼面收尾。',
    units: ['t_frz_bridge', 'c_grand_drummer', 'u_core_tactician'],
    relics: ['r_first_encore', 'r_finisher_mask', 'r_l2_chain', 'r_retrig_scale', 'r_combo_mult'],
    uAlt: [
      ['u_frz_iceguard', 'u_core_vanguard'],
      ['u_core_echo', 'u_core_conductor'],
      ['u_frz_lancer', 'u_core_twinblade']
    ],
    rAlt: [
      ['r_loop_ring', 'r_l2_bulwark'],
      ['r_frz_mult', 'r_core_crown'],
      ['r_l2_chime', 'r_frz_armor'],
      ['r_wave_scale', 'r_gold_chip'],
      ['r_l2_deepchill', 'r_spend_scale']
    ]
  }
};
