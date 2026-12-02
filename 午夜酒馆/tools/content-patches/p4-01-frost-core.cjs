// 阶段 4：按 docs/设计-定稿卡表.md 改写现有内容 —— 极寒、通用
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-02 体系重做：按定稿卡表改写（docs/设计-定稿卡表.md）';
  const set = (id, o) => Object.assign(h.get(id), { note: NOTE }, o);
  // ── 极寒 ──
  set('t_frz_shard', { short: '命中 +5冰', desc: '命中后：Boss +5 层冰霜。' });
  set('t_frz_shatter', { short: '打冻结 +60% 永久+10', desc: '命中后：Boss +2 层冰霜。攻击冻结的 Boss 时：本次 +60%，自身永久 +10 攻。',
    effects: [E('自身出手', '成长', 10, 'frozen', '自身'), E('自身出手', '增伤', 0.6, 'frozen'), E('自身命中', '叠冰', 2)] });
  set('t_frz_bridge', { short: '1号位产盾 盾转冰', desc: '站 1 号位出手时：获得 22 护盾；当前每有 8 护盾，Boss +1 层冰霜。' });
  set('t_frz_lord', { short: '吃光冰霜 每层+10 ×1.6', desc: '出手时：消耗 Boss 全部冰霜，每层 +10 攻，本次 ×1.6。',
    effects: [E('自身出手', '加攻', 'frost*10', 'frost>0'), E('自身出手', '倍率', 1.6, 'frost>0'), E('自身命中', '清冰', '', 'frost>0')] });
  set('u_frz_whisper', { short: '挂4冰 打冻结+60%', desc: '命中后：Boss +4 层冰霜。攻击冻结的 Boss 时，本次 +60%。',
    effects: [E('自身出手', '增伤', 0.6, 'frozen'), E('自身命中', '叠冰', 4)] });
  set('u_frz_iceguard', { short: '+24盾 挂3冰', desc: '出手时：获得 24 护盾。命中后：Boss +3 层冰霜。' });
  set('u_frz_wisp', { short: '在手 队友命中挂冰', desc: '在手时：队友每次命中，Boss +1 层冰霜（每手最多 4 次）。' });
  set('u_frz_lancer', { short: '每层冰 +20攻', desc: '出手时：Boss 每有 1 层冰霜，本次 +20 攻。', effects: [E('自身出手', '加攻', 'frost*20', 'frost>0')] });
  set('u_frz_warden', { short: '挂3冰 被弃挂6', desc: '命中后：Boss +3 层冰霜。被弃时：Boss +6 层冰霜。' });
  set('u_frz_avalanche', { short: '冻结瞬间 8%最大血', desc: '命中后：Boss +3 层冰霜。在场或在手时：Boss 被冻结的瞬间，受到它最大血量 8% 的伤害。',
    effects: [E('冻结', '伤害', 'boss_max_hp*0.08', 'in_hand || slot>0', '真伤'), E('自身命中', '叠冰', 3)] });
  set('u_frz_queen', { short: '半价冻结', desc: '出手时：如果 Boss 冰霜达到冻结阈值的一半，消耗这么多层冻结 Boss；否则 Boss +5 层冰霜。',
    effects: [E('自身出手', '冻结', 0.5), E('自身出手', '叠冰', 5, 'last==0')] });
  set('r_frz_scale', { short: '每次施冰 全队本场+2', desc: '每给 Boss 施加 1 次冰霜，全队本场 +2 攻。',
    effects: [E('叠冰', '计数', 2, '', '波.攻'), E('任意出手', '加攻', '波.攻', '波.攻>0')] });
  set('r_frz_keep', { tier: 'A', cost: 5, short: '冰霜不衰减', desc: '回合末 Boss 的冰霜不再衰减。' });
  set('r_frz_retrig', { short: '冻结时再动 +70%', desc: 'Boss 被冻结期间，每次再动 +70%。', effects: [E('任意出手', '增伤', 0.7, 'retrig && frozen')] });
  set('r_frz_mult', { short: '每层冰 全队+10%', desc: 'Boss 每有 1 层冰霜，全队 +10%。', effects: [E('任意出手', '增伤', 'frost*0.1', 'frost>0')] });
  set('r_frz_nova', { short: '冻结 20%最大血', desc: 'Boss 每次被冻结，受到它最大血量 20% 的伤害。' });

  // ── 通用 ──
  set('c_shadow_follow', { short: '左侧出手后补砍 永久+4', desc: '左侧队友每次出手后：自身补砍 1 刀，并永久 +4 攻。' });
  set('c_lone_wolf', { short: '每空位 +80%', desc: '出手时：本手每空 1 个出战位，本次 +80%。', effects: [E('自身出手', '增伤', 'empty*0.8', 'empty>0')] });
  set('c_amp_mage', { short: '不攻击 右侧×2', desc: '出手时：自身不攻击，紧邻右侧队友本次 ×2。' });
  set('c_gold_broker', { short: '每花5G 永久+8', desc: '商店里每花 5G：自身永久 +8 攻。' });
  set('c_grand_drummer', { short: '左右各再动 +50%', desc: '行动后：让左右两侧队员各再出手 1 次；它们每次再出手 +50%。',
    effects: [E('自身行动后', '再动', '', '', '左'), E('自身行动后', '再动', '', '', '右'), E('任意出手', '增伤', 0.5, 'retrig && slot>0 && (striker==slot-1 || striker==slot+1)')] });
  set('u_core_pikeman', { short: '2号位 +40%', desc: '站 2 号位出手时：本次 +40%。', effects: [E('自身出手', '增伤', 0.4, 'slot==2')] });
  set('u_core_archer', { short: '借左侧 50%攻', desc: '出手时：本次 + 左侧队员 50% 的攻击。' });
  set('u_core_squire', { short: '左侧队友 +40%', desc: '出手时：紧邻左侧队友本次 +40%。', effects: [E('任意出手', '增伤', 0.4, 'slot>0 && striker==slot-1 && main')] });
  set('u_core_peddler', { short: '每场胜利 +1G', desc: '每场胜利：+1G。', effects: [E('过波', '金币', 1)] });
  set('u_core_recruit', { short: '命中永久+5', desc: '命中后：自身永久 +5 攻。' });
  set('u_core_vanguard', { short: '1号位 后续+25攻', desc: '站 1 号位出手时：获得 15 护盾，本手 2、3 号位每次出手 +25 攻。',
    effects: [E('自身出手', '护盾', 15, 'slot==1'), E('任意出手', '加攻', 25, 'slot==1 && striker>1')] });
  set('u_core_twinblade', { short: '本手多行动1次', desc: '开打时：本手自身多行动 1 次。' });
  set('u_core_tactician', { short: '每已出手1次 +45%', desc: '出手时：本手每已出手 1 次，本次 +45%。', effects: [E('自身出手', '增伤', '(hit-1)*0.45', 'hit>1')] });
  set('u_core_conductor', { short: '每次再动 全队+35%', desc: '在场或在手时：本手每发生 1 次再动，全队 +35%。',
    effects: [E('再动', '计数', 0.35, 'in_hand || slot>0', '手.指挥'), E('任意出手', '增伤', '手.指挥', '手.指挥>0')] });
  set('r_retrig_scale', { short: '每次再动 全队本场+6%', desc: '每次再动，全队本场 +6%。', effects: [E('再动', '计数', 0.06, '', '波.倍'), E('任意出手', '增伤', '波.倍', '波.倍>0')] });
  set('r_wave_scale', { short: '每个首领 永久+12%', desc: '每击败 1 名首领，全队伤害永久 +12%（加法累积）。', effects: [E('过波', '计数', 0.12, '!is_outpost', '倍'), E('任意出手', '增伤', '倍', '倍>0')] });
  set('r_first_encore', { short: '1号位多出手1次', desc: '1 号位队员每手多出手 1 次。' });
  set('r_ghost_invite', { theme: 'discard', short: '首个被弃者追打', desc: '每回合第一个被弃掉的队员，本手结束后从场下出手 1 次。' });
  set('r_empty_bounty', { enabled: false, note: NOTE + '；删除：和留手的空位秘宝重复，产金不符合经济层规则' });
  set('r_combo_mult', { short: '第4段起逐段递增', desc: '本手第 4 次出手起，每次出手 +20%，之后每多一段再 +20%。', effects: [E('任意出手', '增伤', '(hit-3)*0.2', 'hit>=4')] });
  set('r_vuln_mult', { shortName: '易伤强化', name: '通用 A · 易伤强化', short: '易伤时 全队+30%', desc: 'Boss 处于易伤时，全队额外 +30%。', effects: [E('任意出手', '增伤', 0.3, 'vuln || stunned')] });
  set('r_finisher_mask', { short: '3号位 每段+40%', desc: '3 号位出手时：本手每已出手 1 次，本次 +40%。', effects: [E('任意出手', '增伤', '(hit-1)*0.4', 'striker==3')] });
};
