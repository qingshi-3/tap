'use strict';
// 八人薄牌库。兵纹和魂印都计入四枚铭文预算，主将自带能力按正常规则处理。
module.exports = [
  {
    id: 'poison_carry', name: '剧毒·蔓延引爆', hero: 'hero_07', route: 'A',
    deck: ['t_poi_fang','u_poi_corroder','t_poi_lord','u_poi_venomlord',
      't_poi_brew','u_poi_dart','u_poi_burst','u_poi_plaguerat'],
    relics: ['r_l2_deepchill','r_poi_spread','r_poi_keep','r_poi_fuse','r_loop_ring'],
    seals: ['w_poison','w_iron','s_double',null,null,null,'w_poison',null],
    mods: ['sm_poison','sm_shield','sm_mult'],
    notes: '沼兽铺毒，巨角龙翻倍，戟酋引爆保留毒层。蔓延把首领残毒带入下一战。'
  },
  {
    id: 'poison_temper', name: '剧毒·淬炼转攻', hero: 'hero_07', route: 'B',
    deck: ['t_poi_fang','u_poi_corroder','u_poi_burst','u_poi_venomlord',
      'u_poi_toxblade','u_poi_dart','u_poi_apothecary','u_core_twinblade'],
    relics: ['r_poi_furnace','r_poi_mult','r_poi_spread','r_first_encore','r_loop_ring'],
    seals: ['w_poison','w_poison','w_iron',null,null,null,null,'s_double'],
    mods: ['sm_poison','sm_shield','sm_mult'],
    notes: '裂爪龙留手保毒，淬炼与炼毒炉把毒伤转为全队攻击，毒核放大多段直伤。'
  },
  {
    id: 'shield_frost', name: '护盾·盾山冰枪', hero: 'hero_02', route: 'A',
    deck: ['t_frz_bridge','u_frz_iceguard','u_frz_lancer','u_frz_wisp',
      'u_frz_warden','u_frz_whisper','u_core_twinblade','u_core_vanguard'],
    relics: ['r_l2_bulwark','r_first_encore','r_loop_ring','r_finisher_mask','r_retrig_scale'],
    seals: ['w_iron','w_iron','s_double',null,null,null,'w_iron',null],
    mods: ['sm_shield','sm_frost','sm_mult'],
    notes: '铁枷骑和雪狼叠盾叠霜，盾山在非攻击回合保盾，冰枪按冰霜层数收尾。'
  },
  {
    id: 'shield_combo', name: '护盾·回春连击', hero: 'hero_02', route: 'B',
    deck: ['u_core_twinblade','c_shadow_follow','u_core_tactician','u_core_vanguard',
      'u_core_echo','u_core_marker','u_core_executioner','u_frz_iceguard'],
    relics: ['r_l2_bulwark','r_retrig_scale','r_loop_ring','r_first_encore','r_combo_mult'],
    seals: ['w_iron','w_iron','s_double','w_iron',null,null,null,null],
    mods: ['sm_shield','sm_atk','sm_mult'],
    notes: '多段出手反复触发铁壁纹，堡垒盾放大护盾，回春以格挡回血，连段叠高终结伤害。'
  }
];
