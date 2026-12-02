// 阶段 4：盾反、燃血、剧毒、奇运、经济（docs/设计-定稿卡表.md 第 6–10 节）
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）';
  const set = (id, o) => Object.assign(h.get(id), { note: NOTE }, o);
  // ── 盾反 ──
  set('t_shd_bastion', { short: '+50盾 1号位挨打成长', desc: '出手时：获得 50 护盾。站 1 号位挨打后：永久 +12 护盾产量和 +15 攻。' });
  set('t_shd_spike', { short: '+25盾 按盾加攻', desc: '出手时：获得 25 护盾，本次 + 当前护盾 55% 的攻击。' });
  set('t_shd_borrow', { short: '1号位受击后 下次+60%', desc: '站 1 号位出手时：获得 28 护盾。1 号位受击后：自身下一次出手 +60%。',
    effects: [E('自身出手', '护盾', 28, 'slot==1'), E('受击', '设定', 1, 'slot==1', '蓄势'), E('自身出手', '增伤', 0.6, '蓄势>0'), E('自身出手', '设定', 0, '蓄势>0', '蓄势')] });
  set('t_shd_colossus', { short: '吃光护盾 每点+6 ×1.5', desc: '出手时：消耗全部护盾，每点 +6 攻，本次 ×1.5；每消耗 20 护盾，自身永久 +5 攻。',
    effects: [E('自身出手', '耗盾', 1, 'shield>=1'), E('自身出手', '设定', 'last', '', '手.耗'), E('自身出手', '加攻', '手.耗*6', '手.耗>0'), E('自身出手', '倍率', 1.5, '手.耗>0'), E('自身出手', '成长', 'floor(手.耗/20)*5', '手.耗>=20', '自身')] });
  set('u_shd_squire', { short: '+20盾 每次获盾永久+2', desc: '出手时：获得 20 护盾。在场或在手时：小队每获得 1 次护盾，自身永久 +2 攻。',
    effects: [E('自身出手', '护盾', 20), E('获得护盾', '成长', 2, 'in_hand || slot>0', '自身')] });
  set('u_shd_tower', { short: '+20盾 1号位+45', desc: '出手时：获得 20 护盾；站 1 号位时改为 45。' });
  set('u_shd_paladin', { short: '+20盾 回5血', desc: '出手时：获得 20 护盾，小队回复 5 血。' });
  set('u_shd_mirror', { short: '挡下攻击 打2%最大血', desc: '出手时：获得 20 护盾。在场时：护盾每挡下 Boss 一次攻击，对 Boss 造成它最大血量 2% 的伤害。' });
  set('u_shd_hoarder', { short: '回合末留40%盾 在手产盾', desc: '在场或在手时：回合末保留 40% 护盾。回合末在手：获得 18 护盾。' });
  set('u_shd_aegis', { short: '护盾翻倍(最多+80)', desc: '出手时：小队护盾翻倍（最多 +80）。' });
  set('u_shd_titan', { short: '每次获盾 全队+6', desc: '在场或在手时：小队每获得 1 次护盾，本回合全队 +6 攻。出手时：本次 + 当前护盾 1.5 倍的攻击。' });
  set('r_shd_keep', { short: '回合末留60%盾', desc: '回合末保留 60% 护盾。' });
  set('r_shd_crown', { short: '有盾 全队+盾50%攻', desc: '回合开始时没有护盾则获得 12 护盾；有护盾时，全队每次出手 + 当前护盾 50% 的攻击。' });
  set('r_shd_scale', { short: '每次获盾 全队本场+2', desc: '小队每获得 1 次护盾，全队本场 +2 攻。', effects: [E('获得护盾', '本场加攻', 2)] });
  set('r_shd_revenge', { shortName: '受击反震', name: '盾反 S · 受击反震', short: '完全挡下 打4%最大血', desc: '护盾完全挡下 Boss 攻击时，对 Boss 造成它最大血量 4% 的伤害。' });
  set('r_shd_mult', { short: '每20盾 全队+20%', desc: '小队每有 20 护盾，全队 +20%。', effects: [E('任意出手', '增伤', 'floor(shield/20)*0.2', 'shield>=20')] });
  // ── 燃血 ──
  set('t_bld_slash', { short: '扣8血 +50% 永久+6', desc: '出手时：小队扣 8 血，本次 +50%，自身永久 +6 攻。', effects: [E('自身出手', '扣血', 8), E('自身出手', '增伤', 0.5), E('自身出手', '成长', 6, '', '自身')] });
  set('t_bld_leech', { short: '回16血 低血+60%', desc: '出手时：小队回复 16 血；小队血量 ≤ 80% 时，本次 +60%。', effects: [E('自身出手', '增伤', 0.6, 'hp_pct<=0.8'), E('自身出手', '回血', 16)] });
  set('t_bld_bridge', { short: '扣6血 +60% +50盾', desc: '出手时：小队扣 6 血，本次 +60%，获得 50 护盾。', effects: [E('自身出手', '扣血', 6), E('自身出手', '护盾', 50), E('自身出手', '增伤', 0.6)] });
  set('t_bld_lord', { short: '每损失1% +3%', desc: '小队每损失 1% 血量，本次 +3%；命中后回复本次伤害 1% 的血（每次最多 20）。',
    effects: [E('自身出手', '增伤', 'lost_pct*0.03', 'lost_pct>0'), E('自身命中', '回血', 'min(20,floor(dealt*0.01))', 'dealt>=100')] });
  set('u_bld_berserker', { short: '扣5血 每损失1%+3%', desc: '出手时：小队扣 5 血；小队每损失 1% 血量，本次 +3%。', effects: [E('自身出手', '扣血', 5), E('自身出手', '增伤', 'lost_pct*0.03', 'lost_pct>0')] });
  set('u_bld_medic', { short: '回8血 在手回5', desc: '出手时：小队回复 8 血。回合末在手：回复 5 血。' });
  set('u_bld_cutthroat', { short: '血量≤30% ×1.8', desc: '小队血量 ≤ 30% 时：本次 ×1.8。', effects: [E('自身出手', '倍率', 1.8, 'hp_pct<=0.3')] });
  set('u_bld_painbound', { short: '每次掉血 永久+12', desc: '小队每次掉血：自身永久 +12 攻。' });
  set('u_bld_pact', { short: '扣6血 右侧×2', desc: '出手时：小队扣 6 血，紧邻右侧队友本次 ×2。' });
  set('u_bld_count', { short: '低血 +100% 吸血', desc: '小队血量 ≤ 70% 时：本次 +100%；命中后回复 8 + 本次伤害 3% 的血（最多 18）。',
    effects: [E('自身出手', '增伤', 1, 'hp_pct<=0.7'), E('自身命中', '回血', 'min(18,8+floor(dealt*0.03))')] });
  set('u_bld_martyr', { short: '扣12血 每损失1% 全队+1.5%', desc: '出手时：小队扣 12 血。在场或在手时：小队每损失 1% 血量，全队 +1.5%。',
    effects: [E('自身出手', '扣血', 12), E('自身出手', '增伤', 'lost_pct*0.015', 'lost_pct>0'), E('任意出手', '增伤', 'lost_pct*0.015', 'lost_pct>0')] });
  set('r_bld_scale', { short: '每次掉血 全队本场+4', desc: '每次掉血，全队本场 +4 攻。', effects: [E('掉血', '本场加攻', 4)] });
  set('r_bld_heal', { short: '每第3次出手 回10血', desc: '每第 3 次出手，小队回复 10 血。', effects: [E('任意出手', '回血', 10, 'hit%3==0')] });
  set('r_bld_bridge', { short: '低血 1号位多出手+50%', desc: '小队血量 ≤ 70% 时：1 号位每手多出手 1 次，并 +50%。',
    effects: [E('出手次数', '额外出手', 1, 'act_slot==1 && hp_pct<=0.7'), E('任意出手', '增伤', 0.5, 'striker==1 && hp_pct<=0.7')] });
  set('r_bld_mult', { short: '每损失10% 全队+18%', desc: '小队每损失 10% 血量，全队 +18%。', effects: [E('任意出手', '增伤', 'floor(lost_pct/10)*0.18', 'lost_pct>=10')] });
  set('r_bld_immortal', { short: '锁1血 之后全队×3', desc: '每场第一次受到致命伤时锁 1 血，之后本场全队 ×3。' });
  // ── 剧毒 ──
  set('t_poi_fang', { short: '挂7毒 1号位传染', desc: '命中后：Boss +7 层剧毒。站 1 号位时：本回合之后队友每次命中，再 +3 层。' });
  set('t_poi_blood', { short: '吞毒换攻', desc: '出手时：Boss 没有剧毒就挂 12 层；有就吞掉一半，每层让自身永久 +3 攻、本回合全队 +5 攻。' });
  set('t_poi_lord', { short: '立刻结算2次毒伤', desc: '出手时：立刻结算 2 次剧毒伤害（不减层数，无视护盾）。' });
  set('u_poi_dart', { short: '挂6毒 10层以上+4', desc: '命中后：Boss +6 层剧毒；Boss 已有 10 层以上时，再 +4 层。' });
  set('u_poi_apothecary', { short: '挂4毒 在手回合末挂5', desc: '命中后：Boss +4 层剧毒。回合末在手：Boss +5 层剧毒。' });
  set('u_poi_plaguerat', { short: '挂3毒 被弃挂8', desc: '命中后：Boss +3 层剧毒。被弃时：Boss +8 层剧毒。' });
  set('u_poi_toxblade', { short: '每5层毒 +12攻', desc: '出手时：Boss 每有 5 层剧毒，本次 +12 攻。', effects: [E('自身出手', '加攻', 'floor(poison/5)*12', 'poison>=5')] });
  set('u_poi_miasma', { short: '结算1.5次 清空再挂', desc: '出手时：立刻结算 1.5 次剧毒伤害，然后清空毒层。命中后：Boss +5 层剧毒。' });
  set('u_poi_corroder', { short: '每层毒 +2%', desc: '出手时：Boss 每有 1 层剧毒，本次 +2%。命中后：Boss +8 层剧毒。', effects: [E('自身出手', '增伤', 'poison*0.02', 'poison>0'), E('自身命中', '挂毒', 8)] });
  set('u_poi_venomlord', { short: '毒不衰减 每层+5', desc: '在场或在手时：剧毒结算后不再衰减，每层剧毒伤害 +5。命中后：Boss +6 层剧毒。' });
  set('r_poi_furnace', { short: '毒结算 全队本场+2%毒伤', desc: '每次回合末剧毒结算后，全队本场 + 毒伤 2% 的攻击。', effects: [E('毒结算', '本场加攻', 'max(1,floor(tick*0.02))', 'tick>0')] });
  set('r_poi_keep', { short: '剧毒不衰减', desc: '回合末剧毒不再衰减。' });
  set('r_poi_scale', { short: '每层毒伤+1', desc: '每层剧毒伤害 +1。', effects: [E('常驻', '修正', 1, '', '单层毒伤')] });
  set('r_poi_spread', { short: '命中中毒Boss +4毒', desc: '任意队员命中中毒的 Boss 时，再 +4 层剧毒。' });
  set('r_poi_mult', { short: '每10层毒 +20%', desc: 'Boss 每有 10 层剧毒，全队直伤和毒伤 +20%。',
    effects: [E('任意出手', '增伤', 'floor(poison/10)*0.2', 'poison>=10'), E('常驻', '修正', '1+floor(poison/10)*0.2', 'poison>=10', '毒伤倍率')] });
  // ── 奇运 ──
  set('t_dic_coin', { short: '正面×2.2 反面厄运+1', desc: '出手时抛币：正面本次 ×2.2；反面厄运额外 +1。' });
  set('t_dic_dice', { short: '掷骰 三档都有收益', desc: '出手时掷骰：1–2 点获得 20 护盾，3–4 点自身永久 +14 攻，5–6 点本次 +140%。',
    effects: [E('自身出手', '掷骰'), E('自身出手', '增伤', 1.4, 'roll>=5'), E('自身出手', '成长', 14, 'roll>=3 && roll<=4', '自身'), E('自身出手', '护盾', 20, 'roll<=2')] });
  set('t_dic_lord', { short: '每次正面 +45%', desc: '出手时：本场每有 1 次正面，本次 +45%。', effects: [E('自身出手', '增伤', 'gamble_wins*0.45', 'gamble_wins>0')] });
  set('u_dic_cardsharp', { short: '正面+60% 反面+25攻', desc: '出手时抛币：正面本次 +60%；反面本次 +25 攻。', effects: [E('自身出手', '抛币'), E('自身出手', '增伤', 0.6, 'win'), E('自身出手', '加攻', 25, '!win')] });
  set('u_dic_oracle', { short: '每次正面 永久+6', desc: '每次正面：自身永久 +6 攻。' });
  set('u_dic_jester', { short: '连抛 每次正面+50%', desc: '出手时连续抛币直到反面（最多 4 次），每次正面本次 +50%。', effects: [E('自身出手', '连抛', 4), E('自身出手', '增伤', 'last*0.5', 'last>0')] });
  set('u_dic_rebound', { short: '按厄运层数× 然后清空', desc: '出手时：本次 ×(1 + 0.6 × 厄运层数)，然后清空厄运。', effects: [E('自身出手', '倍率', '1+0.6*bad_luck', 'bad_luck>0'), E('自身出手', '清厄运', '', 'bad_luck>0')] });
  set('u_dic_wheel', { short: '厄运满2层必中', desc: '在场或在手时：厄运满 2 层就必中；每次正面，本回合全队 +40 攻。' });
  set('r_dic_lucky', { short: '开局厄运+2', desc: '每场开局厄运 +2。' });
  set('r_dic_scale', { short: '每次判定 全队本场+3', desc: '每次判定（正反都算），全队本场 +3 攻。', effects: [E('奇运', '本场加攻', 3)] });
  set('r_dic_bridge', { short: '每次正面 手牌永久+15', desc: '每次正面：随机 1 张手牌永久 +15 攻。', effects: [E('奇运', '成长', 15, 'win', '随机手牌')] });
  set('r_dic_mult', { short: '首次出手抛币 正面全队+60%', desc: '每手第一次出手时抛币：正面则本手全队 +60%。',
    effects: [E('任意出手', '抛币', '', '手.判==0'), E('任意出手', '设定', 'win ? 2 : 1', '手.判==0', '手.判'), E('任意出手', '增伤', 0.6, '手.判==2')] });
  set('r_dic_jackpot', { short: '2次正面后 全队×2.2', desc: '本场累计 2 次正面后，本场之后全队 ×2.2。',
    effects: [E('奇运', '计数', 1, 'win && gamble_wins>=2 && 波.鸿运==0', '波.鸿运'), E('任意出手', '倍率', 2.2, '波.鸿运>0')] });
  // ── 经济（通用卡池） ──
  set('t_dic_bridge', { theme: 'core', short: '花2G 左侧再动', desc: '出手时：持有 ≥ 2G 就花 2G，让左侧队员立刻再出手 1 次；50% 概率返还 4G。' });
  set('u_dic_highroller', { theme: 'core', short: '花3G 赌×3', desc: '出手时：持有 ≥ 3G 就花 3G 抛币，正面本次 ×3 并返还 6G。' });
  set('u_dic_luckycat', { theme: 'core', short: '回合末在手 抛币+1G', desc: '回合末在手：抛币，正面 +1G。', effects: [E('手末', '抛币', '', 'in_hand'), E('手末', '金币', 1, 'in_hand && win')] });
  set('u_hnd_purse', { theme: 'core' });
};
