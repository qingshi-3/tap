import { CARDS } from '../core/v2/cards';
import { forecast, step, type Game } from '../trial/game';

// 只看按下两次「等待」内的第一招。实际走一遍战斗，包含吞噬、死亡补位、援护、插队和放逐归队。
export function firstThreat(game: Game) {
  if (!game.s.forks || !game.cycle?.some(Boolean) || game.s.result) return;
  const g = structuredClone(game);
  for (let i = 0; i < 2 && !g.s.result; i++) {
    const next = forecast(g);
    const begin = g.s.log.length;
    step(g);
    if (!next) continue;
    const event = g.s.log.slice(begin).find((e) => e.t === 'intent');
    if (!event) continue;
    const units = (event.targets as number[]).map(
      (uid) => event.snap.lines[next.aim === 'self' ? 1 : 0].find((u) => u.uid === uid)!,
    );
    const names = units.map((u) => CARDS[u.id].name);
    const target = names.length === 2 && units[0].uid === units[1].uid ? names[0] + '×2' : names.join('、');
    const effect =
      next.effect === 'brace'
        ? '格挡 +' + next.power
        : next.effect === 'burn'
          ? '灼烧 ' + next.power
          : '攻击 ' + next.power;
    return {
      round: event.round,
      move: next,
      units,
      target,
      text: `若不下令，第${event.round}轮${next.name} → ${target}（${effect}）`,
    };
  }
}
