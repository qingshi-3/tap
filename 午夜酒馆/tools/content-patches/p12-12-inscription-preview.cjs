// 接 p12-12-theme-choices.cjs；仅给描述数字指定对应效果行。百分比和上限分开标记。
// node tools/edit-content.cjs tools/content-patches/p12-12-inscription-preview.cjs
// node tools/content.cjs export --from-gen && node tools/content.cjs build
'use strict';
module.exports = (C, {get}) => {
  // 所有数字从未放大描述精确匹配。标注格式同 tools/content.cjs。
  const marks = {
    c_veteran:['1:3'], t_poi_fang:['2:3 层'],
    t_frz_shatter:['2:60'], t_hnd_steel:['1:25'], t_bld_slash:['2:50'],
    t_bld_leech:['1:60'], t_bld_bridge:['3:60'], t_dic_coin:['2:×2.2','3:×1.3'],
    t_dic_dice:['2:140'], u_core_archer:['1:50'], u_core_squire:['1:40'],
    u_core_vanguard:['2:25'], u_core_tactician:['1:25'], u_poi_apothecary:['2:5'],
    u_poi_toxblade:['1:12'], u_frz_whisper:['1:60'], u_frz_lancer:['1:20'],
    u_hnd_reserve:['1:8'], u_hnd_mentor:['1:12'], u_hnd_borrow:['1:60'],
    u_sac_acolyte:['1:12'], u_sac_necro:['1:1'], u_sac_bomber:['1:×1.7'],
    u_bld_berserker:['2:3'], u_bld_medic:['2:5'], u_bld_painbound:['1:12'],
    u_bld_pact:['2:×2'], u_bld_count:['1:80'], u_dic_highroller:['3:×3'],
    u_dic_oracle:['1:10','2:4'], u_dic_jester:['2:50'], u_dic_rebound:['1:0.15'],
    u_core_heart:['1:30'], u_core_marker:['1:40'], u_hnd_conductor:['1:10'],
    u_hnd_hoard:['1:30'], u_dic_bitter:['1:20']
  };
  for (const [id, specs] of Object.entries(marks)) {
    const t = get(id);
    let s = t.desc;
    for(const spec of specs) {
      const [,row,times,value,suffix] = /^(\d+):(×?)([\d.]+)(.*)$/.exec(spec);
      const from=times+value+suffix;
      if(!s.includes(from)) throw new Error(id+' 数字已变化 '+from);
      s=s.replaceAll(from,times+'{'+row+':'+times+value+'}'+suffix);
    }
    t.descTpl=s;
  }

  // 连乘成长按最终倍率的超额部分放大，只标最终上限。双重判定分开写次数与奖励。
  const special={
    c_shadow_follow:'在场时：紧邻右侧的队友每次出手后，自身永久 +{1:4} 攻，再补砍 {2:1} 刀。',
    u_disc_maelstrom:'在场或在手时：若换牌触发洗牌，本场每弃过 1 张牌，本回合自身伤害 +{2:15}%，其他队员 +{1:15}%。',
    t_sac_lord:'本场每退场 1 人，自身伤害 ×1.15（最终上限 ×{2:×2}），每回合额外出手 1 次（最多额外 3 次）。',
    u_frz_wisp:'在手时：队友每次命中，给 Boss 叠 {1:1} 次冰霜，每次 1 层（飞刀除外，每回合最多 {1:#4} 次）。',
    u_hnd_ambusher:'在手时：1 号位行动后，自身从手牌出手 {1:1} 次（每回合最多 {1:#1} 次）。',
    u_dic_luckycat:'回合末在手：抛币 {1:1} 次，最后一次为正面则 +2G。',
    u_dic_roulette:'抽到时掷运势，回合开始再掷 {1:1} 次（取末次）。出手时：本次伤害 + 运势 × {3:12}%。',
    u_dic_astro:'抽到时掷运势，回合开始再掷 {1:1} 次（取末次）。在场时：左邻每次出手伤害 + 运势 × {3:10}%。',
    u_dic_stargazer:'在手时：保留运势，每回合 +{1:1}（最高 6）。出手时：本次伤害 + 运势 × {3:15}%。',
    u_dic_chaser:'在场或在手时：我方出手阶段每次判定后，自身追打 {1:1} 次，正反面都算（每回合最多 {1:#3} 次）。',
    t_dic_lord:'出手时：本次伤害倍率从 1 起算，本场每次正面加 {1:0.25}，每次反面加 {1:0.1}。'
  };
  for (const [id,descTpl] of Object.entries(special)) {
    Object.assign(get(id), {descTpl, desc:descTpl.replace(/\{\d+:[×#]?([\d.]+)\}/g,'$1')});
  }
};
