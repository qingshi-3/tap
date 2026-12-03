// 基础卡第二版（docs/设计-基础卡.md，用户 2026-12-03 确认）：一卡一事、相对量、升级只放大卡面那一个数字，没有 5 级里程碑
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-03 基础卡第二版：一卡一事、相对量（docs/设计-基础卡.md）';
  const set = (id, o) => Object.assign(h.get(id), { note: NOTE }, o);
  set('st_blade', { atk: 40, tag: '基础/跟斩', short: '跟斩 上一段50%',
    desc: '跟斩：本次伤害至少为本手上一段出手实际伤害的 50%（每升 1 级 +5%；飞刀、追斩不算上一段）。本手还没人出手时按自身攻击。',
    effects: [E('常驻', '修正', '0.45+0.05*lv', '', '跟斩')] });
  set('st_guard', { atk: 30, tag: '基础/护盾', short: '护盾=Boss意图50%',
    desc: '出手时：获得 Boss 本回合意图伤害 50% 的护盾（每升 1 级 +5%）。Boss 不攻击的回合没有护盾。',
    effects: [E('自身出手', '护盾', 'round(intent_dmg*(0.45+0.05*lv))', 'intent_dmg>0')] });
  set('st_scout', { atk: 30, tag: '基础/易伤', short: '挂易伤',
    desc: '命中后：Boss 易伤（×1.4，每升 1 级它挂的易伤再 +0.05）。',
    effects: [E('自身命中', '易伤'), E('自身命中', '易伤强化', '0.05*(lv-1)', 'lv>1')] });
  set('st_drummer', { atk: 20, tag: '基础/再动', short: '左侧再动',
    desc: '行动后：让左侧队员再出手 1 次（那一次 +10%，每升 1 级再 +10%）。',
    effects: [E('自身行动后', '再动', '', '', '左'), E('任意出手', '增伤', '0.1*lv', 'retrig && slot>1 && striker==slot-1')] });
  set('st_waiter', { enabled: false, note: '2026-12-03 基础卡第二版删除：换牌是所有卡都能做的动作' });
  set('st_app_discard', { atk: 30, short: '被弃 全队本回合+10%',
    desc: '被弃时：本回合全队 +10%（每升 1 级 +3%）。', effects: [E('被弃', '本回合增伤', '0.07+0.03*lv')] });
  set('st_app_hand', { atk: 30, short: '在手 场上+8%',
    desc: '在手时：场上队员每次出手 +8%（每升 1 级 +2%）。', effects: [E('任意出手', '增伤', '0.06+0.02*lv', 'in_hand')] });
  set('st_app_summon', { atk: 26, short: '退场 全队本场+8%',
    desc: '退场时：全队本场 +8%（每升 1 级 +2%）。', effects: [E('自身退场', '本场增伤', '0.06+0.02*lv')] });
  set('st_app_shield', { atk: 32, short: '每10盾 +6%',
    desc: '出手时：当前每有 10 护盾，本次 +6%（每升 1 级每 10 护盾再 +1%；不消耗护盾）。',
    effects: [E('自身出手', '增伤', 'floor(shield/10)*(0.05+0.01*lv)', 'shield>=10')] });
  set('st_app_blood', { atk: 36, short: '扣5%血 +40%',
    desc: '出手时：小队扣最大血量 5% 的血（至少留 1 血），本次 +40%（每升 1 级 +5%）。',
    effects: [E('自身出手', '扣血', 'ceil(max_hp*0.05)'), E('自身出手', '增伤', '0.35+0.05*lv')] });
  set('st_app_poison', { atk: 30, short: '毒层+25%',
    desc: '命中后：Boss 剧毒 +25%（至少 +5 层，最多 +10 × 等级 层；每升 1 级 +5%）。',
    effects: [E('自身命中', '挂毒', 'min(10*lv, max(5, ceil(poison*(0.2+0.05*lv))))')] });
  set('st_app_frost', { atk: 32, short: '够阈值冻结 否则+3冰',
    desc: '出手时：Boss 冰霜够冻结阈值，就消耗阈值层数冻结 Boss；否则 Boss +3 层冰霜（每升 1 级 +1）。',
    effects: [E('自身出手', '冻结', 1), E('自身出手', '叠冰', '2+lv', 'last==0')] });
  set('st_app_dice', { atk: 34, short: '运势×10%',
    desc: '回合开始：掷出运势（1–6）。出手时：本次 + 运势 × 10%（每升 1 级每点 +2%）。',
    effects: [E('回合开始', '掷运势', 1, 'in_hand'), E('被抽到', '掷运势', 1), E('自身出手', '增伤', 'fortune*(0.08+0.02*lv)', 'fortune>0')] });
};
