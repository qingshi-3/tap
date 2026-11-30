'use strict';
// 宣传片录制场景核算：用游戏本体的结算代码算出每个场景这一手打多少伤害。
//   node sim/trailer.js            核算全部场景
//   node sim/trailer.js climax     只看一个
//   node sim/trailer.js --runs 50  有随机（赌博）的场景多跑几次看分布
// 场景定义在 js/v17RecScenes.js，浏览器里用 index.html?rec=<场景名> 演出同一局面。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const { loadGame } = require('./lib/loadGame');
const { SimRun } = require('./lib/flow');

const args = process.argv.slice(2);
const runsIdx = args.indexOf('--runs');
const runs = runsIdx >= 0 ? Math.max(1, Number(args[runsIdx + 1]) || 1) : 20;
const only = args.filter((a, i) => !a.startsWith('--') && args[i - 1] !== '--runs');

function evalScene(name, scene, seed) {
  const G = loadGame({ seed });
  vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'v17RecScenes.js'), 'utf8'), G.sandbox);
  const REC = G.sandbox.MT.REC;
  const D = G.D;
  const sim = new SimRun(G, { heroId: scene.hero, themes: Object.keys(D.THEMES) });
  sim.startNewRun();
  REC.prepareRun(sim.run, scene, D);
  sim.startWaveBattle(scene.chapter, scene.stage);
  const b = sim.battle;
  REC.applyBattle(b, sim.run, scene, D);
  REC.deployAll(b, scene);
  if (scene.burst) b.burstArmed = true;
  const bossHpBefore = b.bossHp;
  const slotted = b.slots.slice();
  const remaining = sim.getRemainingHand();
  const res = G.E.executeStrike(b, slotted, remaining, sim.run.roster);
  return {
    boss: b.bossCfg.name,
    bossHpBefore,
    bossMaxHp: b.bossMaxHp,
    dmg: res.directDmg,
    poison: res.poisonEndDmg,
    hits: res.hits,
    kill: res.willDirectKill || res.willPoisonKill,
    frozen: b.bossFrozen
  };
}

const vmProbe = loadGame({ seed: 1 });
vm.runInContext(fs.readFileSync(path.join(__dirname, '..', 'js', 'v17RecScenes.js'), 'utf8'), vmProbe.sandbox);
const SCENES = vmProbe.sandbox.MT.REC.SCENES;

for (const [name, scene] of Object.entries(SCENES)) {
  if (only.length && !only.includes(name)) continue;
  if (scene.shop) {
    console.log(`${name.padEnd(8)} 镜头 ${scene.shots.padEnd(10)} 商店场景：货架摆「${scene.shop.offerRelic}」，不出手`);
    continue;
  }
  const results = [];
  for (let s = 1; s <= runs; s++) results.push(evalScene(name, scene, s));
  const dmgs = results.map((r) => r.dmg).sort((a, b) => a - b);
  const r0 = results[0];
  const same = dmgs[0] === dmgs[dmgs.length - 1];
  const dmgTxt = same ? `${dmgs[0]}` : `${dmgs[0]}~${dmgs[dmgs.length - 1]}（中位 ${dmgs[Math.floor(dmgs.length / 2)]}，${runs} 次）`;
  const kills = results.filter((r) => r.kill).length;
  console.log(
    `${name.padEnd(8)} 镜头 ${scene.shots.padEnd(10)} ${r0.boss} 血 ${r0.bossHpBefore}/${r0.bossMaxHp} · ` +
    `直伤 ${dmgTxt} · ${r0.hits} 段` + (r0.poison ? ` · 回合末毒 ${r0.poison}` : '') +
    (r0.frozen ? ' · 冻结' : '') + ` · 击杀 ${kills}/${runs}`
  );
}
