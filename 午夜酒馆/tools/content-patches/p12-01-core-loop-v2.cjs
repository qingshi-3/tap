// 核心循环 v2（docs/设计-核心循环v2.md 第 7、8 节）
// 1) 删除盾反流派：盾反单位、盾反秘宝全部停用
// 2) 防御独立成生存链路，不进入任何伤害 / 冰霜计算：切断「护盾 → 攻击 / 冰霜 / 掉血效果」的联动
module.exports = (C, h) => {
  const E = h.eff;
  const NOTE = '2026-12-05 核心循环 v2：删除盾反、防御与进攻互不联动';
  const off = (x) => Object.assign(x, { enabled: false, note: NOTE });

  for (const u of C.units) if (u.theme === 'shield') off(u);
  for (const r of C.relics) if (r.theme === 'shield') off(r);

  // 含盾反的双流派秘宝：把护盾联动到伤害 / 冰霜 / 掉血的三件停用；纯防御的那件改成奇运单流派
  off(h.get('r_duo_painshield'));  // 挡伤算掉血 → 触发燃血收益
  off(h.get('r_duo_vanwall'));     // 护盾 → 3 号位加攻
  off(h.get('r_duo_coldiron'));    // 护盾 → 冰霜
  Object.assign(h.get('r_duo_gamblershield'), {
    theme: 'dice', isBridge: false, name: '奇运 A · 赌徒骰盾', note: NOTE
  });

  // 没有狂暴了：卡面去掉「不计入狂暴倒计时」
  for (const u of C.units) {
    if (typeof u.desc === 'string' && u.desc.includes('、不计入狂暴倒计时')) u.desc = u.desc.replace('、不计入狂暴倒计时', '；出伤回合被冻结＝这次出伤落空');
  }

  // 霜角铁枷骑：冰霜不再按护盾量计算
  Object.assign(h.get('t_frz_bridge'), {
    short: '1号位 +22盾 +4冰',
    desc: '站 1 号位出手时：获得 22 护盾；命中后 Boss +4 层冰霜。',
    note: NOTE,
    effects: [
      E('自身出手', '护盾', 22, 'slot==1'),
      E('自身命中', '叠冰', 4, 'slot==1')
    ]
  });
};
