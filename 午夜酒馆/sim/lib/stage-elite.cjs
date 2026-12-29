'use strict';
// Simulation only. See docs/前哨与精英图鉴-设计草案.html. No DOM or save operations.
const {readFileSync} = require('node:fs');
const vm = require('node:vm');
const eliteNames = ['夺金海盗','照影师','熔甲巨人','守钟人','金盾禁卫','蜕鳞巨蛇','窃咒者','噬法魔','破城锤','追影剑主','幽火军团','丧钟祭司'];
const postCycles = ['prep heavy','siege heavy','charge chargehit','mirror heavy','prep mark',
  'disarm heavy','burn heavy','seal heavy','prep multi','lock3 heavy'].map(s=>s.split(' '));
const postPattern = [0,4,1,3,0,0,2,1,2,4, 4,7,9,1,5,8,3,2,8,7, 6,8,9,3,5,8,2,4,7,1];
const postRenames = {17:'霜角鹿',18:'铁拳机兵',19:'月冠祭司',21:'双刃统领',27:'白发蛛后'};
function configure(sim, cfg, kind, index, revision = false) {
  if (revision) cfg.fieldRevision = true;
  if (kind === 'post') {
    const pattern = postPattern[index];
    if (pattern == null) throw Error('Unknown outpost '+index);
    if (revision && pattern === 1) cfg.middleTrap = true;
    if (revision && pattern === 8 && cfg.chapter >= 4) cfg.multiShare = 0.35;
    cfg.name = postRenames[index] || cfg.name;
    cfg.cycle = cfg.pattern = postCycles[pattern].slice();
    // Scale only these outposts; bosses and elites keep their normal multipliers.
    if (pattern === 8) cfg.hitMult /= sim.D.RHYTHM.multiTotal;
    if (pattern === 2) cfg.hitMult *= 1.2 / sim.D.RHYTHM.chargeMult;
    const banned = pattern === 9 ? ['siege','bulwark'] : pattern === 7 ? ['oppress'] : [];
    cfg.traits = cfg.traits.filter(t => !banned.includes(t));
    cfg.affixes = (cfg.affixes||[]).filter(t => !banned.includes(t));
    if (!cfg.traits.includes('bulwark')) cfg.bulwarkPct = 0;
    return cfg;
  }
  if (kind !== 'elite' || !eliteNames[index]) throw Error('Unknown encounter '+kind+'/'+index);
  const factor = index === 11 ? 1.08 : [1.15,1.25,1.35][Math.floor(index / 4)];
  cfg.elite = index;
  if (index === 4) cfg.frostGuardRounds = 2;
  cfg.id = 'elite_'+index;
  cfg.name = eliteNames[index];
  cfg.maxHp = Math.round(cfg.maxHp * factor);
  cfg.breakThreshold = Math.round(cfg.maxHp * 0.35);
  cfg.traits = []; cfg.baseTraits = []; cfg.affixes = [];
  cfg.bulwarkPct = cfg.armor = cfg.speedHits = 0;
  cfg.cycle = cfg.pattern = index === 3 ? ['prep','prep','heavy'] :
    ['prep', index === 11 ? 'drain' : index === 5 && !revision ? 'multi' : 'heavy'];
  if (index === 3) cfg.hitMult *= 1.5;
  // Elite loot replaces speed gold. Only the pirate awards gold in this battle.
  const finish = sim.finishBattle;
  sim.finishBattle = function(won) {
    const r = finish.call(this, won);
    if (won) {
      const speed = this.D.speedBonusOf(this.battle);
      const pirate = index === 0 ? 4 : 0;
      this.waveStat.goldEarned += pirate - speed;
      this.run.gold += pirate - speed + (this.battle.escrow || 0);
    }
    return r;
  };
  return cfg;
}

// The production engine now owns the revised encounters. Keep only the
// archived comparison rules in the isolated VM, never in the game bundle.
function install(G, transform = null) {
  let src = readFileSync(require.resolve('../../js/v14Engine.js'),'utf8');
  function change(anchor, replacement) {
    if (src.split(anchor).length !== 2) throw Error('Stage engine drift: '+anchor);
    src = src.replace(anchor,()=>replacement);
  }
  const attack = 'function eliteAttack(s, ctx, damage) {';
  change(attack, attack + `
    if (!s.bossCfg.fieldRevision) {
      if (s.bossCfg.elite === 4) return s.round === 3 ? Math.max(1, Math.round(damage*1.25)) : damage;
      if (s.bossCfg.elite === 5 && s.bossCfg.control !== 'noWeak' && s.round>1 && s.round%3===1)
        return Math.max(1, Math.round(damage*1.25));
      if (s.bossCfg.elite === 10 && s.round%2 && ctx.slotIdx===1) s.midHits=1;
    }`);
  change('const shedding = state.bossCfg?.elite === 5', "const shedding = state.bossCfg?.control !== 'noShed' && state.bossCfg?.elite === 5");
  if (transform) src = transform(src);
  vm.runInContext(src,G.sandbox,{filename:'v14Engine.stage-sim.js'});
  Object.assign(G.E,G.sandbox.MT.V14_ENGINE);
  G.sandbox.MT.V14_ENGINE = G.E;
}
module.exports = { install, configure, eliteNames, postCycles, postPattern };
