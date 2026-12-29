'use strict';
// No save writes. Compare read-only previews, JSON round trips, and the actual combat lookup.
const assert = require('node:assert/strict');
const fs = require('node:fs'), path = require('node:path'), vm = require('node:vm');
const { loadGame, mulberry32 } = require('./lib/loadGame');
const { D, sandbox, HEROES } = loadGame();
const clone = x => JSON.parse(JSON.stringify(x));
const root = path.resolve(__dirname, '..');
const kit = path.join(root, 'assets/duelyst');
for (const file of ['assets/duelyst/assets/manifest.js', 'js/attackMotion.js']) {
  vm.runInContext(fs.readFileSync(path.join(root, file), 'utf8'), sandbox);
}
const manifest = sandbox.DuelystH5Manifest;
assert.deepEqual(clone(manifest), require('../assets/duelyst/assets/manifest.json'));
const allies = new Set([...Object.values(D.ALL_HERO_MAP), ...HEROES].map(h => h.unitId));
const foes = [...D.BOSS_POOL, ...D.EXPEDITION_OUTPOSTS, ...D.ELITE_POOL];
assert.equal(foes.length, 66);
assert.equal(new Set(foes.map(t => t.unitId)).size, 66);
for (const t of foes) {
  assert(!allies.has(t.unitId), t.name);
  assert(!sandbox.MT.AttackMotion.profile(t.unitId, t.vfx, true, t.id).fallback, t.name);
  for (const action of ['idle', 'attack']) {
    const clip = manifest.units[t.unitId].actions[action];
    const bytes = fs.readFileSync(path.join(kit, clip.path));
    assert.equal(bytes.readUInt32BE(16), clip.width * clip.cols, clip.path);
    assert.equal(bytes.readUInt32BE(20), clip.height * Math.ceil(clip.count / clip.cols), clip.path);
    const box = clip.visibleBox;
    if (box) {
      assert(box.w > 0 && box.h > 0 && box.x >= 0 && box.y >= 0, t.name);
      assert(box.x + box.w <= clip.width && box.y + box.h <= clip.height, t.name);
    }
  }
}
function checkTraits(cfg) {
  if (cfg.cycle.includes('siege')) {
    assert(cfg.middleTrap);
    assert(!cfg.traits.includes('siege'));
  }
  if (!cfg.isOutpost) return;
  if (cfg.cycle.includes('lock3')) assert(!cfg.traits.some(t => t === 'siege' || t === 'bulwark'));
  if (cfg.cycle.includes('seal')) assert(!cfg.traits.includes('oppress'));
}
const posts = new Set(), elites = new Set(), bosses = new Set(), openings = new Set();
const cycles = new Set();
for (let seed = 0; seed < 200; seed++) {
  const rnd = mulberry32(seed);
  const themes = seed % 2 ? ['frost', 'poison', 'discard'] : ['shield', 'discard', 'luck'];
  const old = D.rollEncounterSeq(8, rnd, {themes});
  const oldJSON = JSON.stringify(old);
  const seq = D.initExpedition(clone(old), themes, rnd);
  assert.equal(seq.expedition, 1);
  assert.equal(seq.bossRules, 1);
  assert.equal(seq.routeChoices.length, 0);
  assert.equal(seq.elites.length, 8);
  assert.equal(seq.elites[0], null);
  assert.equal(new Set(seq.elites).size, 8);
  assert.equal(new Set(seq.outpost).size, 8);
  assert.equal(new Set(seq.boss).size, 8);
  openings.add(seq.outpost[0]);
  for (let ch = 1; ch <= 8; ch++) {
    const prev = D.getStageEncounter(ch, 'outpost', old);
    assert.equal(prev.expedition, undefined);
    assert.deepEqual(clone(prev.cycle), clone(D.OUTPOST_MAP[prev.id].cycle));
    assert.equal(D.getStageEncounter(ch, 'boss', old).rework, undefined);
    const before = JSON.stringify(seq);
    const post = D.getRouteEncounter(ch, seq, 'post');
    const elite = D.getRouteEncounter(ch, seq, 'elite');
    const boss = D.getStageEncounter(ch, 'boss', seq);
    assert.equal(JSON.stringify(seq), before);
    assert(post.expedition && elite.expedition && boss.expedition && boss.rework);
    assert(post.routeHint);
    posts.add(post.id); cycles.add(post.cycle.join(' ')); bosses.add(boss.id);
    assert.equal(post.cycle.length, 2);
    assert.equal(post.affixes.length, ch < 5 ? 0 : 1);
    assert.equal(D.speedBonusOf({isOutpost:true, bossCfg:post}), 2);
    assert.equal(boss.shieldGain, Math.round(boss.maxHp * 0.2));
    checkTraits(post); checkTraits(boss);
    if (ch === 1) assert.equal(JSON.stringify(elite), JSON.stringify(post));
    else {
      const id = seq.elites[ch - 1];
      elites.add(id);
      assert.equal(elite.elite, id);
      assert.equal(elite.traits.length, 0);
      assert(elite.eliteHint && elite.eliteDetail);
      assert.equal(elite.eliteActions.length, elite.cycle.length);
      assert.equal(elite.band, ch < 4 ? 1 : ch < 7 ? 2 : 3);
      if (id === 4) assert.equal(elite.frostGuardRounds, 2);
      const base = D.WAVE_CONFIG[ch - 1].outpost;
      assert.equal(elite.maxHp, Math.round(base.hp * (id === 11 ? 1.08 : [1.15,1.25,1.35][elite.band - 1])));
      assert.equal(elite.heavyDmg, base.heavyDmg);
      assert.equal(D.speedBonusOf({isOutpost:true, bossCfg:elite}), 0);
    }
    const chosen = ch > 1 && (seed + ch) % 2 ? 'elite' : 'post';
    seq.routeChoices[ch - 1] = chosen;
    const saved = clone(seq);
    assert.equal(JSON.stringify(D.getStageEncounter(ch, 'outpost', saved)), JSON.stringify(chosen === 'elite' ? elite : post));
    const snapshot = JSON.stringify(saved);
    D.initExpedition(saved, themes, () => assert.fail('resume consumed RNG'));
    assert.equal(JSON.stringify(saved), snapshot);
    assert(D.rerollSeqBoss(saved, ch, rnd));
    checkTraits(D.getStageEncounter(ch, 'boss', saved));
    assert.equal(JSON.stringify(D.getStageEncounter(ch, 'outpost', saved)), JSON.stringify(chosen === 'elite' ? elite : post));
  }
  assert.equal(JSON.stringify(old), oldJSON);
  assert.equal(D.getStageEncounter(9, 'boss', seq).expedition, undefined);
}
assert.deepEqual([...openings].sort(), ['o_snowfiend', 'o_spellblade', 'o_towershield']);
assert.deepEqual([posts.size, cycles.size, elites.size, bosses.size], [30, 10, 12, 24]);
console.log('PASS: 200 seeded runs / 1600 route previews and save round trips, 66 unique enemies, 132 strips');
