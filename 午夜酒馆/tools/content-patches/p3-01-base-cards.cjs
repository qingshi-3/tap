// 体系重做 阶段 3：基础卡（docs/设计-基础卡.md）——5 张通用基础卡 + 8 张流派学徒
// 等级变量 lv（1~8，每打赢一个首领升 1 级），5 级里程碑用 cond lv>=5。
module.exports = (C, h) => {
  const E = h.eff;
  const base = (id, o) => Object.assign(h.get(id), { tier: 'B', isStarter: true, note: '2026-12-02 体系重做：基础卡（docs/设计-基础卡.md）' }, o);
  base('st_blade', {
    shortName: '剑客', name: '基础 · 剑客', atk: 50, tag: '基础', short: '每级+25攻 5级再斩',
    desc: '纯输出。每升 1 级攻击 +25。5 级：每手第一次出手后，再出手 1 次。',
    effects: [E('自身出手', '加攻', '25*(lv-1)'), E('自身行动后', '再动', '', 'lv>=5', '自身', '每手1次')]
  });
  base('st_guard', {
    shortName: '盾卫', name: '基础 · 盾卫', atk: 35, tag: '基础', short: '前面打多少 转多少盾',
    desc: '出手时：获得「本手在它之前造成的伤害」30% 的护盾（每升 1 级 +5%）。5 级：护盾挡得住 Boss 这回合的攻击时，多出来的一半转成下一手全队加攻。',
    effects: [E('自身出手', '护盾', 'hand_dealt*(0.3+0.05*(lv-1))'), E('手末', '下手加攻', '(shield-intent_dmg)*0.5', 'lv>=5 && shield>intent_dmg')]
  });
  base('st_scout', {
    shortName: '破甲斥候', name: '基础 · 破甲斥候', atk: 30, tag: '基础', short: '挂易伤 每级+5%',
    desc: '命中后：Boss 获得易伤。易伤期间全队额外 +5%（每升 1 级）。5 级：易伤持续到下一回合。',
    effects: [E('自身命中', '易伤'), E('自身命中', '易伤', '', 'lv>=5', '持续'), E('任意出手', '增伤', '0.05*(lv-1)', 'vuln && lv>1')]
  });
  base('st_drummer', {
    shortName: '复读鼓手', name: '基础 · 复读鼓手', atk: 20, tag: '基础', short: '左侧再动 5级右侧也动',
    desc: '行动后：让左侧队员再出手 1 次（那一次每级 +10%）。5 级：右侧队员也再出手 1 次。',
    effects: [E('自身行动后', '再动', '', '', '左'), E('自身行动后', '再动', '', 'lv>=5', '右'), E('任意出手', '增伤', '0.1*(lv-1)', 'retrig && lv>1 && (striker==slot-1 || (lv>=5 && striker==slot+1))')]
  });
  base('st_waiter', {
    shortName: '伙计', name: '基础 · 伙计', atk: 30, tag: '基础', short: '被弃 全队加攻',
    desc: '被弃时：本回合全队 +10 攻（每升 1 级 +5）。5 级：被弃时额外抽 1 张。',
    effects: [E('被弃', '本回合加攻', '10+5*(lv-1)'), E('被弃', '多抽', 1, 'lv>=5')]
  });

  const app = (theme, o) => h.addUnit(Object.assign({
    id: 'st_app_' + theme, kind: 'starter', theme, tier: 'B', cost: 3, isStarter: true, tag: '学徒',
    note: '2026-12-02 体系重做：流派学徒（docs/设计-基础卡.md 第 4 节）'
  }, o));
  app('discard', { shortName: '换牌学徒', name: '学徒 · 换牌', atk: 30, unitId: 'neutral_mercneedler', vfx: 'pfx_sword_slash', short: '被弃蓄刀',
    desc: '被弃时：蓄 1 把飞刀，每 2 级多 1 把。5 级：出手时也蓄 1 把。',
    effects: [E('被弃', '飞刀', '1+floor((lv-1)/2)'), E('自身出手', '飞刀', 1, 'lv>=5')] });
  app('hand', { shortName: '留手学徒', name: '学徒 · 留手', atk: 32, unitId: 'neutral_jaxtruesight', vfx: 'pfx_thrust', short: '在手回合末成长',
    desc: '回合末在手：自身永久 +8 攻（每升 1 级 +4）。5 级：在手时，场上队员每次出手 +5%。',
    effects: [E('手末', '成长', '8+4*(lv-1)', 'in_hand'), E('任意出手', '增伤', 0.05, 'in_hand && lv>=5')] });
  app('summon', { shortName: '献祭学徒', name: '学徒 · 献祭', atk: 26, unitId: 'neutral_serpenti', vfx: 'pfx_shadow_tendrils', short: '退场 全队加攻',
    desc: '退场时：本回合全队 +10 攻（每升 1 级 +4）。5 级：退场时召唤 1 名剑灵补刀。',
    effects: [E('自身退场', '本回合加攻', '10+4*(lv-1)'), E('自身退场', '召灵', 1, 'lv>=5')] });
  app('shield', { shortName: '盾反学徒', name: '学徒 · 盾反', atk: 32, unitId: 'neutral_mercsworndefender', vfx: 'pfx_blunt_hit', short: '+盾 按盾加攻',
    desc: '出手时：获得 20 护盾，本次 + 当前护盾 30% 的攻击（每升 1 级 +5%）。5 级：回合末保留 20% 护盾。',
    effects: [E('自身出手', '护盾', 20), E('自身出手', '加攻', 'shield*(0.3+0.05*(lv-1))'), E('常驻', '修正', 0.2, 'lv>=5', '护盾保留')] });
  app('blood', { shortName: '燃血学徒', name: '学徒 · 燃血', atk: 40, unitId: 'neutral_monsterredsynja', vfx: 'pfx_blood_splash', short: '扣血换伤害',
    desc: '出手时：小队扣 5 血，本次 +30%（每升 1 级 +5%）。5 级：小队血量 ≤ 50% 时再 +20%。',
    effects: [E('自身出手', '扣血', 5), E('自身出手', '增伤', '0.3+0.05*(lv-1)'), E('自身出手', '增伤', 0.2, 'lv>=5 && hp_pct<=0.5')] });
  app('poison', { shortName: '剧毒学徒', name: '学徒 · 剧毒', atk: 30, unitId: 'neutral_darknemesis', vfx: 'pfx_acid_splash', short: '命中挂毒',
    desc: '命中后：Boss +5 层剧毒（每升 1 级 +2）。5 级：回合末在手也挂同样的毒。',
    effects: [E('自身命中', '挂毒', '5+2*(lv-1)'), E('手末', '挂毒', '5+2*(lv-1)', 'in_hand && lv>=5')] });
  app('frost', { shortName: '极寒学徒', name: '学徒 · 极寒', atk: 32, unitId: 'neutral_mercfrostbonenaga', vfx: 'pfx_ice_spikes', short: '够阈值冻结 否则叠冰',
    desc: '出手时：如果冰霜达到冻结阈值，消耗阈值层数冻结 Boss；否则 Boss +3 层冰霜（每升 1 级 +1）。5 级：用它冻结时阈值 −2。',
    effects: [E('自身出手', '冻结', 1, 'lv<5'), E('自身出手', '冻结', '(freeze_at-2)/freeze_at', 'lv>=5'), E('自身出手', '叠冰', '3+(lv-1)', 'last==0')] });
  app('dice', { shortName: '奇运学徒', name: '学徒 · 奇运', atk: 34, unitId: 'neutral_highhand', vfx: 'pfx_coin_drop', short: '运势加攻',
    desc: '回合开始：掷出运势（1–6）。出手时：本次 + 运势 × 8 攻（每升 1 级每点 +2）。5 级：运势 ≤ 2 时自动重掷一次。',
    effects: [E('回合开始', '掷运势', 1, 'in_hand'), E('被抽到', '掷运势', 1), E('回合开始', '掷运势', 1, 'in_hand && lv>=5 && fortune<=2'), E('自身出手', '加攻', 'fortune*(8+2*(lv-1))')] });
};
