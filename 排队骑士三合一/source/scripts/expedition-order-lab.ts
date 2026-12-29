// 同队同敌同随机序列。原旅程用 read 选路，单战分支只改变指令。模拟比较屏显信息能否支持决策。
import { mulberry } from '../src/core/v2/teams';
import { recommended, type Campaign } from '../src/expedition/rules';
import { compareOrder, roundOutcome } from '../src/expedition/orders';
import { keyRound } from '../src/expedition/tempo';
import { actions, step, type Action, type Game } from '../src/trial/game';
import { runOne } from './expedition-run';

const [ver = '35', n = '24', offset = '853000'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (!['34', '35'].includes(ver) || !Number.isSafeInteger(+n) || +n <= 0 || !Number.isSafeInteger(+offset))
  throw Error('参数错误');
const paths = ['等候', '点首个', '看血盾', '看血盾和伤亡', '兼看督军攻击'] as const;
function stats() {
  return {
    fights: 0,
    win: 0,
    orders: 0,
    rescues: 0,
    windows: 0,
    choices: 0,
    trades: 0,
    unique: 0,
    wonOverFirst: 0,
    lostToFirst: 0,
    wonOverWait: 0,
    lostToWait: 0,
  };
}
const bins = Array.from({ length: 4 }, () => paths.map(stats));
let skipped = 0;
function battle(g: Game, mode: number) {
  const statsTo = stats();
  statsTo.fights++;
  while (!g.s.result) {
    let best: Action | undefined;
    if (mode > 0) {
      const opts = actions(g);
      if (keyRound(g, opts)) {
        statsTo.windows++;
        if (mode === 1) best = opts[0];
        else {
          const wait = roundOutcome(g);
          const results = opts.map((a) => compareOrder(g, a, wait));
          statsTo.choices += opts.length;
          statsTo.unique += +(new Set(results.map((r) => [r.ally, r.enemy, r.note].join('/'))).size > 1);
          statsTo.trades += +results.some((r) => r.ally * r.enemy > 0);
          statsTo.rescues += +results.some((r) => r.note.startsWith('救'));
          let score = wait.result === 'win' ? 1000 : wait.result === 'draw' ? -500 : wait.result === 'lose' ? -1000 : 0;
          // 只用可见信息。保留最后一道号令，除非本轮能改变至少 3 点血盾或救人。
          for (const [i, r] of results.entries()) {
            const save =
              mode >= 3 ? Number(r.note.match(/救(\d+)/)?.[1] ?? 0) - Number(r.note.match(/失(\d+)/)?.[1] ?? 0) : 0;
            const atk = mode === 4 ? Number(r.note.match(/攻([+-]\d+)/)?.[1] ?? 0) : 0;
            const value =
              r.result === 'win'
                ? 1000
                : r.result === 'draw'
                  ? -500
                  : r.result === 'lose'
                    ? -1000
                    : r.ally - r.enemy + save * 4 + atk * 0.9 - (g.stock === 1 ? 2 : 1);
            if (value > score) {
              score = value;
              best = opts[i];
            }
          }
        }
      }
    }
    if (best) statsTo.orders++;
    step(g, best);
    g.s.log = [];
  }
  statsTo.win = +(g.s.result === 'win');
  return statsTo;
}
const seen = new WeakSet<Game>();
for (let i = +offset; i < +offset + +n; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) {
    runOne(seed, hero, {
      ...recommended,
      edition: +ver as Campaign['edition'],
      build: 'aware',
      relicBuild: 'aware',
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      observe(g) {
        if (seen.has(g)) return;
        seen.add(g);
        if (g.s.result || g.s.round !== 0) {
          skipped++;
          return;
        }
        const outcomes = paths.map((_, mode) => battle(structuredClone({ ...g, s: { ...g.s, log: [] } }), mode));
        for (const [mode, r] of outcomes.entries()) {
          r.wonOverWait = +(r.win > outcomes[0].win);
          r.lostToWait = +(r.win < outcomes[0].win);
          r.wonOverFirst = +(r.win > outcomes[1].win);
          r.lostToFirst = +(r.win < outcomes[1].win);
          for (const k of Object.keys(r) as (keyof typeof r)[]) for (const row of [hero, 3]) bins[row][mode][k] += r[k];
        }
      },
    });
  }
}
console.log(JSON.stringify({ ver, n, offset, paths, skipped, bins }, null, 2));
