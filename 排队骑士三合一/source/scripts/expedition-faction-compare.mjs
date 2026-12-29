// 在 source 目录复现。每次试验用单独目录，保留原始胜负序列。
// mkdir -p output/b30/fa/run
// for v in 29 30; do for p in guard8 dawn8 ambush8 rotation8; do
//   pnpm exec vite-node scripts/expedition-faction-study.ts -- "$v" 300 151000 "$p" >"output/b30/fa/run/$v-$p.json"
// done; done
// node scripts/expedition-faction-compare.mjs output/b30/fa/run
// 第二参数指定基线目录（默认同目录，填 - 仅统计新版），第三/四参数指定基线和新版版本（默认 29/30）。
// 例：node scripts/expedition-faction-compare.mjs output/b31/fa/test output/b31/fa/base 30 31
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join } from 'node:path';

const [current, base = current, baseVersion = '29', version = '30'] = process.argv.slice(2);
assert(current && [baseVersion, version].every((v) => ['29', '30', '31', '32'].includes(v)), '需要提供试验目录和有效版本');
const paths = ['guard8', 'dawn8', 'ambush8', 'rotation8'];
let maps, start;

// 每张图先平均三位统帅，再在同一地图内对两条路线等权平均，所有差值也逐图配对。
const mean = (a, b) => a.map((x, i) => (x + b[i]) / 2);
const diff = (a, b) => a.map((x, i) => x - b[i]);
function sample(dir, version) {
  const rows = {};
  for (const build of paths) {
    const j = JSON.parse(readFileSync(join(dir, version + '-' + build + '.json'), 'utf8'));
    maps ??= j.maps;
    start ??= j.start;
    assert.deepEqual(
      [j.maps, j.start, j.games, j.version, j.build, j.deal, j.seating],
      [maps, start, 3 * maps, version, build, 'default', 'auto'],
    );
    assert(Number.isSafeInteger(maps) && maps >= 2 && Number.isSafeInteger(start));
    assert(j.outcomes.length === j.games && /^[01]+$/.test(j.outcomes) && j.outcomes.split('1').length - 1 === j.wins);
    rows[build] = j.outcomes.match(/.../g).map(([a, b, c]) => (Number(a) + Number(b) + Number(c)) / 3);
  }
  rows.shield = mean(rows.guard8, rows.dawn8);
  rows.blade = mean(rows.ambush8, rows.rotation8);
  rows.gap = diff(rows.shield, rows.blade);
  return rows;
}

function stats(values) {
  const avg = values.reduce((s, x) => s + x, 0) / maps;
  const se = Math.sqrt(values.reduce((s, x) => s + (x - avg) ** 2, 0) / (maps * (maps - 1)));
  const pct = (x) => Number((100 * x).toFixed(2));
  return { estimate: pct(avg), lower: pct(avg - 1.96 * se), upper: pct(avg + 1.96 * se) };
}
const next = sample(current, version);
const old = base === '-' ? undefined : sample(base, baseVersion);
const summarize = (f) => Object.fromEntries(Object.keys(next).map((k) => [k, stats(f(k))]));
console.log(
  JSON.stringify(
    {
      maps,
      start,
      version,
      baseVersion: old && baseVersion,
      confidence: '按地图配对，通关率用百分比，差值用百分点，95% 正态近似区间。gap 为圣盾减影刃。',
      baseline: old && summarize((k) => old[k]),
      current: summarize((k) => next[k]),
      change: old && summarize((k) => diff(next[k], old[k])),
    },
    null,
    2,
  ),
);
