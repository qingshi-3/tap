'use strict';
const fs = require('fs');
const path = require('path');

const REPO = path.resolve(__dirname, '..');
const { loadGame } = require(path.join(REPO, 'sim/lib/loadGame'));
const { Pool } = require(path.join(REPO, 'sim/lib/pool'));
const S = require(path.join(REPO, 'sim/lib/stats'));

const RUNS = Number(process.env.RUNS || 30);
const SEED = Number(process.env.SEED || 2026);
const WORKERS = Number(process.env.WORKERS || 4);
const CKPT_PATH = path.join(REPO, 'sim/reports/branch-matrix-asc0-vs-asc5.json');
const REPORT_PATH = path.join(REPO, 'sim/reports/branch-matrix-asc0-vs-asc5.md');

function loadCkpt() {
  if (fs.existsSync(CKPT_PATH)) {
    try { return JSON.parse(fs.readFileSync(CKPT_PATH, 'utf8')); } catch (_) {}
  }
  return { meta: { runs: RUNS, seed: SEED }, results: {} };
}

function saveCkpt(ckpt) {
  fs.writeFileSync(CKPT_PATH, JSON.stringify(ckpt, null, 2));
}

function summarizeJob(res) {
  const ok = res.filter((r) => !r.error);
  const errors = res.length - ok.length;
  const n = ok.length || 1;
  const wins = ok.filter((r) => r.won).length;
  const clearRate = wins / n;
  const avgWaves = S.avg(ok.map((r) => r.wavesCleared || 0));
  const avgProg = S.avg(ok.map((r) => (typeof r.progress === 'number' ? r.progress : r.wavesCleared || 0)));
  const peaks = ok.map((r) => r.peakHit || 0).sort((a, b) => a - b);
  const medianPeak = peaks[Math.floor(peaks.length / 2)] || 0;
  const reachW6 = ok.filter((r) => (r.wavesCleared || 0) >= 6).length / n;
  const losses = ok.filter((r) => !r.won);
  const dwCount = {};
  for (const r of losses) {
    const k = `W${r.deathWave || '?'}`;
    dwCount[k] = (dwCount[k] || 0) + 1;
  }
  let topDeath = '-';
  if (losses.length) {
    const sorted = Object.entries(dwCount).sort((a, b) => b[1] - a[1]);
    const [w, c] = sorted[0];
    topDeath = `${w}(${Math.round((c / losses.length) * 100)}%)`;
  }
  return {
    n: ok.length,
    errors,
    clearRate,
    avgWaves,
    avgProg,
    medianPeak,
    reachW6,
    topDeath,
    firstErr: errors ? res.find((r) => r.error).error.split('\n')[0] : null
  };
}

function buildJobs(G) {
  const M = G.META;
  const fastAi = { topK: 3, discardSamples: 1 };
  const themeJobs = [];
  const liveThemes = Object.keys(G.D.THEMES).filter((t) => t !== 'core');
  for (const th of liveThemes) {
    const label = (G.D.THEMES[th] && G.D.THEMES[th].short) || th;
    for (const asc of [0, 5]) {
      themeJobs.push({
        key: `theme|${th}|asc${asc}`,
        group: 'theme',
        id: th,
        name: label,
        asc,
        cfg: {
          heroId: 'hero_01',
          ascension: asc,
          themes: 'with:' + th,
          ads: false,
          forceCards: [],
          forceRelics: [],
          banCards: [],
          aiParams: { ...fastAi, focusTheme: th }
        }
      });
    }
  }

  const heroJobs = [];
  for (const h of G.HEROES) {
    const e = M.HERO_EVOLUTIONS[h.id];
    let routes = [];
    if (h.id === 'hero_05') {
      routes = [
        { route: 'A', label: '孤狼→独行', forceEvo: { 2: 'evo_h05_w3', 3: 'evo_h05_w6' } },
        { route: 'B', label: '狼群→头狼', forceEvo: { 2: 'evo_h05_w3b', 3: 'evo_h05_w6b' } }
      ];
    } else if (h.id === 'hero_10') {
      routes = [
        { route: 'A', label: '深渊', forceEvo: { 3: 'evo_h10_abyss' } },
        { route: 'B', label: '赎罪', forceEvo: { 3: 'evo_h10_atone' } }
      ];
    } else if (e && Array.isArray(e.w6) && e.w6.length >= 2) {
      routes = [
        { route: 'A', label: e.w6[0].name, forceEvo: { 2: e.w3.id, 3: e.w6[0].id } },
        { route: 'B', label: e.w6[1].name, forceEvo: { 2: e.w3.id, 3: e.w6[1].id } }
      ];
    } else {
      throw new Error(`无法解析英雄 ${h.id} 的 A/B 路线`);
    }
    for (const rt of routes) {
      for (const asc of [0, 5]) {
        heroJobs.push({
          key: `hero|${h.id}|${rt.route}|asc${asc}`,
          group: 'hero',
          heroId: h.id,
          heroName: h.name,
          route: rt.route,
          routeLabel: rt.label,
          asc,
          cfg: {
            heroId: h.id,
            ascension: asc,
            themes: 'random',
            ads: false,
            forceCards: [],
            forceRelics: [],
            banCards: [],
            forceEvo: rt.forceEvo,
            aiParams: { ...fastAi }
          }
        });
      }
    }
  }
  return { themeJobs, heroJobs, liveThemes };
}

async function main() {
  const G = loadGame({});
  const { themeJobs, heroJobs, liveThemes } = buildJobs(G);
  const allJobs = [...themeJobs, ...heroJobs];
  const ckpt = loadCkpt();
  if (ckpt.meta.runs !== RUNS || ckpt.meta.seed !== SEED) {
    ckpt.meta = { runs: RUNS, seed: SEED };
    ckpt.results = {};
  }

  const pool = new Pool(WORKERS);
  const t0 = Date.now();
  let doneCount = 0;
  for (const jb of allJobs) {
    doneCount++;
    if (ckpt.results[jb.key]) {
      console.log(`[续传 ${doneCount}/${allJobs.length}] ${jb.key} clear=${S.pct(ckpt.results[jb.key].clearRate)}`);
      continue;
    }
    const jt0 = Date.now();
    const res = await pool.run(jb.cfg, RUNS, SEED);
    const stat = summarizeJob(res);
    ckpt.results[jb.key] = stat;
    saveCkpt(ckpt);
    const dt = ((Date.now() - jt0) / 1000).toFixed(1);
    console.log(`[完成 ${doneCount}/${allJobs.length}] ${jb.key} clear=${S.pct(stat.clearRate)} waves=${stat.avgWaves.toFixed(2)} peak=${stat.medianPeak} death=${stat.topDeath} err=${stat.errors} (${dt}s)`);
    if (stat.firstErr) console.error('  ERR:', stat.firstErr);
  }
  pool.close();

  const fmtPct = (v) => (v * 100).toFixed(0) + '%';
  const fmtDelta = (a, b) => {
    const d = Math.round((b - a) * 100);
    return (d >= 0 ? '+' : '') + d + 'pp';
  };

  // Part A table
  const themeRows = liveThemes.map((th) => {
    const label = (G.D.THEMES[th] && G.D.THEMES[th].short) || th;
    const r0 = ckpt.results[`theme|${th}|asc0`];
    const r5 = ckpt.results[`theme|${th}|asc5`];
    return {
      th,
      label,
      r0,
      r5,
      row: [
        `${label} (${th})`,
        fmtPct(r0.clearRate),
        r0.avgWaves.toFixed(2),
        r0.medianPeak,
        fmtPct(r5.clearRate),
        r5.avgWaves.toFixed(2),
        r5.medianPeak,
        fmtDelta(r0.clearRate, r5.clearRate),
        r5.topDeath
      ]
    };
  }).sort((a, b) => b.r5.clearRate - a.r5.clearRate || b.r0.clearRate - a.r0.clearRate);

  // Part B table
  const heroRows = [];
  for (const h of G.HEROES) {
    const a0 = ckpt.results[`hero|${h.id}|A|asc0`];
    const a5 = ckpt.results[`hero|${h.id}|A|asc5`];
    const b0 = ckpt.results[`hero|${h.id}|B|asc0`];
    const b5 = ckpt.results[`hero|${h.id}|B|asc5`];
    const rtA = heroJobs.find((j) => j.heroId === h.id && j.route === 'A').routeLabel;
    const rtB = heroJobs.find((j) => j.heroId === h.id && j.route === 'B').routeLabel;
    heroRows.push({
      heroId: h.id,
      heroName: h.name,
      rtA, rtB, a0, a5, b0, b5,
      avg5: (a5.clearRate + b5.clearRate) / 2,
      rowA: [`${h.name} · A(${rtA})`, fmtPct(a0.clearRate), a0.avgWaves.toFixed(2), fmtPct(a5.clearRate), a5.avgWaves.toFixed(2), fmtDelta(a0.clearRate, a5.clearRate), fmtPct(a5.reachW6), a5.topDeath],
      rowB: [`${h.name} · B(${rtB})`, fmtPct(b0.clearRate), b0.avgWaves.toFixed(2), fmtPct(b5.clearRate), b5.avgWaves.toFixed(2), fmtDelta(b0.clearRate, b5.clearRate), fmtPct(b5.reachW6), b5.topDeath]
    });
  }

  const md = [
    '# 全局分支通关率矩阵（Asc 0 vs Asc 5）',
    '',
    `- 生成时间：${new Date().toLocaleString('zh-CN')}`,
    `- 配置：每分支 ${RUNS} 局，种子 ${SEED}~${SEED + RUNS - 1}，零广告，快速老手 AI（topK=3, discardSamples=1），2 核低占用串行跑完`,
    `- 进阶规则：Asc 5 = Boss 血量 ×1.35、伤害 ×1.15、刷新 4G、开局洗入 2 张不可净化厄咒（手牌上限 6 与换牌 3 不扣）`,
    '',
    '## 一、7 现役流派（专精 AI：`with:<流派>` + `focusTheme` · 英雄 01 露西娅）',
    '',
    S.mdTable(['流派', 'Asc0 通关', 'Asc0 波次', 'Asc0 峰值', 'Asc5 通关', 'Asc5 波次', 'Asc5 峰值', '0→5 落差', 'Asc5 高发死因'], themeRows.map((x) => x.row)),
    '',
    '## 二、12 英雄 × A/B 进化路线（随机 3 流派 · 强制锁定进化分支）',
    '',
    S.mdTable(['英雄 · 分支', 'Asc0 通关', 'Asc0 波次', 'Asc5 通关', 'Asc5 波次', '0→5 落差', 'Asc5 到达W6', 'Asc5 高发死因'], heroRows.flatMap((x) => [x.rowA, x.rowB])),
    '',
    `总耗时：${((Date.now() - t0) / 60000).toFixed(1)} 分钟`
  ].join('\n');

  fs.mkdirSync(path.dirname(REPORT_PATH), { recursive: true });
  fs.writeFileSync(REPORT_PATH, md);
  console.log('\n=== 报告已写入 ===\n' + REPORT_PATH);
  console.log('\n' + md);
}

main().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
