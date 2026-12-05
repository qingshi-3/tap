// 阶段 10 · 单位重做 A 批（只改数据）：docs/设计-单位重做.md 第 4–12 节
// 品阶改为「对构筑的依赖程度」：普通 = 引擎，稀有 = 转化 / 桥，传说 = 收益 / 规则（不自喂、裸值低）。
// 需要引擎新机制的卡（黑金炽刃王、双月金戟姬、青焰双刃将、狼灵冰剑姬、收割姬、紫袍焰杖巫、两张新传说）在 B 批（p10-02）。
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-04 单位重做（docs/设计-单位重做.md）';
  const set = (id, patch) => Object.assign(h.get(id), { note: NOTE }, patch);

  // ---------- 通用 ----------
  set('u_core_pikeman', { enabled: false }); // 删：白板 +40%，站位身份已由先锋队长 / 阵心骑士 / 处刑者覆盖
  set('u_core_tactician', { tier: 'A', atk: 40, short: '每段出手 +25%',
    desc: '出手时：本回合每已出手 1 次，本次 +25%。',
    effects: [E('自身出手', '增伤', '(hit-1)*0.25', 'hit>1')] });
  set('c_grand_drummer', { tier: 'A', atk: 0, short: '2号位 左右各再动',
    desc: '站 2 号位出手时：自身不攻击，让左右两侧队员各再出手 1 次。',
    effects: [
      E('自身出手', '不攻击', '', 'slot==2'),
      E('自身行动后', '再动', '', 'slot==2', '左'),
      E('自身行动后', '再动', '', 'slot==2', '右')
    ] });
  set('t_dic_bridge', { tier: 'A' });
  set('c_lone_wolf', { atk: 45 });
  set('u_core_conductor', { atk: 30, short: '3次再动后 全队+60%',
    desc: '在场或在手时：本回合第 3 次再动发生后，全队本回合每次出手 +60%。',
    effects: [
      E('再动', '计数', 1, 'in_hand || slot>0', '回合.指挥'),
      E('任意出手', '增伤', 0.6, '回合.指挥>=3'),
      E('自身出手', '增伤', 0.6, '回合.指挥>=3')
    ] });

  // ---------- 留手 ----------
  set('u_hnd_borrow', { tier: 'A', short: '借王牌 60%攻',
    desc: '出手时：本次 + 手牌中最高攻击的 60%。',
    effects: [E('自身出手', '加攻', 'round(hand_max_atk*0.6)', 'hand_max_atk>0')] });
  set('t_hnd_bridge', { atk: 30 });

  // ---------- 换牌 ----------
  set('t_disc_knife', { tier: 'A' });
  set('u_disc_bladestorm', { atk: 28, short: '飞刀×1.6',
    desc: '在场或在手时：所有飞刀 ×1.6。',
    effects: [E('任意出手', '倍率', 1.6, 'knife')] });
  set('u_disc_shieldtoss', { short: '被弃 护盾翻倍',
    desc: '被弃时：小队护盾翻倍；没有护盾时获得 20 护盾。',
    effects: [E('被弃', '护盾', 'shield', 'shield>0'), E('被弃', '护盾', 20, 'shield<=0')] });

  // ---------- 盾反 ----------
  set('t_shd_borrow', { tier: 'A' });
  set('u_shd_aegis', { atk: 30, short: '护盾翻倍 每回合1次',
    desc: '出手时：小队护盾翻倍（每回合 1 次）。',
    effects: [E('自身出手', '护盾', 'shield', 'shield>0', '', '每回合1')] });
  set('t_shd_colossus', { atk: 40 });
  set('u_shd_titan', { atk: 26, short: '每次获盾 全队+6攻',
    desc: '在场或在手时：小队每获得 1 次护盾，本回合全队 +6 攻。',
    effects: [
      E('获得护盾', '计数', 6, 'in_hand || slot>0', '回合.泰坦'),
      E('任意出手', '加攻', '回合.泰坦', '回合.泰坦>0'),
      E('自身出手', '加攻', '回合.泰坦', '回合.泰坦>0')
    ] });

  // ---------- 剧毒 ----------
  set('t_poi_blood', { atk: 32, short: '吞半毒 加攻',
    desc: '出手时：吞掉 Boss 一半剧毒，每吞 1 层，自身永久 +3 攻、本回合全队 +5 攻。',
    effects: [
      E('自身出手', '吞毒', 0.5, 'poison>0'),
      E('自身出手', '设定', 'last', '', '手.吞'),
      E('自身出手', '成长', '手.吞*3', '手.吞>0', '自身'),
      E('自身出手', '本回合加攻', '手.吞*5', '手.吞>0')
    ] });
  set('u_poi_corroder', { atk: 30, short: '剧毒翻倍 每回合1次',
    desc: '命中后：Boss 剧毒层数翻倍（每回合 1 次）。',
    effects: [E('自身命中', '挂毒', 'poison', 'poison>0', '', '每回合1')] });
  set('t_poi_lord', { atk: 36 });
  set('u_poi_venomlord', { atk: 30, short: '剧毒不衰减 每层+5',
    desc: '在场或在手时：剧毒结算后不再衰减，每层剧毒伤害 +5。',
    effects: [
      E('常驻', '修正', 1, 'in_hand || slot>0', '毒保留'),
      E('常驻', '修正', 5, 'in_hand || slot>0', '单层毒伤')
    ] });

  // ---------- 极寒 ----------
  set('t_frz_bridge', { tier: 'A' });
  set('u_frz_avalanche', { atk: 34, short: '冻结时 扣8%最大血',
    desc: '在场或在手时：Boss 被冻结的瞬间，受到它最大血量 8% 的伤害。',
    effects: [E('冻结', '伤害', 'boss_max_hp*0.08', 'in_hand || slot>0', '真伤')] });
  set('t_frz_lord', { atk: 40 });

  // ---------- 献祭 ----------
  set('u_sac_glutton', { tier: 'A', short: '吞左 继承25%',
    desc: '开打时：吞掉左侧队友，永久继承它 25% 的攻击。',
    effects: [E('上阵', '计数', 1, 'has_left', '手.吞噬'), E('上阵', '吞噬', 0.25, 'has_left')] });
  set('t_sac_bridge', { atk: 34 });
  set('t_sac_lord', { atk: 40 });
  set('u_sac_lich', { atk: 32, short: '退场时效果触发2次',
    desc: '在场或在手时：所有「退场时」效果触发 2 次。',
    effects: [E('常驻', '修正', 1, 'in_hand || slot>0', '退场时触发')] });

  // ---------- 燃血 ----------
  set('t_bld_bridge', { tier: 'A' });
  set('u_bld_count', { tier: 'A', short: '残血+80% 吸血',
    desc: '小队血量 ≤ 70% 时：本次 +80%；命中后回复 8 + 本次伤害 3% 的血（最多 18）。',
    effects: [
      E('自身出手', '增伤', 0.8, 'hp_pct<=0.7'),
      E('自身命中', '回血', 'min(18,8+floor(dealt*0.03))')
    ] });

  // ---------- 奇运 ----------
  set('u_dic_jester', { tier: 'A', short: '连抛3次 正面+50%',
    desc: '出手时连续抛币直到反面（最多 3 次），每次正面本次 +50%。',
    effects: [E('自身出手', '连抛', 3), E('自身出手', '增伤', 'last*0.5', 'last>0')] });
  set('t_dic_lord', { atk: 38 });
  set('u_dic_wheel', { short: '厄运满2层必中',
    desc: '在场或在手时：厄运满 2 层就必中（原来 3 层）。',
    effects: [E('常驻', '修正', -1, 'in_hand || slot>0', '厄运阈值')] });

  // ---------- 显示三档：卡名里的品阶字母改成 普通 / 稀有 / 传说 ----------
  const LABEL = { C: '基础', B: '普通', A: '稀有', S: '传说', SSS: '传说' };
  for (const u of C.units) {
    if (!u.name) continue;
    u.name = u.name.replace(/^(\S+) (C|B|A|S|SSS|基础|普通|稀有|传说) · /, (m, th) => `${th} ${LABEL[u.tier] || u.tier} · `);
  }
};
