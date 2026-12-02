// 阶段 5：新卡、双流派秘宝、第 2 层秘宝（docs/设计-定稿卡表.md 第 1–9 节的 🆕、第 11、12 节）
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-02 体系重做：新卡（docs/设计-定稿卡表.md）';
  const TCN = { core: '通用', hand: '留手', discard: '换牌', summon: '献祭', shield: '盾反', blood: '燃血', poison: '剧毒', frost: '极寒', dice: '奇运' };
  const UCOST = { B: 4, A: 5, S: 5, SSS: 7 };
  const RCOST = { B: 4, A: 5, S: 6, SSS: 7 };
  const unit = (id, theme, tier, shortName, atk, tag, short, desc, unitId, vfx, effects, after) =>
    h.addUnit({ id, theme, tier, shortName, name: `${TCN[theme]} ${tier} · ${shortName}`, atk, cost: UCOST[tier], tag, short, desc, unitId, vfx, effects, note: NOTE }, after);
  const iconOf = (id) => h.get(id).icon;
  const relic = (id, theme, tier, shortName, cat, short, desc, icon, vfx, effects, extra = {}) => {
    const themeName = theme.includes('+') ? theme.split('+').map((t) => TCN[t]).join('+') : TCN[theme];
    return h.addRelic(Object.assign({ id, theme, tier, shortName, name: `${themeName} ${tier} · ${shortName}`, cost: RCOST[tier], cat, short, desc, icon, vfx, effects, note: NOTE }, extra));
  };

  // ── 衍生卡（不进商店）──
  h.addUnit({ id: 'tok_soul', kind: 'token', theme: 'summon', tier: 'B', shortName: '残魂', name: '衍生 · 残魂', atk: 10, cost: 0, tag: '衍生/祭品',
    short: '退场时 全队本回合+10', desc: '临时卡（本场有效，离场即消失）。被吞噬或退场时：本回合全队 +10 攻。',
    unitId: 'neutral_shadow1', vfx: 'pfx_void_scythe', effects: [E('自身退场', '本回合加攻', 10)], note: NOTE });

  // ── 通用 ──
  unit('u_core_echo', 'core', 'B', '回声鼓手', 24, '连携/再动', '右侧再动', '行动后：让右侧队员再出手 1 次。',
    'neutral_mercsongweaver', 'pfx_magic_circle', [E('自身行动后', '再动', '', '', '右')]);
  unit('u_core_heart', 'core', 'A', '阵心骑士', 44, '王牌/站位', '每个相邻队员 +30%', '出手时：相邻每有 1 名队员，本次 +30%。',
    'f1_tank', 'pfx_holy_pillar', [E('自身出手', '增伤', 'adj*0.3', 'adj>0')]);
  unit('u_core_marker', 'core', 'B', '标记猎手', 34, '易伤/铺垫', '挂易伤 已易伤+40%', '命中后：Boss 获得易伤；Boss 已经易伤时，本次 +40%。',
    'neutral_tribalranged1', 'pfx_thrust', [E('自身出手', '增伤', 0.4, 'vuln'), E('自身命中', '易伤')]);
  unit('u_core_executioner', 'core', 'A', '处刑者', 42, '易伤/收割', '3号位 易伤+60% 每段+15%', '站 3 号位出手时：Boss 易伤时本次 +60%；本手每已出手 1 次，再 +15%。',
    'neutral_swordofakrane', 'pfx_thrust', [E('自身出手', '增伤', 0.6, 'slot==3 && vuln'), E('自身出手', '增伤', '(hit-1)*0.15', 'slot==3 && hit>1')]);
  // ── 留手 ──
  unit('u_hnd_conductor', 'hand', 'A', '军乐长', 30, '在手/指挥', '在手 全队+10% 每张在手卡+10%', '在手时：场上队员每次出手 +10%；手牌中每有 1 张其他「在手时」卡，再 +10%。',
    'neutral_mercazurehorn', 'pfx_magic_circle', [E('任意出手', '增伤', '0.1+aura_cards*0.1', 'in_hand')]);
  unit('u_hnd_hoard', 'hand', 'A', '厚积者', 38, '蓄养/兑现', '每留1回合 +30%', '出手时：本场它每在手里留过 1 回合，本次 +30%。',
    'neutral_golemstone', 'pfx_holy_pillar', [E('自身出手', '增伤', 'held*0.3', 'held>0')]);
  // ── 换牌 ──
  unit('u_disc_mirror', 'discard', 'A', '镜影', 30, '影子牌', '开打 复制手牌最高攻', '开打时：把手牌中攻击最高的 1 张复制成临时卡（本场有效，离场即消失；被弃时触发原卡的被弃效果）。',
    'neutral_prismaticillusionist', 'pfx_magic_circle', [E('上阵', '复制手牌', 1)]);
  // ── 献祭 ──
  unit('u_sac_lantern', 'summon', 'B', '招魂灯', 26, '吞噬/祭品', '开打 生成残魂', '开打时：手里生成 1 张临时「残魂」（攻击 10；被吞噬或退场时，本回合全队 +10 攻；离场即消失）。',
    'neutral_tribalcaster', 'pfx_void_scythe', [E('上阵', '生成', 1, '', 'tok_soul')]);
  // ── 剧毒 ──
  unit('u_poi_burst', 'poison', 'A', '毒爆刺客', 40, '毒转攻', '毒≥30 本次×2', '出手时：Boss 剧毒 ≥ 30 层时，本次 ×2。',
    'f2_melee', 'pfx_dagger_flurry', [E('自身出手', '倍率', 2, 'poison>=30')]);
  // ── 奇运 ──
  unit('u_dic_bitter', 'dice', 'B', '苦尽者', 40, '厄运', '每层厄运 +15攻', '出手时：每有 1 层厄运，本次 +15 攻（不清空）。',
    'neutral_tribalmelee2', 'pfx_star_fall', [E('自身出手', '加攻', 'bad_luck*15', 'bad_luck>0')]);
  unit('u_dic_astro', 'dice', 'A', '星盘学者', 34, '运势/站位', '运势≥5 右侧+50%', '回合开始：掷出运势。运势 ≥ 5 时，紧邻右侧队友本回合 +50%。',
    'neutral_xyle03', 'pfx_star_fall', [E('回合开始', '掷运势', 1, 'in_hand'), E('被抽到', '掷运势', 1),
      E('任意出手', '增伤', 0.5, 'fortune>=5 && slot>0 && striker==slot+1')]);
  unit('u_dic_stargazer', 'dice', 'B', '观星者', 28, '运势/在手', '在手运势+1 运势×15攻', '在手时：自身的运势不重掷，每回合 +1（最多 6）。出手时：本次 + 运势 × 15 攻。',
    'neutral_xyle01', 'pfx_star_fall', [E('回合开始', '掷运势', 1, 'in_hand', 'hold'), E('被抽到', '掷运势', 1), E('自身出手', '加攻', 'fortune*15', 'fortune>0')]);

  // ── 流派新秘宝 ──
  relic('r_frz_armor', 'frost', 'A', '寒甲', 'rule', '每层冰 Boss伤害-2%', 'Boss 每有 1 层冰霜，它对小队的伤害额外 −2%（和原有每层 −5% 叠加，最低打到 40%）。',
    iconOf('r_frz_keep'), 'fxFrozenIceBlock', [E('常驻', '修正', 0.02, '', '冰霜减伤')], { requiresSource: 'frost' });
  relic('r_core_crown', 'core', 'S', '王者之证', 'mult', '攻击最高的队员 +40%', '全队攻击最高的队员，每次出手 +40%。',
    iconOf('r_retrig_scale'), 'fx_f1_holyimmolation', [E('任意出手', '增伤', 0.4, 'striker_atk>=max_atk')]);
  relic('r_hnd_horn', 'hand', 'A', '伏击号角', 'rule', '从手牌出手 +50%', '从手牌出手的那一段 +50%。',
    iconOf('r_hnd_bridge'), 'fx_f1_holyimmolation', [E('任意出手', '增伤', 0.5, 'ghost')]);
  relic('r_sac_stomach', 'summon', 'A', '饕餮之胃', 'rule', '吞噬继承+10%', '吞噬继承的比例 +10%。',
    iconOf('r_sac_bridge'), 'fx_f4_shadownova', [E('常驻', '修正', 0.1, '', '吞噬加成')]);
  relic('r_shd_break', 'shield', 'S', '破招反震', 'rule', '破招 打8%最大血', '破招成功时，对 Boss 造成它最大血量 8% 的伤害。',
    iconOf('r_shd_crown'), 'fx_f3_cataclysmicfault', [E('破招', '伤害', 'boss_max_hp*0.08', '', '真伤 不破招')]);
  relic('r_bld_beat', 'blood', 'A', '血之节拍', 'scale', '本手每扣血1次 +15%', '本手每扣 1 次血，之后的出手 +15%（本手）。',
    iconOf('r_bld_bridge'), 'fx_slashfrenzy', [E('掉血', '计数', 1, '', '手.扣'), E('任意出手', '增伤', '手.扣*0.15', '手.扣>0')]);
  relic('r_bld_pact', 'blood', 'A', '回春契约', 'scale', '每回复20血 全队本场+5', '每回复 20 血，全队本场 +5 攻。',
    iconOf('r_bld_heal'), 'fxBuffSimpleGold', [E('回血', '计数', 'heal', '', '波.回'), E('回血', '本场加攻', '5*(floor(波.回/20)-波.发)', 'floor(波.回/20)>波.发'),
      E('回血', '设定', 'floor(波.回/20)', '', '波.发')]);
  relic('r_poi_fuse', 'poison', 'A', '引信', 'rule', '引爆 +30% 可破招', '引爆类效果（立刻结算剧毒）的伤害算作本回合伤害，可以破招，并且 +30%。',
    iconOf('r_poi_keep'), 'fxImpactGreenBig', [E('常驻', '修正', 0.3, '', '引爆加成')], { requiresSource: 'poison' });
  relic('r_dic_astrolabe', 'dice', 'A', '转运星盘', 'rule', '回合开始 重掷最低运势', '每回合开始：手牌中运势最低的 1 张重掷运势。',
    iconOf('r_dic_lucky'), 'fxBuffSimpleGold', [E('回合开始', '重掷运势', 1, '', '最低')]);

  // ── 双流派秘宝（A 档 5G，两个流派都选了才出现）──
  const DUAL_ICON = iconOf('r_ghost_invite');
  relic('r_duo_soulpact', 'discard+summon', 'A', '招魂契', 'rule', '首次换牌 最弱弃牌改退场', '每回合第一次换牌：弃掉的牌里攻击最低的 1 张改为退场（触发退场时效果）。',
    DUAL_ICON, 'fx_f2_teleportsmoke', [E('常驻', '修正', 1, '', '弃牌改退场')]);
  relic('r_duo_ambushsoul', 'hand+summon', 'A', '伏魂', 'rule', '退场后 手牌最高攻追打', '本手每有队员退场（吞噬、献祭等），手牌中攻击最高的队员在本手最后从场下出手 1 次（每手最多 2 次）。',
    DUAL_ICON, 'fx_f4_shadownova', [E('退场', '手末追打', 1, '', '手牌最高攻', '每手 2 次')]);
  relic('r_duo_painshield', 'shield+blood', 'A', '痛盾', 'rule', '挡下的伤害也算掉血', '护盾挡下的伤害也算作「掉血」（触发掉血效果），但不真的扣血。',
    DUAL_ICON, 'fxDistortionHexShield', [E('常驻', '修正', 1, '', '挡伤算掉血')]);
  relic('r_duo_vanwall', 'core+shield', 'A', '先锋之壁', 'rule', '1号位获盾 3号位等量加攻', '1 号位每次出手获得的护盾，同时加给 3 号位等量的攻击（本手）。',
    DUAL_ICON, 'fxDistortionHexShield', [E('获得护盾', '计数', 'stacks', 'striker==1', '手.壁'), E('任意出手', '加攻', '手.壁', 'striker==3 && 手.壁>0')]);
  relic('r_duo_oldnew', 'discard+hand', 'A', '旧物新用', 'rule', '留过手的牌 被弃触发2次', '在手里留过 1 回合以上的队员，被弃时效果触发 2 次。',
    DUAL_ICON, 'fx_f2_teleportsmoke', [E('常驻', '修正', 1, '', '留手弃置再触发')]);
  relic('r_duo_venomknife', 'discard+poison', 'A', '淬毒飞刀', 'rule', '飞刀命中 +2毒', '飞刀命中时，Boss +2 层剧毒。',
    DUAL_ICON, 'fxImpactGreenBig', [E('任意命中', '挂毒', 2, 'knife')]);
  relic('r_duo_iceknife', 'discard+frost', 'A', '冰刃飞刀', 'rule', '飞刀命中 +1冰', '飞刀命中时，Boss +1 层冰霜。',
    DUAL_ICON, 'fxImpactBlueBig', [E('任意命中', '叠冰', 1, 'knife')]);
  relic('r_duo_frostvenom', 'poison+frost', 'A', '冻毒', 'rule', '冻结时 结算1次毒', 'Boss 被冻结时，立刻结算 1 次剧毒伤害。',
    DUAL_ICON, 'fxImpactGreenBig', [E('冻结', '毒爆', 1, 'poison>0')]);
  relic('r_duo_coldiron', 'shield+frost', 'A', '寒铁', 'rule', '每获得20盾 +1冰', '小队每获得 20 护盾，Boss +1 层冰霜。',
    DUAL_ICON, 'fxFrozenIceBlock', [E('获得护盾', '计数', 'stacks', '', '波.铁'), E('获得护盾', '叠冰', 'floor(波.铁/20)-波.冰', 'floor(波.铁/20)>波.冰'),
      E('获得护盾', '设定', 'floor(波.铁/20)', '', '波.冰')]);
  relic('r_duo_gamblershield', 'dice+shield', 'A', '赌徒之盾', 'rule', '反面 +15盾', '判定为反面时，获得 15 护盾。',
    DUAL_ICON, 'fxDistortionHexShield', [E('奇运', '护盾', 15, '!win')]);
  relic('r_duo_starstay', 'dice+hand', 'A', '星辰留驻', 'rule', '在手运势不重掷 每回合+1', '在手里的牌运势不重掷，每回合 +1（最高 6）。',
    DUAL_ICON, 'fxBuffSimpleGold', [E('常驻', '修正', 1, '', '运势留驻')]);
  relic('r_duo_echodice', 'dice+core', 'A', '回响之骰', 'rule', '再动那段判定 +25%', '再动的那一段如果有判定，正面概率 +25%。',
    DUAL_ICON, 'fx_f2_twilightreiki', [E('常驻', '修正', 0.25, '', '再动幸运')]);

  // ── 第 2 层 SSS 秘宝（7G，拥有至少 2 件该类别东西才出现；再触发出来的那一次不会再被再触发）──
  const L2 = (id, shortName, cat, short, desc, mod, val = 1) => relic(id, 'core', 'SSS', shortName, 'retrig', short, desc, iconOf('r_disc_double'), 'fx_crossslash',
    [E('常驻', '修正', val, '', mod)], { requiresCat: cat });
  L2('r_l2_chime', '鸣响', '开打时', '开打时效果×2', '所有「开打时」效果触发 2 次。', '开打时触发');
  L2('r_l2_night', '长夜', '回合末', '回合末效果×2', '所有「回合末」效果触发 2 次（含剧毒结算）。', '回合末触发');
  L2('r_l2_requiem', '安魂', '退场时', '退场时效果×2', '所有「退场时」效果触发 2 次。', '退场时触发');
  L2('r_l2_deepchill', '深寒剧毒', 'Boss负面', '剧毒冰霜翻倍 易伤+20%', '给 Boss 施加的剧毒、冰霜翻倍；Boss 易伤时额外 +20%。', '负面翻倍');
  L2('r_l2_bulwark', '坚壁', '护盾', '护盾翻倍', '获得的护盾翻倍。', '护盾翻倍');
  L2('r_l2_bloodoath', '血誓', '自扣血', '自扣血翻倍 收益翻倍', '自扣血的效果：扣血翻倍，那次出手的伤害也翻倍。', '血誓');
  L2('r_l2_destiny', '天命', '判定', '正面概率翻倍', '所有判定的正面概率翻倍（上限不变）；掷骰和运势取两次较高。', '概率翻倍');
  L2('r_l2_chain', '连环', '额外出手', '首次额外出手再追加1次', '每手第一次额外出手之后，再追加 1 次同样的额外出手。', '连环');
  L2('r_l2_engrave', '刻骨', '铭文', '铭文数值×1.5', '所有铭文的数值效果 ×1.5。', '铭文增幅');
  // 弃牌再触发 → 余音（第 2 层：被弃时）
  Object.assign(h.get('r_disc_double'), { theme: 'core', shortName: '余音', name: '通用 SSS · 余音', cat: 'retrig', requiresCat: '被弃时',
    short: '被弃时效果×2', desc: '所有「被弃时」效果再触发 1 次。', note: NOTE });
};
