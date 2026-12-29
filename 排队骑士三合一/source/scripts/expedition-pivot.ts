// pnpm exec vite-node scripts/expedition-pivot.ts -- [地图数] [起点] [aware|stats] [27|28]
// 取第二、三幕首次进入战斗节点的首屏商店，每种打法每站至多选一张。对照试算不改变后续旅程。
import { CARDS } from '../src/core/v2/cards';
import { benchFromTeam, currentNode, moveTeamUnit, type RunUnit } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { paths } from '../src/expedition/paths';
import { acquire, battle, launch, recommended, type Campaign } from '../src/expedition/rules';
import { runBattle, runOne } from './expedition-run';

const [count = '100', offset = '60000', build = 'aware', version = '27'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((v) => v !== '--');
if (
  !Number.isSafeInteger(+count) ||
  +count <= 0 ||
  !Number.isSafeInteger(+offset) ||
  +offset < 0 ||
  !['aware', 'stats'].includes(build) ||
  !['27', '28'].includes(version)
)
  throw Error('参数错误');
const stats = () => ({
  n: 0,
  gold: 0,
  keepOnly: 0,
  buyOnly: 0,
  movedKeepOnly: 0,
  movedBuyOnly: 0,
  escape: 0,
  hintOnly: 0,
  fixedOnly: 0,
  hintRescue: 0,
  hintLoss: 0,
  rawMatched: 0,
  rawOnly: 0,
  coreOnly: 0,
});
const rows: Record<string, ReturnType<typeof stats>> = {};
const samples: Record<string, object> = {};
const raw = (id: string, lvl = 1) => {
  const d = CARDS[id];
  return ((d.atk * 1.34 + d.hp * 0.52 + (d.armor ?? 0) * 1.6) * (lvl + 1)) / 2;
};
let shops = 0,
  withChoice = 0,
  canSave = 0,
  opportunities = 0;
function examine(c: Campaign) {
  const r = c.run,
    node = currentNode(r)!;
  if (r.phase !== 'prep' || r.tavernMode || !r.act || node.affixes?.includes('suppressor')) return;
  shops++;
  const owned = [...r.team, ...r.hand].map((u) => u.id);
  const offers = r.shop.flatMap((o, k) =>
    !o.sold && o.price <= r.gold && !owned.includes(o.id) && !CARDS[o.id].size ? [{ ...o, k }] : [],
  );
  const choices = paths.flatMap((p) => {
    const absent = p.core.filter((id) => !r.team.some((u) => u.id === id));
    const offer = offers.find((o) => o.id === absent[0]);
    if (absent.length !== 1 || !offer) return [];
    // 固定换下非核心单格中星级最低、同星面板最低的一人。
    const target = r.team
      .filter((u) => !p.core.includes(u.id) && !CARDS[u.id].size)
      .sort((a, b) => a.lvl - b.lvl || raw(a.id) - raw(b.id))[0];
    return target ? [{ p, offer, target }] : [];
  });
  if (!choices.length) return;
  opportunities++;
  const targetPos = (u: RunUnit) => r.team.indexOf(u);
  function buy(k: number, u: RunUnit) {
    const copy = structuredClone(c),
      state = copy.run;
    if (benchFromTeam(state, u.uid) || !acquire(copy, k, [])) return;
    const pos = targetPos(u);
    if (pos !== state.team.length - 1 && !moveTeamUnit(state, state.team.length - 1, pos))
      throw Error('无法放回原位置');
    if (
      state.team[pos].id !== r.shop[k].id ||
      state.team.length !== r.team.length ||
      !state.hand.some((x) => x.uid === u.uid)
    )
      throw Error('换人不合法');
    return copy;
  }
  // 记录原位置胜负及只移动同一格角色时是否有任一位置可胜，后者仅用于估计站位上限。
  const play = (source: Campaign, pos: number) => {
    const copy = structuredClone(source),
      l = launch(copy, node.kind === 'boss');
    const win = (mine: typeof l.mine) => runBattle(battle(copy, { ...l, mine }), 'read').win;
    const fixed = win(l.mine);
    const movable =
      fixed ||
      l.mine.some((_, i) => {
        if (i === pos) return false;
        const mine = l.mine.slice();
        mine.splice(i, 0, ...mine.splice(pos, 1));
        return win(mine);
      });
    return { fixed, movable };
  };
  let any = false,
    saves = false;
  for (const { p, offer, target } of choices) {
    const pivot = buy(offer.k, target);
    if (!pivot) continue;
    any = true;
    const pos = targetPos(target),
      original = play(c, pos),
      chosen = play(pivot, pos);
    const newcomer = pivot.run.team[pos];
    // 同一货架、同价、同星、同一人下场时，另一张无法补齐任何图鉴核心的高面板单格牌。
    const plain = offers
      .filter((o) => o.price === offer.price && !choices.some((x) => x.offer.id === o.id))
      .sort((a, b) => raw(b.id) - raw(a.id))[0];
    const control = plain && buy(plain.k, target);
    const other = control?.run.team[pos].lvl === newcomer.lvl ? play(control, pos) : null;
    // 按牌面相邻规则安排新兵，其余人的相对顺序不变。此选择不读取试算的胜负。
    const planned = structuredClone(pivot);
    const line = planned.run.team.filter((_, i) => i !== pos);
    const before = (id: string) => line.findIndex((u) => u.id === id);
    const tail = line.length;
    const slot =
      (
        {
          squire: before('templar'),
          templar: before('squire') + 1,
          lion: tail,
          sworn: 0,
          panda: before('fanblade'),
          fanblade: before('panda') + 1,
          seeker: 1,
          talon: tail,
          ninemoons: before('bloodmoon'),
          bloodmoon: before('ninemoons') + 1,
          nightsorrow: 0,
          shadowdancer: tail,
          snowchaser: p.id === 'overflow' ? 0 : tail,
          voice: tail,
          siren: tail,
          drake: tail,
        } as Record<string, number>
      )[newcomer.id] ?? pos;
    if (slot !== pos && !moveTeamUnit(planned.run, pos, slot)) throw Error('提示站位越界');
    const hinted = slot === pos ? chosen.fixed : play(planned, slot).fixed;
    const escape = !original.movable && chosen.movable;
    if (escape) {
      saves = true;
      samples[p.id] ??= {
        seed: r.seed,
        hero: c.hero,
        node: node.id,
        enemy: node.enemyName,
        before: r.team.map((u) => u.id + ' ' + u.lvl),
        pos,
        offer: offer.id,
        price: offer.price,
        lvl: newcomer.lvl,
        fixed: chosen.fixed,
        slot,
        hinted,
      };
    }
    for (const key of ['total', 'act' + (r.act + 1), node.kind, p.id, 'out' + target.lvl + 'in' + newcomer.lvl]) {
      const s = (rows[key] ??= stats());
      s.n++;
      s.gold += r.gold - pivot.run.gold;
      s.keepOnly += Number(original.fixed && !chosen.fixed);
      s.buyOnly += Number(!original.fixed && chosen.fixed);
      s.movedKeepOnly += Number(original.movable && !chosen.movable);
      s.movedBuyOnly += Number(escape);
      s.escape += Number(!original.movable);
      s.hintOnly += Number(hinted && !chosen.fixed);
      s.fixedOnly += Number(!hinted && chosen.fixed);
      s.hintRescue += Number(hinted && !original.fixed);
      s.hintLoss += Number(!hinted && original.fixed);
      if (other) {
        s.rawMatched++;
        s.rawOnly += Number(other.movable && !chosen.movable);
        s.coreOnly += Number(chosen.movable && !other.movable);
      }
    }
  }
  if (any) withChoice++;
  if (saves) canSave++;
}
let cleared = 0;
for (let i = +offset; i < +offset + +count; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++)
    cleared += Number(
      runOne(seed, hero, {
        ...recommended,
        edition: version === '28' ? 28 : 27,
        arrange: 'feast',
        path: 'mixed',
        diff: 'normal',
        control: 'read',
        build: build === 'aware' ? 'aware' : 'stats',
        entered: examine,
      }).win,
    );
}
console.log(
  JSON.stringify({
    count: +count,
    offset: +offset,
    build,
    cleared,
    shops,
    opportunities,
    version,
    withChoice,
    canSave,
    rows,
    samples,
  }),
);
