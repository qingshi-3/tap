// 阶段 9：小恶魔可以点选祭品、殉爆死士可以选择这次不退场（docs/设计-流派重写-献祭.md 2.1）
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-02 体系重做：玩家可以在出战位上点它切换选择';
  Object.assign(h.get('u_sac_imp'), { note: NOTE,
    desc: '开打时：献祭手牌中的 1 名队员（退场），永久继承它 15% 的攻击。默认献祭攻击最低的；在出战位上再点它一下可以换祭品。' });
  Object.assign(h.get('u_sac_bomber'), { note: NOTE, short: '×1.7 然后退场（可不退）',
    desc: '出手时：本次 ×1.7，本手结束后自身退场（下一次洗牌回来）。在出战位上再点它一下可以改成「这次不退场」（也不 ×1.7）。',
    effects: [E('自身出手', '倍率', 1.7, 'choice==0'), E('自身出手', '退场', '', 'choice==0', '自身')] });
};
