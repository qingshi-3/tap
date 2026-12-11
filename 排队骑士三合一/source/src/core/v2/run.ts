// v2 跑团主流程（按 CONTENT-DESIGN.md 第 3、4、9、10、11、12 章）：
//   3 幕 ×（6 层分叉路线 + 幕末 Boss）、生命制、酒馆整备 + 敌阵预告、
//   同名合入 + 全局经验升级、英雄分支二选一、遗物、营火 / 宝藏 / 事件。
// 全状态纯数据，可直接 JSON 序列化存档。
import { CARDS, POOL } from './cards';
import { BRANCHES, CFG } from './engine';
import { RELICS, rollRelicChoices } from './relics';
import { ENC_SCALE, makeEncounter, makeTeam, mulberry, STAGES, type EncScale, type Rng } from './teams';
import type { HeroId, Lvl, Result, UnitSpec } from './types';

export type DiffId = 'normal' | 'hard' | 'nightmare';
export interface DiffDef { id: DiffId; name: string; lives: number; scale: number; note: string }
export const V2_DIFFS: Record<DiffId, DiffDef> = {
  normal:    { id: 'normal',    name: '普通', lives: 4, scale: 0.9, note: '4 颗心 · 敌方强度 90%' },
  hard:      { id: 'hard',      name: '困难', lives: 3, scale: 1.0, note: '3 颗心 · 标准强度' },
  nightmare: { id: 'nightmare', name: '噩梦', lives: 3, scale: 1.1, note: '3 颗心 · 敌方强度 110%' },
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
}

export interface RunUnit {
  uid: number;
  id: string;
  lvl: Lvl;
  xp: number;
}

export interface ShopOffer {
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
  desc: string;
  options: Array<{ label: string; sub: string }>;
}

export const V2_EVENTS: Record<string, V2EventDef> = {
  pace_gold: {
    id: 'pace_gold', title: '行商的赌约',
    desc: '商队马车停在营地外。掌柜递来一只钱袋，或者一张长期入股契约。',
    options: [
      { label: '立刻拿走 6 金币', sub: '即时节奏，马上补强队列' },
      { label: '签下契约（获得 2 点经验 + 2 金币）', sub: '稳健成长，提升核心等级' },
    ],
  },
  blood_gold: {
    id: 'blood_gold', title: '血色祭坛',
    desc: '古老的石碑要求以生命换取军饷，或是献出经验换取一件遗物。',
    options: [
      { label: '献出 1 颗心 → 获得 8 金币', sub: '需至少 2 颗心' },
      { label: '献出 3 点经验 → 获得 1 件遗物', sub: '需至少 3 点经验' },
      { label: '转身离开', sub: '保留当前资源' },
    ],
  },
  smith_boost: {
    id: 'smith_boost', title: '流浪锻造师',
    desc: '铁匠愿意为你的主力磨刃，或直接把酒馆的升阶费用砍半。',
    options: [
      { label: '强化队列：获得 3 点全局经验', sub: '自由分配给任意单位升级' },
      { label: '修缮酒馆：酒馆升阶费用 −4（最低 0）', sub: '更快解锁高阶单位与巨型' },
    ],
  },
  camp_doctor: {
    id: 'camp_doctor', title: '战地医官',
    desc: '医官正在整理药箱，可以为你疗伤，或补充整局技的战术补给。',
    options: [
      { label: '包扎休整：恢复 1 颗心', sub: '不超过生命上限' },
      { label: '战术整备：整局技次数 +1，并获得 2 金币', sub: '关键 Boss 战多一次开战前调度' },
    ],
  },
  hero_insight: {
    id: 'hero_insight', title: '战前顿悟',
    desc: '在复盘上一场交锋时，你对英雄的战中调度有了新的领悟。',
    options: [
      { label: '进化英雄分支（二选一）', sub: '若已满 2 个分支则改为 +4 金币' },
      { label: '稳扎稳打：获得 2 点经验 + 3 金币', sub: '强化当前队列身材' },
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
const BOSS_POOL: Record<number, string[]> = {
  0: ['炮台阵', '连拳'],
  1: ['噬魂', '处刑'],
  2: ['三机制', '双机制'],
};

function buildEnemyForNode(act: number, kind: NodeKind, diff: DiffDef, rng: Rng): { enemy: UnitSpec[]; enemyName: string; enemyHint: string } {
  const stage = STAGES[act];
  if (kind === 'battle') {
    const base = makeTeam(stage, rng);
    const mult = diff.scale * (act === 0 ? 0.85 : act === 1 ? 0.92 : 0.95);
    return { enemy: scaleSpec(base, mult), enemyName: `常规队列（${stage.name.slice(0, 3)}）`, enemyHint: '观察敌方前排与核心，利用站位和英雄技能取胜' };
  }
  const pool = kind === 'boss' ? BOSS_POOL[act] : ELITE_POOL[act];
  const encName = pool[Math.floor(rng() * pool.length)];
  const rawScale: EncScale = ENC_SCALE[encName]?.[stage.key] ?? 1;
  const factor = (kind === 'elite' ? 0.9 : 1.0) * diff.scale;
  const scaled: EncScale = typeof rawScale === 'number'
    ? Number((rawScale * factor).toFixed(2))
    : { hp: Number((rawScale.hp * factor).toFixed(2)), atk: Number((rawScale.atk * factor).toFixed(2)) };
  const enemy = makeEncounter(encName, stage, rng, scaled);
  const hint = enemy.map((u) => CARDS[u.id]?.answer).filter(Boolean).join('；') || '机制首领：注意敌方头顶意图，善用英雄技能化解';
  return {
    enemy,
    enemyName: `${kind === 'boss' ? '幕末首领' : '精英'} · ${encName}`,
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
    nextUid: 1, team: [], hand: [], shop: [], relics: [], branches: [], seenEvents: [], nodes: [], rewardQueue: [], lastSummary: '',
  };
  const rng = nextRng(run);
  // 初始队列：2 张 1 阶单位（前排 + 后排/中排），外加 5 金可在首场整备继续招募
  const t1 = POOL.filter((c) => c.tier === 1);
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
  const pool = POOL.filter((c) => c.tier <= run.tavernTier && (run.tavernTier >= 5 || !c.size));
  const n = shopSlotCount(run);
  const price = unitBuyPrice(run);
  run.shop = [];
  for (let i = 0; i < n; i++) {
    // 略微倾向当前高阶单位
    const weighted = pool.filter((c) => c.tier === run.tavernTier);
    const pickPool = weighted.length && rng() < 0.35 ? weighted : pool;
    const c = pickPool[Math.floor(rng() * pickPool.length)];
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
    run.tavernMode = false;
    run.tavernLevelUpUsed = false;
    run.shopDiscount = 0;
    run.freeRefreshes = hasRelic(run, 'r_member') ? 1 : 0;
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
    run.freeRefreshes = 1 + (hasRelic(run, 'r_member') ? 1 : 0);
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
    const unseen = EVENT_IDS.filter((id) => !run.seenEvents.includes(id));
    const list = unseen.length ? unseen : EVENT_IDS;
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
  if (found.where === 'team' && run.team.length <= 1 && !run.tavernMode) return '队列至少保留 1 名单位';
  if (found.where === 'team') run.team.splice(found.idx, 1);
  else run.hand.splice(found.idx, 1);
  run.gold += 1;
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
  if (src.where === 'team' && run.team.length <= 1 && dst.where === 'hand') return '队列不能为空';
  if (src.where === 'team') run.team.splice(src.idx, 1);
  else run.hand.splice(src.idx, 1);
  grantUnitXp(dst.unit, 1);
  return null;
}

export function deployFromHand(run: V2RunState, handUid: number): string | null {
  const hi = run.hand.findIndex((u) => u.uid === handUid);
  if (hi < 0) return '未找到手牌单位';
  const u = run.hand[hi];
  if (!canAddToTeam(run, u.id)) {
    // 若队伍里已有同名未满级单位，直接同名合入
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
  if (run.team.length <= 1 && !run.tavernMode) return '队列至少保留 1 名单位';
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
  mine: UnitSpec[]; foe: UnitSpec[]; seed: number; hero: HeroId; branches: string[]; regroup: number; relics: string[]; stage: number;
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
      const relics = rollRelicChoices(run.relics, rng, 3).map((r) => r.id);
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
      const relics = rollRelicChoices(run.relics, rng, 3).map((r) => r.id);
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
      run.freeRefreshes = hasRelic(run, 'r_member') ? 1 : 0;
      if (!run.shopLocked) rollShop(run);
      run.shopLocked = false;
      run.phase = 'prep';
    } else {
      run.phase = 'map';
    }
    return;
  }

  // 平局（R9）：不扣生命，不给胜利奖励，基础金币照发
  parts.push('平局（不扣生命）');
  run.lastSummary = parts.join(' · ');
  if (node?.kind === 'boss') {
    run.freeRefreshes = hasRelic(run, 'r_member') ? 1 : 0;
    if (!run.shopLocked) rollShop(run);
    run.shopLocked = false;
    run.phase = 'prep';
  } else {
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
  // 准备：查看本幕 Boss 阵容，并从 3 张中立技术卡中选 1 张
  run.bossScouted = true;
  const rng = nextRng(run);
  const neutrals = POOL.filter((c) => c.faction === 'neutral');
  const copy = neutrals.slice();
  const choices: string[] = [];
  while (choices.length < 3 && copy.length) choices.push(copy.splice(Math.floor(rng() * copy.length), 1)[0].id);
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
    const choices = rollRelicChoices(run.relics, rng, 3).map((r) => r.id);
    if (choices.length) {
      run.rewardQueue[0] = { kind: 'relic', title: '宝藏 · 选择 1 件遗物', choices };
      return true;
    }
    run.gold += 6;
    popRewardOrReturn(run);
    return true;
  }
  const minTier = Math.min(5, Math.max(2, run.act + 3));
  const highPool = POOL.filter((c) => c.tier >= minTier);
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
      const choices = rollRelicChoices(run.relics, rng, 3).map((r) => r.id);
      if (choices.length) { run.rewardQueue[0] = { kind: 'relic', title: '祭坛回馈 · 选择 1 件遗物', choices }; return null; }
      run.gold += 6;
      popRewardOrReturn(run);
      return null;
    }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'smith_boost') {
    if (optIdx === 0) { run.xp += 3; run.lastSummary = '事件：获得 3 点全局经验'; }
    else { run.upgradeCost = Math.max(0, run.upgradeCost - 4); run.lastSummary = '事件：酒馆升阶费用 −4'; }
    popRewardOrReturn(run);
    return null;
  }
  if (id === 'camp_doctor') {
    if (optIdx === 0) { run.lives = Math.min(run.maxLives, run.lives + 1); run.lastSummary = '事件：恢复 1 颗心'; }
    else { run.regroup += 1; run.gold += 2; run.lastSummary = '事件：整局技次数 +1，金币 +2'; }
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
