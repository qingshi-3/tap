// 只依赖战前出战名单与结算日志。配齐口径不读取敌招、当场胜负或之后的地图。
import plans from './audit-plans.json';
import { CFG } from '../src/core/v2/engine';
import { CARDS } from '../src/core/v2/cards';
import { maxTeamSlots, teamSlotsUsed, benchFromTeam } from '../src/core/v2/run';
import type { Campaign, Launch } from '../src/expedition/rules';
import type { BattleState, LogEntry } from '../src/core/v2/types';
export type Plan = (typeof plans)[number];
export function place(c: Campaign, p: Plan, adapt = false) {
  const r = c.run;
  if (![p.core, p.starter].every((id) => r.team.some((u) => u.id === id))) return;
  const order = [...p.teams.S];
  if (p.id === 'ice') order.splice(0, 2, 'drake', 'snowchaser');
  if (p.id === 'counter' && r.relics.includes('r_compass')) order.splice(0, 3, 'ninemoons', 'recruit', 'squire');
  if (p.id === 'endure' && r.relics.includes('r_compass')) order.splice(0, 2, 'vanguard', 'beetle');
  const score = (id: string) => (order.includes(id) ? order.indexOf(id) : 99);
  r.team.sort((a, b) => score(a.id) - score(b.id));
  if (adapt) {
    const promote = (id: string) => {
      const i = r.team.findIndex((u) => u.id === id);
      if (i >= 0) r.team.unshift(...r.team.splice(i, 1));
    };
    if (p.id === 'ice') promote('seismic');
    if (p.id === 'ambush' || p.id === 'guard') {
      const front = r.team.find(
        (u) =>
          u.id !== p.core &&
          u.id !== p.starter &&
          !CARDS[u.id].obstacle &&
          (p.id !== 'ambush' || CARDS[u.id].size !== 2),
      );
      if (front) promote(front.id);
    }
  }
  if (p.id === 'pack' && teamSlotsUsed(r) === maxTeamSlots(r) && !r.team.some((u) => u.id === 'gravity')) {
    const drop = [...r.team].reverse().find((u) => u.id !== p.core && u.id !== p.starter && CARDS[u.id].size !== 2);
    if (drop) benchFromTeam(r, drop.uid); // 满手牌时保留原阵
  }
}
export function classify(p: Plan, l: Launch) {
  const a = l.mine.map((u) => u.id);
  const pos = (id: string) => a.indexOf(id),
    has = (id: string) => a.includes(id);
  const pair = has(p.core) && has(p.starter);
  const adj = (who: string, other: string, d = 1) =>
    has(who) && has(other) && a[pos(who) + (l.relics.includes('r_compass') && pos(who) % 2 ? -d : d)] === other;
  const free =
    CFG.capacity +
    Number(l.relics.includes('r_drum')) -
    Number(!!l.affixes?.includes('suppressor')) +
    l.mine.reduce((n, u) => n - (CARDS[u.id].size ?? 1) + (u.id === 'gravity' ? (u.lvl === 3 ? 2 : 1) : 0), 0);
  const lvl = (id: string) => l.mine[pos(id)]?.lvl ?? 1;
  const ready = () => {
    switch (p.id) {
      case 'dawn':
        return pos('sunriser') > pos('squire') && (adj('squire', 'templar') || lvl('squire') === 3);
      case 'guard':
        return pos('whistler') > 0 && pos('lion') > 0 && !CARDS[a[0]].obstacle;
      case 'counter':
        return adj('ninemoons', 'recruit') && lvl('recruit') >= 2;
      case 'rotation':
        return a[0] === 'panda' && a[1] === 'fanblade';
      case 'ambush': {
        const before = a.slice(0, pos('seeker')).reduce((n, id) => n + Math.max(1, CARDS[id].size ?? 1), 0);
        return before === 1 || (lvl('seeker') === 3 && before === 2);
      }
      case 'foxfire':
        return a[0] === 'stepper' && a[1] === 'fox';
      case 'legacy':
        return adj('ninemoons', 'bloodmoon') && a[pos('bloodmoon') + 1] === 'juggernaut';
      case 'revival':
        return pos('nightsorrow') < pos('shadowdancer') && pos('daemongate') > pos('nightsorrow');
      case 'harvest':
        return adj('gloomchaser', 'fenrir');
      case 'pack':
        return free > 0;
      case 'ice':
        return free === 0 && has('drake') && pos('drake') < pos('snowchaser');
      case 'endure':
        return adj('vanguard', 'beetle', -1);
      default:
        throw Error(p.id);
    }
  };
  return { pair, ready: pair && ready() };
}
export function fired(p: Plan, s: BattleState, log: LogEntry[]) {
  const id = (uid: unknown) => {
    const u = s.units[Number(uid)];
    return u?.side === 0 ? u.id : '';
  };
  const hit = (t: string, src: string, label: string) =>
    log.some((e) => e.t === t && e.label === label && id(e.src) === src);
  const eat = (source: string, food: string) =>
    log.some((e) => e.t === 'devour' && id(e.src) === source && id(e.uid) === food);
  const swapped = (a: string, b: string) =>
    log.some((e) => e.t === 'move' && e.why === 'swap' && (e.uids as number[]).map(id).join('/') === a + '/' + b);
  switch (p.id) {
    case 'dawn':
      return hit('cast', 'sunriser', '晨曦');
    case 'guard':
      return hit('attack', 'whistler', 'snipe');
    case 'counter':
      return eat('ninemoons', 'recruit') && hit('attack', 'ninemoons', '格挡反击');
    case 'rotation':
      return swapped('panda', 'fanblade') && hit('attack', 'fanblade', 'combo');
    case 'ambush':
      return log.some((e) => e.t === 'move' && e.side === 1 && e.why === 'pull') && hit('attack', 'seeker', 'assist');
    case 'foxfire':
      return swapped('stepper', 'fox') && hit('cast', 'fox', '换位狐火');
    case 'legacy':
      return (
        eat('ninemoons', 'bloodmoon') &&
        log.filter((e) => e.t === 'deathrattle' && id(e.uid) === 'bloodmoon').length >= 2 &&
        log.filter((e) => e.t === 'buff' && id(e.uid) === 'juggernaut' && Number(e.hp) > 0).length >= 2
      );
    case 'revival':
      return hit('cast', 'shadowdancer', '影舞') && log.some((e) => e.t === 'revive' && id(e.uid) === 'nightsorrow');
    case 'harvest':
      return (
        eat('gloomchaser', 'fenrir') &&
        log.some((e) => e.t === 'summon' && id(e.src) === 'fenrir' && id(e.uid) === 'wolf3')
      );
    case 'pack':
      return log.some(
        (e) =>
          e.t === 'summon' &&
          id(e.src) === 'snowchaser' &&
          id(e.uid) === 'wolf1' &&
          log.some((b) => b.t === 'block' && b.uid === e.uid),
      );
    case 'ice':
      return log.some((e) => e.t === 'summonFail' && id(e.src) === 'snowchaser') && hit('cast', 'siren', '冰爆');
    case 'endure':
      return log.some((e) => e.t === 'shield' && e.why === 'frostguard' && id(e.uid) === 'beetle');
    default:
      throw Error(p.id);
  }
}
