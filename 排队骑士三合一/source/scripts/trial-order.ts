// pnpm exec vite-node scripts/trial-order.ts
import { CARDS } from '../src/core/v2/cards';
import type { UnitSpec } from '../src/core/v2/types';
import { encounters } from '../src/trial/encounters';
import { create, step, teams } from '../src/trial/game';

function permutations(rest: number[]): number[][] {
  if (!rest.length) return [[]];
  return rest.flatMap((i) => permutations(rest.filter((j) => j !== i)).map((tail) => [i, ...tail]));
}

const moved = (order: number[]) => order.filter((n, i) => i !== n).length;
const orders = permutations([0, 1, 2, 3, 4]).sort((a, b) => moved(a) - moved(b));
const digits = (i: number) => (i < 0 ? '—' : orders[i].map((n) => n + 1).join(''));
const labels = { win: '胜', draw: '平', lose: '负' };
const rate = (n: number) => ((100 * n) / orders.length).toFixed(1) + '%';

function test(ids: string[], stage: number) {
  // 同 trial-sim.ts，先升原阵前 N 人，再排列，种子固定以隔离布阵影响。
  const roster = ids.map((id, i): UnitSpec => ({ id, lvl: i < stage - 1 ? 2 : 1 }));
  return orders.map((order) => {
    const g = create(
      order.map((i) => roster[i]),
      stage,
      0,
      0,
      1701,
    );
    while (!g.s.result) step(g);
    return g.s.result;
  });
}

console.log('原排编号 12345，示例优先选移动人数最少的另一种胜阵。每关升至二级的人数为 0、0、1、2、3、4。');
for (const team of teams) console.log(team.name, team.ids.map((id) => CARDS[id].name).join(' → '));
console.log('遭遇 | 队伍 | 原排 | 胜/平/负 | 纯自动胜率 | 其他胜阵');
const results = encounters.map((encounter, stage) =>
  teams.map((team) => {
    const r = test(team.ids, stage);
    const wins = r.filter((x) => x === 'win').length;
    const draws = r.filter((x) => x === 'draw').length;
    const alternate = r.findIndex((v, i) => i > 0 && v === 'win');
    console.log(
      [
        encounter.name,
        team.name,
        labels[r[0]],
        [wins, draws, r.length - wins - draws].join('/'),
        rate(wins),
        digits(alternate),
      ].join(' | '),
    );
    return r;
  }),
);

for (const stage of [0, 3]) {
  const e = encounters[stage];
  const original = e.cycle;
  console.log(e.name + '对照，仅交换第 2 格和队尾的瞄准顺序。统计严格胜负逆转，排除平局。');
  console.log('队伍 | 原胜率 | 交换后胜率 | 胜→负（例） | 负→胜（例）');
  try {
    e.cycle = original.map(
      (t) => t && { ...t, aim: t.aim === 'second' ? 'tail' : t.aim === 'tail' ? 'second' : t.aim },
    );
    for (const [index, team] of teams.entries()) {
      const a = results[stage][index];
      const b = test(team.ids, stage);
      const change = (from: 'win' | 'lose', to: 'win' | 'lose') => {
        const match = (x: string, i: number) => x === from && b[i] === to;
        return a.filter(match).length + '（' + digits(a.findIndex(match)) + '）';
      };
      console.log(
        [
          team.name,
          rate(a.filter((x) => x === 'win').length),
          rate(b.filter((x) => x === 'win').length),
          change('win', 'lose'),
          change('lose', 'win'),
        ].join(' | '),
      );
    }
  } finally {
    e.cycle = original;
  }
}
