// pnpm exec vite-node scripts/expedition-fuzz.ts -- [场数=3600] [用例起点=0]
// 固定种子直接构造战前极端阵容。每场从头再跑一次，第二次每轮在英雄窗口做 JSON 存取。
import { CARDS, RUN_POOL } from '../src/core/v2/cards';
import { BRANCHES, CFG, line } from '../src/core/v2/engine';
import { RELIC_LIST } from '../src/core/v2/relics';
import type { MapNode } from '../src/core/v2/run';
import { AFFIX_IDS, BOSS_ENCOUNTERS, mulberry, type Rng } from '../src/core/v2/teams';
import type { Lvl } from '../src/core/v2/types';
import { roster } from '../src/expedition/encounters';
import { begin, battle, launch, prepareMap } from '../src/expedition/rules';
import { actions, heroes, step, type Game } from '../src/trial/game';

const args = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2).filter((a) => a !== '--');
const count = Number(args[0] ?? 3600),
  offset = Number(args[1] ?? 0);
function check(value: unknown, why: string): asserts value {
  if (!value) throw Error(why);
}
check(
  Number.isSafeInteger(count) &&
    count > 0 &&
    Number.isSafeInteger(offset) &&
    offset >= 0 &&
    Number.isSafeInteger(offset + count),
  '场数或用例起点不合法',
);
const base = 0x25ef2026;
const bosses = Object.values(BOSS_ENCOUNTERS);
const relicIds = RELIC_LIST.map((r) => r.id);
const pick = <T>(rng: Rng, items: readonly T[]) => items[Math.floor(rng() * items.length)];
function sample<T>(rng: Rng, items: readonly T[], n: number) {
  const pool = [...items],
    out: T[] = [];
  while (out.length < n && pool.length) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

const patterns = [
  ['gravity', 'snowchaser', 'voice', 'fenrir', 'wolfraven'],
  ['crawler', 'daemongate', 'nightsorrow', 'shadowdancer', 'darkspine'],
  ['ninemoons', 'gloomchaser', 'bloodmoon', 'crawler', 'shadowdancer'],
  ['monk', 'stepper', 'seeker', 'fanblade', 'stormkage'],
  ['squire', 'templar', 'recruit', 'sunriser', 'maiden'],
  ['beetle', 'bonechill', 'daemongate', 'drake', 'voice'],
  ['juggernaut', 'crawler', 'nightsorrow', 'shadowdancer'],
];
function setup(index: number, seed: number) {
  const rng = mulberry(seed);
  const c = begin(
    seed,
    pick(rng, [0, 1, 2]),
    rng() < 0.75 ? 'relay' : 'open',
    pick(rng, ['scaled', 'three', 'two', 'duet', 'craft', 'pact', 'cover'] as const),
    pick(rng, ['normal', 'hard', 'nightmare'] as const),
    'lean',
    ([undefined, 27, 28, 29, 30, 31, 32, 33, 34, 35] as const)[Math.floor(index / 7) % 10],
  );
  c.crown = ([undefined, 'alternate', 'opening', 'twice'] as const)[index % 4];
  const r = c.run;
  const slot = index % (roster.length + bosses.length);
  const boss = bosses[slot - roster.length],
    encounter = roster[slot];
  r.act = (boss ?? encounter).act;
  if ((c.edition ?? 26) >= 33 && r.act)
    c.drill = { id: pick(rng, ['rush', 'ward', 'pack', 'feast', 'relay'] as const), rank: pick(rng, [0, 1, 2]) };
  const node: MapNode = {
    id: 'fuzz',
    act: r.act,
    layer: boss ? 6 : pick(rng, [0, 2, 4]),
    col: pick(rng, [0, 1, 2]),
    kind: boss ? 'boss' : encounter.kind === '精英' ? 'elite' : 'battle',
    next: [],
    label: '压力测试',
    affixes: sample(rng, AFFIX_IDS, pick(rng, [0, 1, 1, 2, 2, 3, 8])),
  };
  if (boss) node.bossId = boss.id;
  r.nodes = [node];
  r.currentNodeId = node.id;
  r.phase = 'prep';
  c.preparedAct = -1;
  prepareMap(c);
  r.relics = sample(rng, relicIds, pick(rng, [0, 2, 4, 5, 6, 10, 26]));
  r.branches = sample(
    rng,
    Object.keys(BRANCHES).filter((k) => BRANCHES[k].hero === r.hero),
    pick(rng, [0, 1, 2]),
  );

  // 保持整备人口与巨型数合法。混合指定连锁、单人队、随机阵和极端等级。
  const ids = RUN_POOL.map((u) => u.id);
  const candidates = index % 3 === 0 ? pick(rng, patterns) : [ids[index % ids.length]];
  const level = pick(rng, [1, 3, 0, 0]);
  const selected: string[] = [];
  let room = rng() < 0.08 ? 1 : CFG.capacity + Number(r.relics.includes('r_drum'));
  let giant = false;
  for (const id of [...candidates, ...sample(rng, ids, ids.length)]) {
    const card = CARDS[id],
      size = card.size ?? 1;
    if (
      size > room ||
      (giant && size > 1) ||
      (room === size && selected.every((k) => CARDS[k].obstacle) && card.obstacle)
    )
      continue;
    selected.push(id);
    room -= size;
    if (size > 1) giant = true;
    if (!room) break;
  }
  r.team = selected.map((id) => ({ uid: r.nextUid++, id, xp: 0, lvl: (level || pick(rng, [1, 2, 3])) as Lvl }));
  const l = launch(c, rng() < 0.5);
  const g = battle(c, l);
  return { g, name: boss?.id ?? node.enemyName!, team: l.mine, upgrades: l.branches };
}

const cards = new Set<string>(),
  levels = new Set<string>(),
  relics = new Set<string>(),
  affixes = new Set<string>();
const opponents = new Set<string>(),
  skills = new Set<string>(),
  branches = new Set<string>();
const events = new Map<string, number>();
const totals = { win: 0, lose: 0, draw: 0, giant: 0, obstacle: 0, rounds: 0, maxRound: 0, maxEvents: 0, maxRoster: 0 };
const errors = new Map<string, { count: number; first: string }>();
const config = JSON.stringify(CFG);
function verify(g: Game, stock: number, used: number) {
  const s = g.s;
  check(s.expedition === true, '远征模式未开启');
  check(s.phase === (s.result ? 'end' : 'window'), '阶段与结果不符');
  check(s.depth === 0 && !s.inClash && !s.inDeathrattle && !Object.keys(s.reg).length, '事件处理状态残留');
  check(g.stock === stock - used && g.stock >= 0 && s.stats.heroActions === used, '号令计数错误');
  check(s.round <= CFG.maxRounds && s.log.length < 10000, '轮次或单轮日志异常膨胀');
  const present = new Set<number>();
  for (const side of [0, 1] as const) {
    check(s.frontUid[side] === (s.lines[side][0] ?? 0), '队首缓存未同步');
    for (const uid of s.lines[side]) {
      const u = s.units[uid];
      check(
        !present.has(uid) && u?.side === side && !u.dead && u.hp > 0 && u.hp <= u.maxHp,
        '重复、阵亡或血量异常的在场单位',
      );
      present.add(uid);
    }
  }
  for (const b of s.banished ?? []) {
    const u = s.units[b.uid];
    check(!present.has(b.uid) && u?.side === b.side && !u.dead && u.hp > 0, '放逐状态与场上冲突');
    check(s.result || b.returnRound > s.round, '放逐到期未归队');
    present.add(b.uid);
  }
  for (const u of Object.values(s.units)) {
    check(u.dead !== present.has(u.uid), '单位存活与队列归属冲突');
    check(
      [u.hp, u.maxHp, u.atk, u.armor, u.block, u.shield, u.stun, u.burn ?? 0, u.charge].every(Number.isSafeInteger),
      '数值状态出现非整数',
    );
    check(u.shield >= 0 && u.block >= 0 && u.atk >= 0 && u.stun >= 0 && u.maxHp > 0, '数值状态越界');
  }
  const alive = ([0, 1] as const).map((side) => line(s, side).some((u) => !u.obstacle));
  if (!s.result) check(alive.every(Boolean), '交锋窗口存在无作战单位方');
  else {
    check(!actions(g).length, '结算后还可使用号令');
    check(!s.banished?.some((b) => !alive[b.side] && !s.units[b.uid].obstacle), '尚有放逐中的作战单位却已清场结算');
    const result =
      !alive[0] && !alive[1]
        ? 'draw'
        : !alive[1]
          ? 'win'
          : !alive[0]
            ? 'lose'
            : s.round >= CFG.maxRounds
              ? 'draw'
              : null;
    check(s.result === result, '胜负与场上状态不符');
  }
}

let context = '';
function simulate(index: number, seed: number, replay: boolean) {
  const { g: initial, name, team, upgrades } = setup(index, seed);
  let g = initial;
  const rng = mulberry(seed ^ 0x7135afe1),
    stock = g.stock,
    trace: string[] = [];
  const input = { index, seed, name, team, hero: g.hero, stock, affixes: g.s.affixes, relics: g.s.relics, upgrades };
  const orders: string[] = [];
  let used = 0,
    relay = 0,
    deaths = 0;
  if (!replay) {
    opponents.add(name);
    upgrades.forEach((id) => branches.add(id));
    for (const u of team) {
      cards.add(u.id);
      levels.add(u.id + ':' + u.lvl);
    }
    totals.giant += Number(team.some((u) => (CARDS[u.id].size ?? 1) > 1));
    totals.obstacle += Number(team.some((u) => CARDS[u.id].obstacle));
    g.s.affixes?.forEach((id) => affixes.add(id));
    g.s.relics?.forEach((id) => relics.add(id));
  }
  for (let i = 0; ; i++) {
    const s = g.s;
    context = JSON.stringify({ ...input, round: s.round, orders });
    check(i <= CFG.maxRounds, '战斗步数超限');
    verify(g, stock, used);
    for (const e of s.log) {
      if (e.t === 'death' && s.units[Number(e.uid)].side === 0) deaths++;
      if (e.t === 'attack' && e.label === '接力') {
        relay++;
        if (!replay) events.set('relayHit', (events.get('relayHit') ?? 0) + 1);
      }
      if (!replay) events.set(e.t, (events.get(e.t) ?? 0) + 1);
    }
    check((s.allyDeaths ?? 0) === deaths && relay <= 1, '实际阵亡或接力次数异常');
    if (!replay) {
      totals.maxEvents = Math.max(totals.maxEvents, s.log.length);
      totals.maxRoster = Math.max(totals.maxRoster, s.lines[0].length);
    }
    // 比较每轮完整窗口状态和事件明细，不重复序列化每条事件携带的整场快照。
    const detail = s.log.map(({ snap: _, ...e }) => e);
    s.log = [];
    const serialized = JSON.stringify(g);
    trace.push(serialized + JSON.stringify(detail));
    if (s.result) {
      if (!replay) {
        totals[s.result]++;
        totals.rounds += s.round;
        totals.maxRound = Math.max(totals.maxRound, s.round);
      }
      return trace;
    }
    if (replay) g = JSON.parse(serialized) as Game;
    const opts = actions(g);
    const a = opts.length && rng() < 0.72 ? pick(rng, opts) : undefined;
    if (a) {
      used++;
      if (!replay) skills.add(g.hero + ':' + a.skill);
    }
    orders.push(a ? a.skill + '@' + a.target : '-');
    const before = g.s.round;
    step(g, a);
    check(g.s.result || g.s.round === before + 1, '战斗未正常推进');
  }
}

for (let i = offset; i < offset + count; i++) {
  const seed = (base + Math.imul(i + 1, 0x9e3779b1)) >>> 0;
  context = JSON.stringify({ index: i, seed });
  try {
    const trace = simulate(i, seed, false);
    const replay = simulate(i, seed, true);
    check(trace.length === replay.length && trace.every((frame, n) => frame === replay[n]), '固定种子重演不一致');
    check(JSON.stringify(CFG) === config, '共享引擎配置被改写');
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    const entry = errors.get(msg) ?? { count: 0, first: context };
    entry.count++;
    errors.set(msg, entry);
  }
}
const failed = [...errors.values()].reduce((a, item) => a + item.count, 0);
console.log(
  `固定种子 ${base} · 用例 ${offset}–${offset + count - 1} · ${count} 场及逐轮存取重演 · 成功 ${count - failed} · 失败 ${failed}`,
);
console.log(
  `覆盖 卡牌 ${cards.size}/${RUN_POOL.length} · 卡牌等级组合 ${levels.size} · 遭遇含首领 ${opponents.size} · 遗物 ${relics.size} · 词缀 ${affixes.size} · 英雄技能 ${skills.size}`,
);
console.log('派系', [...new Set([...cards].map((id) => CARDS[id].faction))], '分支', branches.size);
console.log('实测', totals);
const keys = [
  'deathrattle',
  'summon',
  'summonFail',
  'post',
  'devour',
  'revive',
  'banish',
  'unbanish',
  'phase2',
  'relayHit',
  'chaincap',
];
console.log('结算事件', Object.fromEntries(keys.map((k) => [k, events.get(k) ?? 0])));
for (const [message, issue] of errors) console.error(message, issue.count, '首次', issue.first);
check(!failed, `极端组合失败 ${failed} 场`);
if (count >= 3000) {
  check(
    cards.size === 52 && levels.size === 156 && opponents.size === roster.length + bosses.length,
    '卡池、等级或遭遇覆盖不足',
  );
  check(
    relics.size === relicIds.length && affixes.size === AFFIX_IDS.length && skills.size === heroes.length * 2,
    '遗物、词缀或英雄操作覆盖不足',
  );
  check(branches.size === Object.keys(BRANCHES).length, '英雄分支覆盖不足');
}
