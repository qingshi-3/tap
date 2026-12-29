// 只依据两轮内首招落点调位。既不读战果，也不重排整队。保持原旅程，按战独立比较。
import { currentNode, moveTeamUnit } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { firstThreat } from '../src/expedition/scout';
import { runOne, runBattle } from './expedition-run';

const [amount = '200', start = '96000'] = (globalThis as unknown as { process: { argv: string[] } }).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (!Number.isSafeInteger(+amount) || +amount < 1 || !Number.isSafeInteger(+start) || +start < 0)
  throw Error('参数无效');
const stats = () => ({ fights: 0, risk: 0, moved: 0, oldOnly: 0, newOnly: 0 });
const rows: Record<string, ReturnType<typeof stats>> = {};
function take(c: Campaign) {
  const n = currentNode(c.run)!;
  if (n.kind === 'boss' || !n.act || n.affixes?.includes('suppressor')) return;
  const play = (copy: Campaign) => battle(copy, launch(copy));
  const g = play(structuredClone(c)),
    t = firstThreat(g);
  if (!t || !['crush', 'arrow'].includes(t.move.effect)) return;
  const track = [(rows.total ??= stats()), (rows[n.enemyName!] ??= stats())];
  const exposed = (info: typeof t) => info.units.some((u) => !u.block && info.move.power >= u.hp + u.shield + u.armor);
  for (const x of track) x.fights++;
  if (!exposed(t)) return;
  for (const x of track) x.risk++;
  for (let i = 1; i < c.run.team.length; i++) {
    const copy = structuredClone(c);
    if (!moveTeamUnit(copy.run, i, i - 1)) throw Error('无效换位');
    const other = play(copy),
      u = firstThreat(other);
    if (!u || u.move.name !== t.move.name || u.round !== t.round || exposed(u)) continue;
    const a = runBattle(g, 'read').win,
      b = runBattle(other, 'read').win;
    for (const x of track) {
      x.moved++;
      x.oldOnly += Number(a && !b);
      x.newOnly += Number(!a && b);
    }
    break;
  }
}
for (let i = +start; i < +start + +amount; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++)
    runOne(seed, hero, {
      ...recommended,
      edition: 29,
      build: 'aware',
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      beforeLaunch: take,
    });
}
console.log(JSON.stringify({ start: +start, amount: +amount, rows }));
