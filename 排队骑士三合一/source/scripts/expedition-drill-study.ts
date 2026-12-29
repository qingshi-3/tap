import { pairOrder } from '../src/expedition/tryout';
// pnpm exec vite-node scripts/expedition-drill-study.ts -- 33 180 261000 fit aware
// 每项按局去重。只在二三幕首试追踪。身份以当局所用 rosterUid 为准。
import { mulberry } from '../src/core/v2/teams';
import { API } from '../src/core/v2/engine';
import { chooseDrill, drillFit, drillOffers } from '../src/expedition/drills';
import { recommended } from '../src/expedition/rules';
import { runOne } from './expedition-run';
const [v = '33', n = '180', start = '261000', mode = 'fit', policy = 'aware'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['32', '33'].includes(v) ||
  !['fit', 'off', 'random', 'left', 'middle', 'right'].includes(mode) ||
  !['aware', 'pair', 'frost', 'feast', 'guided', 'pivotFrost', 'pivotFeast'].includes(policy) ||
  !Number.isSafeInteger(+n) ||
  +n <= 0 ||
  !Number.isSafeInteger(+start)
)
  throw Error('参数错误');
const results: string[] = [];
const rows: Record<string, number> = {},
  offers: Record<string, number> = {},
  teams = new Set<string>();
for (let i = +start; i < +start + +n; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    const events = new Set<string>(),
      users = new Set<number>(),
      ate = new Set<number>();
    let id = '',
      last = '',
      active = false,
      owned: number[] = [];
    const mark = (x: string) => events.add(x);
    const frost = policy === 'frost' || policy === 'pivotFrost';
    const focus = { core: frost ? ['beetle', 'vanguard'] : ['ninemoons', 'recruit'], weight: 8 };
    const j = runOne(seed, hero, {
      ...recommended,
      edition: v === '33' ? 33 : 32,
      build: policy === 'aware' || policy === 'guided' ? 'aware' : policy === 'pair' ? 'pivot' : focus,
      // 首幕照常打。第二幕已有低阶搭档时才提高估价，第三幕重新按普通标准比较替换。
      entered(c) {
        if (policy === 'pivotFrost' || policy === 'pivotFeast') {
          focus.weight = c.run.act === 1 && c.run.team.some((u) => u.id === (frost ? 'beetle' : 'recruit')) ? 8 : 0;
          if (focus.weight) mark('pivotWindow');
        }
      },
      relicBuild: 'aware',
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      doctrine(c) {
        if (mode === 'off') return;
        const list = drillOffers(c),
          key = [...list].sort().join('/');
        offers[key] = (offers[key] ?? 0) + 1;
        const d =
          mode === 'left'
            ? list[0]
            : mode === 'middle'
              ? list[1]
              : mode === 'right'
                ? list[2]
                : mode === 'random'
                  ? list[Math.floor(mulberry(seed ^ 0x72f9)() * list.length)]
                  : list.sort((a, b) => drillFit(c, b) - drillFit(c, a))[0];
        if (!chooseDrill(c, d)) throw Error('无法选择战法');
        id = d;
        mark(id);
      },
      beforeLaunch(c) {
        active = c.run.act > 0 && !c.attempt;
        ate.clear();
        if (!active) return;
        const r = c.run,
          team = r.team;
        owned = [...r.team, ...r.hand].map((u) => u.uid);
        if (policy === 'guided') {
          for (const u of team) {
            const order = pairOrder(c, u.uid);
            if (order) {
              r.team = order.team;
              mark('adjusted');
              break;
            }
          }
        } else if (policy !== 'aware' && !r.relics.includes('r_compass')) {
          const move = (ids: string[], at: number) => {
            const us = ids.map((x) => team.find((u) => u.id === x)!);
            if (us.some((u) => !u)) return;
            r.team = team.filter((u) => !us.includes(u));
            r.team.splice(at, 0, ...us);
          };
          const ix = team.findIndex((u) => u.id === 'beetle');
          if (team.some((u) => u.id === 'ninemoons' && u.lvl < 3) && team.some((u) => u.id === 'recruit')) {
            move(
              team.some((u) => u.id === 'squire') ? ['squire', 'ninemoons', 'recruit'] : ['ninemoons', 'recruit'],
              0,
            );
          } else if (ix >= 0) move(['beetle', 'vanguard'], ix);
        }
      },
      observe({ s }) {
        if (!active) return;
        for (const e of s.log) {
          const actor = s.units[Number(e.src)],
            target = s.units[Number(e.uid)];
          if (e.why === 'drill' || e.t === 'practice') {
            const recipient = s.roster?.[target.uid - 1];
            if (e.why === 'drill') mark(id + 'Paid');
            if (recipient && e.why === 'drill') {
              if (users.size && !users.has(recipient)) mark('differentOwner');
              if ([...users].some((old) => !owned.includes(old))) mark('afterSale');
              users.add(recipient);
            }
            if (e.why === 'drill' && s.drill?.rank === 2) mark(id + 'MaxPaid');
          }
          if (actor?.side !== 0) continue;
          if (e.t === 'stun' && actor.id === 'beetle') {
            if (API.line(s, 0).some((x) => x.id === 'vanguard' && !x.silenced && API.ahead(s, x) === actor))
              mark('freezeNearEnd');
            if (actor.uses.frz >= 2) mark('secondFreeze');
          }
          if (e.t === 'devour' && actor.id === 'ninemoons' && target.id === 'recruit') {
            ate.add(actor.uid);
            mark('eat');
          }
          if (e.t === 'attack' && ate.has(actor.uid) && ['格挡反击', '援击'].includes(String(e.label))) mark('counter');
        }
        if (s.log.some((e) => e.why === 'frostguard')) mark('shield');
      },
      afterFight(c, f) {
        if (!active) return;
        if (f.ids.includes('vanguard') && f.ids.includes('beetle')) mark('frost');
        if (f.ids.includes('ninemoons') && f.ids.includes('recruit')) mark('feastPair');
        if (f.act === 2) last = [...f.ids].sort().join('/');
        if (c.drill?.rank === 2) mark(id + 'Max');
        if (c.run.team.some((u) => u.id === 'beetle' && u.guard)) mark('trained');
      },
    });
    if (j.win) {
      mark('wins');
      if (id) mark(id + 'Won');
    }
    if (last) teams.add(last);
    results.push([id, +j.win, last].join('|'));
    for (const key of events) rows[key] = (rows[key] ?? 0) + 1;
  }
console.log(JSON.stringify({ v, n, start, mode, policy, teams: teams.size, offers, rows, results }));
