// pnpm exec vite-node scripts/expedition-faction-study.ts -- 29 400 101000 aware
// 第四参为 aware / stats / field 或 路线、单卡+权重（如 guard8、whistler8、squire8）。第五参为 default / four / 30。
// four 按原随机数改为四对四起手。30 只复用 V30 初始牌，同一地图可做起手消融。
// 第六参 focus 仅对圣盾、影刃追牌生效。有两人时，战前将起步牌移到队首，搭档放第 2 格（射手放队尾）。
// rows 按局去重。snipes 按战斗数统计，其中 shots、firstRound、lastEnemy 按狙击出手次数计算。
// 每张地图用三名统帅，初始两人共用同一组随机数。
// 货架与训练预览取首幕每站进场首屏。实付招募另含随后引荐与刷新，两组指标不是逐层子集。
import { canAddToTeam } from '../src/core/v2/run';
import { CARDS } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { openers } from '../src/expedition/openers';
import { acquire, begin, previewInvitation, recommended, type Campaign } from '../src/expedition/rules';
import { runOne, type Config } from './expedition-run';
import type { Game } from '../src/trial/game';

const [version = '29', count = '120', start = '101000', build = 'aware', deal = 'default', seating = 'auto'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
function policy(name: string): Config['build'] {
  if (name === 'aware' || name === 'stats' || name === 'field') return name;
  if (/^(squire|whistler|fox)[28]$/.test(name)) return { core: [name.slice(0, -1)], weight: Number(name.at(-1)) };
  const route = openers.find((o) => name === o.path + '2' || name === o.path + '8');
  if (!route) throw Error('无效追牌策略');
  return { core: [route.lead, route.partner], weight: Number(name.at(-1)) };
}
if (
  !['29', '30', '31', '32', '33','34'].includes(version) ||
  !Number.isSafeInteger(+count) ||
  +count < 1 ||
  !Number.isSafeInteger(+start) ||
  +start < 0 ||
  (deal !== 'default' && deal !== 'four' && deal !== '30')
)
  throw Error('参数错误');
const routes = openers;
const target = routes.find((o) => o.path === build.slice(0, -1) && ['squire', 'stepper'].includes(o.lead));
if (seating !== 'auto' && !(seating === 'focus' && target)) throw Error('无效站位');
const cardIds = Array.from(new Set(routes.flatMap((o) => [o.lead, o.partner])));
type Tally = Record<string, number>;
const rows: Record<string, Tally> = {};
const seen = new Map<string, Set<string>>();
function note(key: string, event: string) {
  if (!seen.has(key)) seen.set(key, new Set());
  seen.get(key)!.add(event);
}
function collect() {
  for (const [key, events] of seen) {
    const row = (rows[key] ??= {});
    for (const e of events) row[e] = (row[e] ?? 0) + 1;
  }
  seen.clear();
}
// 四条圣盾与影刃路线才记录 Skill 和 Link。前者要求两人同场且搭档动作发生过，后者还要求同一批战报中该起步牌满足触发条件。
// 援击按格挡瞬间快照里的后邻和实际出手者匹配，不计新兵自己的反击。
const moves = new Set<string>();
const charged = new Set<number>();
const guardBefore = new Map<number, number>();
const snipes = { fights: 0, both: 0, shot: 0, cover: 0, direct: 0, follow: 0, shots: 0, firstRound: 0, lastEnemy: 0 };
function observe(g: Game) {
  const prepared = new Set<number>();
  const id = (uid: unknown) => {
    const u = g.s.units[Number(uid)];
    return u?.side === 0 ? u.id : '';
  };
  for (const e of g.s.log) {
    if (e.t === 'buff' && e.why === 'mentor' && id(e.src) && id(e.uid)) {
      const teacher = id(e.src),
        pupil = id(e.uid);
      note(teacher, 'taught');
      note(pupil, 'learned');
      if (CARDS[pupil].tier >= 3) note(teacher, 'taughtHighTier');
    }
    if (e.t === 'attack' && id(e.src) === 'stepper' && e.label === '影步追击') {
      note('stepper', g.stage === 0 ? 'earlyPursuit' : 'latePursuit');
    }
    if (e.t === 'move' && e.why === 'swap' && e.side === 0) {
      const [first, last] = e.uids as number[];
      if (id(first) === 'stepper' && e.snap.lines[0][0]?.uid === last) prepared.add(last);
    }
    if (e.t === 'hit' && e.blockUsed && id(e.uid) === 'squire') {
      const team = e.snap.lines[0];
      const index = team.findIndex((u) => u.uid === e.uid);
      if (index >= 0 && team[index + 1]?.id === 'recruit') prepared.add(team[index + 1].uid);
    }
    if (e.t === 'attack' && e.label === 'snipe' && id(e.src) === 'whistler') {
      moves.add('snipe');
      snipes.shots++;
      if (e.round === 1) snipes.firstRound++;
      if (e.snap.lines[1].filter((u) => u.hp > 0).length === 1) snipes.lastEnemy++;
      if (charged.has(Number(e.src))) moves.add('guard.shot');
    }
    if (e.t === 'coverShot' && id(e.uid) === 'whistler') {
      moves.add('guard');
      if (id(e.src) === 'squire') {
        moves.add('guard.direct');
        charged.add(Number(e.uid));
      }
    }
    if (e.t === 'attack' && id(e.src) === 'recruit' && ['援击', '格挡反击'].includes(String(e.label))) {
      moves.add('dawn');
      if (e.label === '援击' && prepared.has(Number(e.src))) moves.add('dawn.direct');
    }
    if (e.t === 'attack' && id(e.src) === 'fanblade' && e.label === '换位突袭') {
      moves.add('rotation');
      if (prepared.has(Number(e.src))) moves.add('rotation.direct');
    }
    if (e.t === 'cast' && id(e.src) === 'fox' && e.label === '换位狐火') {
      moves.add('ambush');
      if (prepared.has(Number(e.src))) moves.add('ambush.direct');
    }
  }
}
function entered(c: Campaign) {
  const r = c.run;
  if (r.act !== 0 || r.phase !== 'prep') return;
  const team = r.team.map((u) => u.id);
  const options = r.shop.flatMap((o, k) => {
    if (!cardIds.includes(o.id) || o.sold || o.price > r.gold) return [];
    const canBuy = (retire: number[]) => acquire({ ...c, run: { ...r } }, k, retire);
    return canBuy([]) || r.team.some((u) => canBuy([u.uid])) ? [o.id] : [];
  });
  for (const id of cardIds) {
    if (!options.includes(id)) continue;
    note(id, 'affordable');
    if (!team.includes(id) && !r.hand.some((u) => u.id === id)) note(id, 'newAffordable');
  }
  for (const { lead, partner, path } of routes) {
    if (team.includes(lead) && !team.includes(partner) && options.includes(partner)) {
      note(path, 'partnerOnShelf');
      if (canAddToTeam(r, partner)) note(path, 'withVacancy');
      else if (
        r.team.some(
          (u) => u.id !== lead && canAddToTeam({ ...r, team: r.team.filter((x) => x.uid !== u.uid) }, partner),
        )
      )
        note(path, 'canReplace');
    }
    if (team.includes(partner) && !team.includes(lead) && options.includes(lead)) note(path, 'leadOnShelf');
    const u = r.team.find((x) => x.id === lead);
    if (u && previewInvitation(c, u.uid).includes(partner)) note(path, 'canInvite');
  }
}
const config: Config = {
  ...recommended,
  edition: version === '29' ? 29 : version === '30' ? 30 : version === '31' ? 31 : version === '32' ? 32 : version === '33'?33:34,
  build: policy(build),
  arrange: 'feast',
  control: 'read',
  path: 'mixed',
  diff: 'normal',
  relicBuild: 'aware',
  setup(c) {
    if (c.edition !== Number(version)) throw Error('版本不一致');
    if (deal === 'four') {
      const rng = mulberry((c.run.seed + 2654435761) >>> 0);
      c.run.team[0].id = ['squire', 'stepper', 'nightsorrow', 'beetle'][Math.floor(rng() * 4)];
      c.run.team[1].id = ['recruit', 'fox', 'crawler', 'snowchaser'][Math.floor(rng() * 4)];
    } else if (deal === '30') {
      const next = begin(c.run.seed, c.hero, c.market, c.pace, c.run.diff, c.economy, 30);
      c.run.team.forEach((u, i) => (u.id = next.run.team[i].id));
    }
    for (const u of c.run.team) note(CARDS[u.id].faction, 'dealt');
    for (const u of c.run.team) if (cardIds.includes(u.id)) note(u.id, 'dealt');
  },
  entered,
  beforeLaunch(c) {
    guardBefore.clear();
    for (const u of c.run.team) if (u.id === 'squire') guardBefore.set(u.uid, u.guard ?? 0);
    if (seating !== 'focus' || !target) return;
    const team = c.run.team;
    const lead = team.find((u) => u.id === target.lead),
      partner = team.find((u) => u.id === target.partner);
    if (!lead || !partner) return;
    const rest = team.filter((u) => u !== lead && u !== partner);
    c.run.team = target.path === 'guard' ? [lead, ...rest, partner] : [lead, partner, ...rest];
  },
  observe,
  afterFight(c, f) {
    if (f.ids.includes('squire')) {
      for (const u of c.run.team) {
        const before = guardBefore.get(u.uid);
        if (before === undefined) continue;
        const now = u.guard ?? 0;
        if (before) note('squire', 'guardUsed' + before);
        if (now > before) {
          note('squire', 'guardEarned' + now);
          if (f.act === 0) note('squire', 'earlyGuardEarned' + now);
        }
      }
    }
    if (f.ids.includes('whistler')) {
      snipes.fights++;
      if (f.ids.includes('squire')) snipes.both++;
      if (moves.has('snipe')) snipes.shot++;
      if (moves.has('guard')) snipes.cover++;
      if (moves.has('guard.direct')) snipes.direct++;
      if (moves.has('guard.shot')) snipes.follow++;
      if (moves.has('snipe')) note('whistler', 'sniped');
    }
    for (const id of cardIds) {
      const index = f.ids.indexOf(id);
      if (index < 0) continue;
      if (f.act === 0) note(id, 'played');
      if (f.kind === 'boss' && !f.retry) {
        note(id, 'boss' + (f.act + 1));
        if (f.levels[index] === 3) note(id, 'maxBoss' + (f.act + 1));
      }
    }
    for (const { path, lead, partner } of routes) {
      if (!f.ids.includes(lead) || !f.ids.includes(partner)) continue;
      note(path, 'paired');
      if (moves.has(path + '.direct')) note(path, 'linked');
      if (path === 'guard' && moves.has('guard.shot')) note(path, 'chargedAndShot');
      const when = f.act === 0 ? 'early' : 'late';
      const faction = CARDS[lead].faction;
      note(faction, when + 'Pair');
      if (moves.has(path + '.direct')) note(faction, when + 'Link');
      if (f.kind === 'boss' && !f.retry) note(faction, 'boss' + (f.act + 1));
      note(path, when + 'Pair');
      const gap = f.ids.indexOf(partner) - f.ids.indexOf(lead);
      if (path === 'guard' ? gap > 0 : gap === 1) note(path, when + 'Ordered');
      if (f.ids[0] === lead && f.ids[1] === partner) note(path, when + 'FrontTwo');
      if (moves.has(path)) note(path, when + 'Skill');
      if (moves.has(path + '.direct')) note(path, when + 'Link');
      if (path === 'guard' && moves.has('guard.shot') && moves.has('guard.direct')) note(path, when + 'ChargedAndShot');
      if (f.kind === 'boss' && !f.retry) note(path, 'boss' + (f.act + 1));
    }
    moves.clear();
    charged.clear();
  },
};
let wins = 0;
let outcomes = '';
for (let i = +start; i < +start + +count; i++) {
  const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
  for (let hero = 0; hero < 3; hero++) {
    const r = runOne(seed, hero, config);
    wins += Number(r.win);
    outcomes += Number(r.win);
    const both = seen.get('guard')?.has('paired');
    const ever = (id: string) => r.fights.some((f) => f.ids.includes(id));
    const group = both
      ? 'both'
      : ever('squire')
        ? ever('whistler')
          ? 'separate'
          : 'onlySquire'
        : ever('whistler')
          ? 'onlyWhistler'
          : 'neither';
    note('roster', group);
    if (r.win) note('roster', group + 'Won');
    for (const faction of ['shield', 'blade', 'abyss', 'frost']) {
      if (seen.get(faction)?.has('earlyPair') && r.win) note(faction, 'earlyPairWon');
    }
    for (const v of r.shops.filter((v) => v.act === 0)) {
      for (const id of cardIds) {
        if (v.bought.includes(id)) note(id, 'bought');
        if (v.sold.includes(id)) note(id, 'sold');
        if (v.choices.includes(id)) note(id, 'offered');
        if (v.choices.includes(id) && v.invited === id) note(id, 'selected');
        if (v.choices.length > 0 && v.anchor === id) note(id, 'mentor');
        if (v.invited === id) note(id, 'reserved');
        if (v.hired && v.invited === id) note(id, 'hired');
      }
      for (const { lead, partner, path } of routes) {
        if (v.anchor === lead && v.choices.includes(partner)) {
          note(path, 'invitedByLead');
          if (v.invited === partner) note(path, 'selectedViaLead');
        }
        if (v.anchor === lead && v.hired && v.invited === partner) note(path, 'boughtViaLead');
      }
    }
    for (const id of cardIds) {
      const events = seen.get(id);
      if (events?.has('newAffordable') && events.has('bought')) note(id, 'newAffordableAndBought');
    }
    collect();
  }
}
console.log(
  JSON.stringify({
    version,
    build,
    deal,
    seating,
    start: +start,
    maps: +count,
    games: 3 * +count,
    wins,
    snipes,
    rows,
    outcomes,
  }),
);
