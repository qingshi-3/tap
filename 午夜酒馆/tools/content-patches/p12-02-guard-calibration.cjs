// 核心循环 v2 第 2 阶段校准：防御只用小队血量尺度的固定数（docs/设计-核心循环v2.md 7.3 节）
// 1) 镜湖盾卫：原来护盾 = Boss 本回合出伤 × 比例，会跟着出伤逐次 ×1.5 一起长，抵消掉「出伤递增就是时钟」，
//    模拟里出现 AI 堆盾、Boss 血量 9 回合不动、打到 16 回合安全上限的僵局。改为固定护盾，随等级成长。
// 2) 双弯刃红卫：被弃时「护盾翻倍」配合克莱尔的护盾保留和每场 5 次换牌会滚雪球，改为固定护盾。
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-05 核心循环 v2 校准：防御改固定数';
  Object.assign(h.get('st_guard'), {
    short: '出伤回合 +10盾',
    desc: 'Boss 出伤的回合出手时：获得 10 护盾（每升 1 级 +3）。Boss 不攻击的回合没有护盾。',
    note: NOTE,
    effects: [E('自身出手', '护盾', '10+3*lv', 'intent_dmg>0')]
  });
  Object.assign(h.get('u_disc_shieldtoss'), {
    short: '被弃 +24盾',
    desc: '被弃时：获得 24 护盾。',
    note: NOTE,
    effects: [E('被弃', '护盾', 24)]
  });
};
