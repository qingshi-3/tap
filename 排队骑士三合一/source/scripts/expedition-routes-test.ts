import { API, advance } from '../src/core/v2/engine';
import { currentNode, selectableNodeIds, maxHandSize } from '../src/core/v2/run';
import {
  campfire,
  battle,
  enter,
  launch,
  settle,
  refresh,
  startExpedition,
  stageHealth,
} from '../src/expedition/rules';
import { needsRoute, takeRoute, routeOptions, recruitStars } from '../src/expedition/routes';
import { decodeSession } from '../src/expedition/session';
import { battleReport } from '../src/ui/expeditionBattleLog';
import { checkpoints } from './expedition-fixtures';
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
const points = checkpoints();
const c = structuredClone(points.map2.c);
c.edition = 34;
c.drill = { id: 'ward', rank: 2 };
const r = c.run;
r.team = [{ uid: 1, id: 'squire', lvl: 2, xp: 1 }];
r.nextUid = 2;
r.hand = [];
r.shopLocked = false;
const restore = (a: typeof c, game?: unknown) => decodeSession(JSON.stringify({ version: 1, c: a, game }))?.c;
const legacy = { ...c, edition: 33 as const };
check(restore(legacy) && !needsRoute(legacy) && !takeRoute(legacy, 0), '旧局保留原规则');
check(needsRoute(c) && !takeRoute(c, 3) && !takeRoute(c, 0.1), '无效选择');
const before = JSON.stringify(c);
const opts = routeOptions(c);
check(
  new Set(opts.map((x) => x.drill)).size === 3 &&
    JSON.stringify(opts) === JSON.stringify(routeOptions(restore(c)!)) &&
    before === JSON.stringify(c),
  '候选不可重抽',
);
const stay = structuredClone(c);
check(
  takeRoute(stay, 0) && !takeRoute(stay, 1) && stay.run.team[0].lvl === 3 && !stay.run.team[0].xp && restore(stay),
  '升星与重入',
);
const full = structuredClone(c);
full.run.team = Array.from({ length: 5 }, (_, i) => ({ uid: i + 1, id: 'recruit', lvl: 3, xp: 0 }));
full.run.hand = Array.from({ length: maxHandSize(full.run) }, (_, i) => ({ uid: i + 6, id: 'fox', lvl: 1, xp: 0 }));
full.run.nextUid = 20;
const gold = full.run.gold;
const nobody = structuredClone(full);
check(takeRoute(nobody, 0) && nobody.run.gold === gold + 3, '无目标补偿');
check(takeRoute(full, 1) && full.run.gold === gold + 3 && full.run.nextUid === 20, '满员补偿');
const locked = structuredClone(c);
locked.run.shopLocked = true;
locked.run.shop = [{ id: 'squire', price: 3, route: 'ward' }];
check(takeRoute(locked, 1) && !locked.run.shop[0].route, '旧战法标记');
const go = (a: typeof c) => enter(a, [...selectableNodeIds(a.run)][0]);
go(locked);
check(locked.run.shop.length === 1 && locked.run.shop[0].id === 'squire', '锁店优先');
check(
  takeRoute(c, 1) &&
    opts[1].unit &&
    r.hand[0].lvl === recruitStars(opts[1].unit) &&
    r.hand[0].id === opts[1].unit &&
    c.drill.rank === 2,
  '新援与继承',
);
go(c);
check(r.shop[0].route === c.drill.id && restore(c) && !restore({ ...c, finalRoute: undefined }), '到站和防重复领取');
check(!restore({ ...c, finalRoute: 'ward' }) && !restore({ ...c, chassisBroken: true }), '存档串线');
r.gold = 10;
check(refresh(c) && !r.shop.some((o) => o.route), '主动刷新');
function sample(ids: string[], edition: 33 | 34 = 34, lvl: 1 | 2 = 2) {
  const a = startExpedition(410, 0);
  a.edition = edition;
  go(a);
  a.run.act = 1;
  a.drill = { id: 'pack', rank: 2 };
  a.run.team = ids.map((id, i) => ({ id, uid: i + 1, lvl, xp: 0 }));
  a.run.hand = [];
  a.run.nextUid = 8;
  const l = launch(a);
  l.foe = [{ id: 'exp_centurion', scale: 38, atkScale: 1 }];
  return { a, g: battle(a, l) };
}
for (const [ids, edition, lvl, expected] of [
  [['ninemoons', 'recruit', 'fox'], 34, 2, 1],
  [['ninemoons', 'recruit', 'fenrir'], 34, 2, 0],
  [['ninemoons', 'recruit'], 33, 2, 0],
  [['ninemoons', 'recruit'], 34, 1, 0],
  [['squire'], 34, 2, 0],
] as const) {
  const { a, g } = sample([...ids], edition, lvl);
  for (let i = 0; i < 40 && !g.s.result; i++) advance(g.s);
  check(
    g.s.result && g.s.log.filter((e) => e.t === 'packReserve').length === expected && restore(a, g),
    '补狼条件 ' + ids + edition + lvl,
  );
  if (expected) check(g.s.drill?.used && battleReport(g).some((e) => e.text.includes('灵狼接阵')), '战报');
}
for (const [edition, id, hp] of [
  [33, 'recruit', 1],
  [34, 'recruit', 3],
  [34, 'bonechill', 1],
] as const) {
  const { g } = sample(['squire', 'daemongate'], edition);
  g.s.grave[0].push({ id, lvl: 2, tier: 1 });
  const u = API.revive(g.s, 0, (grave) => grave[0], 'back', 1);
  check(u?.hp === hp, '复活血量 ' + edition + id);
}
const boss = structuredClone(points.boss2.c);
boss.edition = 34;
boss.finalRoute = 'ward';
boss.drill = { id: 'ward', rank: 1 };
boss.run.lives = 4;
const chassis = () => currentNode(boss.run)!.enemy!.find((u) => u.id === 'mech_chassis')!;
const scale = chassis().scale!;
for (const phase of [undefined, 2, 2] as const) {
  boss.run.lives = 4; // 每个用例都保留一次再战机会。
  const g = battle(boss, launch(boss));
  if (boss.chassisBroken)
    check(g.s.primeScale === currentNode(boss.run)!.enemy!.find((u) => u.id === 'mech_sword')!.scale, '核心生命');
  g.s.result = 'lose';
  g.s.bossPhase = phase;
  settle(boss, 'lose', g.s);
  check(chassis().scale === scale * (phase ? 0.82 : 1) && restore(boss), '有条件破损且仅一次');
}
const elite = boss.run.nodes.find((n) => n.kind === 'elite')!;
check(
  stageHealth({ ...elite, layer: 5 }) > stageHealth({ ...elite, layer: 2 }) && stageHealth({ ...elite, act: 0 }) === 1,
  '精英曲线',
);
for (const beaten of [true, false]) {
  const a = structuredClone(points.map2.c);
  a.edition = 34;
  a.run.phase = 'reward';
  a.run.rewardQueue = [{ kind: 'campfire' }];
  a.eliteWinAct = beaten ? 2 : 1;
  const { gold, xp } = a.run,
    bump = beaten ? 1 : 2;
  check(campfire(a, 'train') && a.run.gold === gold + bump && a.run.xp === xp + bump, '营火补给');
}
check(
  recruitStars('fanblade') === 3 && recruitStars('daemongate') === 3 && recruitStars('gravity') === 2,
  '转型招募星级',
);
console.log('V3.4 战法转型、群生接续、复活、锁店、存档及机甲重试通过');
