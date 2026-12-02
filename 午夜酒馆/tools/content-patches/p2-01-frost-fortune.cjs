// 体系重做 阶段 2：极寒主动冻结的基础冻结卡、毒层翻倍改开打时、占星骰士改为运势卡
module.exports = (C, h) => {
  h.addUnit({
    id: 'u_frz_chisel', theme: 'frost', tier: 'B', shortName: '凿冰卫', name: '极寒 B · 凿冰卫',
    atk: 36, cost: 4, tag: '冻结', short: '够阈值就冻结 否则+4冰',
    desc: '出手时：如果 Boss 冰霜达到冻结阈值，消耗阈值层数，冻结 Boss（本回合跳过行动、不计入狂暴倒计时）；否则 Boss +4 层冰霜。',
    unitId: 'f6_seismicelemental', vfx: 'pfx_ice_spikes',
    effects: [h.eff('自身出手', '冻结', 1), h.eff('自身出手', '叠冰', 4, 'last==0')],
    note: '2026-12-02 体系重做：冻结改为主动，商店里最基础的冻结卡（docs/设计-定稿卡表.md 1.1）'
  }, 'u_frz_iceguard');

  // 毒层翻倍：翻倍改为开打时触发（每手每张一次，不会被再动放大）
  const dbl = h.get('t_poi_brew');
  for (const e of dbl.effects) {
    if (e.action === '修正' || e.action === '倍率' || /毒层|×|\*/.test(e.value + e.param)) { /* 下面统一检查 */ }
  }
  console.log('毒层翻倍原效果：', JSON.stringify(dbl.effects));
};
