// 独立进程，基于 31 替换我方狐的数值，正式游戏、敌人与正式随机表保持不变。
// pnpm exec vite-node scripts/expedition-fox-lab.ts -- 300 151000 base,front,star,tail,taillvl,ember,flame ambush
// 最后一个参数默认追忍徒+狐（ambush），可改为 fox 单追或 aware 常规。前缀 front 强制两人同场时排前二。
// star 补位施法等于星级；ember 星级+1；flame 自身攻击；tail 二星起后排接应一次星级法伤；taillvl 合并 star 与 tail。
// 按局统计 linked（忍徒直接换出狐火）、proc（任何换位狐火）、proxy（后排接应法伤）、refill（补位施法）。
// early 为第一幕，late 为第二、三幕。带 Fights 或 Wins 后缀的是战斗次数，outcomes 是按地图、统帅排列的通关序列。
import { CARDS } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { recommended } from '../src/expedition/rules';
import { runOne, type Config } from './expedition-run';

const [count = '60', offset = '151000', modes = 'base,front,star,swap,breath,spark,pulse', policy = 'ambush'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !Number.isSafeInteger(+count) ||
  +count < 1 ||
  !Number.isSafeInteger(+offset) ||
  +offset < 0 ||
  (!['ambush', 'aware'].includes(policy) && !CARDS[policy])
)
  throw Error('参数无效');
const skills = CARDS.fox.on!;
const front = skills.enterFront!,
  swapped = skills.swapped!;
for (const mode of modes.split(',')) {
  const force = mode.includes('front');
  const effect = mode.replace('front', '') || 'base';
  if (
    ![
      'base',
      'star',
      'swap',
      'breath',
      'spark',
      'pulse',
      'flame',
      'ember',
      'heart',
      'flare',
      'guard',
      'tail',
      'taillvl',
    ].includes(effect)
  )
    throw Error('未知实验');
  skills.enterFront = (s, u, p, A) => {
    if (s.roster && u.side === 0 && p.unit === u) {
      if (effect === 'star' || effect === 'taillvl')
        return A.castDamage(s, u, () => A.enemyFront(s, u), u.lvl, '灯笼狐');
      if (effect === 'flame') return A.castDamage(s, u, () => A.enemyFront(s, u), u.atk, '灯笼狐');
      if (effect === 'ember') return A.castDamage(s, u, () => A.enemyFront(s, u), u.lvl + 1, '灯笼狐');
      if (effect === 'heart') A.addShield(s, u, u.lvl);
      if (effect === 'guard' && A.useOnce(u, 'foxGuard', 1)) A.addBlock(s, u, 1);
    }
    return front(s, u, p, A);
  };
  skills.swapped = (s, u, p, A) => {
    if (s.roster && u.side === 0 && p.why === 'swap') {
      if (u === p.unit && A.front(s, 0) === u) {
        if (effect === 'breath') A.addShield(s, u, u.lvl);
        if (effect === 'swap') return A.castDamage(s, u, () => A.enemyFront(s, u), u.atk + u.lvl * 2, '换位狐火');
      }
      if (p.unit?.side === 0 && p.unit === A.front(s, 0) && p.unit !== u) {
        if (
          (effect === 'spark' || ((effect === 'tail' || effect === 'taillvl') && u.lvl >= 2 && A.idx(s, u) > 0)) &&
          A.useOnce(u, 'reserveFire', 1)
        )
          A.castDamage(s, u, () => A.enemyFront(s, u), u.lvl, '后排狐火');
        if (effect === 'flare' && A.useOnce(u, 'reserveFire', 1))
          A.castDamage(s, u, () => A.enemyFront(s, u), u.atk, '后排狐火');
        if (effect === 'pulse' && A.useOnce(u, 'reserveFire', 1)) A.buff(s, u, 1, 2);
      }
    }
    return swapped(s, u, p, A);
  };
  let outcomes = '',
    wins = 0;
  const totals: Record<string, number> = {};
  const countKey = (k: string, n = 1) => (totals[k] = (totals[k] ?? 0) + n);
  for (let i = +offset; i < +offset + +count; i++)
    for (let hero = 0; hero < 3; hero++) {
      const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
      const seen = new Set<string>();
      let proc = false,
        linked = false,
        proxy = false,
        refill = false;
      const config: Config = {
        ...recommended,
        edition: 31,
        build: policy === 'aware' ? 'aware' : { core: policy === 'ambush' ? ['stepper', 'fox'] : [policy], weight: 8 },
        relicBuild: 'aware',
        arrange: 'feast',
        control: 'read',
        path: 'mixed',
        diff: 'normal',
        beforeLaunch(c) {
          if (!force) return;
          const t = c.run.team,
            a = t.find((u) => u.id === 'stepper'),
            b = t.find((u) => u.id === 'fox');
          if (a && b) c.run.team = [a, b, ...t.filter((u) => u !== a && u !== b)];
        },
        observe({ s }) {
          const from = new Set<number>();
          for (const e of s.log) {
            if (e.t === 'move' && e.why === 'swap' && e.side === 0) {
              const [a, b] = e.uids as number[];
              if (s.units[a].id === 'stepper' && e.snap.lines[0][0]?.uid === b) from.add(b);
            }
            if (e.t !== 'cast' || s.units[Number(e.src)]?.id !== 'fox' || s.units[Number(e.src)].side !== 0) continue;
            if (e.label === '换位狐火') {
              proc = true;
              linked ||= from.has(Number(e.src));
            }
            if (e.label === '后排狐火') proxy = true;
            if (e.label === '灯笼狐') refill = true;
          }
        },
        afterFight(_, f) {
          const t = f.ids;
          const pair = t.includes('fox') && t.includes('stepper');
          const ordered = t[0] === 'stepper' && t[1] === 'fox';
          const phase = f.act ? 'late' : 'early';
          for (const [k, ok] of Object.entries({
            fox: t.includes('fox'),
            pair,
            ordered,
            proc,
            linked,
            proxy,
            refill,
          })) {
            if (ok) {
              seen.add(k);
              seen.add(phase + k);
              countKey(phase + k + 'Fights');
              if (f.win) countKey(phase + k + 'Wins');
            }
          }
          if (pair && f.kind === 'boss' && !f.retry) seen.add('boss' + (f.act + 1));
          proc = linked = proxy = refill = false;
        },
      };
      const j = runOne(seed, hero, config);
      for (const k of seen) countKey(k);
      wins += +j.win;
      outcomes += +j.win;
    }
  console.log(JSON.stringify({ count: +count, offset: +offset, policy, mode, wins, outcomes, totals }));
}
skills.enterFront = front;
skills.swapped = swapped;
