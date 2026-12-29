import { step, actions } from '../src/trial/game';
import { battle, launch, type Campaign } from '../src/expedition/rules';
import { retryHint } from '../src/expedition/retry';
import { checkpoints } from './expedition-fixtures';
import { moveTeamUnit } from '../src/core/v2/run';

function check(ok: unknown, note: string) {
  if (!ok) throw Error(note);
}
const original = checkpoints().boss2.c;
function swap(start: Campaign, i: number) {
  const next = structuredClone(start);
  check(moveTeamUnit(next.run, i, i + 1), '相邻换位失败');
  return next;
}
const reversed = swap(original, 1);
// 这支队伍有四张不同的牌，按牌名下令，独立验证换位后作用的仍是原本的队员。
function duel(start: Campaign, supply: boolean, target?: string, round = 2, skill = 1) {
  const c = structuredClone(start);
  const g = battle(c, launch(c, supply));
  while (!g.s.result) {
    const action =
      g.s.round === round ? actions(g).find((a) => a.skill === skill && g.s.units[a.target].id === target) : undefined;
    step(g, action);
  }
  return { c, g };
}
function review({ c, g }: ReturnType<typeof duel>, supply?: boolean) {
  const saved = JSON.stringify([c, g]);
  const hint = retryHint(c, g, supply);
  check(saved === JSON.stringify([c, g]), '复盘修改了战斗或局内进度');
  return hint;
}
for (const target of [undefined, 'ninemoons']) {
  const trial = duel(reversed, true, target);
  check(trial.g.s.result === 'lose' && trial.g.s.stats.heroActions === Number(!!target), '13086 换位败例');
  check(review(trial, true).includes('九月收割者能吞噬单格队友'), '提示可尝试的吞噬配合');
  check(review(JSON.parse(JSON.stringify(trial)), true) === review(trial, true), '刷新后线索不变');
  check(review(trial).startsWith('上场') && review(trial, false).startsWith('上场'), '支援状态未知或不匹配');
  const winner = duel(original, true, target);
  check(winner.g.s.result === 'win' && review(winner, true) === '', '胜利时不提示换位');
}

// 按原站位燃血的目标，换位后若已在开战被吞，原号令就失效。
const manual = duel(reversed, true, 'bloodmoon', 0, 0);
check(manual.g.s.stats.heroActions === 1 && !review(manual, true).includes('吞噬单格'), '失效号令不得改换目标');

function permutations<T>(arr: T[]): T[][] {
  if (!arr.length) return [[]];
  return arr.flatMap((u, i) => permutations(arr.filter((_, j) => i !== j)).map((rest) => [u, ...rest]));
}
let switched = 0;
let fallback = 0;
for (const team of permutations(original.run.team)) {
  const start = { ...original, run: { ...original.run, team } };
  for (const supply of [true, false])
    for (const target of [undefined, 'ninemoons']) {
      const trial = duel(start, supply, target);
      if (trial.g.s.result === 'win' || (target && trial.g.s.stats.heroActions !== 1)) continue;
      const possible = team.slice(1).some((_, i) => {
        const { g } = duel(swap(start, i), supply, target);
        return g.s.result === 'win' && g.s.stats.heroActions === trial.g.s.stats.heroActions;
      });
      const hint = review(trial, supply);
      check(hint.startsWith(possible ? '换位线索' : '上场'), '核对实际重排结果 ' + hint);
      if (possible) switched++;
      else fallback++;
    }
}
check(switched && fallback, '须包含重排获胜和原样复盘两种情况');
console.log('13086 全部 24 种站位 · 同号令换位翻盘', switched, '· 仅战报', fallback);
