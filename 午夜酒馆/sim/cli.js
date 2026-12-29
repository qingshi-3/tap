#!/usr/bin/env node
'use strict';
// 《日蚀战团》强度回归模拟器 · 命令行入口。用法见 sim/README.md 或 `node sim/cli.js help`
const fs = require('fs');
const path = require('path');
const { loadGame, checkDrift, writeLock, loadOverridesFile } = require('./lib/loadGame');
const { Pool } = require('./lib/pool');
const S = require('./lib/stats');

const DEFAULT_THEMES = ['discard', 'frost', 'poison'];
const REPORT_DIR = path.join(__dirname, 'reports');

function parseArgs(argv) {
  const args = { _: [] };
  for (let i = 0; i < argv.length; i++) {
    const a = argv[i];
    if (a.startsWith('--')) {
      const key = a.slice(2);
      const nxt = argv[i + 1];
      if (nxt === undefined || nxt.startsWith('--')) args[key] = true;
      else { args[key] = nxt; i++; }
    } else args._.push(a);
  }
  return args;
}
const list = (v) => (v && v !== true ? String(v).split(',').map((s) => s.trim()).filter(Boolean) : []);

function baseCfg(args) {
  // 'random' 和 'with:流派'（本流派 + 随机 2 个搭档）要原样传给 runOne，不能拆成列表
  const themes = (args.themes === 'random' || String(args.themes || '').startsWith('with:')) ? args.themes : (list(args.themes).length ? list(args.themes) : DEFAULT_THEMES);
  let overrides = loadOverridesFile(args.override);
  const aiParams = args.ai ? JSON.parse(fs.readFileSync(path.resolve(args.ai), 'utf8')) : {};
  if (args.level) aiParams.level = args.level;
  if (args['evo-policy']) aiParams.evoPolicy = args['evo-policy'];
  // --evo 2:evo_h07_w3,3:none   强制Ⅱ阶 / Ⅲ阶的进化选择
  const forceEvo = {};
  for (const kv of list(args.evo)) { const [st, id] = kv.split(':'); forceEvo[st] = id; }
  return {
    heroId: args.hero || 'hero_01',
    ascension: Number(args.asc || 0),
    themes,
    ads: Boolean(args.ads),
    forceCards: list(args['force-card']),
    forceRelics: list(args['force-relic']),
    banCards: list(args['ban-card']),
    forceEvo: Object.keys(forceEvo).length ? forceEvo : undefined,
    noEvo: Boolean(args['no-evo']),
    overrides,
    aiParams
  };
}

function mergeOverrides(a, b) {
  if (!a) return b;
  if (!b) return a;
  const out = JSON.parse(JSON.stringify(a));
  const merge = (t, p) => {
    for (const [k, v] of Object.entries(p)) {
      if (v && typeof v === 'object' && !Array.isArray(v) && t[k] && typeof t[k] === 'object') merge(t[k], v);
      else t[k] = v;
    }
  };
  merge(out, b);
  if (a.bossHpMult && b.bossHpMult) out.bossHpMult = a.bossHpMult * b.bossHpMult;
  if (a.bossDmgMult && b.bossDmgMult) out.bossDmgMult = a.bossDmgMult * b.bossDmgMult;
  return out;
}

function driftBanner() {
  const d = checkDrift();
  if (d.firstRun) {
    writeLock('首次运行自动记录');
    return;
  }
  if (!d.ok) {
    console.warn('\n⚠ 游戏流程代码有改动：v14Main.js 中 ' + d.changed.join('、') + ' 的数值逻辑和模拟器记录的版本不一致。');
    console.warn('  请核对 sim/lib/flow.js 里对应的镜像方法，确认同步后运行 `node sim/cli.js check --accept`。\n');
  }
}

function makePool(args) {
  const n = args.workers ? Number(args.workers) : undefined;
  return new Pool(n);
}

function progress(label) {
  let last = 0;
  return (done, total) => {
    const now = Date.now();
    if (now - last > 800 || done === total) {
      last = now;
      process.stderr.write(`\r${label} ${done}/${total}   `);
      if (done === total) process.stderr.write('\n');
    }
  };
}

function saveReport(name, md, json) {
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  const stamp = new Date().toISOString().replace(/[:T]/g, '-').slice(0, 16);
  const base = path.join(REPORT_DIR, `${stamp}-${name}`);
  fs.writeFileSync(base + '.md', md);
  if (json) fs.writeFileSync(base + '.json', JSON.stringify(json, null, 1));
  console.log(`\n报告已保存：${path.relative(process.cwd(), base)}.md`);
}

function cfgLabel(cfg) {
  const t = cfg.themes === 'random' ? '随机3流派' : typeof cfg.themes === 'string' ? (cfg.themes.startsWith('with:') ? `${cfg.themes.slice(5)} + 随机 2 个` : cfg.themes) : cfg.themes.join('/');
  const bits = [(cfg.aiParams && cfg.aiParams.level === 'novice') ? '新手AI' : '老手AI', `英雄 ${cfg.heroId}`, `进阶 ${cfg.ascension}`, `流派 ${t}`, cfg.ads ? '广告组（第三章起，复活与普通货架刷新各一次）' : '零广告'];
  if (cfg.forceCards.length) bits.push('强制带卡 ' + cfg.forceCards.join(','));
  if (cfg.forceRelics.length) bits.push('强制秘宝 ' + cfg.forceRelics.join(','));
  if (cfg.noEvo) bits.push('不进化');
  else if (cfg.forceEvo) bits.push('进化 ' + Object.entries(cfg.forceEvo).map(([k, v]) => `${k}阶:${v}`).join(','));
  else bits.push('进化 AI:' + ((cfg.aiParams && cfg.aiParams.evoPolicy) || 'value'));
  return bits.join(' · ');
}

// 成对差值（同种子 A/B）
function pairedDelta(A, B) {
  const n = Math.min(A.length, B.length);
  const d = [];
  const dw = [];
  for (let i = 0; i < n; i++) {
    if (A[i].error || B[i].error) continue;
    d.push((A[i].won ? 1 : 0) - (B[i].won ? 1 : 0));
    dw.push(A[i].wavesCleared - B[i].wavesCleared);
  }
  const m = S.avg(d);
  const sd = Math.sqrt(S.avg(d.map((x) => (x - m) ** 2)));
  return { delta: m, se: sd / Math.sqrt(Math.max(1, d.length)), dWaves: S.avg(dw) };
}

// 进度分 = 赢下（含跳过）的战斗数 + 死掉那一场打掉的血量比例；成对差值
function pairedProg(A, B) {
  const prog = (r) => (typeof r.progress === 'number' ? r.progress : r.wavesCleared);
  const d = [];
  for (let i = 0; i < Math.min(A.length, B.length); i++) if (!A[i].error && !B[i].error) d.push(prog(A[i]) - prog(B[i]));
  const m = S.avg(d);
  return { m, se: Math.sqrt(S.avg(d.map((x) => (x - m) ** 2)) / Math.max(1, d.length)) };
}

// 标尺预算（旧标尺初值，体系重做后以 docs/设计-标杆.md 为准）：单位按档位，秘宝按价格 × 每 G 点数
const CARD_TIER_BUDGET = { C: 0, B: 1, A: 1.5, S: 2, SSS: 3 };
const PTS_PER_GOLD = 0.5;

// ========== 命令 ==========

async function cmdRun(args) {
  const cfg = baseCfg(args);
  const runs = Number(args.runs || 500);
  const seed = Number(args.seed || 1);
  const pool = makePool(args);
  const t0 = Date.now();
  const res = await pool.run(cfg, runs, seed, progress('跑局中'));
  pool.close();
  const Sm = S.summarize(res);
  console.log(S.formatSummary(Sm, cfgLabel(cfg)));
  console.log(`耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (Sm.errors) console.log('报错示例：\n' + Sm.errorSamples.map((e) => e.error.split('\n').slice(0, 4).join('\n')).join('\n---\n'));

  const G = loadGame({ overrides: cfg.overrides });
  const nameOf = (id) => (G.D.ALL_HERO_MAP[id] && G.D.ALL_HERO_MAP[id].name) || (G.D.RELICS.find((r) => r.id === id) || {}).name || id;
  const cardRows = Object.entries(Sm.cardStat)
    .filter(([id]) => !id.startsWith('st_'))
    .map(([id, s]) => [nameOf(id), id, s.offered, s.offered ? S.pct(s.picked / s.offered, 0) : '-', s.owned, s.owned ? S.pct(s.wins / s.owned, 0) : '-'])
    .sort((a, b) => b[4] - a[4]);
  const relicRows = Object.entries(Sm.relicStat)
    .map(([id, s]) => [nameOf(id), id, s.owned, S.pct(s.wins / s.owned, 0)])
    .sort((a, b) => b[2] - a[2]);
  const md = [
    `# 模拟报告 · ${cfgLabel(cfg)}`,
    '',
    `生成时间 ${new Date().toLocaleString('zh-CN')}，种子 ${seed}~${seed + runs - 1}`,
    '',
    S.formatSummaryMd(Sm, '总览'),
    '',
    '## 侠客卡（相关性统计：持有该卡的局通关率，受 AI 选牌偏好影响，因果结论请用 scan）',
    '',
    S.mdTable(['卡牌', 'id', '被提供次数', 'AI 选取率', '持有局数', '持有局通关率'], cardRows),
    '',
    '## 秘宝',
    '',
    S.mdTable(['秘宝', 'id', '持有局数', '持有局通关率'], relicRows)
  ].join('\n');
  if (!args['no-report']) saveReport(args.name || 'run', md, { cfg: { ...cfg, overrides: cfg.overrides || null }, summary: Sm });
}

async function cmdScan(args) {
  const what = args._[1] || 'cards';
  if (what === 'evos') return cmdScanEvos(args);
  const cfg0 = baseCfg(args);
  // --fast：和 scan evos 一样的快速 AI（topK 3、换牌抽样 1）
  if (args.fast && !args.ai) cfg0.aiParams = { topK: 3, discardSamples: 1, ...cfg0.aiParams };
  const runs = Number(args.runs || 300);
  const seed = Number(args.seed || 1);
  const unit = Number(args.unit || 0.5); // 1 点对应的进度分（2026-11-29 实测 ≈ 0.5）
  const pool = makePool(args);
  const G = loadGame({ overrides: cfg0.overrides });
  const only = list(args.only);
  const t0 = Date.now();
  const baseCache = new Map();
  const baseline = async (cfg) => {
    const key = JSON.stringify([cfg.themes, cfg.heroId, cfg.ascension, cfg.stopAfterWave || 0, cfg.overrides || null, cfg.forceEvo || null, cfg.noEvo || false, cfg.forceBoss || null, cfg.noAffix || false]);
    if (!baseCache.has(key)) baseCache.set(key, await pool.run(cfg, runs, seed));
    return baseCache.get(key);
  };
  const withTheme = (theme) => {
    if (cfg0.themes === 'random' || !theme || theme === 'core' || cfg0.themes.includes(theme)) return cfg0.themes;
    return [theme, ...cfg0.themes.slice(0, 2)];
  };

  const rows = [];
  let items;
  if (what === 'cards') items = G.D.SHOP_HEROES.map((h) => ({ id: h.id, name: h.name, tier: h.tier, theme: h.theme }));
  else if (what === 'relics') items = G.D.RELICS.map((r) => ({ id: r.id, name: r.name, tier: r.tier, theme: r.theme, cost: r.cost }));
  else if (what === 'heroes') items = G.HEROES.map((h) => ({ id: h.id, name: h.name, tier: '-', theme: 'core' }));
  else if (what === 'bosses') items = G.D.BOSS_POOL.map((b, i) => ({ id: b.id, name: b.name, tier: '-', theme: 'core', idx: i, band: b.band }));
  else if (what === 'inscriptions') items = G.D.INSCRIPTIONS.map((x) => ({ id: x.id, name: x.name, tier: x.tier, theme: 'core' }));
  else throw new Error('scan 只支持 cards / relics / heroes / bosses / inscriptions');
  if (only.length) items = items.filter((x) => only.includes(x.id));
  if (args.theme) items = items.filter((x) => x.theme === args.theme);

  const bossWave = Number(args.wave || 4);
  let i = 0;
  for (const it of items) {
    i++;
    process.stderr.write(`\r扫描 ${what} ${i}/${items.length} ${it.id}            `);
    let A, B;
    if (what === 'inscriptions') {
      B = await baseline(cfg0);
      A = await pool.run({ ...cfg0, forceInscriptions: [it.id], forceInscriptionsAt: Number(args['ins-at'] || 1) }, runs, seed);
    } else if (what === 'cards' || what === 'relics') {
      const cfgB = { ...cfg0, themes: withTheme(it.theme) };
      const cfgA = { ...cfgB, [what === 'cards' ? 'forceCards' : 'forceRelics']: [...(what === 'cards' ? cfg0.forceCards : cfg0.forceRelics), it.id] };
      B = await baseline(cfgB);
      A = await pool.run(cfgA, runs, seed);
    } else if (what === 'heroes') {
      B = await baseline({ ...cfg0, heroId: 'hero_01' });
      A = await pool.run({ ...cfg0, heroId: it.id }, runs, seed);
    } else {
      // 每个 Boss 放在它所在段的代表章节打：前段第 2 章、中段第 5 章、终段第 7 章（--wave 可强制指定）
      const bw = args.wave ? bossWave : ({ 1: 2, 2: 5, 3: 7 })[it.band] || bossWave;
      it.wave = bw;
      A = await pool.run({ ...cfg0, forceBoss: { [bw]: it.id }, noAffix: !args.affix, stopAfterWave: bw }, runs, seed);
      B = null;
    }
    const SA = S.summarize(A);
    if (what === 'bosses') {
      const w = SA.perWave[(it.wave || bossWave) - 1];
      rows.push({ ...it, pass: w.passRate, rounds: w.avgRounds, hpLost: w.avgHpLost, berserk: w.berserkRate, ult: w.ultRate, cap: w.capRate });
      continue;
    }
    const SB = S.summarize(B);
    const pd = pairedDelta(A, B);
    const pp = pairedProg(A, B);
    const budget = what === 'cards' || what === 'inscriptions' ? CARD_TIER_BUDGET[it.tier] : what === 'relics' ? (it.cost || 0) * PTS_PER_GOLD : undefined;
    rows.push({ ...it, clearA: SA.clearRate, clearB: SB.clearRate, delta: pd.delta, se: pd.se, dWaves: pd.dWaves, pts: pp.m / unit, ptsSe: pp.se / unit, budget });
    process.stderr.write(`\r${it.id} 点数 ${(pp.m / unit >= 0 ? '+' : '') + (pp.m / unit).toFixed(1)}${budget !== undefined ? ` / 预算 ${budget}` : ''}                    \n`);
  }
  process.stderr.write('\n');
  pool.close();

  let md;
  if (what === 'bosses') {
    rows.sort((a, b) => a.pass - b.pass);
    const head = ['Boss', 'id', `放在第${bossWave}波通过率`, '平均回合', '掉血', '狂暴率', '吃大招', '触顶'];
    const body = rows.map((r) => [r.name, r.id, S.pct(r.pass), r.rounds.toFixed(1), r.hpLost.toFixed(1), S.pct(r.berserk, 0), S.pct(r.ult, 0), S.pct(r.cap, 0)]);
    console.log(S.table(head, body, [12, 14, 14, 8, 6, 6, 6, 5]));
    md = [`# Boss 扫描 · 统一放在第 ${bossWave} 波`, '', cfgLabel(cfg0) + ` · 每个 ${runs} 局`, '', S.mdTable(head, body)].join('\n');
  } else {
    rows.sort((a, b) => b.pts - a.pts);
    // 2026-12-08 起（reports/2026-12-08-legend-budget.md）：「开局强制带 1 张」的测法整条标尺都低于 CARD_TIER_BUDGET，
    // 所以卡 / 铭文的「判断」改和本次扫描的同档中位数比（同档 ≥ 3 项时），预算只作设计目标展示；秘宝仍和价格预算比。
    const median = (a) => { const s = [...a].sort((x, y) => x - y), n = s.length; return n % 2 ? s[(n - 1) / 2] : (s[n / 2 - 1] + s[n / 2]) / 2; };
    const tierMed = {};
    if (what === 'cards' || what === 'inscriptions') {
      const byTier = {};
      for (const r of rows) (byTier[r.tier] = byTier[r.tier] || []).push(r.pts);
      for (const [t, a] of Object.entries(byTier)) if (a.length >= 3) tierMed[t] = median(a);
    }
    const ref = (r) => (tierMed[r.tier] !== undefined ? tierMed[r.tier] : r.budget);
    // 差距超过 max(0.5 点, 95% 区间) 才下结论
    const flag = (r) => {
      if (ref(r) === undefined) return '';
      const gap = r.pts - ref(r);
      const tol = Math.max(0.5, 1.96 * r.ptsSe);
      return gap > tol ? '超模' : gap < -tol ? '欠模' : '';
    };
    const sgn = (x, d = 1) => (x >= 0 ? '+' : '') + x.toFixed(d);
    const head = ['名称', 'id', '档', '价', '点数', '±', '预算', '同档中位', '差', '判断', '通关率变化', '多打波数'];
    const body = rows.map((r) => [r.name, r.id, r.tier, r.cost !== undefined ? r.cost + 'G' : '-', sgn(r.pts), (1.96 * r.ptsSe).toFixed(1),
      r.budget !== undefined ? r.budget.toFixed(1) : '-', tierMed[r.tier] !== undefined ? sgn(tierMed[r.tier], 2) : '-',
      ref(r) !== undefined ? sgn(r.pts - ref(r)) : '-', flag(r),
      (r.delta >= 0 ? '+' : '') + S.pct(r.delta), sgn(r.dWaves, 2)]);
    console.log(S.table(head, body, [22, 16, 3, 3, 6, 5, 5, 7, 6, 4, 10, 8]));
    md = [
      `# ${what === 'cards' ? '侠客卡' : what === 'relics' ? '秘宝' : what === 'inscriptions' ? '铭文' : '英雄'}强度扫描（A/B · 标尺点数）`,
      '',
      `${cfgLabel(cfg0)}${cfg0.aiParams && cfg0.aiParams.topK ? ` · 快速AI(topK ${cfg0.aiParams.topK})` : ''} · 每项 ${runs} 局 · 种子 ${seed} · A/B 使用同一批随机种子`,
      '',
      what === 'heroes' ? '- 「点数」= 用该英雄 − 用英雄01 的进度分差 ÷ 1 点。' : '- 「点数」= 开局强制带上它 − 不带 的进度分差 ÷ 1 点（流派卡会自动打开它所属的流派）。',
      `- **1 点 = 进度分 +${unit}**（全程全队伤害 +10%，见 docs/设计-标杆.md）。± 是 95% 区间半宽。`,
      what === 'heroes' ? '' : `- 预算（初值）：单位 ${Object.entries(CARD_TIER_BUDGET).map(([t, v]) => `${t} ${v}`).join(' / ')}；秘宝 = 价格 × ${PTS_PER_GOLD}。预算是设计目标，仅展示。「差 / 判断」= 和本次扫描同档中位数比（同档不足 3 项、或秘宝时和预算比），差距超过 max(0.5, ±) 才标记。`,
      '',
      S.mdTable(head, body)
    ].join('\n');
  }
  console.log(`耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  saveReport('scan-' + what, md, { cfg: { ...cfg0, overrides: cfg0.overrides || null }, runs, rows });
}

// ---- 进化扫描：每个进化选项单独生效、另一阶跳过，和两阶都跳过比 ----
// 指标用「进度分」= 赢下（含跳过）的战斗数 + 死掉那一场打掉的血量比例，比「打过几章」细。
// 点数 = 进度分提升 ÷ 「全队伤害 +20%（全程）」的提升 × 2（用 +20% 校准，信噪比比 +10% 高一倍）。
// --unit 0.xx 直接给 1 点对应的进度分，跳过校准。默认用快速 AI（topK 3、换牌抽样 1），--ai 可覆盖。
// Ⅲ阶只影响打到那一章的局，另给「到达后」点数 = 点数 ÷ 到达率。
async function cmdScanEvos(args) {
  const cfg0 = baseCfg(args);
  if (!args.ai) cfg0.aiParams = { topK: 3, discardSamples: 1, ...cfg0.aiParams };
  const onlyIds = list(args.only);
  const runs = Number(args.runs || 400);
  const seed = Number(args.seed || 1);
  const pool = makePool(args);
  const G = loadGame({ overrides: cfg0.overrides });
  const M = G.META;
  const t0 = Date.now();
  // --heroes none 只测通用进化（不跑任何专属，也不多跑基线）
  const heroes = (list(args.heroes).length ? list(args.heroes) : G.HEROES.map((h) => h.id)).filter((h) => M.HERO_EVOLUTIONS[h]);
  const stages = list(args.stages).length ? list(args.stages).map(Number) : [2, 3];
  const genHero = args['gen-hero'] || 'hero_01';
  const skipGen = Boolean(args['no-gen']);
  const none = { 2: 'none', 3: 'none' };

  const jobs = [];
  const baseOf = {};
  const need = new Set([...heroes, ...(skipGen ? [] : [genHero])]);
  for (const h of need) baseOf[h] = { label: `${h} 不进化`, cfg: { ...cfg0, heroId: h, forceEvo: none } };
  const cal = { label: '校准：全队伤害 +20%', cfg: { ...cfg0, heroId: genHero, forceEvo: none, overrides: mergeOverrides(cfg0.overrides, { bossHpMult: 1 / 1.2 }) } };
  const items = [];
  for (const h of heroes) {
    const e = M.HERO_EVOLUTIONS[h];
    if (!e) continue;
    for (const st of stages) {
      const evo = st === 2 ? e.w3 : e.w6;
      items.push({ hero: h, stage: st, kind: '专属', id: evo.id, name: evo.name, cfg: { ...cfg0, heroId: h, forceEvo: { ...none, [st]: evo.id } } });
    }
  }
  if (!skipGen) {
    for (const g of M.GENERAL_EVOLUTIONS) for (const st of stages) {
      items.push({ hero: genHero, stage: st, kind: '通用', id: g.id, name: g.name, cfg: { ...cfg0, heroId: genHero, forceEvo: { ...none, [st]: g.id } } });
    }
  }
  if (onlyIds.length) for (let i = items.length - 1; i >= 0; i--) if (!onlyIds.includes(items[i].id)) items.splice(i, 1);
  const prog = (r) => (typeof r.progress === 'number' ? r.progress : r.wavesCleared);
  const pairedProg = (A, B) => {
    const d = [];
    for (let i = 0; i < Math.min(A.length, B.length); i++) if (!A[i].error && !B[i].error) d.push(prog(A[i]) - prog(B[i]));
    const m = S.avg(d);
    return { m, se: Math.sqrt(S.avg(d.map((x) => (x - m) ** 2)) / Math.max(1, d.length)) };
  };
  const res = {};
  const fixedUnit = args.unit ? Number(args.unit) : 0;
  const ckptPath = args.checkpoint ? path.resolve(args.checkpoint) : null;
  const ckpt = (ckptPath && fs.existsSync(ckptPath)) ? JSON.parse(fs.readFileSync(ckptPath, 'utf8')) : { bases: {}, rows: [] };
  const saveCkpt = () => {
    if (!ckptPath) return;
    fs.mkdirSync(path.dirname(ckptPath), { recursive: true });
    fs.writeFileSync(ckptPath, JSON.stringify(ckpt));
  };
  const slim = (arr) => arr.map((r) => r.error ? { error: r.error } : { won: r.won, wavesCleared: r.wavesCleared, progress: r.progress });
  const rowKey = (r) => `${r.hero}|${r.stage}|${r.id}`;
  const cachedRows = new Map((ckpt.rows || []).map((r) => [rowKey(r), r]));

  const total = Object.keys(baseOf).length + (fixedUnit ? 0 : 1) + items.length;
  let k = 0;
  const go = async (label, cfg) => { k++; process.stderr.write(`\r扫描进化 ${k}/${total} ${label}            `); return pool.run(cfg, runs, seed); };
  for (const [h, b] of Object.entries(baseOf)) {
    if (ckpt.bases && ckpt.bases[h] && ckpt.bases[h].length === runs) {
      k++;
      res['base:' + h] = ckpt.bases[h];
      console.log(`[续传] ${b.label}`);
    } else {
      const r = await go(b.label, b.cfg);
      res['base:' + h] = r;
      if (ckptPath) { ckpt.bases[h] = slim(r); saveCkpt(); }
    }
  }
  let unit = fixedUnit;
  let unitSe = 0;
  if (!fixedUnit) {
    const calRes = await go(cal.label, cal.cfg);
    const c = pairedProg(calRes, res['base:' + genHero]);
    unit = c.m / 2;
    unitSe = c.se / 2;
  }
  const rows = [];
  for (const it of items) {
    const rk = rowKey(it);
    if (cachedRows.has(rk)) {
      k++;
      const r = cachedRows.get(rk);
      rows.push(r);
      console.log(`[续传] ${r.stage === 2 ? 'Ⅱ' : 'Ⅲ'} ${r.id} 点数 ${(r.pts >= 0 ? '+' : '') + r.pts.toFixed(1)} (到达后 ${(r.ptsReached >= 0 ? '+' : '') + r.ptsReached.toFixed(1)}, 通关 ${(r.dClear >= 0 ? '+' : '') + S.pct(r.dClear)})`);
      continue;
    }
    const A = await go(it.id, it.cfg);
    const B = res['base:' + it.hero];
    const pd = pairedDelta(A, B);
    const pp = pairedProg(A, B);
    // 进化发生前各局完全一样，到达率用基线算
    const reach = S.avg(B.filter((r) => !r.error).map((r) => r.wavesCleared >= (M.HERO_EVO_AFTER_WAVE || { 2: 3, 3: 6 })[it.stage] ? 1 : 0));
    const okA = A.filter((r) => !r.error);
    const clearA = okA.length ? okA.filter((r) => r.won).length / okA.length : 0;
    const row = { hero: it.hero, stage: it.stage, kind: it.kind, id: it.id, name: it.name, dWaves: pd.dWaves, dProg: pp.m, seProg: pp.se, pts: pp.m / unit, ptsSe: pp.se / unit, ptsReached: reach > 0 ? pp.m / unit / reach : 0, dClear: pd.delta, seClear: pd.se, reach, clearA };
    rows.push(row);
    console.log(`\n[完成 ${k}/${total}] ${row.stage === 2 ? 'Ⅱ' : 'Ⅲ'} ${row.hero} ${row.name}(${row.id}) 点数 ${(row.pts >= 0 ? '+' : '') + row.pts.toFixed(1)} ±${(1.96 * row.ptsSe).toFixed(1)} 到达后 ${(row.ptsReached >= 0 ? '+' : '') + row.ptsReached.toFixed(1)} 通关 ${(row.dClear >= 0 ? '+' : '') + S.pct(row.dClear)}`);
    if (ckptPath) {
      cachedRows.set(rk, row);
      ckpt.rows = Array.from(cachedRows.values());
      saveCkpt();
    }
  }
  process.stderr.write('\n');
  pool.close();

  const heroName = (id) => (G.HEROES.find((h) => h.id === id) || {}).name || id;
  const fmt = (x, d = 2) => (x >= 0 ? '+' : '') + x.toFixed(d);
  const head = ['阶', '类', '主将', '进化', 'id', '进度分', '点数', '±', '到达后点数', '通关率变化'];
  const toBody = (rs) => rs.map((r) => [r.stage === 2 ? 'Ⅱ' : 'Ⅲ', r.kind, heroName(r.hero), r.name, r.id, fmt(r.dProg), fmt(r.pts, 1), (1.96 * r.ptsSe).toFixed(1), fmt(r.ptsReached, 1), (r.dClear >= 0 ? '+' : '') + S.pct(r.dClear)]);
  const bases = Object.keys(baseOf).map((h) => {
    const ok = res['base:' + h].filter((r) => !r.error);
    const cr = ok.length ? ok.filter((r) => r.won).length / ok.length : 0;
    const aw = S.avg(ok.map((r) => r.wavesCleared));
    const ap = S.avg(ok.map((r) => prog(r)));
    return [heroName(h), S.pct(cr), aw.toFixed(2), ap.toFixed(2)];
  });
  const sorted = (st, kind) => rows.filter((r) => r.stage === st && r.kind === kind).sort((a, b) => b.pts - a.pts);
  const sections = [];
  for (const st of stages) for (const kind of ['专属', '通用']) {
    const rs = sorted(st, kind);
    if (!rs.length) continue;
    sections.push(`## ${st === 2 ? `Ⅱ阶（第 ${(M.HERO_EVO_AFTER_WAVE || {})[2]} 波后）` : `Ⅲ阶（第 ${(M.HERO_EVO_AFTER_WAVE || {})[3]} 波后）`} · ${kind}`, '', S.mdTable(head, toBody(rs)), '');
    console.log(`\n${st === 2 ? 'Ⅱ阶' : 'Ⅲ阶'} · ${kind}`);
    console.log(S.table(head, toBody(rs), [2, 4, 14, 10, 14, 8, 6, 5, 10, 10]));
  }
  console.log(`\n1 点 = 进度分 +${unit.toFixed(3)}${unitSe ? ` ± ${(1.96 * unitSe).toFixed(3)}` : '（--unit 指定）'}（${genHero}，全程全队伤害 +10%）`);
  const md = [
    '# 主将进化扫描（A/B）',
    '',
    `${cfgLabel({ ...cfg0, forceEvo: undefined })} · 每项 ${runs} 局 · 种子 ${seed} · 同一批种子`,
    '',
    `- 每个选项单独生效，另一阶跳过；和同一主将「两阶都不进化」比。通用进化统一挂在 ${heroName(genHero)} 身上测，强制生效（不管这次有没有被抽到、是否被该主将排除）。`,
    `- 指标是**进度分**：赢下（含跳过）的战斗数 + 死掉那一场打掉的血量比例。`,
    `- **1 点 = 进度分 +${unit.toFixed(3)}**${unitSe ? `（±${(1.96 * unitSe).toFixed(3)}，${heroName(genHero)}、全程全队伤害 +20% 的一半，本次现场校准）` : '（--unit 指定）'}。`,
    '- 「到达后点数」= 点数 ÷ 到达这一阶的比例，表示进化真正拿到手的那些局里值多少。',
    '- ± 是点数的 95% 区间半宽。',
    '',
    '## 不进化基线',
    '',
    S.mdTable(['主将', '通关率', '平均打过章数', '进度分'], bases),
    '',
    ...sections
  ].join('\n');
  console.log(`耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  saveReport('scan-evos', md, { cfg: { ...cfg0, overrides: cfg0.overrides || null }, runs, seed, unit, unitSe, rows });
}

// ---- 调参：二分搜索一个旋钮，让指标达到目标 ----
function knobOverride(knob, v) {
  if (knob === 'wave.hp') return { bossHpMult: v };
  if (knob === 'wave.dmg') return { bossDmgMult: v };
  const [kind, id, field] = knob.split('.');
  if (kind === 'data') return { data: { [id]: v } };
  const map = { card: 'cards', relic: 'relics', hero: 'heroes', boss: 'bosses', starter: 'starters' };
  if (map[kind] && id && field) return { [map[kind]]: { [id]: { [field]: v } } };
  throw new Error('无法识别的旋钮 ' + knob + '（支持 wave.hp / wave.dmg / data.KEY / card.ID.字段 / relic.ID.字段 / hero.ID.字段 / starter.ID.字段）');
}
function knobBase(G, knob) {
  if (knob.startsWith('wave.')) return 1;
  const [kind, id, field] = knob.split('.');
  if (kind === 'data') return G.D[id];
  if (kind === 'card') return (G.D.ALL_HERO_MAP[id] || {})[field];
  if (kind === 'starter') return (G.D.STARTER_TEMPLATES[id] || {})[field];
  if (kind === 'relic') return (G.D.RELICS.find((r) => r.id === id) || {})[field];
  if (kind === 'hero') return (G.HEROES.find((h) => h.id === id) || {})[field];
  if (kind === 'boss') return (G.D.BOSS_POOL.find((b) => b.id === id) || {})[field];
  return undefined;
}

async function cmdTune(args) {
  const cfg0 = baseCfg(args);
  const runs = Number(args.runs || 300);
  const seed = Number(args.seed || 1);
  const knob = args.knob || 'wave.hp';
  const iters = Number(args.iters || 8);
  const G = loadGame({ overrides: cfg0.overrides });
  const base = knobBase(G, knob);
  if (typeof base !== 'number' && !knob.startsWith('wave.')) throw new Error(`旋钮 ${knob} 当前值不是数字（${base}）`);
  let [lo, hi] = args.range ? list(args.range).map(Number) : (knob.startsWith('wave.') ? [0.3, 3] : [base * 0.25 || 0, (base || 1) * 3]);
  const integer = !knob.startsWith('wave.') && Number.isInteger(base);
  const pool = makePool(args);

  const metricName = args.metric || 'clear';
  let baselineRes = null;
  if (args['target-delta'] !== undefined) baselineRes = await pool.run(cfg0, runs, seed);
  const evalAt = async (v) => {
    const cfg = { ...cfg0, overrides: mergeOverrides(cfg0.overrides, knobOverride(knob, v)) };
    const res = await pool.run(cfg, runs, seed);
    const Sm = S.summarize(res);
    let m;
    if (metricName === 'clear') m = Sm.clearRate;
    else if (/^reach\d$/.test(metricName)) m = Sm.perWave[Number(metricName.slice(5)) - 1].clearRate;
    else if (metricName === 'waves') m = Sm.avgWavesCleared;
    else throw new Error('metric 只支持 clear / reach1..reach8 / waves');
    if (baselineRes) m = metricName === 'clear' ? pairedDelta(res, baselineRes).delta : m - S.summarize(baselineRes).avgWavesCleared;
    return { m, Sm };
  };
  const target = Number(args['target-delta'] !== undefined ? args['target-delta'] : args.target);
  if (Number.isNaN(target)) throw new Error('请给 --target 0.3（目标通关率）或 --target-delta 0.03（目标提升）');
  console.log(`调参：旋钮 ${knob}（当前 ${base}），指标 ${metricName}${baselineRes ? '（相对基线提升）' : ''}，目标 ${target}，搜索区间 [${lo}, ${hi}]，每步 ${runs} 局`);
  const geo = knob.startsWith('wave.');
  let fLo = await evalAt(lo);
  let fHi = await evalAt(hi);
  console.log(`  区间端点：${lo} → ${fLo.m.toFixed(3)}，${hi} → ${fHi.m.toFixed(3)}`);
  const inc = fHi.m > fLo.m;
  if ((target - fLo.m) * (target - fHi.m) > 0) {
    console.log('⚠ 目标不在这个区间能达到的范围内，用 --range 放宽区间再试。');
    pool.close();
    return;
  }
  let best = null;
  for (let k = 0; k < iters; k++) {
    let mid = geo ? Math.sqrt(lo * hi) : (lo + hi) / 2;
    if (integer) mid = Math.round(mid);
    const f = await evalAt(mid);
    console.log(`  第 ${k + 1} 步：${knob} = ${geo ? mid.toFixed(3) : mid} → ${f.m.toFixed(3)}`);
    if (!best || Math.abs(f.m - target) < Math.abs(best.m - target)) best = { v: mid, ...f };
    if ((f.m < target) === inc) lo = mid; else hi = mid;
    if (integer && hi - lo <= 1) break;
  }
  pool.close();
  console.log(`\n推荐：${knob} = ${geo ? best.v.toFixed(3) : best.v}（指标 ${best.m.toFixed(3)}）`);
  let advice = '';
  if (knob === 'wave.hp') {
    advice = '把 v14Data.js 的 WAVE_CONFIG.hp 改成：\n' + G.D.WAVE_CONFIG.map((c) => `  第 ${c.wave} 波 hp: ${c.hp} → ${Math.round((c.hp * best.v) / 10) * 10}`).join('\n');
  } else if (knob === 'wave.dmg') {
    advice = '把 v14Data.js 的 WAVE_CONFIG 伤害改成：\n' + G.D.WAVE_CONFIG.map((c) => `  第 ${c.wave} 波 heavyDmg ${c.heavyDmg} → ${Math.round(c.heavyDmg * best.v)}，ultDmg ${c.ultDmg} → ${Math.round(c.ultDmg * best.v)}`).join('\n');
  } else {
    advice = `把 ${knob} 从 ${base} 改成 ${best.v}`;
  }
  console.log(advice);
  console.log('\n' + S.formatSummary(best.Sm, '推荐值下的表现'));
  saveReport('tune', [`# 调参结果 · ${knob}`, '', cfgLabel(cfg0), '', `目标 ${metricName} = ${target}，推荐值 **${geo ? best.v.toFixed(3) : best.v}**（实测 ${best.m.toFixed(3)}）`, '', '```', advice, '```', '', S.formatSummaryMd(best.Sm, '推荐值下的表现')].join('\n'), null);
}

// ---- 按每波目标「累计通过率」逐波调 Boss 血量 ----
async function cmdTuneCurve(args) {
  const cfg0 = baseCfg(args);
  const runs = Number(args.runs || 300);
  const seed = Number(args.seed || 1);
  const targets = list(args.target).map(Number);
  if (targets.length !== 8) throw new Error('--target 需要 8 个数，例如 0.98,0.95,0.9,0.8,0.7,0.6,0.5,0.35（打过第 1..8 波的累计比例）');
  const pool = makePool(args);
  const G = loadGame({ overrides: cfg0.overrides });
  const hp = G.D.WAVE_CONFIG.map((c) => c.hp);
  const iters = Number(args.iters || 7);
  const waveOv = (arr) => ({ data: { WAVE_CONFIG: Object.fromEntries(arr.map((h, i) => [i + 1, { hp: h }])) } });
  for (let w = 1; w <= 8; w++) {
    let lo = 0.3, hi = 3, best = null;
    for (let k = 0; k < iters; k++) {
      const m = Math.sqrt(lo * hi);
      const arr = hp.slice();
      arr[w - 1] = Math.round(hp[w - 1] * m);
      const cfg = { ...cfg0, overrides: mergeOverrides(cfg0.overrides, waveOv(arr)), stopAfterWave: w };
      const Sm = S.summarize(await pool.run(cfg, runs, seed));
      const got = Sm.perWave[w - 1].clearRate;
      if (!best || Math.abs(got - targets[w - 1]) < Math.abs(best.got - targets[w - 1])) best = { m, got };
      if (got > targets[w - 1]) lo = m; else hi = m;
    }
    const old = hp[w - 1];
    hp[w - 1] = Math.round((hp[w - 1] * best.m) / 10) * 10;
    console.log(`第 ${w} 波：hp ${old} → ${hp[w - 1]}，累计通过 ${S.pct(best.got)}（目标 ${S.pct(targets[w - 1])}）`);
  }
  const finalCfg = { ...cfg0, overrides: mergeOverrides(cfg0.overrides, waveOv(hp)) };
  const Sm = S.summarize(await pool.run(finalCfg, runs, seed + 100000));
  pool.close();
  console.log('\n用新血量、换一批种子复测：\n' + S.formatSummary(Sm));
  const ovPath = path.join(REPORT_DIR, 'tuned-wave-hp.json');
  fs.mkdirSync(REPORT_DIR, { recursive: true });
  fs.writeFileSync(ovPath, JSON.stringify(waveOv(hp), null, 2));
  console.log(`\n新血量已存为 overrides：${path.relative(process.cwd(), ovPath)}（可用 --override 带上它复测，确认后再改 v14Data.js）`);
  saveReport('tune-curve', ['# 逐波血量调参', '', cfgLabel(cfg0), '', `目标累计通过率：${targets.map((t) => S.pct(t, 0)).join(' / ')}`, '', S.mdTable(['波次', '原 hp', '新 hp'], G.D.WAVE_CONFIG.map((c, i) => ['W' + c.wave, c.hp, hp[i]])), '', S.formatSummaryMd(Sm, '复测（新种子）')].join('\n'), null);
}

// ─── economy: project meta unlock pacing from simulated runs ─────────────
// Runs novice/expert batches (with and without ads), turns each run into
// shards with the game's own calcRunShards, then walks day by day for a few
// player profiles, buying the cheapest locked hero/theme whenever affordable.
async function cmdEconomy(args) {
  const runs = Number(args.runs || 300);
  const seed = Number(args.seed || 1);
  const G = loadGame({});
  const EC = G.META.ECONOMY;
  const mgr = G.META.manager;
  const pool = makePool(args);
  const batch = async (level, ads) => {
    const cfg = baseCfg({ ...args, level, ads });
    const res = await pool.run(cfg, runs, seed, progress(`${level}${ads ? '+广告' : ''}`));
    const ok = res.filter((r) => !r.error);
    const shards = ok.map((r) => mgr.calcRunShards(r.wavesCleared || 0, Boolean(r.won), 1, 0));
    const avg = shards.reduce((a, b) => a + b, 0) / Math.max(1, shards.length);
    const win = ok.filter((r) => r.won).length / Math.max(1, ok.length);
    const waves = ok.reduce((a, r) => a + (r.wavesCleared || 0), 0) / Math.max(1, ok.length);
    return { avg, win, waves };
  };
  const B = {
    novice: await batch('novice', false), noviceAds: await batch('novice', true),
    expert: await batch('expert', false), expertAds: await batch('expert', true)
  };
  pool.close();

  const unlockables = [
    ...G.META.HEROES_META.filter((h) => h.cost > 0).map((h) => ({ name: h.name, cost: h.cost })),
    ...G.META.THEME_PACKS_META.filter((t) => t.live && t.cost > 0).map((t) => ({ name: t.name, cost: t.cost }))
  ].sort((a, b) => a.cost - b.cost);
  const total = unlockables.reduce((a, u) => a + u.cost, 0);
  const RAMP = Number(args.ramp || 30);       // runs until a player plays like the expert AI
  const AD_RATE = Number(args['ad-rate'] || 0.8); // share of settlements an ad watcher doubles
  const ACH = 115;                              // one-time achievement shards (v14TapBridge.js), earned over the first week
  const TUTORIAL = 10;                          // one-time tutorial reward (shards)
  // Difficulty first-clear orbs: approximated as "level L is first cleared once the
  // player has banked 2·L expected standard clears" (harder levels need practice).
  const ASC = (G.META.ASCENSIONS || []).filter((a) => a.firstClearOrbs > 0).map((a) => ({ need: 2 * a.lv, orbs: a.firstClearOrbs }));

  // Strong human player (assumed, not simulated): 60% clears, ~6.4 waves a run
  // (65% / 6.6 with revive + reroll ads). The expert AI clears far less often.
  const PRO = { win: 0.60, waves: 6.4 };
  const PRO_ADS = { win: 0.65, waves: 6.6 };
  for (const p of [PRO, PRO_ADS]) {
    p.avg = p.waves * EC.SHARDS_PER_WAVE + p.win * EC.CLEAR_BONUS;
  }
  const walk = (runsPerDay, ads, pro = false) => {
    let shards = TUTORIAL;
    let orbs = 10;
    let played = 0;
    let wins = 0;
    const ascLeft = ASC.slice();
    const left = unlockables.slice();
    const got = [];
    for (let day = 1; day <= 400 && left.length; day++) {
      const checkin = (EC.CHECKIN_MIN + EC.CHECKIN_MAX) / 2;
      shards += checkin * (ads ? 2 : 1);
      if (day <= 7) shards += ACH / 7;
      for (let k = 0; k < runsPerDay; k++) {
        const w = Math.min(1, played / RAMP);
        const nb = ads ? B.noviceAds : B.novice;
        const eb = pro ? (ads ? PRO_ADS : PRO) : (ads ? B.expertAds : B.expert);
        const nov = nb.avg;
        const exp = eb.avg;
        let gain = nov * (1 - w) + exp * w;
        wins += nb.win * (1 - w) + eb.win * w;
        while (ascLeft.length && wins >= ascLeft[0].need) orbs += ascLeft.shift().orbs;
        if (ads) gain *= 1 + AD_RATE;
        if (k === 0) gain += EC.DAILY_FIRST_RUN;
        shards += gain;
        played++;
        orbs += Math.floor(shards / EC.SHARDS_PER_ORB);
        shards %= EC.SHARDS_PER_ORB;
        while (left.length && orbs >= left[0].cost) {
          orbs -= left[0].cost;
          got.push({ day, run: played, name: left.shift().name });
        }
      }
    }
    const at = (n) => (got[n - 1] ? `第 ${got[n - 1].day} 天（第 ${got[n - 1].run} 局）` : '400 天内未达成');
    return { first: at(1), third: at(3), half: at(Math.ceil(unlockables.length / 2)), all: at(unlockables.length), got };
  };
  const profiles = [['轻度 · 每天 3 局', 3], ['常规 · 每天 5 局', 5], ['高手 · 每天 5 局', 5, true]];
  const rows = [];
  for (const [label, n, pro] of profiles) {
    for (const ads of [false, true]) {
      const r = walk(n, ads, pro);
      rows.push([`${label}${ads ? ' · 看广告' : ''}`, r.first, r.third, r.half, r.all]);
    }
  }
  const md = [
    '# 局外经济节奏推算',
    '',
    `每批 ${runs} 局 · 英雄01 · 标准难度 · 三个免费流派。碎片公式：每过一波 ${EC.SHARDS_PER_WAVE}，通关 +${EC.CLEAR_BONUS}，每日首局 +${EC.DAILY_FIRST_RUN}，签到 ${EC.CHECKIN_MIN}~${EC.CHECKIN_MAX}，${EC.SHARDS_PER_ORB} 碎片 = 1 宝珠。`,
    `前 ${RAMP} 局从新手 AI 线性过渡到老手 AI。广告组假设 ${Math.round(AD_RATE * 100)}% 的结算会翻倍，签到也翻倍。第三章起每局可复活一次。货架与卡包每局共享一次重抽，AI 会在第三章起首次进店时用它刷新普通货架。第一周拿完 ${ACH} 成就碎片，教程另得 ${TUTORIAL} 碎片。进阶首通宝珠 ${ASC.map((a) => a.orbs).join('/')}（按累计通关 ${ASC.map((a) => a.need).join('/')} 次估算拿到）。只按标准难度算局内碎片，不含随机主将 +25% 和难度加成。高手档采用假设值（通关 60%、平均过 6.4 波，看广告 65% / 6.6 波）。`,
    '',
    '| 批次 | 平均过波 | 通关率 | 每局碎片 |',
    '|---|---|---|---|',
    ...[['新手 AI', B.novice], ['新手 AI + 广告', B.noviceAds], ['老手 AI', B.expert], ['老手 AI + 广告', B.expertAds]]
      .map(([n, b]) => `| ${n} | ${b.waves.toFixed(2)} | ${S.pct(b.win)} | ${b.avg.toFixed(1)} |`),
    '',
    `待解锁 ${unlockables.length} 项，合计 ${total} 宝珠：${unlockables.map((u) => u.cost).join(' / ')}`,
    '',
    '| 玩家 | 第一个解锁 | 第三个解锁 | 解锁一半 | 全部解锁 |',
    '|---|---|---|---|---|',
    ...rows.map((r) => `| ${r.join(' | ')} |`)
  ].join('\n');
  console.log(md);
  saveReport('economy', md, { B, rows });
}

function cmdCheck(args) {
  if (args.accept) {
    writeLock(typeof args.accept === 'string' ? args.accept : '手动确认同步');
    console.log('已记录当前 v14Main.js 流程指纹。');
    return;
  }
  const d = checkDrift();
  if (d.firstRun) { writeLock('首次运行自动记录'); console.log('首次运行，已记录流程指纹。'); return; }
  if (d.ok) console.log('✓ v14Main.js 的流程逻辑与模拟器一致。');
  else console.log('⚠ 这些方法的数值逻辑变了，需要同步 sim/lib/flow.js：' + d.changed.join('、'));
  // 冒烟：每个英雄 × 随机流派各跑几局，确认不报错
  const { runOne } = require('./lib/pool');
  const G = loadGame({});
  let errs = 0, n = 0;
  for (const h of G.HEROES) {
    for (let s = 1; s <= 3; s++) {
      n++;
      const r = runOne(G, { heroId: h.id, ascension: 0, themes: 'random', forceCards: [], forceRelics: [], banCards: [] }, s);
      if (r.error) { errs++; console.log(`  ✗ ${h.id} 种子 ${s}：${r.error.split('\n')[0]}`); }
    }
  }
  console.log(`冒烟测试：${n} 局，报错 ${errs} 局`);
}

// ========== sweep themes：流派全组合 / 专精扫描，流程见 docs/设计-测试流程.md 第 5 节 ==========
// 默认：56 个流派三元组各跑 --runs 局（常规 AI 快速档），看有没有离谱的组合和流派。
// --focus：8 个流派各跑 --runs 局，专精 AI 只拿本流派（+ 随机 2 个搭档流派），压出每个流派的天花板。
async function cmdSweep(args) {
  const what = args._[1] || 'themes';
  if (what !== 'themes') throw new Error('sweep 目前只支持 themes');
  const cfg0 = baseCfg(args);
  if (args.fast !== 'false') cfg0.aiParams = { topK: 3, discardSamples: 1, ...cfg0.aiParams };
  const runs = Number(args.runs || 100);
  const seed = Number(args.seed || 1);
  const focus = Boolean(args.focus);
  const G = loadGame({ overrides: cfg0.overrides });
  const all = Object.keys(G.D.THEMES).filter((t) => t !== 'core');
  const label = (t) => (G.D.THEMES[t] && G.D.THEMES[t].short) || t;
  const jobs = [];
  if (focus) for (const t of all) jobs.push({ key: t, themes: 'with:' + t, aiParams: { ...cfg0.aiParams, focusTheme: t } });
  else {
    for (let i = 0; i < all.length; i++) for (let j = i + 1; j < all.length; j++) for (let k = j + 1; k < all.length; k++) {
      jobs.push({ key: [all[i], all[j], all[k]].join('/'), themes: [all[i], all[j], all[k]], aiParams: cfg0.aiParams });
    }
  }
  const pool = makePool(args);
  const t0 = Date.now();
  const rows = [];
  let n = 0;
  for (const jb of jobs) {
    n++;
    const res = await pool.run({ ...cfg0, themes: jb.themes, aiParams: jb.aiParams }, runs, seed, progress(`[${n}/${jobs.length}] ${jb.key}`));
    const ok = res.filter((r) => !r.error);
    const prog = ok.map((r) => r.progress);
    const m = S.avg(prog);
    const se = Math.sqrt(S.avg(prog.map((x) => (x - m) ** 2)) / Math.max(1, prog.length));
    const peaks = ok.map((r) => r.peakHit || 0).sort((a, b) => a - b);
    rows.push({
      key: jb.key, themes: jb.themes, runs: ok.length, errors: res.length - ok.length,
      clear: ok.length ? ok.filter((r) => r.won).length / ok.length : 0,
      waves: S.avg(ok.map((r) => r.wavesCleared)), prog: m, se,
      peak50: peaks[Math.floor(peaks.length / 2)] || 0, peak99: peaks[Math.min(peaks.length - 1, Math.floor(peaks.length * 0.99))] || 0
    });
  }
  pool.close();
  const overall = S.avg(rows.map((r) => r.prog));
  const spread = Math.sqrt(S.avg(rows.map((r) => (r.prog - overall) ** 2)));
  // 离谱：偏离全体均值超过 max(1 个进度分, 2 个标准误 + 组间离散)
  const flag = (r) => {
    const d = r.prog - overall;
    const thr = Math.max(1, 2 * r.se + spread);
    return d > thr ? '偏强' : d < -thr ? '偏弱' : '';
  };
  const fmt = (r) => [focus ? label(r.key) : r.key.split('/').map(label).join(' + '), r.runs, S.pct(r.clear), r.waves.toFixed(2), `${r.prog.toFixed(2)} ±${(1.96 * r.se).toFixed(2)}`, r.peak50, r.peak99, flag(r), r.errors || ''];
  const head = [focus ? '专精流派' : '流派组合', '局数', '通关率', '平均通过章数', '进度分（95%）', '峰值中位', '峰值 99%', '判断', '报错'];
  const sorted = rows.slice().sort((a, b) => b.prog - a.prog);
  const md = [
    `# 流派${focus ? '专精' : '全组合'}扫描 · ${cfgLabel({ ...cfg0, themes: [focus ? '专精 8 流派' : '全组合 56 组'] })}`,
    '',
    `生成时间 ${new Date().toLocaleString('zh-CN')}，每组 ${runs} 局，种子 ${seed}~${seed + runs - 1}，${focus ? '专精 AI（只拿本流派 + 2 个随机搭档流派）' : '常规 AI'}${cfg0.aiParams && cfg0.aiParams.topK === 3 ? '快速档' : ''}`,
    '',
    `全体平均进度分 ${overall.toFixed(2)}，组间标准差 ${spread.toFixed(2)}。「判断」= 偏离全体均值超过 max(1, 2×标准误 + 组间标准差)。`,
    '',
    S.mdTable(head, sorted.map(fmt))
  ];
  if (!focus) {
    const per = all.map((t) => {
      const rs = rows.filter((r) => r.themes.includes(t));
      return [label(t), rs.length, S.pct(S.avg(rs.map((r) => r.clear))), S.avg(rs.map((r) => r.prog)).toFixed(2), Math.max(...rs.map((r) => r.peak99))];
    }).sort((a, b) => Number(b[3]) - Number(a[3]));
    md.push('', '## 按流派汇总（含该流派的所有组合取平均）', '', S.mdTable(['流派', '组合数', '平均通关率', '平均进度分', '最高峰值 99%'], per));
  }
  md.push('', `耗时 ${((Date.now() - t0) / 60000).toFixed(1)} 分钟`);
  const text = md.join('\n');
  console.log(text);
  if (!args['no-report']) saveReport(args.name || (focus ? 'sweep-focus' : 'sweep-themes'), text, { cfg: { ...cfg0, overrides: cfg0.overrides || null }, runs, seed, focus, rows });
}

// ========== fuzz：正确性冒烟（随机策略 + 规则检查），流程见 docs/设计-测试流程.md ==========
async function cmdFuzz(args) {
  const cfg = baseCfg(args);
  cfg.fuzz = true;
  cfg.policy = args.policy || 'mix';
  if (!['mix', 'random', 'chaos', 'heuristic', 'novice'].includes(cfg.policy)) throw new Error('--policy 只支持 mix / random / chaos / heuristic / novice');
  if (!args.themes) cfg.themes = 'random';
  if (!args.hero) cfg.heroId = 'random';
  cfg.slowMs = Number(args['slow-ms'] || 300);
  const runs = Number(args.runs || 1000);
  const seed = Number(args.seed || 1);
  const pool = makePool(args);
  const t0 = Date.now();
  const res = await pool.run(cfg, runs, seed, progress('fuzz 跑局中'));
  pool.close();

  // 复现命令：同样的参数，只换种子、跑 1 局
  const keep = ['policy', 'themes', 'hero', 'asc', 'override', 'ads', 'slow-ms'].filter((k) => args[k] !== undefined)
    .map((k) => (args[k] === true ? `--${k}` : `--${k} ${args[k]}`)).join(' ');
  const repro = (s) => `node sim/cli.js fuzz --runs 1 --workers 1 --seed ${s}${keep ? ' ' + keep : ''}`;
  const who = (r) => `${r.policy} · ${r.hero} · ${(r.themes || []).join('/')}`;

  const errors = res.filter((r) => r.error);
  const errGroups = new Map();
  for (const r of errors) {
    const key = r.error.split('\n')[0];
    if (!errGroups.has(key)) errGroups.set(key, []);
    errGroups.get(key).push(r);
  }
  const vioTotals = {};
  const vioRuns = {};
  const vioSamples = {};
  for (const r of res) {
    for (const [t, n] of Object.entries(r.vioCount || {})) {
      vioTotals[t] = (vioTotals[t] || 0) + n;
      vioRuns[t] = (vioRuns[t] || 0) + 1;
    }
    for (const v of r.violations || []) {
      (vioSamples[v.type] = vioSamples[v.type] || []);
      if (vioSamples[v.type].length < 3) vioSamples[v.type].push({ ...v, run: r });
    }
  }
  const ok = res.filter((r) => !r.error);
  const peaks = ok.map((r) => r.peakHit || 0).sort((a, b) => a - b);
  const q = (p) => (peaks.length ? peaks[Math.min(peaks.length - 1, Math.floor(p * peaks.length))] : 0);
  const topN = Math.max(1, Math.ceil(ok.length * 0.01));
  const top = ok.slice().sort((a, b) => (b.peakHit || 0) - (a.peakHit || 0)).slice(0, topN);
  const byPolicy = {};
  for (const r of ok) {
    const p = (byPolicy[r.policy] = byPolicy[r.policy] || { n: 0, won: 0, waves: 0 });
    p.n++; p.won += r.won ? 1 : 0; p.waves += r.wavesCleared || 0;
  }
  const slowest = res.slice().sort((a, b) => ((b.slowest && b.slowest.ms) || 0) - ((a.slowest && a.slowest.ms) || 0))[0];
  const msList = res.map((r) => r.ms || 0).sort((a, b) => a - b);

  const vioNames = Object.keys(vioTotals).sort((a, b) => vioRuns[b] - vioRuns[a]);
  const fmtAct = (a) => (a ? `${a.type === 'strike' ? '出手' : '换牌'} [${(a.cards || []).map((c) => c || '空').join(', ')}]` : '-');
  const md = [
    `# fuzz 正确性冒烟 · ${cfg.policy} 策略 · ${runs} 局`,
    '',
    `生成时间 ${new Date().toLocaleString('zh-CN')}，种子 ${seed}~${seed + runs - 1}，主将 ${cfg.heroId}，流派 ${cfg.themes === 'random' ? '随机' : cfg.themes.join('/')}，进阶 ${cfg.ascension}`,
    '',
    `## 结论：${errors.length || vioNames.length ? `**有问题**（报错 ${errors.length} 局，规则违反 ${vioNames.length} 类）` : '**通过**（无报错、无规则违反）'}`,
    '',
    '## 报错（按第一行分组）',
    '',
    errGroups.size ? S.mdTable(['报错', '局数', '示例', '最后一步', '复现'],
      [...errGroups.entries()].sort((a, b) => b[1].length - a[1].length).map(([k, rs]) => {
        const r = rs[0];
        return [k.slice(0, 120), rs.length, `${who(r)} · 第 ${r.wave} 章 ${r.stage || ''} 第 ${r.round || '-'} 回合`, fmtAct(r.lastAct), '`' + repro(r.seed) + '`'];
      })) : '无',
    '',
    '## 规则违反',
    '',
    vioNames.length ? S.mdTable(['类型', '涉及局数', '总次数', '示例'],
      vioNames.map((t) => [t, vioRuns[t], vioTotals[t], vioSamples[t].map((v) => `${v.detail}（${who(v.run)} · 第 ${v.wave} 章第 ${v.round || '-'} 回合 · ${fmtAct(v.act)} · \`${repro(v.run.seed)}\`）`).join('<br>')])) : '无',
    '',
    '## 峰值单手伤害（极值复核用）',
    '',
    `中位数 ${q(0.5)} · 90% ${q(0.9)} · 99% ${q(0.99)} · 最高 ${peaks[peaks.length - 1] || 0}`,
    '',
    `最高的 ${topN} 局（人工看：是有趣的爆发，还是坏掉了）：`,
    '',
    S.mdTable(['峰值', '策略 · 主将 · 流派', '通过章数', '非基础卡', '秘宝', '复现'],
      top.map((r) => [r.peakHit, who(r), r.wavesCleared, (r.roster || []).filter((id) => !id.startsWith('st_')).join(' '), (r.relics || []).join(' '), '`' + repro(r.seed) + '`'])),
    '',
    '## 各策略概况（只作对照，强度结论请用 run / scan）',
    '',
    S.mdTable(['策略', '局数', '通关率', '平均通过章数'], Object.entries(byPolicy).map(([k, p]) => [k, p.n, S.pct(p.won / p.n), (p.waves / p.n).toFixed(2)])),
    '',
    `耗时：总 ${((Date.now() - t0) / 1000).toFixed(1)}s，单局中位 ${msList[Math.floor(msList.length / 2)] || 0}ms、最长 ${msList[msList.length - 1] || 0}ms；` +
      `最慢一步 ${slowest && slowest.slowest ? `${slowest.slowest.ms}ms（${fmtAct(slowest.slowest.act)}，\`${repro(slowest.seed)}\`）` : '-'}`
  ].join('\n');
  console.log(md);
  if (!args['no-report']) saveReport(args.name || 'fuzz', md, { cfg: { ...cfg, overrides: cfg.overrides || null }, errors: errors.slice(0, 50), vioTotals, vioRuns, top });
  if (errors.length || vioNames.length) process.exitCode = 1;
}

function cmdList(args) {
  const G = loadGame({ overrides: loadOverridesFile(args.override) });
  const what = args._[1] || 'cards';
  if (what === 'cards') for (const h of G.D.SHOP_HEROES) console.log(`${h.id.padEnd(18)} ${h.theme.padEnd(8)} ${h.tier.padEnd(4)} ${h.name}`);
  if (what === 'relics') for (const r of G.D.RELICS) console.log(`${r.id.padEnd(18)} ${r.theme.padEnd(8)} ${r.tier.padEnd(4)} ${r.cost}G ${r.name}`);
  if (what === 'heroes') for (const h of G.HEROES) console.log(`${h.id.padEnd(10)} ${h.name}  ${h.desc}`);
  if (what === 'bosses') G.D.BOSS_POOL.forEach((b, i) => console.log(`${i} ${b.id.padEnd(14)} ${b.name} ${b.pattern.join(',')}`));
  if (what === 'waves') for (const c of G.D.WAVE_CONFIG) console.log(`W${c.wave} hp ${c.hp} 重击 ${c.heavyDmg} 大招 ${c.ultDmg} 赏金 ${c.baseReward} 随机 Boss（段 ${G.D.bandOfChapter(c.wave)}）`);
}

const HELP = `
《日蚀战团》强度回归模拟器

  node sim/cli.js economy [--runs 300] [--ramp 30] [--ad-rate 0.8]   局外解锁节奏推算
  node sim/cli.js run   [--runs 500] [--hero hero_01] [--asc 0] [--themes discard,frost,poison|random]
                        [--force-card id,...] [--force-relic id,...] [--ban-card id,...] [--ads]
                        [--override 文件.json] [--level expert|novice] [--ai ai参数.json] [--seed 1] [--workers N] [--name 报告名]
  node sim/cli.js scan  cards|relics|heroes|bosses [--runs 300] [--only id,...] [--theme frost] [--wave 4] [--fast] [--unit 0.5]
  node sim/cli.js scan  evos [--runs 400] [--heroes hero_01,...] [--stages 2,3] [--gen-hero hero_01] [--no-gen] [--only id,...] [--unit 0.3]
  node sim/cli.js tune  --target 0.30 [--knob wave.hp] [--metric clear|reach4|waves] [--range lo,hi]
  node sim/cli.js tune  --knob card.c_lone_wolf.atk --force-card c_lone_wolf --target-delta 0.03
  node sim/cli.js tune-curve --target 0.98,0.95,0.9,0.8,0.7,0.6,0.5,0.35
  node sim/cli.js check [--accept]      校验游戏流程是否改动 + 冒烟测试
  node sim/cli.js sweep themes [--runs 100] [--focus] [--hero hero_01] [--fast false]   流派全组合（56 组）/ 专精（8 流派）扫描
  node sim/cli.js fuzz  [--runs 1000] [--policy mix|random|chaos|heuristic|novice] [--themes random|a,b,c] [--hero random|hero_01]
                        [--slow-ms 300] [--seed 1] [--workers N]   正确性冒烟：随机策略 + 规则检查，有问题时退出码为 1
  node sim/cli.js list  cards|relics|heroes|bosses|waves
`;

async function main() {
  const args = parseArgs(process.argv.slice(2));
  const cmd = args._[0] || 'help';
  if (cmd !== 'help' && cmd !== 'check') driftBanner();
  if (cmd === 'run') return cmdRun(args);
  if (cmd === 'scan') return cmdScan(args);
  if (cmd === 'tune') return cmdTune(args);
  if (cmd === 'tune-curve') return cmdTuneCurve(args);
  if (cmd === 'check') return cmdCheck(args);
  if (cmd === 'economy') return cmdEconomy(args);
  if (cmd === 'list') return cmdList(args);
  if (cmd === 'fuzz') return cmdFuzz(args);
  if (cmd === 'sweep') return cmdSweep(args);
  console.log(HELP);
}

main().catch((e) => { console.error(e && e.stack || e); process.exit(1); });
