// 地区与队伍无关，只读地图种子。商店分流使用独立随机流，保留原来的地图、战斗与引荐序列。
import { CARDS, FACTION_NAME } from '../core/v2/cards';
import { mulberry } from '../core/v2/teams';
import type { Drill, BattleState } from '../core/v2/types';
import { packSources } from './drills';
import type { Campaign } from './rules';
import { API, line } from '../core/v2/engine';

export const regions = [
  { name: '铁壁关', rule: '一、二阶队首开战加 2 护盾', away: ['windblade', 'ninemoons'] },
  { name: '风车镇', rule: '一、二阶非障碍队尾开战加 1 攻', away: ['icegolem', 'bloodmoon'] },
  { name: '月港', rule: '每幕首战多 1 经验和 1 次免费刷新', away: ['windblade', 'bloodmoon'] },
  { name: '雪原', rule: '出战有空位时，队首开战加 3 护盾', away: ['icegolem', 'ninemoons'] },
];
export const v4Regions = [
  { name: '铁壁关', rule: '开战时 1 号位获得 1 层【格挡】；每场己方首次消耗【格挡】时，2 号位本场 +2 攻', away: [] as string[] },
  { name: '风车镇', rule: '每场前 2 次友军【生还退阵】，新登首的补位者获得本场 +2 攻与 2 护盾', away: [] as string[] },
  { name: '月港', rule: '每场首名阵亡的己方单位（含衍生物），使当时的 1 号位本场 +2/+2；每幕首店免费刷新 +1', away: [] as string[] },
  { name: '雪原', rule: '出发时若留有空容量，全队正式队员开战 +1/+2；若满容量出发，队尾正式队员开战 +3 攻', away: [] as string[] },
];
export function regionIndex(c: Campaign) {
  return Math.floor(mulberry(c.run.seed ^ 0x72f948ad)() * regions.length);
}
export const region = (c: Campaign) => (c.edition === 36 ? v4Regions[regionIndex(c)] : regions[regionIndex(c)]);
export function regionRule(c: Campaign) {
  const a = region(c);
  if (c.edition === 36) {
    const active = (c.activeFactions ?? []).map((f) => FACTION_NAME[f]).join(' · ');
    const resting = (c.restingFactions ?? []).map((f) => FACTION_NAME[f]).join(' · ');
    return (
      `第一战起生效：${a.rule}。` +
      (active ? `\n本局开放四派：${active}（+12中立=60张）；休战两派：${resting}。` : '')
    );
  }
  return (
    '第二幕起，' +
    a.rule +
    '。普通随机货架与引荐暂缺' +
    a.away.map((id) => CARDS[id].name).join('、') +
    '。战法推荐、训练保底、转型和奖励另计。'
  );
}
export const specialists: Record<Drill, { ids: string[]; text: string }> = {
  ward: { ids: ['sunriser', 'drake', 'vanguard'], text: '给触发者 1 层格挡' },
  relay: { ids: ['seeker', 'lion', 'fourwinds'], text: '接力者本场加 2 攻，立即生效' },
  rush: { ids: ['stormkage', 'phantom', 'monk'], text: '向敌方队尾施法 2 点' },
  feast: { ids: ['shadowdancer', 'gloomchaser', 'daemongate'], text: '给最后一名非障碍队员 +1/+2' },
  pack: { ids: ['wolfraven', 'voice', 'gravity'], text: '给群生受益者 1 层格挡' },
};
export function specialist(c: Campaign, d: Drill) {
  // 同一区域也有不同的专长人选，独立抽取避免冲突或读档重抽。
  const options = specialists[d].ids;
  const random = mulberry(c.run.seed ^ 0xb891a84 ^ Math.imul(d.charCodeAt(2) * 37 + d.charCodeAt(0), 0xf81a));
  return options[Math.floor(random() * options.length)];
}
export function signature(c: Campaign, d: Drill) {
  return CARDS[specialist(c, d)].name + '在场且未沉默，二级战法触发时' + specialists[d].text + '。';
}
// 首格只给可购的启动队员，仍需支付费用并安排上阵。避免专长入手后一直断掉触发源。
export function enabler(c: Campaign) {
  if (c.edition !== 35 || !c.drill) return;
  const r = c.run,
    roster = [...r.team, ...r.hand];
  const includes = (names: string[]) => roster.some((u) => names.includes(u.id));
  const candidates: string[] = [];
  switch (c.drill.id) {
    case 'feast':
      if (!includes(['gloomchaser', 'ninemoons']) && !roster.some((u) => CARDS[u.id].on?.death))
        candidates.push('bloodmoon', 'crawler', 'nightsorrow');
      break;
    case 'ward':
      if (
        !includes(['squire', 'beetle', 'drake', 'windblade', 'icegolem', 'seismic', 'bonechill', 'monk', 'snowchaser'])
      )
        candidates.push('drake', 'squire', 'beetle');
      break;
    case 'pack':
      if (!includes(packSources) && !roster.some((u) => u.lvl >= 2 && CARDS[u.id].tier <= 2 && !CARDS[u.id].obstacle))
        candidates.push('fenrir', 'crawler', 'snowchaser');
      break;
  }
  return candidates.find((id) => CARDS[id].tier <= r.tavernTier && !region(c).away.includes(id));
}
export function eligibleCore(c: Campaign) {
  if (c.edition !== 35 || !c.drill?.rank) return;
  const id = specialist(c, c.drill.id),
    r = c.run;
  if (CARDS[id].tier <= r.tavernTier && ![...r.hand, ...r.team].some((u) => u.id === id)) return id;
}
export function coreOffer(c: Campaign, i: number) {
  const o = c.run.shop[i];
  return !!(o?.route && o.route === c.drill?.id && o.id === eligibleCore(c));
}
const peers: Record<number, string[]> = {
  3: [
    'seeker',
    'lion',
    'drake',
    'maiden',
    'stormkage',
    'fourwinds',
    'shadowdancer',
    'fenrir',
    'daemongate',
    'bonechill',
  ],
  4: ['vanguard', 'phantom', 'monk', 'siren', 'gravity', 'wolfraven'],
};
// 只处理刚生成的普通商品。引荐、训练保底和锁店在此之后单独处理。
export function localStock(c: Campaign) {
  if (c.edition !== 35 || !c.run.act) return;
  const r = c.run,
    away = region(c).away;
  const random = mulberry(
    r.seed ^ Math.imul(r.act * 100 + r.layer, 0xf71c) ^ Math.imul(c.rolls + 1, 0xa501) ^ Math.imul(c.attempt, 0x9381),
  );
  for (const o of r.shop) {
    if (o.sold || !away.includes(o.id)) continue;
    const pool = peers[CARDS[o.id].tier];
    const choices = pool.filter((id) => !r.shop.some((x) => id === x.id));
    const bag = choices.length ? choices : pool;
    o.id = bag[Math.floor(random() * bag.length)];
  }
}
export function regionalBattle(c: Campaign, s: BattleState) {
  if (c.edition !== 35 || !c.run.act) return;
  const units = line(s, 0),
    first = units[0],
    tail = units.at(-1)!;
  if (!first) return;
  const area = regionIndex(c);
  if (area === 0 && CARDS[first.id].tier <= 2) API.addShield(s, first, 2, 'region');
  if (area === 1 && CARDS[tail.id].tier <= 2 && !tail.obstacle)
    API.buff(s, tail, 1, 0, { src: tail.uid, why: 'region' });
  if (area === 3 && API.freeSlots(s, 0) > 0) API.addShield(s, first, 3, 'region');
}
