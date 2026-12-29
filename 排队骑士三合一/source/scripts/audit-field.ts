// 从真实三幕旅程截取两场，替换名单并封存；每个排法共用同一地图的战前状态。
import plans from './audit-plans.json';
import { fired, classify, type Plan } from './audit-signals';
import { CARDS } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { currentNode } from '../src/core/v2/run';
import type { LogEntry, Drill } from '../src/core/v2/types';
import { regionIndex } from '../src/expedition/regions';
import { battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { runOne, runBattle } from './expedition-run';
function frames(start: number, n: number) {
  const out: Campaign[] = [];
  for (let i = start; out.length < n * 2; i++) {
    if (i > start + 5 * n) throw Error('第三幕首领抵达率异常');
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    const pair: Campaign[] = [];
    runOne(seed, (i - start) % 3, {
      ...recommended,
      edition: 35,
      diff: 'normal',
      path: 'mixed',
      arrange: 'feast',
      control: 'read',
      build: 'aware',
      beforeLaunch(c) {
        if (c.run.act !== 2 || c.attempt) return;
        if (!pair.length || currentNode(c.run)!.kind === 'boss') pair.push(structuredClone(c));
      },
    });
    if (pair.length === 2) out.push(...pair);
  }
  return out;
}
function permutations(ids: string[]): string[][] {
  if (!ids.length) return [[]];
  return ids.flatMap((id) => permutations(ids.filter((x) => x !== id)).map((t) => [id, ...t]));
}
let fights = 0;
function score(frames: Campaign[], p: Plan, ids: string[], read: boolean) {
  const stars = [...new Set([p.core, p.starter, ...ids])].filter((id) => ids.includes(id)).slice(0, 2);
  let results = '',
    signals = '',
    ready = '';
  for (const x of frames) {
    const c: Campaign = {
      ...x,
      drill: { id: p.drill as Drill, rank: 2 },
      run: {
        ...x.run,
        hand: [],
        team: ids.map((id, i) => ({ id, uid: i + 1, lvl: stars.includes(id) ? 3 : 2, xp: 0 })),
        nextUid: ids.length + 1,
      },
    };
    const l = launch(c, currentNode(c.run)!.kind === 'boss'),
      before = classify(p, l);
    const g = battle(c, l),
      log: LogEntry[] = [];
    const v = runBattle(g, read ? 'read' : 'auto', undefined, (t) => log.push(...t.s.log));
    if (v.clipped || !g.s.result) throw Error('战斗截断');
    results += v.win ? 'W' : v.draw ? 'D' : 'L';
    signals += before.pair && fired(p, g.s, log) ? '1' : '0';
    ready += before.ready ? '1' : '0';
    fights++;
  }
  return {
    ids,
    names: ids.map((id) => CARDS[id].name),
    stars,
    results,
    signals,
    ready,
    win: results.split('W').length - 1,
    hits: signals.split('1').length - 1,
  };
}
const train = frames(3850002, 12),
  snapshot = JSON.stringify(train);
const chosen = plans.map((p) => {
  const rows = permutations(p.teams.S).map((order) => score(train, p, order, false));
  rows.sort((a, b) => b.win - a.win || b.hits - a.hits || (a.ids.join('/') < b.ids.join('/') ? -1 : 1));
  return { p, pick: rows[0], tried: rows.length };
});
if (JSON.stringify(train) !== snapshot) throw Error('污染训练副本');
const test = frames(4850002, 96),
  locked = JSON.stringify(test);
if (new Set([...train, ...test].map((x) => x.run.seed)).size !== 108) throw Error('串样');
const routes = chosen.map(({ p, pick, tried }) => {
  const scores = Object.fromEntries(
    Object.entries({ ...p.teams, order: pick.ids }).map(([g, t]) => [g, score(test, p, t, true)]),
  );
  if (JSON.stringify(scores.S) !== JSON.stringify(score(test, p, p.teams.S, true))) throw Error('重演偏移');
  return { id: p.id, tried, pick, scores };
});
if (JSON.stringify(test) !== locked) throw Error('污染测试副本');
const keys = (frames: Campaign[]) =>
  frames.map((c) => ({
    seed: c.run.seed,
    h: c.hero,
    area: regionIndex(c),
    node: c.run.currentNodeId,
    enemy: currentNode(c.run)?.bossId ?? currentNode(c.run)?.enemyName,
    relics: c.run.relics,
  }));
console.log(JSON.stringify({ train: keys(train), test: keys(test), fights, routes }));
