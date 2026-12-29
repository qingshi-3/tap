// 2026-12-12 第二轮。接在 p12-12-player-copy.cjs 之后，需 v14Effects 的毒爆「减半」参数。
// node tools/edit-content.cjs tools/content-patches/p12-12-build-choices.cjs
// node tools/content.cjs export --from-gen && node tools/content.cjs build
'use strict';
module.exports = (C, {get, eff}) => {
  // 复跑时只认本轮涉及的模板和效果，保留其他字段与排序。
  function active(id, ...actions) {
    const card = get(id);
    if (!card.enabled || !card.effects.some(e => actions.includes(e.action))) {
      throw new Error('请复查效果行 ' + id);
    }
    return card;
  }

  // B 绯环影巫留给长期养成。祭徒吞人会少一份守值，给它当回合的保命用途。
  // 必须在吞噬前检查右邻，吞噬后该位已空。开打时再次触发也只给一次盾。
  Object.assign(active('u_sac_glutton', '吞噬'), {
    tag: '吞噬/护盾',
    short: '吞右邻 +28盾 继承10%',
    desc: '开打时：吞掉紧邻右侧的队友，使其退场。小队获得 28 护盾，本卡永久继承该队友 10% 的攻击。',
    effects: [
      eff('上阵', '计数', 1, 'has_left', '手.吞噬'),
      eff('上阵', '护盾', 28, 'has_left'),
      eff('上阵', '吞噬', 0.1, 'has_left')
    ]
  });

  // 在自身开始行动时检查易伤。把前两位留给斥候、易伤铭文或辅助。
  Object.assign(active('u_core_executioner', '增伤', '额外出手'), {
    tag: '易伤/再动',
    short: '3号位 对易伤多打1次',
    desc: '站 3 号位时：轮到本卡行动时，若 Boss 已有易伤，本卡额外出手 1 次。',
    effects: [eff('出手次数', '额外出手', 1, 'slot==3 && vuln')]
  });

  // 保住存量，但保留和传说「翠角戟酋」的取舍。曜金刃按毒爆系数翻倍。
  const rhino = active('u_poi_miasma', '毒爆');
  rhino.effects.find(e => e.action === '毒爆').param = '减半';
  rhino.short = '毒爆×1.5 留半毒再挂5';
  rhino.descTpl = '出手时：立刻造成 {1:1.5} 倍当前剧毒伤害，无视护盾。剧毒层数减半，向下取整。命中后：再加 5 层剧毒。';
  rhino.desc = rhino.descTpl.replace('{1:1.5}', '1.5');

  const knife = active('r_duo_venomknife', '挂毒');
  knife.effects.find(e => e.action === '挂毒').value = '4';
  knife.short = '飞刀命中 +4毒';
  knife.desc = '每把飞刀命中后，Boss +4 层剧毒。';

  const echo = active('r_retrig_scale', '计数');
  echo.effects.find(e => e.action === '计数' && e.param === '波.倍').value = '0.1';
  echo.short = '每次再动 全队本场+10%';
  echo.desc = '每次再动，全队本场出手伤害 +10%，可叠加。';
};
