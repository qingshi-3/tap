// 阶段 4：留手、换牌、献祭（docs/设计-定稿卡表.md 第 3、4、5 节）
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）';
  const set = (id, o) => Object.assign(h.get(id), { note: NOTE }, o);
  // ── 留手 ──
  set('c_veteran', { short: '在手 场上每命中永久+3', desc: '在手时：场上每命中 1 次，自身永久 +3 攻。' });
  set('t_hnd_steel', { short: '在手 场上+25%', desc: '在手时：场上队员每次出手 +25%。', effects: [E('任意出手', '增伤', 0.25, 'in_hand')] });
  set('t_hnd_gold', { enabled: false, note: NOTE + '；删除：去掉产金后和预备役完全重复' });
  set('t_hnd_bridge', { short: '在手 每次再动追打', desc: '在手时：本手每发生 1 次再动，自身从手牌出手 1 次（每手最多 2 次）。' });
  set('t_hnd_lord', { short: '每张手牌 +35%', desc: '出手时：手牌每有 1 张，本次 +35%。', effects: [E('自身出手', '增伤', 'hand*0.35', 'hand>0')] });
  set('u_hnd_bard', { short: '在手 每空位全队+12%', desc: '在手时：本手每空 1 个出战位，全队 +12%。', effects: [E('任意出手', '增伤', 'empty*0.12', 'in_hand && empty>0')] });
  set('u_hnd_reserve', { short: '回合末在手 永久+8', desc: '回合末在手：自身永久 +8 攻。' });
  set('u_hnd_purse', { short: '回合末在手 +1G', desc: '回合末在手：+1G。', effects: [E('手末', '金币', 1, 'in_hand')] });
  set('u_hnd_mentor', { short: '回合末喂手牌最高攻', desc: '回合末在手：手牌中攻击最高的另一名队员永久 +12 攻。' });
  set('u_hnd_ambusher', { short: '在手 1号位后追打', desc: '在手时：1 号位行动后，自身从手牌出手 1 次（每手 1 次）。' });
  set('u_hnd_borrow', { short: '借手牌最高攻 90%', desc: '出手时：本次 + 手牌中最高攻击的 90%。' });
  set('u_hnd_hiddenking', { short: '在手 场上×1.4', desc: '在手时：场上队员每次出手 ×1.4；本手每空 1 个出战位，再 +20%。',
    effects: [E('任意出手', '倍率', 1.4, 'in_hand'), E('任意出手', '增伤', 'empty*0.2', 'in_hand && empty>0')] });
  set('r_hnd_scale', { short: '回合末按手牌 全队永久+', desc: '回合末：每剩 2 张手牌（第 1 张不算），全队永久 +1 攻。' });
  set('r_hnd_steel', { short: '每空位 全队+25%', desc: '本手每空 1 个出战位，全队 +25%。', effects: [E('任意出手', '增伤', 'empty*0.25', 'empty>0')] });
  set('r_hnd_bridge', { short: '手牌最高攻 加到1号位', desc: '手牌中攻击最高的队员，它 80% 的攻击加到 1 号位每次出手上。' });
  set('r_hnd_grow', { short: '回合末 手牌永久+10', desc: '回合末：所有在手队员永久 +10 攻。' });
  set('r_hnd_mult', { short: '少派人 全队×2.4', desc: '本手至少空 1 个出战位时，全队 ×2.4。' });
  // ── 换牌 ──
  set('t_disc_knife', { short: '被弃蓄2刀 永久+1把', desc: '被弃时：蓄 2 把飞刀，本卡永久 +1 把。' });
  set('t_disc_sharp', { short: '被弃 永久+12 全队+40%', desc: '被弃时：自身永久 +12 攻，本回合全队 + 本卡攻击的 40%。' });
  set('t_disc_scav', { short: '被弃 王牌追打', desc: '被弃时：手牌中攻击最高的队员，随本手第一次出手追打 1 次。', effects: [E('被弃', '首击后追打', '', 'hand>0', '手牌最高攻')] });
  set('t_disc_reaper', { short: '本手每弃1张 +30%', desc: '出手时：本手每弃掉 1 张牌，本次 +30%。', effects: [E('自身出手', '增伤', 'round_discards*0.3', 'round_discards>0')] });
  set('u_disc_herald', { short: '出手全队+8 被弃+16', desc: '出手时：本回合全队 +8 攻。被弃时：本回合全队 +16 攻。', effects: [E('自身出手', '本回合加攻', 8), E('被弃', '本回合加攻', 16)] });
  set('u_disc_juggler', { short: '出手蓄1刀 被弃蓄2刀', desc: '出手时：蓄 1 把飞刀。被弃时：蓄 2 把飞刀。', effects: [E('自身出手', '飞刀', 1), E('被弃', '飞刀', 2)] });
  set('u_disc_recycler', { short: '出手取回离场1张', desc: '出手时：从离场区取回 1 张牌到手里。', effects: [E('自身出手', '取回', 1)] });
  set('u_disc_gambit', { short: '被弃 喂王牌+15', desc: '被弃时：手牌中攻击最高的队员永久 +15 攻。', effects: [E('被弃', '成长', 15, 'hand>0', '手牌最高攻')] });
  set('u_disc_shieldtoss', { short: '被弃 护盾翻倍', desc: '被弃时：小队护盾翻倍（最多 +60）。' });
  set('u_disc_bladestorm', { short: '飞刀×1.6 被弃蓄2', desc: '在场或在手时：所有飞刀 ×1.6。被弃时：蓄 2 把飞刀。' });
  set('u_disc_maelstrom', { short: '换空抽牌堆 按离场加成', desc: '在场或在手时：换牌把抽牌堆换空时，本回合全队 + 离场张数 × 15%。',
    effects: [E('任意出手', '增伤', 'exile*0.15', '(in_hand || slot>0) && climax'), E('自身出手', '增伤', 'exile*0.15', 'climax')] });
  set('r_disc_extra', { shortName: '换牌+1次', name: '换牌 B · 换牌+1次', short: '换牌次数+1', desc: '每场换牌次数 +1。' });
  set('r_disc_scale', { short: '每弃1张 全队本场+4', desc: '每弃掉 1 张牌，全队本场 +4 攻。', effects: [E('换牌', '本场加攻', 4)] });
  set('r_disc_vuln', { short: '换牌挂易伤 1号位+25%/张', desc: '每次换牌：Boss 获得易伤；本回合每弃 1 张，1 号位 +25%。',
    effects: [E('换牌动作', '易伤'), E('换牌动作', '计数', 'cards', '', '回合.破甲'), E('任意出手', '增伤', '回合.破甲*0.25', 'striker==1 && !knife && 回合.破甲>0')] });
  set('r_disc_mult', { short: '每弃1张 全队+25%', desc: '本回合每弃掉 1 张牌，全队 +25%。', effects: [E('任意出手', '增伤', 'round_discards*0.25', 'round_discards>0')] });
  // ── 献祭 ──
  set('t_sac_devour', { short: '吞左 继承15%', desc: '开打时：吞掉左侧队友（退场），永久继承它 15% 的攻击。',
    effects: [E('上阵', '计数', 1, 'has_left', '手.吞噬'), E('上阵', '吞噬', 0.15, 'has_left')] });
  set('t_sac_legacy', { shortName: '燃魂者', name: '献祭 A · 燃魂者', short: '退场 全队本场+20', desc: '退场时：全队本场 +20 攻。', effects: [E('自身退场', '本场加攻', 20)] });
  set('u_sac_fodder', { short: '退场 +30盾', desc: '退场时：小队获得 30 护盾。', effects: [E('自身退场', '护盾', 30)] });
  set('u_sac_acolyte', { short: '有人退场 永久+12', desc: '任意队员退场时：自身永久 +12 攻。' });
  set('u_sac_imp', { short: '献祭手牌最弱 继承15%', desc: '开打时：献祭手牌中攻击最低的 1 名队员（退场），永久继承它 15% 的攻击。',
    effects: [E('上阵', '献祭', '', '', '手牌最低攻'), E('上阵', '成长', 'round(last*0.15)', 'last>0', '自身')], note: NOTE + '；「自己选祭品」的交互待引擎支持（docs/设计-流派重写-献祭.md 2.1）' });
  set('u_sac_ashes', { short: '退场 本回合全队+它的攻', desc: '被吞噬或退场时：本回合全队每次出手 + 它的攻击。' });
  set('u_sac_necro', { short: '有人退场 召剑灵', desc: '在场或在手时：每有队员退场，召唤 1 名剑灵补砍（剑灵攻击 = 退场者的攻击）。' });
  set('u_sac_glutton', { short: '吞左 继承25% 退场×2', desc: '开打时：吞掉左侧队友，永久继承它 25% 的攻击；被吞者的退场时效果触发 2 次。',
    effects: [E('上阵', '计数', 1, 'has_left', '手.吞噬'), E('上阵', '吞噬', 0.25, 'has_left', '退场时×2')] });
  set('u_sac_lich', { short: '每退场1人 全队×1.4', desc: '在场或在手时：本场每有 1 名队员退场，全队 ×1.4（最多按 4 人算）。' });
  set('u_sac_bomber', { short: '×1.7 然后退场', desc: '出手时：本次 ×1.7，本手结束后自身退场（下一次洗牌回来）。', note: NOTE + '；「可以选择不退场」的交互待引擎支持' });
  set('u_sac_soulcaller', { enabled: false, note: NOTE + '；移到双流派秘宝「换牌 + 献祭」' });
  set('t_sac_bridge', { short: '有空位 召剑灵', desc: '出手时：本手每有 1 个空出战位，召唤 1 名剑灵补砍（继承它 80% 的攻击）。' });
  set('t_sac_lord', { short: '每退场1人 多出手1次', desc: '出手时：本场每有 1 名队员退场，自身本手多出手 1 次（最多 4 次）。' });
  set('r_sac_scale', { short: '每退场1人 全队本场+5', desc: '每有队员退场，全队本场 +5 攻。', effects: [E('退场', '本场加攻', 5)] });
  set('r_sac_gold', { shortName: '血契护身', name: '献祭 A · 血契护身', short: '每退场1人 +20盾', desc: '每有队员退场，小队获得 20 护盾。', effects: [E('退场', '护盾', 20)] });
  set('r_sac_bridge', { short: '每回合 牌堆最弱退场', desc: '每回合开始，抽牌堆中攻击最低的 1 名队员退场（下一次洗牌回来）。' });
  set('r_sac_mult', { short: '每次退场或召灵 +30%', desc: '本场每发生 1 次退场或召灵，全队 +30%。', effects: [E('任意出手', '增伤', '(wave_exhaust+summons)*0.3', 'wave_exhaust+summons>0')] });
  set('r_sac_encore', { short: '有退场 3号位多出手', desc: '本场已有队员退场时，3 号位每手多出手 1 次；本场每退场 1 人，3 号位 +25%。',
    effects: [E('出手次数', '额外出手', 1, 'act_slot==3 && wave_exhaust>0'), E('任意出手', '增伤', 'wave_exhaust*0.25', 'striker==3 && wave_exhaust>0')] });
};
