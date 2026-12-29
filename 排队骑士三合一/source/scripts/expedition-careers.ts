// pnpm exec vite-node scripts/expedition-careers.ts -- 30 200 119000 0 honor
// 同一地图、统帅和完整存档，在第二幕第一次能做选择的战前分流。未能分流者单列。
// plain 组沿用普通训练/同名和售旧换新。honor 组两边各用一次相同的授勋资格。
import { CARDS } from '../src/core/v2/cards';
import { currentNode, teamSlotsUsed, maxTeamSlots, type RunUnit } from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import { affinity } from '../src/expedition/links';
import {
  acquire,
  canTrain,
  grow,
  honor,
  honorCandidates,
  honorPrice,
  invitation,
  invite,
  recommended,
  successors,
  type Campaign,
} from '../src/expedition/rules';
import { quality } from './expedition-bot';
import { runOne, type Config } from './expedition-run';

const [version = '30', count = '100', offset = '119000', bonus = '0', method = version === '29' ? 'plain' : 'honor'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['29', '30', '31'].includes(version) ||
  !Number.isSafeInteger(+count) ||
  +count <= 0 ||
  !Number.isSafeInteger(+offset) ||
  +offset < 0 ||
  !Number.isFinite(+bonus) ||
  +bonus < 0 ||
  !['honor', 'plain'].includes(method) ||
  (version === '29' && method !== 'plain')
)
  throw Error('参数错误');
function check(ok: unknown, text: string): asserts ok {
  if (!ok) throw Error(text);
}

const trained = (u: RunUnit) => (u.lvl === 3 ? 5 : u.lvl === 2 ? 2 + u.xp : u.xp);
const freshScore = (id: string, mates: string[]) => quality(id, mates, 'aware');
function decision(c: Campaign, prior: Set<number>) {
  const r = c.run;
  if (r.tavernMode || r.gold < honorPrice || r.team.length < 2) return;
  // 29 版没有授勋，仅查询资格时借用 30 版条件。其余版本使用自己的正式规则。
  const view: Campaign = c.edition === 29 ? { ...c, edition: 30 } : c;
  const old = honorCandidates(view)
    .filter((u) => prior.has(u.uid))
    .sort((a, b) => b.xp - a.xp || a.uid - b.uid)[0];
  if (!old) return;
  const mates = r.team.filter((u) => u.uid !== old.uid).map((u) => u.id);
  const pool = successors(view).flatMap((k) => {
    const o = r.shop[k];
    if (o.price > r.gold) return [];
    return [{ id: o.id, k, price: o.price, score: freshScore(o.id, mates) }];
  });
  const best = pool.sort((a, b) => b.score - a.score)[0];
  if (!best) return;
  return { old, best, mates, full: teamSlotsUsed(r) === maxTeamSlots(r) };
}

// 旧规则下先尝试培养：喂一次经验，或原价买一张同名合入。没有来源时保留原阵，交给常规策略。
// 升星如触发引荐，仍在合法候选中择取面板与当前配合较高者，购买按通用策略决定。
function train(c: Campaign, u: RunUnit) {
  const r = c.run;
  if (r.xp > 0 && canTrain(c, u)) check(grow(c, u.uid, 'xp'), '旧队员训练失败');
  else {
    const slot = r.shop.findIndex((o) => !o.sold && o.id === u.id && o.price <= r.gold);
    if (slot < 0) return;
    const uid = r.nextUid;
    check(acquire(c, slot, []), '购买同名失败');
    if (r.nextUid !== uid) check(grow(c, u.uid, uid), '同名合入失败');
  }
  if (c.pending !== undefined) {
    const lead = r.team.find((x) => x.uid === c.pending)!;
    const mine = r.team.map((x) => x.id);
    const picks = invitation(c, lead.id).sort((a, b) => freshScore(b, mine) - freshScore(a, mine));
    check(invite(c, lead.id, picks[0]), '引荐处理失败');
  }
}

const roster = () => ({
  paid: 0,
  actions: 0,
  first: 0,
  three: 0,
  act2Boss: 0,
  act2Present: 0,
  act3: 0,
  last: 0,
  lastPresent: 0,
  lastThree: 0,
  lastHigh: 0,
  win: 0,
});
const summary = () => ({
  n: 0,
  both: 0,
  keepOnly: 0,
  swapOnly: 0,
  neither: 0,
  bothLast: 0,
  distinct: 0,
  lastKeep: 0,
  lastSwap: 0,
  firstKeep: 0,
  firstSwap: 0,
  keep: roster(),
  swap: roster(),
});
const groups: Record<string, ReturnType<typeof summary>> = {};
const skipped = { act1Loss: 0, noOld: 0, noOffer: 0 };
function compare(seed: number, hero: number) {
  let snapshot = '';
  const keys: string[] = [];
  function play(switching: boolean) {
    const build = { core: [] as string[], weight: +bonus };
    const arm = roster();
    let target = 0,
      firstWin: boolean | undefined,
      lastTeam = '',
      prior = new Set<number>(),
      reached = false,
      oldAvailable = false;
    const config: Config = {
      ...recommended,
      edition: +version as Campaign['edition'],
      arrange: 'feast',
      path: 'mixed',
      control: 'read',
      diff: 'normal',
      relicBuild: 'aware',
      build,
      entered(c) {
        const r = c.run;
        if (r.act === 1) reached = true;
        if (target || r.act !== 1 || r.phase !== 'prep') return;
        if (r.team.some((u) => prior.has(u.uid) && u.lvl === 2 && CARDS[u.id].tier <= 2)) oldAvailable = true;
        const pick = decision(c, prior);
        if (!pick) return;
        const { old, best, full, mates } = pick;
        if (!switching) {
          const oldFit = affinity(old.id, mates),
            newFit = affinity(best.id, mates);
          snapshot = JSON.stringify(c);
          keys.push(
            'all',
            'oldTier' + CARDS[old.id].tier,
            'newTier' + CARDS[best.id].tier,
            'xp' + old.xp,
            full ? 'full' : 'vacancy',
            newFit > 0 ? 'linked' : 'solo',
            oldFit > newFit ? 'betterKeep' : oldFit < newFit ? 'betterSwap' : 'equalFit',
            'old:' + old.id,
            'new:' + best.id,
            CARDS[old.id].faction,
          );
          // 复核影步忍徒与血月祭司的样本重叠。只按分流时的队伍分组。
          if (old.id === 'stepper') keys.push(best.id === 'bloodmoon' ? 'stepperToBloodmoon' : 'stepperToOthers');
          if (best.id === 'bloodmoon') {
            if (old.id !== 'stepper') keys.push('othersToBloodmoon');
            keys.push(
              mates.some((id) => id === 'ninemoons' || id === 'gloomchaser') ? 'bloodmoonWithEater' : 'bloodmoonAlone',
            );
          }
        } else check(snapshot === JSON.stringify(c), '同图存档偏离');
        const beforeGold = r.gold,
          pos = r.team.indexOf(old),
          xp = trained(old);
        target = switching ? r.nextUid : old.uid;
        const id = switching ? best.id : old.id;
        if (method === 'honor') {
          check(
            honor(c, old.uid, switching ? best.k : undefined),
            '授勋失败 ' + JSON.stringify({ seed, hero, old, best }),
          );
          check(r.team[pos].lvl === (switching ? 2 : 3), '授勋等级异常');
          check(beforeGold - r.gold === (switching ? best.price : honorPrice), '授勋扣费异常');
          check(c.pending === undefined && c.honorAct === r.act, '授勋资格消耗异常');
        } else if (switching) {
          check(acquire(c, best.k, [old.uid]) && beforeGold - r.gold === best.price - 1, '普通接替失败');
        } else train(c, old);
        const picked = r.team[pos];
        check(picked.uid === target && picked.id === id, '目标身份或位置变化');
        if (switching) check(![...r.team, ...r.hand].some((u) => u.uid === old.uid), '旧人仍在');
        arm.paid = beforeGold - r.gold;
        arm.actions = Number(switching || trained(picked) > xp);
        arm.three = Number(picked.lvl === 3);
        build.core.push(id);
      },
      beforeLaunch(c) {
        const r = c.run,
          n = currentNode(r)!;
        if (!r.act && n.kind === 'boss') prior = new Set(r.team.map((u) => u.uid));
        if (!target) return;
        // 以原 uid 追踪，重买同名不算保留。压制时按正式规则从前往后分配出战格。
        let room = maxTeamSlots(r) - Number(n.affixes?.includes('suppressor') ?? false);
        const active = r.team.filter((u) => {
          const size = CARDS[u.id].size ?? 1;
          if (room < size) return false;
          room -= size;
          return true;
        });
        const person = active.find((u) => u.uid === target);
        if (firstWin === undefined) arm.first = Number(!!person);
        if (person?.lvl === 3) arm.three = 1;
        if (r.act === 2) arm.act3 = 1;
        if (n.kind !== 'boss' || c.attempt > 0) return;
        if (r.act === 1) {
          arm.act2Boss = 1;
          arm.act2Present = Number(!!person);
        }
        if (r.act === 2) {
          arm.last = 1;
          arm.lastPresent = Number(!!person);
          arm.lastThree = Number(person?.lvl === 3);
          arm.lastHigh = active.filter((u) => CARDS[u.id].tier >= 3).length;
          lastTeam = active
            .map((u) => u.id)
            .sort()
            .join(',');
        }
      },
      afterFight(_c, f) {
        if (target && firstWin === undefined) firstWin = f.win;
      },
    };
    const result = runOne(seed, hero, config);
    arm.win = Number(result.win);
    if (!target) {
      if (!reached) skipped.act1Loss++;
      else if (!oldAvailable) skipped.noOld++;
      else skipped.noOffer++;
      return;
    }
    check(firstWin !== undefined, '分流后没有出战');
    return { arm, firstWin, lastTeam };
  }
  const keep = play(false);
  if (!keep) return '-';
  const swap = play(true);
  check(swap, '重演无法分流');
  for (const key of keys) {
    const group = (groups[key] ??= summary());
    group.n++;
    for (const k of Object.keys(keep.arm) as Array<keyof typeof keep.arm>) {
      group.keep[k] += keep.arm[k];
      group.swap[k] += swap.arm[k];
    }
    if (keep.arm.win && swap.arm.win) group.both++;
    else if (keep.arm.win) group.keepOnly++;
    else if (swap.arm.win) group.swapOnly++;
    else group.neither++;
    if (keep.lastTeam && swap.lastTeam) {
      group.bothLast++;
      group.distinct += Number(keep.lastTeam !== swap.lastTeam);
      if (keep.arm.win && !swap.arm.win) group.lastKeep++;
      if (!keep.arm.win && swap.arm.win) group.lastSwap++;
    }
    if (keep.firstWin && !swap.firstWin) group.firstKeep++;
    if (!keep.firstWin && swap.firstWin) group.firstSwap++;
  }
  return String(keep.arm.win + 2 * swap.arm.win);
}
// 每图三位统帅依次排列，- 未分流，0 皆败，1 留用独赢，2 接替独赢，3 皆胜。
let outcomes = '';
for (let i = +offset; i < +offset + +count; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) outcomes += compare(seed, hero);
}
const total = groups.all ?? summary();
check(total.n + Object.values(skipped).reduce((a, b) => a + b, 0) === 3 * +count, '总计偏离');
check(total.keep.win === total.keepOnly + total.both && total.swap.win === total.swapOnly + total.both, '胜负计数异常');
console.log(
  JSON.stringify({
    edition: +version,
    method,
    maps: +count,
    offset: +offset,
    bonus: +bonus,
    skipped,
    groups,
    outcomes,
  }),
);
