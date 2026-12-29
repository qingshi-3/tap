const assert = require('node:assert/strict');
global.window = {};
require('../js/content.gen.js');
require('../js/v14Data.js');
require('../js/v14RunBuild.js');
const { V14_DATA: D, RunBuild: { snapshot } } = window.MT;
function decode({ summary, parts }) {
  const rows = { u: [], r: [] };
  assert(Object.values(summary).every(x => ['string', 'number'].includes(typeof x)));
  parts.forEach(({ part_index, part_total, build_data }, i) => {
    assert.equal(part_index, i + 1);
    assert.equal(part_total, parts.length);
    assert(Buffer.byteLength(build_data) <= 240);
    const part = JSON.parse(build_data);
    assert(part.u?.length || part.r?.length);
    for (const key of ['u','r']) rows[key].push(...(part[key] || []));
  });
  assert.equal(rows.u.length, summary.roster_count);
  assert.equal(rows.r.length, summary.relic_count);
  return rows;
}
assert.equal(snapshot().summary.main_theme, 'neutral');
assert.deepEqual(snapshot().parts, []);
const activeThemes = ['frost', 'poison', 'dice'];
const roster = D.createStarterRoster(activeThemes);
const start = snapshot({ activeThemes, roster });
assert.equal(start.summary.main_theme, 'mixed');
assert.equal(start.summary.active_themes, activeThemes.join(','));
assert.deepEqual(JSON.parse(start.summary.theme_counts), {
  core: 5, discard: 0, poison: 1, frost: 1, hand: 0, summon: 0, blood: 0, dice: 1
});
assert.equal(start.parts.length, 1);
assert.deepEqual(decode(start).u.slice(0, 2), [['st_blade','core',1], ['st_blade','core',1]]);
const old = Object.freeze({ tplId: 'st_guard', glassBlade: true, redSeal: true, baseLv: 6 });
const unit = Object.freeze({ tplId: 'st_scout', theme: 'core', customTheme: 'dice', soulSeal: 's_bounty' });
const sample = Object.freeze({ roster: Object.freeze([...roster, old, unit]),
  relics: [{ id: 'r_a', state: { count: 50 }, tier: 'S' }, { id: 'r_b', lv: 2, count: 3 }, { id: 'r_a' }] });
const report = snapshot(sample);
assert.deepEqual(snapshot(sample), report);
assert.equal(report.summary.main_theme, 'dice');
assert.deepEqual(decode(report).u.slice(-2), [
  ['st_guard','core',6,'w_glass','s_double'], ['st_scout','dice',null,null,'s_bounty']
]);
assert.deepEqual(decode(report).r, [['r_a'],['r_b',2,3],['r_a']]);
const missing = snapshot({ roster: [null, { id: 'unknown_unit' }, { theme: 'core' }], relics: null });
assert.equal(missing.summary.main_theme, 'neutral');
assert.equal(JSON.parse(missing.summary.theme_counts).unknown, 1);
assert.deepEqual(decode(missing).u, [['unknown_unit'],[null,'core']]);
const pool = D.SHOP_HEROES.map(h => D.makeHeroInstance(h, { weaponRune: 'w_glass', soulSeal: 's_resonance' }));
const loot = D.RELICS.map(r => D.makeRelicInstance(r));
const all = snapshot({ roster: pool, relics: loot });
const decoded = decode(all);
assert.deepEqual(decoded.u, pool.map(h => [h.tplId,h.theme,null,h.weaponRune,h.soulSeal]));
assert.deepEqual(decoded.r, loot.map(r => [r.id]));
console.log('PASS run build: starter, ties, conversion, duplicate instances, legacy, missing fields, full pool',
  pool.length, 'units,', loot.length, 'relics,', all.parts.length, 'parts');
