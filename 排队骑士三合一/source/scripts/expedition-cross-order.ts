// 同队复制战斗，只移动收割者、侍从和新兵，保留费用、敌人、难度和出招策略。
import { currentNode } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { runBattle, runOne } from './expedition-run';
const target = ['squire', 'ninemoons', 'recruit'];
const tally = () => ({ fights: 0, ate: 0, follow: 0, wins: 0 });
const normal = tally(),
  guided = tally();
function test(c: Campaign, move: boolean) {
  const r = c.run,
    node = currentNode(r)!,
    stats = move ? guided : normal;
  if (move) {
    const order = target.map((id) => r.team.find((u) => u.id === id)!);
    r.team = [...order, ...r.team.filter((u) => !order.includes(u))];
  }
  const g = battle(c, launch(c, node.kind === 'boss' && (r.act > 0 || r.lives < 3)));
  let ate = false,
    follow = false;
  const result = runBattle(g, 'read', undefined, ({ s }) => {
    for (const e of s.log) {
      if (s.units[Number(e.src)]?.side !== 0 || s.units[Number(e.src)].id !== 'ninemoons') continue;
      if (e.t === 'devour' && s.units[Number(e.uid)]?.id === 'recruit') ate = true;
      if (ate && e.t === 'attack' && e.label === '援击') follow = true;
    }
  });
  stats.fights++;
  stats.ate += +ate;
  stats.follow += +follow;
  stats.wins += +result.win;
}
let games = 0;
for (let i = 179000; i < 179180; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    let seen = false;
    runOne(seed, hero, {
      ...recommended,
      edition: 31,
      build: 'pivot',
      relicBuild: 'aware',
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      beforeLaunch(c) {
        const r = c.run;
        if (
          !r.act ||
          r.relics.includes('r_compass') ||
          !target.every((id) => r.team.some((x) => x.id === id)) ||
          r.team.some((x) => x.id === 'ninemoons' && x.lvl === 3)
        )
          return;
        seen = true;
        test(structuredClone(c), false);
        test(structuredClone(c), true);
      },
    });
    games += +seen;
  }
console.log({ games, normal, guided });
