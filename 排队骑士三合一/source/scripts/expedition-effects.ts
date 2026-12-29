// 在最终的真实旅程中，固定同一战的队伍、敌阵、支援和种子，仅回退六张牌的战斗规则。
import { currentNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { battle, launch, recommended } from '../src/expedition/rules';
import { runOne, runBattle, type Config } from './expedition-run';

const [build = 'aware', count = '150', start = '76000'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((a) => a !== '--');
if (
  (build !== 'aware' && build !== 'stats' && build !== 'combo') ||
  !Number.isSafeInteger(+count) ||
  +count < 1 ||
  !Number.isSafeInteger(+start) ||
  +start < 0
)
  throw Error('参数错误');
const stats = () => ({ fights: 0, changed: 0, winOnly: 0, lossOnly: 0 });
const all = stats(),
  boss = stats();
const labels = ['格挡反击', '换位突袭', '换位狐火', '影舞', '狼鸦', '冰爆'];
const counts = Object.fromEntries(labels.map((id) => [id, 0]));
let cleared = 0;
const config: Config = {
  ...recommended,
  edition: 28,
  build,
  relicBuild: 'aware',
  path: 'mixed',
  control: 'read',
  diff: 'normal',
  arrange: 'feast',
  beforeLaunch(c) {
    const clone = structuredClone(c),
      r = clone.run;
    const isBoss = currentNode(r)?.kind === 'boss';
    const l = launch(clone, isBoss && (r.act > 0 || r.lives < 3));
    const a: string[] = [],
      b: string[] = [];
    const now = runBattle(battle(clone, l), 'read', a);
    const prior = runBattle(battle({ ...clone, edition: 27 }, l), 'read', b);
    const changed = a.join('\n') !== b.join('\n');
    for (const entry of isBoss ? [all, boss] : [all]) {
      entry.fights++;
      if (changed) entry.changed++;
      if (now.win && !prior.win) entry.winOnly++;
      if (!now.win && prior.win) entry.lossOnly++;
    }
    for (const id of labels)
      if (a.some((line) => ['attack', 'cast'].includes(line.split(' ')[1]) && line.split(/ +/)[2] === id)) counts[id]++;
  },
};
for (let i = +start; i < +start + +count; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) cleared += Number(runOne(seed, hero, config).win);
}
console.log(JSON.stringify({ build, count: +count, start: +start, cleared, all, boss, counts }));
