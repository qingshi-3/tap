// Run with node tools/check-endless-curve.cjs.
'use strict';
const assert = require('node:assert/strict');
const { D } = require('../sim/lib/loadGame').loadGame({ seed: 1228 });
const endless = require('../js/endless');
const kings = require('../js/tenKings');

function expected(raw, floor, key, bonus) {
  const { hp, attack } = endless.scale(floor, key);
  const life = Math.round(raw.maxHp * Math.min(hp, 1e10) * (floor % 5 === 0 ? 1.12 : 1));
  return {
    maxHp: Math.round(life * (1 + bonus / 100)),
    ...Object.fromEntries(['armor', 'shieldGain', 'breakThreshold'].map(k =>
      [k, Math.round(raw[k] * Math.min(hp, 1e10) * (floor % 5 === 0 ? 1.12 : 1))])),
    heavyDmg: Math.round(raw.heavyDmg * Math.min(attack, 1e9)),
    ultDmg: Math.round(raw.ultDmg * Math.min(attack, 1e9))
  };
}
for (const [floor, bonus] of [[1,0],[5,0],[10,0],[11,2],[12,4],[15,10],[19,18],[20,20],[21,20],[25,20],[60,20],[100,20]]) {
  for (const key of ['original', 'tuned']) {
    const normal = endless.encounter(D, 1228, floor, key);
    const raw = D.getStageEncounter(8, 'boss', {boss:{7: normal.id}});
    for (const [field,value] of Object.entries(expected(raw, floor, key, key === 'tuned' ? bonus : 0))) {
      assert.equal(normal[field], value, key+' '+floor+' '+field);
    }
    const risk = endless.encounter(D, 1228, floor, key, true);
    assert.equal(risk.id, normal.id);
    assert.equal(risk.maxHp, Math.round(normal.maxHp * 1.25));
    assert.equal(risk.reward, normal.reward + 8);
    assert.equal(risk.armor, normal.armor);
  }
}
// Ten Kings shares scale() but has its own max HP and carry rules.
const run = { roster:[], relics:[], carryPoison:9000 };
kings.init(D, run, () => 0.5);
assert.equal(run.carryPoison, 5000);
for (const [index,{id,level}] of run.kings.lineup.entries()) {
  const cfg = kings.encounter(D, {...run.kings,index});
  const tpl = D.BOSS_POOL.find(b=>b.id===id);
  const traits = tpl.traits.filter(t=>t!=='siege'||!tpl.cycle.includes('siege'));
  const raw = D.getStageEncounter(8,'boss',{boss:{7:id},bossTraits:{7:traits},bossRules:1,expedition:1});
  assert.equal(cfg.maxHp, expected(raw, level, 'tuned', 0).maxHp);
}
console.log('PASS endless HP ramp, bounty, original curve and Ten Kings');
