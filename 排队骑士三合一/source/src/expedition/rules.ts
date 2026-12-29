import { localStock, regionIndex, regionalBattle, region, coreOffer, specialist } from './regions';
import { routeShelf } from './routes';
import { packSources } from './drills';
import { mixedOffer, rotatingOffer, mixFor } from './mix';
import { TRINKETS, trinketOffers } from './trinkets';
// 三幕无界面实验。复用 V2 的所有节点与经济状态，绝不读写正式版 localStorage。
import { CARDS, RUN_POOL, V4_PLAYABLE_FACTIONS } from '../core/v2/cards';
import { API, CFG, createBattle, line, makeUnit, startBattle } from '../core/v2/engine';
import {
  activeRunPool,
  allowedBossAffixes,
  pickDiscoverReward,
  canAddToTeam,
  maxHandSize,
  pickCampfire,
  maxTeamSlots,
  teamSlotsUsed,
  newV2Run,
  enterNode,
  currentNode,
  prepareBattleLaunch,
  finishNodeBattle,
  refreshShop,
  rollShop,
  feedGlobalXp,
  mergeSameUnit,
  findUnit,
  unitBuyPrice,
  sellUnit,
  buyOffer,
  type RunUnit,
  type V2RunState,
  type DiffId,
  type MapNode,
} from '../core/v2/run';
import { AFFIXES, getBossEncounter, makeBossEncounter, mulberry } from '../core/v2/teams';
import type { BattleState, Faction, Lvl, UnitSpec, Result, HeroId } from '../core/v2/types';
import type { Game } from '../trial/game';
import { alternateChoice, completesPath } from './directions';
import { openingOffers, nextPartners } from './openers';
import { adaptEncounter, defense, pickEncounter } from './encounters';
import { affinity } from './links';

export const markets = {
  open: '自由招募',
  copies: '同名货架',
  bond: '升星引荐',
  random: '随机引荐',
  legacy: '搭档接班',
  shuffle: '随机接班',
  reserve: '搭档留位',
  relay: '引荐与接力',
  solo: '只有接力',
  wild: '随机引荐与接力',
  veteran: '第三幕老兵引荐',
  late: '第三幕自选同名',
} as const;
export type Market = keyof typeof markets;
export type Pace = 'three' | 'scaled' | 'two' | 'craft' | 'pact' | 'duet' | 'cover';
export type Economy = 'rich' | 'lean' | 'forge' | 'bridge' | 'draft' | 'supply' | 'route' | 'camp' | 'road' | 'aid';
export interface Campaign {
  edition?: 27 | 28 | 29 | 30 | 31 | 32 | 33 | 34 | 35 | 36;
  crown?: BattleState['crown'];
  economy: Economy;
  trained: number[];
  invitationSlot: number;
  invitedId: string;
  inviteFrom: number;
  veteranInvite?: string; // 第二幕选定时锁定星级，之后移动搭档不影响已上架的新人。
  finalRoute?: import('../core/v2/types').Drill;
  chassisBroken?: boolean;
  previousOffers?: string[]; // 只记录第二幕实际确认或放弃的候选。
  pending?: number;
  run: V2RunState;
  hero: number;
  market: Market;
  pace: Pace;
  drill?: { id: import('../core/v2/types').Drill; rank: number };
  attempt: number;
  rolls: number;
  preparedAct: number;
  eliteWinAct?: number;
  honorAct?: number;
  inviteAct: number; // 每幕首次在整备中升级时，可邀请新伙伴
  /** V4 六派轮换、双饰品、狼群常驻、暂存奖励与节点永久锁 */
  activeFactions?: Faction[];
  restingFactions?: Faction[];
  trinkets?: string[];
  lesserTrinketDone?: boolean;
  greaterTrinketDone?: boolean;
  wolfBonus?: { atk: number; hp: number };
  pendingRewards?: Array<{ id: string; lvl: Lvl }>;
  settledNodes?: string[];
  howlerRefreshesByNode?: Record<string, Record<number, number>>;
  honorDiscountAct?: number;
  gluttonBoxReady?: boolean;
}
const slots: HeroId[] = ['dispatcher', 'pusher', 'chrono'];
// 只复用分支抽选和跑团英雄 ID，战斗效果改为配合新阵型。所有分支均在战备结算前应用。
export const perks: Record<string, string> = {
  d_orderRage: '先驱 · 队首攻击 +1',
  d_rotateHeal: '接班 · 第二名队员获得 2 点护盾',
  d_rallyFury: '殿后 · 队尾获得 1 层格挡',
  p_hookExpose: '加固 · 首个障碍物生命 +2，无障碍物时改为队首',
  p_shoveFreeze: '护工 · 首位队员获得 2 点护盾',
  p_huntBehead: '破拆 · 敌方队首护甲 −1',
  c_delayAll: '厚血 · 队首生命 +3',
  c_hasteEmpower: '传火 · 队尾攻击 +1',
  c_stopCounter: '补给 · 全队生命 +1',
};
export const recommended = {
  market: 'veteran',
  economy: 'aid',
  pace: 'cover',
  crown: 'alternate',
} as const;
export function startExpedition(seed: number, hero: number, diff: DiffId = 'normal'): Campaign {
  const { market, economy, pace, crown } = recommended;
  return { ...begin(seed, hero, market, pace, diff, economy, 36), crown };
}
export const rewrites: Record<string, string> = {
  r_twincrown: '双王冠 · 奇数轮前两位一同交锋，敌方单攻交替落在前两格',
  r_urgent: '急令 · 每场队首获得 2 点护盾',
  r_sandtable: '战术沙盘 · 每场第二名队员获得 1 层格挡',
  r_starchart: '星图 · 显示后续敌情，每幕首战额外一次免费刷新',
};
export const v4Rewrites: Record<string, string> = {
  r_twincrown: '双王冠 · 奇数轮前两位一同交锋，敌方单攻交替落在前两格',
  r_twin: '追猎短刃 · 友军触发【连击】或追加攻击时，该次伤害 +2',
  r_frostht: '冰封之心 · 开战时冰冻敌方最前非障碍敌人 1 轮',
  r_starchart: '星图 · 显示后续敌情，每幕首店额外 1 次免费刷新',
};
export function begin(
  seed: number,
  hero: number,
  market: Market,
  pace: Pace = 'scaled',
  diff: DiffId = 'normal',
  economy: Economy = 'lean',
  edition?: 27 | 28 | 29 | 30 | 31 | 32 | 33 | 34 | 35 | 36,
): Campaign {
  if (!slots[hero]) throw Error('无效指挥官');
  const c: Campaign = {
    economy,
    trained: [],
    invitationSlot: -1,
    invitedId: '',
    inviteFrom: 0,
    run: newV2Run(slots[hero], diff, seed),
    hero,
    market,
    pace,
    attempt: 0,
    rolls: 0,
    preparedAct: -1,
    inviteAct: -1,
  };
  if (edition !== undefined) {
    c.edition = edition;
    for (const u of c.run.team) u.xp = 1;
  }
  if (edition === 36) {
    const fRng = mulberry((seed ^ 0x5f4a3c2b) >>> 0);
    const bag: Faction[] = [...V4_PLAYABLE_FACTIONS];
    const active: Faction[] = [];
    while (active.length < 4) active.push(bag.splice(Math.floor(fRng() * bag.length), 1)[0]);
    const finalBosses = ['v4_decepticle', 'v4_sandpanther', 'v4_soulguards'] as const;
    const finalBossId = finalBosses[Math.floor(mulberry((seed ^ 0x91e10da5) >>> 0)() * finalBosses.length)];
    c.activeFactions = active;
    c.restingFactions = bag;
    c.trinkets = [];
    c.wolfBonus = { atk: 0, hp: 0 };
    c.pendingRewards = [];
    c.settledNodes = [];
    c.howlerRefreshesByNode = {};
    c.run.v4 = true;
    c.run.activeFactions = active;
    c.run.restingFactions = bag;
    c.run.finalBossId = finalBossId;

    // V4 起手池：严禁宫廷饰匠与前哨兽卵，禁蛮牛+掷弹兵双脆皮，常驻誓盾佣兵与护旗先知托底
    const draw = mulberry((seed ^ 0x721f35b9) >>> 0);
    const starterByFaction: Record<string, string[]> = {
      shield: ['v4_squire', 'v4_recruit'],
      blade: ['v4_stepper', 'v4_fox'],
      abyss: ['v4_crawler', 'v4_nightsorrow'],
      frost: ['v4_snowchaser', 'v4_beetle'],
      magma: ['v4_kujata'],
      desert: ['v4_grenadier'],
    };
    const leads = active.flatMap((f) => starterByFaction[f] ?? []);
    const lead = leads[Math.floor(draw() * leads.length)];
    let mates = [...leads.filter((id) => id !== lead), 'v4_sworn', 'v4_oracle'];
    if (lead === 'v4_kujata') mates = mates.filter((id) => id !== 'v4_grenadier' && id !== 'v4_oracle');
    if (lead === 'v4_grenadier') mates = mates.filter((id) => id !== 'v4_kujata');
    // 禁圣盾+霜境局且起手偏脆时，确保搭档包含扎实前排
    if (!active.includes('shield') && !active.includes('frost') && ['v4_kujata', 'v4_grenadier', 'v4_fox'].includes(lead)) {
      const sturdy = mates.filter((id) => ['v4_sworn', 'v4_stepper', 'v4_crawler', 'v4_nightsorrow'].includes(id));
      if (sturdy.length) mates = sturdy;
    }
    const mate = mates[Math.floor(draw() * mates.length)];
    const rearSupport = (id: string) => id === 'v4_kujata' || id === 'v4_oracle' || CARDS[id].pos === 'back';
    const [front, back] = rearSupport(lead) && !rearSupport(mate) ? [mate, lead] : [lead, mate];
    c.run.team[0].id = front;
    c.run.team[1].id = back;
    rollShop(c.run);
  } else if ((edition ?? 26) >= 30) {
    // 两个独立位置，先抽引荐人，再抽同伴。保留原地图和商店的随机序列。
    const draw = mulberry(seed ^ 0x721f35b9);
    const leads = ['squire', 'stepper', 'nightsorrow', 'snowchaser'];
    const mates = ['fox', 'crawler', 'recruit', 'oracle', 'sworn', 'beetle'];
    const lead = leads[Math.floor(draw() * leads.length)],
      mate = mates[Math.floor(draw() * mates.length)];
    const [front, back] = CARDS[lead].pos === 'back' && CARDS[mate].pos === 'front' ? [mate, lead] : [lead, mate];
    c.run.team[0].id = front;
    c.run.team[1].id = back;
  }
  prepareMap(c);
  return c;
}
// 选择、商店、战斗、奖励的随机序列分区，额外刷新不会改变后续地图或遭遇。
export function stream(c: Campaign, part: number) {
  const r = c.run,
    n = currentNode(r);
  r.rngStep = 50 + (r.act * 32 + (n?.layer ?? 0) * 4 + (n?.col ?? 0)) * 10000 + c.attempt * 500 + part;
}
function rng(c: Campaign, tag: number) {
  return mulberry(
    (c.run.seed ^
      Math.imul(
        2654435761,
        c.run.act * 100000 + c.run.layer * 5000 + (currentNode(c.run)?.col ?? 0) * 1100 + c.attempt * 131 + tag,
      )) >>>
      0,
  );
}
export function encounter(c: Campaign, n: MapNode) {
  const shift = mulberry(c.run.seed ^ Math.imul(n.act + 1, 0x31415927));
  const base = pickEncounter(
    n.act,
    n.kind === 'elite',
    Math.floor(shift() * 600) + n.col + (n.kind === 'elite' ? Math.floor(n.layer / 2) : n.layer),
  );
  return (c.edition ?? 26) >= 29 ? adaptEncounter(base, n.act) : base;
}
// 首领受血量、攻击取整及重试扣心三重影响。困难先减一心，噩梦另增加首领词缀。
const strength = { normal: 0.9, hard: 0.945, nightmare: 1.0 };
const journeyStrength = { normal: 0.9, hard: 0.955, nightmare: 1.015 };
const normalStrength = [1, 1.32, 1.68],
  eliteStrength = [0.96, 1.41, 1.65];
const bossScale: Record<string, [number, number]> = {
  wolfpunch: [1.8, 1.7],
  sandpanther: [1.44, 1.23],
  soulstealer: [1.1, 1.18],
  boreal: [1.07, 1.03],
  decepticle: [1.2, 1.25],
};
// 只改生命。第一幕沿用原曲线，二三幕晚段精英比早段更耐打。
export function stageHealth(n: MapNode, first?: string) {
  if (n.act === 0) return 1;
  const mid = n.act === 1;
  if (n.kind === 'boss') return mid ? 1.08 : 1;
  if (n.kind === 'elite' && mid) return first === 'exp_ram' ? (n.layer >= 4 ? 0.88 : 0.8) : n.layer >= 4 ? 1.08 : 0.92;
  if (n.kind === 'elite') return n.layer < 4 ? 1.13 : n.layer === 4 ? 1.23 : 1.35;
  if (n.kind !== 'battle') return 1;
  if (mid) return (n.layer ? 1.22 : 1) * (first === 'exp_centurion' ? 1.07 : 1);
  return first === 'exp_vanguard' ? (n.layer ? 1.2 : 1.09) : n.layer ? 1.36 : 1.22;
}
export function prepareMap(c: Campaign) {
  const r = c.run;
  if (c.preparedAct === r.act) return;
  c.preparedAct = r.act;
  c.invitationSlot = -1;
  c.invitedId = '';
  c.inviteFrom = 0;
  delete c.pending;
  delete c.veteranInvite;
  const diff = (c.edition !== undefined ? journeyStrength : strength)[r.diff];
  for (const n of r.nodes) {
    if (n.kind === 'boss') {
      if (c.edition === 36) {
        if (n.act === 0) {
          const act1Pool = ['v4_wolfpunch', 'v4_act1_sand'];
          n.bossId = act1Pool[Math.floor(mulberry((r.seed ^ 0x41c701) >>> 0)() * act1Pool.length)];
        } else if (n.act === 1) {
          const act2Pool = ['v4_boreal', 'v4_kolossus'];
          n.bossId = act2Pool[Math.floor(mulberry((r.seed ^ 0x41c702) >>> 0)() * act2Pool.length)];
        } else if (n.act === 2) {
          n.bossId = r.finalBossId ?? 'v4_decepticle';
        }
        if (n.affixes?.length) {
          const legal = allowedBossAffixes(n.bossId);
          n.affixes = n.affixes.map((a) => (legal.includes(a) ? a : legal[0]));
        }
        const def = getBossEncounter(n.bossId)!;
        if (n.bossId?.startsWith('v4_')) {
          const perBoss: Record<string, [number, number]> = {
            v4_wolfpunch: [1.18, 1.08],
            v4_act1_sand: [1.18, 1.08],
            v4_boreal: [1.32, 1.15],
            v4_kolossus: [1.32, 1.15],
            v4_decepticle: [1.32, 1.15],
            v4_soulguards: [1.48, 1.24],
            v4_sandpanther: [1.58, 1.34],
          };
          const [actHp, actAtk] = perBoss[n.bossId] ?? [1.45, 1.22];
          const diffHp = r.diff === 'nightmare' ? 1.3 : r.diff === 'hard' ? 1.18 : 1.0;
          const diffAtk = r.diff === 'nightmare' ? 1.22 : r.diff === 'hard' ? 1.14 : 1.0;
          const v4HpMult = actHp * diffHp;
          const v4AtkMult = actAtk * diffAtk;
          n.enemy = def.units.map((u) => ({
            id: u.id,
            lvl: u.lvl ?? 1,
            scale: Number((v4HpMult / CFG.hpScale).toFixed(4)),
            atkScale: Number(v4AtkMult.toFixed(3)),
          }));
        } else {
          const [hp, atk] = bossScale[n.bossId!];
          n.enemy = makeBossEncounter(n.bossId!, diff).map((u) => ({
            ...u,
            scale: (u.scale ?? 1) * hp * stageHealth(n),
            atkScale: (u.atkScale ?? 1) * atk,
          }));
        }
        const affixNote = n.affixes?.length ? `【词缀·${AFFIXES[n.affixes[0]].name}】${AFFIXES[n.affixes[0]].text}；` : '';
        n.enemyName = `幕末首领 · ${def.name}`;
        n.enemyHint = `${affixNote}${def.hint}`;
        continue;
      }
      const [hp, atk] = bossScale[n.bossId!];
      const early = c.edition !== undefined && n.act === 0;
      const late = (c.edition ?? 26) >= 28 && n.act > 0 && r.diff !== 'nightmare';
      n.enemy = makeBossEncounter(n.bossId!, diff).map((u) => ({
        ...u,
        scale: (u.scale ?? 1) * hp * (early ? 1.2 : late ? 1.03 : 1) * ((c.edition ?? 26) >= 34 ? stageHealth(n) : 1),
        atkScale: (u.atkScale ?? 1) * atk * (early ? 1.1 : 1),
      }));
      continue;
    }
    if (n.kind !== 'battle' && n.kind !== 'elite') continue;
    const e = encounter(c, n);
    const hp =
      (n.kind === 'battle' ? normalStrength : eliteStrength)[n.act] *
      (diff / 0.9) *
      (n.kind === 'battle' && n.layer > 0 && n.act === 0 ? 1.35 : 1);
    const v4DiffHp = c.edition === 36 ? (r.diff === 'nightmare' ? 1.18 : r.diff === 'hard' ? 1.1 : 1) : 1;
    const v4DiffAtk = c.edition === 36 ? (r.diff === 'nightmare' ? 1.14 : r.diff === 'hard' ? 1.08 : 1) : 1;
    const v4EncHp = (c.edition === 36 ? [1, 1.12, 1.3][n.act] : 1) * v4DiffHp;
    const v4EncAtk = (c.edition === 36 ? [1, 1.07, 1.16][n.act] : 1) * v4DiffAtk;
    n.enemy = e.enemies.map((u) => ({
      id: u.id,
      scale: ((hp * v4EncHp) / CFG.hpScale) * ((c.edition ?? 26) >= 34 ? stageHealth(n, e.enemies[0].id) : 1),
      atkScale: ([1, 1.34, 1.76][n.act] + (diff - 0.9) * 0.95) * v4EncAtk,
    }));
    n.enemyName = e.name;
    const passive = c.edition !== undefined && defense(e.enemies[0].id);
    n.enemyHint = passive ? e.enemies[0].name + passive + '。' + e.hint : e.hint;
  }
}
export function enter(c: Campaign, id: string) {
  const r = c.run,
    n = r.nodes.find((x) => x.id === id);
  if (!n || r.phase !== 'map') throw Error(id);
  c.attempt = 0;
  c.rolls = 0;
  c.trained = [];
  delete c.pending;
  r.rngStep = 50 + (n.act * 32 + n.layer * 4 + n.col) * 10000;
  const locked = r.shopLocked && n.kind !== 'tavern' && r.shop.length > 0;
  if (!enterNode(r, id)) throw Error('不可达的节点 ' + id);
  // 全幕未击败精英时，在首次进入首领节点补一次训练。重试不再经过 enter。
  if (c.edition !== undefined && n.kind === 'boss' && c.eliteWinAct !== r.act) {
    r.xp++;
    r.gold += 3;
  }
  if (n.affixes?.includes('haster') && n.kind !== 'boss') {
    // 普通兵没有原生蓄力条，疾令者的第一个空拍改为一次额外敌招。
    n.enemyHint += ' 疾令者会在第一个空闲回合追加一招。';
  }
  if ((r.phase as string) === 'prep') {
    if (c.edition === 35 && r.act && n.layer === 0 && regionIndex(c) === 2) {
      r.freeRefreshes++;
      r.xp++;
    }
    if (c.edition === 36 && n.layer === 0 && regionIndex(c) === 2) {
      r.freeRefreshes++;
    }
    if (n.layer === 0 && r.relics.includes('r_starchart')) r.freeRefreshes++;
    if (!locked) {
      c.invitationSlot = -1;
      tailor(c);
      routeShelf(c);
    }
  }
}
function pinned(c: Campaign) {
  return ['legacy', 'shuffle', 'reserve', 'relay', 'wild', 'veteran', 'late'].includes(c.market);
}
export function inherit(c: Campaign) {
  return c.market === 'legacy' || c.market === 'shuffle';
}
function tailor(c: Campaign) {
  localStock(c);
  if (pinned(c) && c.invitedId) reserve(c);
  const r = c.run;
  if (c.market !== 'copies' && c.economy !== 'forge' && !once(c)) return;
  const pool = r.team.filter((u) => u.lvl < 3 && CARDS[u.id].tier <= r.tavernTier);
  const ready = pool.filter((u) => u.xp === u.lvl);
  if (c.market !== 'copies' && (!ready.length || c.rolls > 0)) return;
  const bag = ready.length ? ready : pool;
  const index = r.shop.length - 1 - Number(c.invitationSlot === r.shop.length - 1);
  if (bag.length && index >= 0) r.shop[index].id = bag[Math.floor(rng(c, 20 + c.rolls)() * bag.length)].id;
}
export function refresh(c: Campaign) {
  const r = c.run;
  if (r.phase !== 'prep' || c.pending !== undefined || (r.gold < 1 && !r.freeRefreshes)) return false;
  stream(c, 10 + c.rolls);
  if (refreshShop(r)) return false;
  c.rolls++;
  c.invitationSlot = -1;
  tailor(c);
  // V4 沙嚎护商犬：每节点首次挑战整备最多享 2 次刷新永久成长（首领重试不计）
  if (c.edition === 36 && !c.attempt && r.currentNodeId) {
    const nodeMap = ((c.howlerRefreshesByNode ??= {})[r.currentNodeId] ??= {});
    for (const u of r.team) {
      if (u.id !== 'v4_howler') continue;
      const used = nodeMap[u.uid] || 0;
      if (used >= 2) continue;
      nodeMap[u.uid] = used + 1;
      u.bonusAtk = (u.bonusAtk ?? 0) + (u.lvl === 3 ? 2 : 1);
      u.bonusHp = (u.bonusHp ?? 0) + (u.lvl >= 2 ? 1 : 0);
    }
  }
  return true;
}
const routes = (c: Campaign) => ['route', 'camp', 'road', 'aid'].includes(c.economy);
const once = (c: Campaign) => c.economy === 'bridge' || c.economy === 'draft' || c.economy === 'supply' || routes(c);
// 前两幕各留一格给首领。额外战利品改为发现高阶卡或定向补给。
export function rewardStep(c: Campaign) {
  const r = c.run,
    top = r.rewardQueue[0];
  if (!top) throw Error('缺奖励');
  stream(c, 240 + r.rewardQueue.length * 10);
  const boss = currentNode(r)?.kind === 'boss';
  if (boss && r.rewardQueue.length === 1) r.rngStep = 1500000 + r.act;
  if ((top.kind === 'relic' || top.kind === 'treasure') && r.relics.length >= r.act * 2 + 1 + Number(boss)) {
    if (c.economy === 'draft') r.rewardQueue[0] = { kind: 'treasure' };
    if (c.economy === 'supply' || routes(c)) {
      // 补给三选一。保留老兵，找能配合的新伙伴，或拿一张补位的中立卡（V4 过滤休战派并排除稀有转移卡）。
      const random = rng(c, 170),
        mine = r.team.map((u) => u.id);
      const basePool = activeRunPool(r).filter(
        (u) => !c.run.v4 || (u.id !== 'v4_devourer' && u.id !== 'v4_scribe'),
      );
      const unowned = basePool.filter(
        (u) => u.tier <= r.tavernTier + 1 && ![...mine, ...r.hand.map((h) => h.id)].includes(u.id),
      );
      const ranked = unowned
        .map((u) => ({ id: u.id, value: affinity(u.id, mine) + random() }))
        .sort((a, b) => b.value - a.value);
      const copies = r.team
        .filter((u) => u.lvl < 3 && (!r.v4 || (u.id !== 'v4_devourer' && u.id !== 'v4_scribe')))
        .sort((a, b) => a.lvl - a.xp - (b.lvl - b.xp));
      const neutral = unowned.filter((u) => u.faction === 'neutral' && u.id !== ranked[0]?.id);
      const ids = [
        copies[0]?.id,
        ranked[0]?.id,
        neutral[Math.floor(random() * neutral.length)]?.id,
        ...ranked.map((u) => u.id),
        ...copies.map((u) => u.id),
      ];
      const choices = [...new Set(ids.filter(Boolean))].slice(0, 3);
      if (choices.length) r.rewardQueue[0] = { kind: 'discover', title: '战地补给 · 选择一名援军', choices };
    }
  }
  return r.rewardQueue[0];
}
export function fieldRecruit(c: Campaign, id: string) {
  const r = c.run;
  if (c.edition === 36 && (CARDS[id]?.tier ?? 1) >= 4) return false; // V4 四五阶核心统一以 1★ 入队
  return c.economy === 'aid' && r.act >= 1 && ![...r.team, ...r.hand].some((u) => u.id === id);
}
export function discover(c: Campaign, id: string) {
  const r = c.run,
    top = r.rewardQueue[0],
    uid = r.nextUid;
  if (top?.kind !== 'discover' || !top.choices.includes(id)) return false;
  const promote = top.title.startsWith('战地补给') && fieldRecruit(c, id);
  const full =
    r.hand.length >= maxHandSize(r) &&
    !canAddToTeam(r, id) &&
    ![...r.team, ...r.hand].some((u) => u.id === id && u.lvl < 3);
  if (!pickDiscoverReward(r, id)) return false;
  if (full) {
    r.gold += 2;
    r.lastSummary = '队伍和替补已满 · 援军改为 2 金';
  }
  if (promote) {
    const recruit = findUnit(r, uid);
    if (recruit) recruit.unit.lvl = 2;
  }
  return true;
}
export function canTrain(c: Campaign, u: { uid: number; lvl: number; xp: number }) {
  if (u.lvl === 3) return false;
  if (c.economy === 'forge' && u.xp === u.lvl) return false;
  return !once(c) || !c.trained.includes(u.uid);
}
export const bonusTraining = (c: Campaign) =>
  (c.edition ?? 26) >= 34 && routes(c) && c.run.act > 0 && c.eliteWinAct !== c.run.act;
export function campfire(c: Campaign, mode: 'train' | 'rest' | 'prepare') {
  const r = c.run,
    xp = r.xp,
    extra = bonusTraining(c);
  if (!pickCampfire(r, mode)) return false;
  if (c.economy !== 'rich' && mode === 'train') {
    r.xp = xp + 1;
    r.lastSummary = '营火强化 · 获得 1 点经验';
  }
  if (routes(c) && mode === 'train') {
    if (extra) {
      r.xp++;
      r.lastSummary = '营火强化 · 获得 2 点经验';
    }
    r.gold += c.economy === 'camp' || extra ? 2 : 1;
    r.upgradeCost = Math.max(0, r.upgradeCost - 1);
    r.lastSummary += '，酒馆升级费降低 1 金，军饷 +' + (c.economy === 'camp' || extra ? 2 : 1);
  }
  return true;
}
// 升星引荐不送牌。每幕第一次在整备中升级，可把两名候选之一放进已空的货架位，原价招募。
// 没有空位则占用最后一个货架位。留位版保留到本幕结束，普通版刷新或离开后失效。随机版保持相同阶层与价格。
function applyZenruiBonus(c: Campaign, target?: RunUnit) {
  if (c.edition !== 36 || !target || CARDS[target.id]?.obstacle) return;
  for (const m of c.run.team) {
    if (m.id === 'v4_zenrui' && m.uid !== target.uid) {
      const g = [2, 3, 5][m.lvl - 1];
      target.bonusAtk = (target.bonusAtk ?? 0) + g;
      target.bonusHp = (target.bonusHp ?? 0) + g;
    }
  }
}

export function grow(c: Campaign, uid: number, via: 'xp' | number) {
  const r = c.run,
    u = r.team.find((x) => x.uid === uid);
  if (!u || r.phase !== 'prep' || c.pending !== undefined) return false;
  const old = u.lvl;
  if (via === 'xp' && !canTrain(c, u)) return false;
  if (via !== 'xp' && findUnit(r, via)?.unit.lvl !== 1) return false;
  if (via === 'xp' ? feedGlobalXp(r, uid) : mergeSameUnit(r, via, uid)) return false;
  if (via === 'xp' && once(c)) c.trained.push(uid);
  if (old !== u.lvl) {
    applyZenruiBonus(c, u);
    if (c.inviteAct !== r.act && !['open', 'copies', 'solo'].includes(c.market)) c.pending = uid;
  }
  claimPendingRewards(c);
  return true;
}
export function invitation(c: Campaign, source: string): string[] {
  const r = c.run;
  if (c.inviteAct === r.act || r.phase !== 'prep' || !c.pending) return [];
  const owned = [...r.team, ...r.hand].map((u) => u.id);
  if (!r.team.some((u) => u.uid === c.pending && u.id === source && u.lvl > 1)) return [];
  if (c.edition === 36 && CARDS[source]?.v4) {
    const pool = activeRunPool(r).filter(
      (u) =>
        u.tier <= Math.min(4, r.tavernTier + 1) &&
        !owned.includes(u.id) &&
        u.id !== 'v4_devourer' &&
        u.id !== 'v4_scribe',
    );
    const random = rng(c, 94);
    const ranked = pool
      .map((u) => ({
        id: u.id,
        score:
          affinity(u.id, [source]) * 3 +
          affinity(u.id, r.team.map((x) => x.id)) +
          (u.faction === CARDS[source]?.faction ? 1.5 : 0) +
          random() * 2,
      }))
      .sort((a, b) => b.score - a.score);
    if (r.act === 0 && source === 'v4_kujata') {
      const beast = ranked.find((x) => ['v4_earthwalker', 'v4_whelp', 'v4_raptor'].includes(x.id));
      const other = ranked.find((x) => x.id !== beast?.id && CARDS[x.id].faction !== 'magma') ?? ranked.find((x) => x.id !== beast?.id);
      if (beast && other) return [beast.id, other.id];
    }
    const first = ranked[0]?.id;
    if (!first) return [];
    const second =
      ranked.find((x) => x.id !== first && CARDS[x.id].faction !== CARDS[first].faction)?.id ??
      ranked.find((x) => x.id !== first)?.id;
    return second ? [first, second] : [first];
  }
  const away = c.edition === 35 && r.act ? region(c).away : [];
  const pool = RUN_POOL.filter(
    (u) => u.tier <= Math.min(4, r.tavernTier + 1) && !owned.includes(u.id) && !away.includes(u.id),
  );
  const random = rng(c, 94);
  const options = pool
    .map((u) => ({
      id: u.id,
      rank:
        affinity(u.id, [source]) * 3 +
        affinity(
          u.id,
          r.team.map((x) => x.id),
        ) +
        random() * 2,
    }))
    .sort((a, b) => b.rank - a.rank);
  if ((c.edition ?? 26) >= 29 && c.market === 'veteran') {
    const pool = options.map((o) => o.id);
    if (r.act > 0) {
      const advance = nextPartners(
        r.team.map((u) => u.id),
        source,
        pool,
      );
      const field = r.team.map((u) => u.id);
      const finish = pool.filter((id) => completesPath(id, field));
      // 收尾时优先给一条能补全的路线，另一项保留现有配合或新的方向。
      const a = advance[0] ?? finish[0] ?? ((c.edition ?? 26) >= 31 ? pool[0] : undefined);
      const cross =
        (c.edition ?? 26) >= 32 && a
          ? rotatingOffer(
              field,
              source,
              pool,
              a,
              c.previousOffers,
              r.team.filter((u) => u.lvl >= 2).map((u) => u.id),
              rng(c, 95)(),
              c.edition,
              c.drill?.id,
            )
          : c.edition === 31 && a
            ? mixedOffer(field, source, pool, a)
            : undefined;
      const other = cross ?? finish.find((id) => id !== a) ?? pool.find((id) => id !== a);
      if (a && other) return [a, other];
    }
    const preferred = r.act === 0 ? openingOffers(source, owned, pool) : [];
    if (preferred.length === 2) return preferred;
    if (preferred.length === 1) {
      const alternatives = pool.filter((id) => id !== preferred[0]);
      const next = alternateChoice(
        [preferred[0], ...alternatives],
        r.team.map((u) => u.id),
        source,
      );
      return [preferred[0], ...(next ? [next] : alternatives.slice(0, 1))];
    }
  }
  const a = options[0];
  if (!a) return [];
  const b = options.find((o) => CARDS[o.id].faction !== CARDS[a.id].faction) ?? options[1];
  if (c.edition !== undefined) {
    const second = alternateChoice(
      options.map((o) => o.id),
      r.team.map((u) => u.id),
      source,
    );
    if (second) return [a.id, second];
  }
  const offered = [a, b].filter(Boolean).map((o) => o.id);
  if (c.market === 'late' && r.act === 2) {
    const old = r.team.filter((u) => u.lvl < 3 && u.id !== source).sort((a, b) => a.lvl - a.xp - (b.lvl - b.xp))[0];
    if (old) return [a.id, old.id];
  }
  if (!['random', 'shuffle', 'wild'].includes(c.market)) return offered;
  const picked: string[] = [];
  for (const id of offered) {
    const choices = pool.filter((u) => u.tier === CARDS[id].tier && !picked.includes(u.id));
    picked.push(choices[Math.floor(random() * choices.length)].id);
  }
  return picked;
}
// 训练前在副本中确实升星。候选取决于队伍、酒馆与本幕引荐记录，不改变本局状态。
export function previewInvitation(c: Campaign, uid: number) {
  if ((c.edition ?? 26) < 29 || c.inviteAct === c.run.act || !c.run.xp) return [];
  const copy = structuredClone(c);
  const u = copy.run.team.find((x) => x.uid === uid);
  if (!u || u.xp !== u.lvl || !grow(copy, uid, 'xp') || copy.pending !== uid) return [];
  return invitation(copy, u.id);
}
export function invite(c: Campaign, source: string, card: string | null) {
  const picks = invitation(c, source);
  if (!picks.length || (card !== null && !picks.includes(card))) return false;
  const r = c.run;
  if ((c.edition ?? 26) >= 32 && r.act === 1) {
    c.previousOffers = picks;
    if (card && veteran(c, card)) c.veteranInvite = card;
  }
  c.inviteAct = r.act;
  c.inviteFrom = c.pending!;
  delete c.pending;
  if (card) {
    c.invitedId = card;
    reserve(c);
  }
  return true;
}
function reserve(c: Campaign) {
  const r = c.run;
  let i = r.shop.findIndex((o) => o.sold);
  if (i < 0) i = r.shop.length - 1;
  c.invitationSlot = i;
  r.shop[i] = { id: c.invitedId, price: unitBuyPrice(r) };
}
export const carry = (u: { lvl: number; xp: number }) =>
  Math.min(2, Math.ceil(((u.lvl === 3 ? 5 : u.lvl === 2 ? 2 : 0) + u.xp) / 2));
// 首幕一阶、第二幕三阶跨派搭档、第三幕全阶引荐新人二星入队。普通货架不享受引荐待遇。
export function veteran(c: Campaign, id: string) {
  if (c.edition === 36 && CARDS[id]?.v4) {
    if (id === 'v4_devourer' || id === 'v4_scribe') return false;
    const eligible =
      (c.run.act === 0 && CARDS[id]?.tier === 1) ||
      (c.run.act === 1 && CARDS[id]?.tier === 3) ||
      (c.run.act === 2 && (CARDS[id]?.tier ?? 5) <= 3);
    return c.market === 'veteran' && eligible && ![...c.run.team, ...c.run.hand].some((u) => u.id === id);
  }
  const apprenticeship =
    (c.edition ?? 26) >= 32 &&
    c.run.act === 1 &&
    CARDS[id]?.tier === 3 &&
    (c.pending !== undefined
      ? !!mixFor(
          id,
          c.run.team.map((u) => u.id),
        )
      : c.veteranInvite === id && c.invitedId === id);
  const eligible =
    apprenticeship || c.run.act === 2 || ((c.edition ?? 26) >= 29 && c.run.act === 0 && CARDS[id].tier === 1);
  return c.market === 'veteran' && eligible && ![...c.run.team, ...c.run.hand].some((u) => u.id === id);
}
export function acquire(c: Campaign, index: number, retire: number[]) {
  const r = c.run,
    o = r.shop[index];
  if (!Number.isInteger(index) || r.phase !== 'prep' || c.pending !== undefined || !o || o.sold || o.price > r.gold)
    return false;
  const offer = c.invitationSlot === index && o.id === c.invitedId;
  const retiring = r.team.filter((u) => retire.includes(u.uid));
  if (retire.length !== retiring.length || retire.length >= r.team.length) return false;
  // 接班实验仅在引荐者留队且恰好一名队员退役时，继承其一半经验。
  const linked = offer && inherit(c) && r.team.some((u) => u.uid === c.inviteFrom && !retire.includes(u.uid));
  const xp = linked && retiring.length === 1 ? carry(retiring[0]) : 0;
  const copy = structuredClone({ ...r, nodes: [] });
  for (const uid of retire) if (sellUnit(copy, uid)) return false;
  const before = copy.nextUid;
  if (buyOffer(copy, index)) return false;
  const next = copy.team.find((u) => u.uid === before);
  if (coreOffer(c, index) || (offer && veteran(c, o.id))) {
    const recruit = next ?? copy.hand.find((u) => u.uid === before);
    if (recruit) recruit.lvl = 2;
  }
  if (next && xp) {
    next.lvl = xp === 2 ? 2 : 1;
    next.xp = xp === 2 ? 0 : xp;
  }
  const retainedLevels = new Map(r.team.map((x) => [x.uid, x.lvl]));
  const original = r.team.map((u) => u.uid);
  if (retire.length && !next) return false;
  if (next && retire.length === 1) {
    copy.team.splice(copy.team.indexOf(next), 1);
    copy.team.splice(original.indexOf(retire[0]), 0, next);
  }
  if (c.edition === 36 && !copy.team.some((u) => !CARDS[u.id]?.obstacle)) return false;
  r.gold = copy.gold;
  r.team = copy.team;
  r.hand = copy.hand;
  r.nextUid = copy.nextUid;
  r.shop = copy.shop;
  // 手牌满时 V2 直接合入。该次升星和手动合入走同一个邀请条件。
  if (copy.nextUid === before) {
    const leveled = [...copy.team, ...copy.hand].find((x) => x.id === o.id && x.lvl > (retainedLevels.get(x.uid) ?? 3));
    if (leveled) {
      applyZenruiBonus(c, leveled);
      if (c.inviteAct !== r.act && !['open', 'copies', 'solo'].includes(c.market) && copy.team.includes(leveled)) {
        c.pending = leveled.uid;
      }
    }
  }
  if (offer) {
    c.invitedId = '';
    delete c.veteranInvite;
    c.invitationSlot = -1;
  }
  return true;
}

// 个人训练与整队授勋分开。授勋每幕只选一条路，接班时原队员离队，不触发出售、合入或引荐。
export function canHonor(c: Campaign) {
  return (
    (c.edition ?? 26) >= 30 &&
    c.run.act > 0 &&
    c.honorAct !== c.run.act &&
    c.run.phase === 'prep' &&
    c.pending === undefined
  );
}
export function honorCandidates(c: Campaign) {
  return canHonor(c) ? c.run.team.filter((u) => u.lvl === 2 && CARDS[u.id].tier <= 2) : [];
}
export function successors(c: Campaign) {
  if (!canHonor(c)) return [];
  const r = c.run;
  const owned = new Set([...r.team, ...r.hand].map((u) => u.id));
  const available = new Map<string, number>();
  const reserved = r.shop[c.invitationSlot];
  r.shop.forEach((o, i) => {
    const d = CARDS[o.id];
    if (o.id === 'v4_devourer' || o.id === 'v4_scribe') return;
    if (d.obstacle && r.team.filter((u) => !CARDS[u.id].obstacle).length < 2) return;
    if (o.sold || owned.has(o.id) || d.tier < 3 || d.tier > 4 || d.size === 2) return;
    if (reserved && !reserved.sold && reserved.id === o.id && o.id === c.invitedId && veteran(c, o.id)) return;
    const prev = available.get(o.id);
    if (
      prev === undefined ||
      r.shop[prev].price > o.price ||
      (r.shop[prev].price === o.price && prev === c.invitationSlot)
    )
      available.set(o.id, i);
  });
  return [...available.values()];
}
export const honorPrice = 3;
export function honorCost(c: Campaign, slot?: number | 'teach'): number {
  const base = typeof slot === 'number' ? (c.run.shop[slot]?.price ?? honorPrice) : honorPrice;
  const disc = c.edition === 36 && c.honorDiscountAct === c.run.act ? 2 : 0;
  return Math.max(0, base - disc);
}
export function canTeachPaladin(c: Campaign, uid: number): RunUnit | undefined {
  if (c.edition !== 36 || !canHonor(c)) return undefined;
  const idx = c.run.team.findIndex((u) => u.uid === uid);
  const u = c.run.team[idx];
  if (!u || u.id !== 'v4_templar' || u.lvl !== 2) return undefined;
  const pupil = c.run.team[idx + 1];
  if (!pupil || CARDS[pupil.id]?.obstacle || pupil.id === 'v4_templar' || pupil.paladinMark) return undefined;
  if (!c.run.team.some((x, i) => i !== idx && !CARDS[x.id]?.obstacle)) return undefined;
  return pupil;
}
export function honor(c: Campaign, uid: number, slot?: number | 'teach') {
  const current = honorCandidates(c).find((u) => u.uid === uid);
  if (!current) return false;
  const r = c.run;
  const cost = honorCost(c, slot);
  if (r.gold < cost) return false;
  if (slot === undefined) {
    r.gold -= cost;
    current.lvl = 3;
    current.xp = 0;
    applyZenruiBonus(c, current);
  } else if (slot === 'teach') {
    const pupil = canTeachPaladin(c, uid);
    if (!pupil) return false;
    r.gold -= cost;
    pupil.paladinMark = true;
    pupil.paladinBlock = true;
    pupil.bonusAtk = (pupil.bonusAtk ?? 0) + 2;
    pupil.bonusHp = (pupil.bonusHp ?? 0) + 2;
    r.team.splice(r.team.indexOf(current), 1);
    applyZenruiBonus(c, pupil);
    claimPendingRewards(c);
  } else {
    if (!successors(c).includes(slot)) return false;
    const o = r.shop[slot];
    if (CARDS[o.id]?.id === 'v4_devourer' || CARDS[o.id]?.id === 'v4_scribe') return false;
    const neo: RunUnit = { uid: r.nextUid++, id: o.id, lvl: 2, xp: 0 };
    r.team[r.team.indexOf(current)] = neo;
    r.gold -= cost;
    o.sold = true;
    if (c.invitationSlot === slot) {
      c.invitationSlot = -1;
      c.invitedId = '';
      delete c.veteranInvite;
    }
    applyZenruiBonus(c, neo);
  }
  if (c.honorDiscountAct === r.act) delete c.honorDiscountAct;
  c.honorAct = r.act;
  return true;
}

// ================= V4 双饰品选购、暂存奖励队列与【吞噬 / 移魂】状态机 =================
export function grantRewardUnitV4(c: Campaign, cardId: string, lvl: Lvl = 1): 'team' | 'hand' | 'queued' {
  const r = c.run;
  if (r.hand.length < maxHandSize(r)) {
    r.hand.push({ uid: r.nextUid++, id: cardId, lvl, xp: 0 });
    return 'hand';
  }
  if (canAddToTeam(r, cardId)) {
    r.team.push({ uid: r.nextUid++, id: cardId, lvl, xp: 0 });
    return 'team';
  }
  (c.pendingRewards ??= []).push({ id: cardId, lvl });
  return 'queued';
}

export function claimPendingRewards(c: Campaign): number {
  if (!c.pendingRewards?.length) return 0;
  const r = c.run;
  let claimed = 0;
  const stay: Array<{ id: string; lvl: Lvl }> = [];
  for (const item of c.pendingRewards) {
    if (r.hand.length < maxHandSize(r)) {
      r.hand.push({ uid: r.nextUid++, id: item.id, lvl: item.lvl, xp: 0 });
      claimed++;
    } else if (canAddToTeam(r, item.id)) {
      r.team.push({ uid: r.nextUid++, id: item.id, lvl: item.lvl, xp: 0 });
      claimed++;
    } else {
      stay.push(item);
    }
  }
  c.pendingRewards = stay;
  return claimed;
}

export function chooseTrinket(c: Campaign, id: string | null): boolean | string {
  if (c.edition !== 36) return false;
  const tier = c.run.act === 1 && !c.lesserTrinketDone ? 'lesser' : c.run.act === 2 && !c.greaterTrinketDone ? 'greater' : null;
  if (!tier) return false;
  if (id === null) {
    if (tier === 'lesser') c.lesserTrinketDone = true;
    else c.greaterTrinketDone = true;
    return true;
  }
  const offers = trinketOffers(c, tier);
  const t = offers.find((o) => o.id === id) ?? TRINKETS[id];
  if (!t || !offers.some((o) => o.id === id)) return '不在当前可选饰品中';
  if (c.run.gold < t.price) return `金币不足（需要 ${t.price} 金）`;
  c.run.gold -= t.price;
  (c.trinkets ??= []).push(t.id);
  if (t.wolfGain) {
    c.wolfBonus ??= { atk: 0, hp: 0 };
    c.wolfBonus.atk += t.wolfGain.atk;
    c.wolfBonus.hp += t.wolfGain.hp;
  }
  if (t.xpGain) c.run.xp += t.xpGain;
  if (t.freeRefresh) c.run.extraFreeRefreshes = (c.run.extraFreeRefreshes ?? 0) + 1;
  if (t.honorDiscount) c.honorDiscountAct = c.run.act;
  if (t.gluttonBonus) c.gluttonBoxReady = true;
  if (t.gifts) {
    for (const gid of t.gifts) grantRewardUnitV4(c, gid, 1);
  }
  if (tier === 'lesser') c.lesserTrinketDone = true;
  else c.greaterTrinketDone = true;
  return true;
}

export function v4UnitStats(c: Campaign, u: Pick<RunUnit, 'id' | 'lvl' | 'guard' | 'bonusAtk' | 'bonusHp'>) {
  const dummy = createBattle([], [], 1, { v4: c.edition === 36, wolfBonus: c.wolfBonus });
  return makeUnit(dummy, 0, {
    id: u.id,
    lvl: u.lvl,
    guard: u.guard,
    bonusAtk: u.bonusAtk,
    bonusHp: u.bonusHp,
    scale: 1 / CFG.hpScale,
    atkScale: 1,
  });
}

const EXCLUDED_TRANSFER_TARGETS = new Set(['v4_egg', 'v4_devourer', 'v4_scribe']);
function isValidTransferBody(u: RunUnit | undefined): u is RunUnit {
  return !!u && !CARDS[u.id]?.obstacle && !EXCLUDED_TRANSFER_TARGETS.has(u.id);
}

export function devourReceivers(c: Campaign, victimUid: number, casterUid?: number): RunUnit[] {
  return [...c.run.team, ...c.run.hand].filter(
    (u) => u.uid !== victimUid && u.uid !== casterUid && isValidTransferBody(u),
  );
}

export function canCastDevour(c: Campaign, casterUid: number): { ok: boolean; reason?: string; victim?: RunUnit; receivers?: RunUnit[] } {
  const r = c.run;
  if (c.edition !== 36 || r.phase !== 'prep') return { ok: false, reason: '仅整备阶段可用' };
  if (c.pending !== undefined) return { ok: false, reason: '请先完成升星引荐' };
  const idx = r.team.findIndex((u) => u.uid === casterUid && u.id === 'v4_devourer');
  if (idx < 0) return { ok: false, reason: '需先上阵至前邻身后' };
  const victim = r.team[idx - 1];
  if (!victim || CARDS[victim.id]?.obstacle) return { ok: false, reason: '前邻需为非障碍友军' };
  const receivers = devourReceivers(c, victim.uid, casterUid);
  if (!receivers.length) return { ok: false, reason: '没有可接收属性的有效友军' };
  const teamFightersLeft = r.team.filter(
    (u) => u.uid !== victim.uid && u.uid !== casterUid && !CARDS[u.id]?.obstacle,
  ).length;
  if (teamFightersLeft <= 0 && !receivers.some((x) => canAddToTeam({ ...r, team: r.team.filter((t) => t.uid !== victim.uid && t.uid !== casterUid) }, x.id))) {
    return { ok: false, reason: '施放后队列将缺少可出战友军' };
  }
  return { ok: true, victim, receivers };
}

export function castDevour(c: Campaign, casterUid: number): { ok: boolean; msg: string; targetUid?: number } {
  const check = canCastDevour(c, casterUid);
  if (!check.ok || !check.victim || !check.receivers) return { ok: false, msg: check.reason ?? '无法吞噬' };
  const r = c.run;
  const caster = r.team.find((u) => u.uid === casterUid)!;
  const victim = check.victim;
  const st = v4UnitStats(c, victim);
  const extra = caster.lvl === 3 ? 5 : caster.lvl === 2 ? 2 : 0;
  const gainAtk = st.atk + extra;
  const gainHp = st.hp + extra;
  const pick = check.receivers[Math.floor(rng(c, 310 + r.nextUid + caster.uid)() * check.receivers.length)];
  pick.bonusAtk = (pick.bonusAtk ?? 0) + gainAtk;
  pick.bonusHp = (pick.bonusHp ?? 0) + gainHp;
  r.team = r.team.filter((u) => u.uid !== victim.uid && u.uid !== casterUid);
  // 若队列已无非障碍友军且接收者在替补席，自动顶上确保合法阵线
  if (!r.team.some((u) => !CARDS[u.id]?.obstacle) && r.hand.includes(pick) && canAddToTeam(r, pick.id)) {
    r.hand.splice(r.hand.indexOf(pick), 1);
    r.team.push(pick);
  }
  r.gold += 1; // 自动退役返还 1 金
  claimPendingRewards(c);
  const refillNote = r.hand.length > 0 && teamSlotsUsed(r) < maxTeamSlots(r) ? ' · 已腾出阵位，别忘从手牌补人！' : '';
  return {
    ok: true,
    targetUid: pick.uid,
    msg: `吞噬${CARDS[victim.id].name} → ${CARDS[pick.id].name} 永久 +${gainAtk}/+${gainHp}（魔仆退役 +1 金${refillNote}）`,
  };
}

export function castDevourFromShop(c: Campaign, shopSlot: number, victimUid: number): { ok: boolean; msg: string; targetUid?: number } {
  const r = c.run;
  const offer = r.shop[shopSlot];
  if (c.edition !== 36 || r.phase !== 'prep' || c.pending !== undefined) return { ok: false, msg: '当前不可施放' };
  if (!offer || offer.sold || offer.id !== 'v4_devourer') return { ok: false, msg: '无效的噬魂魔仆货架位' };
  if (r.gold < offer.price) return { ok: false, msg: '金币不足' };
  const victim = r.team.find((u) => u.uid === victimUid);
  if (!victim || CARDS[victim.id]?.obstacle) return { ok: false, msg: '请选择场上非障碍队员作为吞噬供体' };
  const receivers = devourReceivers(c, victim.uid);
  if (!receivers.length) return { ok: false, msg: '没有可接收属性的有效友军' };
  const st = v4UnitStats(c, victim);
  const pick = receivers[Math.floor(rng(c, 330 + r.nextUid + victim.uid)() * receivers.length)];
  r.gold -= offer.price;
  offer.sold = true;
  if (c.invitationSlot === shopSlot) {
    c.invitationSlot = -1;
    c.invitedId = '';
    delete c.veteranInvite;
  }
  pick.bonusAtk = (pick.bonusAtk ?? 0) + st.atk;
  pick.bonusHp = (pick.bonusHp ?? 0) + st.hp;
  r.team = r.team.filter((u) => u.uid !== victim.uid);
  if (!r.team.some((u) => !CARDS[u.id]?.obstacle) && r.hand.includes(pick) && canAddToTeam(r, pick.id)) {
    r.hand.splice(r.hand.indexOf(pick), 1);
    r.team.push(pick);
  }
  r.gold += 1; // 自动退役返还 1 金
  claimPendingRewards(c);
  const refillNote = r.hand.length > 0 && teamSlotsUsed(r) < maxTeamSlots(r) ? ' · 已腾出阵位，别忘从手牌补人！' : '';
  return {
    ok: true,
    targetUid: pick.uid,
    msg: `吞噬${CARDS[victim.id].name} → ${CARDS[pick.id].name} 永久 +${st.atk}/+${st.hp}（魔仆退役 +1 金${refillNote}）`,
  };
}

export function canCastSoulTransfer(c: Campaign, casterUid: number): { ok: boolean; reason?: string; donor?: RunUnit; receiver?: RunUnit } {
  const r = c.run;
  if (c.edition !== 36 || r.phase !== 'prep') return { ok: false, reason: '仅整备阶段可用' };
  if (c.pending !== undefined) return { ok: false, reason: '请先完成升星引荐' };
  const idx = r.team.findIndex((u) => u.uid === casterUid && u.id === 'v4_scribe');
  if (idx < 0) return { ok: false, reason: '需先置于老兵与新核之间' };
  const donor = r.team[idx - 1];
  const receiver = r.team[idx + 1];
  if (!isValidTransferBody(donor) || !isValidTransferBody(receiver)) {
    return { ok: false, reason: '前邻与后邻均须为非障碍常规战员（不含龙卵/魔仆/侍僧）' };
  }
  const caster = r.team[idx];
  const extra = caster.lvl === 3 ? 5 : caster.lvl === 2 ? 2 : 0;
  if ((donor.bonusAtk ?? 0) <= 0 && (donor.bonusHp ?? 0) <= 0 && !donor.paladinMark && extra === 0 && !c.gluttonBoxReady) {
    return { ok: false, reason: '前邻老兵尚无后天常驻加成或传艺印记' };
  }
  return { ok: true, donor, receiver };
}

function executeSoulTransferPair(c: Campaign, donor: RunUnit, receiver: RunUnit, extra: number): string {
  const glutton = c.gluttonBoxReady ? 4 : 0;
  const gainAtk = (donor.bonusAtk ?? 0) + extra + glutton;
  const gainHp = (donor.bonusHp ?? 0) + extra + glutton;
  receiver.bonusAtk = (receiver.bonusAtk ?? 0) + gainAtk;
  receiver.bonusHp = (receiver.bonusHp ?? 0) + gainHp;
  donor.bonusAtk = 0;
  donor.bonusHp = 0;
  if (c.gluttonBoxReady) {
    c.gluttonBoxReady = false;
    receiver.paladinBlock = true;
  }
  let markNote = '';
  if (donor.paladinMark) {
    if (receiver.id === 'v4_templar' || receiver.paladinMark) {
      markNote = '，目标已具传挡，印记留存原老兵';
    } else {
      delete donor.paladinMark;
      receiver.paladinMark = true;
      markNote = '，继承传艺印记';
    }
  }
  return `移魂：${CARDS[donor.id].name} → ${CARDS[receiver.id].name} +${gainAtk}/+${gainHp}${glutton ? '（含贪食魔盒+4/+4与格挡）' : ''}${markNote}（侍僧退役 +1 金）`;
}

export function castSoulTransfer(c: Campaign, casterUid: number): { ok: boolean; msg: string; targetUid?: number } {
  const check = canCastSoulTransfer(c, casterUid);
  if (!check.ok || !check.donor || !check.receiver) return { ok: false, msg: check.reason ?? '无法移魂' };
  const r = c.run;
  const idx = r.team.findIndex((u) => u.uid === casterUid)!;
  const caster = r.team[idx];
  const extra = caster.lvl === 3 ? 5 : caster.lvl === 2 ? 2 : 0;
  const msg = executeSoulTransferPair(c, check.donor, check.receiver, extra);
  r.team.splice(idx, 1);
  r.gold += 1;
  claimPendingRewards(c);
  return { ok: true, targetUid: check.receiver.uid, msg };
}

export function castSoulTransferFromShop(
  c: Campaign,
  shopSlot: number,
  donorUid: number,
  receiverUid: number,
): { ok: boolean; msg: string; targetUid?: number } {
  const r = c.run;
  const offer = r.shop[shopSlot];
  if (c.edition !== 36 || r.phase !== 'prep' || c.pending !== undefined) return { ok: false, msg: '当前不可施放' };
  if (!offer || offer.sold || offer.id !== 'v4_scribe') return { ok: false, msg: '无效的移魂侍僧货架位' };
  if (r.gold < offer.price) return { ok: false, msg: '金币不足' };
  const donor = findUnit(r, donorUid)?.unit;
  const receiver = findUnit(r, receiverUid)?.unit;
  if (!isValidTransferBody(donor) || !isValidTransferBody(receiver) || donor.uid === receiver.uid) {
    return { ok: false, msg: '供体与接收者均须为非障碍常规战员' };
  }
  if ((donor.bonusAtk ?? 0) <= 0 && (donor.bonusHp ?? 0) <= 0 && !donor.paladinMark && !c.gluttonBoxReady) {
    return { ok: false, msg: '所选老兵尚无后天常驻加成或传艺印记' };
  }
  r.gold -= offer.price;
  offer.sold = true;
  if (c.invitationSlot === shopSlot) {
    c.invitationSlot = -1;
    c.invitedId = '';
    delete c.veteranInvite;
  }
  const msg = executeSoulTransferPair(c, donor, receiver, 0);
  r.gold += 1;
  claimPendingRewards(c);
  return { ok: true, targetUid: receiver.uid, msg };
}

export function castDevourFromHand(c: Campaign, handUid: number, victimUid: number): { ok: boolean; msg: string; targetUid?: number } {
  const r = c.run;
  if (c.edition !== 36 || r.phase !== 'prep' || c.pending !== undefined) return { ok: false, msg: '当前不可施放' };
  const hi = r.hand.findIndex((u) => u.uid === handUid && u.id === 'v4_devourer');
  if (hi < 0) return { ok: false, msg: '手牌中未找到噬魂魔仆' };
  const caster = r.hand[hi];
  const victim = r.team.find((u) => u.uid === victimUid);
  if (!victim || CARDS[victim.id]?.obstacle) return { ok: false, msg: '请选择场上非障碍队员作为吞噬供体' };
  const receivers = devourReceivers(c, victim.uid, caster.uid);
  if (!receivers.length) return { ok: false, msg: '没有可接收属性的有效友军' };
  const st = v4UnitStats(c, victim);
  const extra = caster.lvl === 3 ? 5 : caster.lvl === 2 ? 2 : 0;
  const gainAtk = st.atk + extra;
  const gainHp = st.hp + extra;
  const pick = receivers[Math.floor(rng(c, 340 + r.nextUid + caster.uid)() * receivers.length)];
  pick.bonusAtk = (pick.bonusAtk ?? 0) + gainAtk;
  pick.bonusHp = (pick.bonusHp ?? 0) + gainHp;
  r.hand.splice(hi, 1);
  r.team = r.team.filter((u) => u.uid !== victim.uid);
  if (!r.team.some((u) => !CARDS[u.id]?.obstacle) && r.hand.includes(pick) && canAddToTeam(r, pick.id)) {
    r.hand.splice(r.hand.indexOf(pick), 1);
    r.team.push(pick);
  }
  r.gold += 1;
  claimPendingRewards(c);
  const refillNote = r.hand.length > 0 && teamSlotsUsed(r) < maxTeamSlots(r) ? ' · 已腾出阵位，别忘从手牌补人！' : '';
  return {
    ok: true,
    targetUid: pick.uid,
    msg: `吞噬${CARDS[victim.id].name} → ${CARDS[pick.id].name} 永久 +${gainAtk}/+${gainHp}（魔仆退役 +1 金${refillNote}）`,
  };
}

export function castSoulTransferFromHand(
  c: Campaign,
  handUid: number,
  donorUid: number,
  receiverUid: number,
): { ok: boolean; msg: string; targetUid?: number } {
  const r = c.run;
  if (c.edition !== 36 || r.phase !== 'prep' || c.pending !== undefined) return { ok: false, msg: '当前不可施放' };
  const hi = r.hand.findIndex((u) => u.uid === handUid && u.id === 'v4_scribe');
  if (hi < 0) return { ok: false, msg: '手牌中未找到移魂侍僧' };
  const caster = r.hand[hi];
  const donor = findUnit(r, donorUid)?.unit;
  const receiver = findUnit(r, receiverUid)?.unit;
  if (!isValidTransferBody(donor) || !isValidTransferBody(receiver) || donor.uid === receiver.uid) {
    return { ok: false, msg: '供体与接收者均须为非障碍常规战员' };
  }
  if ((donor.bonusAtk ?? 0) <= 0 && (donor.bonusHp ?? 0) <= 0 && !donor.paladinMark && !c.gluttonBoxReady) {
    return { ok: false, msg: '所选老兵尚无后天常驻加成或传艺印记' };
  }
  const extra = caster.lvl === 3 ? 5 : caster.lvl === 2 ? 2 : 0;
  r.hand.splice(hi, 1);
  const msg = executeSoulTransferPair(c, donor, receiver, extra);
  r.gold += 1;
  claimPendingRewards(c);
  return { ok: true, targetUid: receiver.uid, msg };
}

export type Launch = NonNullable<ReturnType<typeof prepareBattleLaunch>> & { supply?: boolean; benched?: string[] };
export function launch(c: Campaign, supply = false): Launch {
  if (c.run.phase !== 'prep' || c.run.tavernMode || c.pending !== undefined) throw Error('未处于战前整备');
  stream(c, 150);
  const l = prepareBattleLaunch(c.run);
  if (!l) throw Error('出战队伍无效');
  if ((c.edition ?? 26) >= 31)
    l.mine.forEach((spec, i) => {
      const u = c.run.team[i];
      spec.rosterUid = u.uid;
      if (u.guard) spec.guard = u.guard;
      if (u.bonusAtk) spec.bonusAtk = u.bonusAtk;
      if (u.bonusHp) spec.bonusHp = u.bonusHp;
      if (u.paladinMark) spec.paladinMark = true;
      if (u.paladinBlock) spec.paladinBlock = true;
    });
  if (l.affixes?.includes('suppressor')) {
    let available = maxTeamSlots(c.run) - 1;
    const benched: string[] = [];
    if (c.edition === 36) {
      // V4 压制者：严格从队尾向左截断，绝不从队列中段抽牌破坏相邻关系；若截断后仅剩障碍物则保底留下首名作战单位
      const capLimit = available;
      const kept: UnitSpec[] = [];
      for (const u of l.mine) {
        const slots = CARDS[u.id].size ?? 1;
        if (slots <= available && benched.length === 0) {
          kept.push(u);
          available -= slots;
        } else {
          benched.push(u.id);
        }
      }
      if (!kept.some((u) => !CARDS[u.id]?.obstacle)) {
        const fighter = l.mine.find((u) => !CARDS[u.id]?.obstacle && (CARDS[u.id].size ?? 1) <= capLimit);
        if (fighter) {
          const fSlots = CARDS[fighter.id].size ?? 1;
          while (kept.length && kept.reduce((s, x) => s + (CARDS[x.id].size ?? 1), 0) + fSlots > capLimit) {
            const popped = kept.pop()!;
            benched.unshift(popped.id);
          }
          const bi = benched.indexOf(fighter.id);
          if (bi >= 0) benched.splice(bi, 1);
          kept.push(fighter);
        }
      }
      l.mine = kept;
    } else {
      l.mine = l.mine.filter((u) => {
        const slots = CARDS[u.id].size ?? 1;
        if (slots > available) {
          benched.push(u.id);
          return false;
        }
        available -= slots;
        return true;
      });
    }
    if (benched.length) Object.assign(l, { benched });
  }
  if (supply && c.run.regroup > 0) {
    c.run.regroup--;
    return { ...l, regroup: c.run.regroup, supply: true };
  }
  return l;
}
const ally = (u: UnitSpec) => ({ ...u, scale: 1 / CFG.hpScale, atkScale: 1 });
export function battle(c: Campaign, l: Launch): Game {
  const n = currentNode(c.run)!;
  const cycle = n.kind === 'boss' ? [null] : [...encounter(c, n).cycle];
  if (l.affixes?.includes('haster') && n.kind !== 'boss') {
    const first = cycle.indexOf(null);
    if (first >= 0) cycle[first] = cycle.find((t) => t !== null) ?? null;
  }
  const s = createBattle(l.mine.map(ally), l.foe, l.seed, {
    hero: l.hero,
    runMode: true,
    expedition: true,
    relics: l.relics,
    affixes: l.affixes,
    regroup: l.regroup,
    ...(c.edition === 36
      ? {
          v4: true,
          trinkets: c.trinkets ?? [],
          wolfBonus: c.wolfBonus ?? { atk: 0, hp: 0 },
          regionId: regionIndex(c),
          unspentGold: c.run.gold,
        }
      : {}),
  });
  if (c.edition !== undefined) s.reinforced = true;
  if ((c.edition ?? 26) >= 28) s.tactics = true;
  if ((c.edition ?? 26) >= 29) s.forks = true;
  if ((c.edition ?? 26) >= 30) s.mastery = true;
  if ((c.edition ?? 26) >= 32) s.foxfire = true;
  if ((c.edition ?? 26) >= 31) s.roster = l.mine.map((u) => u.rosterUid ?? 0);
  if ((c.edition ?? 26) >= 33) {
    s.alliances = true;
    if (c.drill) s.drill = { ...c.drill };
  }
  if ((c.edition ?? 26) >= 34) {
    if (s.drill?.id === 'pack') s.packReserve = !l.mine.some((u) => packSources.includes(u.id));
    if (c.chassisBroken) s.primeScale = l.foe.find((u) => u.id === 'mech_sword' || u.id === 'v4_mech_sword')?.scale;
  }
  s.heroActing = true;
  if (c.crown) s.crown = c.crown;
  const team = line(s, 0),
    front = team[0],
    tail = team.at(-1)!;
  if (!front) throw Error('出战队伍为空');
  if (l.supply) {
    API.addShield(s, front, 3);
    if (c.pace === 'cover') {
      API.addShield(s, team[1], 2);
      API.addShield(s, team[2], 1);
    }
  }
  if (l.relics.includes('r_urgent')) API.addShield(s, front, 2);
  if (l.relics.includes('r_sandtable')) API.addBlock(s, team[1] ?? front, 1);
  for (const b of l.branches) {
    if (b === 'd_orderRage') API.buff(s, front, 1, 0);
    if (b === 'd_rotateHeal') API.addShield(s, team[1] ?? front, 2);
    if (b === 'd_rallyFury') API.addBlock(s, tail, 1);
    if (b === 'p_hookExpose') API.buff(s, team.find((u) => u.obstacle) ?? front, 0, 2);
    if (b === 'p_shoveFreeze') API.addShield(s, front, 2);
    if (b === 'p_huntBehead') line(s, 1)[0].armor--;
    if (b === 'c_delayAll') API.buff(s, front, 0, 3);
    if (b === 'c_hasteEmpower') API.buff(s, tail, 1, 0);
    if (b === 'c_stopCounter') for (const u of team) API.buff(s, u, 0, 1);
  }
  if (s.mastery && c.edition !== 36 && c.run.act > 0) {
    for (const mentor of team) {
      const pupil = API.back(s, mentor);
      if (pupil && !pupil.obstacle && mentor.lvl === 3 && CARDS[mentor.id].tier === 1) {
        API.buff(s, pupil, 1, 2, { src: mentor.uid, why: 'mentor' });
      }
    }
  }
  regionalBattle(c, s);
  if (c.edition === 35 && c.drill?.rank === 2) s.coreId = specialist(c, c.drill.id);
  startBattle(s);
  // 开战结算后才锁定两人。吞噬、初始放逐或开场击杀不会预先浪费接力（V4 由大饰品【并肩战旗】等显式承接）。
  if (c.edition !== 36 && !s.result && ['relay', 'solo', 'wild', 'veteran', 'late'].includes(c.market)) {
    const present = line(s, 0);
    const i = present.findIndex((u, i) => u.lvl >= 2 && present[i + 1] && !present[i + 1].obstacle);
    if (i >= 0) s.relay = { lead: present[i].uid, follower: present[i + 1].uid };
  }
  const baseStock = c.pace === 'three' ? 3 : c.pace === 'two' ? 2 : n.kind === 'boss' ? 3 : n.kind === 'elite' ? 2 : 1;
  const marshalBonus =
    c.edition === 36 && c.trinkets?.includes('t_marshal_seal') && (n.kind === 'boss' || n.kind === 'elite') ? 2 : 0;
  const stock = baseStock + marshalBonus;
  return {
    s,
    teamwork:
      c.pace === 'cover' ? 'duet' : c.pace === 'craft' || c.pace === 'pact' || c.pace === 'duet' ? c.pace : undefined,
    stage: n.act,
    hero: c.hero,
    rule: 0,
    last: -1,
    alternate: false,
    stock,
    cycle,
  };
}
export function practiceCap(c: Campaign, u: { id: string; lvl: number }) {
  if ((c.edition ?? 26) >= 33 && u.id === 'beetle') return Math.min(2, u.lvl);
  if ((c.edition ?? 26) >= 31 && u.id === 'squire') return u.lvl - 1;
  return 0;
}
// 结算只从本场实际出战的初始名册认领，预演和首领重试不重复累计。
export function sentries(c: Campaign, s?: BattleState) {
  const blocked = s?.blockedBy ?? [];
  if ((c.edition ?? 26) < 31 || c.attempt || !s?.roster || !s.result) return [];
  return c.run.team.filter(
    (u) =>
      (u.guard ?? 0) < practiceCap(c, u) &&
      s.roster!.some((uid, i) => {
        const actor = s.units[i + 1];
        if (uid !== u.uid || actor?.id !== u.id) return false;
        if ((c.edition ?? 26) >= 33 && u.id === 'beetle') return actor.uses.frz > 0;
        return u.id === 'squire' && blocked.length >= 2 && blocked.includes(i + 1);
      }),
  );
}
export function settle(c: Campaign, result: Result, s?: BattleState) {
  const r = c.run;
  if (r.phase !== 'battle') throw Error('重复结算');
  for (const u of sentries(c, s)) u.guard = (u.guard ?? 0) + 1;
  // V4 节点唯一永久成长与赏金结算（严格绑定 node.id，重试 attempt > 0 绝不重复触发）
  const curNode = currentNode(r);
  let v4BountyGold = 0;
  if (c.edition === 36 && !c.attempt && curNode && !(c.settledNodes ?? []).includes(curNode.id)) {
    (c.settledNodes ??= []).push(curNode.id);
    if (s?.nodeGrowth) {
      for (const [uidStr, delta] of Object.entries(s.nodeGrowth)) {
        const found = r.team.find((u) => u.uid === Number(uidStr));
        if (found) {
          found.bonusAtk = (found.bonusAtk ?? 0) + delta.atk;
          found.bonusHp = (found.bonusHp ?? 0) + delta.hp;
        }
      }
    }
    if (s?.nodeWolfGrowth) {
      c.wolfBonus ??= { atk: 0, hp: 0 };
      c.wolfBonus.atk += s.nodeWolfGrowth.atk;
      c.wolfBonus.hp += s.nodeWolfGrowth.hp;
    }
    if (s?.nodeBountyGold) v4BountyGold = s.nodeBountyGold;
    for (const hUnit of r.hand) {
      if (hUnit.id === 'v4_zyx' && (hUnit.caravanFights ?? 0) < 3) {
        hUnit.caravanFights = (hUnit.caravanFights ?? 0) + 1;
        const g = [2, 3, 5][hUnit.lvl - 1];
        hUnit.bonusAtk = (hUnit.bonusAtk ?? 0) + g;
        hUnit.bonusHp = (hUnit.bonusHp ?? 0) + g;
      }
    }
  }
  if (
    (c.edition ?? 26) >= 33 &&
    !c.attempt &&
    c.drill &&
    c.drill.rank < 2 &&
    s?.result === result &&
    s?.drill?.used &&
    s.drill.id === c.drill.id &&
    s.drill.rank === c.drill.rank
  )
    c.drill.rank++;
  const frozen = r.shopLocked;
  const act = r.act,
    gold = r.gold,
    xp = r.xp,
    kind = currentNode(r)!.kind;
  stream(c, 200);
  finishNodeBattle(r, result, r.regroup);
  if (c.economy !== 'rich') {
    const won = result === 'win',
      elite = kind === 'elite',
      boss = kind === 'boss',
      has = (id: string) => Number(r.relics.includes(id));
    r.gold =
      gold +
      4 +
      Number(r.act === 2) +
      has('r_pouch') +
      v4BountyGold +
      (won ? 1 + Number(elite) * has('r_bounty') * 5 + (c.edition === 36 && boss && act < 2 ? 3 : 0) : 0);
    r.xp = xp + (won ? Number(elite || boss) + has('r_manual') : 0);
    if (c.edition !== undefined) {
      // 首幕首领的经验前置到首战结束，让玩家挑一名初始队员升星。
      if (r.battlesDone === 1) r.xp++;
      if (boss && won && act === 0) r.xp--;
    }
    // 额外精英仍给遗物或补给。行军中打精英消耗军饷，每幕首次战胜精英给经验。
    if (routes(c) && elite) {
      const prior = c.eliteWinAct === r.act;
      if (won) c.eliteWinAct = r.act;
      if (c.economy === 'route' || c.economy === 'aid') r.gold -= 2;
      if (c.economy === 'road') r.gold--;
      if (prior && won) r.xp--;
    }
    r.lastSummary =
      (won ? '胜利' : result === 'lose' ? '落败' : '平局') +
      ' · 军饷 +' +
      (r.gold - gold) +
      ' 金 · 经验 +' +
      (r.xp - xp);
  }
  if ((r.phase as string) === 'prep') {
    // 只有确实打进第二阶段才保留一次底盘破损，重试不叠乘。
    const node = currentNode(r)!;
    if (
      (c.edition ?? 26) >= 34 &&
      !c.chassisBroken &&
      (node.bossId === 'decepticle' || node.bossId === 'v4_decepticle') &&
      s?.result === result &&
      s?.bossPhase === 2
    ) {
      const chassis = node.enemy?.find((u) => u.id === 'mech_chassis' || u.id === 'v4_mech_chassis');
      if (chassis) {
        chassis.scale = (chassis.scale ?? 1) * 0.82;
        c.chassisBroken = true;
        node.enemyHint = '已进入过第二阶段，底盘生命降低 18%，核心保持完整。' + (node.enemyHint ?? '');
      }
    }
    c.attempt++;
    c.rolls = 0;
    c.trained = [];
    if (!frozen) {
      c.invitationSlot = -1;
      tailor(c);
    }
  }
  prepareMap(c);
}
