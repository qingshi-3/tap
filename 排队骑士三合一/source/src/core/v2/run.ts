// v2 跑团主流程（按 CONTENT-DESIGN.md 第 3、4、9、10、11、12 章）：
//   3 幕 ×（6 层分叉路线 + 5 个正式幕末首领）、8 个精英词缀、52 张完整卡池、
//   26 件遗物（含 4 件传说破规与星图）、15 个覆盖 7 大决策方向的事件、
//   同名合入 + 全局经验升级、英雄分支二选一、JSON 序列化存档。
import { CARDS, FACTION_NAME, RUN_POOL, V4_POOL } from './cards';
import { BRANCHES, CFG } from './engine';
import { RELICS, rollRelicChoices } from './relics';
import {
  AFFIX_IDS, AFFIXES, BOSS_ENCOUNTERS, ENC_SCALE, makeBossEncounter, makeEncounter, makeTeam, mulberry, STAGES,
  type EncScale, type Rng,
} from './teams';
import type { AffixId, Faction, HeroId, Lvl, Result, UnitSpec } from './types';

export type DiffId = 'normal' | 'hard' | 'nightmare';
export interface DiffDef { id: DiffId; name: string; lives: number; scale: number; note: string }
export const V2_DIFFS: Record<DiffId, DiffDef> = {
  normal:    { id: 'normal',    name: '普通', lives: 4, scale: 0.9, note: '4 颗心 · 敌方强度 90%' },
  hard:      { id: 'hard',      name: '困难', lives: 3, scale: 1.0, note: '3 颗心 · 标准强度' },
  nightmare: { id: 'nightmare', name: '噩梦', lives: 3, scale: 1.1, note: '3 颗心 · 敌方 110% · 首领带词缀' },
};

export type NodeKind = 'battle' | 'elite' | 'tavern' | 'campfire' | 'event' | 'treasure' | 'boss';

export interface MapNode {
  id: string;
  act: number;
  layer: number; // 0..6 (6 = boss)
  col: number;
  kind: NodeKind;
  next: string[];
  visited?: boolean;
  label: string;
  enemy?: UnitSpec[];
  enemyName?: string;
  enemyHint?: string;
  affixes?: AffixId[];
  bossId?: string;
}

export interface RunUnit {
  uid: number;
  id: string;
  lvl: Lvl;
  xp: number;
  guard?: number; // 远征中侍从或甲虫亲自积累的历练
  bonusAtk?: number;
  bonusHp?: number;
  paladinMark?: boolean;
  paladinBlock?: boolean;
  caravanFights?: number;
}

export interface ShopOffer {
  route?: import('./types').Drill; // 远征战法推荐位，刷新即撤
  id: string;
  price: number;
  sold?: boolean;
}

export type PendingModal =
  | { kind: 'relic'; title: string; choices: string[] }
  | { kind: 'branch'; title: string; choices: string[] }
  | { kind: 'discover'; title: string; choices: string[] }
  | { kind: 'campfire' }
  | { kind: 'treasure' }
  | { kind: 'event'; eventId: string };

export interface V2EventDef {
  id: string;
  title: string;
  dir: string;
  acts: number[];
  desc: string;
  options: Array<{ label: string; sub: string }>;
}

// 15 个事件，覆盖 CONTENT-DESIGN.md §12.3 全部 7 个决策方向，按幕分层出现
export const V2_EVENTS: Record<string, V2EventDef> = {
  // 1. 节奏 vs 长期
  pace_gold: {
    id: 'pace_gold', title: '行商的赌约', dir: '节奏 vs 长期', acts: [0, 1],
    desc: '商队马车停在营地外。掌柜递来一只钱袋，或者一张长期入股契约。',
    options: [
      { label: '立刻拿走 6 金币', sub: '即时节奏，马上补强队列' },
      { label: '签下契约（获得 2 点经验 + 2 金币）', sub: '稳健成长，提升核心等级' },
    ],
  },
  smith_boost: {
    id: 'smith_boost', title: '流浪锻造师', dir: '节奏 vs 长期', acts: [0, 1, 2],
    desc: '铁匠愿意为你的主力磨刃，或直接把酒馆的升阶费用砍半。',
    options: [
      { label: '强化队列：获得 3 点全局经验', sub: '自由分配给任意单位升级' },
      { label: '修缮酒馆：酒馆升阶费用 −4（最低 0）', sub: '更快解锁高阶单位与巨型' },
    ],
  },
  // 2. 安全 vs 风险
  blood_gold: {
    id: 'blood_gold', title: '血色祭坛', dir: '安全 vs 风险', acts: [0, 1, 2],
    desc: '古老的石碑要求以生命换取军饷，或是献出经验换取一件遗物。',
    options: [
      { label: '献出 1 颗心 → 获得 8 金币', sub: '需至少 2 颗心' },
      { label: '献出 3 点经验 → 获得 1 件遗物', sub: '需至少 3 点经验' },
      { label: '转身离开', sub: '保留当前资源' },
    ],
  },
  camp_doctor: {
    id: 'camp_doctor', title: '战地医官', dir: '安全 vs 风险', acts: [0, 1, 2],
    desc: '医官正在整理药箱，可以为你疗伤，或补充整局技的战术补给。',
    options: [
      { label: '包扎休整：恢复 1 颗心', sub: '不超过生命上限' },
      { label: '战术整备：整局技次数 +1，并获得 2 金币', sub: '关键 Boss 战多一次开战前调度' },
    ],
  },
  merchant_gamble: {
    id: 'merchant_gamble', title: '黑市骰桌', dir: '安全 vs 风险', acts: [0, 1],
    desc: '酒馆暗室里摆着一只漆盒：押注可以博取遗物，也能稳稳拿走一笔路费。',
    options: [
      { label: '稳拿 4 金币', sub: '零风险补充经济' },
      { label: '押注豪赌（50% 得 1 件遗物 / 50% 扣 1 颗心并得 2 金）', sub: '需至少 2 颗心' },
    ],
  },
  curse_relic: {
    id: 'curse_relic', title: '染血圣物箱', dir: '安全 vs 风险', acts: [1, 2],
    desc: '箱中封着一件强力遗物，但掀开封印会让下一场精英/首领额外获得一条词缀。',
    options: [
      { label: '取走遗物（三选一），下场精英/首领额外 +1 词缀', sub: '高风险高回报' },
      { label: '封存离开（获得 3 金币 + 1 经验）', sub: '稳健过渡' },
    ],
  },
  // 3. 流派承诺
  faction_oath: {
    id: 'faction_oath', title: '旗帜誓约', dir: '流派承诺', acts: [0, 1],
    desc: '四面军旗在风中猎猎作响。立誓效忠一个流派后，酒馆将大幅倾向刷新该流派，并立刻赠予 1 名 2 阶核心。',
    options: [
      { label: '圣盾誓约（获 1 名圣盾 2 阶单位 + 刷新倾向）', sub: '格挡 · 护盾 · 援护' },
      { label: '影刃誓约（获 1 名影刃 2 阶单位 + 刷新倾向）', sub: '补位 · 换位 · 连击' },
      { label: '深渊誓约（获 1 名深渊 2 阶单位 + 刷新倾向）', sub: '亡语 · 吞噬 · 复活' },
      { label: '霜境誓约（获 1 名霜境 2 阶单位 + 刷新倾向）', sub: '召唤 · 冰冻 · 扩编' },
    ],
  },
  // 4. 交换与牺牲
  veteran_sacrifice: {
    id: 'veteran_sacrifice', title: '精兵整编', dir: '交换与牺牲', acts: [1, 2],
    desc: '军需官提议裁撤队列末尾的老兵，把腾出的粮饷全部折算成金币与经验。',
    options: [
      { label: '裁撤队尾单位 → 获得 6 金币 + 3 经验', sub: '需队列至少 2 名单位' },
      { label: '保留全员 → 获得 2 金币', sub: '维持当前阵型' },
    ],
  },
  relic_reforge: {
    id: 'relic_reforge', title: '遗物熔炉', dir: '交换与牺牲', acts: [1, 2],
    desc: '矮人匠师能将你最早获得的一件遗物回炉重铸，三选一换取新遗物（含传说）。',
    options: [
      { label: '重铸最旧的 1 件遗物（三选一新遗物）', sub: '需至少拥有 1 件遗物' },
      { label: '磨炼士气：获得 2 点经验 + 2 金币', sub: '保留现有遗物' },
    ],
  },
  // 5. 信息与控制
  scout_guild: {
    id: 'scout_guild', title: '斥候行会', dir: '信息与控制', acts: [0, 1, 2],
    desc: '斥候带来了前方的布防图，也顺路带来几名中立佣兵。',
    options: [
      { label: '花 3 金：侦察本幕首领 + 削弱下一场普通战 −20%', sub: '提前看牌与减压' },
      { label: '免费招募 1 张中立技术卡（三选一）', sub: '针对机制敌人的破盾/沉默/灼烧' },
    ],
  },
  tactical_archive: {
    id: 'tactical_archive', title: '星象观测站', dir: '信息与控制', acts: [1, 2],
    desc: '天文台收藏着记录全幕敌阵的星图，以及封存的战前指令卷轴。',
    options: [
      { label: '花 4 金：获得遗物【星图】（已有则改为整局技 +2）', sub: '透视本幕所有精英与首领' },
      { label: '免费领取：整局技次数 +1', sub: '留给后续难关' },
    ],
  },
  // 6. 资源转换
  gold_to_xp: {
    id: 'gold_to_xp', title: '战地学院', dir: '资源转换', acts: [0, 1, 2],
    desc: '教官既接受军饷换取特训，也高价收购实战笔记。',
    options: [
      { label: '花 4 金 → 获得 4 点全局经验', sub: '冲刺关键单位 3 级质变' },
      { label: '献出 3 点经验 → 获得 7 金币', sub: '转为酒馆刷新与升阶资金' },
      { label: '暂不交易', sub: '保留现有资源' },
    ],
  },
  heart_to_tier: {
    id: 'heart_to_tier', title: '急行军令', dir: '资源转换', acts: [1, 2],
    desc: '强行军会损耗士气，但能让你的补给线立刻提速一阶。',
    options: [
      { label: '献出 1 颗心 → 酒馆直接免费升 1 阶（满阶改为 +8 金）', sub: '需至少 2 颗心' },
      { label: '原地扎营 → 恢复 1 颗心', sub: '稳固血线' },
    ],
  },
  // 7. 英雄进化
  hero_insight: {
    id: 'hero_insight', title: '战前顿悟', dir: '英雄进化', acts: [0, 1, 2],
    desc: '在复盘上一场交锋时，你对英雄的战中调度有了新的领悟。',
    options: [
      { label: '进化英雄分支（二选一）', sub: '若已满 2 个分支则改为 +4 金币' },
      { label: '稳扎稳打：获得 2 点经验 + 3 金币', sub: '强化当前队列身材' },
    ],
  },
  hero_crucible: {
    id: 'hero_crucible', title: '英雄试炼场', dir: '英雄进化', acts: [2],
    desc: '终幕前最后的试炼碑：投入军饷激发终极潜能，或带走稳健补给。',
    options: [
      { label: '花 4 金：解锁英雄分支（已满则队列最高阶单位直升 1 级）', sub: '冲刺终幕战力' },
      { label: '免费领取：2 点经验 + 1 次整局技', sub: '为机甲主宰做准备' },
    ],
  },
};
const EVENT_IDS = Object.keys(V2_EVENTS);

export type RunPhase = 'map' | 'prep' | 'battle' | 'reward' | 'won' | 'lost';

export interface V2RunState {
  version: 1;
  seed: number;
  rngStep: number;
  hero: HeroId;
  diff: DiffId;
  act: number; // 0, 1, 2
  layer: number; // -1 before act start, 0..6
  currentNodeId: string | null;
  phase: RunPhase;
  lives: number;
  maxLives: number;
  gold: number;
  xp: number;
  regroup: number;
  wins: number;
  battlesDone: number;
  tavernTier: number; // 1..5
  upgradeCost: number;
  freeRefreshes: number;
  shopDiscount: number;
  shopLocked: boolean;
  tavernMode: boolean;
  tavernLevelUpUsed: boolean;
  weakenNextBattle: boolean;
  bossScouted: boolean;
  committedFaction?: Faction | null;
  nextEliteExtraAffix?: boolean;
  nextUid: number;
  team: RunUnit[];
  hand: RunUnit[];
  shop: ShopOffer[];
  relics: string[];
  branches: string[];
  seenEvents: string[];
  nodes: MapNode[];
  rewardQueue: PendingModal[];
  lastSummary: string;
  /** V4 六派选四与双饰品扩展状态 */
  v4?: boolean;
  activeFactions?: Faction[];
  restingFactions?: Faction[];
  extraFreeRefreshes?: number;
  finalBossId?: string;
}

export const ACT_NAMES = ['第一幕 · 边境试炼', '第二幕 · 机制交锋', '第三幕 · 终幕决战'] as const;
export const NODE_LABEL: Record<NodeKind, string> = {
  battle: '普通战', elite: '精英战', tavern: '酒馆', campfire: '营火', event: '事件', treasure: '宝藏', boss: '首领',
};
const UPGRADE_COSTS = [0, 5, 7, 9, 11, 0];
export const XP_NEED: Record<Lvl, number> = { 1: 2, 2: 3, 3: 999 };

function nextRng(run: V2RunState): Rng {
  const r = mulberry((run.seed + run.rngStep * 2654435761) >>> 0);
  run.rngStep++;
  return r;
}

export const hasRelic = (run: V2RunState, id: string): boolean => run.relics.includes(id);
export const maxHandSize = (run: V2RunState): number => 4 + (hasRelic(run, 'r_contract') ? 1 : 0);
export const maxTeamSlots = (run: V2RunState): number => CFG.capacity + (hasRelic(run, 'r_drum') ? 1 : 0);
export const teamSlotsUsed = (run: V2RunState): number => run.team.reduce((n, u) => n + (CARDS[u.id]?.size || 1), 0);
export const teamGiantCount = (run: V2RunState): number => run.team.filter((u) => (CARDS[u.id]?.size || 1) > 1).length;
export const shopSlotCount = (run: V2RunState): number => 5 + (run.tavernTier >= 4 ? 1 : 0) + (hasRelic(run, 'r_shelf') ? 1 : 0);
export const unitBuyPrice = (run: V2RunState): number => Math.max(1, 3 - run.shopDiscount);
export const currentNode = (run: V2RunState): MapNode | undefined => run.nodes.find((n) => n.id === run.currentNodeId);

export function activeRunPool(run: V2RunState) {
  if (!run.v4) return RUN_POOL;
  const active = run.activeFactions;
  return V4_POOL.filter((c) => c.faction === 'neutral' || !active || active.includes(c.faction));
}

export function pickWeightedCard<T extends { shopWeight?: number }>(pool: T[], rng: Rng): T {
  if (!pool.some((c) => c.shopWeight !== undefined && c.shopWeight !== 1)) {
    return pool[Math.floor(rng() * pool.length)];
  }
  const total = pool.reduce((sum, c) => sum + (c.shopWeight ?? 1), 0);
  let roll = rng() * total;
  for (const c of pool) {
    roll -= c.shopWeight ?? 1;
    if (roll <= 0) return c;
  }
  return pool[pool.length - 1];
}

export function sampleWeightedCards<T extends { id: string; shopWeight?: number }>(
  pool: T[],
  count: number,
  rng: Rng,
): T[] {
  const copy = pool.slice();
  const out: T[] = [];
  while (out.length < count && copy.length) {
    const picked = pickWeightedCard(copy, rng);
    out.push(picked);
    copy.splice(copy.indexOf(picked), 1);
  }
  return out;
}

export function oathFactionsForRun(run: V2RunState): Faction[] {
  if (!run.v4 || !run.activeFactions?.length) return ['shield', 'blade', 'abyss', 'frost'];
  const rng = mulberry((run.seed ^ Math.imul(run.act + 1, 0x6a09e667)) >>> 0);
  const copy = [...run.activeFactions];
  const out: Faction[] = [];
  while (out.length < 3 && copy.length) {
    out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  }
  return out;
}

export function allowedBossAffixes(bossId?: string): AffixId[] {
  return AFFIX_IDS.filter((a) => {
    if (bossId === 'v4_decepticle' && a === 'undying') return false;
    if (bossId === 'v4_sandpanther' && a === 'haster') return false;
    return true;
  });
}

export function scaleSpec(list: UnitSpec[], mult: number): UnitSpec[] {
  return list.map((u) => {
    const hp = (u.scale ?? 1) * mult;
    const atk = (u.atkScale ?? u.scale ?? 1) * (1 + (mult - 1) * 0.6);
    return { ...u, scale: Number(hp.toFixed(2)), atkScale: Number(atk.toFixed(2)) };
  });
}

const ELITE_POOL: Record<number, string[]> = {
  0: ['炮台阵', '连拳'],
  1: ['处刑', '噬魂', '炮台阵', '连拳'],
  2: ['双机制', '噬魂', '处刑'],
};
const ACT_BOSSES: Record<number, string[]> = {
  0: ['wolfpunch', 'sandpanther'],
  1: ['soulstealer', 'boreal'],
  2: ['decepticle'],
};

function buildEnemyForNode(act: number, kind: NodeKind, diff: DiffDef, rng: Rng): {
  enemy: UnitSpec[]; enemyName: string; enemyHint: string; affixes?: AffixId[]; bossId?: string;
} {
  const stage = STAGES[act];
  if (kind === 'battle') {
    const base = makeTeam(stage, rng);
    const mult = diff.scale * (act === 0 ? 0.85 : act === 1 ? 0.92 : 0.95);
    return { enemy: scaleSpec(base, mult), enemyName: `常规队列（${stage.name.slice(0, 3)}）`, enemyHint: '观察敌方前排与核心，利用站位和英雄技能取胜' };
  }
  if (kind === 'boss') {
    const pool = ACT_BOSSES[act];
    const bossId = pool[Math.floor(rng() * pool.length)];
    const def = BOSS_ENCOUNTERS[bossId];
    const enemy = makeBossEncounter(bossId, diff.scale);
    const affixes: AffixId[] | undefined = diff.id === 'nightmare'
      ? [AFFIX_IDS[Math.floor(rng() * AFFIX_IDS.length)]]
      : undefined;
    const affixNote = affixes ? `【词缀·${AFFIXES[affixes[0]].name}】${AFFIXES[affixes[0]].text}；` : '';
    return {
      enemy,
      bossId,
      affixes,
      enemyName: `幕末首领 · ${def.name}`,
      enemyHint: `${affixNote}${def.hint}`,
    };
  }
  // 精英战：机制遭遇 + 1 条精英词缀
  const pool = ELITE_POOL[act];
  const encName = pool[Math.floor(rng() * pool.length)];
  const rawScale: EncScale = ENC_SCALE[encName]?.[stage.key] ?? 1;
  const factor = 0.88 * diff.scale;
  const scaled: EncScale = typeof rawScale === 'number'
    ? Number((rawScale * factor).toFixed(2))
    : { hp: Number((rawScale.hp * factor).toFixed(2)), atk: Number((rawScale.atk * factor).toFixed(2)) };
  const enemy = makeEncounter(encName, stage, rng, scaled);
  const affix = AFFIX_IDS[Math.floor(rng() * AFFIX_IDS.length)];
  const hint = `【词缀·${AFFIXES[affix].name}】${AFFIXES[affix].text}；` + (enemy.map((u) => CARDS[u.id]?.answer).filter(Boolean).join('；') || '机制精英：注意敌方意图');
  return {
    enemy,
    affixes: [affix],
    enemyName: `精英 · ${encName}`,
    enemyHint: hint,
  };
}

function generateActMap(act: number, diff: DiffDef, rng: Rng): MapNode[] {
  // 7 层（0..5 分叉路线 + 6 幕末 Boss）
  const widths = [2, 3, 3, 2, 3, 2, 1];
  const layers: MapNode[][] = [];
  for (let layer = 0; layer < 7; layer++) {
    const w = widths[layer];
    const row: MapNode[] = [];
    for (let col = 0; col < w; col++) {
      let kind: NodeKind = 'battle';
      if (layer === 0) kind = 'battle';
      else if (layer === 6) kind = 'boss';
      else if (layer === 3) kind = col === 0 ? 'campfire' : (rng() < 0.5 ? 'tavern' : 'campfire');
      else if (layer === 1) kind = col === 1 ? 'event' : 'battle';
      else if (layer === 2) kind = col === 0 ? 'elite' : col === 1 ? 'treasure' : 'battle';
      else if (layer === 4) kind = col === 0 ? 'elite' : col === 1 ? 'event' : 'tavern';
      else if (layer === 5) kind = col === 0 ? 'campfire' : 'elite';
      const node: MapNode = { id: `a${act}_l${layer}_c${col}`, act, layer, col, kind, next: [], label: NODE_LABEL[kind] };
      if (kind === 'battle' || kind === 'elite' || kind === 'boss') {
        Object.assign(node, buildEnemyForNode(act, kind, diff, rng));
      }
      row.push(node);
    }
    layers.push(row);
  }
  // 连接前向边：保证每节点至少 1 条出边、下一层每节点至少 1 条入边
  for (let l = 0; l < 6; l++) {
    const cur = layers[l], nxt = layers[l + 1];
    const indeg = nxt.map(() => 0);
    for (let i = 0; i < cur.length; i++) {
      const target = Math.min(nxt.length - 1, Math.round((i / Math.max(1, cur.length - 1)) * (nxt.length - 1)));
      const picks = new Set<number>([target]);
      if (nxt.length > 1) {
        const alt = target + (i % 2 === 0 ? 1 : -1);
        if (alt >= 0 && alt < nxt.length && rng() < 0.65) picks.add(alt);
      }
      for (const p of picks) { cur[i].next.push(nxt[p].id); indeg[p]++; }
    }
    for (let j = 0; j < nxt.length; j++) {
      if (indeg[j] === 0) {
        const src = Math.min(cur.length - 1, j);
        if (!cur[src].next.includes(nxt[j].id)) cur[src].next.push(nxt[j].id);
      }
    }
  }
  return layers.flat();
}

export function selectableNodeIds(run: V2RunState): Set<string> {
  if (run.phase !== 'map') return new Set();
  if (!run.currentNodeId) return new Set(run.nodes.filter((n) => n.layer === 0).map((n) => n.id));
  const cur = currentNode(run);
  return new Set(cur?.next ?? []);
}

export function newV2Run(hero: HeroId, diffId: DiffId = 'normal', seed = (Date.now() & 0x7fffffff) || 1): V2RunState {
  const diff = V2_DIFFS[diffId];
  const run: V2RunState = {
    version: 1, seed, rngStep: 1, hero, diff: diffId, act: 0, layer: -1, currentNodeId: null, phase: 'map',
    lives: diff.lives, maxLives: diff.lives, gold: 5, xp: 0, regroup: 2, wins: 0, battlesDone: 0,
    tavernTier: 1, upgradeCost: UPGRADE_COSTS[1], freeRefreshes: 0, shopDiscount: 0, shopLocked: false,
    tavernMode: false, tavernLevelUpUsed: false, weakenNextBattle: false, bossScouted: false,
    committedFaction: null, nextEliteExtraAffix: false,
    nextUid: 1, team: [], hand: [], shop: [], relics: [], branches: [], seenEvents: [], nodes: [], rewardQueue: [], lastSummary: '',
  };
  const rng = nextRng(run);
  // 初始队列：2 张 1 阶单位（前排 + 后排/中排），外加 5 金可在首场整备继续招募
  const t1 = RUN_POOL.filter((c) => c.tier === 1);
  const fronts = t1.filter((c) => c.pos === 'front');
  const others = t1.filter((c) => c.pos !== 'front');
  const u1 = fronts[Math.floor(rng() * fronts.length)] ?? t1[0];
  const u2 = others[Math.floor(rng() * others.length)] ?? t1[1];
  run.team.push({ uid: run.nextUid++, id: u1.id, lvl: 1, xp: 0 });
  run.team.push({ uid: run.nextUid++, id: u2.id, lvl: 1, xp: 0 });
  run.nodes = generateActMap(0, diff, rng);
  return run;
}

export function rollShop(run: V2RunState): void {
  const rng = nextRng(run);
  const pool = activeRunPool(run).filter((c) => c.tier <= run.tavernTier && (run.tavernTier >= 5 || !c.size));
  const n = shopSlotCount(run);
  const price = unitBuyPrice(run);
  const committed = run.committedFaction ? pool.filter((c) => c.faction === run.committedFaction) : [];
  run.shop = [];
  for (let i = 0; i < n; i++) {
    let pickPool = pool;
    if (committed.length && rng() < 0.52) pickPool = committed;
    const weighted = pickPool.filter((c) => c.tier === run.tavernTier);
    const finalPool = weighted.length && rng() < 0.35 ? weighted : pickPool;
    const c = pickWeightedCard(finalPool, rng);
    run.shop.push({ id: c.id, price });
  }
}

export function enterNode(run: V2RunState, nodeId: string): boolean {
  if (!selectableNodeIds(run).has(nodeId)) return false;
  const node = run.nodes.find((n) => n.id === nodeId);
  if (!node) return false;
  node.visited = true;
  run.currentNodeId = node.id;
  run.layer = node.layer;
  run.lastSummary = '';

  if (node.kind === 'battle' || node.kind === 'elite' || node.kind === 'boss') {
    if (run.weakenNextBattle && node.kind === 'battle' && node.enemy) {
      node.enemy = scaleSpec(node.enemy, 0.8);
      node.enemyName = `${node.enemyName}（已削弱）`;
      run.weakenNextBattle = false;
    }
    if (run.nextEliteExtraAffix && (node.kind === 'elite' || node.kind === 'boss')) {
      const rng = nextRng(run);
      const cur = node.affixes ?? [];
      const legal = node.kind === 'boss' ? allowedBossAffixes(node.bossId) : AFFIX_IDS;
      const avail = legal.filter((a) => !cur.includes(a));
      if (avail.length) {
        const extra = avail[Math.floor(rng() * avail.length)];
        node.affixes = [...cur, extra];
        node.enemyHint = `【诅咒词缀·${AFFIXES[extra].name}】${AFFIXES[extra].text}；${node.enemyHint ?? ''}`;
      }
      run.nextEliteExtraAffix = false;
    }
    run.tavernMode = false;
    run.tavernLevelUpUsed = false;
    run.shopDiscount = 0;
    run.freeRefreshes = (hasRelic(run, 'r_member') ? 1 : 0) + (run.extraFreeRefreshes ?? 0);
    if (!run.shopLocked || !run.shop.length) rollShop(run);
    else for (const o of run.shop) o.price = unitBuyPrice(run);
    run.shopLocked = false;
    run.phase = 'prep';
    return true;
  }

  if (node.kind === 'tavern') {
    run.tavernMode = true;
    run.tavernLevelUpUsed = false;
    run.shopDiscount = 1;
    run.freeRefreshes = 1 + (hasRelic(run, 'r_member') ? 1 : 0) + (run.extraFreeRefreshes ?? 0);
    run.shopLocked = false;
    rollShop(run);
    run.phase = 'prep';
    return true;
  }

  if (node.kind === 'campfire') {
    run.rewardQueue = [{ kind: 'campfire' }];
    run.phase = 'reward';
    return true;
  }
  if (node.kind === 'treasure') {
    run.rewardQueue = [{ kind: 'treasure' }];
    run.phase = 'reward';
    return true;
  }
  if (node.kind === 'event') {
    const rng = nextRng(run);
    const actEvents = EVENT_IDS.filter((id) => V2_EVENTS[id].acts.includes(run.act));
    const unseen = actEvents.filter((id) => !run.seenEvents.includes(id));
    const list = unseen.length ? unseen : actEvents.length ? actEvents : EVENT_IDS;
    const eventId = list[Math.floor(rng() * list.length)];
    run.seenEvents.push(eventId);
    run.rewardQueue = [{ kind: 'event', eventId }];
    run.phase = 'reward';
    return true;
  }
  return false;
}

export function leaveTavernNode(run: V2RunState): void {
  if (!run.tavernMode) return;
  run.tavernMode = false;
  run.shopDiscount = 0;
  run.phase = 'map';
}

function grantUnitXp(u: RunUnit, amount: number): boolean {
  if (u.lvl >= 3) return false;
  u.xp += amount;
  while (u.lvl < 3 && u.xp >= XP_NEED[u.lvl]) {
    u.xp -= XP_NEED[u.lvl];
    u.lvl = (u.lvl + 1) as Lvl;
  }
  if (u.lvl >= 3) u.xp = 0;
  return true;
}

export function findUnit(run: V2RunState, uid: number): { where: 'team' | 'hand'; idx: number; unit: RunUnit } | null {
  const ti = run.team.findIndex((u) => u.uid === uid);
  if (ti >= 0) return { where: 'team', idx: ti, unit: run.team[ti] };
  const hi = run.hand.findIndex((u) => u.uid === uid);
  if (hi >= 0) return { where: 'hand', idx: hi, unit: run.hand[hi] };
  return null;
}

export function canAddToTeam(run: V2RunState, cardId: string): boolean {
  const size = CARDS[cardId]?.size || 1;
  if (teamSlotsUsed(run) + size > maxTeamSlots(run)) return false;
  if (size > 1 && teamGiantCount(run) >= 1) return false;
  return true;
}

export function addCardToRoster(run: V2RunState, cardId: string): 'merged' | 'team' | 'hand' | null {
  // 若已有同名未满级单位且手牌已满，自动合入；否则优先入队（有空位）或入手牌
  const mergeTarget = [...run.team, ...run.hand].find((u) => u.id === cardId && u.lvl < 3);
  if (canAddToTeam(run, cardId) && !mergeTarget) {
    run.team.push({ uid: run.nextUid++, id: cardId, lvl: 1, xp: 0 });
    return 'team';
  }
  if (run.hand.length < maxHandSize(run)) {
    run.hand.push({ uid: run.nextUid++, id: cardId, lvl: 1, xp: 0 });
    return 'hand';
  }
  if (canAddToTeam(run, cardId)) {
    run.team.push({ uid: run.nextUid++, id: cardId, lvl: 1, xp: 0 });
    return 'team';
  }
  if (mergeTarget) {
    grantUnitXp(mergeTarget, 1);
    return 'merged';
  }
  return null;
}

export function buyOffer(run: V2RunState, offerIdx: number): string | null {
  const offer = run.shop[offerIdx];
  if (!offer || offer.sold) return '商品已售出';
  if (run.gold < offer.price) return '金币不足';
  const placed = addCardToRoster(run, offer.id);
  if (!placed) return '队列与手牌已满';
  run.gold -= offer.price;
  offer.sold = true;
  return null;
}

export function refreshShop(run: V2RunState): string | null {
  if (run.freeRefreshes > 0) run.freeRefreshes--;
  else if (run.gold >= 1) run.gold -= 1;
  else return '金币不足';
  run.shopLocked = false;
  rollShop(run);
  return null;
}

export function toggleLockShop(run: V2RunState): void {
  run.shopLocked = !run.shopLocked;
}

export function upgradeTavern(run: V2RunState): string | null {
  if (run.tavernTier >= 5) return '酒馆已满阶';
  if (run.gold < run.upgradeCost) return '金币不足';
  run.gold -= run.upgradeCost;
  run.tavernTier++;
  run.upgradeCost = UPGRADE_COSTS[run.tavernTier] ?? 0;
  return null;
}

export function sellUnit(run: V2RunState, uid: number): string | null {
  const found = findUnit(run, uid);
  if (!found) return '未找到单位';
  if (found.where === 'team' && (run.v4 || !run.tavernMode)) {
    if (run.team.length <= 1) return '队列至少保留 1 名单位';
    if (run.v4 && !run.team.some((u, idx) => idx !== found.idx && !CARDS[u.id]?.obstacle)) {
      return '队列至少保留 1 名非障碍作战单位';
    }
  }
  if (found.where === 'team') run.team.splice(found.idx, 1);
  else run.hand.splice(found.idx, 1);
  run.gold += found.unit.id === 'v4_artificer' ? found.unit.lvl * 2 : 1;
  return null;
}

export function moveTeamUnit(run: V2RunState, fromIdx: number, toIdx: number): boolean {
  if (fromIdx < 0 || toIdx < 0 || fromIdx >= run.team.length || toIdx >= run.team.length || fromIdx === toIdx) return false;
  const [item] = run.team.splice(fromIdx, 1);
  run.team.splice(toIdx, 0, item);
  return true;
}

export function mergeSameUnit(run: V2RunState, srcUid: number, dstUid: number): string | null {
  if (srcUid === dstUid) return '不能与自身合入';
  const src = findUnit(run, srcUid), dst = findUnit(run, dstUid);
  if (!src || !dst) return '未找到单位';
  if (src.unit.id !== dst.unit.id) return '只有同名单位可以合入';
  if (dst.unit.lvl >= 3) return '目标已达 3 级上限';
  if (src.where === 'team') {
    if (run.team.length <= 1 && dst.where === 'hand') return '队列不能为空';
    if (run.v4 && !run.tavernMode && dst.where === 'hand' && !run.team.some((u, idx) => idx !== src.idx && !CARDS[u.id]?.obstacle)) {
      return '队列至少保留 1 名非障碍作战单位';
    }
    run.team.splice(src.idx, 1);
  } else run.hand.splice(src.idx, 1);
  if (src.unit.bonusAtk) dst.unit.bonusAtk = (dst.unit.bonusAtk ?? 0) + src.unit.bonusAtk;
  if (src.unit.bonusHp) dst.unit.bonusHp = (dst.unit.bonusHp ?? 0) + src.unit.bonusHp;
  if (src.unit.paladinMark && dst.unit.id !== 'v4_templar') dst.unit.paladinMark = true;
  if (src.unit.paladinBlock) dst.unit.paladinBlock = true;
  grantUnitXp(dst.unit, 1);
  return null;
}

export function deployFromHand(run: V2RunState, handUid: number): string | null {
  const hi = run.hand.findIndex((u) => u.uid === handUid);
  if (hi < 0) return '未找到手牌单位';
  const u = run.hand[hi];
  if (!canAddToTeam(run, u.id)) {
    const same = run.team.find((t) => t.id === u.id && t.lvl < 3);
    if (same) return mergeSameUnit(run, u.uid, same.uid);
    return (CARDS[u.id]?.size || 1) > 1 && teamGiantCount(run) >= 1 ? '每队最多上阵 1 个巨型' : '队列空间不足';
  }
  run.hand.splice(hi, 1);
  run.team.push(u);
  return null;
}

export function benchFromTeam(run: V2RunState, teamUid: number): string | null {
  const ti = run.team.findIndex((u) => u.uid === teamUid);
  if (ti < 0) return '未找到队列单位';
  if (run.v4 || !run.tavernMode) {
    if (run.team.length <= 1) return '队列至少保留 1 名单位';
    if (run.v4 && !run.team.some((u, idx) => idx !== ti && !CARDS[u.id]?.obstacle)) {
      return '队列至少保留 1 名非障碍作战单位';
    }
  }
  if (run.hand.length >= maxHandSize(run)) return '手牌已满';
  const [u] = run.team.splice(ti, 1);
  run.hand.push(u);
  return null;
}

export function feedGlobalXp(run: V2RunState, uid: number): string | null {
  if (run.xp <= 0) return '没有可用的全局经验';
  const found = findUnit(run, uid);
  if (!found) return '未找到单位';
  if (found.unit.lvl >= 3) return '该单位已满 3 级';
  run.xp -= 1;
  grantUnitXp(found.unit, 1);
  return null;
}

export function tavernDirectLevelUp(run: V2RunState, uid: number): string | null {
  if (!run.tavernMode) return '仅酒馆节点可用';
  if (run.tavernLevelUpUsed) return '本次酒馆已使用过直升服务';
  if (run.gold < 5) return '金币不足（需要 5 金）';
  const found = findUnit(run, uid);
  if (!found) return '未找到单位';
  if (found.unit.lvl >= 3) return '该单位已满 3 级';
  run.gold -= 5;
  run.tavernLevelUpUsed = true;
  found.unit.lvl = (found.unit.lvl + 1) as Lvl;
  found.unit.xp = 0;
  return null;
}

export function prepareBattleLaunch(run: V2RunState): {
  mine: UnitSpec[]; foe: UnitSpec[]; seed: number; hero: HeroId; branches: string[]; regroup: number;
  relics: string[]; affixes?: AffixId[]; runMode: boolean; stage: number;
} | null {
  const node = currentNode(run);
  if (!node?.enemy?.length || !run.team.length) return null;
  run.phase = 'battle';
  const rng = nextRng(run);
  return {
    mine: run.team.map((u) => ({ id: u.id, lvl: u.lvl })),
    foe: node.enemy.map((u) => ({ ...u })),
    seed: Math.floor(rng() * 0x7fffffff) || 1,
    hero: run.hero,
    branches: [...run.branches],
    regroup: run.regroup,
    relics: [...run.relics],
    affixes: node.affixes ? [...node.affixes] : undefined,
    runMode: true,
    stage: run.act,
  };
}

function rollBranchChoices(run: V2RunState, count = 2): string[] {
  const avail = Object.entries(BRANCHES)
    .filter(([k, b]) => b.hero === run.hero && !run.branches.includes(k))
    .map(([k]) => k);
  const rng = nextRng(run);
  const out: string[] = [];
  const copy = avail.slice();
  while (out.length < count && copy.length) {
    out.push(copy.splice(Math.floor(rng() * copy.length), 1)[0]);
  }
  return out;
}

export function finishNodeBattle(run: V2RunState, result: Result, remainingRegroup: number): void {
  const node = currentNode(run);
  run.regroup = Math.max(0, remainingRegroup);
  run.battlesDone++;
  if (run.tavernTier < 5 && run.upgradeCost > 0) run.upgradeCost = Math.max(0, run.upgradeCost - 1);

  const baseGold = Math.min(10, 5 + run.battlesDone - 1) + (hasRelic(run, 'r_pouch') ? 1 : 0);
  run.gold += baseGold;
  const parts: string[] = [`基础军饷 +${baseGold} 金`];

  if (result === 'win') {
    run.wins++;
    let bonusGold = 2;
    if (node?.kind === 'elite' && hasRelic(run, 'r_bounty')) bonusGold += 5;
    run.gold += bonusGold;
    const gainXp = (node?.kind === 'battle' ? 1 : 2) + (hasRelic(run, 'r_manual') ? 1 : 0);
    run.xp += gainXp;
    parts.push(`胜利 +${bonusGold} 金`, `经验 +${gainXp}`);
    run.lastSummary = parts.join(' · ');

    if (node?.kind === 'boss') {
      if (run.act >= 2) {
        run.phase = 'won';
        return;
      }
      const rng = nextRng(run);
      const relics = rollRelicChoices(run.relics, rng, 3, true, run.activeFactions).map((r) => r.id);
      const branches = run.branches.length < 2 ? rollBranchChoices(run, 2) : [];
      run.rewardQueue = [];
      if (relics.length) run.rewardQueue.push({ kind: 'relic', title: '首领战利品 · 选择 1 件遗物', choices: relics });
      if (branches.length) run.rewardQueue.push({ kind: 'branch', title: '英雄进化 · 选择 1 个技能分支', choices: branches });
      if (run.rewardQueue.length) { run.phase = 'reward'; return; }
      advanceNextAct(run);
      return;
    }

    if (node?.kind === 'elite') {
      const rng = nextRng(run);
      const relics = rollRelicChoices(run.relics, rng, 3, run.act >= 1, run.activeFactions).map((r) => r.id);
      if (relics.length) {
        run.rewardQueue = [{ kind: 'relic', title: '精英战利品 · 选择 1 件遗物', choices: relics }];
        run.phase = 'reward';
        return;
      }
    }
    run.phase = 'map';
    return;
  }

  if (result === 'lose') {
    const loss = node?.kind === 'boss' ? 2 : 1;
    run.lives = Math.max(0, run.lives - loss);
    parts.push(`生命 −${loss}`);
    run.lastSummary = parts.join(' · ');
    if (run.lives <= 0) { run.phase = 'lost'; return; }
    // 普通/精英战失败后照常前进（D6）；Boss 未阵亡则允许回整备调整再战
    if (node?.kind === 'boss') {
      run.freeRefreshes = (hasRelic(run, 'r_member') ? 1 : 0) + (run.extraFreeRefreshes ?? 0);
      if (!run.shopLocked) rollShop(run);
      run.shopLocked = false;
      run.phase = 'prep';
    } else {
      run.phase = 'map';
    }
    return;
  }

  // 平局（R9）：普通/精英战不扣生命；首领战平局扣 1 颗心（低于战败的 2 颗心，防止无限平局刷金）
  if (node?.kind === 'boss') {
    run.lives = Math.max(0, run.lives - 1);
    parts.push('首领平局（生命 −1）');
    run.lastSummary = parts.join(' · ');
    if (run.lives <= 0) { run.phase = 'lost'; return; }
    run.freeRefreshes = (hasRelic(run, 'r_member') ? 1 : 0) + (run.extraFreeRefreshes ?? 0);
    if (!run.shopLocked) rollShop(run);
    run.shopLocked = false;
    run.phase = 'prep';
  } else {
    parts.push('平局（不扣生命）');
    run.lastSummary = parts.join(' · ');
    run.phase = 'map';
  }
}

function advanceNextAct(run: V2RunState): void {
  run.act++;
  run.layer = -1;
  run.currentNodeId = null;
  run.bossScouted = false;
  const rng = nextRng(run);
  run.nodes = generateActMap(run.act, V2_DIFFS[run.diff], rng);
  run.phase = 'map';
}

function popRewardOrReturn(run: V2RunState): void {
  run.rewardQueue.shift();
  if (run.rewardQueue.length) { run.phase = 'reward'; return; }
  const node = currentNode(run);
  if (node?.kind === 'boss' && run.act < 2) {
    advanceNextAct(run);
    return;
  }
  run.phase = 'map';
}

export function pickRelicReward(run: V2RunState, relicId: string): boolean {
  const top = run.rewardQueue[0];
  if (!top || top.kind !== 'relic' || !top.choices.includes(relicId)) return false;
  if (!run.relics.includes(relicId) && RELICS[relicId]) run.relics.push(relicId);
  popRewardOrReturn(run);
  return true;
}

export function pickBranchReward(run: V2RunState, branchId: string): boolean {
  const top = run.rewardQueue[0];
  if (!top || top.kind !== 'branch' || !top.choices.includes(branchId)) return false;
  if (!run.branches.includes(branchId) && BRANCHES[branchId]) run.branches.push(branchId);
  popRewardOrReturn(run);
  return true;
}

export function pickDiscoverReward(run: V2RunState, cardId: string): boolean {
  const top = run.rewardQueue[0];
  if (!top || top.kind !== 'discover' || !top.choices.includes(cardId)) return false;
  addCardToRoster(run, cardId);
  popRewardOrReturn(run);
  return true;
}

export function pickCampfire(run: V2RunState, mode: 'train' | 'rest' | 'prepare'): boolean {
  const top = run.rewardQueue[0];
  if (!top || top.kind !== 'campfire') return false;
  if (mode === 'train') {
    run.xp += 3;
    run.lastSummary = '营火强化：获得 3 点全局经验';
    popRewardOrReturn(run);
    return true;
  }
  if (mode === 'rest') {
    run.lives = Math.min(run.maxLives, run.lives + 1);
    run.weakenNextBattle = true;
    run.lastSummary = '营火休整：恢复 1 颗心，且下一场普通战敌方强度 −20%';
    popRewardOrReturn(run);
    return true;
  }
  // 准备：查看本幕 Boss 阵容，并从中立技术卡中随机 3 选 1（V4 受酒馆阶层+1与权重保护）
  run.bossScouted = true;
  const rng = nextRng(run);
  const capTier = run.v4 ? Math.min(4, run.tavernTier + 1) : 5;
  const neutrals = activeRunPool(run).filter(
    (c) =>
      c.faction === 'neutral' &&
      c.tier <= capTier &&
      (!run.v4 || run.act > 0 || (c.id !== 'v4_devourer' && c.id !== 'v4_scribe')),
  );
  const choices = sampleWeightedCards(neutrals, 3, rng).map((c) => c.id);
  run.rewardQueue[0] = { kind: 'discover', title: '营火准备 · 已侦察本幕首领，选 1 张中立技术卡', choices };
  return true;
}

export function pickTreasure(run: V2RunState, mode: 'relic' | 'unit' | 'xp'): boolean {
  const top = run.rewardQueue[0];
  if (!top || top.kind !== 'treasure') return false;
  if (mode === 'xp') {
    run.xp += 4;
    run.lastSummary = '宝藏：获得 4 点全局经验';
    popRewardOrReturn(run);
    return true;
  }
  const rng = nextRng(run);
  if (mode === 'relic') {
    const choices = rollRelicChoices(run.relics, rng, 3, true, run.activeFactions).map((r) => r.id);
    if (choices.length) {
      run.rewardQueue[0] = { kind: 'relic', title: '宝藏 · 选择 1 件遗物', choices };
      return true;
    }
    run.gold += 6;
    popRewardOrReturn(run);
    return true;
  }
  if (run.v4) {
    const maxCap = Math.min(5, run.tavernTier + 1);
    const minTier = Math.min(maxCap, Math.max(2, run.tavernTier));
    let highPool = activeRunPool(run).filter((c) => c.tier >= minTier && c.tier <= maxCap && (maxCap >= 5 || !c.size));
    if (highPool.length < 3) highPool = activeRunPool(run).filter((c) => c.tier <= maxCap && (maxCap >= 5 || !c.size));
    const choices = sampleWeightedCards(highPool, 3, rng).map((c) => c.id);
    run.rewardQueue[0] = { kind: 'discover', title: '宝藏 · 发现 1 名高阶单位', choices };
    return true;
  }
  const minTier = Math.min(5, Math.max(2, run.act + 3));
  const highPool = RUN_POOL.filter((c) => c.tier >= minTier);
  const copy = highPool.slice();
  const choices: string[] = [];
  while (choices.length < 3 && copy.length) choices.push(copy.splice(Math.floor(rng() * copy.length), 1)[0].id);
  run.rewardQueue[0] = { kind: 'discover', title: '宝藏 · 发现 1 名高阶单位', choices };
  return true;
}

export function pickEventOption(run: V2RunState, optIdx: number): string | null {
  const top = run.rewardQueue[0];
  if (!top || top.kind !== 'event') return '当前无事件';
  const id = top.eventId;

  if (id === 'pace_gold') {
    if (optIdx === 0) { run.gold += 6; run.lastSummary = '事件：获得 6 金币'; }
    else { run.xp += 2; run.gold += 2; run.lastSummary = '事件：获得 2 经验 + 2 金币'; }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'smith_boost') {
    if (optIdx === 0) { run.xp += 3; run.lastSummary = '事件：获得 3 点全局经验'; }
    else { run.upgradeCost = Math.max(0, run.upgradeCost - 4); run.lastSummary = '事件：酒馆升阶费用 −4'; }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'blood_gold') {
    if (optIdx === 0) {
      if (run.lives < 2) return '生命不足（至少需保留 1 颗心）';
      run.lives -= 1; run.gold += 8; run.lastSummary = '事件：献出 1 颗心，获得 8 金币';
      popRewardOrReturn(run);
      return null;
    }
    if (optIdx === 1) {
      if (run.xp < 3) return '全局经验不足（需要 3 点）';
      run.xp -= 3;
      const rng = nextRng(run);
      const choices = rollRelicChoices(run.relics, rng, 3, true, run.activeFactions).map((r) => r.id);
      if (choices.length) { run.rewardQueue[0] = { kind: 'relic', title: '祭坛回馈 · 选择 1 件遗物', choices }; return null; }
      run.gold += 6;
      popRewardOrReturn(run);
      return null;
    }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'camp_doctor') {
    if (optIdx === 0) { run.lives = Math.min(run.maxLives, run.lives + 1); run.lastSummary = '事件：恢复 1 颗心'; }
    else { run.regroup += 1; run.gold += 2; run.lastSummary = '事件：整局技次数 +1，金币 +2'; }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'merchant_gamble') {
    if (optIdx === 0) {
      run.gold += 4;
      run.lastSummary = '事件：稳拿 4 金币';
      popRewardOrReturn(run);
      return null;
    }
    if (run.lives < 2) return '生命不足（至少需保留 1 颗心才能豪赌）';
    const rng = nextRng(run);
    if (rng() < 0.5) {
      const choices = rollRelicChoices(run.relics, rng, 3, true, run.activeFactions).map((r) => r.id);
      if (choices.length) { run.rewardQueue[0] = { kind: 'relic', title: '黑市大奖 · 选择 1 件遗物', choices }; return null; }
      run.gold += 8;
      run.lastSummary = '事件：豪赌胜出，获得 8 金币';
    } else {
      run.lives -= 1;
      run.gold += 2;
      run.lastSummary = '事件：赌局失利，生命 −1，收回 2 金币';
    }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'curse_relic') {
    if (optIdx === 0) {
      run.nextEliteExtraAffix = true;
      const rng = nextRng(run);
      const choices = rollRelicChoices(run.relics, rng, 3, true, run.activeFactions).map((r) => r.id);
      if (choices.length) { run.rewardQueue[0] = { kind: 'relic', title: '染血圣物 · 选择 1 件遗物（下场精英/首领 +1 词缀）', choices }; return null; }
      run.gold += 6;
      popRewardOrReturn(run);
      return null;
    }
    run.gold += 3; run.xp += 1; run.lastSummary = '事件：封存离开，获得 3 金币 + 1 经验';
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'faction_oath') {
    const factions: Faction[] = run.v4 ? oathFactionsForRun(run) : ['shield', 'blade', 'abyss', 'frost'];
    const f = factions[optIdx] ?? factions[0] ?? 'shield';
    run.committedFaction = f;
    const rng = nextRng(run);
    const t2 = activeRunPool(run).filter((c) => c.faction === f && c.tier === 2);
    const gift = t2[Math.floor(rng() * t2.length)];
    if (gift) addCardToRoster(run, gift.id);
    run.lastSummary = `事件：立下【${FACTION_NAME[f]}】誓约，获赠 ${gift?.name ?? ''}，酒馆刷新更倾向该流派`;
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'veteran_sacrifice') {
    if (optIdx === 0) {
      if (run.team.length < 2) return '队列至少需要 2 名单位才能裁撤';
      if (run.v4 && !run.team.slice(0, -1).some((u) => !CARDS[u.id]?.obstacle)) {
        return '裁撤后队列至少需保留 1 名非障碍友军';
      }
      const removed = run.team.pop()!;
      run.gold += 6; run.xp += 3;
      run.lastSummary = `事件：裁撤 ${CARDS[removed.id]?.name ?? ''}，获得 6 金币 + 3 经验`;
      popRewardOrReturn(run);
      return null;
    }
    run.gold += 2; run.lastSummary = '事件：保留全员，获得 2 金币';
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'relic_reforge') {
    if (optIdx === 0) {
      if (!run.relics.length) return '当前没有可重铸的遗物';
      const oldId = run.relics.shift()!;
      const rng = nextRng(run);
      const choices = rollRelicChoices([...run.relics, oldId], rng, 3, true, run.activeFactions).map((r) => r.id);
      if (choices.length) { run.rewardQueue[0] = { kind: 'relic', title: `重铸【${RELICS[oldId]?.name ?? oldId}】· 选择 1 件新遗物`, choices }; return null; }
      run.gold += 6;
      popRewardOrReturn(run);
      return null;
    }
    run.xp += 2; run.gold += 2; run.lastSummary = '事件：获得 2 经验 + 2 金币';
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'scout_guild') {
    if (optIdx === 0) {
      if (run.gold < 3) return '金币不足（需要 3 金）';
      run.gold -= 3;
      run.bossScouted = true;
      run.weakenNextBattle = true;
      run.lastSummary = '事件：已侦察本幕首领，并削弱下一场普通战 −20%';
      popRewardOrReturn(run);
      return null;
    }
    const rng = nextRng(run);
    const capTier = run.v4 ? Math.min(4, run.tavernTier + 1) : 5;
    const neutrals = activeRunPool(run).filter(
      (c) =>
        c.faction === 'neutral' &&
        c.tier <= capTier &&
        (!run.v4 || run.act > 0 || (c.id !== 'v4_devourer' && c.id !== 'v4_scribe')),
    );
    const choices = sampleWeightedCards(neutrals, 3, rng).map((c) => c.id);
    run.rewardQueue[0] = { kind: 'discover', title: '斥候行会 · 招募 1 张中立技术卡', choices };
    return null;
  }
  if (id === 'tactical_archive') {
    if (optIdx === 0) {
      if (run.gold < 4) return '金币不足（需要 4 金）';
      run.gold -= 4;
      if (!hasRelic(run, 'r_starchart')) {
        run.relics.push('r_starchart');
        run.lastSummary = '事件：获得遗物【星图】，全幕精英与首领可见';
      } else {
        run.regroup += 2;
        run.lastSummary = '事件：已有星图，改为整局技次数 +2';
      }
      popRewardOrReturn(run);
      return null;
    }
    run.regroup += 1; run.lastSummary = '事件：整局技次数 +1';
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'gold_to_xp') {
    if (optIdx === 0) {
      if (run.gold < 4) return '金币不足（需要 4 金）';
      run.gold -= 4; run.xp += 4; run.lastSummary = '事件：4 金换得 4 点全局经验';
      popRewardOrReturn(run);
      return null;
    }
    if (optIdx === 1) {
      if (run.xp < 3) return '经验不足（需要 3 点）';
      run.xp -= 3; run.gold += 7; run.lastSummary = '事件：3 点经验换得 7 金币';
      popRewardOrReturn(run);
      return null;
    }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'heart_to_tier') {
    if (optIdx === 0) {
      if (run.lives < 2) return '生命不足（至少需保留 1 颗心）';
      run.lives -= 1;
      if (run.tavernTier < 5) {
        run.tavernTier++;
        run.upgradeCost = UPGRADE_COSTS[run.tavernTier] ?? 0;
        run.lastSummary = `事件：献出 1 颗心，酒馆免费升至 ${run.tavernTier} 阶`;
      } else {
        run.gold += 8;
        run.lastSummary = '事件：酒馆已满阶，改为获得 8 金币';
      }
      popRewardOrReturn(run);
      return null;
    }
    run.lives = Math.min(run.maxLives, run.lives + 1);
    run.lastSummary = '事件：原地扎营，恢复 1 颗心';
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'hero_insight') {
    if (optIdx === 0) {
      const branches = run.branches.length < 2 ? rollBranchChoices(run, 2) : [];
      if (branches.length) { run.rewardQueue[0] = { kind: 'branch', title: '战前顿悟 · 选择 1 个英雄分支', choices: branches }; return null; }
      run.gold += 4; run.lastSummary = '事件：分支已满，改为获得 4 金币';
      popRewardOrReturn(run);
      return null;
    }
    run.xp += 2; run.gold += 3; run.lastSummary = '事件：获得 2 经验 + 3 金币';
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'hero_crucible') {
    if (optIdx === 0) {
      if (run.gold < 4) return '金币不足（需要 4 金）';
      run.gold -= 4;
      const branches = run.branches.length < 2 ? rollBranchChoices(run, 2) : [];
      if (branches.length) { run.rewardQueue[0] = { kind: 'branch', title: '英雄试炼 · 选择 1 个英雄分支', choices: branches }; return null; }
      const target = [...run.team].filter((u) => u.lvl < 3).sort((a, b) => (CARDS[b.id]?.tier ?? 0) - (CARDS[a.id]?.tier ?? 0))[0];
      if (target) { target.lvl = (target.lvl + 1) as Lvl; target.xp = 0; run.lastSummary = `事件：分支已满，${CARDS[target.id].name} 直升 ${target.lvl} 级`; }
      else { run.gold += 6; run.lastSummary = '事件：全员满级，返还 6 金币'; }
      popRewardOrReturn(run);
      return null;
    }
    run.xp += 2; run.regroup += 1; run.lastSummary = '事件：获得 2 经验 + 1 次整局技';
    popRewardOrReturn(run);
    return null;
  }

  popRewardOrReturn(run);
  return null;
}

const SAVE_KEY = 'pdqs3_v2_run';
export function saveV2Run(run: V2RunState | null): void {
  try {
    if (!run) localStorage.removeItem(SAVE_KEY);
    else localStorage.setItem(SAVE_KEY, JSON.stringify(run));
  } catch { /* ignore */ }
}

export function loadV2Run(): V2RunState | null {
  try {
    const raw = localStorage.getItem(SAVE_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as V2RunState;
    if (parsed && parsed.version === 1 && Array.isArray(parsed.nodes) && parsed.phase !== 'won' && parsed.phase !== 'lost') {
      return parsed;
    }
  } catch { /* ignore */ }
  return null;
}
