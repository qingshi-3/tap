// pnpm exec vite-node scripts/expedition-threat-test.ts -- study 250 81000
import { currentNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import type { UnitSpec, Lvl } from '../src/core/v2/types';
import { forecast, step } from '../src/trial/game';
import { begin, prepareMap, battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { adaptEncounter, roster, threatHint } from '../src/expedition/encounters';
import { runBattle, runOne } from './expedition-run';

const [mode, maps = '10', offset = '80100'] = (globalThis as unknown as { process: { argv: string[] } }).process.argv
  .slice(2)
  .filter((a) => a !== '--');

// 在相同 V2.8 旅程里只替换敌方出招表。跳过会改出招的疾令者和会删减队员的压制。
// Save 按原阵未胜、至少一个相邻对调可胜统计，Swing 也计入原阵赢而换位未胜的情况。
function study() {
  if (!Number.isSafeInteger(+maps) || +maps < 1 || !Number.isSafeInteger(+offset) || +offset < 0)
    throw Error('地图参数错误');
  const init = () => ({
    n: 0,
    oldWins: 0,
    newWins: 0,
    oldOnly: 0,
    newOnly: 0,
    oldSwing: 0,
    newSwing: 0,
    oldSave: 0,
    newSave: 0,
    oldStuck: 0,
    newStuck: 0,
  });
  const rows: Record<string, ReturnType<typeof init>> = {};
  const sample = (c: Campaign) => {
    const r = c.run,
      node = currentNode(r)!;
    if (
      !node.enemy ||
      !threatHint(node.enemy.map((x) => x.id)) ||
      node.affixes?.includes('haster') ||
      node.affixes?.includes('suppressor')
    )
      return;
    const prior = roster.find((e) => e.enemies[0].id === node.enemy![0].id)!;
    const modern = adaptEncounter(prior, r.act);
    const copy = structuredClone(c);
    const l = launch(copy);
    const evaluate = (e: typeof modern, mine: typeof l.mine) => {
      const g = battle(copy, { ...l, mine });
      g.cycle = e.cycle;
      return runBattle(g, 'read').win;
    };
    const orders = [l.mine];
    for (let i = 1; i < l.mine.length; i++) {
      const team = l.mine.slice();
      [team[i - 1], team[i]] = [team[i], team[i - 1]];
      orders.push(team);
    }
    const before = orders.map((mine) => evaluate(prior, mine));
    const after = orders.map((mine) => evaluate(modern, mine));
    const a = before[0],
      b = after[0];
    const s = (rows[prior.name] ??= init());
    s.n++;
    s.oldWins += Number(a);
    s.newWins += Number(b);
    s.oldOnly += Number(a && !b);
    s.newOnly += Number(b && !a);
    s.oldSwing += Number(before.some((v) => v !== a));
    s.newSwing += Number(after.some((v) => v !== b));
    s.oldSave += Number(!a && before.some(Boolean));
    s.newSave += Number(!b && after.some(Boolean));
    s.oldStuck += Number(!before.some(Boolean));
    s.newStuck += Number(!after.some(Boolean));
  };
  for (let i = +offset; i < +offset + +maps; i++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    for (let hero = 0; hero < 3; hero++)
      runOne(seed, hero, {
        ...recommended,
        edition: 28,
        build: 'aware',
        relicBuild: 'aware',
        path: 'mixed',
        arrange: 'feast',
        diff: 'normal',
        control: 'read',
        beforeLaunch: sample,
      });
  }
  console.log(JSON.stringify(rows));
}
function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}

// 通过准备地图和正式开战接口取得指定遭遇，避开初始牌组和路线选择的影响。
function fixture(id: string, edition: 28 | 29) {
  const e = roster.find((e) => e.enemies[0].id === 'exp_' + id)!;
  const c = begin(43, 0, 'veteran', 'cover', 'normal', 'aid', edition);
  const r = c.run;
  r.act = e.act;
  r.phase = 'prep';
  r.currentNodeId = 'demo';
  r.nodes = [
    { id: 'demo', kind: e.kind === '普通' ? 'battle' : 'elite', layer: 3, col: 0, label: '演练', act: r.act, next: [] },
  ];
  const n = r.nodes[0];
  for (let col = 0; col < 3; col++) {
    n.col = col;
    c.preparedAct = -1;
    prepareMap(c);
    if (n.enemyName === e.name) break;
  }
  if (n.enemyName !== e.name) throw Error('场景未匹配');
  const l = launch(c);
  const expected = edition === 29 ? adaptEncounter(e, e.act) : e;
  check(n.enemyHint?.includes(expected.hint), e.name + ' 预告与敌阵不同');
  check(l.foe.map((x) => x.id).join() === e.enemies.map((x) => x.id).join(), e.name + ' 存档敌阵变动');
  return (mine: UnitSpec[]) => {
    const g = battle(c, { ...l, mine });
    check(JSON.stringify(g.cycle) === JSON.stringify(expected.cycle), e.name + ' 本局出招表与预告不符');
    return g;
  };
}

const original = JSON.stringify(roster);
const changed = roster.filter((e) => adaptEncounter(e, e.act) !== e);
check(changed.length === 6 && changed.every((e) => e.act > 0), '只调整第二、三幕的六场遭遇');
let intents = 0;
for (const e of changed) {
  const ids = e.enemies.map((u) => u.id);
  check(threatHint(ids) && adaptEncounter(e, 0) === e, e.name + ' 缺少提示或改到了第一幕');
  const id = ids[0].slice(4);
  const team: UnitSpec[] = ['sworn', 'sworn', 'sworn'].map((id) => ({ id, lvl: 3 }));
  const live = fixture(id, 29);
  fixture(id, 28)(team);
  const adjusted = adaptEncounter(e, e.act);
  for (const [i, t] of adjusted.cycle.entries()) {
    if (!t) continue;
    const g = live(team);
    g.s.round = i;
    check(
      forecast(g)?.name === t.name && (t.effect !== 'crush' || (i > 0 && !adjusted.cycle[i - 1])),
      e.name + ' 错误预告或缺少重击准备轮',
    );
    const ally = g.s.lines[0].slice();
    const foe = g.s.lines[1].find((uid) => g.s.units[uid].id === t.source);
    check(foe, e.name + ' 出招者缺席');
    const muted = structuredClone(g);
    muted.s.units[foe].silenced = true;
    step(muted);
    check(!muted.s.log.some((x) => x.t === 'intent'), e.name + ' 沉默仍出招');
    const slots = { front: [ally[0]], second: [ally[1]], tail: ally.slice(-1), two: ally.slice(0, 2), self: [foe] };
    step(g);
    const event = g.s.log.find((x) => x.t === 'intent');
    check(
      event?.src === foe && event.label === t.name && JSON.stringify(event.targets) === JSON.stringify(slots[t.aim]),
      e.name + ' 落点错误',
    );
    intents++;
  }
}
check(!threatHint([]) && !threatHint(['boss_wolfpunch']) && JSON.stringify(roster) === original, '旧版遭遇变动');
if (!mode) console.log('六场遭遇地图、战前预告、沉默和目标校验通过，覆盖招式', intents);

// 样例通过搜索找出，使用普通难度的原始敌阵强度，无遗物、无词缀、无支援、不下令。
// 同一队只换一处，两个对手各有一种摆法获胜。另一种摆法在该场未胜。
function compare(ids: string[], levels: Lvl[], change: [number, number | string], opponents: [string, string]) {
  const mine = ids.map((id, i) => ({ id, lvl: levels[i] })),
    alt = mine.slice();
  const [from, to] = change;
  if (typeof to === 'string') alt[from] = { id: to, lvl: alt[from].lvl };
  else [alt[from], alt[to]] = [alt[to], alt[from]];
  const outcomes = opponents.map((id) => {
    const make = fixture(id, 29);
    return [mine, alt].map((team) => runBattle(make(team), 'auto').win);
  });
  if (!mode) console.log(opponents, ids, change, outcomes);
  check(outcomes[0][0] && !outcomes[0][1] && !outcomes[1][0] && outcomes[1][1], '两种摆法应对不同敌人');
}
compare(['wolfraven', 'fanblade', 'squire', 'templar', 'lion'], [1, 2, 1, 1, 2], [1, 2], ['worm', 'centurion']);
compare(['stormkage', 'templar', 'seeker', 'siren', 'snowchaser'], [1, 1, 1, 2, 2], [4, 'wall'], ['bone', 'centurion']);
compare(['snowchaser', 'wolfraven', 'fanblade', 'lion', 'seeker'], [2, 2, 3, 3, 3], [1, 4], ['horn', 'reaper']);
compare(
  ['fox', 'vanguard', 'seeker', 'beetle', 'nightsorrow'],
  [2, 3, 3, 2, 3],
  [4, 'stormkage'],
  ['reaper', 'vanguard'],
);
if (mode === 'study') study();
else if (mode) throw Error('未知模式');
