// pnpm exec vite-node scripts/expedition-mixes.ts -- 180 179000
import { mulberry } from '../src/core/v2/teams';
import { recommended } from '../src/expedition/rules';
import { mixLabel, mixes } from '../src/expedition/mix';
import { runOne } from './expedition-run';
const [count = 180, start = 179000, onlyEdition = 0, onlyPivot = -1] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--')
  .map(Number);
for (const [edition, build] of [
  [31, 'aware'],
  [31, 'pivot'],
  [32, 'aware'],
  [32, 'pivot'],
] as const) {
  if ((onlyEdition && edition !== onlyEdition) || (onlyPivot !== -1 && Number(build === 'pivot') !== onlyPivot))
    continue;
  let wins = 0,
    offered = 0,
    picked = 0,
    fielded = 0,
    carried = 0,
    any = 0;
  const funnel: Record<string, number[]> = {};
  const pairs: Record<string, number> = {},
    routes: Record<string, number> = {};
  for (let i = start; i < start + count; i++)
    for (let hero = 0; hero < 3; hero++) {
      const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
      const rosters: number[][] = [];
      const j = runOne(seed, hero, {
        ...recommended,
        onField: (_, uids) => rosters.push(uids),
        edition,
        build,
        relicBuild: 'aware',
        arrange: 'feast',
        control: 'read',
        path: 'mixed',
        diff: 'normal',
      });
      wins += +j.win;
      const picks = j.shops.filter((v) => v.cross?.length);
      offered += +(picks.length > 0);
      const selected = picks.filter((v) => v.cross!.includes(v.invited));
      picked += +(selected.length > 0);
      const first = j.fights.find((f) => !f.act && f.kind === 'boss' && f.win);
      const original = first ? rosters[j.fights.indexOf(first)] : [];
      const together = mixes.filter((m) =>
        j.fights.some((f) => f.act > 0 && [...m.partners, m.hire].every((id) => f.ids.includes(id))),
      );
      any += +(together.length > 0);
      for (const label of new Set(together.map((m) => mixLabel(m).split(' × ').sort().join(' × '))))
        pairs[label] = (pairs[label] ?? 0) + 1;
      for (const m of together) routes[m.name] = (routes[m.name] ?? 0) + 1;
      // 用购买时的唯一编号追踪引荐新人，排除卖出重买、同名换人和购买前的战斗。
      const fields = (m: (typeof mixes)[number]) =>
        j.fights.filter(
          (f, i) =>
            f.act > 0 &&
            m.partners.every((id) => f.ids.includes(id)) &&
            selected.some(
              (v) =>
                v.invited === m.hire &&
                j.shops.some(
                  (x) => x.act === v.act && x.invited === m.hire && x.hireUid && rosters[i].includes(x.hireUid),
                ),
            ),
        );
      const used = together.filter((m) => fields(m).length);
      for (const m of mixes) {
        const totals = (funnel[m.name] ??= [0, 0, 0, 0, 0]);
        const offer = picks.filter((v) => v.cross?.includes(m.hire));
        if (!offer.length) continue;
        totals[0]++;
        if (!offer.some((v) => v.invited === m.hire)) continue;
        totals[1]++;
        if (!j.shops.some((x) => x.hired && x.invited === m.hire && offer.some((v) => v.act === x.act))) continue;
        totals[2]++;
        if (used.includes(m)) totals[3]++;
        if (
          fields(m).some((f) =>
            m.order.every(
              (id, i) => f.ids.indexOf(id) >= 0 && (!i || f.ids.indexOf(m.order[i - 1]) + 1 === f.ids.indexOf(id)),
            ),
          )
        )
          totals[4]++;
      }
      fielded += +(used.length > 0);
      carried += +used.some(
        (m) =>
          first &&
          !first.ids.includes(m.hire) &&
          fields(m).some((f) =>
            m.partners.some(
              (id) => first.ids.includes(id) && rosters[j.fights.indexOf(f)].includes(original[first.ids.indexOf(id)]),
            ),
          ),
      );
    }
  console.log(
    JSON.stringify({
      edition,
      build,
      count: count * 3,
      start,
      wins,
      offered,
      picked,
      fielded,
      carried,
      any,
      pairs,
      routes,
      funnel,
    }),
  );
}
