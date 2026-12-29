// vite-node scripts/trial-run.ts -- [每个流派 × 英雄的旅程种子数，默认 6]
import { encounters } from '../src/trial/encounters';
import { create, heroes, teams } from '../src/trial/game';
import { shop } from './trial-shop';
import { begin, variant, settle } from '../src/trial/journey';
import { pairedWins, play, type Policy } from './trial-policy';

const proc = (globalThis as unknown as { process: { argv: string[] } }).process;
const args = proc.argv.slice(2).filter((a) => a !== '--');
const samples = Number(args[0] ?? 6);
const offset = Number(args[1] ?? 0);
if (!Number.isSafeInteger(offset) || offset < 0) throw Error('种子起点须为非负整数');
if (!Number.isSafeInteger(samples) || samples < 1) throw new Error('每组合种子数须为正整数');

const policies: Policy[] = ['auto', 'first', 'second', 'search', 'read', 'blind'];
const labels: Record<Policy, string> = {
  auto: '自动',
  first: '优先①',
  second: '优先②',
  search: '搜索',
  read: '读预告',
  blind: '盲测',
};
const boss = encounters.length - 1;

type Fight = ReturnType<typeof play> & { stage: number; level: number; retry: boolean };
interface Run {
  faction: number;
  hero: number;
  policy: Policy;
  clear: boolean;
  fights: Fight[];
}

function run(faction: number, hero: number, seed: number, policy: Policy, paired: string[]): Run {
  const j = begin(faction, hero, 0, seed);
  const fights: Fight[] = [];
  const limit = encounters.length + j.hearts - 1;
  while (j.status === 'prep') {
    if (fights.length >= limit) throw new Error('旅程超过战斗上限');
    shop(j);
    // 普通战无论胜负照常前进并领取同额金币。同一种子走到同一战，商店与阵容应一致。
    const key = JSON.stringify([j.stage, j.seed, j.offers, j.team, j.gold]);
    paired[fights.length] ??= key;
    if (paired[fights.length] !== key) throw new Error('配对旅程的整备结果不同');
    const game = create(j.team, j.stage, hero, j.rule, j.seed, variant(j));
    const result = play(game, policy);
    if (result.uses > 3) throw new Error('超过三次号令');
    const level = j.team.reduce((sum, u) => sum + u.lvl, 0) / j.team.length;
    fights.push({ ...result, stage: j.stage, level, retry: fights.length > boss });
    settle(j, result.result === 'win');
  }
  return { faction, hero, policy, clear: j.status === 'won', fights };
}

const rows: Run[] = [];
for (const faction of teams.keys()) {
  for (let k = 0; k < samples; k++) {
    const seed = (1701 + Math.imul(offset + k + 1, 0x9e3779b1)) >>> 0;
    const paired: string[] = [];
    for (const hero of heroes.keys()) {
      for (const policy of policies) {
        try {
          rows.push(run(faction, hero, seed, policy, paired));
        } catch (err) {
          throw new Error(`流派 ${faction} 英雄 ${hero} 种子 ${seed} 策略 ${policy}`, { cause: err });
        }
      }
    }
  }
}

const pct = (n: number, d: number) => (d ? ((100 * n) / d).toFixed(1) + '%' : '—');
const ratio = (n: number, d: number) => (d ? `${n}/${d} (${pct(n, d)})` : '—');
const clears = (runs: Run[]) => runs.filter((r) => r.clear).length;
const groups = policies.map((p) => rows.filter((r) => r.policy === p));
const names = policies.map((p) => labels[p]).join(' | ');
console.log(
  `三次号令 · 种子起点 ${offset} · 每流派 × 英雄 ${samples} 个种子 · 每策略 ${groups[0].length} 局 · 共 ${rows.length} 局`,
);
console.log('原队原位，同名合成优先升二，余钱刷新。固定脚本选最靠前合法目标。搜索每轮试一步，随后自动推演到终局。');
console.log('读预告与盲测只试当前一轮，盲测仅在估分时忽略本轮特殊意图。');
console.log('策略 | 通关 | 到达首领 | 首试胜/到达 | 重试场数');
for (const runs of groups) {
  const fights = runs.flatMap((r) => r.fights);
  const first = fights.filter((f) => f.stage === boss && !f.retry);
  console.log(
    [
      labels[runs[0].policy],
      ratio(clears(runs), runs.length),
      ratio(first.length, runs.length),
      ratio(first.filter((f) => f.result === 'win').length, first.length),
      fights.filter((f) => f.retry).length,
    ].join(' | '),
  );
}

const paired = (runs: Run[]) => {
  const flags = (p: Policy) => runs.filter((r) => r.policy === p).map((r) => r.clear);
  return pairedWins(flags('read'), flags('blind'));
};
console.log(`读预告减盲测，整局通关率差（百分点）及各自独赢数 ${paired(rows)}`);
console.log(`整局通关率 | ${names} | 读减盲`);
for (const [key, defs, label] of [
  ['faction', teams, '流派'],
  ['hero', heroes, '英雄'],
] as const) {
  const rates = defs.map((_, i) =>
    groups.map((runs) => {
      const subset = runs.filter((r) => r[key] === i);
      return clears(subset) / subset.length;
    }),
  );
  for (const [i, def] of defs.entries()) {
    console.log([def.name, ...rates[i].map((v) => pct(v, 1)), paired(rows.filter((r) => r[key] === i))].join(' | '));
  }
  const gaps = groups.map((_, i) => {
    const values = rates.map((row) => row[i]);
    return (100 * (Math.max(...values) - Math.min(...values))).toFixed(1);
  });
  console.log([`${label}极差(百分点)`, ...gaps].join(' | '));
}

console.log(`关卡（参战数/胜率/均操作/均等级） | ${names}`);
for (let i = 0; i <= encounters.length; i++) {
  const cells = groups.map((runs) => {
    const list = runs.flatMap((r) => r.fights).filter((f) => (f.retry ? boss + 1 : f.stage) === i);
    if (!list.length) return '—';
    const avg = (key: 'uses' | 'level') => (list.reduce((sum, f) => sum + f[key], 0) / list.length).toFixed(2);
    return [
      list.length,
      pct(list.filter((f) => f.result === 'win').length, list.length),
      avg('uses'),
      avg('level'),
    ].join('/');
  });
  console.log([encounters[i]?.name ?? '首领重试', ...cells].join(' | '));
}
