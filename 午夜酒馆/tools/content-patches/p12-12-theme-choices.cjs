// 接 p12-12-build-choices.cjs。按相同价格下的取舍调整，不改基础攻击、售价、稀有度和出场条件。
// node tools/edit-content.cjs tools/content-patches/p12-12-theme-choices.cjs
// node tools/content.cjs export --from-gen && node tools/content.cjs build
'use strict';
module.exports = (C, {get, eff}) => {
  // 唯一数值来源用表格的描述模板。保留已有备注，允许补丁在同版本上重复运行。
  function adjust(id, patch) {
    const item = get(id);
    if (!item.enabled) throw new Error('模板已停用 ' + id);
    const {desc, ...rest} = patch;
    Object.assign(item, rest);
    item.desc = desc.replace(/\{\d+:[×#]?([\d.]+)\}/g, '$1');
    if (desc !== item.desc) item.descTpl = desc;
    else delete item.descTpl;
  }

  // 之前空两位仍只加 24%，低于白霜晶豹无条件的 25%。
  adjust('u_hnd_bard', {
    tag: '留手/空位',
    short: '在手 每空位全队+35%',
    desc: '在手时：本回合每空 1 个出战位，全队出手伤害 +{1:35}%。',
    effects: [eff('任意出手', '增伤', 'empty*0.35', 'in_hand && empty>0')]
  });

  // 与风柱石碑区分。反面保住原有的低增伤，额外厄运改成能挡这回合来袭的护盾。
  adjust('u_dic_cardsharp', {
    tag: '抛币/护盾',
    short: '正面+70% 反面+30%和20盾',
    desc: '出手时抛币：正面本次伤害 +{2:70}%；反面本次伤害 +{3:30}%，并获得 20 护盾。',
    effects: [eff('自身出手', '抛币'), eff('自身出手', '增伤', 0.7, 'win'),
      eff('自身出手', '增伤', 0.3, '!win'), eff('自身出手', '护盾', 20, '!win')]
  });

  // 与沙骨荒兽每轮稳定的 1G 区分。金币不受共鸣印放大。
  adjust('u_dic_luckycat', {
    short: '回合末在手 抛币正面+2G',
    desc: '回合末在手：抛币，正面 +2G，反面没有收入。',
    effects: [eff('手末', '抛币', '', 'in_hand'), eff('手末', '金币', 2, 'in_hand && win')]
  });

  // 守在低血线吃加成，不必先回血再重新压低。
  adjust('u_bld_cutthroat', {
    tag: '残血/护盾',
    short: '血≤30% ×1.8并加24盾',
    desc: '出手时：若小队血量 ≤ 30%，本次伤害 ×{1:×1.8}，并获得 24 护盾。',
    effects: [eff('自身出手', '倍率', 1.8, 'hp_pct<=0.3'), eff('自身出手', '护盾', 24, 'hp_pct<=0.3')]
  });

  // 与碧晶石魔区分。把前排留给挂毒者，重视命中、再动、兵纹时选择绯刀客。
  adjust('u_poi_burst', {
    tag: '剧毒/再动',
    short: '毒≥15 多打1次',
    desc: '轮到本卡行动时：若 Boss 已有至少 15 层剧毒，本卡额外出手 1 次。保留毒层。',
    effects: [eff('出手次数', '额外出手', 1, 'poison>=15')]
  });

  // 中途抽到的冥魔后也能用本场计数。镇魂未计入的退场同样不加成。
  adjust('u_sac_lich', {
    short: '退场技+1 本场每退场+15%',
    desc: '在场或在手时：退场者自身的「退场时」效果多触发 {1:1} 次。出手时：本场每有 1 人退场，本次伤害 +{2:15}%。',
    effects: [eff('常驻', '修正', 1, 'in_hand || slot>0', '退场时触发'),
      eff('自身出手', '增伤', '0.15*wave_exhaust', 'wave_exhaust>0')]
  });

  // 被弃时直接达到初始 8 层。之后的冻结阈值仍然按战斗规则递增。
  adjust('u_frz_warden', {
    short: '命中+3冰 被弃+8冰',
    desc: '命中后：Boss +3 层冰霜。被弃时：Boss +8 层冰霜。',
    effects: [eff('自身命中', '叠冰', 3), eff('被弃', '叠冰', 8)]
  });
  adjust('r_duo_iceknife', {
    short: '飞刀命中 +2冰',
    desc: '每把飞刀命中后，Boss +2 层冰霜。',
    effects: [eff('任意命中', '叠冰', 2, 'knife')]
  });
};
