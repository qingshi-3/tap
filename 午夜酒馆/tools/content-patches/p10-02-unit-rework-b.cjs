// 阶段 10 · 单位重做 B 批（需要引擎新机制）：docs/设计-单位重做.md 第 5、6、9、11、12 节
// 引擎新增（js/v14Effects.js / js/v14Engine.js）：
//   修正「在手时触发」「冻结阈值减半」、时机「自扣血」、变量 held_cards / wave_discard_fx / heal_raw、扣血参数「至」
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-04 单位重做 B 批（docs/设计-单位重做.md）';
  const set = (id, patch) => Object.assign(h.get(id), { note: NOTE }, patch);

  // 留手 · 黑金炽刃王：规则（第 2 层）
  set('u_hnd_hiddenking', { atk: 30, short: '在手效果触发2次', tag: '留手/规则',
    desc: '在场或在手时：所有「在手时」效果触发 2 次。',
    effects: [E('常驻', '修正', 1, 'in_hand || slot>0', '在手时触发')] });
  // 留手 · 双月金戟姬：只算留过回合的手牌
  set('t_hnd_lord', { atk: 38, short: '每张留过的手牌 +40%',
    desc: '出手时：手牌中每有 1 张上回合就在手里的牌，本次 +40%。',
    effects: [E('自身出手', '增伤', 'held_cards*0.4', 'held_cards>0')] });
  // 换牌 · 青焰双刃将：数被弃时效果，不数弃牌张数
  set('t_disc_reaper', { atk: 40, short: '每次被弃时效果 +25%',
    desc: '出手时：本场每触发 1 次「被弃时」效果，本次 +25%。',
    effects: [E('自身出手', '增伤', 'wave_discard_fx*0.25', 'wave_discard_fx>0')] });
  // 极寒 · 狼灵冰剑姬：规则
  set('u_frz_queen', { atk: 30, short: '冻结阈值减半', tag: '冻结/规则',
    desc: '在场或在手时：冻结阈值减半。',
    effects: [E('常驻', '修正', 1, 'in_hand || slot>0', '冻结阈值减半')] });
  // 燃血 · 幽镰收割姬：梭哈到 30%
  set('t_bld_lord', { atk: 38, short: '扣到30%血 每1% +5%',
    desc: '出手时：把小队血量扣到最大血量的 30%，每扣掉 1% 最大血量，本次 +5%；命中后回复本次伤害的 2%（最多 40）。血量已在 30% 以下时不扣血，本次没有加成。',
    effects: [
      E('自身出手', '扣血', 0.3, 'hp_pct>0.3', '至'),
      E('自身出手', '增伤', 'last*5/max_hp', 'last>0'),
      E('自身命中', '回血', 'min(40,floor(dealt*0.02))', 'dealt>=50')
    ] });
  // 燃血 · 紫袍焰杖巫：只奖励主动扣血
  set('u_bld_martyr', { atk: 34, short: '每次自扣血 全队本场+8%',
    desc: '在场或在手时：本场队员每主动扣 1 次血，全队本场 +8%。',
    effects: [E('自扣血', '本场增伤', 0.08, 'in_hand || slot>0')] });

  // 新传说 · 燃血：回血转伤害（不算命中，断开吸血回路）
  h.addUnit({ id: 'u_bld_healblade', theme: 'blood', tier: 'S', shortName: '炽焰血傀', name: '燃血 传说 · 炽焰血傀',
    atk: 30, cost: 5, tag: '回血/规则', short: '回血转伤害 ×3', vfx: 'pfx_blood_cleave', unitId: 'neutral_mercflamebloodwarlock', note: NOTE,
    desc: '在场或在手时：小队每回复 1 点血，对 Boss 造成 3 点伤害（血满时溢出的回复也算）。这份伤害不算命中。',
    effects: [E('回血', '伤害', 'heal_raw*3', '(in_hand || slot>0) && heal_raw>0')] }, 'u_bld_martyr');
  // 新传说 · 奇运：正面变出手次数
  h.addUnit({ id: 'u_dic_chaser', theme: 'dice', tier: 'S', shortName: '赤发银弓姬', name: '奇运 传说 · 赤发银弓姬',
    atk: 34, cost: 5, tag: '追打', short: '每次正面 追打1次', vfx: 'pfx_royal_crit', unitId: 'f1_ranged', note: NOTE,
    desc: '在场或在手时：队员每抛出 1 次正面，自身追打 1 次（每回合最多 3 次）。',
    effects: [E('奇运', '再动', '', 'win && (in_hand || slot>0)', '自身', '每回合3')] }, 'u_dic_wheel');
};
