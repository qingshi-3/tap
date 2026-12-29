import { mulberry } from '../src/core/v2/teams';
import { recommended } from '../src/expedition/rules';
import { runOne, type Config } from './expedition-run';
import { paths } from '../src/expedition/paths';
import type { Build, Arrange } from './expedition-bot';
import { moveTeamUnit, type DiffId } from '../src/core/v2/run';

const args = (globalThis as unknown as { process: { argv: string[] } }).process.argv.slice(2).filter((a) => a !== '--');
const [
  shop = 'aware',
  formation = 'feast',
  relic = 'aware',
  number = '120',
  start = '61000',
  diff = 'normal',
  variant = 'base',
] = args;
const n = Number(number),
  offset = Number(start);
if (
  !Number.isSafeInteger(n) ||
  n < 1 ||
  !Number.isSafeInteger(offset) ||
  offset < 0 ||
  !['stats', 'aware', 'combo'].includes(shop) ||
  !['stats', 'aware'].includes(relic) ||
  !['byCard', 'feast', 'position'].includes(formation) ||
  !['normal', 'hard', 'nightmare'].includes(diff)
)
  throw Error('参数错误');
const config: Config = {
  ...recommended,
  edition: variant === 'base' ? 27 : 28,
  arrange: formation === 'position' ? 'feast' : (formation as Arrange),
  build: shop as Build,
  relicBuild: relic as Build,
  path: 'mixed',
  control: 'read',
  diff: diff as DiffId,
};
if (!['base', 'live'].includes(variant)) throw Error('未知版本');
// 只观察己方站位、公开牌面，不读战果。吞噬、逆向罗盘的布局保留给原来的策略。
if (formation === 'position')
  config.beforeLaunch = (c) => {
    const r = c.run,
      t = r.team;
    const pos = (id: string) => t.findIndex((u) => u.id === id);
    if (r.relics.includes('r_compass') || pos('ninemoons') >= 0 || pos('gloomchaser') >= 0) return;
    if (pos('siren') >= 0 && pos('drake') > pos('snowchaser') && pos('snowchaser') >= 0)
      moveTeamUnit(r, pos('drake'), pos('snowchaser'));
    if (
      pos('seeker') >= 0 &&
      t.length > 1 &&
      t[0].id !== 'seeker' &&
      !['seismic', 'chakri', 'juggernaut', 'ironcliffe'].includes(t[0].id)
    ) {
      moveTeamUnit(r, pos('seeker'), 1);
      return;
    }
    if (['panda', 'stepper'].includes(t[0].id)) {
      const rear = pos('fanblade') > 0 ? pos('fanblade') : pos('fox');
      if (rear > 1) moveTeamUnit(r, rear, 1);
    }
    if (t[0].id === 'squire' && pos('recruit') > 1) moveTeamUnit(r, pos('recruit'), 1);
    if (t[0].id === 'squire' && pos('templar') > 1) moveTeamUnit(r, pos('templar'), 1);
  };
const runs: ReturnType<typeof runOne>[] = [];
for (let i = offset; i < offset + n; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) runs.push(runOne(seed, hero, config));
}
const pct = (k: number, total = runs.length) => +((100 * k) / total).toFixed(2);
const win = pct(runs.filter((r) => r.win).length);
const core = pct(
  runs.filter((r) => r.fights.some((f) => paths.some((p) => p.core.every((id) => f.ids.includes(id))))).length,
);
const bosses = [0, 1, 2].map((act) => {
  const f = runs.flatMap((r) => r.fights.filter((f) => !f.retry && f.kind === 'boss' && f.act === act));
  const played: Record<string, number> = {};
  for (const battle of f) for (const id of battle.ids) played[id] = (played[id] ?? 0) + 1;
  return {
    reached: f.length,
    win: pct(f.filter((b) => b.win).length, f.length),
    frequent: Object.entries(played)
      .sort((a, b) => b[1] - a[1])
      .slice(0, 10)
      .map(([id, k]) => [id, pct(k, f.length)]),
    mix: +(f.reduce((sum, b) => sum + b.synergy, 0) / f.length).toFixed(2),
  };
});
const outcomes = runs.map((r) => Number(r.win)).join('');
console.log(JSON.stringify({ variant, shop, formation, relic, n, offset, diff, win, core, bosses, outcomes }));
