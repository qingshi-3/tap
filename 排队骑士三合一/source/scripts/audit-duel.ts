// 在 source/ 运行 pnpm exec vite-node scripts/audit-duel.ts > output/audit/duel.json
import { CARDS, RUN_POOL } from '../src/core/v2/cards';
import { AFFIX_IDS, BOSS_ENCOUNTERS, mulberry } from '../src/core/v2/teams';
import { line } from '../src/core/v2/engine';
import type { Drill, Lvl } from '../src/core/v2/types';
import type { MapNode } from '../src/core/v2/run';
import { startExpedition, launch, battle, prepareMap, type Campaign } from '../src/expedition/rules';
import { regionIndex } from '../src/expedition/regions';
import { roster } from '../src/expedition/encounters';
import { runBattle } from './expedition-run';
import plans from './audit-plans.json';

const grades = ['S', 'A', 'B', 'C', 'D'] as const;
type Team = string[];
type Plan = (typeof plans)[number];
const key = (ids: Team) => ids.join('/');
const budget = (ids: Team) => ids.map((id) => CARDS[id].tier).sort((a, b) => a - b);
const size = (id: string) => CARDS[id].size ?? 1;
const all = RUN_POOL.map((c) => c.id);

function check(condition: unknown, msg: string): asserts condition {
  if (!condition) throw Error(msg);
}
function validate(ids: Team) {
  check(ids.length && new Set(ids).size === ids.length && ids.every((id) => all.includes(id)), '名单错误 ' + key(ids));
  check(ids.reduce((n, id) => n + size(id), 0) <= 5, '占位超限 ' + key(ids));
}
check(plans.length === 12 && new Set(plans.map((p) => p.id)).size === 12, '路线数');
for (const p of plans) {
  for (const grade of grades) validate(p.teams[grade]);
  check(['ward', 'relay', 'feast', 'pack', 'rush'].includes(p.drill), '未知战法');
  for (const t of [p.teams.S, p.teams.A]) check(t.includes(p.core) && t.includes(p.starter), '缺少搭档 ' + p.id);
}

const trainNames = ['血月营地', '刃桥守卫', '重甲攻城车', '北境巨兽', '禁卫审判', '四卫封锁'];
const testNames = ['岩隙伏兵', '死灵法阵', '噬魂者', '虚空猎场', '裂隙熔炉', '狂怒巨像', '机甲主宰'];
const seeds = new Set<number>();
function fixtures(names: string[], start: number, reps: number) {
  const random = mulberry(start);
  return names.flatMap((name, e) => {
    const regular = roster.find((r) => r.name === name);
    const boss = Object.values(BOSS_ENCOUNTERS).find((b) => b.name === name);
    check(regular || boss, '敌名错误 ' + name);
    const kind = boss ? 'boss' : regular!.kind === '精英' ? 'elite' : 'battle';
    const act = boss?.act ?? regular!.act;
    return Array.from({ length: 4 * reps }, (_, i) => {
      const zone = i % 4,
        hero = i % 3,
        // 轮换层位与词缀，避免把英雄固定在特定层或把同区固定为两种词缀。
        layerIndex = (hero + zone + Math.floor(i / 12) + e) % 3;
      const [layer, col] =
        kind === 'boss'
          ? [6, 0]
          : kind === 'elite'
            ? [
                [2, 0],
                [4, 0],
                [5, 1],
              ][layerIndex]
            : [
                [0, 0],
                [1, 0],
                [2, 2],
              ][layerIndex];
      const n: MapNode = { id: 'a' + act + '_l' + layer + '_c' + col, act, layer, col, kind, next: [], label: name };
      if (boss) n.bossId = boss.id;
      if (kind === 'elite') n.affixes = [AFFIX_IDS[(i + e + Math.floor(i / 8)) % AFFIX_IDS.length]];
      // 匹配实际遭遇和地区。地图仅保留单个合法层位，不结算招募、奖励或重试。
      for (let t = 0; t < 1000; t++) {
        const seed = Math.floor(random() * 4294967296);
        if (seeds.has(seed)) continue;
        const c = startExpedition(seed, hero);
        if (regionIndex(c) !== zone) continue;
        Object.assign(c.run, { nodes: [n], currentNodeId: n.id, act, layer });
        prepareMap(c);
        if (!boss && n.enemyName !== name) continue;
        check(c.edition === 35 && n.enemy?.length && !c.run.relics.length && !c.run.branches.length, '场景错误');
        seeds.add(seed);
        return { c, name, zone, hero, seed, layer, affix: n.affixes?.[0] };
      }
      throw Error('构造遭遇失败 ' + name);
    });
  });
}
const train = fixtures(trainNames, 1803501, 1);
const test = fixtures(testNames, 1803502, 6);
check(seeds.size === 192 && !trainNames.some((n) => testNames.includes(n)), '探索与验证串样');
type Batch = typeof train;
let simulations = 0;
// 敏感性复测只更换留出阵容星级；搜索仍按预登记的二星探索集锁定候选。
const maxed = (globalThis as unknown as { process: { argv: string[] } }).process.argv.includes('--max');
function fight(frame: Campaign, p: Plan, ids: Team, level: Lvl, read: boolean, max: boolean) {
  // launch 改变 phase 和 rngStep，用浅拷贝隔离；地图、卡表只读。
  const c: Campaign = {
    ...frame,
    drill: { id: p.drill as Drill, rank: 2 },
    run: {
      ...frame.run,
      phase: 'prep',
      team: ids.map((id, i) => ({ id, uid: i + 1, lvl: max ? 3 : id === p.core ? level : 2, xp: 0 })),
      nextUid: ids.length + 1,
    },
  };
  const l = launch(c),
    g = battle(c, l);
  const f = runBattle(g, read ? 'read' : 'auto');
  check(!f.clipped && !g.s.depth && g.s.result, '引擎异常 ' + key(ids) + ' ' + c.run.seed);
  const hp = (side: 0 | 1) => line(g.s, side).reduce((sum, u) => sum + u.hp + u.shield, 0);
  simulations++;
  return { r: f.win ? 'W' : f.draw ? 'D' : 'L', margin: hp(0) - hp(1) };
}
function score(batch: Batch, p: Plan, ids: Team, level: Lvl = 2, read = false) {
  let win = 0,
    draw = 0,
    margin = 0,
    results = '';
  for (const { c } of batch) {
    const x = fight(c, p, ids, level, read, maxed && batch === test);
    win += +(x.r === 'W');
    draw += +(x.r === 'D');
    margin += x.margin;
    results += x.r;
  }
  return { ids, win, draw, margin, results };
}
type Score = ReturnType<typeof score>;
function compare(a: Score, b: Score) {
  return (
    b.win - a.win ||
    b.draw - a.draw ||
    b.margin - a.margin ||
    (key(a.ids) < key(b.ids) ? -1 : key(a.ids) > key(b.ids) ? 1 : 0)
  );
}
function swaps(ids: Team) {
  const out: Team[] = [];
  for (let i = 0; i < ids.length; i++)
    for (let j = 0; j < i; j++) {
      const trial = [...ids];
      [trial[i], trial[j]] = [trial[j], trial[i]];
      out.push(trial);
    }
  return out;
}
function replacements(ids: Team, only?: string) {
  return ids.flatMap((x, i) =>
    only && only !== x
      ? []
      : all
          .filter((id) => !ids.includes(id) && CARDS[id].tier === CARDS[x].tier && size(id) === size(x))
          .map((id) => {
            const trial = [...ids];
            trial[i] = id;
            return trial;
          }),
  );
}
function paired(v: Score, ref: Score) {
  let gain = 0,
    lost = 0;
  for (let i = 0; i < ref.results.length; i++) {
    const a = v.results[i] === 'W',
      b = ref.results[i] === 'W';
    gain += +(a && !b);
    lost += +(!a && b);
  }
  check(v.results.length === ref.results.length && v.win - ref.win === gain - lost, '配对不一致');
  return { gain, lost };
}
function select(p: Plan) {
  const s = p.teams.S,
    memo = new Map<string, Score>();
  function get(ids: Team) {
    const k = key(ids);
    if (!memo.has(k)) {
      validate(ids);
      check(String(budget(ids)) === String(budget(s)), '预算不同');
      memo.set(k, score(train, p, ids));
    }
    return memo.get(k)!;
  }
  const replace = replacements(s, p.core).map(get).sort(compare)[0];
  const swap = swaps(s).map(get).sort(compare)[0];
  const expand = (ids: Team) => [...swaps(ids), ...replacements(ids)].filter((o) => key(o) !== key(s)).map(get);
  const top = expand(s).sort(compare).slice(0, 2);
  for (const row of top) expand(row.ids);
  const search = [...memo.values()].sort(compare)[0];
  check(replace && swap && search && !replace.ids.includes(p.core), '挑战者丢失');
  return { p, replace, swap, search, candidates: memo.size };
}
const challengers = plans.map(select);
function evaluate({ p, replace, swap, search, candidates }: ReturnType<typeof select>) {
  const s = p.teams.S;
  const base = score(test, p, s),
    manual = score(test, p, s, 2, true);
  function report(ids: Team, level: Lvl = 2) {
    const trainScore = score(train, p, ids, level);
    const v = score(test, p, ids, level);
    const read = score(test, p, ids, level, true);
    const names = ids.map((x) => CARDS[x].name);
    return {
      ...v,
      names,
      level: maxed ? 3 : level,
      budget: budget(ids),
      trainWin: trainScore.win,
      ...paired(v, base),
      read: { ...read, ...paired(read, manual) },
    };
  }
  const teams = Object.fromEntries(grades.map((g) => [g, report(p.teams[g])]));
  check(base.results === teams.S.results && manual.results === teams.S.read.results, '重演不一致');
  const variants = { replace: report(replace.ids), swap: report(swap.ids), search: report(search.ids) };
  for (const [k, v] of Object.entries({ replace, swap, search }))
    check(variants[k as keyof typeof variants].trainWin === v.win, '探索重演不一致');
  if (maxed) return { id: p.id, candidates, teams, ...variants };
  return { id: p.id, candidates, teams, ...variants, low: report(s, 1), high: report(s, 3) };
}
const routes = challengers.map(evaluate);
console.log(
  JSON.stringify({
    ...(maxed ? { allLevel: 3 } : {}),
    n: test.length,
    trainN: train.length,
    simulations,
    blocks: test.map((x) => String(x.seed)),
    enemies: test.map((x) => x.name),
    scenes: test.map(({ c, ...rest }) => ({ ...rest, act: c.run.act })),
    routes,
  }),
);
