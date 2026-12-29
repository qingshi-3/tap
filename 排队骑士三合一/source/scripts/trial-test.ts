// pnpm exec vite-node scripts/trial-test.ts
import { CFG, freeSlots, line } from '../src/core/v2/engine';
import { encounters } from '../src/trial/encounters';
import { actions, create, forecast, heroes, rules, step, teams, type Action, type Game } from '../src/trial/game';
import { variant, begin, buy, merge, move, price, reroll, sell, settle, type Journey } from '../src/trial/journey';
import { finish, review } from '../src/trial/review';

let context = '整备';
function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(`[${context}] ${reason}`);
}
function same(a: unknown, b: unknown, why: string) {
  check(JSON.stringify(a) === JSON.stringify(b), why);
}
const save = (j: Journey): Journey => JSON.parse(JSON.stringify(j));
const launch = (j: Journey) => create(j.team, j.stage, j.hero, j.rule, j.seed, variant(j));
const boss = encounters.length - 1;

// 商店、跨列空位、同名合成及重载后的后续随机序列。
{
  const j = begin(0, 1, 2, 71);
  const first = j.offers[0],
    target = j.team.findIndex((u) => u.id === first);
  const before = save(j);
  buy(j, -1);
  sell(j, 9);
  move(j, 1, -1);
  merge(j, 0, 0);
  merge(j, 0, 1);
  same(j, before, '非法操作修改了存档');
  buy(j, 0);
  buy(j, 0);
  check(j.gold === before.gold - price(first) && j.bench.length === 1 && !j.offers[0], '购买或重复扣款');
  merge(j, 5, target);
  check(j.team[target].xp === 1, '第一次合入应保留经验');
  settle(j, true);
  check(j.offers.includes(first), '差一张升级的队员未补货');
  buy(j, j.offers.indexOf(first));
  merge(j, 5, target);
  same(j.team[target], { id: first, lvl: 2, xp: 0 }, '三合一');
  j.bench = [{ id: first, lvl: 2, xp: 0 }];
  merge(j, 5, target);
  same(j.team[target], { id: first, lvl: 3, xp: 0 }, '两张二级合成三级');
  const unit = j.team[0];
  move(j, 0, 8);
  move(j, 5, 1);
  check(j.team[1] === unit && j.bench[0].id === before.team[2].id, '空位应压紧，实位应互换');
  settle(j, true);
  const restored = save(j);
  reroll(j);
  reroll(restored);
  same(j, restored, '读档后补货序列变化');
  j.gold = 100;
  for (let i = 0; i < 3; i++) buy(j, i);
  const full = save(j);
  buy(j, 3);
  same(j, full, '替补满员时购买');
  sell(j, 5);
  check(j.gold > full.gold && j.bench.length === 3, '售卖未生效');
  for (let i = 0; i < 10; i++) sell(j, 0);
  check(j.team.length === 1, '应保留至少一名出战单位');
}

// 单独控制胜负验证路线，避免以固定数值或特定英雄胜率为前提。
{
  let j = begin(2, 0, 0, 17);
  const hearts = j.hearts;
  settle(j, false);
  check(j.hearts === hearts - 1 && j.stage === 1, '败局应扣心前进');
  for (let i = 1; i < boss; i++) {
    j = save(j);
    check(j.stage === i && launch(j).stage === i && j.offers.every(Boolean), '关卡或进货错误');
    settle(j, true);
  }
  check(j.stage === boss && encounters[boss].kind === '首领', '末战应为首领');
  settle(j, false);
  check(j.stage === boss && j.status === 'prep' && j.hearts === hearts - 2, '首领重试');
  const retry = save(j);
  settle(retry, true);
  check(retry.status === 'won' && retry.wins === boss, '重试成功');
  const lost = save(j);
  settle(lost, false);
  check(lost.status === 'lost' && lost.hearts === 0, '耗尽生命');
  for (const end of [lost, retry]) {
    const before = save(end);
    buy(end, 0);
    sell(end, 0);
    reroll(end);
    move(end, 0, 1);
    settle(end, true);
    same(end, before, '终局应冻结');
  }
}

function reject(g: Game, a: Action) {
  g.s.log.length = 0;
  const before = JSON.stringify(g);
  let threw = false;
  try {
    step(g, a);
  } catch {
    threw = true;
  }
  check(threw && JSON.stringify(g) === before, '无效操作应拒绝并保留原状态');
}

// 用耐打的队伍隔离规则检查，伤害和怪物数值可自由调节。
const squad = Array.from({ length: 5 }, () => ({ id: 'squire', lvl: 3 as const }));
context = '三种干预规则';
{
  const g = create(squad, boss, 0, 0, 1);
  reject(g, { skill: 0, target: g.s.lines[0][0] });
  reject(g, { skill: 0, target: g.s.lines[1][0] });
  const quota = g.stock;
  for (let i = 0; i < quota; i++) {
    const a = actions(g)[0];
    check(a, '号令用完前无可用技能');
    step(g, a);
    check(g.stock === quota - i - 1, '号令次数扣除错误');
  }
  check(!g.s.result && !actions(g).length, '号令用完仍可行动');
  const energy = create(squad, boss, 0, 1, 2);
  step(energy, actions(energy)[0]);
  check(!actions(energy).length, '能量不足应休息');
  step(energy);
  check(actions(energy).length, '蓄能后应恢复');
  const alternate = create(squad, boss, 0, 2, 3);
  const first = actions(alternate)[0];
  step(alternate, first);
  check(actions(alternate).length && actions(alternate).every((a) => a.skill !== first.skill), '同招休息一轮');
  step(alternate);
  check(
    actions(alternate).some((a) => a.skill === first.skill),
    '轮替后应恢复原技能',
  );
}
context = '投桩与爆破';
{
  const g = create(squad, 0, 1, 0, 4);
  const target = g.s.lines[0][3];
  reject(g, { skill: 1, target });
  step(g, { skill: 0, target });
  const post = line(g.s, 0).find((u) => u.obstacle);
  check(post && post.size === 0 && freeSlots(g.s, 0) === 0, '满编时的铁桩占位');
  check(g.s.lines[0][g.s.lines[0].indexOf(target) - 1] === post.uid, '铁桩未插在目标前');
  reject(g, { skill: 0, target });
  const victims = g.s.lines[1].slice(0, 2);
  step(g, { skill: 1, target: post.uid });
  check(!g.s.lines[0].includes(post.uid), '爆破后残留铁桩');
  same(
    g.s.log.filter((e) => e.t === 'cast' && e.src === post.uid).map((e) => e.uid),
    victims,
    '爆破目标',
  );
  const summon = create([{ id: 'snowchaser' }], 0, 1, 0, 5);
  check(
    actions(summon).some((a) => a.skill === 1 && summon.s.units[a.target].token),
    '召唤物应可爆破',
  );
}

context = '预告、援护与抢杀';
{
  const guards = ['sworn', 'sworn', 'sworn', 'wall', 'sworn'].map((id) => ({ id }));
  const g = create(guards, 0, 2, 0, 6);
  const next = forecast(g, 1);
  step(g);
  same(forecast(g), next, '下一轮预告不一致');
  check(next?.aim === 'tail', '首场应教学射击队尾');
  g.s.log.length = 0;
  const guard = g.s.lines[0].at(-2);
  step(g);
  same(g.s.log.find((e) => e.t === 'intent')?.targets, [guard], '队尾狙击应由盾墙援护');
  const kill = create(guards, 0, 2, 0, 6);
  step(kill);
  const archer = line(kill.s, 1).at(-1)!;
  check(forecast(kill)?.source === archer.id, '射手预告缺失');
  archer.hp = 1;
  kill.s.log.length = 0;
  step(kill, { skill: 1, target: kill.s.lines[0][1] });
  check(archer.dead && !kill.s.log.some((e) => e.t === 'intent'), '抢杀后敌方仍释放了预告技能');
}

function integrity(g: Game) {
  const s = g.s;
  check(s.phase === (s.result ? 'end' : 'window') && s.depth === 0, '未完成结算');
  check(g.stock >= 0 && Number.isFinite(g.stock), '非法行动资源');
  const ids = new Set<number>();
  for (const side of [0, 1] as const) {
    check(freeSlots(s, side) >= 0, '队列超出容量');
    let posts = 0;
    for (const u of line(s, side)) {
      check(!ids.has(u.uid) && u.side === side && !u.dead, '单位重复、错队或阵亡残留');
      ids.add(u.uid);
      check(u.hp > 0 && u.hp <= u.maxHp && Number.isFinite(u.maxHp) && Number.isFinite(u.atk), '血量或攻击异常');
      if (u.obstacle) posts++;
      check(u.size === (u.obstacle ? 0 : 1), '占位异常');
    }
    check(posts <= 1, '重复投桩');
  }
}

// 逐轮清日志。重演只比较当轮事件及结算后的纯数据，绝不复制累计历史。
let turns = 0,
  commands = 0,
  intents = 0;
function fight(g: Game, seed: number, replay?: Game): boolean {
  integrity(g);
  for (let i = 0; !g.s.result; i++) {
    check(i < CFG.maxRounds, '战斗未结束');
    const options = actions(g);
    for (const a of options) {
      const u = g.s.units[a.target];
      check(g.s.lines[0].includes(a.target) && !u.dead && heroes[g.hero].skills[a.skill], '非法技能或目标');
      if (g.hero === 0) check((a.skill === 1) === (g.s.lines[0][0] === a.target), '骑将目标错误');
      if (g.hero === 1 && a.skill === 1) check(u.token, '爆破命中普通单位');
      if (g.rule === 2) check(a.skill !== g.last, '技能连续使用');
    }
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    const a = seed % 4 === 0 ? undefined : options[Math.floor((seed / 4294967296) * options.length)];
    const expected = forecast(g);
    const r = g.s.round;
    g.s.log.length = 0;
    step(g, a);
    turns++;
    if (a) commands++;
    const actual = g.s.log.filter((e) => e.t === 'intent');
    intents += actual.length;
    check(actual.length <= 1 && g.s.log.filter((e) => e.t === 'command').length === (a ? 1 : 0), '每轮意图或操作重复');
    if (!a) check(!!expected === !!actual.length, '自动交锋预告与释放不符');
    if (actual.length) {
      const e = actual[0];
      check(
        expected && e.label === expected.name && g.s.units[Number(e.src)].id === expected.source,
        '预告来源或技能错误',
      );
      check(Array.isArray(e.targets) && e.targets.length > 0, '预告没有结算目标');
    }
    check(g.s.round === r + 1 || g.s.result, '回合停滞');
    integrity(g);
    if (replay) {
      replay.s.log.length = 0;
      step(replay, a);
      same(g, replay, '同种子重演结果不一致');
    }
    g.s.log.length = 0;
  }
  check(actions(g).length === 0 && !forecast(g), '结束后仍有技能或意图');
  return g.s.result === 'win';
}

// 从整备到结算的真实联动。胜负由引擎决定，遇到败局按实际规则继续。
for (let f = 0; f < teams.length; f++) {
  context = `${teams[f].name}完整冒险`;
  let j = begin(f, f % heroes.length, f % rules.length, 90 + f);
  const maxBattles = boss + j.hearts;
  for (let n = 0; j.status === 'prep'; n++) {
    check(n < maxBattles, '路线卡死');
    for (const [i, id] of j.offers.entries()) {
      const target = j.team.findIndex((u) => u.id === id && u.lvl < 3);
      if (target < 0 || j.gold < price(id)) continue;
      buy(j, i);
      merge(j, 5, target);
    }
    const copy = save(j);
    const won = fight(launch(j), j.seed, launch(copy));
    same(j, copy, '战斗污染整备数据');
    settle(j, won);
    j = save(j);
  }
}

context = '寻找可复现的关键轮';
{
  const g = launch(begin(0, 0, 0, 124));
  const past: Game[] = [];
  while (!g.s.result) {
    past.push(structuredClone(g));
    step(g);
    g.s.log.length = 0;
  }
  const snapshot = structuredClone(past);
  const hint = review(past, g, true);
  check(g.s.result === 'lose' && hint?.kind === 'retry', '演练未找出关键轮');
  same(past, snapshot, '试算污染回退记录');
  const c = past[hint.index];
  const order = actions(c).find((a) => finish(c, a).result === 'win');
  check(order, '提示对应的回合没有获胜解法');
  const after = structuredClone(c);
  step(after, order);
  const replay = past.slice(0, hint.index + 1);
  while (!after.s.result) {
    replay.push(structuredClone(after));
    step(after);
  }
  check(after.s.result === 'win', '改写结局失败');
  same(review(replay, after, false), { index: hint.index, kind: 'turn' }, '翻盘轮定位不准');
  console.log('长弓哨卡 · 第', hint.index + 1, '轮翻盘，指令', order);
}

const trials = 3000;
for (let i = 0; i < trials; i++) {
  const f = i % teams.length,
    h = Math.floor(i / teams.length) % heroes.length;
  const r = Math.floor(i / (teams.length * heroes.length)) % rules.length;
  const stage = Math.floor(i / (teams.length * heroes.length * rules.length)) % encounters.length;
  context = `seed=${i + 1} 队=${f} 英雄=${h} 规则=${r} 关=${stage}`;
  const j = begin(f, h, r, Math.imul(i + 1, 0x9e3779b1) >>> 0);
  for (let k = 0; k < stage; k++) settle(j, true);
  if (i % 5 === 0) {
    buy(j, 2);
    move(j, 5, i % 4);
  }
  move(j, (i >>> 2) % 5, (i >>> 4) % 5);
  for (let k = 0; k < j.team.length; k++) {
    if (k < stage) j.team[k].lvl = (i + k) % 7 ? 2 : 3;
  }
  settle(j, fight(launch(j), i + 1));
}

context = '攻击前死亡清队列与英雄代价';
{
  const g = create(
    ['crawler', 'nightsorrow', 'bloodmoon', 'darkspine', 'shadowdancer'].map((id) => ({ id })),
    3,
    0,
    0,
    777,
  );
  step(g);
  g.s.log = [];
  step(g);
  const spell = g.s.log.findIndex((e) => e.t === 'cast' && e.label === '夜哀');
  const clash = g.s.log.findIndex((e) => e.t === 'attack' && e.label === 'clash');
  check(spell >= 0 && (clash < 0 || spell < clash), '处刑引发的亡语应先于交锋');
  const stake = create([{ id: 'wall' }, { id: 'stormkage' }], 0, 1, 0, 9);
  step(stake, { skill: 0, target: stake.s.lines[0][0] });
  check(line(stake.s, 0).at(-1)?.charge === 0, '部署铁桩误算补位');
  const guard = create([{ id: 'squire' }, { id: 'monk' }], 5, 0, 0, 9);
  step(guard);
  step(guard);
  check(
    guard.s.log.some((e) => e.t === 'insert'),
    '致命主炮未触发插队',
  );
  const blood = create([{ id: 'squire' }, { id: 'lion' }, { id: 'nightsorrow' }], 0, 2, 0, 9);
  step(blood);
  const first = line(blood.s, 0)[0];
  check(first.shield === 2, '未获得战狮护盾');
  blood.s.log = [];
  step(blood, { skill: 1, target: first.uid });
  check(
    blood.s.log.some((e) => e.t === 'damage' && e.kind === 'sacrifice' && e.n === 2 && e.absorbed === 0),
    '献祭代价被护盾抵消',
  );
}
console.log(`试玩验证通过，含 ${trials} 场随机战斗。共 ${turns} 轮，${commands} 次干预，${intents} 次意图结算。`);
