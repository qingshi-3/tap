// pnpm exec vite-node scripts/expedition-growth.ts -- 200 140000 field normal
// 进店时看当下的货架，留用和接班各自等到第一次合法时机。严格同店比较见 expedition-careers。
import { CARDS } from '../src/core/v2/cards';
import { currentNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { honor, honorCandidates, honorPrice, successors, recommended } from '../src/expedition/rules';
import { quality } from './expedition-bot';
import { runOne } from './expedition-run';
const [count = '120', start = '140000', build = 'field', diff = 'normal'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !Number.isSafeInteger(+count) ||
  +count < 1 ||
  !Number.isSafeInteger(+start) ||
  !['normal', 'hard'].includes(diff) ||
  (build !== 'field' && build !== 'aware')
)
  throw Error('参数错误');
for (const policy of ['29', 'skip', 'keep', 'hire', 'adapt']) {
  const counts: Record<string, number> = {};
  const add = (key: string, n = 1) => (counts[key] = (counts[key] ?? 0) + n);
  const wins: number[] = [];
  for (let i = +start; i < +start + +count; i++)
    for (let hero = 0; hero < 3; hero++) {
      const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
      const marks: { uid: number; act: number; kind: string }[] = [];
      const result = runOne(seed, hero, {
        ...recommended,
        edition: policy === '29' ? 29 : 30,
        build,
        diff: diff === 'hard' ? 'hard' : 'normal',
        relicBuild: 'aware',
        arrange: 'feast',
        path: 'mixed',
        control: 'read',
        entered(c) {
          const r = c.run;
          if (policy === 'skip' || policy === '29' || r.tavernMode) return;
          const team = r.team.map((x) => x.id);
          const offers = successors(c).filter((i) => r.shop[i].price <= r.gold);
          const options = honorCandidates(c).flatMap((u) => {
            const mates = r.team.filter((v) => v.uid !== u.uid).map((v) => v.id);
            const old = quality(u.id, team, build);
            const potential = old * 2 + (CARDS[u.id].tier === 1 && mates.length ? 2 : 0);
            const entries: { uid: number; slot?: number; value: number }[] = [];
            if (policy !== 'hire' && r.gold >= honorPrice)
              entries.push({ uid: u.uid, value: potential - old * 1.5 - u.xp });
            if (policy !== 'keep')
              for (const slot of offers) {
                const next = quality(r.shop[slot].id, mates, build);
                entries.push({ uid: u.uid, slot, value: next * 1.5 - old * 1.5 - u.xp });
              }
            return entries;
          });
          const pick = options.sort((a, b) => b.value - a.value)[0];
          if (!pick) return;
          if (!honor(c, pick.uid, pick.slot)) throw Error('授勋失败');
          const kind = pick.slot === undefined ? 'keep' : 'hire';
          add(kind + r.act);
          marks.push({ uid: kind === 'keep' ? pick.uid : r.nextUid - 1, act: r.act, kind });
        },
        beforeLaunch(c) {
          const r = c.run;
          if (currentNode(r)?.kind !== 'boss' || c.attempt) return;
          add('boss' + r.act);
          for (const m of marks) if (r.act === 2 && r.team.some((u) => u.uid === m.uid)) add(m.kind + m.act + 'Final');
          if (r.team.some((u) => CARDS[u.id].tier === 1 && u.lvl === 3)) add('firstTierMax' + r.act);
          if (r.team.some((u) => CARDS[u.id].tier >= 3 && u.lvl >= 2)) add('advanced' + r.act);
        },
      });
      wins.push(+result.win);
      const choices = [1, 2].map((act) => marks.find((m) => m.act === act)?.kind ?? 'pass').join('/');
      add(choices);
      add(choices + 'Wins', +result.win);
      add('games');
      add('wins', +result.win);
      add(
        'clips',
        result.fights.reduce((a, f) => a + f.clipped, 0),
      );
    }
  console.log(JSON.stringify({ policy, count, start, build, diff, ...counts, winsByMap: wins.join('') }));
}
