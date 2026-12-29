import { coreOffer } from '../src/expedition/regions';
import { mixFor } from '../src/expedition/mix';
// 只读当前商店、牌面、已见敌招与路径。三种购物倾向均通过同一套游戏接口付钱。
import { CARDS } from '../src/core/v2/cards';
import {
  currentNode,
  canAddToTeam,
  sellUnit,
  deployFromHand,
  upgradeTavern,
  maxTeamSlots,
  teamSlotsUsed,
  selectableNodeIds,
  pickRelicReward,
  pickBranchReward,
  pickTreasure,
  pickEventOption,
  type RunUnit,
  type V2RunState,
} from '../src/core/v2/run';
import { affinity, relicAffinity } from '../src/expedition/links';
import {
  discover,
  fieldRecruit,
  veteran,
  campfire,
  canTrain,
  grow,
  inherit,
  carry,
  acquire,
  invitation,
  invite,
  refresh,
  prepareMap,
  rewardStep,
  type Campaign,
} from '../src/expedition/rules';

export type Build =
  | 'combo'
  | 'stats'
  | 'keep'
  | 'hybrid'
  | 'scout'
  | 'aware'
  | 'field'
  | 'pivot'
  | {
      core: string[];
      weight?: number;
      onDrop?: (c: Campaign, recruit: string, drops: RunUnit[], trained: boolean, score: number, hand: boolean) => void;
    };
export type Route = 'mixed' | 'risk' | 'rest';
export function chooseNode(c: Campaign, path: Route) {
  const r = c.run,
    next = selectableNodeIds(r),
    nodes = r.nodes.filter((n) => next.has(n.id));
  const value = (type: string) =>
    ({
      boss: 100,
      battle: 35,
      campfire: r.lives <= 2 ? 94 : 52,
      tavern: r.gold > 4 ? 56 : 30,
      event: 54,
      treasure: 80,
      elite: path === 'risk' ? 95 : path === 'rest' ? 20 : r.lives > 2 ? 70 : 29,
    })[type] ?? 0;
  // 变换路线，避免每局都走固定的宝箱或酒馆。
  const score = (i: number) =>
    value(nodes[i].kind) + ((Math.imul(r.seed ^ (i * 31 + r.act * 11 + nodes[i].layer), 0x9e3779b1) >>> 24) % 32);
  if (!nodes.length) throw Error('无可达节点');
  return nodes.reduce((a, b, i) => (score(i) > score(nodes.indexOf(a)) ? b : a)).id;
}
const usesLinks = (build: Build) => build !== 'stats' && build !== 'keep';
const ids = (r: V2RunState) => r.team.map((u) => u.id);
const size = (id: string) => CARDS[id].size ?? 1;
const xpCost = (u: RunUnit) => u.lvl + 1 - u.xp;
export function quality(id: string, all: string[], b: Build) {
  const d = CARDS[id];
  const raw = d.atk * 1.34 + d.hp * 0.52 + (d.armor ?? 0) * 1.6 + d.tier * 0.7 + (d.obstacle ? 0.8 : 0);
  // 追牌对照只提高指定核心的商店估分，保留原价格、随机货架、费用和最大人口。
  const focus = typeof b === 'object' && b.core.includes(id) ? (b.weight ?? 8) : 0;
  // 单独评估格挡和提前狙击的选牌偏差。两代均用相同权重，不改变对局数值。
  const field =
    b === 'field'
      ? (id === 'squire' ? 2.1 : 0) +
        ((id === 'whistler' && all.includes('squire')) || (id === 'squire' && all.includes('whistler')) ? 2 : 0)
      : 0;
  return raw + focus + field + (usesLinks(b) ? affinity(id, all) * (b === 'combo' ? 1.65 : 0.68) : 0);
}
function best<T>(xs: T[], value: (x: T) => number): T {
  if (!xs.length) throw Error('空选择');
  return xs.reduce((a, b) => (value(b) > value(a) ? b : a));
}
export function reward(c: Campaign, b: Build, relicBuild: Build = b) {
  const r = c.run,
    top = rewardStep(c),
    mine = ids(r);
  let supply;

  switch (top.kind) {
    case 'treasure':
      pickTreasure(r, c.economy === 'draft' && r.relics.length >= r.act * 2 + 1 ? 'unit' : 'relic');
      break;
    case 'campfire':
      campfire(c, r.lives < 3 ? 'rest' : r.act === 2 && r.team.every((u) => u.lvl === 3) ? 'prepare' : 'train');
      break;
    case 'relic': {
      const strength: Record<string, number> = {
        r_twincrown: 5,
        r_ring: 4,
        r_scroll: 3,
        r_dawn: 3,
        r_drum: 2,
        r_pact: 2,
        r_rearguard: 2,
        r_frostht: 2,
        r_manual: r.act === 2 ? 0 : 3,
        r_sandtable: 1.5,
        r_member: 1.5,
        r_pouch: 1,
      };
      pickRelicReward(
        r,
        best(top.choices, (id) => {
          const bonus = usesLinks(relicBuild) && relicBuild !== 'scout' ? relicAffinity(id, mine) : 0;
          if ((relicBuild === 'aware' || typeof relicBuild === 'object') && id === 'r_ouroboros')
            return ['windblade', 'fox', 'fanblade', 'chakri'].includes(mine.at(-1)!) ? 1.5 : -1;
          return (strength[id] ?? 0.7) + bonus;
        }),
      );
      break;
    }
    case 'branch':
      pickBranchReward(
        r,
        best(top.choices, (id) => ({ c_stopCounter: 3, d_rallyFury: 2, p_huntBehead: 2, d_orderRage: 1 })[id] ?? 0),
      );
      break;
    case 'discover': {
      const isSupply = top.title.startsWith('战地补给');
      const card = best(top.choices, (id) =>
        isSupply ? scoreFit(r, id, b, 0, fieldRecruit(c, id)).score : quality(id, mine, b) / size(id),
      );
      if (isSupply)
        supply = { act: r.act, id: card, position: top.choices.indexOf(card), duplicate: mine.includes(card) };
      if (!discover(c, card)) throw Error('发现失败');
      break;
    }
    case 'event': {
      const f = ['shield', 'blade', 'abyss', 'frost'];
      const choice: Record<string, number> = {
        pace_gold: 1,
        smith_boost: 0,
        blood_gold: r.lives >= 4 ? 0 : 2,
        camp_doctor: r.lives < r.maxLives ? 0 : 1,
        merchant_gamble: 0,
        curse_relic: r.lives > 2 ? 0 : 1,
        faction_oath: f.indexOf(best(f, (x) => mine.filter((id) => CARDS[id].faction === x).length)),
        veteran_sacrifice: 1,
        relic_reforge: 1,
        scout_guild: 1,
        tactical_archive: 1,
        gold_to_xp: r.gold >= 6 ? 0 : 2,
        heart_to_tier: r.lives >= 4 ? 0 : 1,
        hero_insight: 1,
        hero_crucible: 1,
      };
      const err = pickEventOption(r, choice[top.eventId] ?? 0);
      if (err) throw Error(top.eventId + err);
      break;
    }
  }

  prepareMap(c);
  return supply;
}
export type Visit = {
  act: number;
  inherited: number;
  bought: string[];
  sold: string[];
  merged: number;
  upgrades: number;
  viaCopy: number;
  rerolls: number;
  invited: string;
  anchor: string;
  hired: boolean;
  hireUid?: number;
  duplicate: boolean;
  pair: string[];
  source: string;
  choices: string[];
  teamAtInvite?: string[];
  ownedAtInvite?: string[];
  tierAtInvite?: number;
  cross?: string[];
  tier: number;
};
export function tradeValue(u: RunUnit, t: string[], b: Build) {
  return (quality(u.id, t, b) * (u.lvl + 1)) / 2 + u.xp * 0.85 + (u.guard ?? 0) * (1.34 + 0.52);
}
function scoreFit(r: V2RunState, id: string, b: Build, from = 0, trained: boolean | 3 = false) {
  const t = ids(r),
    d = CARDS[id],
    same = r.team.find((u) => u.id === id);
  if (same)
    return {
      score: same.lvl === 3 ? -1 : quality(id, t, b) * 0.37 + (xpCost(same) === 1 ? 6 : 1) + (b === 'keep' ? 4 : 0),
      drops: [] as RunUnit[],
    };
  if (canAddToTeam(r, id))
    return { score: quality(id, t, b) * (trained === 3 ? 2 : trained ? 1.5 : 1) + 12, drops: [] as RunUnit[] };
  if (b === 'keep' || r.team.length <= 1) return { score: -1, drops: [] as RunUnit[] };
  const old = (u: RunUnit) => tradeValue(u, t, b);
  let need = size(id) + teamSlotsUsed(r) - maxTeamSlots(r);
  const partners = b === 'pivot' ? mixFor(id, t)?.partners : undefined;
  const cost = (u: RunUnit) =>
    (from === u.uid || partners?.includes(u.id)
      ? 50
      : old(u) - (from && carry(u) === 2 ? quality(id, t, b) * 0.45 : 0)) / size(u.id);
  const sorted = [...r.team].sort((a, b) => cost(a) - cost(b));
  const drops: RunUnit[] = [];
  if (d.size) {
    const giant = sorted.find((u) => size(u.id) > 1);
    if (giant) {
      drops.push(giant);
      need -= size(giant.id);
    }
  }
  for (const u of sorted)
    if (need > 0 && !drops.includes(u)) {
      drops.push(u);
      need -= size(u.id);
    }
  const retained = r.team.filter((u) => !drops.includes(u)).map((u) => u.id);
  const bonus = from && drops.length === 1 && !drops.some((u) => u.uid === from) ? carry(drops[0]) : 0;
  const score = retained.length
    ? quality(id, retained, b) * (trained === 3 ? 2 : bonus === 2 || trained ? 1.5 : 1) +
      bonus * 0.5 -
      drops.reduce((s, u) => s + old(u), 0) -
      0.7
    : -1;
  return { score, drops };
}
export type Arrange = 'natural' | 'byCard' | 'guard' | 'march' | 'feast';
export function prepare(c: Campaign, b: Build, arrange: Arrange = 'natural') {
  const r = c.run;
  const v: Visit = {
    act: r.act,
    inherited: 0,
    bought: [],
    sold: [],
    merged: 0,
    upgrades: 0,
    viaCopy: 0,
    rerolls: 0,
    invited: '',
    anchor: '',
    hired: false,
    duplicate: false,
    pair: [],
    source: '',
    choices: [],
    tier: r.tavernTier,
  };
  let partnerUid: number | undefined;
  function levelled(u: RunUnit, old: number, source: string) {
    if (old === u.lvl) return;
    v.upgrades++;
    if (source === '同名') v.viaCopy++;
    const offers = invitation(c, u.id);
    if (!offers.length) return;
    const pick = best(offers, (id) => scoreFit(r, id, b, inherit(c) ? u.uid : 0, veteran(c, id)).score);
    v.choices = offers;
    v.teamAtInvite = ids(r);
    v.ownedAtInvite = [...r.team, ...r.hand].map((u) => u.id);
    v.tierAtInvite = r.tavernTier;
    if (r.act > 0) v.cross = offers.filter((id) => mixFor(id, ids(r), c.edition));
    v.anchor = u.id;
    v.source = source;
    v.invited = pick;
    if (!invite(c, u.id, pick)) throw Error('引荐失败');
  }
  function consume() {
    for (const h of [...r.hand]) {
      const u = r.team.find((x) => x.id === h.id && x.lvl < 3);
      if (u && h.lvl === 1) {
        const lv = u.lvl;
        if (!grow(c, u.uid, h.uid)) throw Error('合入失败');
        v.merged++;
        levelled(u, lv, '同名');
      } else if (!r.team.some((x) => x.id === h.id)) {
        const { score, drops } = scoreFit(r, h.id, b, 0, (c.edition ?? 26) >= 34 && h.lvl === 3 ? 3 : h.lvl === 2);
        if (score <= 0) continue;
        if (drops.length && typeof b === 'object') b.onDrop?.(c, h.id, drops, h.lvl === 2, score, true);
        for (const u of drops) {
          if (sellUnit(r, u.uid)) throw Error('替补上场失败');
          v.sold.push(u.id);
        }
        if (deployFromHand(r, h.uid)) throw Error('无替补位置');
      }
    }
  }
  consume();
  if (
    r.tavernTier < 5 &&
    r.team.length >= 3 &&
    r.gold >= r.upgradeCost &&
    (r.upgradeCost <= 2 || r.gold - r.upgradeCost >= (teamSlotsUsed(r) < 5 ? 3 : 1))
  )
    upgradeTavern(r);
  // 先用经验形成二星，引荐的搭档与本次其他货物竞争同一笔金币。
  const train = () => {
    while (r.xp) {
      const list = r.team.filter((u) => canTrain(c, u));
      if (!list.length) return;
      const mine = ids(r);
      const u = best(list, (x) => quality(x.id, mine, b) / Math.sqrt(size(x.id)) + (x.lvl === 1 ? 2 : 0) + x.xp * 1.2);
      const prev = u.lvl;
      if (!grow(c, u.uid, 'xp')) throw Error('训练异常');
      levelled(u, prev, '经验');
    }
  };
  train();
  for (let i = 0; i < 45; i++) {
    const candidates = r.shop.flatMap((o, k) => {
      if (o.sold || o.price > r.gold || r.hand.some((u) => u.id === o.id)) return [];
      const { score, drops } = scoreFit(
        r,
        o.id,
        b,
        inherit(c) && c.invitationSlot === k && r.team.some((u) => u.uid === c.inviteFrom) ? c.inviteFrom : 0,
        coreOffer(c, k) || (c.invitationSlot === k && veteran(c, o.id)),
      );
      return score > 0 ? [{ k, id: o.id, score, drops }] : [];
    });
    if (!candidates.length) {
      const reroll = r.freeRefreshes > 0 || (r.gold >= 4 - r.shopDiscount && v.rerolls < 2);
      if (reroll && refresh(c)) {
        v.rerolls++;
        continue;
      }
      break;
    }
    const item = best(candidates, (x) => x.score);
    const isInvite = c.invitationSlot === item.k && c.invitedId === item.id;
    const anchor = r.team.find((u) => u.uid === c.inviteFrom);
    const nextUid = r.nextUid,
      duplicate = ids(r).includes(item.id);
    const oldLevels = new Map(r.team.map((x) => [x.uid, x.lvl]));
    if (item.drops.length && typeof b === 'object')
      b.onDrop?.(
        c,
        item.id,
        item.drops,
        coreOffer(c, item.k) || (c.invitationSlot === item.k && veteran(c, item.id)),
        item.score,
        false,
      );
    if (
      !acquire(
        c,
        item.k,
        item.drops.map((u) => u.uid),
      )
    )
      throw Error('购买失败 ' + JSON.stringify([item, c.pending, r.team, r.hand, r.shop, c.attempt]));
    for (const u of item.drops) v.sold.push(u.id);
    for (const u of r.team)
      if ((oldLevels.get(u.uid) ?? 3) < u.lvl) {
        v.merged++;
        levelled(u, oldLevels.get(u.uid)!, '同名');
      }
    if (isInvite) {
      v.invited = item.id;
      v.hired = true;
      v.duplicate = duplicate;
      partnerUid = nextUid;
      if (!duplicate && r.nextUid > nextUid) v.hireUid = nextUid;
      v.anchor = anchor?.id ?? '';
      if (inherit(c) && anchor && item.drops.length === 1 && r.team.some((u) => u.uid === anchor.uid))
        v.inherited = carry(item.drops[0]);
    }
    v.bought.push(item.id);
    consume();
    train();
  }
  v.tier = r.tavernTier;
  if (v.hired && !v.duplicate && r.team.some((x) => x.uid === c.inviteFrom) && r.team.some((x) => x.uid === partnerUid))
    v.pair = [v.anchor, v.invited];
  // 阵型只依据己方技能及公开的敌人类型。跨局比较不使用终局先知。
  const weight = (u: RunUnit) => {
    const d = CARDS[u.id];
    if (arrange === 'byCard' || (arrange === 'natural' && !usesLinks(b))) return { front: 1, mid: 4, back: 7 }[d.pos];
    return (
      {
        squire: 0,
        sworn: 0.5,
        oracle: 0.9,
        stepper: 1,
        panda: 1,
        beetle: 1,
        fenrir: 1,
        bloodmoon: 1,
        crawler: 1,
        nightsorrow: 1,
        fanblade: 3,
        windblade: 3.2,
        chakri: 3,
        monk: 7,
        whistler: 8,
        daemongate: 9,
        darkspine: 7,
        sunriser: 8,
        shadowdancer: 8,
        stormkage: 9,
        gravity: 8,
      }[u.id] ?? { front: 2, mid: 4, back: 7 }[d.pos]
    );
  };
  r.team.sort((u, v) => weight(u) - weight(v));
  if (arrange !== 'byCard' && (arrange !== 'natural' || usesLinks(b)) && r.team.length > 1) {
    function place(id: string, pos: number) {
      const ix = r.team.findIndex((u) => u.id === id);
      if (ix !== -1) r.team.splice(pos, 0, ...r.team.splice(ix, 1));
    }
    for (const eater of ['ninemoons', 'gloomchaser'])
      if (ids(r).includes(eater)) {
        const meal = r.team.find((u) => ['bloodmoon', 'fenrir', 'nightsorrow', 'crawler'].includes(u.id));
        if (meal) {
          place(eater, 0);
          place(meal.id, 1);
        } else place(eater, r.team.length - 1);
      }
    if (!['ninemoons', 'gloomchaser'].includes(r.team[0].id)) place('seeker', 1);
    if (arrange === 'guard' || arrange === 'march' || arrange === 'feast') {
      const front = r.team.findIndex((u) => u.lvl >= 2);
      if (front >= 0) {
        const anchor = r.team[front];
        const allies = r.team.filter((u) => u !== anchor && !CARDS[u.id].obstacle);
        if (allies.length) {
          const follow = best(
            allies,
            (u) => (CARDS[u.id].atk + (u.id === 'seeker' ? 3 : 0) + (u.id === 'fanblade' ? 1.5 : 0)) * (u.lvl + 1),
          );
          if (
            arrange === 'march' ||
            !['stormkage', 'seeker', 'sunriser', 'whistler', 'siren', 'shadowdancer'].includes(anchor.id)
          ) {
            place(anchor.id, 0);
            place(follow.id, 1);
          }
        }
      }
    }
    if (currentNode(r)?.affixes?.includes('silencer') || currentNode(r)?.bossId === 'soulstealer') place('sworn', 1);
    // 吞噬先于第一轮。先安排触发亡语的食物，再由存活的队伍接力。队首不受逆向罗盘影响。
    if (arrange === 'feast') {
      const eater = r.team.find((u) => u.id === 'ninemoons' || u.id === 'gloomchaser');
      if (eater) {
        const meals = r.team.filter((u) => ['bloodmoon', 'fenrir', 'nightsorrow', 'crawler'].includes(u.id));
        const needed = eater.lvl === 3 ? 2 : 1;
        if (meals.length >= needed) {
          place(eater.id, 0);
          meals.slice(0, needed).forEach((u, i) => place(u.id, i + 1));
        } else {
          const pos = r.team.length - 1;
          place(eater.id, r.relics.includes('r_compass') && pos % 2 === 1 ? 0 : pos);
          if (pos % 2 === 1 && r.relics.includes('r_compass') && meals.length) place(meals[0].id, 1);
        }
      }
    }
  }
  return v;
}
