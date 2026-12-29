'use strict';

module.exports = (_, { get }) => {
  const dragon = get('t_poi_blood');
  dragon.desc = '出手时吞掉敌人一半剧毒。每吞 1 层，自身永久 +2 攻，本回合全队 +6 攻。';
  dragon.effects.find(e => e.action === '成长').value = '手.吞*2';
  dragon.effects.find(e => e.action === '本回合加攻').value = '手.吞*6';

  const core = get('r_poi_mult');
  core.short = '每10毒直伤+20% 最高+1000%';
  core.desc = '敌人每有 10 层剧毒，全队直伤 +20%，此秘宝最高提供 +1000% 直伤。';
  core.effects.find(e => e.action === '增伤').value = 'min(10,floor(poison/10)*0.2)';
};
