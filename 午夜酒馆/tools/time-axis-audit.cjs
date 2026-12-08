#!/usr/bin/env node
// 时间轴排查（docs/设计-核心循环v2.md 第 4 节）：战斗从约 4 回合拉长后，哪些效果的整场总价值涨得最快。
// 按效果行的「触发时机 × 动作」分四类：
//   一次性：本次出手 / 本次命中的加成，战斗变长基本不变
//   线性：每回合 / 每手固定触发一次，总量约 ×(新回合数 / 旧回合数)
//   累积：本场加攻、本场增伤、永久成长、毒层、冰层、跨回合计数器——之后每回合都在用，近似平方增长
//   洗牌：被抽到 / 洗牌相关，随牌组循环次数增长
//   换牌池：被弃 / 换牌动作——v2 每场约 5 次换牌池，随时可换，次数随回合数增长（2026-12-08 补）
//   事件：冻结 / 退场 / 掉血 / 回血 / 自扣血 / 奇运判定——每回合都可能发生，次数约随回合数线性增长，归入「线性」（2026-12-08 补）
// 用法：node tools/time-axis-audit.cjs [旧回合数=4] [新回合数=6] > 报告.md
'use strict';
const path = require('path');
global.window = { MT: {} };
require(path.join(__dirname, '..', 'js', 'content.gen.js'));
const C = window.MT.CONTENT;

const OLD = Number(process.argv[2]) || 4;
const NEW = Number(process.argv[3]) || 6;
const lin = NEW / OLD;
const quad = (NEW * (NEW + 1)) / (OLD * (OLD + 1)); // 第 r 回合累积 r 份，整场 Σr

const ACCUM_ACTIONS = new Set(['本场加攻', '本场增伤', '成长', '挂毒', '叠冰']);
const PER_ROUND_TRIGGERS = new Set(['回合开始', '手末', '毒结算', '主循环后', '上阵']);
const SHUFFLE_TRIGGERS = new Set(['被抽到']);
const SWAP_TRIGGERS = new Set(['被弃', '换牌动作', '换牌']);
const EVENT_TRIGGERS = new Set(['冻结', '叠冰', '退场', '自身退场', '掉血', '回血', '自扣血', '奇运']);
// 一手里可能多次触发的时机（再动 / 多段会放大）
const HIGH_FREQ = new Set(['任意出手', '任意命中', '自身命中', '自身出手', '再动', '任意出手后', '自身行动后', '任意行动后', '出手次数']);

function classify(e) {
  const crossRoundCounter = e.action === '计数' && /波\.|场\./.test(String(e.param || ''));
  const usesCounter = /波\.|场\./.test(String(e.value || '') + String(e.cond || ''));
  if (ACCUM_ACTIONS.has(e.action) || crossRoundCounter) return '累积';
  if (SWAP_TRIGGERS.has(e.trigger)) return '换牌池';
  if (SHUFFLE_TRIGGERS.has(e.trigger)) return '洗牌';
  if (PER_ROUND_TRIGGERS.has(e.trigger) || EVENT_TRIGGERS.has(e.trigger)) return usesCounter ? '累积' : '线性';
  if (usesCounter) return '累积';
  return '一次性';
}

const rows = [];
for (const kind of ['units', 'relics']) {
  for (const x of C[kind]) {
    if (x.enabled === false) continue;
    const cls = (x.effects || []).map((e) => ({ e, c: classify(e) }));
    const worst = cls.some((r) => r.c === '累积') ? '累积' : cls.some((r) => r.c === '换牌池') ? '换牌池' : cls.some((r) => r.c === '洗牌') ? '洗牌' : cls.some((r) => r.c === '线性') ? '线性' : '一次性';
    if (worst === '一次性') continue;
    const accum = cls.filter((r) => r.c === '累积');
    const hf = accum.some((r) => HIGH_FREQ.has(r.e.trigger));
    const factor = worst === '累积' ? quad : worst === '线性' ? lin : lin;
    rows.push({
      id: x.id, name: x.name, kind: kind === 'units' ? '单位' : '秘宝', theme: x.theme, tier: x.tier, worst, hf, factor,
      lines: cls.filter((r) => r.c !== '一次性').map((r) => `${r.e.trigger}${r.e.cond ? `[${r.e.cond}]` : ''} → ${r.e.action} ${r.e.value || ''}${r.e.param ? ` (${r.e.param})` : ''}`)
    });
  }
}
const order = { 累积: 0, 换牌池: 1, 洗牌: 2, 线性: 3 };
rows.sort((a, b) => order[a.worst] - order[b.worst] || (b.hf - a.hf) || String(a.theme).localeCompare(String(b.theme)));

const out = [];
out.push(`# 时间轴排查（战斗 ${OLD} → ${NEW} 回合）`, '');
out.push(`生成：tools/time-axis-audit.cjs。线性类整场总价值约 ×${lin.toFixed(2)}，累积类约 ×${quad.toFixed(2)}（第 r 回合累积 r 份）。`, '');
out.push('「换牌池」= 被弃 / 换牌动作触发，随每场换牌池次数增长（换牌流爆点）；冻结、退场、掉血、回血、判定这类事件触发归入「线性」。', '');
out.push('「高频」= 累积动作挂在一手里会多次触发的时机上（出手 / 命中 / 再动），再动和多段会再放大一层，优先看。', '');
const cnt = (w) => rows.filter((r) => r.worst === w).length;
out.push(`| 类别 | 数量 |`, `|---|---|`, `| 累积（其中高频 ${rows.filter((r) => r.worst === '累积' && r.hf).length}） | ${cnt('累积')} |`, `| 换牌池 | ${cnt('换牌池')} |`, `| 洗牌 | ${cnt('洗牌')} |`, `| 线性 | ${cnt('线性')} |`, '');
for (const w of ['累积', '换牌池', '洗牌', '线性']) {
  out.push(`## ${w}`, '', '| 类型 | id | 名字 | 流派 | 档 | 高频 | 相关效果行 |', '|---|---|---|---|---|---|---|');
  for (const r of rows.filter((x) => x.worst === w)) out.push(`| ${r.kind} | ${r.id} | ${r.name} | ${r.theme} | ${r.tier} | ${r.hf ? '是' : ''} | ${r.lines.join('<br>')} |`);
  out.push('');
}
process.stdout.write(out.join('\n') + '\n');
