#!/usr/bin/env node
'use strict';
const assert=require('node:assert/strict');
const fs=require('node:fs'),vm=require('node:vm'),path=require('node:path');
const {loadGame,GAME_ROOT}=require('../sim/lib/loadGame');
const {sandbox,D}=loadGame({seed:24});
const stop=()=>assert.fail('图鉴访问存档、正式随机数或真实实例工厂');
sandbox.__rng=stop;
sandbox.localStorage={getItem:stop,setItem:stop,removeItem:stop};
sandbox.MT.V14_RNG={chance:stop,rollInt:stop,pickOne:stop};
D.makeHeroInstance=stop;
vm.runInContext(fs.readFileSync(path.join(GAME_ROOT,'js/atlasDemo.js'),'utf8'),sandbox,{filename:'atlasDemo.js'});
const {example,run}=sandbox.MT.AtlasDemo;
const items=[...D.SHOP_HEROES,...D.RELICS].filter(h=>!h.theme.split('+').includes('frost'));
const data=JSON.stringify(items);
let permutations=0;
for(const h of items){
  const spec=example(h.id);
  assert(spec?.note,h.id);
  const sample=run(h.id,spec.ids);
  assert(sample.steps.some(x=>!x.skipped),h.id);
  assert(!/undefined|NaN/.test(sample.verdict),h.id);
  const [a,b,c]=spec.ids;
  assert(spec.ids.every(x=>x===null||D.SHOP_HEROES.some(u=>u.id===x)),h.id);
  for(const ids of [[a,b,c],[a,c,b],[b,a,c],[b,c,a],[c,a,b],[c,b,a]]){
    const result=run(h.id,ids);

    assert.equal(result.steps.length,3,h.id);
    for(const step of [result.initial,...result.steps]){
      assert(Number.isFinite(step.hp)&&step.hp>=0,h.id);
      assert(Number.isFinite(step.shield),h.id);
      assert(step.stats.length<=2&&step.stats.every(t=>t.length<=9),h.id);
    }
    assert(result.damage>0&&result.damage<=1000,h.id);
    assert.equal(result.steps.reduce((s,v)=>s+v.damage,0),result.damage,h.id);
    assert.deepEqual(run(h.id,ids),result,h.id);
    permutations++;
  }
}
// 这些卡涉及出击以外的时机，防止退化为普通的三人攻击。
const play=id=>run(id,example(id).ids);
// 新增秘宝的预设必须能在初始阵容触发。把装备前后数值相同、只播放常规攻击的示例拦下来。
const improved = {
  '伤害':'gap_bow relay_baton shield_anvil last_lance twin_blade fan_blade discard_flint asp viper_spear quiver bench_horn wraith_hook vein_knife red_scale tails lead_die luck_bag oracle_eye poison_fang ink_vial',
  '护盾':'solo_drum coin_purse rest_banner venom_bell kept_seed funeral_mask scar_ring',
  '下回合全队加攻':'toxin_sieve page bone_flute ghost_coin',
  '血量':'suture',
  '剩余换牌':'needle'
};
for (const [stat,keys] of Object.entries(improved)) {
  for (const key of keys.split(' ')) {
    const line=play('r_'+key).verdict;
    const pair=line.match(new RegExp(stat+' (\\d+) → (\\d+)'));
    assert(pair && +pair[2]>+pair[1],key+' '+line);
  }
}
assert.match(play('r_book').verdict,/成长 4 攻，护盾 \+24/);
assert.match(play('r_return_hook').verdict,/取回青刃绯披风/);
assert.match(play('r_ash_urn').verdict,/取回黑角骨剑骑/);
assert.match(play('r_counter_spike').verdict,/格挡反击造成 [1-9]/);
assert.match(play('c_gold_broker').verdict,/永久 \+16 攻/);
assert.match(play('u_core_peddler').verdict,/额外获得 1G/);
assert.match(play('t_disc_knife').verdict,/飞刀命中 2 次/);
assert.match(play('u_hnd_hiddenking').verdict,/成长 \+16 攻/);
assert.match(play('r_poi_furnace').verdict,/下次加攻 [1-9]/);
assert.match(play('r_duo_echodice').verdict,/装备前后伤害/);
assert.match(play('r_dic_astrolabe').verdict,/2 → 4/);
assert.equal(play('c_lone_wolf').steps.filter(x=>x.skipped).length,2);
assert.equal(play('t_sac_devour').steps[0].skipped,true);
assert.equal(play('r_bld_immortal').initial.stats[0],'小队 1/100');
const blade='u_poi_burst';
assert(play(blade).damage > run(blade,example(blade).ids.reverse()).damage, '叠毒后再出手应获得额外收益');
assert.match(play('u_dic_jester').verdict,/永久 \+6 攻/);
assert.equal(JSON.stringify(items),data);
console.log(items.length+' 张，'+permutations+' 组站位，演武与随机数、存档、卡表隔离 OK');
