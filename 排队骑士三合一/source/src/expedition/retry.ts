import { CARDS } from '../core/v2/cards';
import type { LogEntry } from '../core/v2/types';
import { actions, step, type Game } from '../trial/game';
import { battle, launch, type Campaign, type Launch } from './rules';

const name = (g: Game, uid: unknown) => CARDS[g.s.units[Number(uid)].id].name;

// 没有可验证的换位收益时，只引用本场确实发生过的事。
function recap(g: Game): string {
  const { log, lines, units } = g.s;
  if (g.s.v4) {
    const sealed = log.find((e) => e.t === 'seal');
    if (sealed && Object.values(units).some((u) => u.side === 1 && u.id === 'v4_soul_guard1')) {
      return `${name(g, sealed.uid)}位于起始第 2 格被镇魂首卫封印；移出核心，并在次卫倒下后的号令窗口保住 1 号位`;
    }
    if (
      Object.values(units).some((u) => u.side === 1 && u.id === 'v4_boss_panther') &&
      !g.s.obeliskRebuilt &&
      lines[1].some((uid) => units[uid].id === 'v4_boss_tomb')
    ) {
      return '沙暴古碑未在第 3 轮前拆碎，沙豹首炮满疗古碑并加攻；试试前排补爆发速拆古碑';
    }
    if (Object.values(units).some((u) => u.side === 1 && u.id === 'v4_mech_chassis')) {
      return g.s.bossPhase === 2
        ? '已打入机甲 Prime 二阶段（再战底盘生命 -18%）；留战前支援或顺劈应对双格灼烧横扫'
        : '机甲底盘高甲带格挡并援护邻格；试试补破甲/顺劈或留英雄号令速破 2 个部件';
    }
  }
  const blocked = log.find((e) => e.t === 'relayBlocked');
  if (blocked) return `${name(g, blocked.uid)}因${blocked.reason}错过接力`;
  const failed = log.find((e) => e.t === 'summonFail' && e.side === 0);
  if (failed) return `满队时，${CARDS[String(failed.id)].name}未能入场`;
  const foe = lines[1].map((uid) => units[uid]).find((u) => !u.obstacle);
  if (foe) return `${CARDS[foe.id].name}终场还剩 ${foe.hp} 血`;
  return '双方都失去交锋队员，试试保住队尾';
}

// 用本场启动快照的序号追踪同一名队员，不能按牌名匹配同名队员。
// 号令必须在相同轮次对同一实体合法，召唤物缺少跨阵型的身份，放弃这次推演。
function replay(c: Campaign, l: Launch, order: number[], original: Game, commands: LogEntry[]) {
  const g = battle(c, { ...l, mine: order.map((i) => l.mine[i]) });
  const before = original.s.log[0].snap.lines[0];
  const after = g.s.log[0].snap.lines[0];
  let used = 0;
  while (!g.s.result) {
    const command = commands[used];
    if (command?.round === g.s.round) {
      const originalIndex = before.findIndex((u) => u.uid === command.uid);
      const target = after[order.indexOf(originalIndex)];
      if (!target) return;
      const action = actions(g).find((a) => a.skill === command.skill && a.target === target.uid);
      if (!action) return;
      step(g, action);
      used++;
    } else step(g);
  }
  return used === commands.length ? g : undefined;
}

// 优先解释能在整备看见的连携，再看交锋中的接力，最后才点出一个值得尝试换位的人。
function clue(old: Game, changed: Game, first: number) {
  const eater = changed.s.log.find((e) => e.t === 'devour' && changed.s.units[Number(e.src)].side === 0);
  if (eater && !old.s.log.some((e) => e.t === 'devour' && old.s.units[Number(e.src)].side === 0)) {
    const line = eater.snap.lines[0];
    const reversed = line.findIndex((u) => u.uid === eater.uid) < line.findIndex((u) => u.uid === eater.src);
    const side = reversed ? '罗盘反转后的前邻' : '它的后邻';
    return { rank: 3, text: `${name(changed, eater.src)}能吞噬单格队友，留意${side}` };
  }
  const relay = (g: Game) => g.s.log.find((e) => e.t === 'attack' && e.label === '接力');
  const hit = relay(changed);
  const previous = relay(old);
  if (hit && (!previous || name(old, previous.src) !== name(changed, hit.src))) {
    return { rank: 2, text: `谁带队时，${name(changed, hit.src)}能接力？` };
  }
  if (changed.s.v4) {
    const oldSeal = old.s.log.find((e) => e.t === 'seal');
    const newSeal = changed.s.log.find((e) => e.t === 'seal');
    if (oldSeal && newSeal && name(old, oldSeal.uid) !== name(changed, newSeal.uid)) {
      return { rank: 3, text: `把${name(old, oldSeal.uid)}移出起始第 2 封印格即可翻盘` };
    }
    const newRetreat = changed.s.log.filter((e) => e.t === 'retreatAlive').length;
    const oldRetreat = old.s.log.filter((e) => e.t === 'retreatAlive').length;
    if (newRetreat > oldRetreat) {
      return { rank: 2, text: '调整前排顺位以触发【生还退阵】补位链' };
    }
  }
  const unit = old.s.log[0].snap.lines[0][first];
  return { rank: 1, text: `试试改变${CARDS[unit.id].name}的出场顺序` };
}

/** 结算前调用。只改相邻两人的站位，不预测下一场的随机数，不替玩家挪人。 */
export function retryHint(c: Campaign, g: Game, supply: boolean | undefined): string {
  if (!g.s.result || g.s.result === 'win') return '';
  const fallback = () => '上场 · ' + recap(g);
  if (supply === undefined || c.run.phase !== 'battle' || g.s.log[0]?.t !== 'setup' || c.run.team.length < 2)
    return fallback();
  const copy = structuredClone(c);
  copy.run.phase = 'prep';
  if (supply) copy.run.regroup++;
  const l = launch(copy, supply);
  const commands = g.s.log.filter((e) => e.t === 'command');
  const order = l.mine.map((_, i) => i);
  const baseline = replay(copy, l, order, g, commands);
  if (!baseline || JSON.stringify(baseline.s.log) !== JSON.stringify(g.s.log)) return fallback();

  // 压制可能让巨型休战。只交换连续上阵的前缀，跳过休战位，避免悄悄更换出战名单。
  let best: ReturnType<typeof clue> | undefined;
  for (let i = 0; i + 1 < order.length; i++) {
    const a = l.mine[i],
      b = l.mine[i + 1];
    if (b.id !== c.run.team[i + 1].id) break;
    if (a.id === b.id) continue;
    const swap = [...order];
    [swap[i], swap[i + 1]] = [i + 1, i];
    const changed = replay(copy, l, swap, g, commands);
    if (changed?.s.result !== 'win') continue;
    const option = clue(g, changed, i);
    if (!best || option.rank > best.rank) best = option;
    if (best.rank === 3) break;
  }
  return best ? '换位线索 · ' + best.text : fallback();
}
