#!/usr/bin/env node
'use strict';
// 上线前低功耗摸底：进阶 0~5 难度梯度 + 5 个付费主题包与随机池稳定性/强度扫描
const fs = require('fs');
const path = require('path');
const { Pool } = require('./lib/pool');
const { loadGame } = require('./lib/loadGame');
const S = require('./lib/stats');

const REPORT_DIR = path.join(__dirname, 'reports');
const CKPT_PATH = path.join(REPORT_DIR, 'ckpt-launch-audit.json');
const RUNS = Number(process.env.AUDIT_RUNS || 300);
const SEED = Number(process.env.AUDIT_SEED || 7);
const WORKERS = Number(process.env.AUDIT_WORKERS || 3);
const COOL_MS = Number(process.env.AUDIT_COOL_MS || 1500);
const sleep = (ms) => new Promise((r) => setTimeout(r, ms));

const BASE_THEMES = ['discard', 'shield', 'poison'];

function loadCkpt() {
  if (fs.existsSync(CKPT_PATH)) return JSON.parse(fs.readFileSync(CKPT_PATH, 'utf8'));
  return { runs: RUNS, seed: SEED, results: {} };
}
function saveCkpt(ckpt) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(CKPT_PATH, JSON.stringify(ckpt, null, 1));
}

function summarizePack(res, G, focusTheme) {
  const sm = S.summarize(res);
  const ok = res.filter((r) => !r.error);
  const avgProg = S.avg(ok.map((r) => (typeof r.progress === 'number' ? r.progress : r.wavesCleared)));
  const wavePass = sm.perWave.map((w) => S.pct(w.clearRate, 0));
  const condPass = sm.perWave.map((w) => S.pct(w.passRate, 0));
  // 找出该主题下被选最多的前 3 张卡及其胜率
  let themeCards = [];
  if (focusTheme) {
    const cards = G.D.SHOP_HEROES.filter((c) => c.theme === focusTheme);
    themeCards = cards
      .map((c) => {
        const st = sm.cardStat[c.id] || { offered: 0, picked: 0, owned: 0, wins: 0 };
        return {
          id: c.id,
          name: c.name,
          tier: c.tier,
          offered: st.offered,
          pickRate: st.offered ? st.picked / st.offered : 0,
          owned: st.owned,
          winRate: st.owned ? st.wins / st.owned : 0
        };
      })
      .sort((a, b) => b.owned - a.owned);
  }
  const themeAvgPick = themeCards.length ? S.avg(themeCards.filter((c) => c.offered > 0).map((c) => c.pickRate)) : null;
  return {
    runs: sm.runs,
    errors: sm.errors,
    errorSample: sm.errors ? sm.errorSamples[0].error.split('\n').slice(0, 3).join(' | ') : null,
    clearRate: sm.clearRate,
    ci: sm.ci,
    avgWaves: sm.avgWavesCleared,
    avgProg,
    medianPeak: sm.medianPeakHit,
    wavePass,
    condPass,
    themeAvgPick,
    topCards: themeCards.slice(0, 5)
  };
}

async function main() {
  const G = loadGame({});
  const ckpt = loadCkpt();
  if (ckpt.runs !== RUNS || ckpt.seed !== SEED) {
    ckpt.runs = RUNS;
    ckpt.seed = SEED;
    ckpt.results = {};
  }

  const jobs = [];
  // 1. 进阶 0~5 梯度（露西娅 01 基准 / 莱拉 03 换牌敏感 / 尤莉 06 顶配）
  const ascHeroes = [
    { id: 'hero_01', label: '01 露西娅(免费)' },
    { id: 'hero_03', label: '03 莱拉(换牌)' },
    { id: 'hero_06', label: '06 尤莉(100珠)' }
  ];
  for (const h of ascHeroes) {
    for (let asc = 0; asc <= 5; asc++) {
      jobs.push({
        key: `asc:${h.id}:a${asc}`,
        group: 'asc',
        heroId: h.id,
        heroLabel: h.label,
        asc,
        ads: false,
        cfg: { heroId: h.id, ascension: asc, themes: BASE_THEMES, ads: false, forceCards: [], forceRelics: [], banCards: [], aiParams: {} }
      });
    }
  }
  // 补充：01 进阶 5 含广告复活
  jobs.push({
    key: 'asc:hero_01:a5:ads',
    group: 'asc_ads',
    heroId: 'hero_01',
    heroLabel: '01 露西娅(含广告)',
    asc: 5,
    ads: true,
    cfg: { heroId: 'hero_01', ascension: 5, themes: BASE_THEMES, ads: true, forceCards: [], forceRelics: [], banCards: [], aiParams: {} }
  });

  // 2. 5 个付费主题包 + 随机池（基于 hero_01 进阶 0）
  const themeJobs = [
    { id: 'base', label: '免费三流派 (弃/盾/毒)', themes: BASE_THEMES, focus: null },
    { id: 'frost', label: '极寒 + 弃/盾', themes: ['frost', 'discard', 'shield'], focus: 'frost' },
    { id: 'hand', label: '留手 + 弃/盾', themes: ['hand', 'discard', 'shield'], focus: 'hand' },
    { id: 'summon', label: '献祭 + 弃/盾', themes: ['summon', 'discard', 'shield'], focus: 'summon' },
    { id: 'blood', label: '燃血 + 弃/盾', themes: ['blood', 'discard', 'shield'], focus: 'blood' },
    { id: 'dice', label: '奇运 + 弃/盾', themes: ['dice', 'discard', 'shield'], focus: 'dice' },
    { id: 'random', label: '全8流派随机3个', themes: 'random', focus: null }
  ];
  for (const t of themeJobs) {
    jobs.push({
      key: `theme:${t.id}`,
      group: 'theme',
      themeId: t.id,
      themeLabel: t.label,
      focus: t.focus,
      cfg: { heroId: 'hero_01', ascension: 0, themes: t.themes, ads: false, forceCards: [], forceRelics: [], banCards: [], aiParams: {} }
    });
  }

  const pool = new Pool(WORKERS);
  const t0 = Date.now();
  let idx = 0;
  for (const j of jobs) {
    idx++;
    if (ckpt.results[j.key]) {
      const r = ckpt.results[j.key];
      console.log(`[续传 ${idx}/${jobs.length}] ${j.key} 通关 ${S.pct(r.clearRate)} 过章 ${r.avgWaves.toFixed(2)} 进度 ${r.avgProg.toFixed(2)} 报错 ${r.errors}`);
      continue;
    }
    const ts = Date.now();
    const raw = await pool.run(j.cfg, RUNS, SEED);
    const sum = summarizePack(raw, G, j.focus || null);
    ckpt.results[j.key] = sum;
    saveCkpt(ckpt);
    console.log(`[完成 ${idx}/${jobs.length}] ${j.key} 通关 ${S.pct(sum.clearRate)} (95% ${S.pct(sum.ci[0], 0)}~${S.pct(sum.ci[1], 0)}) 过章 ${sum.avgWaves.toFixed(2)} 进度 ${sum.avgProg.toFixed(2)} 报错 ${sum.errors} (${((Date.now() - ts) / 1000).toFixed(1)}s)`);
    if (COOL_MS > 0 && idx < jobs.length) await sleep(COOL_MS);
  }
  pool.close();

  // 生成 Markdown 报告
  const lines = [
    '# 上线前摸底报告：进阶 0~5 难度梯度 & 5 个付费主题包',
    '',
    `生成时间 ${new Date().toLocaleString('zh-CN')} · 老手 AI（带新版进化）· 每组 ${RUNS} 局 · 种子 ${SEED} · 并发 ${WORKERS} 核`,
    '',
    '## 1. 进阶 0~5 难度梯度（免费三流派，零广告）',
    '',
    '| 主将 | 进阶 | 通关率 | 95% 区间 | 平均过章 | 进度分 | 报错 | W1..W8 累计通过率 |',
    '|---|---|---|---|---|---|---|---|'
  ];
  for (const h of ascHeroes) {
    for (let asc = 0; asc <= 5; asc++) {
      const r = ckpt.results[`asc:${h.id}:a${asc}`];
      lines.push(`| ${h.label} | 进阶 ${asc} | **${S.pct(r.clearRate)}** | ${S.pct(r.ci[0], 0)}~${S.pct(r.ci[1], 0)} | ${r.avgWaves.toFixed(2)} | ${r.avgProg.toFixed(2)} | ${r.errors} | ${r.wavePass.join(' / ')} |`);
    }
  }
  const rAds = ckpt.results['asc:hero_01:a5:ads'];
  lines.push(`| 01 露西娅(含广告复活) | 进阶 5 | **${S.pct(rAds.clearRate)}** | ${S.pct(rAds.ci[0], 0)}~${S.pct(rAds.ci[1], 0)} | ${rAds.avgWaves.toFixed(2)} | ${rAds.avgProg.toFixed(2)} | ${rAds.errors} | ${rAds.wavePass.join(' / ')} |`);

  lines.push('', '## 2. 5 个付费主题包 & 随机池（英雄01 · 进阶 0 · 零广告）', '');
  const baseR = ckpt.results['theme:base'];
  lines.push('| 主题组合 | 通关率 | 对比免费基准 | 平均过章 | 进度分 | 报错 | 该主题卡平均选取率 |');
  lines.push('|---|---|---|---|---|---|---|');
  for (const t of themeJobs) {
    const r = ckpt.results[`theme:${t.id}`];
    const diff = r.clearRate - baseR.clearRate;
    const diffStr = t.id === 'base' ? '-' : `${diff >= 0 ? '+' : ''}${S.pct(diff)}`;
    const pickStr = r.themeAvgPick !== null ? S.pct(r.themeAvgPick, 0) : '-';
    lines.push(`| ${t.label} | **${S.pct(r.clearRate)}** | ${diffStr} | ${r.avgWaves.toFixed(2)} | ${r.avgProg.toFixed(2)} | ${r.errors} | ${pickStr} |`);
  }

  lines.push('', '### 各付费主题包高出场卡 Top 5（相关性参考）', '');
  for (const t of themeJobs.filter((x) => x.focus)) {
    const r = ckpt.results[`theme:${t.id}`];
    lines.push(`**${t.label}**（报错：${r.errors}${r.errorSample ? ` · 示例：\`${r.errorSample}\`` : ''}）`);
    if (r.topCards && r.topCards.length) {
      lines.push('', '| 卡牌 | 档 | 出现 | 选取率 | 持有局数 | 持有通关率 |', '|---|---|---|---|---|---|');
      for (const c of r.topCards) {
        lines.push(`| ${c.name} (\`${c.id}\`) | ${c.tier} | ${c.offered} | ${S.pct(c.pickRate, 0)} | ${c.owned} | ${S.pct(c.winRate, 0)} |`);
      }
    }
    lines.push('');
  }

  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const outBase = path.join(REPORT_DIR, `${stamp}-launch-audit`);
  fs.writeFileSync(outBase + '.md', lines.join('\n'));
  fs.writeFileSync(outBase + '.json', JSON.stringify(ckpt, null, 1));
  console.log(`\n摸底报告已保存：${path.relative(process.cwd(), outBase)}.md（总耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s）`);
}

main().catch((e) => { console.error(e); process.exit(1); });
