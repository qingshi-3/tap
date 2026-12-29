// pnpm exec vite-node scripts/expedition-squire.ts -- 30 300 155000
// 复用 careers 选人条件。仅在首次合法授勋正好选中侍从时做同档比较。
// 各组都已培养为三星，之后仅改变该 UID 在岗时的侍从估价，无额外金币或战斗加成。
// normal 常规、block 计入格挡、hold 强留；31 另跑 flat，只忽略购物估价中的历练增益。
import { CARDS } from '../src/core/v2/cards';
import type { RunUnit } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { honor, honorCandidates, honorPrice, recommended, successors, type Campaign } from '../src/expedition/rules';
import { quality, tradeValue, type Build } from './expedition-bot';
import { runOne, type Config } from './expedition-run';

const [version = '30', count = '300', offset = '155000'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['30', '31'].includes(version) ||
  !Number.isSafeInteger(+count) ||
  +count <= 0 ||
  !Number.isSafeInteger(+offset) ||
  +offset < 0
)
  throw Error('参数错误');
const skip = Symbol('非侍从样本');
const modes = ['normal', 'block', 'hold', 'flat'] as const;
type Mode = (typeof modes)[number];
const rnd = (v: number) => +v.toFixed(3);
const blockValue = (team: string[]) => quality('squire', team, 'field') - quality('squire', team, 'aware');

function sale(
  c: Campaign,
  recruit: string,
  drops: RunUnit[],
  trained: boolean,
  score: number,
  hand: boolean,
  build: Build,
) {
  const r = c.run,
    team = r.team.map((u) => u.id),
    old = drops.find((u) => u.id === 'squire')!;
  if (old.lvl !== 3 || !(score > 0)) throw Error('出售条件异常');
  const retained = r.team.filter((u) => !drops.includes(u)).map((u) => u.id);
  const incoming = quality(recruit, retained, build) * (trained ? 1.5 : 1);
  const outgoing = drops.reduce((n, u) => n + tradeValue(u, team, build), 0);
  if (Math.abs(score - (incoming - outgoing - 0.7)) > 1e-6) throw Error('原始换人估分与实付交易不符');
  return {
    act: r.act + 1,
    layer: r.layer,
    hand,
    trained,
    recruit,
    tier: CARDS[recruit].tier,
    drops: drops.map((u) => u.id),
    team,
    guard: old.guard ?? 0,
    oldValue: rnd(tradeValue(old, team, build)),
    incoming: rnd(incoming),
    outgoing: rnd(outgoing),
    score: rnd(score),
    // 只重算本次已选的这笔生意。重排卖人优先级、改买别的货等行为由另两臂完整重演。
    blockPremium: rnd(tradeValue(old, team, 'field') - tradeValue(old, team, 'aware')),
  };
}
type Arm = {
  win: number;
  first: number;
  last: number;
  present: number;
  initial: number;
  peak: number;
  final: number;
  sale?: ReturnType<typeof sale>;
};
type Row = { seed: number; hero: number; normal: Arm; block: Arm; hold: Arm; flat?: Arm };
function compare(seed: number, hero: number): Row {
  let snapshot = '';
  function play(mode: Mode): Arm {
    const arm: Arm = { win: 0, first: 0, last: 0, present: 0, initial: 0, peak: 0, final: 0 };
    let origin = 0,
      target = 0,
      first = true,
      branch: Campaign | undefined,
      prior = new Set<number>();
    const build: Extract<Build, { core: string[] }> = {
      core: [],
      // 模拟格挡的增值只作用于在岗的原侍从，射手和其它单位的估价完全不变。
      get weight() {
        if (mode === 'normal' || !branch || arm.sale) return 0;
        if (mode === 'hold') return 100;
        const team = branch.run.team.map((u) => u.id);
        if (mode === 'block') return blockValue(team);
        const u = branch.run.team.find((x) => x.uid === target);
        if (!u) return 0;
        // 仅用副本算出历练在卖人估分中的增量，再抵消 quality 的星级乘数。
        return ((tradeValue({ ...u, guard: 0 }, team, 'aware') - tradeValue(u, team, 'aware')) * 2) / (u.lvl + 1);
      },
      onDrop(c, recruit, drops, trained, score, hand) {
        if (!target || !drops.some((u) => u.uid === target)) return;
        if (arm.sale || mode === 'hold') throw Error('重复出售或保护失效');
        arm.sale = sale(c, recruit, drops, trained, score, hand, build);
      },
    };
    const config: Config = {
      ...recommended,
      edition: +version as Campaign['edition'],
      arrange: 'feast',
      path: 'mixed',
      control: 'read',
      diff: 'normal',
      relicBuild: 'aware',
      build,
      entered(c) {
        const r = c.run;
        if (target || !r.act) return;
        if (!origin || r.act > 1) throw skip;
        if (r.phase !== 'prep' || r.tavernMode || r.gold < honorPrice || r.team.length < 2) return;
        const old = honorCandidates(c)
          .filter((u) => prior.has(u.uid))
          .sort((a, b) => b.xp - a.xp || a.uid - b.uid)[0];
        if (!old || !successors(c).some((k) => r.shop[k].price <= r.gold)) return;
        if (old.uid !== origin) throw skip;
        if (mode === 'normal') snapshot = JSON.stringify(c);
        else if (snapshot !== JSON.stringify(c)) throw Error('同局前缀偏离');
        if (!honor(c, old.uid) || old.lvl !== 3) throw Error('侍从授勋失败');
        target = old.uid;
        arm.initial = arm.peak = old.guard ?? 0;
        branch = c;
        build.core.push('squire');
      },
      beforeLaunch(c) {
        const r = c.run;
        if (!r.act) {
          prior = new Set(r.team.map((u) => u.uid));
          origin = r.team.find((u) => u.id === 'squire')?.uid ?? 0;
        }
        if (target && r.team.some((u) => u.uid === target) === Boolean(arm.sale)) throw Error('侍从进出记录偏离');
        if (target && !arm.sale) arm.peak = Math.max(arm.peak, r.team.find((u) => u.uid === target)?.guard ?? 0);
      },
      afterFight(c, f) {
        if (!target) return;
        if (first) {
          arm.first = Number(f.win);
          first = false;
        }
        if (f.act === 2 && f.kind === 'boss' && !f.retry) {
          arm.last = 1;
          arm.present = Number(!arm.sale && f.ids.includes('squire'));
          arm.final = arm.present ? arm.peak : 0;
        }
        if (!arm.sale) arm.peak = Math.max(arm.peak, c.run.team.find((u) => u.uid === target)?.guard ?? 0);
      },
    };
    const result = runOne(seed, hero, config);
    if (!target || first) throw skip;
    arm.win = Number(result.win);
    return arm;
  }
  const normal = play('normal');
  try {
    return {
      seed,
      hero,
      normal,
      block: play('block'),
      hold: play('hold'),
      flat: version === '31' ? play('flat') : undefined,
    };
  } catch (e) {
    if (e === skip) throw Error('分流后丢失同一存档');
    throw e;
  }
}
const rows: Row[] = [];
for (let i = +offset; i < +offset + +count; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) {
    try {
      rows.push(compare(seed, hero));
    } catch (e) {
      if (e !== skip) throw e;
    }
  }
}
function summary(mode: Mode) {
  const arms = rows.map((r) => r[mode]!),
    sales = arms.flatMap((a) => (a.sale ? [a.sale] : []));
  const sum = (k: 'win' | 'first' | 'last' | 'present' | 'initial' | 'final' | 'peak') =>
    arms.reduce((a, b) => a + b[k], 0);
  const sources: Record<string, number> = {};
  for (const s of sales) sources[s.recruit] = (sources[s.recruit] ?? 0) + 1;
  return {
    win: sum('win'),
    first: sum('first'),
    last: sum('last'),
    present: sum('present'),
    initial: sum('initial'),
    peak: sum('peak'),
    final: sum('final'),
    grew: arms.filter((a) => a.peak > a.initial).length,
    gains: rows.filter((r) => r[mode]!.win && !r.normal.win).length,
    losses: rows.filter((r) => !r[mode]!.win && r.normal.win).length,
    sales: sales.length,
    act2: sales.filter((s) => s.act === 2).length,
    hand: sales.filter((s) => s.hand).length,
    trained: sales.filter((s) => s.trained).length,
    ...(mode === 'normal' ? { blockedTrades: sales.filter((s) => s.score <= s.blockPremium).length } : {}),
    sources,
  };
}
console.log(
  JSON.stringify({
    edition: +version,
    maps: +count,
    offset: +offset,
    n: rows.length,
    summary: Object.fromEntries(modes.filter((m) => m !== 'flat' || version === '31').map((m) => [m, summary(m)])),
    rows,
  }),
);
