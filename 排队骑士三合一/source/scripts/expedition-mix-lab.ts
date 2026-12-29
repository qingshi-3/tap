// pnpm exec vite-node scripts/expedition-mix-lab.ts -- 31 180 179000 aware
// 取第二、三幕引荐当时的整备快照。总量按引荐次数，out 各字段和 fielded 按局去重。
// have 拥有上阵搭档，can 满足牌池、未拥有和阶级，src 是升星者本人参与，first 出现在第一项。
// seen → pick → buy → field 分别是看见、选中、实际招到该新援、按唯一编号与所需搭档同场。
// field 只检查同场，技能是否触发另看战斗日志。repeated 是第三幕再看到上幕某个选项且本次有其搭档。
import { RUN_POOL } from '../src/core/v2/cards';
import { mulberry } from '../src/core/v2/teams';
import { mixes as classic, alliances } from '../src/expedition/mix';
import { recommended } from '../src/expedition/rules';
import { runOne } from './expedition-run';

const [version = '31', n = '180', offset = '179000', build = 'aware'] = (
  globalThis as unknown as { process: { argv: string[] } }
).process.argv
  .slice(2)
  .filter((x) => x !== '--');
const edition = Number(version),
  count = Number(n),
  start = Number(offset);
if (
  (edition !== 31 && edition !== 32 && edition !== 33) ||
  (build !== 'aware' && build !== 'pivot') ||
  !Number.isSafeInteger(count) ||
  count < 1 ||
  !Number.isSafeInteger(start) ||
  start < 0
)
  throw Error('参数依次为版本 31/32/33、地图数、起始编号和策略 aware/pivot');

const mixes = edition === 33 ? alliances : classic;
const totals = {
  wins: 0,
  visits: 0,
  eligible: 0,
  offered: 0,
  repeated: 0,
  focus: 0,
  favored: 0,
  unknownAnchor: 0,
  fielded: 0,
};
const empty = () => ({ have: 0, can: 0, src: 0, first: 0, seen: 0, pick: 0, buy: 0, field: 0 });
const out = Object.fromEntries(mixes.map((m) => [m.hire, empty()]));
const tiers = new Map(RUN_POOL.map((card) => [card.id, card.tier]));

for (let i = start; i < start + count; i++)
  for (let hero = 0; hero < 3; hero++) {
    const seed = Math.floor(mulberry((0x9817 ^ Math.imul(i + 1, 0x85ebca6b)) >>> 0)() * 4294967296);
    const rosters: number[][] = [];
    const j = runOne(seed, hero, {
      ...recommended,
      edition,
      build,
      relicBuild: 'aware',
      arrange: 'feast',
      control: 'read',
      path: 'mixed',
      diff: 'normal',
      onField: (_, uids) => rosters.push(uids),
    });
    if (rosters.length !== j.fights.length) throw Error('战斗与上阵名单不同步');
    totals.wins += +j.win;
    const previous = j.shops.find((v) => v.act === 1 && v.choices.length)?.choices ?? [];
    const seen = new Set<string>();
    function note(hire: string, key: keyof ReturnType<typeof empty>) {
      if (seen.has(hire + key)) return;
      out[hire][key]++;
      seen.add(hire + key);
    }
    let together = false;
    for (const v of j.shops) {
      if (v.act === 0 || !v.choices.length) continue;
      const { teamAtInvite: team, ownedAtInvite: owned, tierAtInvite: tier, choices: picks } = v;
      if (!team || !owned || tier === undefined) throw Error('缺引荐快照');
      totals.visits++;
      if (!v.anchor) totals.unknownAnchor++;
      const ready = mixes.filter((m) => m.partners.every((p) => team.includes(p)));
      for (const m of ready) note(m.hire, 'have');
      const options = ready.filter(
        (m) => !owned.includes(m.hire) && (tiers.get(m.hire) ?? Infinity) <= Math.min(4, tier + 1),
      );
      const offers = options.filter((m) => picks.includes(m.hire));
      if (offers.length !== v.cross?.length || offers.some((m) => !v.cross?.includes(m.hire)))
        throw Error('引荐候选超出合法池');
      if (options.length) totals.eligible++;
      if (offers.length) totals.offered++;
      if (v.act === 2 && offers.some((m) => previous.includes(m.hire))) totals.repeated++;
      if (options.some((m) => m.partners.includes(v.anchor))) totals.focus++;
      if (offers.some((m) => m.partners.includes(v.anchor))) totals.favored++;
      for (const m of options) {
        const h = m.hire;
        note(h, 'can');
        if (m.partners.includes(v.anchor)) note(h, 'src');
        if (!picks.includes(h)) continue;
        note(h, 'seen');
        if (picks[0] === h) note(h, 'first');
        if (v.invited !== h) continue;
        note(h, 'pick');
        const uid = j.shops.find((x) => x.act === v.act && x.invited === h && x.hired && x.hireUid)?.hireUid;
        if (!uid) continue;
        note(h, 'buy');
        if (j.fights.some((f, index) => rosters[index].includes(uid) && m.partners.every((p) => f.ids.includes(p)))) {
          note(h, 'field');
          together = true;
        }
      }
    }
    totals.fielded += +together;
  }
console.log(JSON.stringify({ edition, count, start, build, games: count * 3, ...totals, out }));
