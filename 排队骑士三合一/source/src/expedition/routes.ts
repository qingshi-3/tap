import { eligibleCore, specialist, enabler } from './regions';
// 第二幕成长方向与终幕可用的转型。独立种子，不改旅程随机流。
import { CARDS } from '../core/v2/cards';
import { mulberry } from '../core/v2/teams';
import { maxHandSize, canAddToTeam } from '../core/v2/run';
import type { Drill } from '../core/v2/types';
import type { Campaign } from './rules';
import { drillFit, packSources } from './drills';

export const routePicks: Record<Drill, string[]> = {
  ward: ['beetle', 'squire', 'drake', 'templar', 'sunriser'],
  relay: ['squire', 'recruit', 'seeker', 'whistler', 'lion'],
  rush: ['fox', 'fanblade', 'panda', 'stepper', 'stormkage'],
  feast: ['gloomchaser', 'nightsorrow', 'shadowdancer', 'bloodmoon', 'crawler'],
  pack: ['snowchaser', 'crawler', 'fenrir', 'voice', 'daemongate'],
};
const next: Record<Drill, string[]> = {
  ward: ['drake', 'vanguard', 'sunriser', 'bonechill'],
  relay: ['seeker', 'lion', 'maiden', 'fourwinds'],
  rush: ['stormkage', 'monk', 'phantom', 'fanblade'],
  feast: ['shadowdancer', 'bloodmoon', 'ninemoons', 'nightsorrow'],
  pack: ['fenrir', 'gravity', 'daemongate'],
};

export function routeHire(c: Campaign, id: Drill, late = false) {
  const r = c.run;
  const owned = [...r.team, ...r.hand].map((u) => u.id);
  if (late && c.edition === 35 && c.drill?.rank) {
    const partner = specialist(c, id);
    if (!owned.includes(partner)) return partner;
  }
  const rng = mulberry(
    (r.seed ^ (late ? 0x97b27 : 0x84117) ^ Math.imul(id.charCodeAt(0) + id.charCodeAt(2) * 32, 0x458a23)) >>> 0,
  );
  const ids = (late ? next : routePicks)[id].filter((x) => !owned.includes(x));
  const priority = (x: string) => {
    if (id === 'pack' && !r.team.some((u) => packSources.includes(u.id)) && packSources.includes(x)) return 4;
    if (late && id === 'ward' && !drillFit(c, id) && ['drake', 'bonechill'].includes(x)) return 3;
    if (late && id === 'feast' && x === 'shadowdancer' && !r.team.some((u) => CARDS[u.id].on?.death)) return -1;
    if (id === 'ward' && x === 'vanguard' && owned.includes('beetle')) return 2;
    if (id === 'feast' && x === 'ninemoons' && owned.includes('recruit')) return 2;
    return 0;
  };
  return ids.map((x) => ({ id: x, k: priority(x) + rng() })).sort((a, b) => b.k - a.k)[0]?.id;
}
// 新站首次整备的一格普通商品按战法轮换。锁店、引荐、训练保底、主动刷新优先。
export function routeShelf(c: Campaign) {
  const r = c.run,
    d = c.drill;
  if (
    (c.edition ?? 26) < 34 ||
    c.edition === 36 ||
    !d ||
    !r.act ||
    r.phase !== 'prep' ||
    c.attempt ||
    c.rolls ||
    !r.shop.length ||
    r.shop[0].sold ||
    c.invitationSlot === 0
  )
    return;
  const priority = eligibleCore(c) ?? enabler(c);
  if (priority) {
    r.shop[0].id = priority;
    r.shop[0].route = d.id;
    return;
  }
  const eligible = routePicks[d.id].filter(
    (id) => CARDS[id].tier <= r.tavernTier && ![...r.team, ...r.hand].some((u) => u.id === id && u.lvl === 3),
  );
  const fresh = eligible.filter((id) => !r.shop.slice(1).some((o) => o.id === id));
  const pool = fresh.length ? fresh : eligible;
  if (!pool.length) return;
  const offset = Math.floor(mulberry(r.seed ^ Math.imul(0x982b, r.act))() * pool.length);
  const o = r.shop[0];
  o.id = pool[(offset + r.layer) % pool.length];
  o.route = d.id;
}
export function needsRoute(c: Campaign) {
  return (
    (c.edition ?? 26) >= 34 &&
    c.edition !== 36 &&
    c.run.act === 2 &&
    c.run.layer === -1 &&
    !c.run.currentNodeId &&
    c.run.phase === 'map' &&
    !!c.drill &&
    !c.finalRoute
  );
}
export interface Route {
  drill: Drill;
  unit?: string;
  uid?: number;
}
export function routeOptions(c: Campaign): Route[] {
  const r = c.run;
  if (!c.drill) return [];
  const current = c.drill.id,
    random = mulberry((r.seed ^ 0xa6dc0e) >>> 0);
  const target = r.team
    .filter((u) => u.lvl < 3 && CARDS[u.id].tier <= 3)
    .map((u) => ({ u, k: (routePicks[current].includes(u.id) ? 4 : 0) + u.lvl + random() }))
    .sort((a, b) => b.k - a.k)[0]?.u;
  const other = (Object.keys(next) as Drill[])
    .filter((d) => d !== current)
    .map((d) => ({ drill: d, unit: routeHire(c, d, true), k: drillFit(c, d) + random() }))
    .map((o) => ({
      ...o,
      unit: o.unit && (r.hand.length < maxHandSize(r) || canAddToTeam(r, o.unit)) ? o.unit : undefined,
    }))
    .sort((a, b) => b.k - a.k);
  const options: Route[] = [{ drill: current, unit: target?.id, uid: target?.uid }];
  if (other.length) options.push(other[0]);
  if (other.length > 1) options.push(other[1 + Math.floor(random() * (other.length - 1))]);
  return options;
}
export const recruitStars = (id: string) =>
  CARDS[id].tier <= 2 || (CARDS[id].tier === 3 && CARDS[id].obstacle) ? 3 : 2;
// 把确实练满的战法转成三阶专长队员。四阶保留继续养成的空间。
export function routeStars(c: Campaign, id: string, d: Drill) {
  return c.edition === 35 && c.drill?.rank === 2 && specialist(c, d) === id && CARDS[id].tier === 3
    ? 3
    : recruitStars(id);
}
export function takeRoute(c: Campaign, i: number) {
  const option = routeOptions(c)[i],
    r = c.run;
  if (!needsRoute(c) || !Number.isInteger(i) || !option || !c.drill) return false;
  c.finalRoute = option.drill;
  if (i === 0) {
    const target = r.team.find((u) => u.uid === option.uid);
    if (target) {
      target.lvl = target.lvl === 1 ? 2 : 3;
      target.xp = 0;
    } else r.gold += 3;
  } else {
    c.drill.id = option.drill;
    for (const o of r.shop) if (o.route !== option.drill) delete o.route;
    if (!option.unit) {
      r.gold += 3;
      return true;
    }
    const dest = r.hand.length < maxHandSize(r) ? r.hand : r.team;
    dest.push({ id: option.unit, lvl: routeStars(c, option.unit, option.drill), xp: 0, uid: r.nextUid++ });
  }
  return true;
}
