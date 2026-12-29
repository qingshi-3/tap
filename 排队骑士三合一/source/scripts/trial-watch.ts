// 在 source 运行 pnpm exec vite-node scripts/trial-watch.ts
import { encounters } from '../src/trial/encounters';
import { actions, create, forecast, heroes, pauseForOrder, step, teams, type Game } from '../src/trial/game';
import { shop } from './trial-shop';
import { begin, variant, settle } from '../src/trial/journey';
import { pairedWins, readRound } from './trial-policy';

const offset = 3000;
const samples = 50;

const modes = ['逐轮', '只看敌招', '首轮与敌招', '遇险停'] as const;
type Mode = (typeof modes)[number];
function fight(g: Game, mode: Mode) {
  let confirmations = 0;
  let commands = 0;
  while (!g.s.result) {
    const round = g.s.round;
    const opts = actions(g);
    const pause =
      mode === '遇险停'
        ? pauseForOrder(g)
        : opts.length > 0 && (mode === '逐轮' || !!forecast(g) || (mode === '首轮与敌招' && g.s.round === 0));
    if (pause) confirmations++;
    const order = pause ? readRound(g, opts, false) : undefined;
    if (order) commands++;
    step(g, order);
    g.s.log.length = 0;
    if (!g.s.result && (g.s.round <= round || g.s.round > 100)) throw Error('轮次推进异常');
  }
  if (commands > 3 || commands > confirmations) throw Error('号令数异常');
  return { stage: g.stage, confirmations, commands, win: g.s.result === 'win' };
}

type Fight = ReturnType<typeof fight>;
function run(faction: number, hero: number, seed: number, mode: Mode, paired: string[]) {
  const j = begin(faction, hero, 0, seed);
  const limit = encounters.length + j.hearts - 1;
  const fights: Fight[] = [];
  while (j.status === 'prep') {
    if (fights.length >= limit) throw Error('旅程超过战斗上限');
    shop(j);
    const key = JSON.stringify([j.stage, j.seed, variant(j), j.offers, j.team, j.gold]);
    paired[fights.length] ??= key;
    if (paired[fights.length] !== key) throw Error('同一战的阵容、商店或遭遇不一致');
    const result = fight(create(j.team, j.stage, hero, j.rule, j.seed, variant(j)), mode);
    fights.push(result);
    settle(j, result.win);
  }
  return { clear: j.status === 'won', fights };
}

type Run = ReturnType<typeof run>;
const rows: { hero: number; results: Record<Mode, Run> }[] = [];
for (const faction of teams.keys()) {
  for (let k = 0; k < samples; k++) {
    const seed = (1701 + Math.imul(offset + k + 1, 0x9e3779b1)) >>> 0;
    const paired: string[] = [];
    for (const hero of heroes.keys()) {
      const results = {} as Record<Mode, Run>;
      for (const mode of modes) results[mode] = run(faction, hero, seed, mode, paired);
      rows.push({ hero, results });
    }
  }
}

function numbers(fights: Fight[]) {
  const n = fights.length;
  const sum = (k: 'confirmations' | 'commands') => fights.reduce((total, f) => total + f[k], 0);
  const confirmations = sum('confirmations');
  const commands = sum('commands');
  return { n, confirmations, commands, pauses: confirmations / n, uses: commands / n };
}

function report(name: string, group: typeof rows) {
  const stats = (k: Mode) => numbers(group.flatMap((r) => r.results[k].fights));
  const flags = (k: Mode) => group.map((r) => r.results[k].clear);
  const all = stats('逐轮');
  for (const k of modes) {
    const clears = flags(k).filter(Boolean).length;
    const stat = stats(k);
    console.log(
      [
        name,
        k,
        `${clears}/${group.length} (${((100 * clears) / group.length).toFixed(1)}%)`,
        stat.n,
        stat.confirmations,
        stat.pauses.toFixed(3),
        stat.commands,
        stat.uses.toFixed(3),
        (100 * (1 - stat.pauses / all.pauses)).toFixed(1) + '%',
        pairedWins(flags(k), flags('逐轮')),
      ].join(' | '),
    );
  }
}
console.log(`三次号令 · 种子起点 ${offset} · 每流派 × 英雄 ${samples} 个种子 · 配对 ${rows.length} 局`);
console.log('有合法技能时按同一轮预演评分。遇险停包含首轮、特殊意图、我方即将阵亡。');
console.log('确认轮含选择等待的轮次，场均含首领重试。末列为相对逐轮的通关率差（百分点）及各自独赢数。');
console.log('分组 | 模式 | 通关 | 场数 | 确认轮数 | 场均确认 | 号令数 | 场均号令 | 少确认 | 通关差');
report('全部', rows);
for (const [i, hero] of heroes.entries())
  report(
    hero.name,
    rows.filter((r) => r.hero === i),
  );
console.log('关卡（含首领重试） | ' + modes.map((k) => k + '胜/场数/均确认/均号令').join(' | '));
for (const [stage, encounter] of encounters.entries()) {
  const cells = modes.map((k) => {
    const fights = rows.flatMap((r) => r.results[k].fights).filter((f) => f.stage === stage);
    const stat = numbers(fights);
    return [fights.filter((f) => f.win).length, stat.n, stat.pauses.toFixed(2), stat.uses.toFixed(2)].join('/');
  });
  console.log([encounter.name, ...cells].join(' | '));
}
