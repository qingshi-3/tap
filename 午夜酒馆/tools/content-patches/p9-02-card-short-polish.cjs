// 展示层优化：统一卡面短描述（short），一眼看清具体数值与触发时机（留手/被弃/退场/号位），不改任何机制、数值或 effects。
'use strict';

const SHORT_UPDATES = {
  // 基础卡 & 学徒卡（默认 Lv1 具体数值；战斗内由 getShortPerk 按当前等级实时计算）
  st_blade: '纯输出',
  st_guard: '+20盾 每段+10盾',
  st_scout: '命中 挂易伤',
  st_drummer: '左侧再动',
  st_waiter: '被弃 全队+10攻',
  st_app_discard: '被弃 蓄1飞刀',
  st_app_hand: '留手末 永久+8攻',
  st_app_summon: '退场 全队+10攻',
  st_app_shield: '+20盾 +30%盾攻',
  st_app_blood: '扣5血 +30%',
  st_app_poison: '命中 +5剧毒',
  st_app_frost: '满冰冻结 否则+3冰',
  st_app_dice: '出手 运势×8攻',

  // 通用
  c_shadow_follow: '左动补砍 永久+4',
  u_core_recruit: '命中 永久+5攻',
  u_core_twinblade: '本手 行动2次',
  u_core_tactician: '每段出手 +45%',
  u_hnd_purse: '回合末留手 +1G',
  u_dic_luckycat: '留手回合末 抛币+1G',
  u_core_heart: '每相邻1人 +30%',
  u_core_marker: '挂易伤 易伤+40%',
  u_core_executioner: '3号 易伤+60% 每段+15%',

  // 换牌
  t_disc_knife: '被弃蓄2刀 永久+1',
  t_disc_sharp: '被弃 永久+12 全队+40%',
  t_disc_reaper: '每弃1张 +30%',
  u_disc_herald: '出手+8 被弃全队+16',
  u_disc_juggler: '出手1刀 被弃2刀',
  u_disc_gambit: '被弃 王牌永久+15',
  u_disc_bladestorm: '飞刀×1.6 被弃2刀',
  u_disc_maelstrom: '换空牌堆 离场×15%',
  u_disc_mirror: '开打 复制手牌王牌',

  // 盾反
  t_shd_bastion: '+50盾 1号受击成长',
  t_shd_borrow: '1号+28盾 受击+60%',
  t_shd_colossus: '耗全盾 每点+6 ×1.5',
  u_shd_squire: '+20盾 获盾永久+2',
  u_shd_tower: '+20盾 1号+45盾',
  u_shd_mirror: '+20盾 格挡反伤2%血',
  u_shd_hoarder: '留40%盾 留手+18盾',
  u_shd_aegis: '护盾翻倍 上限+80',
  u_shd_titan: '获盾全队+6 盾×1.5攻',

  // 剧毒
  t_poi_fang: '挂7毒 1号传染+3',
  t_poi_brew: '剧毒×1.25 挂4毒',
  t_poi_blood: '无毒+12 有毒吞半加攻',
  t_poi_lord: '立刻结算 2次剧毒',
  u_poi_dart: '挂6毒 毒≥10再+4',
  u_poi_apothecary: '挂4毒 留手末+5毒',
  u_poi_miasma: '爆1.5次剧毒 再挂5',
  u_poi_venomlord: '剧毒不衰减 每层+5',

  // 极寒
  t_frz_shard: '命中 +5冰霜',
  t_frz_shatter: '打冻结 +60% 永久+10',
  t_frz_bridge: '1号+22盾 8盾+1冰',
  t_frz_lord: '耗全冰 每层+10 ×1.6',
  u_frz_chisel: '满冰冻结 否则+4冰',
  u_frz_wisp: '留手 队友命中+1冰',
  u_frz_avalanche: '冻结时 扣8%最大血',
  u_frz_queen: '半冰冻结 否则+5冰',

  // 留手
  c_veteran: '留手 每命中永久+3',
  t_hnd_steel: '留手 全队+25%',
  t_hnd_bridge: '留手 每次再动追打',
  u_hnd_bard: '留手 每空位+12%',
  u_hnd_reserve: '留手回合末 永久+8',
  u_hnd_mentor: '留手 王牌永久+12',
  u_hnd_ambusher: '留手 1号后追打',
  u_hnd_borrow: '借王牌 90%攻',
  u_hnd_hiddenking: '留手 全队×1.4',
  u_hnd_conductor: '留手 全队+10%×留手',

  // 献祭
  t_sac_lord: '每退场1人 +1出手',
  u_sac_imp: '祭手牌 继承15%',
  u_sac_ashes: '退场 攻赠全队',
  u_sac_glutton: '吞左25% 退场×2',
  u_sac_lich: '每退场 全队×1.4',
  u_sac_bomber: '×1.7后退场 可切换',
  u_sac_soulcaller: '首弃最弱 改为退场',
  tok_soul: '退场 全队+10攻',

  // 燃血
  t_bld_slash: '扣8血 +50% 永久+6',
  t_bld_leech: '回16血 残血+60%',
  t_bld_bridge: '扣6血 +60% +50盾',
  u_bld_berserker: '扣5血 每失1%+3%',
  u_bld_medic: '回8血 留手回5',
  u_bld_cutthroat: '血≤30% ×1.8',
  u_bld_count: '残血+100% 吸血',
  u_bld_martyr: '扣12血 失血全队+1.5%',

  // 奇运
  t_dic_coin: '抛币 正×2.2 反厄运',
  t_dic_dice: '掷骰 +20盾/+14攻/+140%',
  u_dic_cardsharp: '抛币 +60%/+25攻',
  u_dic_jester: '连抛 正面+50%',
  u_dic_rebound: '耗厄运 每层+60%',
  u_dic_stargazer: '留手+1运 运势×15攻'
};

module.exports = (C, h) => {
  for (const [id, short] of Object.entries(SHORT_UPDATES)) {
    h.get(id).short = short;
  }
};
