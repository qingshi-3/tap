#!/usr/bin/env node
'use strict';
// 已从游戏里删除、但数据表里还留着停用行的流派
const LEGACY_THEMES = { shield: '盾反' };
// 数据表 ⇄ 游戏数据
//
//   node tools/content.cjs build    读 数据表/单位.xlsx、数据表/秘宝.xlsx → 校验 → 生成 js/content.gen.js
//   node tools/content.cjs check    只校验，不写文件
//   node tools/content.cjs export   先从表格 build，再重新生成两张表（刷新「字典」页与下拉框；--from-gen 跳过 build，仅首次生成用）
//
// 表格是唯一的数据源：改数值 / 加单位 / 加秘宝都在表里做，然后 build。
// 表格写不出来的新机制：在 js/v14Effects.js 的 ACTIONS / TRIGGERS 里加一个，再 export 刷新字典页即可在表里使用。
const fs = require('fs');
const path = require('path');
const vm = require('vm');
const X = require('./xlsx.cjs');

const ROOT = path.resolve(__dirname, '..');
const SHEET_DIR = path.join(ROOT, '数据表');
const UNIT_XLSX = path.join(SHEET_DIR, '单位.xlsx');
const RELIC_XLSX = path.join(SHEET_DIR, '秘宝.xlsx');
const GEN_JS = path.join(ROOT, 'js', 'content.gen.js');
const EFFECT_GROUPS = 5;
// 单位品阶的显示名：玩家只看到 普通 / 稀有 / 传说，内部 B/A/S/SSS 仍作预算标尺（docs/设计-单位重做.md R1）
const UNIT_TIER_LABEL = { C: '基础', B: '普通', A: '稀有', S: '传说', SSS: '传说' };

// ---------------------------------------------------------------- 载入词典（与游戏共用一份代码）
function loadRuntime() {
  const sandbox = { window: {}, console };
  sandbox.window.MT = { CONTENT: { units: [], relics: [] } };
  vm.createContext(sandbox);
  for (const f of ['v14Rng.js', 'v14Effects.js', 'v14Data.js']) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, 'js', f), 'utf8'), sandbox, { filename: f });
  }
  return { FX: sandbox.window.MT.V14_FX, D: sandbox.window.MT.V14_DATA };
}

// ---------------------------------------------------------------- 列定义
const UNIT_COLS = [
  ['ID', 'id', 20], ['类型', 'kind', 7], ['启用', 'enabled', 6], ['流派', 'theme', 7], ['品阶', 'tier', 6],
  ['名称', 'shortName', 12], ['攻击', 'atk', 6], ['价格', 'cost', 6], ['标签', 'tag', 11],
  ['短描述', 'short', 16], ['描述', 'desc', 44], ['联动', 'isBridge', 6],
  ['素材', 'unitId', 20], ['特效', 'vfx', 16], ['占位素材', 'placeholder', 8]
];
const RELIC_COLS = [
  ['ID', 'id', 18], ['启用', 'enabled', 6], ['流派', 'theme', 7], ['品阶', 'tier', 6], ['名称', 'shortName', 12],
  ['价格', 'cost', 6], ['类别', 'cat', 7], ['短描述', 'short', 14], ['描述', 'desc', 44],
  ['状态显示', 'status', 16], ['初始计数', 'init', 12], ['需要来源', 'requiresSource', 8], ['联动', 'isBridge', 6],
  ['图标', 'icon', 18], ['特效', 'vfx', 18], ['类别要求', 'requiresCat', 10], ['货架权重系数', 'shopMult', 14]
];
const EFF_FIELDS = [['时机', 'trigger', 10], ['条件', 'cond', 22], ['动作', 'action', 9], ['数值', 'value', 16], ['参数', 'param', 9], ['限次', 'limit', 7]];
const KIND_CN = { starter: '初始', shop: '商店', token: '衍生' };
const CAT_CN = { scale: '成长', mult: '倍率', retrig: '再动', rule: '规则', econ: '经济', def: '防御', status: '状态' };

function headerRow(cols) {
  const h = cols.map((c) => c[0]);
  for (let g = 1; g <= EFFECT_GROUPS; g++) for (const f of EFF_FIELDS) h.push(`效果${g}·${f[0]}`);
  h.push('备注');
  return h;
}

// ---------------------------------------------------------------- build
const yes = (v) => v === true || v === 1 || /^(是|y|yes|true|1|√|✓)$/i.test(String(v).trim());
const str = (v) => (v === undefined || v === null ? '' : String(v).trim());
const num = (v) => (v === '' || v === undefined || v === null ? null : Number(v));

function readRows(file, sheetName) {
  if (!fs.existsSync(file)) throw new Error(`找不到 ${path.relative(ROOT, file)}`);
  const wb = X.readWorkbook(fs.readFileSync(file));
  const rows = wb.sheets[sheetName] || wb.sheets[wb.order[0]];
  const header = (rows[0] || []).map(str);
  return { header, rows: rows.slice(1) };
}

function parseEffects(header, row, errs, where, FX) {
  const effects = [];
  for (let g = 1; g <= 20; g++) {
    const idx = {};
    let any = false;
    for (const f of EFF_FIELDS) {
      const i = header.indexOf(`效果${g}·${f[0]}`);
      if (i >= 0) { idx[f[1]] = i; any = true; }
    }
    if (!any) break;
    const e = {};
    for (const f of EFF_FIELDS) e[f[1]] = idx[f[1]] != null ? str(row[idx[f[1]]]) : '';
    if (!e.trigger && !e.action) continue;
    if (!e.trigger || !e.action) { errs.push(`${where} 效果${g}：时机和动作都要填`); continue; }
    for (const m of FX.validateEffect(e)) errs.push(`${where} 效果${g}：${m}`);
    effects.push(e);
  }
  return effects;
}

function build({ write }) {
  const { FX, D } = loadRuntime();
  const themeByCn = {};
  Object.values(D.THEMES).forEach((t) => { themeByCn[t.name] = t.id; themeByCn[t.id] = t.id; });
  // 已删除的流派（核心循环 v2 删除盾反）：表里的停用行仍可读写
  Object.entries(LEGACY_THEMES).forEach(([id, name]) => { themeByCn[name] = id; themeByCn[id] = id; });
  // 双流派秘宝：流派写成「换牌+献祭」，两个都选了才出现（docs/设计-体系框架.md 6.4 节）
  const parseTheme = (cell) => {
    const v = str(cell);
    if (!v.includes('+')) return themeByCn[v];
    const parts = v.split('+').map((x) => themeByCn[x.trim()]);
    return parts.every(Boolean) ? parts.join('+') : undefined;
  };
  const themeNameOf = (id) => String(id || '').split('+').map((x) => (D.THEMES[x] || {}).name || LEGACY_THEMES[x] || '').join('+');
  const tiers = new Set(Object.keys(D.TIERS));
  const errs = [];
  const warns = [];
  const ids = new Set();

  // 单位
  const U = readRows(UNIT_XLSX, '单位');
  const col = (h, name) => h.indexOf(name);
  const units = [];
  U.rows.forEach((row, ri) => {
    const where = `单位表第 ${ri + 2} 行`;
    const g = (name) => row[col(U.header, name)];
    const id = str(g('ID'));
    if (!id) return;
    if (ids.has(id)) errs.push(`${where}：ID「${id}」重复`);
    ids.add(id);
    const theme = parseTheme(g('流派'));
    if (!theme) errs.push(`${where}：未知流派「${str(g('流派'))}」`);
    const tier = str(g('品阶')).toUpperCase();
    if (!tiers.has(tier)) errs.push(`${where}：未知品阶「${tier}」`);
    const kind = str(g('类型')) === '初始' ? 'starter' : (str(g('类型')) === '衍生' ? 'token' : 'shop');
    const shortName = str(g('名称'));
    const enabledCell = g('启用');
    const u = {
      id, kind, enabled: enabledCell === '' || enabledCell === undefined ? true : yes(enabledCell),
      theme, tier, shortName,
      name: `${themeNameOf(theme)} ${UNIT_TIER_LABEL[tier] || tier} · ${shortName}`, // 单位只显示三档（docs/设计-单位重做.md R1）
      atk: num(g('攻击')) || 0, cost: num(g('价格')) || 3,
      tag: str(g('标签')), short: str(g('短描述')), desc: str(g('描述')),
      isBridge: yes(g('联动')), unitId: str(g('素材')), vfx: str(g('特效')) || 'pfx_sword_slash',
      placeholder: yes(g('占位素材')),
      effects: parseEffects(U.header, row, errs, `${where}（${shortName}）`, FX),
      note: str(g('备注'))
    };
    if (!u.unitId) errs.push(`${where}：素材不能为空（可先填任意已有单位做占位，并勾选占位素材）`);
    if (!u.desc) warns.push(`${where}（${shortName}）：没有描述`);
    // 卡面金色数字占位符 {行号:数} / {行号:×数} / {行号:#数}（docs/设计-铭文与传说.md 3.4）：desc 存基础值，descTpl 存模板
    if (/\{\d+:[×#]?-?[\d.]+\}/.test(u.desc)) {
      u.descTpl = u.desc;
      u.desc = u.desc.replace(/\{(\d+):[×#]?(-?[\d.]+)\}/g, (m, r, n) => {
        if (!u.effects[Number(r) - 1]) errs.push(`${where}（${shortName}）：描述占位符 ${m} 指向不存在的第 ${r} 行效果`);
        return String(+Number(n).toFixed(2));
      });
    }
    if (kind === 'starter') u.isStarter = true;
    units.push(u);
  });

  // 秘宝
  const R = readRows(RELIC_XLSX, '秘宝');
  const relics = [];
  const catByCn = {};
  Object.entries(CAT_CN).forEach(([k, v]) => { catByCn[v] = k; catByCn[k] = k; });
  R.rows.forEach((row, ri) => {
    const where = `秘宝表第 ${ri + 2} 行`;
    const g = (name) => row[col(R.header, name)];
    const id = str(g('ID'));
    if (!id) return;
    if (ids.has(id)) errs.push(`${where}：ID「${id}」重复`);
    ids.add(id);
    const theme = parseTheme(g('流派'));
    if (!theme) errs.push(`${where}：未知流派「${str(g('流派'))}」`);
    const tier = str(g('品阶')).toUpperCase();
    if (!tiers.has(tier)) errs.push(`${where}：未知品阶「${tier}」`);
    const shortName = str(g('名称'));
    const enabledCell = g('启用');
    const req = themeByCn[str(g('需要来源'))] || '';
    const shopMult = Number(str(g('货架权重系数')) || '1');
    if (!Number.isFinite(shopMult) || shopMult <= 0) errs.push(where + '：货架权重系数应为正数');
    const r = {
      id, enabled: enabledCell === '' || enabledCell === undefined ? true : yes(enabledCell),
      theme, tier, shortName,
      name: `${themeNameOf(theme)} ${tier} · ${shortName}`,
      cost: num(g('价格')) || 5, cat: catByCn[str(g('类别'))] || 'rule',
      short: str(g('短描述')), desc: str(g('描述')), status: str(g('状态显示')),
      shopMult, init: FX.initCounters(g('初始计数')), requiresSource: req || undefined, isBridge: yes(g('联动')),
      icon: str(g('图标')), vfx: str(g('特效')), requiresCat: str(g('类别要求')) || undefined,
      effects: parseEffects(R.header, row, errs, `${where}（${shortName}）`, FX),
      note: str(g('备注'))
    };
    if (!r.effects.length) warns.push(`${where}（${shortName}）：没有任何效果`);
    relics.push(r);
  });

  // 汇总
  const enabledUnits = units.filter((u) => u.enabled && u.kind === 'shop');
  const tally = {};
  for (const u of enabledUnits) {
    const k = `${(D.THEMES[u.theme] || {}).name}`;
    tally[k] = tally[k] || { B: 0, A: 0, S: 0, SSS: 0, C: 0 };
    tally[k][u.tier] += 1;
  }

  for (const w of warns) console.log('  · ' + w);
  if (errs.length) {
    console.log(`\n✗ ${errs.length} 处错误：`);
    for (const e of errs) console.log('  ✗ ' + e);
    process.exitCode = 1;
    return null;
  }
  console.log(`✓ 单位 ${units.length}（商店可抽 ${enabledUnits.length}），秘宝 ${relics.length}（启用 ${relics.filter((r) => r.enabled).length}）`);
  console.log('  流派 × 品阶：');
  for (const [k, t] of Object.entries(tally)) console.log(`    ${k.padEnd(4, '　')} B${t.B} A${t.A} S${t.S} SSS${t.SSS}`);

  const payload = { version: Date.now(), units, relics };
  if (write) {
    const js = '// 由 tools/content.cjs 从 数据表/*.xlsx 生成，请勿手改（改表后运行 node tools/content.cjs build）\n'
      + 'window.MT = window.MT || {};\nwindow.MT.CONTENT = ' + JSON.stringify(payload, null, 1) + ';\n';
    fs.writeFileSync(GEN_JS, js);
    console.log(`→ 已写入 ${path.relative(ROOT, GEN_JS)}`);
  }
  return payload;
}

// ---------------------------------------------------------------- export
function loadGen() {
  const sandbox = { window: { MT: {} } };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(GEN_JS, 'utf8'), sandbox);
  return sandbox.window.MT.CONTENT;
}

function effectCells(effects) {
  const out = [];
  for (let g = 0; g < EFFECT_GROUPS; g++) {
    const e = effects[g] || {};
    for (const f of EFF_FIELDS) out.push(e[f[1]] === undefined ? '' : e[f[1]]);
  }
  if (effects.length > EFFECT_GROUPS) throw new Error(`效果超过 ${EFFECT_GROUPS} 条，请调大 EFFECT_GROUPS`);
  return out;
}

function baseSheet(name, cols, rows, FX, extraValidations) {
  const header = headerRow(cols);
  const widths = cols.map((c) => c[2]);
  const colStyles = cols.map((c) => (c[1] === 'desc' ? X.STYLES.wrap : 0));
  const alt = new Set();
  for (let g = 0; g < EFFECT_GROUPS; g++) {
    for (const f of EFF_FIELDS) {
      widths.push(f[2]);
      colStyles.push(f[1] === 'cond' || f[1] === 'value' ? X.STYLES.mono : 0);
      if (g % 2 === 0) alt.add(widths.length - 1);
    }
  }
  widths.push(30); colStyles.push(X.STYLES.wrap);
  const validations = [...(extraValidations || [])];
  const trigList = Object.keys(FX.TRIGGERS);
  const actList = Object.keys(FX.ACTIONS);
  for (let g = 0; g < EFFECT_GROUPS; g++) {
    const base = cols.length + g * EFF_FIELDS.length;
    validations.push({ col: base, list: trigList });
    validations.push({ col: base + 2, list: actList });
    validations.push({ col: base + 5, list: ['每手1', '每回合1', '每波1', '每局1'] });
  }
  return { name, rows: [header, ...rows], widths, colStyles, freeze: true, freezeCols: 6, filter: true, headerHeight: 34, headerAltCols: alt, validations };
}

function dictSheet(FX, D) {
  const rows = [];
  const S = X.STYLES;
  const rowStyles = {};
  const title = (t) => { rowStyles[rows.length] = S.title; rows.push([t]); };
  const note = (t) => { rowStyles[rows.length] = S.dim; rows.push([t]); };
  title('怎么写效果');
  note('一个单位/秘宝最多 5 条效果，按从左到右的顺序执行。每条 = 时机 + 条件 + 动作 + 数值 + 参数 + 限次。');
  note('条件、数值是表达式：数字、下面的变量、+ - * / % ^（乘方）、比较 > >= == !=、&& || !、三元 a ? b : c、函数 min max floor ceil round abs clamp。');
  note('条件留空 = 总是触发；数值留空 = 1。例：条件 poison>=15，数值 1.8^empty，数值 floor(spend/5)*12。');
  note('计数器：动作「计数」把数值累加到拥有者自己的计数器（参数是计数名，默认 n）。计数名可以直接当变量用，如 数值 攻、条件 层数>0。');
  note('计数名以「手.」「回合.」「波.」开头会按期自动归零，例如 回合.风暴、波.鸿运。秘宝的初始计数写在「初始计数」列：倍=0.25。');
  note('单位的光环类效果（任意出手、手末……）只在它出战或在手牌时生效；秘宝始终生效。');
  note('新机制表格写不出来时：在 js/v14Effects.js 的 ACTIONS / TRIGGERS 加一项，然后运行 node tools/content.cjs export 刷新本页。');
  rows.push([]);
  title('时机');
  rows.push(['时机', '说明']); rowStyles[rows.length - 1] = S.header;
  for (const [k, v] of Object.entries(FX.TRIGGERS)) rows.push([k, v.desc]);
  rows.push([]);
  title('动作');
  rows.push(['动作', '说明']); rowStyles[rows.length - 1] = S.header;
  for (const [k, v] of Object.entries(FX.ACTIONS)) rows.push([k, v.desc]);
  rows.push([]);
  title('变量');
  rows.push(['变量', '说明']); rowStyles[rows.length - 1] = S.header;
  for (const [k, v] of Object.entries(FX.VARS)) rows.push([k, v]);
  rows.push([]);
  title('修正键（动作「修正」的参数，时机必须是「常驻」）');
  rows.push(['修正键', '说明']); rowStyles[rows.length - 1] = S.header;
  for (const [k, v] of Object.entries(FX.MODS)) rows.push([k, `${v.desc}（合并方式：${{ add: '相加', mult: '相乘', max: '取最大', flag: '任一即生效' }[v.mode]}）`]);
  rows.push([]);
  title('目标词（成长 / 再动 等动作的参数）');
  rows.push([FX.TARGET_WORDS.join('、')]);
  rows.push([]);
  title('流派 / 品阶');
  rows.push([Object.values(D.THEMES).map((t) => t.name).join('、'), Object.keys(D.TIERS).join('、')]);
  return { name: '字典', rows, widths: [16, 110], colStyles: [0, S.wrap], header: false, rowStyles };
}

function exportSheets() {
  // 表格已存在时先从表格 build，保证表里的改动不会被旧的生成文件覆盖
  if (fs.existsSync(UNIT_XLSX) && fs.existsSync(RELIC_XLSX) && !process.argv.includes('--from-gen')) {
    console.log('先从现有表格 build，再重新生成表格（刷新字典页与下拉框）…');
    if (!build({ write: true })) { console.log('✗ 表格有错误，已停止 export，表格未被改动'); return; }
  }
  const { FX, D } = loadRuntime();
  const C = loadGen();
  const themeCn = (id) => String(id || '').split('+').map((x) => (D.THEMES[x] || {}).name || LEGACY_THEMES[x] || x).join('+');
  const themeNames = Object.values(D.THEMES).map((t) => t.name);
  const tierList = Object.keys(D.TIERS);

  const unitRows = C.units.map((u) => [
    u.id, KIND_CN[u.kind] || '商店', u.enabled === false ? '否' : '是', themeCn(u.theme), u.tier, u.shortName,
    u.atk, u.cost, u.tag || '', u.short || '', u.descTpl || u.desc || '', u.isBridge ? '是' : '', u.unitId || '', u.vfx || '', u.placeholder ? '是' : '',
    ...effectCells(u.effects || []), u.note || ''
  ]);
  const uSheet = baseSheet('单位', UNIT_COLS, unitRows, FX, [
    { col: 1, list: ['初始', '商店', '衍生'] }, { col: 2, list: ['是', '否'] }, { col: 3, list: themeNames }, { col: 4, list: tierList }, { col: 14, list: ['是', ''] }
  ]);
  fs.mkdirSync(SHEET_DIR, { recursive: true });
  fs.writeFileSync(UNIT_XLSX, X.writeWorkbook([uSheet, dictSheet(FX, D)]));

  const relicRows = C.relics.map((r) => [
    r.id, r.enabled === false ? '否' : '是', themeCn(r.theme), r.tier, r.shortName, r.cost, CAT_CN[r.cat] || r.cat || '',
    r.short || '', r.desc || '', r.status || '',
    Object.entries(r.init || {}).map(([k, v]) => `${k}=${v}`).join('; '),
    r.requiresSource ? themeCn(r.requiresSource) : '', r.isBridge ? '是' : '', r.icon || '', r.vfx || '', r.requiresCat || '', r.shopMult ?? 1,
    ...effectCells(r.effects || []), r.note || ''
  ]);
  const rSheet = baseSheet('秘宝', RELIC_COLS, relicRows, FX, [
    { col: 1, list: ['是', '否'] }, { col: 2, list: themeNames }, { col: 3, list: tierList }, { col: 6, list: Object.values(CAT_CN) }, { col: 11, list: themeNames }
  ]);
  rSheet.freezeCols = 5;
  fs.writeFileSync(RELIC_XLSX, X.writeWorkbook([rSheet, dictSheet(FX, D)]));
  console.log(`→ 已写入 ${path.relative(ROOT, UNIT_XLSX)}（${unitRows.length} 行）、${path.relative(ROOT, RELIC_XLSX)}（${relicRows.length} 行）`);
}

// ---------------------------------------------------------------- main
const cmd = process.argv[2] || 'build';
try {
  if (cmd === 'build') build({ write: true });
  else if (cmd === 'check') build({ write: false });
  else if (cmd === 'export') exportSheets();
  else {
    console.log('用法：node tools/content.cjs build | check | export');
    process.exitCode = 1;
  }
} catch (err) {
  console.error('✗ ' + err.message);
  process.exitCode = 1;
}
