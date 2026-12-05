// 阶段 10 · 弱势流派（试玩 + sim 都垫底）
// 献祭：起步慢 → 献祭入门卡自己会退场，第 1 章就有退场可用
// 奇运：下限低 → 反面也有收益（不加正面上限）
// 引擎：新增变量 gamble_losses（本波反面次数），js/v14Engine.js gamble()
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-05 弱势流派下限（献祭起步 / 奇运反面收益）';
  const set = (id, patch) => Object.assign(h.get(id), { note: NOTE }, patch);

  // 献祭入门：自带退场，喂给红匕客 / 提灯 / 粉刃影舞女
  set('st_app_summon', { short: '出手后退场 全队本场+%',
    desc: '出手后：本回合结束自身退场（下一次洗牌回来）。退场时：全队本场 +6%（每升 1 级 +2%）。',
    effects: [
      E('自身出手', '退场', '', '', '自身'),
      E('自身退场', '本场增伤', '0.06+0.02*lv')
    ] });

  // 奇运普通：反面不再空过
  set('t_dic_coin', { short: '正面×2.2 反面×1.3',
    desc: '出手时抛币：正面本次 ×2.2；反面本次 ×1.3，厄运额外 +1。',
    effects: [
      E('自身出手', '抛币'),
      E('自身出手', '倍率', 2.2, 'win'),
      E('自身出手', '倍率', 1.3, '!win'),
      E('自身出手', '厄运', 1, '!win')
    ] });

  // 奇运传说：反面算半次
  set('t_dic_lord', { short: '每次正面+45% 反面+20%',
    desc: '出手时：本场每有 1 次正面，本次 +45%；每有 1 次反面，本次 +20%。',
    effects: [E('自身出手', '增伤', 'gamble_wins*0.45+gamble_losses*0.2', 'gamble_wins+gamble_losses>0')] });
};
