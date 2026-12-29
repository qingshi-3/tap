// pnpm exec vite-node scripts/expedition-feast-lab.ts -- 180 179000 aware duo
// V3.2 进程内对照。最后一项 duo / trio 调整引荐门槛，实际旅程保留旧战斗。
// games 按局计，field 用新援编号验证同场。rows 取全部符合条件的战前副本，包含直接招募。
// 排除罗盘、三星收割者与第一幕。duo 仅指无侍从，trio 指有侍从，按场分组。
// auto 原站位；base 推荐站位；trained 二星新兵给一层；single 任意星给一层；scale 星级最多两层。
// front 是三人仍在场但只把收割者和新兵放最前，给一层。rescue / lost 与同战 base 比较。
// 未触发时按未吞、碎盾、沉默、格挡发生、未见格挡分组。碎盾和沉默是事件线索。
import { currentNode } from '../src/core/v2/run';
import { CARDS } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { mixes } from '../src/expedition/mix';
import { battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { runBattle, runOne } from './expedition-run';
const [n = '120', offset = '179000', policy = 'aware', entry = 'trio'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !Number.isSafeInteger(+n) ||
  +n <= 0 ||
  !Number.isSafeInteger(+offset) ||
  +offset < 0 ||
  !['aware', 'pivot', 'duo', 'trio'].includes(policy) ||
  !['duo', 'trio'].includes(entry)
)
  throw Error('参数为地图数、起始编号、购物策略 aware/pivot/duo/trio 和引荐门槛 duo/trio');
const hire = 'ninemoons',
  partner = 'recruit',
  shield = 'squire';

const required = entry === 'duo' ? [partner] : [shield, partner];
mixes.find((m) => m.hire === hire)!.partners = required;
const prep = CARDS[hire].on!.prep!;
let mode = 'base';
CARDS[hire].on!.prep = (s, u, p, A) => {
  if (u.side || mode === 'base') return prep(s, u, p, A);
  return prep(s, u, p, {
    ...A,
    devour(state, eater, victim, options) {
      const ate = A.devour(state, eater, victim, options);
      if (ate && victim.id === partner && (mode !== 'trained' || victim.lvl >= 2) && A.useOnce(eater, 'mealShield', 1))
        A.addBlock(state, eater, mode === 'scale' ? Math.min(2, victim.lvl) : 1, { src: victim.uid, why: 'meal' });
      return ate;
    },
  });
};
const tally = () => ({
  fights: 0,
  ate: 0,
  follow: 0,
  self: 0,
  any: 0,
  wins: 0,
  rescue: 0,
  lost: 0,
  unfed: 0,
  shattered: 0,
  silenced: 0,
  blocked: 0,
  noBlockHit: 0,
});
const rows: Record<string, ReturnType<typeof tally>> = {};
function test(c: Campaign, trio: boolean, variant: string, base = false) {
  const r = c.run,
    node = currentNode(r)!,
    stats = (rows[(trio ? 'trio' : 'duo') + '_' + variant] ??= tally());
  if (variant !== 'auto') {
    const order = (trio && variant !== 'front' ? [shield, hire, partner] : [hire, partner]).map(
      (id) => r.team.find((u) => u.id === id)!,
    );
    r.team = [...order, ...r.team.filter((u) => !order.includes(u))];
  }
  mode = variant === 'auto' ? 'base' : variant;
  const g = battle(c, launch(c, node.kind === 'boss' && (r.act > 0 || r.lives < 3)));
  let ate = false,
    follow = false,
    self = false,
    shatter = false,
    silence = false,
    blocked = false;
  const result = runBattle(g, 'read', undefined, ({ s }) => {
    for (const e of s.log) {
      const victim = s.units[Number(e.uid)];
      if (victim?.side === 0 && [hire, shield].includes(victim.id)) {
        if (e.t === 'shatter') shatter = true;
        if (e.t === 'hit' && e.blockUsed) blocked = true;
        if (e.t === 'silence') silence = true;
      }
      if (s.units[Number(e.src)]?.side !== 0 || s.units[Number(e.src)].id !== hire) continue;
      if (e.t === 'devour' && s.units[Number(e.uid)]?.id === partner) ate = true;
      if (ate && e.t === 'attack' && e.label === '援击') follow = true;
      if (ate && e.t === 'attack' && e.label === '格挡反击') self = true;
    }
  });
  mode = 'base';
  if (!follow && !self) {
    if (!ate) stats.unfed++;
    else if (shatter) stats.shattered++;
    else if (silence) stats.silenced++;
    else if (blocked) stats.blocked++;
    else stats.noBlockHit++;
  }
  stats.fights++;
  stats.ate += +ate;
  stats.follow += +follow;
  stats.self += +self;
  stats.any += +(follow || self);
  stats.wins += +result.win;
  if (!['base', 'auto'].includes(variant)) {
    stats.rescue += +(!base && result.win);
    stats.lost += +(base && !result.win);
  }
  return result.win;
}
const games = {
  n: 0,
  wins: 0,
  duo: 0,
  trio: 0,
  offered: 0,
  picked: 0,
  bought: 0,
  unique: 0,
  cut: 0,
  field: 0,
  competitors: 0,
  third: 0,
};
for (let i = +offset; i < +offset + +n; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    let duo = false,
      trio = false;
    const rosters: number[][] = [];
    const j = runOne(seed, hero, {
      ...recommended,
      edition: 32,
      build:
        policy === 'aware' || policy === 'pivot'
          ? policy
          : { core: policy === 'duo' ? [hire, partner] : [shield, hire, partner], weight: 8 },
      relicBuild: 'aware',
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      onField: (_, uids) => rosters.push(uids),
      beforeLaunch(c) {
        const r = c.run;
        if (
          !r.act ||
          r.relics.includes('r_compass') ||
          ![hire, partner].every((id) => r.team.some((x) => x.id === id)) ||
          r.team.some((x) => x.id === hire && x.lvl === 3)
        )
          return;
        const has = r.team.some((x) => x.id === shield);
        duo ||= !has;
        trio ||= has;
        test(structuredClone(c), has, 'auto');
        const base = test(structuredClone(c), has, 'base');
        if (has) test(structuredClone(c), has, 'front', base);
        for (const variant of ['trained', 'single', 'scale']) test(structuredClone(c), has, variant, base);
      },
    });
    if (rosters.length !== j.fights.length) throw Error('名册与战斗场次不同步');
    games.n++;
    games.wins += +j.win;
    games.duo += +duo;
    games.trio += +trio;
    const offers = j.shops.filter((v) => v.cross?.includes(hire));
    games.offered += +(offers.length > 0);
    games.picked += +offers.some((v) => v.invited === hire);
    const hires = j.shops.filter(
      (v) => v.hired && v.invited === hire && offers.some((o) => o.act === v.act && o.invited === hire),
    );
    games.bought += +(hires.length > 0);
    games.unique += +hires.some((v) => v.hireUid);
    games.field += +hires.some(
      (v) =>
        v.hireUid &&
        j.fights.some((f, index) => rosters[index].includes(v.hireUid!) && required.every((id) => f.ids.includes(id))),
    );
    games.competitors += +offers.some((v) => v.invited === hire && v.bought.length > 0 && !v.hired);
    games.third += +offers.some((v) => v.act === 2);

    games.cut += +hires.some(
      (v) =>
        v.hireUid && v.invited === hire && v.sold.some((id) => id === partner || (entry !== 'duo' && id === shield)),
    );
  }
console.log(JSON.stringify({ n, offset, policy, entry, games, rows }, null, 2));
