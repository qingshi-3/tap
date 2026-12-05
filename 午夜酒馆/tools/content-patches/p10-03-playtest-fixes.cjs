// 阶段 10 · 试玩修正（sim/reports/2026-12-05-playtest-12runs.md）
// 赤氅青剑骑 4 遇 4 拒：门槛 3 次再动 → 2 次，加算 +60% → 独立乘区 ×1.4
// 炽焰血傀 第 5 章后刮痧：转化倍率随本场累计回血成长
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-05 试玩修正（sim/reports/2026-12-05-playtest-12runs.md）';
  const set = (id, patch) => Object.assign(h.get(id), { note: NOTE }, patch);

  set('u_core_conductor', { short: '2次再动后 全队×1.4',
    desc: '在场或在手时：本回合第 2 次再动发生后，全队本回合每次出手 ×1.4（独立乘区）。',
    effects: [
      E('再动', '计数', 1, 'in_hand || slot>0', '回合.指挥'),
      E('任意出手', '倍率', 1.4, '回合.指挥>=2'),
      E('自身出手', '倍率', 1.4, '回合.指挥>=2')
    ] });

  set('u_bld_healblade', { short: '回血转伤害 越回越痛',
    desc: '在场或在手时：小队每回复 1 点血，对 Boss 造成 3 点伤害；本场每累计回复 50 点血，倍率 +1（血满时溢出的回复也算）。这份伤害不算命中。',
    effects: [
      E('回血', '计数', 'heal_raw', '(in_hand || slot>0) && heal_raw>0', '波.血傀'),
      E('回血', '伤害', 'heal_raw*(3+floor(波.血傀/50))', '(in_hand || slot>0) && heal_raw>0')
    ] });
};
