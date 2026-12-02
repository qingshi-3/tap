module.exports = (C, h) => {
  const dbl = h.get('t_poi_brew');
  const e2 = dbl.effects.find((e) => e.value === 'ceil(poison*0.25)');
  e2.trigger = '上阵'; // 开打时：每手每张一次，不会被再动放大
  dbl.desc = '开打时：Boss 剧毒 ×1.25。命中后：Boss +4 层剧毒；剧毒毒死 Boss 时，本卡挂毒永久 +2 层。';
  dbl.short = '开打毒×1.25 命中挂4';
  dbl.note = '2026-12-02 体系重做：毒层翻倍改为开打时触发（docs/设计-流派重写-剧毒.md 2.1）';

  const astro = h.get('u_dic_roulette');
  console.log('占星骰士原：', astro.desc, JSON.stringify(astro.effects));
  astro.effects = [
    h.eff('回合开始', '掷运势', 1, 'in_hand'),
    h.eff('被抽到', '掷运势', 1),
    h.eff('自身出手', '加攻', 'fortune*12')
  ];
  astro.desc = '回合开始：掷出运势（1–6）。出手时：本次 + 运势 × 12 攻。';
  astro.short = '运势×12攻';
  astro.tag = '运势';
  astro.note = '2026-12-02 体系重做：重做为运势卡（docs/设计-定稿卡表.md 9.1）';
};
