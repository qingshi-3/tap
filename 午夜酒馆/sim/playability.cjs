'use strict';
// 运行举例见 docs/节奏与经济复测-20261212.md。只读，数据输出到标准输出。
const { parseArgs } = require('node:util');
const { loadGame, checkDrift } = require('./lib/loadGame');
const { SimRun } = require('./lib/flow');
const { Pool } = require('./lib/pool');
const { values } = parseArgs({ options: {
  seed: { type: 'string', default: '1240' }, runs: { type: 'string', default: '48' },
  workers: { type: 'string', default: '3' }, level: { type: 'string', default: 'novice' },
  hero: { type: 'string', default: 'hero_01' }, themes: { type: 'string', default: 'discard,frost,poison' },
  cases: { type: 'string', default: 'current' }, opening: { type: 'boolean' }, detail: { type: 'boolean' }
} });
const seed = Number(values.seed), runs = Number(values.runs), workers = Number(values.workers);
const G = loadGame({});
const { D } = G;
const allOpenings = values.opening && values.themes === 'all';
const themes = values.themes.split(',');
const cases = values.cases.split(',');
if (![seed, runs, workers].every(Number.isSafeInteger) || runs < 1 || workers < 1 || workers > 3) throw Error('种子须为整数，局数须为正整数，线程取 1 至 3');
if (!['novice', 'expert'].includes(values.level) || !G.HEROES.some(h => h.id === values.hero)) throw Error('策略或主将错误');
if (!allOpenings && (themes.length !== 3 || new Set(themes).size !== 3 || themes.some(t => !Object.hasOwn(D.THEMES,t) || t === 'core'))) throw Error('指定 3 个不同的流派');
const defaults = { heroId: values.hero, themes, ascension: 0, ads: false, forceCards: [], forceRelics: [], banCards: [] };

// 固定旧参数可在平衡调整后再做局部对照。其他规则、卡牌、招募池均取本地版本。
function getCase(name) {
  const aiParams = { level: values.level };
  if (name === 'openingSwap') {
    if (values.level !== 'novice') throw Error('openingSwap 使用新手策略');
    return { ...defaults, aiParams: { ...aiParams, openingSwap: true } };
  }
  if (name === 'current') return { ...defaults, aiParams };
  const fourth = { ...D.WAVE_CONFIG[3].outpost, hp: 1876 };
  const fifth = { ...D.WAVE_CONFIG[4].outpost, hp: 2680 };
  const data = { WAVE_CONFIG: { 3: { baseReward: 6 }, 4: { outpost: fourth }, 5: { hp: 4355, outpost: fifth } },
    RHYTHM: { earlyHitScale: { 4: 1, 5: 1 } }, PACKS: D.PACKS.map(p => p.kind === 'upgrade' ? { ...p, cost: 4 } : p) };
  switch (name) {
    case 'standard': break;
    case 'ease': data.RHYTHM.earlyHitScale = { 4: 0.90, 5: 0.94 }; break;
    case 'cash': data.WAVE_CONFIG[3].baseReward = 8; break;
    case 'smaller': fourth.hp = 1690; fifth.hp = 2410; data.WAVE_CONFIG[5].hp = 3920; break;
    case 'noreserve': aiParams.goldReserve = 0; break;
    case 'cheap': data.PACKS.find(p => p.kind === 'upgrade').cost = 3; break;
    default: throw Error('未知方案 ' + name);
  }
  return { ...defaults, aiParams, overrides: { data } };
}

// 只抽取货架，不模拟战斗。按正常胜利后的阶段播种，包含其它格子的招募包。
function opening(hero, selection = themes) {
  const sizes = [0, 0, 0, 0], starts = new Set(), candidates = new Set();
  let packs = 0, fullShops = 0;
  for (let i = seed; i < seed + runs; i++) {
    G.reseed(i);
    const sim = new SimRun(G, { ...defaults, themes: selection, heroId: hero.id, _seed: i });
    sim.startNewRun();
    starts.add(sim.run.roster.map(h => h.tplId).sort().join(','));
    Object.assign(sim.run, { lastClearedStage: 'outpost', stage: 'boss' });
    sim.phaseSeed(3);
    sim.openShop();
    const recruits = sim.shop.packOffers.filter(p => p.contents.type === 'hero');
    if (!recruits.length) throw Error('首店未提供招募包，种子 ' + i);
    let full = true;
    for (const offer of recruits) {
      const cards = offer.contents.instances;
      if (new Set(cards.map(h => h.tplId)).size !== cards.length) throw Error('包内重复，种子 ' + i);
      const seen = new Set();
      for (const h of cards) {
        if (h.theme !== 'core' && !sim.run.activeThemes.includes(h.theme)) throw Error('出现局外流派，种子 ' + i);
        if (h.theme !== 'core') seen.add(h.theme);
        candidates.add(h.tplId);
      }
      sizes[seen.size]++;
      if (seen.size < 3) full = false;
      packs++;
    }
    if (full) fullShops++;
  }
  return { 主将: hero.name, 初始牌组数: starts.size, 首店数: runs, 每包都含三派的店: fullShops,
    招募包数: packs, 覆盖零派: sizes[0], 一派: sizes[1], 两派: sizes[2], 三派: sizes[3], 不同候选: candidates.size };
}

async function main() {
  const drift = checkDrift();
  if (drift.changed.length) console.warn('以下镜像方法待核对', drift.changed);
  console.log({ seed, runs, themes, hero: values.opening ? '全部' : values.hero, level: values.opening ? '仅生成首店' : values.level });
  if (allOpenings) {
    const available = Object.keys(D.THEMES).filter(t => t !== 'core');
    const summary = { 流派组合: 0, 首店: 0, 招募包: 0, 全覆盖: 0 };
    for (let a = 0; a < available.length; a++) {
      for (let b = a + 1; b < available.length; b++) {
        for (const c of available.slice(b + 1)) {
          summary.流派组合++;
          for (const hero of G.HEROES) {
            const row = opening(hero, [available[a], available[b], c]);
            summary.首店 += row.首店数;
            summary.招募包 += row.招募包数;
            summary.全覆盖 += row.三派;
          }
        }
      }
    }
    console.log(summary);
    if (summary.招募包 !== summary.全覆盖) throw Error('存在缺少本局流派的首店招募包');
    return;
  }
  if (values.opening) return console.table(G.HEROES.map(hero => opening(hero)));
  const pool = new Pool(workers);
  try {
    let first;
    const rows = [];
    for (const name of cases) {
      const rs = await pool.run(getCase(name), runs, seed);
      const error = rs.find(r => r.error);
      if (error) throw Error(error.seed + ': ' + error.error);
      first ??= rs;
      const pass = ch => rs.filter(r => r.wavesCleared >= ch).length;
      const delta = ch => rs.reduce((n, r, i) => n + (r.wavesCleared >= ch && first[i].wavesCleared < ch ? 1 : 0), 0);
      const gained = delta(5);
      const lost = first.filter(r => r.wavesCleared >= 5).length - pass(5) + gained;
      rows.push({ 方案: name, 三章: pass(3), 四章: pass(4), 五章: pass(5), 六章: pass(6), 七章: pass(7), 全通: pass(8),
        相对首组第五章新增: gained, 相对首组第五章流失: lost });
      if (values.detail) {
        const fights = rs.flatMap(r => r.waves);
        const detail = [];
        for (const chapter of [4, 5]) {
          for (const stage of ['outpost', 'boss']) {
            const fs = fights.filter(f => f.wave === chapter && f.stage === stage);
            const mean = key => fs.length ? (fs.reduce((n, f) => n + f[key], 0) / fs.length).toFixed(2) : '—';
            detail.push({ 方案: name, 章节: chapter, 阶段: stage, 参战: fs.length, 失败: fs.filter(f => !f.won).length,
              平均入场生命: mean('hpStart'), 平均掉血: mean('hpLost'), 平均回合: mean('rounds') });
          }
        }
        console.table(detail);
      }
    }
    console.table(rows);
  } finally { pool.close(); }
}
main().catch(e => { console.error(e); process.exitCode = 1; });
