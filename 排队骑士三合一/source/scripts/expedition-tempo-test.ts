// 每场复制同一战前阵容和随机序列，比较每轮停、初版择机停和实机关键轮。
// 跨战的资源、选路和购买只按每轮停推进。此处衡量同阵单场收益，不外推整局通关率。
import { mulberry } from '../src/core/v2/teams';
import { currentNode, leaveTavernNode } from '../src/core/v2/run';
import { startExpedition, enter, launch, battle, settle } from '../src/expedition/rules';
import { keyRound } from '../src/expedition/tempo';
import { actions, create, heroes, pauseForOrder, step, type Game } from '../src/trial/game';
import { chooseNode, reward, prepare } from './expedition-bot';
import { readRound } from './trial-policy';

function check(v: unknown, why: string): asserts v {
  if (!v) throw Error(why);
}

function sample(hero: number) {
  const g = create([{ id: 'sworn' }, { id: 'recruit' }], 0, hero, 0, 954);
  g.s.round = 1;
  g.cycle = [null];
  return g;
}

{
  const g = sample(0);
  const source = g.s.units[g.s.lines[1][0]];
  const target = g.s.units[g.s.lines[0][0]];
  target.hp = target.maxHp = 200;
  const before = JSON.stringify(g);
  check(!keyRound(g) && before === JSON.stringify(g), '安全轮预演应保持局面、号令和日志');
  g.s.round = 0;
  check(keyRound(g), '保留开场');
  g.s.round = 1;
  g.cycle = [{ name: '击退', source: source.id, effect: 'push', aim: 'front', power: 1 }];
  check(keyRound(g), '真实敌招');
  source.stun = 1;
  check(!keyRound(g), '冰冻时敌招不会释放');
  source.stun = 0;
  g.cycle = [null];
  target.hp = 1;
  target.block = target.armor = target.shield = 0;
  source.atk = 100;
  check(keyRound(g) === '危急', '队员将阵亡');
  g.stock = 0;
  check(!keyRound(g), '号令用尽无需确认');
}
{
  const g = sample(1);
  step(g, { skill: 0, target: g.s.lines[0][1] });
  check(keyRound(g) === '可爆破', '保留后排铁桩爆破时机');
}
for (const [id, expected] of [
  ['mech_helm', '施法'],
  ['boss_wolfpunch', '连击'],
  ['mech_wing', '冰冻'],
  ['mech_chassis', '变身'],
]) {
  const g = sample(0);
  const target = g.s.units[g.s.lines[0][0]];
  const source = g.s.units[g.s.lines[1][0]];
  source.id = id;
  source.charge = 2;
  target.hp = target.maxHp = 100;
  if (id === 'mech_chassis') {
    g.s.partsBroken = 1;
    source.hp = 1;
    target.atk = 10;
  }
  const reason = keyRound(g);
  check(reason === expected, id + '原生招式 ' + reason + ' 应为' + expected);
}
function play(g: Game, mode: 'manual' | 'simple' | 'key') {
  let stops = 0;
  g.s.log.length = 0;
  while (!g.s.result) {
    check(g.s.round < 32, '战斗超时');
    const legal = actions(g);
    const ask = legal.length && (mode === 'manual' || (mode === 'simple' ? pauseForOrder(g) : keyRound(g, legal)));
    if (ask) stops++;
    step(g, ask ? readRound(g, legal, false) : undefined);
    g.s.log.length = 0;
  }
  return { result: g.s.result, stops };
}
const summary = () => ({
  n: 0,
  boss: 0,
  bossLoss: 0,
  bossWins: 0,
  manual: 0,
  simple: 0,
  key: 0,
  simpleWins: 0,
  simpleLosses: 0,
  wins: 0,
  losses: 0,
});
function compare(initial: Game, stats: ReturnType<typeof summary>, boss: boolean) {
  const m = play(structuredClone(initial), 'manual');
  const s = play(structuredClone(initial), 'simple');
  const k = play(initial, 'key');
  if (boss) stats.boss++;
  stats.n++;
  stats.manual += m.stops;
  stats.simple += s.stops;
  stats.key += k.stops;
  if (m.result === 'win') {
    if (s.result !== 'win') stats.simpleLosses++;
    if (k.result !== 'win') {
      stats.losses++;
      if (boss) stats.bossLoss++;
    }
  } else {
    if (s.result === 'win') stats.simpleWins++;
    if (k.result === 'win') {
      stats.wins++;
      if (boss) stats.bossWins++;
    }
  }
  return m.result;
}
const args = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2).filter((a) => a !== '--');
const seeds = Number(args[0] ?? 8);
check(Number.isInteger(seeds) && seeds > 0, '请指定正整数种子数');
const rows = heroes.map(summary);
for (let i = 0; i < seeds; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(40000 + i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (const [hero, stats] of rows.entries()) {
    const c = startExpedition(seed, hero);
    const r = c.run;
    for (let n = 0; r.phase !== 'won' && r.phase !== 'lost'; n++) {
      check(n < 120, '节点循环');
      if (r.phase === 'map') enter(c, chooseNode(c, 'mixed'));
      else if (r.phase === 'reward') reward(c, 'aware');
      else if (r.phase === 'prep') {
        prepare(c, 'aware', 'feast');
        if (r.tavernMode) {
          leaveTavernNode(r);
          continue;
        }
        const boss = currentNode(r)!.kind === 'boss';
        const fight = battle(c, launch(c, boss && (r.act > 0 || r.lives < 3)));
        settle(c, compare(fight, stats, boss));
      } else throw Error('意外阶段 ' + r.phase);
    }
  }
}
console.log('种子', seeds, '每场同阵比较停顿次数及相对手动的独赢/独输场次');
for (const [i, stats] of rows.entries()) console.log(heroes[i].name, stats);
