// 只用正式入口与独立的存档副本。战斗、消费与选择逻辑来自既有模块。
import { mulberry } from '../src/core/v2/teams';
import { currentNode, leaveTavernNode, teamSlotsUsed, maxTeamSlots } from '../src/core/v2/run';
import type { LogEntry } from '../src/core/v2/types';
import {
  startExpedition,
  enter,
  launch,
  battle,
  settle,
  honor,
  honorPrice,
  honorCandidates,
  successors,
  recommended,
  type Campaign,
} from '../src/expedition/rules';
import { needsDrill, drillOffers, chooseDrill } from '../src/expedition/drills';
import { regionIndex } from '../src/expedition/regions';
import { needsRoute, routeOptions, takeRoute } from '../src/expedition/routes';
import { prepare, reward, chooseNode } from './expedition-bot';
import { runBattle, runOne } from './expedition-run';
import plans from './audit-plans.json';
import { place, fired, classify, type Plan } from './audit-signals';

const [start = '1850002', count = '2', mode = 'base'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
check(Number.isSafeInteger(+start) && Number.isSafeInteger(+count) && +count > 0, '参数');
function record() {
  return {
    nodes: [] as string[],
    fights: [] as string[],
    rerolls: 0,
    buys: [] as string[],
    sold: [] as string[],
    startShop: [] as string[],
    upgrades: 0,
    opening: '',
    firstBoss: false,
    firstField: '',
    firstDrill: '',
    firstRank: -1,
    firstSpecial: false,
    firstUse: false,
    firstWin: false,
    marks: {} as Record<string, { pair: boolean; ready: boolean; fire: boolean; repeat: number }>,
  };
}
type Stats = ReturnType<typeof record>;
const roster = (c: Campaign) => c.run.team.map((u) => u.id + '*' + u.lvl).join('/');
function decision(c: Campaign) {
  const u = honorCandidates(c)[0],
    k = successors(c).find((i) => c.run.shop[i].price === honorPrice);
  return u && k !== undefined && c.run.gold >= honorPrice
    ? { uid: u.uid, old: u.id, next: c.run.shop[k].id, k }
    : undefined;
}
let turns = 0;
const extra: Record<string, string[]> = {
  ambush: [],
  guard: [],
  legacy: ['juggernaut'],
  revival: ['daemongate'],
  ice: ['drake'],
  dawn: ['templar'],
};
function advance(c: Campaign, z: Stats, p?: Plan, watch?: (c: Campaign) => void, adapt = false) {
  const r = c.run,
    build = p ? { core: [p.core, p.starter, ...(adapt ? extra[p.id] : [])], weight: 6 } : ('aware' as const);
  for (let i = 0; r.phase !== 'won' && r.phase !== 'lost' && !needsDrill(c) && !needsRoute(c); i++) {
    check(
      i < 120 &&
        r.gold >= 0 &&
        r.xp >= 0 &&
        r.team.length &&
        teamSlotsUsed(r) <= maxTeamSlots(r) &&
        new Set([...r.team, ...r.hand].map((u) => u.uid)).size === r.team.length + r.hand.length,
      '旅程异常 ' + r.seed,
    );
    if (r.phase === 'map') {
      const id = chooseNode(c, 'mixed');
      z.nodes.push(id);
      enter(c, id);
    } else if (r.phase === 'reward') reward(c, build, 'aware');
    else if (r.phase === 'prep') {
      if (!r.tavernMode && !c.attempt) watch?.(c);
      const track = !z.firstField && r.act > 0;
      if (track) z.startShop.push(...r.shop.filter((o) => !o.sold).map((o) => o.id));
      const v = prepare(c, build, 'feast');
      if (track) {
        z.buys.push(...v.bought);
        z.sold.push(...v.sold);
        z.upgrades += v.upgrades;
        z.rerolls += v.rerolls;
      }
      if (r.tavernMode) {
        leaveTavernNode(r);
        continue;
      }
      if (p) place(c, p, adapt);
      const n = currentNode(r)!,
        boss = n.kind === 'boss',
        late = r.act === 2 && !c.attempt;
      const l = launch(c, boss && (r.act > 0 || r.lives < 3));
      const board = l.mine.map((u) => u.id + '*' + (u.lvl ?? 1)).join('/');
      if (!z.opening) z.opening = board;
      const tracked = late ? (p ? [p] : plans) : [];
      const pre = tracked.map((t) => classify(t, l));
      const g = battle(c, l),
        events: LogEntry[] = [];
      const f = runBattle(
        g,
        'read',
        undefined,
        late
          ? (state) => {
              events.push(...state.s.log);
            }
          : undefined,
      );
      turns++;
      check(!f.clipped, '连锁截断 ' + r.seed);
      z.fights.push([r.act, n.layer, Number(c.attempt > 0), Number(f.win), board].join(':'));
      if (late) {
        if (boss) z.firstBoss = f.win;
        tracked.forEach((t, j) => {
          const m = pre[j],
            fire = m.pair && fired(t, g.s, events);
          if (!z.firstField) z.marks[t.id] = { ...m, fire, repeat: 0 };
          if (fire) z.marks[t.id].repeat++;
        });
        if (!z.firstField) {
          z.firstField = board;
          z.firstDrill = c.drill!.id;
          z.firstRank = c.drill!.rank;
          z.firstSpecial = events.some((e) => e.t === 'specialty');
          z.firstUse = !!g.s.drill?.used;
          z.firstWin = f.win;
        }
      }
      settle(c, g.s.result!, g.s);
    } else throw Error('意外阶段 ' + r.phase);
  }
}
const end = (c: Campaign, z: Stats) => {
  const win = c.run.phase === 'won';
  check(win || c.run.phase === 'lost', '分支未结束');
  return {
    win,
    firstBoss: z.firstBoss,
    firstField: z.firstField,
    firstWin: z.firstWin,
    firstRank: z.firstRank,
    firstUse: z.firstUse,
    firstSpecial: z.firstSpecial,
    last: roster(c),
    hearts: c.run.lives,
  };
};
function metric(c: Campaign, z: Stats, p: Plan) {
  return {
    ...end(c, z),
    ...(z.marks[p.id] ?? { pair: false, ready: false, fire: false, repeat: 0 }),
    bought: z.buys.includes(p.core),
    sold: z.sold.includes(p.core),
    shelf: z.startShop.includes(p.core),
    rerolls: z.rerolls,
    upgrades: z.upgrades,
  };
}
function promotion(state: Campaign) {
  const d = decision(state)!;
  const paths = ['wait', 'train', 'swap'].map((mode, i) => {
    const c = structuredClone(state),
      z = record();
    if (i) check(honor(c, d.uid, i === 1 ? undefined : d.k), '非法授勋');
    advance(c, z);
    if (needsRoute(c)) {
      check(takeRoute(c, 0), '授勋留任');
      advance(c, z);
    }
    return { mode, ...end(c, z), opening: z.opening, first: z.fights[0].split(':')[3] === '1' };
  });
  return { act: state.run.act, layer: state.run.layer, team: roster(state), ...d, paths };
}
function sample(seed: number, h: number, verify: boolean) {
  const root = startExpedition(seed, h),
    early = record();
  check(root.edition === 35, '请审核新版本');
  advance(root, early);
  const area = regionIndex(root);
  if (!needsDrill(root)) {
    check(root.run.phase === 'lost', '首幕');
    return { seed, h, area, early: true };
  }
  const offers = drillOffers(root),
    snapshot = JSON.stringify(root);
  check(new Set(offers).size === 3, '战法数');
  let fork: Campaign | undefined;
  function watch(c: Campaign) {
    if (!fork && decision(c)) fork = structuredClone(c);
  }
  const choices = offers.map((d, i) => {
    const c = structuredClone(root),
      z = record();
    check(chooseDrill(c, d), '二幕选择');
    advance(c, z, undefined, i === 0 ? watch : undefined);
    const middle = JSON.stringify(c);
    const branches = needsRoute(c)
      ? routeOptions(c).map((opt, k) => {
          const x = structuredClone(c),
            s = structuredClone(z);
          check(takeRoute(x, k), '三幕选择');
          advance(x, s, undefined, i === 0 && k === 0 ? watch : undefined);
          check(s.firstField, '缺少第三幕首战');
          if (x.run.phase === 'won') check(early.nodes.length + s.nodes.length === 21, '地图数');
          return { drill: opt.drill, unit: opt.unit, ...end(x, s), ...(k === 0 ? { s } : {}) };
        })
      : [];
    check(
      JSON.stringify(c) === middle && (!branches.length ? c.run.phase === 'lost' : branches.length === 3),
      '分叉污染',
    );
    return { d, branches, stats: branches[0]?.s ?? z };
  });
  const focus = plans.map((p) => {
    const idx = offers.findIndex((d) => d === p.drill),
      base = choices[Math.max(0, idx)];
    function pursue(adapt: boolean) {
      const c = structuredClone(root),
        z = record();
      check(chooseDrill(c, base.d), '目标战法');
      advance(c, z, p, undefined, adapt);
      if (needsRoute(c)) {
        check(takeRoute(c, 0), '定向留任');
        advance(c, z, p, undefined, adapt);
      }
      return metric(c, z, p);
    }
    const a = base.stats;
    const normal = base.branches[0];
    const m = a.marks[p.id];
    return {
      id: p.id,
      offered: idx >= 0,
      drill: base.d,
      control: {
        win: normal?.win ?? false,
        firstField: a.firstField,
        firstBoss: a.firstBoss,
        ...(m ?? { pair: false, ready: false, fire: false, repeat: 0 }),
      },
      target: pursue(false),
      adapted: mode === 'check' && extra[p.id] ? pursue(true) : undefined,
    };
  });
  if (verify) {
    const ref = runOne(seed, h, {
      ...recommended,
      edition: 35,
      diff: 'normal',
      build: 'aware',
      path: 'mixed',
      arrange: 'feast',
      control: 'read',
    });
    const battles = ref.fights.map((f) =>
      [f.act, f.layer, Number(f.retry), Number(f.win), f.ids.map((id, i) => id + '*' + f.levels[i]).join('/')].join(
        ':',
      ),
    );
    check(
      JSON.stringify(battles) === JSON.stringify([...early.fights, ...choices[0].stats.fights]) &&
        ref.win === (choices[0].branches[0]?.win ?? false),
      '与旧旅程不一致 ' + seed,
    );
  }
  check(JSON.stringify(root) === snapshot, '首幕快照被改');
  return {
    seed,
    h,
    area,
    early: false,
    entry: roster(root),
    paths: choices.map((x) => ({ drill: x.d, branches: x.branches.map(({ s, ...b }) => b) })),
    focus,
    honor: fork ? promotion(fork) : undefined,
  };
}
const rows = [];
for (let i = +start; i < +start + +count; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let h = 0; h < 3; h++) rows.push(sample(seed, h, i < +start + 3));
}
console.log(JSON.stringify({ start: +start, count: +count, mode, turns, rows }));
