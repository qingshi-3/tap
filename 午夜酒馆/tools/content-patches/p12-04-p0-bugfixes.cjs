// 2026-12-07 P0 修复：v2 规则失效换牌卡 + descTpl 覆写导致的文案/代码不一致 + 秘宝状态栏与旧术语清理
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-07 P0 修复（v2 适配与文案/状态对齐）';
  const set = (id, patch) => Object.assign(h.get(id), { note: NOTE }, patch);

  // 1. v2 规则失效的 2 张换牌卡
  set('u_disc_recycler', {
    short: '出手取回弃牌1张',
    desc: '出手时：从弃牌堆取回 1 张攻击最高的牌到手里。',
    descTpl: undefined,
    effects: [E('自身出手', '取回', 1, '', '弃牌堆')]
  });
  set('u_disc_maelstrom', {
    short: '换牌洗牌 本场弃牌×15%',
    desc: '在场或在手时：本回合换牌触发洗牌时，本回合全队 + 本场弃牌数 × 15%。',
    descTpl: '在场或在手时：本回合换牌触发洗牌时，本回合全队 + 本场弃牌数 × {1:15}%。',
    effects: [
      E('任意出手', '增伤', 'wave_discards*0.15', '(in_hand || slot>0) && climax'),
      E('自身出手', '增伤', 'wave_discards*0.15', 'climax')
    ]
  });

  // 2. 修复此前被旧 descTpl 覆写回旧文案的 4 张单位卡
  set('t_dic_lord', {
    short: '×(1+0.25×正面+0.1×反面)',
    desc: '出手时：本次 ×(1 + 0.25 × 本场正面次数 + 0.1 × 本场反面次数)。奇运的高潮。',
    descTpl: '出手时：本次 ×(1 + {1:0.25} × 本场正面次数 + 0.1 × 本场反面次数)。奇运的高潮。'
  });
  set('u_dic_chaser', {
    short: '每次判定 追打1次',
    desc: '在场或在手时：队员每做 1 次判定（正面反面都算），自身追打 1 次（每回合最多 3 次）。',
    descTpl: '在场或在手时：队员每做 1 次判定（正面反面都算），自身追打 1 次（每回合最多 {1:#3} 次）。'
  });
  set('u_dic_wheel', {
    short: '厄运阈值−1 必中时易伤',
    desc: '在场或在手时：厄运阈值 −1（默认满 3 层必中，最低 1 层）；每次厄运必中时，Boss 本回合易伤（受伤 ×1.4）。',
    descTpl: '在场或在手时：厄运阈值 −{1:1}（默认满 3 层必中，最低 1 层）；每次厄运必中时，Boss 本回合易伤（受伤 ×1.4）。'
  });
  set('u_sac_lich', {
    short: '退场时效果×2 每退场本场+15%',
    desc: '在场或在手时：所有「退场时」效果多触发 1 次；每有 1 名队员退场，自身本场出手 +15%。',
    descTpl: '在场或在手时：所有「退场时」效果多触发 {1:1} 次；每有 1 名队员退场，自身本场出手 +15%。'
  });

  // 3. 清理旧短描述与旧标签
  set('tok_soul', { short: '退场 全队+8%' });
  set('u_sac_imp', { tag: '献祭/成长' });

  // 4. 修复秘宝状态栏显示错误与 v1 残留术语
  set('r_retrig_scale', { status: '本场 +{round(波.倍*100)}%' });
  set('r_wave_scale', { status: '当前 +{round(倍*100)}%' });
  set('r_vuln_mult', { effects: [E('任意出手', '增伤', 0.3, 'vuln')] });
  set('r_poi_fuse', {
    short: '引爆 +30% 可削 Boss 读条',
    desc: '引爆类效果（立刻结算剧毒）的伤害算作本回合伤害，可削减 Boss 蓄力 / 回复 / 蓄怒，并且 +30%。'
  });
};
