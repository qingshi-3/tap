// 在相同地图上比较早期起步和成熟核心。每位统帅独立开局，沿途使用实际引荐、训练、购买与出战。
import { mulberry } from '../src/core/v2/teams';
import { openers } from '../src/expedition/openers';
import { paths } from '../src/expedition/paths';
import { recommended } from '../src/expedition/rules';
import { runOne, type Config } from './expedition-run';
import { type Build } from './expedition-bot';
import { type DiffId } from '../src/core/v2/run';
const [edition = '29', amount = '100', start = '80000', build = 'aware', diff = 'normal'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((a) => a !== '--');
if (
  !['28', '29'].includes(edition) ||
  !['stats', 'aware', 'combo'].includes(build) ||
  !['normal', 'hard', 'nightmare'].includes(diff) ||
  !Number.isSafeInteger(+amount) ||
  +amount < 1 ||
  !Number.isSafeInteger(+start) ||
  +start < 0
)
  throw Error('参数错误');
let outcomes = '',
  early = 0,
  both = 0,
  offered = 0,
  core = 0,
  first = 0,
  starter = 0,
  firstPair = 0,
  base = 0,
  actions = 0;
const hits = Object.fromEntries(openers.map((o) => [o.path, 0]));
const effects: Record<string, number> = {};
const config: Config = {
  ...recommended,
  edition: edition === '29' ? 29 : 28,
  build: build as Build,
  arrange: 'feast',
  control: 'read',
  path: 'mixed',
  relicBuild: 'aware',
  diff: diff as DiffId,
  observe(g) {
    for (const e of g.s.log) {
      const id =
        e.t === 'coverShot' || e.t === 'iceguard' ? e.t : e.t === 'cast' || e.t === 'attack' ? String(e.label) : '';
      if (id) effects[id] = (effects[id] ?? 0) + 1;
    }
  },
};
for (let i = +start; i < +start + +amount; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) {
    const r = runOne(seed, hero, config);
    outcomes += Number(r.win);
    const has = (ids: string[]) => openers.filter((o) => ids.includes(o.lead) && ids.includes(o.partner));
    const learned = new Set<string>();
    for (const f of r.fights.filter((f) => !f.act)) {
      for (const o of has(f.ids)) learned.add(o.path);
    }
    for (const id of learned) hits[id]++;
    const mentor = r.shops.find((v) => v.choices.length);
    if (mentor) {
      offered++;
      both += Number(mentor.choices.filter((id) => has([id, mentor.anchor]).length).length === 2);
    }
    starter += Number(learned.size > 0);
    early += Number(r.fights.slice(0, 3).some((f) => has(f.ids).length > 0));
    firstPair += Number(r.fights.some((f) => f.kind === 'boss' && !f.act && !f.retry && has(f.ids).length > 0));
    core += Number(r.fights.some((f) => paths.some((p) => p.core.every((id) => f.ids.includes(id)))));
    first += Number(r.fights.some((f) => f.kind === 'boss' && !f.act && !f.retry && f.win));
    base += Number(r.fights.some((f) => f.kind === 'boss' && !f.act));
    actions += r.fights.length;
  }
}
const pct = (n: number, den = outcomes.length) => +((100 * n) / den).toFixed(2);
console.log(
  JSON.stringify({
    edition,
    build,
    diff,
    offset: +start,
    n: outcomes.length,
    win: pct(outcomes.split('1').length - 1),
    early: pct(early),
    starter: pct(starter),
    firstPair: pct(firstPair),
    core: pct(core),
    first: pct(first, base),
    offered,
    both,
    hits,
    actions,
    effects,
    outcomes,
  }),
);
