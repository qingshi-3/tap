'use strict';
const assert = require('node:assert/strict');
global.window = {};
require('../js/content.gen.js');
require('../js/v14Effects.js');
require('../js/relicHud.js');
const { CONTENT, V14_FX: fx, RelicHud: {read, readShop, pop} } = window.MT;
const relics = CONTENT.relics.filter(r => r.enabled);
fx.register(CONTENT.relics);
fx.register(CONTENT.units);
const labels = new Set();
const a = { uid: 'a', atk: 100 }, m = { uid: 'm', atk: 25 }, z = { uid: 'z', atk: 55 };
const spare = { uid: 's', atk: 50, heldRounds: 1, effects: [{cond: 'in_hand'}] };
const base = { round: 1, _bUid: 'w1', squadHp: 70, squadMaxHp: 100, slots: [a, m, z],
  hand: [a, m, z, {isCurse:true}, spare], squadShield: 81, bossPoison: 31, bossFrost: 6 };
function counter(r, name, value, b = base) { fx.setCounter({ kind: 'relic', ref: r }, name, value, b); }
for (const tpl of relics) {
  const r = { ...tpl, state: { ...tpl.init } };
  const initial = JSON.stringify(r);
  const shop = readShop(r, {gold:17, relics:[r]});
  if (tpl.id==='r_poi_spread') {
    assert.equal(shop.text,'叠毒+3');
    assert.equal(read(r,base,{}).text,'叠毒+3');
    assert.equal(read(r,{...base,bossPoison:0},{}).text,'需中毒');
  }
  assert.equal(JSON.stringify(r),initial,tpl.id);
  assert.doesNotMatch(shop.text,/^[+-]?\d+(?:\.\d+)?%$/,tpl.id);
  assert.ok(shop.text && !/查看详情|…|已用|NaN|undefined|^\+0/.test(shop.text), tpl.id);
  for (let i = 0; i < 8; i++) {
    const b = { ...base, slots: [i & 1 && a, i & 2 && m, i & 4 && z], roundDiscardsCount: i,
      roundUsedDiscard: i > 0, gold: i, bossFrozen: i === 5, bossVuln: i === 4,
      waveGambleWins: i, waveGambleLosses: i, waveExhaustCount: i, waveDiscardsCount: 100 * i };
    const before = JSON.stringify([r, b]);
    const { text, kind } = read(r, b);
    assert.equal(JSON.stringify([r, b]), before, tpl.id);
    assert.ok(['ready','spent','gain','mechanic'].includes(kind), tpl.id);
    assert.ok(text && !/查看详情|…|NaN|undefined/.test(text), tpl.id);
    assert.ok([...text].reduce((w, c) => w + (c.charCodeAt(0) > 255 ? 12 : 7), 0) <= 54, text);
    labels.add(text);
  }
}
assert.equal(readShop({id:'r_gold_chip'}, {gold:17}).text,'+68攻');
assert.equal(readShop({id:'r_hnd_scale',state:{攻:16.5}}).text,'+16攻');
assert.equal(readShop({id:'r_spend_scale',state:{攻:36}}).text,'+36攻');
assert.equal(readShop({id:'r_wave_scale',state:{倍:.48}}).text,'伤害+48%');
assert.equal(readShop({id:'r_wave_scale',state:{倍:1.2}}).text,'伤害+120%');
assert.equal(read({id:'r_wave_scale',state:{倍:.48}},base).text,'伤害+48%');
assert.equal(read({id:'r_wave_scale',state:{倍:1.2}},base).text,'伤害+120%');
const ice = {id:'r_frz_scale'};
counter(ice,'波.攻',48);
assert.equal(read(ice,base).text,'+48攻');
assert.equal(readShop(ice).text,'施冰+2攻');
const check = (id, expected, extra = {}) => assert.equal(read({id:'r_' + id}, {...base, ...extra}).text, expected, id);
check('gold_chip','+100攻',{gold:26});
check('gold_chip','+0攻',{gold:-2});
check('hnd_bridge','+40攻');
check('quiver','+22攻');
check('kept_seed','护盾+14');
check('bld_mult','+54%');
check('shield_anvil','+120攻');
check('shield_anvil','+3攻',{squadShield:3});
check('asp','+150攻');
check('asp','+10攻',{bossPoison:1});
check('ice_pick','清霜真伤');
check('ice_pick','已冰冻',{bossFrozen:true});
check('poi_mult','+0%',{bossPoison:9});
check('poi_mult','+20%',{bossPoison:10});
check('poi_mult','+980%',{bossPoison:499});
check('poi_mult','+1000%',{bossPoison:500});
check('poi_mult','+1000%',{bossPoison:572});
check('poi_mult','+1000%',{bossPoison:1e12});
check('luck_bag','+100攻',{waveGambleLosses:6});
check('discard_flint','再动+1',{roundDiscardsCount:2});
check('discard_flint','已超量',{roundDiscardsCount:3});
const bell = {id:'r_venom_bell'};
counter(bell,'回合.#0',1);
assert.equal(read(bell,base).text,'毒盾×1');
counter(bell,'回合.#0',2);
assert.equal(read(bell,base).kind,'spent');
assert.equal(read(bell,{...base,round:2}).text,'毒盾×2');
const ash = {id:'r_ash_urn'};
counter(ash,'波.#0',1);
assert.equal(read(ash,{...base,round:2}).kind,'spent');
assert.equal(read(ash,{...base,_bUid:'w2'}).kind,'mechanic');
const pact = {id:'r_bld_pact'};
counter(pact,'波.回',39);
assert.equal(read(pact,base).text,'+5攻');
const copy = {id:'r_copy_right'};
assert.equal(read(copy,{relics:[copy,{id:'r_gold_chip'}]}).kind,'ready');
assert.equal(read(copy,{relics:[copy,{id:'r_disc_extra'}]}).kind,'mechanic');
assert.equal(pop('复制:+30% 穿甲金箭'),'+30%');
assert.equal(pop('×2.4 藏锋王牌扇'),'×2.4');
assert.equal(pop('每次施冰 全队本场+2 +2'),'+2');
assert.equal(pop('再动 +0.1', {counter:'波.倍',amount:0.1}),'+10%');
if (process.argv.includes('--labels')) console.log(JSON.stringify([...labels]));
else console.log('通过', relics.length, '件启用秘宝 × 8 种阵型，', labels.size, '种标签及计数、限次、飘字断言');
