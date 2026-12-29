import { CARDS } from '../core/v2/cards';
import { teams } from './game';

export interface Piece {
  id: string;
  lvl: 1 | 2 | 3;
  xp: number; // 本级已积累的经验。1 → 2 需 2 点，2 → 3 需 3 点。
}

export interface Journey {
  team: Piece[];
  bench: Piece[];
  offers: string[];
  gold: number;
  hearts: number;
  stage: number;
  seed: number;
  route: number;
  faction: number;
  hero: number;
  rule: number;
  wins: number;
  status: 'prep' | 'won' | 'lost';
}

const TEAM = 5,
  BENCH = 4,
  BOSS = 5;
const extras = ['whistler', 'wall', 'lion', 'panda', 'talon', 'snowchaser', 'windblade', 'monk'];
const piece = (id: string): Piece => ({ id, lvl: 1, xp: 0 });
export const price = (id: string): number => (CARDS[id] ? 3 : 0);

// 只消耗酒馆自己的随机状态。存档恢复后再刷，或同种子换英雄，货架仍可复现。
function pick(j: Journey, ids: string[]): string {
  j.seed = (Math.imul(j.seed, 1664525) + 1013904223) >>> 0;
  return ids[Math.floor((j.seed / 4294967296) * ids.length)];
}

function restock(j: Journey): void {
  const offers: string[] = [];
  const roster = [...j.team, ...j.bench];
  const owned = new Set(roster.map((u) => u.id));
  const pool = [...new Set([...teams.flatMap((t) => t.ids), ...extras])].filter((id) => {
    const c = CARDS[id];
    return c && (c.size ?? 1) === 1 && c.tier <= (j.stage < 2 ? 3 : 4);
  });

  // 一格优先给差一张就升级的单位，一格随机同名，留两格给新战术。
  const candidates = j.team.filter((u) => u.lvl < 3);
  const ready = candidates.filter((u) => u.xp === (u.lvl === 1 ? 1 : 2));
  const first = ready.length ? ready : candidates.filter((u) => u.lvl === 1);
  if (first.length)
    offers.push(
      pick(
        j,
        first.map((u) => u.id),
      ),
    );
  while (offers.length < 2) {
    const same = candidates.map((u) => u.id).filter((id) => !offers.includes(id));
    if (!same.length) break;
    offers.push(pick(j, same));
  }
  while (offers.length < 4) {
    const fresh = pool.filter((id) => !owned.has(id) && !offers.includes(id));
    offers.push(pick(j, fresh));
  }
  j.offers = offers;
}

export function begin(faction: number, hero: number, rule: number, seed: number): Journey {
  const j: Journey = {
    faction,
    hero,
    rule,
    route: (seed >>> 8) & 63,
    seed: seed >>> 0,
    team: teams[faction].ids.map(piece),
    bench: [],
    offers: [],
    gold: 3,
    hearts: 3,
    wins: 0,
    stage: 0,
    status: 'prep',
  };
  restock(j);
  return j;
}

export function buy(j: Journey, i: number): void {
  const id = j.offers[i];
  if (j.status !== 'prep' || !id || j.bench.length >= BENCH || j.gold < price(id)) return;
  j.gold -= price(id);
  j.bench.push(piece(id));
  j.offers[i] = '';
}

export function reroll(j: Journey): void {
  if (j.status !== 'prep' || j.gold < 1) return;
  j.gold--;
  restock(j);
}

// 界面使用固定槽号，存档中两列都是紧凑数组。空格落子一律追加到该列末端。
function slot(j: Journey, i: number) {
  if (j.status !== 'prep' || !Number.isInteger(i) || i < 0 || i >= TEAM + BENCH) return;
  const list = i < TEAM ? j.team : j.bench;
  const pos = i < TEAM ? i : i - TEAM;
  return { list, pos, unit: list[pos] };
}

export function move(j: Journey, from: number, to: number): void {
  const a = slot(j, from),
    b = slot(j, to);
  if (!a || !b || from === to) return;
  if (a.unit && b.unit) {
    [a.list[a.pos], b.list[b.pos]] = [b.unit, a.unit];
    return;
  }
  const [src, dst] = a.unit ? [a, b] : [b, a];
  if (!src.unit || (src.list !== dst.list && src.list === j.team && j.team.length === 1)) return;
  src.list.splice(src.pos, 1);
  dst.list.push(src.unit);
}

export function sell(j: Journey, from: number): void {
  const src = slot(j, from);
  if (!src?.unit || j.team.length + j.bench.length <= 3) return;
  if (src.list === j.team && j.team.length === 1) return;
  src.list.splice(src.pos, 1);
  j.gold++;
}

// 以原始张数合并，两张已练过的单位也能相互合入。
const copies = (u: Piece): number => (u.lvl === 1 ? 1 : 3) + u.xp;

export function merge(j: Journey, from: number, to: number): void {
  const src = slot(j, from),
    dst = slot(j, to);
  if (!src?.unit || !dst?.unit || from === to || src.unit.id !== dst.unit.id) return;
  if (src.unit.lvl === 3 || dst.unit.lvl === 3 || (src.list === j.team && j.team.length === 1)) return;
  const n = copies(src.unit) + copies(dst.unit);
  dst.unit.lvl = n >= 6 ? 3 : n >= 3 ? 2 : 1;
  dst.unit.xp = n >= 6 ? 0 : n >= 3 ? n - 3 : n - 1;
  src.list.splice(src.pos, 1);
}

export function settle(j: Journey, won: boolean): void {
  if (j.status !== 'prep') return;
  if (won) j.wins++;
  else j.hearts--;
  if (j.hearts === 0 || (won && j.stage === BOSS)) {
    j.status = won ? 'won' : 'lost';
    return;
  }
  // 输掉普通战照常前进，首领战扣心后原地整备。收入固定，避免败局滚雪球。
  j.gold += j.stage === 0 ? 4 : 6;
  if (j.stage < BOSS) j.stage++;
  restock(j);
}

export const variant = (j: Journey) => Boolean(j.route & (1 << j.stage));
