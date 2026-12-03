// 展示层文案清理：把策划/程序术语（主循环、本手/每手/下一手、加法累积、出手计算时、冻结阈值）全部改写成玩家一眼能懂的自然语言。不改任何数值或 effects。
'use strict';

function cleanPlayerText(s) {
  if (!s) return s;
  return String(s)
    .replace(/主循环行动完后/g, '全队依次出手后')
    .replace(/（加法累积）/g, '')
    .replace(/在出手计算时提供的加攻与伤害倍率/g, '提供的加攻与增伤效果')
    .replace(/达到冻结阈值的一半，消耗这么多层/g, '达到冻结所需层数的一半，消耗这些层数')
    .replace(/达到冻结阈值，消耗阈值层数/g, '达到冻结所需层数，消耗对应层数')
    .replace(/用它冻结时阈值\s*[−-]2/g, '用它冻结时所需冰霜 −2')
    .replace(/（本手）/g, '（本回合）')
    .replace(/本手结束后/g, '本回合结束后')
    .replace(/在本手最后/g, '在本回合最后')
    .replace(/随本手第一次出手/g, '随本回合首次出手')
    .replace(/每手第一次出手/g, '每回合首次出手')
    .replace(/每手第一次额外出手/g, '每回合首次额外出手')
    .replace(/每手最多/g, '每回合最多')
    .replace(/每手\s*1\s*次/g, '每回合 1 次')
    .replace(/下一手/g, '下回合')
    .replace(/本手/g, '本回合')
    .replace(/每手/g, '每回合');
}

module.exports = (C) => {
  for (const u of C.units) {
    if (u.desc) u.desc = cleanPlayerText(u.desc);
    if (u.short) u.short = cleanPlayerText(u.short);
  }
  for (const r of C.relics) {
    if (r.desc) r.desc = cleanPlayerText(r.desc);
    if (r.short) r.short = cleanPlayerText(r.short);
  }
};
