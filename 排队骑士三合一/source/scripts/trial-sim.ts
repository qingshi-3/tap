// vite-node scripts/trial-sim.ts -- [每组合种子数，默认 4]
// 同一开局复制六份。搜索能读到后续完整战果，用于筛出值得试玩的遭遇。
import type { UnitSpec } from '../src/core/v2/types';
import { create, teams, heroes, rules } from '../src/trial/game';
import { pairedWins, play, type Policy } from './trial-policy';
import { encounters } from '../src/trial/encounters';

const proc = (globalThis as unknown as { process: { argv: string[] } }).process;
const samples = Number(proc.argv.slice(2).find((a) => a !== '--') ?? 4);
if (!Number.isSafeInteger(samples) || samples < 1) throw new Error('每组合种子数须为正整数');

function lineup(ids: readonly string[], encounter: number, k: number): UnitSpec[] {
  // 先给固定单位升级，再扰动站位。默认四组为原排、交换 1/2、4/5、2/3。
  const team = ids.map((id, i): UnitSpec => ({ id, lvl: i < encounter - 1 ? 2 : 1 }));
  // 5 个站位 × 2 个预告顺序可构成 10 组不同局面。
  const pos = [-1, 0, 3, 1, 2][k % 5];
  if (pos >= 0) [team[pos], team[pos + 1]] = [team[pos + 1], team[pos]];
  return team;
}

type Row = { team: number; encounter: number; hero: number; rule: number } & Record<Policy, ReturnType<typeof play>>;
const rows: Row[] = [];
for (const [team, spec] of teams.entries()) {
  for (const encounter of encounters.keys()) {
    for (let k = 0; k < samples; k++) {
      const seed = 1701 + 97 * k;
      for (const hero of heroes.keys()) {
        for (const rule of rules.keys()) {
          try {
            const g = create(lineup(spec.ids, encounter, k), encounter, hero, rule, seed, Math.floor(k / 5) % 2 === 1);
            g.s.log.length = 0;
            rows.push({
              team,
              encounter,
              hero,
              rule,
              auto: play(g, 'auto'),
              first: play(g, 'first'),
              second: play(g, 'second'),
              search: play(g, 'search'),
              read: play(g, 'read'),
              blind: play(g, 'blind'),
            });
          } catch (err) {
            throw new Error(`队伍 ${team} 遭遇 ${encounter} 英雄 ${hero} 规则 ${rule} 种子 ${seed}`, { cause: err });
          }
        }
      }
    }
  }
}

const wins = (group: Row[], p: Policy) => group.filter((r) => r[p].result === 'win').length;
function report(label: string, group: Row[]) {
  const n = group.length;
  const cell = (p: Policy) => {
    const avg = (key: 'uses' | 'rounds') => (group.reduce((sum, r) => sum + r[p][key], 0) / n).toFixed(1);
    return `${((wins(group, p) * 100) / n).toFixed(1)}%/${avg('uses')}/${avg('rounds')}`;
  };
  // 每个英雄在本组内只选一次较强固定脚本，避免逐场事后挑赢家。
  const baseline = heroes.reduce((sum, _, i) => {
    const subset = group.filter((r) => r.hero === i);
    return sum + Math.max(wins(subset, 'first'), wins(subset, 'second'));
  }, 0);
  const delta = ((wins(group, 'search') - baseline) * 100) / n;
  const losses = group.filter((r) => r.auto.result === 'lose');
  const reversed = wins(losses, 'search');
  const rescue = losses.length
    ? `${reversed}/${losses.length} (${((100 * reversed) / losses.length).toFixed(1)}%)`
    : '—';
  const paired = pairedWins(
    group.map((r) => r.read.result === 'win'),
    group.map((r) => r.blind.result === 'win'),
  );
  console.log(
    [
      label,
      n,
      cell('auto'),
      cell('first'),
      cell('second'),
      cell('search'),
      `${delta >= 0 ? '+' : ''}${delta.toFixed(1)}`,
      rescue,
      cell('read'),
      cell('blind'),
      paired,
    ].join(' | '),
  );
}

console.log(`每组合 ${samples} 个种子 · ${rows.length} 个配对开局 · 共 ${rows.length * 6} 场`);
console.log('每格为胜率/场均操作/场均轮数。差值为搜索胜率减去本组各英雄较强固定脚本胜率的加权均值（百分点）。');
console.log('读预告与盲测只试当前一轮，盲测仅在估分时忽略本轮特殊意图。末列为两组胜率差（百分点）及各自独赢数。');
console.log('分组 | 开局 | 自动 | 优先① | 优先② | 搜索 | 差值 | 搜索翻胜/自动败局 | 读预告 | 盲测 | 读减盲');
report('全部', rows);
for (const [key, defs] of [
  ['rule', rules],
  ['hero', heroes],
  ['encounter', encounters],
  ['team', teams],
] as const) {
  for (const [i, def] of defs.entries())
    report(
      def.name,
      rows.filter((r) => r[key] === i),
    );
}
