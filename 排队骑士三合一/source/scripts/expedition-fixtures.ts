import { currentNode, leaveTavernNode, selectableNodeIds } from '../src/core/v2/run';
import { begin, recommended, enter, grow } from '../src/expedition/rules';
import { decodeSession, finishFight, newSession, startFight, type ExpeditionSession } from '../src/expedition/session';
import { actions, step } from '../src/trial/game';
import { prepare, reward, chooseNode } from './expedition-bot';
import { readRound } from './trial-policy';

export function restore(s: ExpeditionSession) {
  const decoded = decodeSession(JSON.stringify(s));
  if (!decoded) throw Error('无法恢复 ' + s.c.run.phase);
  return decoded;
}

// 从同一开局操作至终幕，经过真实的购物、奖励与战斗。保留整段日志验证断点。
export function checkpoints() {
  // 13086 固定回放初版开局，同时覆盖 v2.6 旧档的兼容路径。
  const { market, pace, economy, crown } = recommended;
  let session: ExpeditionSession = {
    version: 1,
    c: { ...begin(3462927724, 2, market, pace, 'normal', economy), crown },
  };
  const points: Record<string, ExpeditionSession> = {};
  let nodes = 0;
  for (let i = 0; i < 150; i++) {
    session = restore(session);
    const { c } = session;
    const r = c.run;
    const node = currentNode(r);
    if (r.phase === 'map') {
      if (r.layer === -1) points['map' + r.act] = restore(session);
      enter(c, chooseNode(c, 'mixed'));
      nodes++;
    } else if (r.phase === 'reward') {
      points['reward-' + r.rewardQueue[0].kind] ??= restore(session);
      if (node?.kind === 'boss') points['rewardBoss' + r.act] ??= restore(session);
      reward(c, 'aware');
    } else if (r.phase === 'prep') {
      prepare(c, 'aware', 'feast');
      if (r.tavernMode) {
        points.tavern ??= restore(session);
        leaveTavernNode(r);
        continue;
      }
      if (node!.kind === 'boss') {
        points['boss' + r.act] = restore(session);
        if (r.act === 2) {
          if (nodes !== 21) throw Error('地图路径偏移');
          return points;
        }
      }
      startFight(session, node!.kind === 'boss' && (r.act > 0 || r.lives < 3));
      while (!session.game!.s.result) {
        session = restore(session);
        const g = session.game!;
        const options = actions(g);
        step(g, options.length ? readRound(g, options, false) : undefined);
      }
      session = restore(session);
      finishFight(session);
    } else throw Error('未抵达终幕 ' + r.phase);
  }
  throw Error('远征超时');
}

export function mentor() {
  const s = newSession(419, 0, 0);
  const r = s.c.run;
  enter(s.c, [...selectableNodeIds(r)][0]);
  r.team[0].xp = 1;
  r.xp = 2;
  if (!grow(s.c, r.team[0].uid, 'xp')) throw Error('训练失败');
  return restore(s);
}
