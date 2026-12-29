// pnpm exec vite-node scripts/expedition-forks.ts -- 29 600 89000 first [squire|stepper|nightsorrow|snowchaser]
// first 只人工排一次分流首战，auto 从始至终用默认排位。两者使用相同的出令策略。
// 按实际初始队员筛选。每张图轮换一位统帅，同图同人比较两个选择。
// 让原机器人完成首战的购物、站位和出令。首战后首次整备优先训练指定初始队员。
// 仅在本局真实出现两位指定候选时分流。二次重演至引荐前，核对完整状态相同。
import { benchFromTeam, canAddToTeam, maxTeamSlots, moveTeamUnit, newV2Run, teamSlotsUsed } from '../src/core/v2/run';
import { openers } from '../src/expedition/openers';
import { mulberry } from '../src/core/v2/teams';
import { acquire, grow, invitation, invite, recommended, type Campaign } from '../src/expedition/rules';
import type { Game } from '../src/trial/game';
import { runOne, type Config, type Fight } from './expedition-run';

const [edition = '29', count = '600', start = '89000', mode = 'first', only = 'all'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
if (
  !['28', '29'].includes(edition) ||
  !Number.isSafeInteger(+count) ||
  +count < 1 ||
  !Number.isSafeInteger(+start) ||
  +start < 0 ||
  !['first', 'auto'].includes(mode)
)
  throw Error('参数错误');
const openings = [
  ['squire', 'recruit', 'whistler'],
  ['stepper', 'fanblade', 'fox'],
  ['nightsorrow', 'gloomchaser', 'darkspine'],
  ['snowchaser', 'voice', 'beetle'],
] as const;
type Opening = (typeof openings)[number];
if (only !== 'all' && !openings.some((o) => o[0] === only)) throw Error('起步牌错误');

// 首次同场按选择的搭档排位，不看战果。后续恢复默认的用人、排队和训练策略。
function arrange(c: Campaign, source: string, ally: string) {
  const r = c.run;
  const at = (id: string) => r.team.findIndex((u) => u.id === id);
  const place = (id: string, index: number) => {
    if (at(id) !== index && !moveTeamUnit(r, at(id), index)) throw Error('换位失败');
  };
  if (at(source) < 0 || at(ally) < 0) return;
  if (ally === 'voice') {
    if (teamSlotsUsed(r) === maxTeamSlots(r)) {
      const old = r.team
        .filter((u) => u.id !== source && u.id !== ally)
        .sort((a, b) => a.lvl - b.lvl || a.xp - b.xp)[0];
      if (old) benchFromTeam(r, old.uid);
    }
  } else if (ally === 'beetle') place(ally, 0);
  else if (ally === 'gloomchaser') {
    place(ally, 0);
    place(source, 1);
  } else {
    place(source, 0);
    place(ally, ['darkspine', 'whistler'].includes(ally) ? r.team.length - 1 : 1);
  }
}

// 仅在这对队员确实出战时检查搭档的招牌动作。记录实际发生，含普通补位，不推断唯一因果。
function signature(g: Game, ally: string) {
  const s = g.s;
  const friend = (uid: unknown) => (s.units[Number(uid)]?.side === 0 ? s.units[Number(uid)].id : '');
  return s.log.some((e, i) => {
    const src = friend(e.src),
      target = friend(e.uid);
    switch (ally) {
      case 'recruit':
        return src === ally && e.t === 'attack' && (e.label === '格挡反击' || e.label === '援击');
      case 'whistler':
        return src === ally && e.t === 'attack' && e.label === 'snipe';
      case 'fanblade':
        return src === ally && e.t === 'attack' && ['换位突袭', 'combo'].includes(String(e.label));
      case 'fox':
        return src === ally && e.t === 'cast' && ['换位狐火', '灯笼狐'].includes(String(e.label));
      case 'gloomchaser':
        return src === ally && e.t === 'devour' && target === 'nightsorrow';
      case 'darkspine':
        return (
          target === ally &&
          e.t === 'buff' &&
          Number(e.atk) > 0 &&
          s.log.slice(0, i).some((x) => x.t === 'death' && x.round === e.round && friend(x.uid) === 'nightsorrow')
        );
      case 'voice':
        return (
          target === 'wolf1' &&
          e.t === 'block' &&
          s.log.slice(0, i).some((x) => x.t === 'summon' && x.uid === e.uid && friend(x.src) === 'snowchaser')
        );
      case 'beetle':
        return target === ally && e.t === 'iceguard' && src === 'snowchaser';
    }
    return false;
  });
}
const arm = () => ({
  paid: 0,
  firstPair: 0,
  firstAction: 0,
  firstActAction: 0,
  firstActSpecific: 0,
  laterWithUpgrade: 0,
  // A、B 都对照两条分支的进阶方向。每局只计一次，可同时出现。
  laterA: 0,
  laterB: 0,
  laterWithA: 0,
  laterWithB: 0,
  firstBossPair: 0,
  lastBossPartner: 0,
  cleared: 0,
});
const summary = () => ({
  starts: 0,
  spent: 0,
  owned: 0,
  blocked: 0,
  offered: 0,
  poor: 0,
  full: 0,
  paired: 0,
  firstOnlyA: 0,
  firstOnlyB: 0,
  both: 0,
  onlyA: 0,
  onlyB: 0,
  neither: 0,
  bothReachedLast: 0,
  differentLastTeam: 0,
  A: arm(),
  B: arm(),
});
type Totals = ReturnType<typeof summary>;
const skipped = Symbol('本局无双选');
function compare(seed: number, hero: number, branch: Opening, t: Totals) {
  const [source, a, b] = branch;
  t.starts++;
  let snapshot = '';
  function play(ally: string, row: ReturnType<typeof arm>) {
    let paid = false,
      special = false,
      first = true,
      active = false;
    const events: boolean[] = [],
      specifics: boolean[] = [];
    const skip = (why: 'spent' | 'owned' | 'blocked' | 'poor' | 'full') => {
      if (ally === b) throw Error('同局重演偏离 ' + why);
      t[why]++;
      throw skipped;
    };
    const config: Config = {
      ...recommended,
      path: 'mixed',
      diff: 'normal',
      control: 'read',
      build: 'aware',
      arrange: 'feast',
      edition: edition === '29' ? 29 : 28,
      entered(c) {
        const r = c.run;
        if (paid || !r.battlesDone || r.phase !== 'prep') return;
        if (c.inviteAct === r.act) skip('spent');
        if ([...r.team, ...r.hand].some((u) => u.id === a || u.id === b)) skip('owned');
        const u = r.team.find((x) => x.id === source);
        if (!u || !grow(c, u.uid, 'xp')) skip('blocked');
        const choices = invitation(c, source);
        if (!choices.includes(a) || !choices.includes(b)) skip('blocked');
        if (ally === a) {
          snapshot = JSON.stringify(c);
          t.offered++;
        } else if (snapshot !== JSON.stringify(c)) throw Error('同图引荐前状态不同');
        if (!invite(c, source, ally)) throw Error('无效引荐');
        const slot = c.invitationSlot;
        const initial = r.gold,
          price = r.shop[slot].price;
        if (!canAddToTeam(r, ally)) skip('full');
        if (initial < price) skip('poor');
        if (!acquire(c, slot, []) || initial - r.gold !== price || !r.team.some((x) => x.id === ally))
          throw Error(
            '招募或原价校验失败 ' +
              JSON.stringify({ seed, hero, source, ally, initial, price, team: r.team, hand: r.hand, gold: r.gold }),
          );
        paid = true;
        row.paid++;
      },
      beforeLaunch(c) {
        if (paid && first && mode === 'first') arrange(c, source, ally);
        active = false;
        special = false;
      },
      observe(g) {
        if (!paid) return;
        if (!active) active = signature(g, ally);
        // 单独统计依赖格挡充能或换位的动作，避免把普通狙击、补位误作新机制。
        if (!special) {
          const s = g.s;
          if (ally === 'whistler')
            special = s.log.some((e) => e.t === 'coverShot' && s.units[Number(e.uid)]?.side === 0);
          else if (ally === 'fox' || ally === 'fanblade')
            special = s.log.some(
              (e) =>
                e.t === (ally === 'fox' ? 'cast' : 'attack') &&
                e.label === (ally === 'fox' ? '换位狐火' : '换位突袭') &&
                s.units[Number(e.src)]?.side === 0,
            );
          else special = active;
        }
      },
      afterFight(_c, f) {
        if (!paid) return;
        const together = f.ids.includes(source) && f.ids.includes(ally);
        events.push(together && active);
        specifics.push(together && special);
        if (first) {
          row.firstPair += Number(together);
          row.firstAction += Number(together && active);
          first = false;
        }
        if (f.act === 0 && f.kind === 'boss' && !f.retry) row.firstBossPair += Number(together);
        if (f.act === 2 && f.kind === 'boss' && !f.retry) row.lastBossPartner += Number(f.ids.includes(ally));
      },
    };
    const result = runOne(seed, hero, config);
    if (!paid || first) throw Error('缺首战后招募');
    const after = result.fights.slice(1);
    if (after.length !== events.length) throw Error('分流时机异常');
    row.firstActAction += Number(after.some((f, i) => !f.act && events[i]));
    row.firstActSpecific += Number(after.some((f, i) => !f.act && specifics[i]));
    for (const partner of [a, b]) {
      const next = openers.find((o) => o.lead === source && o.partner === partner)!.next;
      const deeper = after.filter((f) => f.act > 0 && f.ids.some((id) => next.includes(id)));
      const withPartner = deeper.some((f) => f.ids.includes(partner));
      row[partner === a ? 'laterA' : 'laterB'] += Number(deeper.length > 0);
      row[partner === a ? 'laterWithA' : 'laterWithB'] += Number(withPartner);
      if (partner === ally) row.laterWithUpgrade += Number(withPartner);
    }
    row.cleared += Number(result.win);
    const last = after.find((f: Fight) => f.act === 2 && f.kind === 'boss');
    return { win: result.win, firstWin: after[0].win, last: last?.ids.slice().sort().join(',') };
  }
  try {
    const x = play(a, t.A),
      y = play(b, t.B);
    t.paired++;
    t.firstOnlyA += Number(x.firstWin && !y.firstWin);
    t.firstOnlyB += Number(y.firstWin && !x.firstWin);
    if (x.last && y.last) {
      t.bothReachedLast++;
      t.differentLastTeam += Number(x.last !== y.last);
    }
    if (x.win && y.win) t.both++;
    else if (x.win) t.onlyA++;
    else if (y.win) t.onlyB++;
    else t.neither++;
  } catch (e) {
    if (e !== skipped) throw e;
  }
}

const totals = openings.map(() => summary());
for (let i = +start; i < +start + +count; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  // 三名统帅共用相同的初始抽牌。若两名初始队员都能引荐，分别测试，统计单位是起步牌与地图的组合。
  const initial = newV2Run('dispatcher', 'normal', seed).team;
  for (const [k, o] of openings.entries())
    if ((only === 'all' || only === o[0]) && initial.some((u) => u.id === o[0])) compare(seed, i % 3, o, totals[k]);
}
for (const [k, [source, a, b]] of openings.entries()) {
  if (only !== 'all' && only !== source) continue;
  const t = totals[k];
  if (t.both + t.onlyA !== t.A.cleared || t.both + t.onlyB !== t.B.cleared) throw Error('通关计数异常');
  if (
    t.starts !== t.spent + t.owned + t.blocked + t.offered ||
    t.offered !== t.poor + t.full + t.paired ||
    t.paired !== t.both + t.onlyA + t.onlyB + t.neither ||
    t.paired !== t.A.paid ||
    t.paired !== t.B.paid
  )
    throw Error('配对计数不一致');
  console.log(JSON.stringify({ edition: +edition, mode, count: +count, start: +start, source, a, b, ...t }));
}
