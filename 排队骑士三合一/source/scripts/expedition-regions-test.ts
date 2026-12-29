import { CARDS } from '../src/core/v2/cards';
import { advance } from '../src/core/v2/engine';
import { selectableNodeIds } from '../src/core/v2/run';
import type { Drill } from '../src/core/v2/types';
import { acquire, battle, enter, launch, refresh, startExpedition } from '../src/expedition/rules';
import {
  coreOffer,
  regionIndex,
  region,
  specialists,
  specialist,
  localStock,
  enabler,
} from '../src/expedition/regions';
import { routeOptions, routeShelf, takeRoute, routeStars } from '../src/expedition/routes';
import { drillOffers } from '../src/expedition/drills';
import { decodeSession } from '../src/expedition/session';
import { battleReport } from '../src/ui/expeditionBattleLog';
import { checkpoints } from './expedition-fixtures';
function check(ok: unknown, label: string): asserts ok {
  if (!ok) throw Error(label);
}
const points = checkpoints();
const fresh = startExpedition(410, 0);
check(fresh.edition === 36, '新版新局');
const intro = structuredClone(points.map1.c);
intro.edition = 35;
const areas = new Set<number>(),
  choices = new Set<string>();
for (let seed = 1; seed <= 100; seed++) {
  intro.run.seed = seed;
  const old = JSON.stringify(intro),
    picks = drillOffers(intro);
  check(new Set(picks).size === 3 && JSON.stringify(intro) === old, '抽战法污染');
  const copy = decodeSession(JSON.stringify({ version: 1, c: intro }))!.c;
  check(drillOffers(copy).join() === picks.join() && regionIndex(copy) === regionIndex(intro), '读档重抽');
  areas.add(regionIndex(copy));
  choices.add(picks.join());
  const a = region(copy),
    r = copy.run;
  r.shop = a.away.map((id) => ({ id, price: 2 }));
  const step = r.rngStep;
  localStock(copy);
  check(
    r.shop.every((o, i) => !a.away.includes(o.id) && o.price === 2 && CARDS[o.id].tier === CARDS[a.away[i]].tier) &&
      step === r.rngStep,
    '本地货架档次或价格',
  );
}
check(areas.size === 4 && choices.size >= 6, '地区或选择空间过窄');
const port = structuredClone(intro);
while (regionIndex(port) !== 2) port.run.seed++;
const oldPort = structuredClone(port);
oldPort.edition = 34;
for (const c of [port, oldPort]) {
  c.drill = { id: 'ward', rank: 0 };
  enter(c, [...selectableNodeIds(c.run)][0]);
}
check(
  port.run.xp === oldPort.run.xp + 1 && port.run.freeRefreshes === oldPort.run.freeRefreshes + 1,
  '月港每幕首次战斗补给',
);
function sample(seed: number, drill: Drill, ids: string[], edition: 34 | 35 = 35) {
  const c = startExpedition(410, 0),
    r = c.run;
  c.edition = edition;
  enter(c, [...selectableNodeIds(r)][0]);
  r.seed = seed;
  r.act = 1;
  r.gold = 15;
  r.tavernTier = 5;
  r.hand = [];
  r.nextUid = 20;
  r.team = ids.map((id, i) => ({ id, uid: i + 1, lvl: 2, xp: 0 }));
  c.drill = { id: drill, rank: 2 };
  return c;
}
function seedFor(d: Drill, id: string) {
  for (let i = 1; i < 1000; i++) {
    intro.run.seed = i;
    if (specialist(intro, d) === id) return i;
  }
  throw Error('无法获得 ' + id);
}
const lines: Record<Drill, string[]> = {
  ward: ['squire', 'recruit'],
  relay: ['squire', 'recruit'],
  feast: ['ninemoons', 'recruit', 'fox'],
  pack: ['snowchaser', 'fox'],
  rush: ['bloodmoon', 'fox'],
};
let tested = 0;
for (const d of Object.keys(lines) as Drill[]) {
  for (const id of specialists[d].ids) {
    const seed = seedFor(d, id);
    const a = sample(seed, d, ['stepper']);
    routeShelf(a);
    check(a.run.shop[0].id === id && coreOffer(a, 0), id + ' 专长推荐');
    const reroll = structuredClone(a);
    check(refresh(reroll) && !coreOffer(reroll, 0), '刷新优惠失效');
    check(acquire(a, 0, []) && a.run.team.some((u) => u.id === id && u.lvl === 2), '二星入队');
    for (const edition of [34, 35] as const) {
      const c = sample(seed, d, [...lines[d], id], edition);
      const l = launch(c);
      l.foe = [{ id: 'exp_centurion', scale: 38, atkScale: 1 }];
      const g = battle(c, l);
      for (let i = 0; i < 50 && !g.s.result; i++) advance(g.s);
      const procs = g.s.log.filter((e) => e.t === 'specialty');
      check(g.s.result && procs.length === Number(edition === 35), d + ' ' + id + ' 首次发动与版本兼容');
      check(decodeSession(JSON.stringify({ version: 1, c, game: g })), id + ' 战斗读档');
      if (edition === 35) {
        check(
          g.s.units[Number(procs[0].src)].id === id && battleReport(g).some((e) => e.text.includes('专长')),
          id + ' 专长归因',
        );
        g.s.coreId = 'recruit';
        check(!decodeSession(JSON.stringify({ version: 1, c, game: g })), id + ' 非法专长');
      }
    }
    tested++;
  }
}
const full = sample(seedFor('ward', 'vanguard'), 'ward', ['beetle', 'squire', 'drake', 'templar', 'sunriser']);
full.run.team.forEach((u) => (u.lvl = 3));
routeShelf(full);
check(coreOffer(full, 0), '普通推荐已满星时专长仍出现');
for (const [d, id] of [
  ['pack', 'voice'],
  ['feast', 'daemongate'],
  ['ward', 'sunriser'],
] as const) {
  const c = sample(seedFor(d, id), d, ['seeker', 'lion', id]);
  c.run.team.forEach((u) => (u.lvl = 1));
  const needed = enabler(c);
  routeShelf(c);
  check(needed && c.run.shop[0].id === needed && !coreOffer(c, 0), '补充战法来源 ' + id);
}
for (const i of [1, 2]) {
  const c = structuredClone(points.map2.c);
  c.edition = 35;
  c.drill = { id: 'rush', rank: 2 };
  c.run.hand = [];
  c.run.team = [{ id: 'fox', lvl: 2, xp: 0, uid: 1 }];
  c.run.nextUid = 2;
  const offer = routeOptions(c)[i];
  check(offer.unit === specialist(c, offer.drill) && takeRoute(c, i) && !takeRoute(c, i), '转型只领取一次');
  check(c.run.hand[0].lvl === routeStars(c, offer.unit, offer.drill) && c.drill.rank === 2, '专长星级与继承');
}
console.log('V3.5 四地区、货架、转型、战法专长、旧局与战报通过，共 ' + tested + ' 名专长队员');
