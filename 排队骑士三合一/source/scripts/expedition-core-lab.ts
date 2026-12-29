// pnpm exec vite-node scripts/expedition-core-lab.ts -- 34 120 613000 aware stay swap
// 同一地图三位英雄。只统计抵达第三幕的最后一次首次挑战，按压制后的出战队员计。
// swap 是末幕机甲首战的同位替代试验，保留星级、站位和其余阵容，不修改旅程。
import { CARDS } from '../src/core/v2/cards';
import { currentNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { chooseDrill, drillOffers } from '../src/expedition/drills';
import { region, regions } from '../src/expedition/regions';
import { quality, type Build } from './expedition-bot';
import { runBattle, runOne } from './expedition-run';
const [edition = '34', n = '120', start = '613000', mode = 'aware', finale = 'stay', audit = 'none', choice = 'fit'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['34', '35'].includes(edition) ||
  !Number.isSafeInteger(+n) ||
  +n <= 0 ||
  !Number.isSafeInteger(+start) ||
  !['aware', 'stats', 'discount', 'combo', 'omit'].includes(mode) ||
  !['stay', 'switch', 'wild'].includes(finale) ||
  !['none', 'swap'].includes(audit) ||
  !['fit', 'uniform'].includes(choice)
)
  throw Error('版本 地图数 起点 aware/stats/discount/combo/omit stay/switch/wild [none/swap] [fit/uniform]');
const old = ['windblade', 'icegolem', 'ninemoons', 'bloodmoon'];
const build: Build =
  mode === 'stats' || mode === 'combo'
    ? mode
    : mode === 'aware'
      ? 'aware'
      : { core: old, weight: mode === 'discount' ? -2 : -15 };
const control = 'read';
type Counts = Record<string, number>;
const inc = (a: Counts, k: string, qty = 1) => {
  a[k] = (a[k] ?? 0) + qty;
};
const summaries: Record<
  string,
  {
    copies: Counts;
    invited: Counts;
    fromInvite: Counts;
    count: Counts;
    appear: Counts;
    atThree: Counts;
    buy: Counts;
    top: Counts;
  }
> = {};
function add(
  key: string,
  team: string[],
  levels: number[],
  buy: string[],
  win: boolean,
  reachedBoss: boolean,
  invitations: string[],
  hired: string[],
) {
  const {
    count,
    copies,
    invited,
    fromInvite,
    appear,
    atThree,
    buy: shop,
    top,
  } = (summaries[key] ??= {
    copies: {},
    invited: {},
    fromInvite: {},
    count: {},
    appear: {},
    atThree: {},
    buy: {},
    top: {},
  });
  const generic = team.filter((x) => old.includes(x));
  inc(count, 'teams');
  inc(count, 'won', +win);
  inc(count, 'boss', +reachedBoss);
  inc(count, 'units', team.length);
  inc(count, 'oldUnits', generic.length);
  inc(count, 'atLeastTwo', +(generic.length >= 2));
  inc(count, 'atLeastThree', +(generic.length >= 3));
  for (const id of team) inc(copies, id);
  for (const id of new Set(invitations)) inc(invited, id);
  for (const id of hired) inc(fromInvite, id);
  for (const id of new Set(team)) inc(appear, id);
  for (const id of new Set(team.filter((_, i) => levels[i] === 3))) inc(atThree, id);
  for (const id of new Set(buy)) inc(shop, id);
  for (const id of new Set(team.filter((x) => CARDS[x].tier >= 3))) inc(top, id);
}
const swaps: Record<string, Counts> = {};
function swap(a: Campaign, won: boolean, ids: string[]) {
  const l = launch(a, true);
  const actual = runBattle(battle(a, structuredClone(l)), control);
  if (actual.win !== won || l.mine.map((u) => u.id).join() !== ids.join()) throw Error('对照复演不一致');
  for (const [i, unit] of l.mine.entries()) {
    if (!old.includes(unit.id)) continue;
    const choices = Object.values(CARDS).filter(
      (d) =>
        d.tier === CARDS[unit.id].tier &&
        !d.boss &&
        !d.obstacle &&
        !d.size &&
        d.faction !== 'enemy' &&
        !old.includes(d.id) &&
        !ids.includes(d.id),
    );
    const counts = (swaps[unit.id] ??= {});
    inc(counts, 'original');
    inc(counts, 'originalWin', +won);
    let wonOthers = 0;
    for (const d of choices) {
      const other = structuredClone(l);
      other.mine[i].id = d.id;
      const replay = runBattle(battle(a, other), control);
      wonOthers += +replay.win;
      inc(counts, 'trials');
      inc(counts, 'winToLoss', +(won && !replay.win));
      inc(counts, 'lossToWin', +(!won && replay.win));
    }
    if (!choices.length) throw Error('没有可替换队员');
    inc(counts, 'meanWins', wonOthers / choices.length);
    inc(counts, 'allOthersLose', +(won && !wonOthers));
    inc(counts, 'anyOtherSaves', +(!won && wonOthers > 0));
  }
}
let wins = 0;
for (let i = +start; i < +start + +n; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let h = 0; h < 3; h++) {
    let endUids: number[] = [];
    let firstTry = false;
    let area = '';
    let drill = '',
      sample: Campaign | undefined;
    const r = runOne(seed, h, {
      ...recommended,
      edition: +edition as Campaign['edition'],
      build,
      relicBuild: 'aware',
      arrange: 'feast',
      control,
      path: 'mixed',
      diff: 'normal',
      // 对照组仅在三项有效候选中均匀选择，独立随机流不改变战斗和商店随机性。
      doctrine:
        choice === 'uniform'
          ? (c) => {
              const options = drillOffers(c);
              if (
                !chooseDrill(
                  c,
                  options[Math.floor(mulberry(seed ^ 0x21fa5 ^ Math.imul(h + 1, 0x39e43))() * options.length)],
                )
              )
                throw Error('战法选择失败');
            }
          : undefined,
      finale() {
        return finale === 'stay' ? 0 : finale === 'switch' ? 1 : 2;
      },
      onField(_, uids) {
        if (firstTry) endUids = uids;
      },
      beforeLaunch(c) {
        firstTry = c.run.act === 2 && !c.attempt;
        if (!firstTry) return;
        drill = c.drill!.id;
        area = region(c).name;
        if (audit === 'swap' && currentNode(c.run)?.kind === 'boss') sample = structuredClone(c);
      },
    });
    wins += +r.win;
    const end = r.fights.filter((f) => f.act === 2 && !f.retry).at(-1);
    if (!end) continue;
    const buys = r.shops.flatMap((v) => v.bought);
    const invited = r.shops.flatMap((v) => v.choices);
    const recruits = new Set(r.shops.map((v) => v.hireUid));
    const hired = end.ids.filter((_, i) => recruits.has(endUids[i]));
    for (const key of ['all', drill, area])
      add(key, end.ids, end.levels, buys, r.win, end.kind === 'boss', invited, hired);
    if (sample) swap(sample, end.win, end.ids);
  }
}
function rank(a: Counts) {
  return Object.fromEntries(Object.entries(a).sort((a, b) => b[1] - a[1]));
}
const result = Object.fromEntries(
  Object.entries(summaries).map(([k, v]) => {
    const copies = rank(v.copies);
    const popular = rank(v.appear),
      best = Object.keys(copies).slice(0, 4);
    return [
      k,
      {
        ...v,
        count: {
          ...v.count,
          bestFourAppearances: best.reduce((s, x) => s + copies[x], 0),
          hhi: Object.values(copies).reduce((s, n) => s + (n / v.count.units) ** 2, 0),
        },
        copies,
        invited: rank(v.invited),
        fromInvite: rank(v.fromInvite),
        appear: popular,
        top: rank(v.top),
        atThree: rank(v.atThree),
        buy: rank(v.buy),
      },
    ];
  }),
);
console.log(
  JSON.stringify(
    {
      edition,
      n,
      start,
      mode,
      finale,
      audit,
      choice,
      wins,
      result,
      // V34 使用同一地图在 V35 的地区，仅作分层。每张旧牌在正常入池及缺货地区分别计算出场率。
      availability: Object.fromEntries(
        old.map((id) => [
          id,
          Object.fromEntries(
            [true, false].map((away) => {
              let n = 0,
                appear = 0;
              for (const x of regions) {
                const row = result[x.name];
                if (row && x.away.includes(id) === away) {
                  n += summaries[x.name].count.teams;
                  appear += row.appear[id] ?? 0;
                }
              }
              return [away ? 'away' : 'local', { n, appear }];
            }),
          ),
        ]),
      ),
      swaps,
      baseQuality: rank(
        Object.fromEntries(
          Object.values(CARDS)
            .filter((d) => !d.boss && d.faction !== 'enemy' && d.tier >= 3)
            .map((d) => [d.id, quality(d.id, [], build) / (d.size ?? 1)]),
        ),
      ),
    },
    null,
    2,
  ),
);
