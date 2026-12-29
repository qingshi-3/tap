'use strict';

module.exports = (_, { get, eff }) => {
  const witch = get('u_frz_avalanche');
  witch.short = '冻结时 自身攻击×4';
  witch.descTpl = '在场或在手时，每次冻结首领，立即造成自身攻击力 {1:400}% 的真实伤害。';
  witch.desc = witch.descTpl.replace('{1:400}', '400');
  witch.effects = [eff('冻结', '伤害', 'atk*4', 'in_hand || slot>0', '真伤')];

  const star = get('r_frz_nova');
  star.short = '冻结期间 首击+100%';
  star.desc = '首领被冻结期间，每名上阵队员每回合首次常规出手伤害 +100%，再动不享受加成。';
  star.effects = [eff('任意出手', '增伤', 1, 'frozen && main && !retrig')];
};
