import { actions, step, type Action, type Game } from './game';

// 从指定回合起，仅改变当前选择，余下回合完全自动。不猜测玩家之后的操作。
export function finish(g: Game, order?: Action) {
  const c = structuredClone(g);
  if (order) step(c, order);
  while (!c.s.result) step(c);
  return c.s;
}

export type Review = { index: number; kind: 'turn' | 'retry' | 'wait' };

export function review(past: Game[], end: Game, practice: boolean): Review | undefined {
  const won = end.s.result === 'win';
  if (!won && !practice) return;
  for (let index = past.length - 1; index >= 0; index--) {
    const before = past[index];
    const after = past[index + 1] ?? end;
    const acted = after.s.stats.heroActions > before.s.stats.heroActions;
    if (won) {
      if (acted && finish(before).result !== 'win' && finish(after).result === 'win') {
        return { index, kind: 'turn' };
      }
    } else {
      if (acted && finish(before).result === 'win') return { index, kind: 'wait' };
      if (actions(before).some((a) => finish(before, a).result === 'win')) return { index, kind: 'retry' };
    }
  }
}
