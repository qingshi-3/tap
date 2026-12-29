import { mulberry } from '../src/core/v2/teams';
import { currentNode } from '../src/core/v2/run';
import { CARDS } from '../src/core/v2/cards';
import { recommended } from '../src/expedition/rules';
import { runOne, type Config } from './expedition-run';
import type { Route } from './expedition-bot';
import type { DiffId } from '../src/core/v2/run';
const args = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2).filter((v) => v !== '--');
const [variant = 'base', route = 'mixed', n = '100', off = '40000', diff = 'normal', style = 'aware'] = args;
const [opening, adjust, merit] = variant.split('-');
if (
  !['base', 'early', 'front', 'both', 'drill', 'choose', 'live'].includes(opening) ||
  !['risk', 'mixed', 'rest'].includes(route) ||
  !['normal', 'hard', 'nightmare'].includes(diff) ||
  !['stats', 'aware'].includes(style) ||
  !Number.isInteger(+n) ||
  +n < 1 ||
  !Number.isInteger(+off) ||
  +off < 0 ||
  (adjust && !Number.isFinite(+adjust)) ||
  (merit && !['xp', 'gold', 'discount', 'learn', 'pack', 'reserve', 'surplus'].includes(merit))
)
  throw Error('无效对照参数');
const config: Config = {
  ...recommended,
  edition: opening === 'live' ? 27 : undefined,
  path: route as Route,
  diff: diff as DiffId,
  arrange: 'feast',
  build: style === 'stats' ? 'stats' : 'aware',
  control: 'read',
  setup(c) {
    const r = c.run;
    if (['front', 'early', 'both', 'choose'].includes(opening)) r.team[0].xp = 1;
    if (['both', 'choose'].includes(opening)) r.team[1].xp = 1;
    if (adjust)
      for (const node of r.nodes)
        if (node.kind === 'boss')
          for (const e of node.enemy!) {
            e.scale! *= 1 + Number(adjust) / 100;
            e.atkScale! *= 1 + Number(adjust) / 200;
          }
    if (opening === 'early') r.xp = 1;
  },
  entered(c) {
    const r = c.run;
    if (currentNode(r)?.kind === 'boss' && c.eliteWinAct !== r.act) {
      // 带调整参数的 live-0-* 批次在原 1 点经验的基础上比较不同支援。
      if (opening === 'live' && adjust) r.gold -= 3;
      if (merit === 'learn' || merit === 'pack') r.xp++;
      if (merit === 'pack') r.gold++;
      if (merit === 'reserve') r.regroup++;
      if (merit === 'surplus') r.gold += 3;
    }
  },
  afterFight(c, f) {
    const r = c.run;
    if (r.battlesDone === 1) {
      if (['front', 'choose', 'drill'].includes(opening)) r.xp++;
      if (opening === 'drill') for (const u of r.team) if (u.lvl === 1 && !u.xp) u.xp++;
    }
    if (merit && f.kind === 'battle' && f.win && f.layer > 0 && c.eliteWinAct !== f.act) {
      if (merit === 'xp') r.xp++;
      if (merit === 'gold') r.gold += 2;
      if (merit === 'discount') r.upgradeCost = Math.max(0, r.upgradeCost - 2);
    }
    if (f.kind === 'boss' && f.win && f.act === 0 && opening !== 'base' && opening !== 'live') r.xp--;
  },
};
const cases: ReturnType<typeof runOne>[] = [];
for (let i = Number(off); i < Number(off) + Number(n); i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let h = 0; h < 3; h++) cases.push(runOne(seed, h, config));
}
const pct = (v: number, total = cases.length) => Number(((v * 100) / total).toFixed(1));
const count = (f: (x: (typeof cases)[number]) => boolean) => pct(cases.filter(f).length);
const byAct = [0, 1, 2].map((a) => {
  const fights = cases.map((c) => c.fights.find((f) => f.act === a && f.kind === 'boss')).filter((f) => !!f);
  const factions = ['shield', 'blade', 'abyss', 'frost'].map((fac) =>
    pct(fights.filter((f) => f.ids.filter((id) => CARDS[id].faction === fac).length >= 2).length, fights.length),
  );
  return {
    boss: fights.length,
    win: pct(fights.filter((f) => f.win).length, fights.length),
    factions,
    stars: +(
      fights.reduce((s, f) => s + f.levels.reduce((a, b) => a + b, 0) / f.levels.length, 0) / fights.length
    ).toFixed(2),
    hire: count((c) => c.shops.some((s) => s.act === a && s.hired)),
    retain: pct(fights.filter((f) => f.ids.some((id) => id === 'stepper')).length, fights.length),
  };
});
console.log(
  JSON.stringify({
    variant,
    route,
    diff,
    style,
    offset: +off,
    n: cases.length,
    win: count((c) => c.win),
    first: count((c) => !!c.fights[0].relay),
    early: count((c) => c.fights.some((f) => f.act === 0 && f.kind !== 'boss' && !!f.relay)),
    firstAct: count((c) => c.fights.some((f) => f.act === 0 && !!f.relay)),
    high: count((c) => c.fights.some((f) => f.act === 0 && f.kind !== 'boss' && Math.max(...f.levels) >= 2)),
    hero: [0, 1, 2].map((i) => pct(cases.filter((c) => c.hero === i && c.win).length, +n)),
    invites: count((c) => c.shops.some((s) => s.act === 0 && s.choices.length > 0)),
    pair: count((c) => c.shops.some((s) => s.act === 0 && s.pair.length === 2)),
    firstThree: count((c) => c.fights.slice(0, 3).some((f) => !!f.relay)),
    byAct,
  }),
);
