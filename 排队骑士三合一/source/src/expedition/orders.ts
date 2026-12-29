import { step, type Action, type Game } from '../trial/game';

// 同一开局、同一随机流，只推演到下一次指令窗口。旧战报含逐事件快照，不参与结算。
export function roundOutcome(game: Game, action?: Action) {
  const copy: Game = structuredClone({ ...game, s: { ...game.s, log: [] } });
  step(copy, action);
  const { units, lines, result, bossPhase } = copy.s;
  const vitality = (side: 0 | 1) => lines[side].reduce((total, uid) => total + units[uid].hp + units[uid].shield, 0);
  const fallen = new Set(game.s.lines[0].filter((uid) => units[uid].dead));
  const attack = lines[0].reduce((sum, uid) => sum + units[uid].atk, 0);
  const specialty = copy.s.log.some((e) => e.t === 'specialty');
  return { ally: vitality(0), enemy: vitality(1), result, fallen, bossPhase, specialty, attack };
}
export type RoundOutcome = ReturnType<typeof roundOutcome>;

export function compareOrder(game: Game, action: Action, wait: RoundOutcome) {
  const next = roundOutcome(game, action);
  const ally = next.ally - wait.ally;
  const enemy = next.enemy - wait.enemy;
  // 只统计本轮开始时在场的队员，铁桩、召唤物以及障碍物不计为“救人”。
  let saved = 0,
    lost = 0;
  for (const uid of game.s.lines[0]) {
    const u = game.s.units[uid];
    if (u.token || u.obstacle) continue;
    if (wait.fallen.has(uid) && !next.fallen.has(uid)) saved++;
    if (!wait.fallen.has(uid) && next.fallen.has(uid)) lost++;
  }
  const result = next.result;
  function describe() {
    if (result) return { win: '本轮胜', lose: '本轮败', draw: '本轮平' }[result];
    if (next.bossPhase === 2 && game.s.bossPhase !== 2) return '转阶段';
    if (saved && lost) return '救' + saved + '失' + lost;
    if (saved) return '救' + saved + '人';
    if (lost) return '失' + lost + '人';
    if (next.fallen.has(action.target)) return '阵亡';
    if (next.specialty) return '专长';
    if (game.hero === 2 && next.attack !== wait.attack) {
      const diff = next.attack - wait.attack;
      return '攻' + (diff > 0 ? '+' : '') + diff;
    }
    return '';
  }
  return { ally, enemy, note: describe(), result };
}
