#!/usr/bin/env node
'use strict';
// node tools/check-frost-demo.cjs。独立沙箱，演武与不带观察回调的正常出手逐组比对。
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const { loadGame, GAME_ROOT } = require('../sim/lib/loadGame');

const { sandbox, D } = loadGame({ seed: 42 });
const reference = loadGame({ seed: 42 });
const stop = () => assert.fail('演武越界访问存档或随机数');
sandbox.__rng = stop;
sandbox.localStorage = { getItem: stop, setItem: stop, removeItem: stop };
vm.runInContext(fs.readFileSync(path.join(GAME_ROOT,'js/frostDemo.js'),'utf8'), sandbox, {filename:'frostDemo.js'});
const {run:demo,example} = sandbox.MT.FrostDemo;
const tree = 't_frz_shard', wolf = 'u_frz_iceguard', golem = 'u_frz_chisel';
const trio = [tree, wolf, golem];
const field = (result, key) => Array.from(result.steps, step => step[key]);

const basic = demo(trio);
assert.deepEqual(field(basic, 'frost'), [5, 8, 0]);
assert.deepEqual(field(basic, 'frozen'), [false, false, true]);
assert.deepEqual(field(basic, 'threshold'), [8, 8, 12]);
assert.equal(basic.steps[1].shield - basic.steps[0].shield, 24);
assert.equal(basic.steps[0].shield, basic.initial.shield);
const reverse = demo(trio.slice().reverse());
assert.deepEqual(field(reverse, 'frost'), [4, 7, 12]);
assert.deepEqual(field(reverse, 'frozen'), [false, false, false]);

const star = 'r_frz_nova';
const nova = demo(trio,star);
assert.deepEqual(field(nova, 'bonusDamage'), [0, 0, 0]);
assert.equal(nova.damage - basic.damage, basic.steps[2].strikeDamage);
assert.deepEqual(field(nova, 'strikeDamage'), [38, 28, 72]);
const combo = demo([tree, golem, 'u_frz_avalanche'], star, 3);
assert.deepEqual(field(combo, 'bonusDamage'), [0, 136, 0]);
assert.deepEqual(field(combo, 'strikeDamage'), [38, 72, 68]);
const queen = demo([tree, golem, 'u_frz_queen']);
assert.equal(queen.initial.threshold, 4);
assert.deepEqual(field(queen,'threshold'), [4, 6, 6]);
assert.deepEqual(field(queen,'frost'), [5, 1, 1]);
const clear = demo([tree, 't_frz_lord', golem]);
assert.deepEqual(field(clear,'frost'), [5, 0, 4]);
const overkill = demo(['u_frz_lancer',tree,golem], null, 100);
assert.deepEqual(field(overkill,'damage'), [1000,0,0]);
assert(overkill.steps[1].skipped && overkill.steps[2].skipped);
assert.throws(() => demo([tree,wolf]), /三个号位/);
assert.throws(() => demo(['st_blade',wolf,golem]), /队员/);
assert.throws(() => demo(['t_dic_bridge',wolf,golem]), /队员/);
assert.throws(() => demo(trio,'unknown'), /秘宝/);
assert.throws(() => demo(trio,null,-1), /初始冰霜/);
assert.throws(() => demo(trio,null,0,tree), /留手/);
const companions = [tree,'t_frz_shatter',golem];
const held = demo(companions,null,0,'u_frz_wisp');
const alone = demo(companions);
assert.deepEqual(field(held,'frost'),[6,9,2]);
assert.deepEqual(field(alone,'frost'),[5,7,11]);
assert(held.steps[2].frozen && !alone.steps[2].frozen);
assert.equal(held.initial.shield,alone.initial.shield);

// 每种演示都在相同阵容里摘下秘宝作对照。冰核和寒甲仅在本手之后生效。
assert.equal(example('unknown'), null);
assert.equal(example('constructor'), null);
const compare = id => {
  const {ids, initialFrost, heldId} = example(id);
  const a = demo(ids, id, initialFrost, heldId), b = demo(ids, null, initialFrost, heldId);
  const reversed = Array.from(ids).reverse();
  assert.deepEqual(field(demo(reversed, id, initialFrost, heldId), 'id'), reversed);
  return [a, b];
};
const [mirror, plainMirror] = compare('r_snow_mirror');
assert.equal(mirror.steps[2].shield-plainMirror.steps[2].shield,18);
const [pick, plainPick] = compare('r_ice_pick');
assert.equal(pick.steps[2].frost,0);
assert.equal(pick.damage-plainPick.damage,plainPick.steps[2].frost*35);
const [globe, plainGlobe] = compare('r_snow_globe');
assert(globe.steps[0].frozen&&!plainGlobe.steps[0].frozen);
const [bloodIce, plainBloodIce] = compare('r_blood_ice');
assert(bloodIce.steps[2].frozen&&!plainBloodIce.steps[2].frozen);
const [lamp, plainLamp] = compare('r_thaw_lamp');
assert.match(lamp.verdict,/霜角巨犀追打/);
assert(lamp.damage>plainLamp.damage);
assert.equal(lamp.steps[2].retriggerDamage,lamp.damage-plainLamp.damage);
assert.equal(lamp.damage,lamp.steps.reduce((n,s)=>n+s.damage,0));
assert.equal(lamp.steps[2].hp,1000-lamp.damage);
for (const id of ['r_frz_armor','r_frz_keep']) {
  const [a,b] = compare(id);
  assert.deepEqual(a.steps,b.steps);
  assert.equal(a.endText, id === 'r_frz_keep' ? '回合末冰霜 6→8 层' : '反击掉血 24→8');
  assert.equal(b.endText,undefined);
  assert(a.steps[2].frost > 0);
}
for (const id of ['r_frz_scale','r_frz_mult','r_frz_nova']) {
  const [a,b] = compare(id);
  assert(a.damage>b.damage);
}
const [iceKnife, plainKnife] = compare('r_duo_iceknife');
assert.equal(iceKnife.steps[1].knives,1);
assert(iceKnife.steps[1].knifeDamage > 0);
assert.equal(iceKnife.steps[1].frost, plainKnife.steps[1].frost + 2);
assert(iceKnife.steps[2].frozen && !plainKnife.steps[2].frozen);
const [frostVenom, plainVenom] = compare('r_duo_frostvenom');
assert.equal(frostVenom.steps[2].poison,6);
assert.equal(frostVenom.steps[2].poisonDamage,60);
assert.equal(frostVenom.damage-plainVenom.damage, frostVenom.steps[2].poisonDamage);
const [crystal,plain] = compare('r_frz_retrig');
assert.equal(crystal.steps[2].retriggers,1);
assert.equal(crystal.steps[2].retriggerDamage, Math.round(plain.steps[2].retriggerDamage*1.7));
assert.equal(crystal.damage-plain.damage,crystal.steps[2].retriggerDamage-plain.steps[2].retriggerDamage);

// 正常战斗使用工厂实例，与演武的局部实例及观察回调相互独立。
const units = D.SHOP_HEROES.filter(h=>h.theme==='frost').map(h=>h.id);
const guests = ['u_disc_juggler', 'u_core_twinblade', 'u_poi_dart', 't_bld_slash', 't_bld_bridge'];
const relics = D.RELICS.filter(r=>r.theme.split('+').includes('frost'));
for (const r of relics) assert(example(r.id), r.shortName);
const dataSnapshot = () => JSON.stringify([D.SHOP_HEROES,D.RELICS]);
const before = dataSnapshot();
let rounds = 0;
for (const r of [null,...relics]) {
  for (const id of [...units,...guests]) {
    for (let i=0; i<3; i++) {
      const ids = trio.slice();
      ids[i] = id;
      const report = demo(ids, r?.id, i);
      const slots = ids.map(k=>reference.D.makeHeroInstance(k));
      const state = {
        wave:1, round:1, slots, hand:[], bossCfg:{traits:[]}, bossMaxHp:1000, bossHp:1000,
        bossFrost:i, bossFrozen:false, bossShield:0, bossPoison:0, squadHp:100,
        squadMaxHp:100, squadShield:0, intent:{kind:'prep',cat:'prep',dmg:0},
        relics:r ? [reference.D.makeRelicInstance(reference.D.RELICS.find(x=>x.id===r.id))] : []
      };
      const normal = reference.E.executeStrike(state,slots,[],slots);
      const last = report.steps[2];
      assert.deepEqual(field(report,'id'),ids);
      assert.equal(last.hp, state.bossHp);
      assert.equal(last.shield, state.squadShield);
      assert.equal(last.frost, state.bossFrost);
      assert.equal(last.poison, state.bossPoison);
      assert.equal(last.frozen, state.bossFrozen);
      assert.equal(last.threshold, reference.E.freezeAtOf(state));
      assert.equal(report.initial.shield, normal.defTotal);
      assert.equal(report.damage, normal.directDmg);
      let hp=report.initial.hp;
      report.steps.forEach((step,j)=>{
        assert.equal(step.damage, hp-step.hp);
        const hits = normal.events.filter(e=>e.type==='strike'&&e.slotIdx===j);
        assert.equal(step.strikeDamage, hits.reduce((n,e)=>n+e.dmg,0));
        assert.equal(step.knives, hits.filter(e=>e.isKnife).length);
        assert.equal(step.retriggers, hits.filter(e=>e.isRetrigger&&!e.isKnife).length);
        assert.equal(step.damage, step.strikeDamage+step.bonusDamage);
        hp=step.hp;
      });
      rounds++;
    }
  }
}
assert.equal(before, dataSnapshot());
assert.deepEqual(basic,demo(trio));
console.log('极寒演武与实战一致，覆盖',units.length,'名队员、',guests.length,'名搭档、',relics.length,'件秘宝及空位，共',rounds,'组。');
console.log('正反序、白翼霜龙留手、冰核与寒甲回合末、清冰、初始冰霜、提前击败、模板隔离、随机数和存档隔离通过。');
