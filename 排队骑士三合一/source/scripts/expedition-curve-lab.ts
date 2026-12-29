// pnpm exec vite-node scripts/expedition-curve-lab.ts -- base 120 431000 mixed 33 normal read
// base 使用给定版本的正式规则。test34 前缀用于 V34 的难度和营火对照，其余方案用于 V33。
// stairs 后程加压，supply 首试打到机甲二阶段后保底一次支援，armor 改为底盘保留 70% 生命倍率，siege 加码精英并保底支援。
// route 细分三幕末两站，routeCarry 在 route 上仅打入机甲二阶段后把底盘生命倍率改为 82%，routeSupply 改为保底支援。
// routeEven 在 routeCarry 上缩小禁卫审判改幅并尝试拉平二幕精英；routeRam 保留原禁卫改幅，只按二幕精英类型分层。
// 注意若机甲底盘恰好第二个被击破，原有 Prime 召唤规则还会沿用最后部件 scale。保留数据时需标清。
// rows 中 R 为重试场次，out 为本战出局，low 入战两心或更少，saved 为影子自动输平但读招胜；bare 险胜时剩一人，heavy 失利时敌方仍有至少两人。
// 每张地图三位指挥官。按站次计数，首试与重试拆分。entered 在节点首次进入且营火折减后运行；重试复用本节点，不叠加修改。
import { currentNode, type MapNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { recommended, bonusTraining, stageHealth, type Campaign } from '../src/expedition/rules';
import { runOne, type Fight } from './expedition-run';
const [variant = 'base', n = '120', start = '431000', path = 'mixed', ver = '33', diff = 'normal', control = 'read'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (variant !== 'base' && (ver === '34') !== variant.startsWith('test34')) throw Error('试验与规则版本不匹配');
if (
  ![
    'base',
    'test34B',
    'test34D',
    'test34E',
    'test34Camp',
    'test34Supply',
    'test34Plain',
    'stairs',
    'supply',
    'armor',
    'siege',
    'route',
    'routeCarry',
    'routeSupply',
    'routeEven',
    'routeRam',
  ].includes(variant) ||
  !['33', '34'].includes(ver) ||
  !(path === 'mixed' || path === 'rest' || path === 'risk') ||
  !(control === 'read' || control === 'auto' || control === 'pause') ||
  !(diff === 'normal' || diff === 'hard' || diff === 'nightmare') ||
  !Number.isSafeInteger(+n) ||
  +n <= 0 ||
  !Number.isSafeInteger(+start)
)
  throw Error('参数错误');
function tune(node: MapNode) {
  if (variant === 'base' || !node.enemy || !node.act) return;
  const mid = node.act === 1;
  const late = node.layer >= 4;
  const front = node.enemy[0].id;
  if (variant.startsWith('test34')) {
    const b = variant === 'test34B',
      e = variant === 'test34E';
    let hp = 1;
    if (node.kind === 'boss' && mid) hp = b ? 1.04 : e ? 1.12 : 1.08;
    if (node.kind === 'elite' && mid) hp = front === 'exp_ram' ? (late ? 0.96 : 0.88) : late ? 1.12 : 0.95;
    if (node.kind === 'elite' && mid && !b) hp *= e ? 0.91 : 0.96;
    if (node.kind === 'elite' && !mid) hp = (late ? (node.layer === 4 ? 1.16 : 1.24) : 1) * (b ? 1 : e ? 1.16 : 1.09);
    if (node.kind === 'battle' && !mid)
      hp = (front === 'exp_vanguard' ? (node.layer ? 1.1 : 1) : node.layer ? 1.25 : 1.12) * (b ? 1 : e ? 1.12 : 1.06);
    if (node.kind === 'battle' && mid) return;
    for (const u of node.enemy) u.scale = (u.scale ?? 1) * (hp / stageHealth(node, front));
    return;
  }
  const route = variant.startsWith('route');
  let factor = 1;
  if (node.kind === 'battle') {
    if (node.layer > 0) factor = mid ? 1.14 : 1.09;
    if (!mid && front === 'exp_vanguard') factor = variant === 'routeEven' ? 0.97 : 0.92;
    if (mid && route && front === 'exp_centurion') factor *= 1.07;
  } else if (node.kind === 'elite' && mid) {
    if (late) factor = variant === 'siege' ? 1.14 : 1.08;
    else factor = 0.95;
    if (variant === 'routeEven') factor *= front === 'exp_ram' ? 0.95 : 1.04;
    if (variant === 'routeRam') {
      if (front === 'exp_ram') factor = late ? 0.96 : 0.88;
      else factor = late ? 1.12 : 0.95;
    }
  } else if (node.kind === 'elite' && late) {
    if (route) factor = node.layer === 4 ? 1.14 : 1.2;
    else factor = variant === 'siege' ? 1.2 : 1.12;
  } else if (node.kind === 'boss' && mid) factor = 1.04;
  for (const u of node.enemy) u.scale = (u.scale ?? 1) * factor;
}
const totals = () => ({
  n: 0,
  win: 0,
  draw: 0,
  auto: 0,
  saved: 0,
  out: 0,
  lostHeart: 0,
  inHp: 0,
  low: 0,
  rounds: 0,
  bare: 0,
  heavy: 0,
  phase2: 0,
  failP2: 0,
  failEarly: 0,
  fast: 0,
  close: 0,
});
type Stats = ReturnType<typeof totals>;
const rows: Record<string, Stats> = {};
let wins = 0,
  endHp = 0,
  exitHp = 0;
const byHero = [0, 0, 0],
  journeys: string[] = [];
for (let i = +start; i < +start + +n; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    let life = 0,
      left = 0,
      right = 0,
      aff: string[] = [];
    const update = (c: Campaign, f: Fight, key: string) => {
      const a = (rows[key] ??= totals());
      a.n++;
      a.win += +f.win;
      a.draw += +f.draw;
      a.auto += +f.auto;
      a.saved += +(f.win && !f.auto);
      a.out += +(c.run.phase === 'lost');
      a.lostHeart += life - c.run.lives;
      a.inHp += life;
      a.low += +(life <= 2);
      a.rounds += f.rounds;
      a.bare += +(f.win && left <= 1);
      a.heavy += +(!f.win && right >= 2);
      a.phase2 += +f.p2;
      a.failP2 += +(!f.win && f.p2);
      a.failEarly += +(!f.win && f.rounds <= 4);
      a.fast += +(f.win && f.rounds <= 4);
      a.close += +(!f.win && right === 1);
    };
    const j = runOne(seed, hero, {
      ...recommended,
      edition: +ver as Campaign['edition'],
      build: 'aware',
      relicBuild: 'aware',
      arrange: 'feast',
      control,
      path,
      diff,
      entered(c) {
        const r = c.run,
          node = currentNode(r)!;
        if (
          variant.startsWith('test34') &&
          node.kind === 'campfire' &&
          r.act &&
          r.lives >= 3 &&
          !(r.act === 2 && r.team.every((u) => u.lvl === 3))
        ) {
          // 在训练结算前抵消正式版奖励，再应用候选增量。仅适用于此处机器人固定的营火策略。
          if (bonusTraining(c)) {
            r.gold--;
            r.xp--;
          }
          if (variant === 'test34Supply' || variant === 'test34Camp') r.xp++;
          if (variant === 'test34Supply') r.gold += 2;
        }
        if (!['test34Camp', 'test34Supply', 'test34Plain'].includes(variant)) tune(node);
      },
      beforeLaunch(c) {
        life = c.run.lives;
        aff = currentNode(c.run)!.affixes ?? [];
      },
      observe({ s }) {
        if (s.result) {
          left = s.lines[0].length;
          right = s.lines[1].length;
        }
      },
      afterFight(c, f) {
        if (f.p2 && !f.retry && c.run.phase === 'prep') {
          if (variant === 'supply' || variant === 'routeSupply' || variant === 'siege')
            c.run.regroup = Math.max(1, c.run.regroup);
          if (variant === 'armor' || variant === 'routeCarry' || variant === 'routeEven' || variant === 'routeRam') {
            const chassis = currentNode(c.run)!.enemy!.find((u) => u.id === 'mech_chassis')!;
            chassis.scale = (chassis.scale ?? 1) * (variant === 'armor' ? 0.7 : 0.82);
          }
        }
        const key = f.act + 1 + '-' + f.kind + (f.retry ? 'R' : '');
        update(c, f, key);
        update(c, f, key + '-' + (f.layer + 1));
        update(c, f, key + '-' + f.name.replace('（已削弱）', ''));
        update(c, f, key + '-H' + hero);
        if (f.kind !== 'battle') for (const a of aff) update(c, f, key + '-A' + a);
      },
    });
    wins += +j.win;
    byHero[hero] += +j.win;
    endHp += j.hearts;
    if (j.win) exitHp += +(j.hearts <= 2);
    journeys.push(String(+j.win) + j.act + j.hearts);
  }
console.log(
  JSON.stringify({
    variant,
    n: +n,
    start: +start,
    path,
    edition: +ver,
    diff,
    control,
    wins,
    byHero,
    endHp,
    exitHp,
    rows,
    journeys,
  }),
);
