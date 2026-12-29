import { actions, forecast, step, type Action, type Game } from '../trial/game';

// 仅自动执行「等一轮」。与敌招预览一样，推演副本只保留本轮日志，判断首领实际发动的招式。
export function keyRound(g: Game, legal: Action[] = actions(g)) {
  if (!legal.length) return null;
  const { s } = g;
  if (!s.round) return '开战';
  if (forecast(g)) return '敌招';
  if (g.hero === 1 && legal.some((a) => a.skill === 1)) return '可爆破';
  const copy: Game = structuredClone({ ...g, s: { ...s, log: [] } });
  step(copy);
  const { units, log, result } = copy.s;
  if (result === 'lose' || result === 'draw' || s.lines[0].some((uid) => units[uid].dead)) return '危急';
  for (const e of log) {
    if (e.t === 'phase2') return '变身';
    if (e.t === 'intent') return '敌招';
    if (e.t === 'stun' && units[Number(e.uid)]?.side === 0) return '冰冻';
    if (units[Number(e.src)]?.side !== 1) continue;
    if (e.t === 'cast') return '施法';
    if (e.t === 'attack' && e.label === 'combo') return '连击';
  }
  return null;
}
