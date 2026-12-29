import { mulberry } from '../src/core/v2/teams';
import { currentNode } from '../src/core/v2/run';
import type { LogEntry } from '../src/core/v2/types';
import { launch, battle, recommended, type Campaign } from '../src/expedition/rules';
import { chooseDrill, drillOffers } from '../src/expedition/drills';
import { runOne, runBattle } from './expedition-run';
import { classify, fired, place } from './audit-signals';
import plans from './audit-plans.json';
const p = plans.find((t) => t.id === 'pack')!;
function duel(c: Campaign) {
  const boss = currentNode(c.run)!.kind === 'boss',
    l = launch(c, boss),
    g = battle(c, l),
    log: LogEntry[] = [];
  const f = runBattle(g, 'read', undefined, (t) => log.push(...t.s.log));
  if (f.clipped) throw Error('连锁截断');
  return { ...classify(p, l), ids: l.mine.map((x) => x.id), win: f.win, signal: fired(p, g.s, log), seed: l.seed };
}
const rows: unknown[] = [];
for (let i = 6850002; i < 6850182; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let h = 0; h < 3; h++) {
    const build = { core: [] as string[], weight: 6 };
    let done = false;
    runOne(seed, h, {
      ...recommended,
      edition: 35,
      diff: 'normal',
      build,
      relicBuild: 'aware',
      path: 'mixed',
      arrange: 'feast',
      control: 'read',
      doctrine(c) {
        build.core = [p.core, p.starter];
        const options = drillOffers(c);
        if (!chooseDrill(c, options.includes('pack') ? 'pack' : options[0])) throw Error('战法');
      },
      beforeLaunch(c) {
        if (done || c.attempt || !c.run.act || ![p.core, p.starter].every((id) => c.run.team.some((u) => u.id === id)))
          return;
        const room = structuredClone(c);
        place(room, p);
        const drop = c.run.team.find((u) => !room.run.team.some((v) => v.uid === u.uid));
        if (!drop) return;
        const full = structuredClone(room);
        full.run.hand = full.run.hand.filter((u) => u.uid !== drop.uid);
        // 在原模板位置插回被换下者，保留其他队员的相对次序。
        const rank = (id: string) => (p.teams.S.includes(id) ? p.teams.S.indexOf(id) : 99);
        full.run.team = structuredClone(c.run.team).sort((a, b) => rank(a.id) - rank(b.id));
        const a = duel(full),
          b = duel(room);
        if (!a.pair || !b.pair || a.ready || !b.ready || !a.ids.includes(drop.id)) return;
        if (a.seed !== b.seed || a.ids.filter((id) => id !== drop.id).join() !== b.ids.join()) throw Error('配对失败');
        rows.push({ seed, h, act: c.run.act, layer: c.run.layer, drop: drop.id, lvl: drop.lvl, full: a, room: b });
        done = true;
      },
    });
  }
}
console.log(JSON.stringify(rows));
