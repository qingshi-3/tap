// v2 排队战斗引擎：实现《排队战斗系统核心设计文档》v1.1（含 R1～R12）和 CONTENT-DESIGN.md 的英雄、流派、遗物、精英词缀规则。
// 从 prototype/engine.js 逐行移植，未传 relics/affixes/runMode 时行为必须与原型 100% 一致（scripts/v2-parity-test.ts 逐局对比）。
// 状态是纯数据（可 structuredClone），流程是显式状态机：
//   createBattle → [heroAct 整局技] → startBattle → [heroAct*] → advance → [heroAct*] → advance … 直到 s.result
// 每次 advance 跑完一整轮（攻击前 → 交锋 → 交锋后），停在英雄操作窗口。
import { CARDS } from './cards';
import type {
  AffixId, BattleOpts, BattleState, CardDef, EventName, GraveEntry, HeroAction, HeroId, HeroSkill, Hook, LogEntry, Lvl, Payload, Side, Snapshot, Unit, UnitSpec,
} from './types';

export const CFG = {
  fatigueStart: 10, depthCap: 10, maxRounds: 30, capacity: 5, energyCap: 6, hpScale: 0.65, energyStart: 1, ultCharge: 4,
  hero: 'dispatcher' as HeroId, energyPerRound: 2, thaw: 1, freezeMax: 2, huntBonus: 3, huntRounds: 2, sweepRatio: 1, branches: '',
};

// ---------- 基础 ----------
const U = (s: BattleState, uid: number | undefined): Unit | undefined => (uid === undefined ? undefined : s.units[uid]);
export const line = (s: BattleState, side: Side): Unit[] => s.lines[side].map((id) => s.units[id]);
// 只给按格索敌使用。巨型的每格指向同一实体，零人口铁桩仍占一个受击格。
// 邻接、治疗、亡语和人口继续沿用实体队列。
function targetSlots(s: BattleState, side: Side): Unit[] {
  const units = line(s, side);
  if (!s.expedition) return units;
  const slots: Unit[] = [];
  for (const u of units) for (let i = 0; i < Math.max(1, u.size); i++) slots.push(u);
  return slots;
}
export const front = (s: BattleState, side: Side): Unit | undefined => s.units[s.lines[side][0]];
export const idx = (s: BattleState, u: Unit): number => s.lines[u.side].indexOf(u.uid);
const foe = (side: Side): Side => (1 - side) as Side;
const alive = (u: Unit | undefined | null): u is Unit => !!u && !u.dead;
const active = (u: Unit | undefined | null): u is Unit => alive(u) && !u.silenced && !u.sealed;
export const lv3 = (u: Unit): boolean => u.lvl >= 3;
export const def = (u: Unit): CardDef => CARDS[u.id];

function rand(s: BattleState): number {
  s.seed = (Math.imul(s.seed, 1664525) + 1013904223) >>> 0;
  return s.seed / 4294967296;
}

export function snapshot(s: BattleState): Snapshot {
  return {
    lines: s.lines.map((ids) => ids.map((id) => {
      const u = s.units[id];
      return {
        uid: u.uid, id: u.id, lvl: u.lvl, atk: u.atk, hp: u.hp, maxHp: u.maxHp, block: u.block, shield: u.shield, armor: u.armor,
        charge: u.charge, size: u.size, combo: u.combo, stun: u.stun, thaw: u.thaw, mark: u.mark, vuln: u.vulnRounds ? u.vuln : 0,
        scale: u.scale, atkScale: u.atkScale, obstacle: u.obstacle, extra: u.extra.slice(),
        ...(u.burn ? { burn: u.burn } : {}),
        ...(u.wounded ? { wounded: true } : {}),
        ...(u.silenced ? { silenced: true } : {}),
        ...(u.sealed ? { sealed: true } : {}),
        ...(u.rebirth ? { rebirth: true } : {}),
      };
    })),
    energy: s.energy, ultMeter: s.ultMeter, ultUsed: s.ultUsed, round: s.round,
  };
}

function log(s: BattleState, t: string, data: Record<string, unknown> = {}): void {
  s.log.push({ t, round: s.round, ...data, snap: snapshot(s) } as LogEntry);
}

// ---------- 创建 ----------
export function makeUnit(s: BattleState, side: Side, spec: UnitSpec): Unit {
  const d = CARDS[spec.id];
  if (!d) throw new Error('unknown card ' + spec.id);
  const lvl: Lvl = spec.lvl || 1;
  const mul = lvl === 1 ? 1 : lvl === 2 ? 1.5 : 2;
  // 遭遇的数值强度（敌人的"数值"维度，见 teams.ts ENC_SCALE）：scale 乘血量，atkScale 乘伤害（缺省同 scale）
  const sc = spec.scale || 1, as = spec.atkScale ?? sc;
  // 召唤物身材很小，不按全局血量系数缩放
  const guard = side === 0 && (d.id === 'squire' || d.id === 'beetle') ? (spec.guard ?? 0) : 0;
  const bAtk = side === 0 ? (spec.bonusAtk ?? 0) + (d.id === 'v4_wolf' ? (s.wolfBonus?.atk ?? 0) : 0) : 0;
  const bHp = side === 0 ? (spec.bonusHp ?? 0) + (d.id === 'v4_wolf' ? (s.wolfBonus?.hp ?? 0) : 0) : 0;
  const hp = Math.max(1, Math.round(d.hp * mul * sc * (d.faction === 'token' ? 1 : CFG.hpScale))) + guard + bHp;
  const atk = Math.floor(d.atk * mul * as + 1e-9) + guard + bAtk;
  const armor = d.armorByLvl ? d.armorByLvl[lvl - 1] : (d.armor || 0);
  const u: Unit = {
    uid: s.nextUid++, side, id: d.id, lvl, scale: sc, atkScale: as, ...(guard ? { guard } : {}),
    atk, hp, maxHp: hp,
    ...(s.v4 ? { baseAtk: atk, baseMaxHp: hp } : {}),
    ...(spec.rosterUid ? { rosterUid: spec.rosterUid } : {}),
    ...(spec.paladinMark ? { paladinMark: true } : {}),
    ...(spec.paladinBlock ? { paladinBlock: true } : {}),
    block: 0, armor, shield: 0, size: d.size || 1,
    charge: 0, combo: 0, stun: 0, thaw: 0, frozen: 0, mark: 0, vuln: 0, vulnRounds: 0, tmpAtk: 0, uses: {}, dead: false, summoned: false,
    obstacle: !!d.obstacle, token: d.faction === 'token', extra: [],
  };
  if (d.initCharge) u.charge = d.initCharge(u);
  return u;
}

const hasR = (s: BattleState, id: string): boolean => !!s.relics?.includes(id);
const hasT = (s: BattleState, id: string): boolean => !!s.trinkets?.includes(id);
const hasAffix = (s: BattleState, id: AffixId): boolean => !!s.affixes?.includes(id);
const relicCap = (s: BattleState): number => CFG.energyCap + (hasR(s, 'r_sandtable') ? 1 : 0);
const effGold = (s: BattleState): number => Math.max(0, (s.unspentGold ?? 0) + (hasT(s, 't_camel_bell') ? 2 : 0));
function useRelic(s: BattleState, id: string, max: number): boolean {
  if (!hasR(s, id)) return false;
  s.relicUses ??= {};
  const n = s.relicUses[id] || 0;
  if (n >= max) return false;
  s.relicUses[id] = n + 1;
  return true;
}
function useTrinket(s: BattleState, id: string, max: number): boolean {
  if (!hasT(s, id)) return false;
  s.trinketUses ??= {};
  const n = s.trinketUses[id] || 0;
  if (n >= max) return false;
  s.trinketUses[id] = n + 1;
  return true;
}

function aheadUnit(s: BattleState, u: Unit): Unit | undefined {
  const L = line(s, u.side);
  const i = L.indexOf(u);
  if (i < 0) return undefined;
  const rev = u.side === 0 && hasR(s, 'r_compass') && i % 2 === 1;
  return L[rev ? i + 1 : i - 1];
}

function backUnit(s: BattleState, u: Unit): Unit | undefined {
  const L = line(s, u.side);
  const i = L.indexOf(u);
  if (i >= 0 && u.side === 0 && hasR(s, 'r_compass') && i % 2 === 1) return L[i - 1];
  return L[i + 1];
}

function effAtk(s: BattleState, u: Unit): number {
  const a = aheadUnit(s, u);
  const aura = a && active(a) && CARDS[a.id].backAtkAura ? CARDS[a.id].backAtkAura!(a) : 0;
  const ravenAura = s.v4 && u.token && !u.obstacle
    ? line(s, u.side).reduce((sum, r) => sum + (active(r) && r.id === 'v4_wolfraven' ? [1, 2, 4][r.lvl - 1] : 0), 0)
    : 0;
  return u.atk + aura + ravenAura;
}

export function createBattle(left: UnitSpec[], right: UnitSpec[], seed = 1, opts: BattleOpts = {}): BattleState {
  const s: BattleState = {
    seed: (seed >>> 0) || 1, nextUid: 1, units: {}, lines: [[], []], round: 0,
    phase: 'setup', result: null, log: [],
    energy: CFG.energyStart, ultMeter: 0, ultUsed: false, regroup: opts.regroup ?? 2,
    hero: opts.hero ?? CFG.hero, passiveUsed: false, heroActing: false,
    branches: (opts.branches ?? CFG.branches ?? '').split(/[+,]/).filter(Boolean),
    frontUid: [0, 0], atomic: 0, depth: 0, reg: {}, grave: [[], []],
    stats: { heroActions: 0, refills: [0, 0] },
    ...(opts.relics?.length ? { relics: [...opts.relics], relicUses: {} } : {}),
    ...(opts.affixes?.length ? { affixes: [...opts.affixes] } : {}),
    ...(opts.runMode ? { runMode: true } : {}),
    ...(opts.expedition ? { expedition: true } : {}),
    ...(opts.v4 ? { v4: true } : {}),
    ...(opts.trinkets?.length ? { trinkets: [...opts.trinkets], trinketUses: {} } : {}),
    ...(opts.wolfBonus ? { wolfBonus: { ...opts.wolfBonus } } : {}),
    ...(opts.regionId !== undefined ? { regionId: opts.regionId } : {}),
    ...(opts.unspentGold !== undefined ? { unspentGold: opts.unspentGold } : {}),
  };
  if (hasR(s, 'r_urgent')) s.energy = Math.min(relicCap(s), s.energy + 2);
  for (const [side, specs] of [[0, left], [1, right]] as const) {
    const maxCap = Math.max(1, CFG.capacity + (side === 0 && hasR(s, 'r_drum') ? 1 : 0) - (side === 0 && hasAffix(s, 'suppressor') ? 1 : 0));
    let used = 0;
    for (const sp of specs) {
      const u = makeUnit(s, side, sp);
      if (used + u.size > maxCap) continue;
      used += u.size;
      s.units[u.uid] = u;
      s.lines[side].push(u.uid);
    }
  }
  log(s, 'setup');
  return s;
}

// ---------- 队列（先进先出 + 深度上限） ----------
// 队列只在一次结算调用内部存在，窗口时总是空的，因此状态仍可克隆。
interface QueueItem { run: () => void; depth: number; label: string }
const QUEUE = new WeakMap<BattleState, QueueItem[]>();
const q = (s: BattleState): QueueItem[] => { let v = QUEUE.get(s); if (!v) { v = []; QUEUE.set(s, v); } return v; };

function enqueue(s: BattleState, run: () => void, label: string): void {
  const depth = s.depth + 1;
  if (depth > CFG.depthCap) { log(s, 'chaincap', { label }); return; }
  q(s).push({ run, depth, label });
}

function drain(s: BattleState): void {
  const queue = q(s);
  while (queue.length) {
    const it = queue.shift()!;
    const saved = s.depth;
    s.depth = it.depth;
    s.atomic++;               // 每个衍生攻击 / 施法都是一个新的原子动作（R2）
    it.run();
    resolveDeaths(s);
    s.depth = saved;
  }
  s.depth = 0;
  s.reg = {};
}

// ---------- 事件 ----------
// 同一原子动作内，同一单位对同一事件只登记一次（安全锁 2）。
function emit(
  s: BattleState,
  ev: EventName,
  payload: Payload = {},
  onlySide: Side | null = null,
  filter?: (d: CardDef) => boolean,
): void {
  const hook = (id: string) => {
    const def = CARDS[id];
    if (filter && !filter(def)) return undefined;
    return ev === 'start' && s.mastery && def.masteryStart ? def.masteryStart : def.on?.[ev];
  };
  const order: Unit[] = [];
  const n = Math.max(s.lines[0].length, s.lines[1].length);
  for (let i = 0; i < n; i++) for (const side of [0, 1] as const) {
    const id = s.lines[side][i];
    if (id) order.push(s.units[id]);
  }
  for (const u of order) {
    if (!active(u) || (onlySide !== null && u.side !== onlySide)) continue;
    const hs: Array<Hook | undefined> = [hook(u.id), ...u.extra.map(hook)];
    hs.forEach((h, k) => {
      if (!h || !active(u)) return;
      const key = `${s.atomic}|${u.uid}|${ev}|${payload.unit?.uid ?? ''}|${k}`;
      if (s.reg[key]) return;
      s.reg[key] = 1;
      h(s, u, payload, API);
    });
  }
  // 原子事件先结算原有卡牌，再加入接力。用战斗 uid 锁定二人，防止补位后指向其他队友。
  if (s.expedition && s.relay && (ev === 'blockConsumed' || ev === 'allyDeath') && payload.unit?.uid === s.relay.lead) {
    const follower = s.relay.follower, rear = s.units[follower];
    delete s.relay;
    const blocked = !rear || rear.dead ? '阵亡' : rear.silenced ? '沉默' : rear.stun ? '冰冻'
      : rear.obstacle ? '障碍物' : !s.lines[0].includes(follower) ? '放逐' : '';
    if (blocked) {
      log(s, 'relayBlocked', { uid: follower, lead: payload.unit.uid, cause: ev, reason: blocked });
    } else {
      log(s, 'relay', { uid: rear.uid, lead: payload.unit.uid, cause: ev });
      // 同步交锋的队首可能已死，等队列执行到此处再找第一名存活敌人。
      extraAttack(s, rear, () => active(rear) && !rear.stun && s.lines[0].includes(rear.uid)
        ? line(s, 1).find(alive) : undefined, { label: '接力' });
    }
  }
}

// ---------- 状态修改（直接结算） ----------
function addBlock(s: BattleState, u: Unit | undefined, n = 1, origin?: { src: number; why: string }): void {
  if (!alive(u)) return;
  u.block += n;
  log(s, 'block', { uid: u.uid, n, ...origin });
}
function addShield(s: BattleState, u: Unit | undefined, n: number, why?: string): void {
  if (!alive(u)) return;
  u.shield += n;
  log(s, 'shield', { uid: u.uid, n, ...(why ? { why } : {}) });
}

// 只记首次有效触发。等级在战后提升，战内副本与远征存档独立。
function practice(s: BattleState, id: NonNullable<BattleState['drill']>['id'], u?: Unit): void {
  const d = s.drill;
  if (!d || d.id !== id || d.used || !alive(u) || u.side !== 0 || (u.obstacle && id !== 'ward')) return;
  d.used = true;
  if (!d.rank) { log(s, 'practice', { uid: u.uid }); return; }
  if (id === 'ward' || id === 'relay') addShield(s, u, id === 'relay' ? d.rank * 2 : d.rank, 'drill');
  else if (id === 'rush') {
    const specialist = !u.silenced && [u.id, ...u.extra].some(card => CARDS[card].on?.enterFront);
    buff(s, u, specialist ? d.rank : 1, 0, { src: u.uid, why: 'drill' });
  } else buff(s, u, d.rank, id === 'pack' ? d.rank : 0, { src: u.uid, why: 'drill' });
  // 二级战法首次成功时，读取当时仍在阵中的专长队员。沿用原有队列与沉默检查。
  if (!s.coreId || d.rank !== 2) return;
  const core = line(s, 0).find(x => x.id === s.coreId && active(x));
  if (!core) return;
  const target = id === 'feast' ? line(s, 0).filter(x => alive(x) && !x.obstacle).at(-1)! : u;
  log(s, 'specialty', { src: core.uid, uid: target.uid });
  if (id === 'rush') castDamage(s, core, () => line(s, 1).filter(alive).at(-1), 2, '突进追击');
  else if (id === 'ward' || id === 'pack') addBlock(s, target, 1, { src: core.uid, why: 'specialty' });
  else buff(s, target, id === 'relay' ? 2 : 1, id === 'feast' ? 2 : 0, { src: core.uid, why: 'specialty' });
}
function addBurn(s: BattleState, u: Unit | undefined, n = 1): void {
  if (!alive(u) || u.obstacle || n <= 0) return;
  u.burn = (u.burn || 0) + n;
  log(s, 'burn', { uid: u.uid, n });
}
function wound(s: BattleState, u: Unit | undefined): void {
  if (!alive(u) || u.obstacle || u.wounded) return;
  u.wounded = true;
  log(s, 'wound', { uid: u.uid });
}
function silence(s: BattleState, u: Unit | undefined): void {
  if (!alive(u) || u.silenced) return;
  u.silenced = true;
  u.charge = 0;
  log(s, 'silence', { uid: u.uid });
}
function clearShield(s: BattleState, u: Unit | undefined): boolean {
  if (!alive(u) || u.shield <= 0) return false;
  const n = u.shield;
  u.shield = 0;
  log(s, 'breakShield', { uid: u.uid, n });
  return true;
}
function clearBlock(s: BattleState, u: Unit | undefined): boolean {
  if (!alive(u) || u.block <= 0) return false;
  const n = u.block;
  u.block = 0;
  log(s, 'clearBlock', { uid: u.uid, n });
  return true;
}
function buff(s: BattleState, u: Unit | undefined, atk = 0, hp = 0, origin?: { src: number; why: string }): void {
  if (!alive(u)) return;
  u.atk += atk; u.hp += hp; u.maxHp += hp;
  log(s, 'buff', { uid: u.uid, atk, hp, ...origin });
}
function heal(s: BattleState, u: Unit | undefined, n: number): void {
  if (!alive(u) || u.obstacle || u.wounded || n <= 0) return;
  const v = Math.min(n, u.maxHp - u.hp);
  const over = n - v;
  if (v > 0) { u.hp += v; log(s, 'heal', { uid: u.uid, n: v }); }
  if (over > 0 && u.side === 0 && hasR(s, 'r_bandage')) addShield(s, u, over);
}
function useOnce(u: Unit, key: string, max: number): boolean {
  const n = u.uses[key] || 0;
  if (n >= max) return false;
  u.uses[key] = n + 1;
  return true;
}

// ---------- 伤害 ----------
function injure(s: BattleState, tgt: Unit | undefined, dmg: number, src: Unit | null, kind: string, noShare = false): number {
  if (!alive(tgt) || dmg <= 0) return 0;
  if (s.v4 && tgt.flawRounds && tgt.flawRounds > 0) dmg += 2;
  // 伤害分摊（零件 17）：铁崖守护者
  if (!noShare) {
    const sharer = line(s, tgt.side).find((x) => active(x) && x !== tgt && CARDS[x.id].share);
    if (sharer) {
      const part = Math.floor(dmg * CARDS[sharer.id].share!(sharer));
      if (part > 0) { dmg -= part; injure(s, sharer, part, src, kind, true); }
    }
  }
  let absorbed = 0;
  if (kind !== 'sacrifice' && tgt.shield > 0) { absorbed = Math.min(tgt.shield, dmg); tgt.shield -= absorbed; dmg -= absorbed; }
  if (dmg <= 0) { log(s, 'absorb', { uid: tgt.uid, n: absorbed }); return 0; }
  tgt.hp -= dmg;
  log(s, 'damage', { uid: tgt.uid, n: dmg, src: src?.uid, kind, absorbed });
  if (tgt.hp <= 0) tgt.dead = true;
  emit(s, 'damaged', { unit: tgt, amount: dmg, src });
  if (s.v4 && tgt.side === 0 && !tgt.dead && tgt.hp > 0 && !tgt.obstacle) {
    if (useRelic(s, 'r_magma_drum', 1)) {
      for (const a of line(s, 0)) if (!a.obstacle) buff(s, a, 1, 0);
    }
    if (hasT(s, 't_blood_ember') && useOnce(tgt, 't_ember', 2)) {
      buff(s, tgt, 1, 0);
      heal(s, tgt, 1);
    }
    if (hasT(s, 't_furnace_heart')) {
      buff(s, tgt, 1, 1);
      if (useTrinket(s, 't_furnace_heart', 3)) {
        const f = front(s, 0);
        if (f) addShield(s, f, 3);
        const ef = front(s, 1);
        if (ef) castDamage(s, tgt, () => front(s, 1), 3, '熔炉之心');
      }
    }
  }
  return dmg;
}

interface AttackOpts { shatter?: boolean; snipe?: boolean; label?: string; attackDelta?: number; shredBonus?: number }

// 一次攻击命中一个目标：受击（碎盾 → 格挡 → 护甲）→ 受伤
function attackHit(s: BattleState, src: Unit, tgt: Unit | undefined, atkVal: number, opts: AttackOpts = {}): void {
  if (!alive(tgt)) return;
  const markBonus = tgt.mark && atkVal > 0 ? (s.runMode ? Math.max(CFG.huntBonus, Math.round(atkVal * 0.35)) : CFG.huntBonus) : 0;
  let dmg = atkVal + markBonus;
  if (tgt.vulnRounds && dmg > 0) dmg = Math.round(dmg * (1 + tgt.vuln)); // 分支的按比例易伤
  const shatterAffix = src.side === 1 && hasAffix(s, 'shatterer');
  const doShatter = opts.shatter || (!s.v4 && shatterAffix);
  if (doShatter && tgt.block > 0) { tgt.block = 0; log(s, 'shatter', { uid: tgt.uid }); }
  let blockUsed = false;
  if (dmg > 0 && tgt.block > 0) {
    if (s.v4 && shatterAffix) tgt.block -= Math.min(2, tgt.block);
    else tgt.block--;
    dmg = 0;
    blockUsed = true;
  }
  else dmg = Math.max(0, dmg - tgt.armor);
  log(s, 'hit', { src: src.uid, uid: tgt.uid, raw: atkVal, dmg, blockUsed, kind: opts.label || 'attack' });
  emit(s, 'hit', { unit: tgt, src, blockUsed });
  if (blockUsed) {
    if (s.roster && tgt.side === 0 && s.roster[tgt.uid - 1]) {
      const blocked = s.blockedBy ??= [];
      if (!blocked.includes(tgt.uid)) blocked.push(tgt.uid);
    }
    practice(s, 'ward', tgt);
    emit(s, 'blockConsumed', { unit: tgt });
    if (s.v4 && tgt.side === 0) {
      if (tgt.paladinMark && !tgt.silenced && !tgt.sealed && useOnce(tgt, 'paladinMarkPass', 1)) {
        const b = backUnit(s, tgt);
        if (b && !b.obstacle) addBlock(s, b, 1, { src: tgt.uid, why: 'paladinMark' });
      }
      if (s.regionId === 0 && !s.trinketUses?.reg_ironwall) {
        s.trinketUses ??= {};
        s.trinketUses.reg_ironwall = 1;
        const sec = line(s, 0)[1];
        if (sec && !sec.obstacle) buff(s, sec, 2, 0, { src: tgt.uid, why: 'region' });
      }
      if (useTrinket(s, 't_dawn_codex', 2)) {
        if (!tgt.obstacle) buff(s, tgt, 1, 1);
        const b = backUnit(s, tgt);
        if (b && !b.obstacle) buff(s, b, 1, 1);
      }
      if (hasT(s, 't_holy_crest')) {
        for (const a of line(s, 0)) if (!a.obstacle) buff(s, a, 1, 0);
        if (useTrinket(s, 't_holy_crest', 3)) {
          const cands = line(s, 0).filter((x) => alive(x) && x !== tgt && !x.obstacle && x.block === 0);
          if (cands.length) addBlock(s, cands[Math.floor(rand(s) * cands.length)], 1);
        }
      }
    }
    if (tgt.side === 0 && useRelic(s, 'r_dawn', 1)) for (const a of line(s, 0)) if (!a.obstacle) addBlock(s, a, 1);
  }
  if (dmg > 0) injure(s, tgt, dmg, src, 'attack');
  // 跑团扩展命中词条：破甲、重伤（同步交锋时攻击者可能已标 dead，仅检查未沉默）
  const cardShred = !src.silenced && !src.sealed
    ? (CARDS[src.id].armorShredByLvl
      ? CARDS[src.id].armorShredByLvl![src.lvl - 1]
      : CARDS[src.id].armorShred
        ? CARDS[src.id].armorShred! * (lv3(src) ? 2 : 1)
        : 0)
    : 0;
  const shred = cardShred + (opts.shredBonus ?? 0) + (shatterAffix ? 1 : 0);
  if (shred > 0 && alive(tgt)) { tgt.armor -= shred; log(s, 'stagger', { uid: tgt.uid, n: shred }); }
  if (alive(tgt) && ((!src.silenced && !src.sealed && CARDS[src.id].woundOnHit) || (src.side === 1 && hasAffix(s, 'corrupter')))) {
    wound(s, tgt);
  }
}

function physicalBurst(s: BattleState, src: Unit, tgt: Unit | undefined, atkVal: number, label: string, shredBonus = 0): void {
  if (!alive(tgt)) return;
  attackHit(s, src, tgt, atkVal, { label, shredBonus });
}

// 援护 / 范围嘲讽（零件 11，含 R6：也拦截狙击）
function redirect(s: BattleState, tgt: Unit, kind: string): Unit {
  if (!alive(tgt)) return tgt;
  // V4 沙暴古碑：每轮首次指向黄金沙豹的单体远程技能（施法 / 狙击 / 拉拽）改为命中古碑
  if (s.v4 && tgt.id === 'v4_boss_panther' && (kind === 'cast' || kind === 'snipe' || kind === 'pull')) {
    const tomb = line(s, tgt.side).find((x) => alive(x) && (x.id === 'v4_boss_tomb' || x.id === 'v4_boss_tomb_broken'));
    if (tomb && s.obeliskInterceptRound !== s.round) {
      s.obeliskInterceptRound = s.round;
      log(s, 'redirect', { from: tgt.uid, uid: tomb.uid, kind });
      return tomb;
    }
  }
  const ln = line(s, tgt.side);
  const ti = ln.indexOf(tgt);
  for (const g of ln) {
    if (!active(g) || g === tgt || g.tauntBroken) continue;
    g.uses._curRound = s.round;
    const t = CARDS[g.id].taunt?.(g);
    if (!t || (t as string) === 'none') continue;
    const gi = ln.indexOf(g);
    const covers =
      t === 'all' ||
      (t === 'adjacent' && Math.abs(gi - ti) === 1) ||
      (t === 'behind' && ti > gi) ||
      (t === 'backOne' && backUnit(s, g) === tgt);
    if (covers) {
      log(s, 'redirect', { from: tgt.uid, uid: g.uid, kind });
      emit(s, 'redirected', { unit: g });
      return g;
    }
  }
  return tgt;
}

type Target = Unit | undefined | (() => Unit | undefined);

// 施法：跳过受击，直接受伤
function castDamage(s: BattleState, src: Unit, tgt: Target, n: number, label = 'cast'): void {
  enqueue(s, () => {
    // 来源已阵亡时，已触发的施法照常执行（安全锁 2）
    let t = typeof tgt === 'function' ? tgt() : tgt;
    if (!alive(t)) return;
    t = redirect(s, t, 'cast');
    // 霜龙：被冰冻的敌人受到的施法 +1
    const m = t.stun && line(s, src.side).some((x) => active(x) && CARDS[x.id].frostCast) ? 1 : 0;
    const finalN = Math.max(0, n + m - (src.side === 0 && hasR(s, 'r_ring') ? 1 : 0));
    log(s, 'cast', { src: src.uid, uid: t.uid, n: finalN, label });
    if (finalN > 0) injure(s, t, finalN, src, 'cast');
  }, label);
}

// 额外的单向攻击（连击、协同、狙击），没有反撞
function extraAttack(s: BattleState, src: Unit, getTgt: () => Unit | undefined, opts: AttackOpts = {}): void {
  enqueue(s, () => {
    if (!alive(src)) return;
    let t = getTgt();
    if (!alive(t)) return;
    if (opts.label === '接力') practice(s, 'relay', src);
    if (opts.snipe) t = redirect(s, t, 'snipe');
    const bonus = src.side === 0 && hasR(s, 'r_twin')
      ? (s.v4 ? 2 : opts.label === 'combo' ? 1 : 0)
      : 0;
    log(s, 'attack', { src: src.uid, uid: t.uid, label: opts.label });
    attackHit(s, src, t, Math.max(0, effAtk(s, src) + bonus + (opts.attackDelta ?? 0)), opts);
  }, opts.label || 'extra');
}

// ---------- 位置变化 ----------
const RETREAT_REASONS = new Set(['swap', 'rotate', 'withdraw', 'insert', 'intercept', 'charge']);
function moved(s: BattleState, side: Side, units: Unit[], why: string): void {
  const prevFrontUid = side === 0 ? s.frontUid[0] : 0;
  const prevFront = prevFrontUid ? s.units[prevFrontUid] : undefined;
  const nextFront = side === 0 ? front(s, 0) : undefined;
  const wasAttacked = !!prevFront?.attackedWhileFront;
  const isRetreat =
    !!s.v4 &&
    side === 0 &&
    !!prevFront &&
    !!nextFront &&
    prevFront !== nextFront &&
    alive(prevFront) &&
    !prevFront.token &&
    !prevFront.obstacle &&
    RETREAT_REASONS.has(why) &&
    (why !== 'charge' || wasAttacked);
  if (s.v4 && side === 0 && prevFront !== nextFront) {
    if (prevFront) prevFront.attackedWhileFront = false;
    if (nextFront) nextFront.attackedWhileFront = false;
  }
  log(s, 'move', { side, why, uids: units.map((u) => u.uid) });
  for (const u of units) emit(s, 'swapped', { unit: u, why });
  if (side === 0 && why === 'swap') heroPassive(s, 'ownMove');
  if (isRetreat) s.retreatCause = prevFront;
  refreshFront(s);
  if (isRetreat) {
    s.retreatCause = undefined;
    prevFront!.everRetreated = true;
    log(s, 'retreatAlive', { uid: prevFront!.uid, nextUid: nextFront!.uid, why });
    if (s.regionId === 1) {
      s.trinketUses ??= {};
      const cnt = s.trinketUses.reg_windmill || 0;
      if (cnt < 2) {
        s.trinketUses.reg_windmill = cnt + 1;
        if (!nextFront!.obstacle) buff(s, nextFront, 2, 0, { src: prevFront!.uid, why: 'region' });
        addShield(s, nextFront, 2, 'region');
      }
    }
    if (useTrinket(s, 't_wind_chime', 2)) {
      heal(s, prevFront, 4);
      buff(s, prevFront, 2, 0);
    }
    if (hasT(s, 't_twin_seal')) {
      if (!nextFront!.obstacle) buff(s, nextFront, 2, 0);
      buff(s, prevFront, 2, 0);
      if (useTrinket(s, 't_twin_seal', 2) && !nextFront!.stun && !nextFront!.obstacle) {
        extraAttack(s, nextFront!, () => front(s, 1), { label: '双影突袭' });
      }
    }
    s.atomic++;
    emit(s, 'retreatAlive', { unit: prevFront, target: nextFront, attacked: wasAttacked, why });
  }
}

function swapUnits(s: BattleState, a: Unit, b: Unit): boolean {
  if (!alive(a) || !alive(b) || a.side !== b.side || a.size > 1 || b.size > 1 || a.obstacle || b.obstacle) return false;
  const L = s.lines[a.side];
  const i = L.indexOf(a.uid), j = L.indexOf(b.uid);
  if (i < 0 || j < 0) return false;
  L[i] = b.uid; L[j] = a.uid;
  moved(s, a.side, [a, b], 'swap');
  return true;
}

// 重力井：敌方位移效果对己方失效；稳固 / 磐石词缀免疫位移
const anchored = (s: BattleState, side: Side): boolean => line(s, side).some((x) => active(x) && CARDS[x.id].anchor);
const isSteady = (s: BattleState, u: Unit): boolean =>
  !!u.steady || (!u.steadyBroken && active(u) && !!CARDS[u.id].steady) || (!u.steadyBroken && u.side === 1 && hasAffix(s, 'steadfast'));

function knockback(s: BattleState, side: Side): void {
  if (anchored(s, side)) { log(s, 'anchored', { side }); return; }
  const f = front(s, side);
  if (!alive(f) || s.lines[side].length < 2 || f.obstacle) return;
  if (isSteady(s, f)) { log(s, 'anchored', { side, uid: f.uid }); return; }
  if (f.size > 1) { f.armor -= 1; log(s, 'stagger', { uid: f.uid }); return; } // 巨型免疫轻度位移，改为破甲 1
  s.lines[side].push(s.lines[side].shift()!);
  moved(s, side, [f], 'knockback');
}

function pullToFront(s: BattleState, u: Unit): void {
  if (!alive(u) || idx(s, u) <= 0 || u.obstacle) return;
  if (anchored(s, u.side)) { log(s, 'anchored', { side: u.side }); return; }
  if (isSteady(s, u)) { log(s, 'anchored', { side: u.side, uid: u.uid }); return; }
  if (u.size > 1) { u.armor -= 1; log(s, 'stagger', { uid: u.uid }); return; }
  const L = s.lines[u.side];
  L.splice(L.indexOf(u.uid), 1);
  L.unshift(u.uid);
  moved(s, u.side, [u], 'pull');
}

function moveToFront(s: BattleState, u: Unit, why: string): void {
  const L = s.lines[u.side];
  L.splice(L.indexOf(u.uid), 1);
  L.unshift(u.uid);
  moved(s, u.side, [u], why);
}

// 冰冻（卡牌造成）：障碍物免疫；已冰冻或刚解冻的目标不能再冻
function freeze(s: BattleState, u: Unit | undefined, src: Unit | null = null): boolean {
  if (!alive(u) || u.obstacle || u.stun || u.thaw) return false;
  u.stun = s.inClash ? 2 : 1; // 交锋中被冻：跳过下一轮（本轮结束时只减 1）
  log(s, 'stun', { uid: u.uid, src: src?.uid });
  if (src?.side === 0 && u.side === 1) {
    if (s.alliances && src.id === 'beetle' && line(s, 0).some(v =>
      v.id === 'vanguard' && active(v) && aheadUnit(s, v) === src)) addShield(s, src, 2, 'frostguard');
    practice(s, 'ward', src);
  }
  if (s.v4 && u.side === 1) {
    if (useTrinket(s, 't_frost_horn', 1)) {
      for (const a of line(s, 0)) if (!a.obstacle) buff(s, a, 1, 0);
    }
    s.atomic++;
    emit(s, 'enemyFrozen', { unit: u, src });
  }
  return true;
}

// ---------- 召唤 / 吞噬 / 复活 ----------
const used = (s: BattleState, side: Side): number =>
  line(s, side).reduce((n, u) => n + (s.v4 && !alive(u) ? 0 : u.size), 0);
// 扩编（零件 27）：容量 = 基础 + 遗物/词缀 + 在场扩编光环
export const cap = (s: BattleState, side: Side): number =>
  Math.max(1, CFG.capacity + (side === 0 && hasR(s, 'r_drum') ? 1 : 0) - (side === 0 && hasAffix(s, 'suppressor') ? 1 : 0))
  + line(s, side).reduce((n, u) => n + (active(u) && CARDS[u.id].expand ? CARDS[u.id].expand!(u) : 0), 0);
export const freeSlots = (s: BattleState, side: Side): number => cap(s, side) - used(s, side);
export const isFull = (s: BattleState, side: Side): boolean => freeSlots(s, side) <= 0;

export interface SummonMods {
  atk?: number;
  hp?: number;
  exactAtk?: number;
  exactMaxHp?: number;
  lvl?: Lvl;
  block?: number;
  paladinMark?: boolean;
  rosterUid?: number;
}

function applyTokenEntryEffects(s: BattleState, u: Unit): void {
  if (!s.v4 || u.side !== 0 || !u.token || u.obstacle) return;
  if (hasR(s, 'r_dragon_ember')) addShield(s, u, 2);
  if (u.id === 'v4_wolf' && useTrinket(s, 't_wolf_drum', 1)) addBlock(s, u, 1);
  if (useTrinket(s, 't_wolf_totem', 3)) {
    buff(s, u, 2, 0);
    addBlock(s, u, 1);
    const hasActiveRaven = line(s, 0).some((x) => active(x) && x.id === 'v4_wolfraven');
    if (!hasActiveRaven) {
      extraAttack(s, u, () => front(s, 1), { label: '图腾扑击' });
    }
  }
}

function prepareSummonedUnit(
  s: BattleState,
  side: Side,
  id: string,
  lvl: Lvl,
  scale?: number,
  atkScale?: number,
  guard?: number,
  mods?: SummonMods,
): Unit {
  const u = makeUnit(s, side, {
    id,
    lvl: mods?.lvl ?? lvl,
    scale,
    atkScale,
    guard,
    paladinMark: mods?.paladinMark,
    rosterUid: mods?.rosterUid,
  });
  if (mods?.exactAtk !== undefined) {
    u.atk = mods.exactAtk;
    u.baseAtk = mods.exactAtk;
  }
  if (mods?.exactMaxHp !== undefined) {
    u.hp = mods.exactMaxHp;
    u.maxHp = mods.exactMaxHp;
    u.baseMaxHp = mods.exactMaxHp;
  }
  if (mods?.atk) u.atk += mods.atk;
  if (mods?.hp) {
    u.hp += mods.hp;
    u.maxHp += mods.hp;
  }
  if (mods?.block) u.block += mods.block;
  return u;
}

function handleSummonOverflow(s: BattleState, side: Side, id: string, src: Unit | null, failedUnit: Unit): null {
  log(s, 'summonFail', { side, id, src: src?.uid });
  if (side === 0 && s.drill?.id === 'pack') practice(s, 'pack', line(s, 0).find(x => alive(x) && !x.obstacle));
  if (s.v4) s.atomic++;
  emit(s, 'summonFail', { side, src, unit: failedUnit });
  if (side === 0 && hasR(s, 'r_horn')) {
    const allies = line(s, 0).filter((a) => alive(a) && !a.obstacle);
    if (allies.length) buff(s, allies[Math.floor(rand(s) * allies.length)], 1, 1);
  }
  return null;
}

// 召唤（零件 26）：默认填入 1 号位，按召唤入场（不触发补位时）；满格失败，广播 summonFail 供溢出转化读取
function summon(
  s: BattleState,
  side: Side,
  id: string,
  lvl: Lvl = 1,
  where: 'front' | 'back' = 'front',
  src: Unit | null = null,
  scale?: number,
  atkScale?: number,
  guard?: number,
  mods?: SummonMods,
): Unit | null {
  if (where === 'front' && side === 0 && s.inDeathrattle && hasR(s, 'r_tailgrave')) where = 'back';
  const u = prepareSummonedUnit(s, side, id, lvl, scale, atkScale, guard, mods);
  const giantConflict = s.v4 && side === 0 && u.size > 1 && line(s, side).some((x) => alive(x) && x.size > 1);
  if (used(s, side) + u.size > cap(s, side) || giantConflict) {
    return handleSummonOverflow(s, side, id, src, u);
  }
  if (s.v4 && where === 'front' && side === 0) {
    const prevF = front(s, 0);
    if (prevF) prevF.attackedWhileFront = false;
  }
  s.units[u.uid] = u;
  if (where === 'front') { s.lines[side].unshift(u.uid); u.summoned = true; }
  else s.lines[side].push(u.uid);
  log(s, 'summon', { uid: u.uid, src: src?.uid });
  applyTokenEntryEffects(s, u);
  practice(s, 'pack', u);
  if (s.v4) s.atomic++;
  emit(s, 'summoned', { unit: u });
  refreshFront(s);
  return u;
}

function summonAt(
  s: BattleState,
  side: Side,
  id: string,
  pos: number,
  src: Unit | null = null,
  mods?: SummonMods,
): Unit | null {
  const u = prepareSummonedUnit(s, side, id, mods?.lvl ?? 1, s.v4 && side === 0 ? 1 / CFG.hpScale : undefined, 1, undefined, mods);
  const giantConflict = s.v4 && side === 0 && u.size > 1 && line(s, side).some((x) => alive(x) && x.size > 1);
  if (used(s, side) + u.size > cap(s, side) || giantConflict) {
    return handleSummonOverflow(s, side, id, src, u);
  }
  const idxAt = Math.max(0, Math.min(s.lines[side].length, pos));
  if (s.v4 && idxAt === 0 && side === 0) {
    const prevF = front(s, 0);
    if (prevF) prevF.attackedWhileFront = false;
  }
  s.units[u.uid] = u;
  s.lines[side].splice(idxAt, 0, u.uid);
  if (idxAt === 0) u.summoned = true;
  log(s, 'summon', { uid: u.uid, src: src?.uid });
  applyTokenEntryEffects(s, u);
  if (s.v4) s.atomic++;
  emit(s, 'summoned', { unit: u });
  refreshFront(s);
  return u;
}

// V4 九月收割者战备吞噬（对标虚空恐魔：单格非障碍后邻，按比例吸收攻血并触发亡语，不窃取技能、不触发原位复生）
function devourV4(s: BattleState, eater: Unit, victim: Unit, ratio: number): boolean {
  if (!alive(eater) || !alive(victim) || victim.obstacle || victim.size !== 1 || victim === eater) return false;
  log(s, 'devour', { src: eater.uid, uid: victim.uid });
  const gainAtk = Math.ceil(victim.atk * ratio);
  const gainHp = Math.ceil(victim.hp * ratio);
  victim.devouredInPrep = true;
  victim.dead = true;
  buff(s, eater, gainAtk, gainHp);
  resolveDeaths(s);
  return true;
}

// 吞噬（零件 21）：消灭一名友军，正常触发其亡语；吞噬者获得其伤害（可选血量、技能）
function devour(s: BattleState, eater: Unit, victim: Unit, opts: { hp?: boolean; steal?: boolean } = {}): boolean {
  if (!alive(eater) || !alive(victim) || victim.obstacle || victim === eater) return false;
  log(s, 'devour', { src: eater.uid, uid: victim.uid });
  const atk = victim.atk, hp = opts.hp ? victim.hp : 0;
  if (opts.steal && CARDS[victim.id].on) eater.extra.push(victim.id);
  victim.dead = true;
  buff(s, eater, atk, hp);
  if (s.alliances && eater.side === 0 && eater.id === 'ninemoons' && opts.steal &&
      victim.id === 'recruit' && victim.lvl >= 2) addBlock(s, eater, 1, { src: victim.uid, why: 'inherit' });
  practice(s, 'feast', eater);
  resolveDeaths(s);
  return true;
}

// 复活（零件 22）：从己方坟场按 pick 选一个，以初始面板召唤入场
function revive(s: BattleState, side: Side, pick: (g: GraveEntry[]) => GraveEntry | undefined, where: 'front' | 'back' = 'back', hp = 0): Unit | null {
  const g = s.grave[side];
  if (!g.length || freeSlots(s, side) <= 0) return null;
  const e = pick(g);
  if (!e) return null;
  // 恶魔之门限制复活的基础血量，首召附加的生命单独保留。
  const bonus = side === 0 && !CARDS[e.id].obstacle && s.packReserve !== undefined && s.drill?.id === 'pack' && !s.drill.used ? s.drill.rank : 0;
  const u = s.expedition
    ? summon(s, side, e.id, e.lvl, where, null, e.scale, e.atkScale, e.guard)
    : summon(s, side, e.id, e.lvl, where);
  if (!u) return null;
  g.splice(g.indexOf(e), 1);
  if (hp) u.hp = Math.min(u.hp, hp + bonus);
  log(s, 'revive', { uid: u.uid });
  return u;
}

// 新队首检测：任何非召唤方式进入 1 号位都触发【补位时】（R3）
function refreshFront(s: BattleState): void {
  for (const side of [0, 1] as const) {
    const f = front(s, side);
    if (!f) { s.frontUid[side] = 0; continue; }
    if (f.uid === s.frontUid[side]) continue;
    s.frontUid[side] = f.uid;
    if (f.summoned) { f.summoned = false; continue; }
    s.stats.refills[side]++;
    log(s, 'enterFront', { uid: f.uid, side });
    practice(s, 'rush', f);
    emit(s, 'enterFront', { unit: f });
    emit(s, 'sideRefill', { side, unit: f });
    if (side === 0 && useRelic(s, 'r_scroll', 3)) buff(s, f, 2, 0);
    heroPassive(s, side === 0 ? 'ownMove' : 'enemyRefill');
  }
}

function settleAllyDeathEffects(s: BattleState, u: Unit): void {
  if (s.v4) s.atomic++;
  emit(s, 'allyDeath', { unit: u });
  if (s.expedition && u.side === 0) s.allyDeaths = (s.allyDeaths ?? 0) + 1;
  const deaths = s.allyDeaths ?? s.grave[0].length;
  if (s.v4 && u.side === 0) {
    if (s.regionId === 2 && !s.trinketUses?.reg_moonport) {
      s.trinketUses ??= {};
      s.trinketUses.reg_moonport = 1;
      const curFront = front(s, 0);
      if (curFront && !curFront.obstacle) buff(s, curFront, 2, 2, { src: u.uid, why: 'region' });
    }
    if (!u.token && !u.obstacle && useRelic(s, 'r_soul_echo', 1)) {
      const passAtk = Math.max(1, Math.ceil(u.atk * 0.5));
      const fighters = line(s, 0).filter((x) => alive(x) && !x.obstacle);
      if (fighters.length) {
        buff(s, fighters[0], passAtk, 0);
        if (fighters.length > 1) buff(s, fighters[fighters.length - 1], passAtk, 0);
      }
    }
    if (hasT(s, 't_dead_symphony') && deaths > 0 && deaths % 2 === 0) {
      const foes = line(s, 1).filter(alive);
      if (foes.length) {
        castDamage(s, u, foes[0], 4, '亡者交响');
        if (foes.length > 1) castDamage(s, u, foes[foes.length - 1], 4, '亡者交响');
      }
      const cands = line(s, 0).filter((x) => alive(x) && !x.obstacle);
      const picked: Unit[] = [];
      const pool = cands.slice();
      while (picked.length < 2 && pool.length) {
        picked.push(pool.splice(Math.floor(rand(s) * pool.length), 1)[0]);
      }
      for (const a of picked) buff(s, a, 2, 1);
    }
  }
  if (u.side === 0 && hasR(s, 'r_pact') && deaths % 2 === 0 && useRelic(s, 'r_pact', 2)) {
    for (const a of line(s, 0)) if (!a.obstacle) buff(s, a, 1, 0);
  }
}

function resolveDeaths(s: BattleState): void {
  for (let guard = 0; guard < 20; guard++) {
    const dead: Unit[] = [];
    const rebirthed: Unit[] = [];
    const n = Math.max(s.lines[0].length, s.lines[1].length);
    for (let i = 0; i < n; i++) for (const side of [0, 1] as const) {
      const u = s.units[s.lines[side][i]];
      if (u && u.dead) {
        if (s.v4 && u.id === 'v4_revenant' && !u.uses.revived && !u.silenced && !u.sealed && !u.devouredInPrep) {
          u.uses.revived = 1;
          u.dead = false;
          u.hp = Math.min(u.maxHp, [1, 3, 6][u.lvl - 1]);
          log(s, 'rebirth', { uid: u.uid });
          rebirthed.push(u);
        } else if (u.rebirth && !u.silenced && !u.sealed && !u.devouredInPrep) {
          u.rebirth = false;
          u.dead = false;
          u.hp = 1;
          log(s, 'rebirth', { uid: u.uid });
        } else {
          dead.push(u);
        }
      }
    }
    for (const u of rebirthed) settleAllyDeathEffects(s, u);
    if (!dead.length) {
      if (rebirthed.length) continue;
      break;
    }
    for (const u of dead) {
      const L = line(s, u.side);
      const pos = L.indexOf(u);
      u.deadIdx = pos;
      u.survivingAhead = L.slice(0, pos).filter((x) => !x.dead).length;
      u.heirUid = L.slice(pos + 1).find((x) => !x.dead && !x.obstacle)?.uid;
      if (s.v4 && u.side === 0 && pos === 0) u.attackedWhileFront = false;
    }
    for (const u of dead) s.lines[u.side] = s.lines[u.side].filter((id) => id !== u.uid);
    let lastMech: Unit | null = null;
    for (const u of dead) {
      log(s, 'death', { uid: u.uid });
      if (s.v4 && u.id === 'v4_soul_guard1') {
        for (const a of line(s, 0)) {
          if (a.sealed) {
            a.sealed = false;
            log(s, 'unseal', { uid: a.uid });
          }
        }
      }
      if (!u.token && (!s.v4 || !u.obstacle)) s.grave[u.side].push({
        id: u.id, lvl: u.lvl, tier: CARDS[u.id].tier, ...(u.guard ? { guard: u.guard } : {}),
        ...(s.expedition ? { scale: u.scale, atkScale: u.atkScale } : {}),
      });
      if (u.side === 1 && CARDS[u.id].mechPart) {
        s.partsBroken = (s.partsBroken || 0) + 1;
        lastMech = u;
      }
      const rattles = (u.silenced || u.sealed)
        ? []
        : [CARDS[u.id], ...u.extra.map((id) => CARDS[id])].map((d) => d.on?.death).filter((h): h is Hook => !!h);
      if (rattles.length) {
        if (u.side === 0 && s.drill?.id === 'feast') practice(s, 'feast', line(s, 0).find(x => alive(x) && !x.obstacle));
        // 触发共鸣（零件 24）：持有者在场存活时亡语触发两次
        let times = line(s, u.side).some((x) => active(x) && CARDS[x.id].resonance) ? 2 : 1;
        if (u.side === 0 && useRelic(s, 'r_bonebell', 1)) times++;
        s.inDeathrattle = true;
        for (let k = 0; k < times; k++) {
          if (s.v4) s.atomic++;
          for (const h of rattles) h(s, u, {}, API);
          log(s, 'deathrattle', { uid: u.uid });
          emit(s, 'deathrattle', { unit: u });
          if (s.v4 && u.side === 0) {
            const heir = u.heirUid ? s.units[u.heirUid] : undefined;
            if (useTrinket(s, 't_blood_chalice', 1) && alive(heir) && !heir.obstacle) {
              addBlock(s, heir, 1);
            }
            if (useTrinket(s, 't_bone_urn', 4)) {
              const f = front(s, 0);
              if (alive(f) && !f.obstacle) buff(s, f, 1, 1);
              if (alive(heir) && !heir.obstacle && heir !== f) buff(s, heir, 1, 1);
            }
          }
          if (u.side === 0) heroPassive(s, 'ownMove');
        }
        s.inDeathrattle = false;
      }
      // 无召唤来源时由低阶老兵接续群生。先让原亡语和共鸣完整执行。
      if (s.packReserve && s.drill?.id === 'pack' && !s.drill.used && u.side === 0 && !u.obstacle &&
          s.roster?.[u.uid - 1] && u.lvl >= 2 && CARDS[u.id].tier <= 2 && freeSlots(s, 0) > 0 &&
          line(s, 0).some(x => active(x) && !x.obstacle)) {
        log(s, 'packReserve', { uid: u.uid });
        summon(s, 0, 'wolf1', 1, 'front', u);
      }
      settleAllyDeathEffects(s, u);
    }
    // 轮回之环：己方队首阵亡后，队尾单位立即轮转到 1 号位
    if (hasR(s, 'r_ouroboros') && dead.some((u) => u.side === 0 && u.deadIdx === 0) && s.lines[0].length >= 2) {
      const tailId = s.lines[0].pop()!;
      s.lines[0].unshift(tailId);
      log(s, 'move', { side: 0, why: 'ouroboros', uids: [tailId] });
    }
    // 第三幕多部位首领（机甲主宰）：击破 2 个部位后进入第二阶段 Prime 形态
    const primeId = s.v4 ? 'v4_mech_prime' : 'mech_prime';
    if (lastMech && !s.bossPhase && (s.partsBroken || 0) >= 2 && s.lines[1].length > 0 && CARDS[primeId]) {
      s.bossPhase = 2;
      log(s, 'phase2', { side: 1 });
      summon(s, 1, primeId, 1, 'front', null, s.primeScale ?? lastMech.scale, lastMech.atkScale);
      for (const e of line(s, 1)) if (e.id !== primeId) buff(s, e, 1, 1);
    }
    refreshFront(s);
  }
}

function checkEnd(s: BattleState): boolean {
  if (s.result) return true;
  const fighters = (side: Side) => line(s, side).filter((u) => !u.obstacle).length;
  if (s.expedition && s.banished?.length) {
    // 场上仅剩障碍物时也没有可交锋的队员。归队触发的补位与亡语先结算完。
    const back = s.banished.filter(b => !fighters(b.side) && alive(s.units[b.uid]));
    if (back.length) {
      const stay = s.banished.filter(b => !back.includes(b));
      s.banished = stay.length ? stay : undefined;
      for (const b of back) {
        s.lines[b.side].push(b.uid);
        log(s, 'unbanish', { uid: b.uid, side: b.side });
      }
      refreshFront(s);
      drain(s);
    }
  }
  const a = fighters(0), b = fighters(1);
  if (a && b && s.round < CFG.maxRounds) return false;
  s.result = !a && !b ? 'draw' : !b ? 'win' : !a ? 'lose' : 'draw';
  s.phase = 'end';
  log(s, 'end', { result: s.result });
  return true;
}

// ---------- 英雄 ----------
// 能量：开局 CFG.energyStart，每轮交锋后 +CFG.energyPerRound，上限 CFG.energyCap；被动每轮最多 +1。
// 奥义不花能量：独立充能条每轮交锋后 +1，满 CFG.ultCharge 可用，每场 1 次。
type PassiveKind = 'ownMove' | 'enemyRefill' | 'chargeFired';
const PASSIVE_KIND: Record<HeroId, PassiveKind> = { dispatcher: 'ownMove', pusher: 'enemyRefill', chrono: 'chargeFired' };
function heroPassive(s: BattleState, kind: PassiveKind): void {
  if (s.passiveUsed || s.round === 0 || s.heroActing || PASSIVE_KIND[s.hero] !== kind) return;
  s.passiveUsed = true;
  gainEnergy(s, 1, 'passive');
}
function gainEnergy(s: BattleState, n: number, why: string): void {
  const before = s.energy;
  s.energy = Math.min(relicCap(s), s.energy + n);
  if (s.energy !== before) log(s, 'energy', { n: s.energy - before, why });
}

export const HEROES: Record<HeroId, { name: string; verb: string; passive: string }> = {
  dispatcher: { name: '调度者', verb: '调度触发', passive: '调度：己方每发生一次补位或亡语，能量 +1（每轮最多 +1）' },
  pusher:     { name: '推阵者', verb: '推拉敌人', passive: '压迫：敌方每发生一次补位，能量 +1（每轮最多 +1）' },
  chrono:     { name: '时序者', verb: '推进 / 延后冷却', passive: '节拍：己方每释放一次蓄力技能，能量 +1（每轮最多 +1）' },
};

// pick：选目标的方式。ally1 / enemy1 / enemy2 / none
export const HERO_SKILLS: Record<string, HeroSkill> = {
  // 调度者
  order:   { hero: 'dispatcher', name: '号令', cost: 2, pick: 'ally1', text: '立即触发一名友军自身的一个触发技能（开战时 / 补位时 / 交锋后 / 亡语 / 战备结束时，按卡面；亡语不会令其阵亡）' },
  rotate:  { hero: 'dispatcher', name: '轮换', cost: 3, pick: 'none', text: '把 1 号位友军送到队尾并恢复血量，后排补位（触发补位时）' },
  rally:   { hero: 'dispatcher', name: '总动员', cost: 'ult', pick: 'none', text: '奥义（充能满后可用，每场 1 次）：己方全体从队首到队尾，各触发一次自身的触发技能（同号令），并各获得 1 层格挡' },
  redeploy:{ hero: 'dispatcher', name: '再部署', cost: 0, pick: 'none', pre: true, text: '整局技（每局 2 次）：本场己方的【战备结束时】和【开战时】效果各再触发一次' },
  // 推阵者
  hook:    { hero: 'pusher', name: '钩索', cost: 2, pick: 'enemy1', text: '把一名敌方后排单位拉到 1 号位（受援护拦截；巨型改为破甲 1）' },
  shove:   { hero: 'pusher', name: '震退', cost: 3, pick: 'none', text: '把敌方 1 号位击退到队尾（巨型改为破甲 1）' },
  hunt:    { hero: 'pusher', name: '围猎', cost: 'ult', pick: 'enemy1', text: '奥义（充能满后可用，每场 1 次）：把任意一名敌人拉到 1 号位（无视援护和稳固，可拉巨型），2 轮内受到的攻击伤害提高' },
  scout:   { hero: 'pusher', name: '侦察', cost: 0, pick: 'enemy2', pre: true, text: '整局技（每局 2 次）：第一轮之前交换两名敌人的位置' },
  // 时序者
  haste:   { hero: 'chrono', name: '加速', cost: 2, pick: 'ally1', text: '一名友军的蓄力 +2（蓄满立即释放）' },
  delay:   { hero: 'chrono', name: '迟滞', cost: 3, pick: 'enemy1', text: '一名敌人的蓄力 −2；若它没有蓄力技能，改为冰冻一轮（下一轮不能攻击；不能连续两轮冰冻同一目标，每个目标每场最多冰冻 2 次）' },
  timestop:{ hero: 'chrono', name: '时停', cost: 'ult', pick: 'none', text: '奥义（充能满后可用，每场 1 次）：下一轮敌方全体停摆：不攻击，蓄力不增长（不计入冰冻次数）' },
  rehearse:{ hero: 'chrono', name: '预演', cost: 0, pick: 'none', pre: true, text: '整局技（每局 2 次）：开战前己方全部蓄力 +1（跑团模式下无蓄力技能的友军改为获得 1 层格挡）' },
};

export function heroOptions(s: BattleState): HeroAction[] {
  if (s.result || (s.phase !== 'window' && s.phase !== 'setup')) return [];
  const L = line(s, 0), E = line(s, 1);
  const out: HeroAction[] = [];
  const can = (k: string) => s.energy >= (HERO_SKILLS[k].cost as number);
  const ultOk = () => !s.ultUsed && s.ultMeter >= CFG.ultCharge;
  // 整局技（CONTENT-DESIGN 9.4）在布阵阶段使用；开战后第 0 轮窗口没有可用技能
  if (s.phase === 'setup' || s.round === 0) {
    if (s.regroup <= 0) return out;
    const pre = s.phase === 'setup';
    if (pre && s.hero === 'dispatcher' && !s.redeploy && L.some((u) => active(u) && (CARDS[u.id].on?.prep || CARDS[u.id].on?.start))) out.push({ type: 'redeploy' });
    if (pre && s.hero === 'pusher') for (let i = 0; i < E.length; i++) for (let j = i + 1; j < E.length; j++)
      if (E[i].size === 1 && E[j].size === 1) out.push({ type: 'scout', a: E[i].uid, b: E[j].uid });
    if (pre && s.hero === 'chrono' && (L.some((u) => active(u) && CARDS[u.id].charge) || (s.runMode && L.some((u) => !u.obstacle)))) out.push({ type: 'rehearse' });
    return out;
  }
  if (s.hero === 'dispatcher') {
    if (can('order')) for (const u of L) if (triggerOf(u)) out.push({ type: 'order', a: u.uid });
    if (can('rotate') && L.length > 1 && L[0].size === 1 && !L[0].obstacle) out.push({ type: 'rotate' });
    if (ultOk()) out.push({ type: 'rally' });
  }
  if (s.hero === 'pusher') {
    if (can('hook')) for (let i = 1; i < E.length; i++) if (!E[i].obstacle) out.push({ type: 'hook', a: E[i].uid });
    if (can('shove') && E.length > 1 && !E[0].obstacle) out.push({ type: 'shove' });
    if (ultOk()) for (const u of E) out.push({ type: 'hunt', a: u.uid });
  }
  if (s.hero === 'chrono') {
    if (can('haste')) for (const u of L) if ((active(u) && CARDS[u.id].charge) || (hasB(s, 'c_hasteEmpower') && u.atk > 0 && !u.obstacle && !u.uses.empower)) out.push({ type: 'haste', a: u.uid });
    if (can('delay')) for (const u of E) if (active(u) && CARDS[u.id].charge ? u.charge > 0 : !u.obstacle && !u.stun && !u.thaw && u.frozen < CFG.freezeMax) out.push({ type: 'delay', a: u.uid });
    if (ultOk() && E.length) out.push({ type: 'timestop' });
  }
  return out;
}

export function heroAct(s: BattleState, act: HeroAction): boolean {
  if (s.result || (s.phase !== 'window' && s.phase !== 'setup')) return false;
  const legal = heroOptions(s).some((o) => o.type === act.type && (o.a ?? 0) === (act.a ?? 0) && (o.b ?? 0) === (act.b ?? 0));
  if (!legal) return false;
  const sk = HERO_SKILLS[act.type];
  s.heroActing = true;
  s.atomic++;
  if (sk.pre) s.regroup--;
  else if (sk.cost !== 'ult') s.energy -= sk.cost;
  if (sk.cost === 'ult') s.ultUsed = true;
  log(s, 'hero', { skill: act.type, a: act.a, b: act.b });
  const A = U(s, act.a)!, B = U(s, act.b)!;
  switch (act.type) {
    case 'order': fireTrigger(s, A); if (hasB(s, 'd_orderRage')) tempAtk(s, A, 0.5); break;
    case 'rotate': {
      const f = front(s, 0)!;
      s.lines[0].push(s.lines[0].shift()!);
      if (hasB(s, 'd_rotateHeal')) { heal(s, f, Math.max(3, Math.round(f.maxHp * 0.5))); addBlock(s, f, 1); }
      else heal(s, f, s.runMode ? Math.max(3, Math.round(f.maxHp * 0.25)) : 3);
      moved(s, 0, [f], 'rotate');
      break;
    }
    case 'rally':
      for (const u of line(s, 0)) { fireTrigger(s, u); if (!u.obstacle) addBlock(s, u, 1); if (hasB(s, 'd_rallyFury') && u.atk > 0) buff(s, u, pctAtk(u, 0.5), 0); }
      break;
    case 'redeploy': s.redeploy = true; log(s, 'redeploy'); break;
    case 'scout': {
      const L1 = s.lines[1], i = L1.indexOf(A.uid), j = L1.indexOf(B.uid);
      [L1[i], L1[j]] = [L1[j], L1[i]];
      s.frontUid[1] = L1[0];
      log(s, 'move', { side: 1, why: 'scout', uids: [A.uid, B.uid] });
      break;
    }
    case 'hook': { const t = redirect(s, A, 'pull'); pullToFront(s, t); if (hasB(s, 'p_hookExpose')) expose(s, t, 1, 1); break; }
    case 'shove': knockback(s, 1); if (hasB(s, 'p_shoveFreeze')) freeze(s, front(s, 1)); break;
    case 'hunt':
      if (idx(s, A) > 0) moveToFront(s, A, 'hunt');
      if (hasB(s, 'p_huntBehead')) { expose(s, A, 1, 3); freeze(s, A); }
      else { A.mark = CFG.huntRounds; log(s, 'mark', { uid: A.uid }); }
      break;
    case 'haste':
      addCharge(s, A, 2);
      if (hasB(s, 'c_hasteEmpower') && A.atk > 0 && !A.uses.empower) { A.uses.empower = 1; buff(s, A, pctAtk(A, 0.2), 0); }
      break;
    case 'delay':
      if (hasB(s, 'c_delayAll')) for (const x of line(s, 1)) if (x !== A && active(x) && CARDS[x.id].charge && x.charge > 0) { x.charge--; log(s, 'delay', { uid: x.uid }); }
      if (active(A) && CARDS[A.id].charge) { A.charge = Math.max(0, A.charge - 2); log(s, 'delay', { uid: A.uid }); }
      else { A.stun = 1; A.frozen++; log(s, 'stun', { uid: A.uid }); }
      break;
    case 'rehearse':
      for (const u of line(s, 0)) {
        if (active(u) && CARDS[u.id].charge) addCharge(s, u, 1);
        else if (s.runMode && !u.obstacle) addBlock(s, u, 1);
      }
      break;
    case 'timestop':
      s.halt = s.round + 1;
      for (const u of line(s, 1)) if (!u.obstacle) u.stun = 1;
      log(s, 'halt');
      if (hasB(s, 'c_stopCounter')) tempAtk(s, front(s, 0), 1);
      break;
  }
  s.stats.heroActions++;
  drain(s);
  resolveDeaths(s);
  s.heroActing = false;
  checkEnd(s);
  return true;
}

// ---------- 英雄分支（CONTENT-DESIGN 9.2）：效果按比例结算，跟得上各幕的数值 ----------
export interface Branch { hero: HeroId; skill: string; name: string; text: string }
export const BRANCHES: Record<string, Branch> = {
  d_orderRage:   { hero: 'dispatcher', skill: 'order',  name: '激昂号令', text: '被号令的友军本轮攻击 +50%' },
  d_rotateHeal:  { hero: 'dispatcher', skill: 'rotate', name: '轮换疗伤', text: '轮换改为回复 50% 最大血量（至少 3 点），并获得 1 层格挡' },
  d_rallyFury:   { hero: 'dispatcher', skill: 'rally',  name: '总动员·怒', text: '总动员时己方全体本场攻击 +50%' },
  p_hookExpose:  { hero: 'pusher', skill: 'hook',  name: '破绽钩索', text: '钩来的敌人本轮受到的攻击伤害 +100%' },
  p_shoveFreeze: { hero: 'pusher', skill: 'shove', name: '冰封震退', text: '震退后敌方新队首冰冻一轮' },
  p_huntBehead:  { hero: 'pusher', skill: 'hunt',  name: '斩首围猎', text: '围猎改为：受到的攻击伤害 +100%，持续 3 轮，并冰冻一轮' },
  c_delayAll:    { hero: 'chrono', skill: 'delay',    name: '群体迟滞', text: '迟滞时敌方全体蓄力额外 −1' },
  c_hasteEmpower:{ hero: 'chrono', skill: 'haste',    name: '激励加速', text: '加速可以选任何友军，目标本场攻击 +20%（每名友军每场 1 次；有蓄力技能的照常蓄力 +2）' },
  c_stopCounter: { hero: 'chrono', skill: 'timestop', name: '反击时停', text: '时停的那一轮，己方队首攻击 +100%' },
};
const hasB = (s: BattleState, k: string): boolean => s.branches.includes(k);
const pctAtk = (u: Unit, r: number): number => Math.max(1, Math.round(u.atk * r));
function tempAtk(s: BattleState, u: Unit | undefined, r: number): void {
  if (!alive(u) || u.atk <= 0) return;
  const n = pctAtk(u, r);
  u.atk += n; u.tmpAtk += n;
  log(s, 'buff', { uid: u.uid, atk: n, hp: 0 });
}
function expose(s: BattleState, u: Unit, pct: number, rounds: number): void {
  if (!alive(u)) return;
  u.vuln = Math.max(u.vulnRounds ? u.vuln : 0, pct);
  u.vulnRounds = Math.max(u.vulnRounds, rounds);
  log(s, 'vuln', { uid: u.uid, pct });
}

// 调度者：单位自身可被"号令"触发的技能（按卡面顺序取第一个）
const TRIG = ['start', 'enterFront', 'afterClash', 'death', 'prep'] as const;
export function triggerOf(u: Unit): { d: CardDef; k: (typeof TRIG)[number] } | null {
  if (u.silenced) return null;
  for (const d of [CARDS[u.id], ...u.extra.map((id) => CARDS[id])]) for (const k of TRIG) if (d.on?.[k]) return { d, k };
  return null;
}
function fireTrigger(s: BattleState, u: Unit): void {
  const tg = triggerOf(u);
  if (!tg || !active(u)) return;
  log(s, 'order', { uid: u.uid, kind: tg.k });
  const h = tg.d.on![tg.k]!;
  if (tg.k === 'death') {
    // 亡语不令其阵亡；"后邻"按当前位置的后一格
    u.deadIdx = idx(s, u) + 1;
    const times = line(s, u.side).some((x) => active(x) && CARDS[x.id].resonance) ? 2 : 1;
    s.inDeathrattle = true;
    for (let k = 0; k < times; k++) { h(s, u, {}, API); log(s, 'deathrattle', { uid: u.uid }); emit(s, 'deathrattle', { unit: u }); }
    s.inDeathrattle = false;
  } else h(s, u, { unit: u }, API);
}

// 蓄力：增加计数，满了就释放并重置（零件 25）
function addCharge(s: BattleState, u: Unit, n: number): void {
  const d = CARDS[u.id];
  if (!active(u) || !d.charge) return;
  if (u.side === 1 && n > 0 && s.halt === s.round) return; // 时停：敌方蓄力不增长
  u.charge = Math.max(0, u.charge + n);
  const rawNeed = d.charge(u);
  const need = s.v4 && u.side === 0 && hasT(s, 't_pharaoh_scepter') ? Math.max(2, rawNeed - 1) : rawNeed;
  if (!s.v4) {
    if (u.charge >= need) {
      u.charge = 0;
      d.fire!(s, u, API);
      if (u.side === 0) heroPassive(s, 'chargeFired');
    }
    return;
  }
  s.chargeDepth = (s.chargeDepth || 0) + 1;
  if (s.chargeDepth <= 10) {
    while (active(u) && u.charge >= need) {
      u.charge -= need;
      s.atomic++;
      d.fire!(s, u, API);
      if (u.side === 0 && useRelic(s, 'r_sundial', 1)) u.charge += 1;
      emit(s, 'chargeFired', { unit: u });
      if (u.side === 0) heroPassive(s, 'chargeFired');
    }
  }
  s.chargeDepth--;
}

// ---------- 流程 ----------
export function startBattle(s: BattleState): BattleState {
  s.frontUid = [s.lines[0][0] || 0, s.lines[1][0] || 0];
  s.phase = 'start';
  if (s.v4) s.departEmpty = freeSlots(s, 0) > 0;
  log(s, 'start');
  // 精英词缀开战前生效：沉默者、不死（V4 放逐者后移至开战结算之后）
  if (s.affixes?.length) {
    if (hasAffix(s, 'undying')) {
      for (const e of line(s, 1)) if (!e.obstacle) e.rebirth = true;
    }
    if (hasAffix(s, 'silencer')) {
      const L0 = targetSlots(s, 0);
      const tgt = L0[1] || L0[0];
      if (tgt) silence(s, tgt);
    }
    if (!s.v4 && hasAffix(s, 'banisher') && s.lines[0].length >= 2) {
      const tailId = s.lines[0].pop()!;
      s.banished ??= [];
      s.banished.push({ uid: tailId, side: 0, returnRound: 2 });
      log(s, 'banish', { uid: tailId, rounds: 2 });
    }
  }
  // V4 噬魂双卫：镇魂首卫在场时封印玩家起始第 2 受击格（独立于沉默状态）
  if (s.v4 && line(s, 1).some((e) => alive(e) && e.id === 'v4_soul_guard1')) {
    const sealTgt = targetSlots(s, 0)[1];
    if (sealTgt && !sealTgt.sealed) {
      sealTgt.sealed = true;
      log(s, 'seal', { uid: sealTgt.uid });
    }
  }
  s.atomic++;
  emit(s, 'prep', {}); // 战备结束时（吞噬等）
  drain(s);
  resolveDeaths(s);
  if (s.redeploy) { s.atomic++; emit(s, 'prep', {}, 0); drain(s); resolveDeaths(s); } // 再部署

  if (s.v4) {
    // V4 战区地形与饰品开战前置增益
    const allies0 = line(s, 0);
    if (s.regionId === 0 && allies0[0]) addBlock(s, allies0[0], 1, { src: allies0[0].uid, why: 'region' });
    if (s.regionId === 3) {
      if (s.departEmpty) {
        for (const a of allies0) if (!a.token && !a.obstacle) buff(s, a, 1, 2, { src: a.uid, why: 'region' });
      } else {
        const tailFormal = allies0.filter((a) => !a.token && !a.obstacle).at(-1);
        if (tailFormal) buff(s, tailFormal, 3, 0, { src: tailFormal.uid, why: 'region' });
      }
    }
    for (const a of allies0) {
      if (a.paladinBlock) addBlock(s, a, 1);
    }
    if (hasT(s, 't_iron_wall')) {
      for (const a of allies0) if (!a.obstacle) buff(s, a, 0, 3);
      if (allies0[0]) addBlock(s, allies0[0], 1);
    }
    if (hasT(s, 't_royal_writ') && allies0[0]) addBlock(s, allies0[0], 1);
    if (hasT(s, 't_abacus') && allies0[0]) {
      const sh = Math.min(4, effGold(s));
      if (sh > 0) addShield(s, allies0[0], sh);
    }
    if (hasR(s, 'r_sand_scale') && allies0[0]) {
      const sh = Math.min(3, Math.floor(effGold(s) / 2)) * 3;
      if (sh > 0) addShield(s, allies0[0], sh);
    }
    if (hasT(s, 't_dragon_flint') && allies0[0] && !allies0[0].obstacle) {
      buff(s, allies0[0], 1, 2);
      injure(s, allies0[0], 1, null, 'sacrifice', true);
    }
    // 开战子阶段 A：增益 / 护盾 / 格挡 / 召唤
    s.atomic++;
    emit(s, 'start', {}, null, (d) => d.startPhase !== 'dispel');
    drain(s);
    resolveDeaths(s);
    // 饰品开战召唤与全队充能（置于随从开战之后、驱散拉拽之前）
    if (hasT(s, 't_siren_casket') || hasT(s, 't_dragon_casket') || hasT(s, 't_raven_casket')) {
      for (let i = 0; i < 2; i++) summon(s, 0, 'v4_wisp', 1, 'front', null);
      drain(s);
      resolveDeaths(s);
    }
    if (hasT(s, 't_pharaoh_scepter')) {
      for (const a of line(s, 0)) if (CARDS[a.id].charge) addCharge(s, a, 1);
      drain(s);
      resolveDeaths(s);
    }
    // 开战子阶段 B：驱散 / 破稳 / 拉拽 / 推击
    s.atomic++;
    emit(s, 'start', {}, null, (d) => d.startPhase === 'dispel');
  } else {
    s.atomic++;
    emit(s, 'start', {});
    if (s.redeploy) { drain(s); resolveDeaths(s); s.atomic++; emit(s, 'start', {}, 0); }
  }

  if (s.relics?.length) {
    const allies = line(s, 0);
    if (hasR(s, 'r_vanguard') && allies[0] && !allies[0].obstacle) buff(s, allies[0], 2, 0);
    if (hasR(s, 'r_rearguard') && allies.length) {
      const tail = allies[allies.length - 1];
      if (!tail.obstacle) { addBlock(s, tail, 1); tail.armor += 1; }
    }
    if (hasR(s, 'r_ring')) for (const a of allies) if (!a.obstacle) a.armor += 1;
    if (hasR(s, 'r_drum')) for (const a of allies) if (a.hp > 1) { a.hp--; a.maxHp = Math.max(1, a.maxHp - 1); }
    if (hasR(s, 'r_ouroboros')) for (const a of allies) {
      a.maxHp = Math.max(1, Math.round(a.maxHp * 0.75));
      a.hp = Math.min(a.hp, a.maxHp);
    }
    if (hasR(s, 'r_frostht')) {
      const frzTgt = s.v4 ? line(s, 1).find((x) => alive(x) && !x.obstacle) : front(s, 1);
      freeze(s, frzTgt);
    }
  }
  drain(s);
  resolveDeaths(s);
  if (s.v4 && hasAffix(s, 'banisher') && s.lines[0].length >= 2) {
    const tailId = s.lines[0].pop()!;
    s.banished ??= [];
    s.banished.push({ uid: tailId, side: 0, returnRound: 2 });
    log(s, 'banish', { uid: tailId, rounds: 2 });
    refreshFront(s);
  }
  if (s.expedition) drain(s);
  if (!checkEnd(s)) s.phase = 'window';
  return s;
}

interface Plan { att: Unit; side: Side; targets: Unit[] }

function intercept(s: BattleState, f: Unit, attack: number, hits = 1): Unit {
  if (front(s, f.side) !== f) return f;
  let dmg = 0;
  if (s.v4 && hits > 1) {
    const unblocked = Math.max(0, hits - f.block);
    dmg = unblocked * Math.max(0, attack - f.armor);
  } else {
    dmg = f.block > 0 ? 0 : Math.max(0, attack - f.armor);
  }
  if (dmg < f.hp + f.shield) return f;
  const ins = line(s, f.side).find((x) => active(x) && x !== f && x.size === 1 && CARDS[x.id].insert?.(s, x));
  if (!ins) return f;
  log(s, 'insert', { uid: ins.uid, saved: f.uid });
  moveToFront(s, ins, s.v4 ? 'intercept' : 'insert');
  CARDS[ins.id].onInsert?.(s, ins, {}, API);
  return ins;
}

function clash(s: BattleState): void {
  if (s.v4) {
    // V4 插队前置（在拍攻击快照前执行，且识别敌方连击总伤害）
    const pFront = front(s, 0);
    const eFighter = line(s, 1).find((u) => alive(u) && !u.obstacle);
    if (pFront && eFighter && !eFighter.stun) {
      const eAtk = effAtk(s, eFighter);
      if (eAtk > 0) intercept(s, pFront, eAtk, 1 + (eFighter.combo || 0));
    }
  }
  const A = front(s, 0), B = front(s, 1);
  if (!A || !B) return;
  // 同步快照（安全锁 1）
  const snapAtk: Record<number, number> = { [A.uid]: effAtk(s, A), [B.uid]: effAtk(s, B) };
  const plans: Plan[] = [];
  const makeTargets = (att: Unit, side: Side): Unit[] => {
    const targetsSide = foe(side);
    if (att.size > 1) {
      if (s.expedition) return s.v4 ? [...new Set(targetSlots(s, targetsSide).slice(0, att.size))] : targetSlots(s, targetsSide).slice(0, att.size);
      const ts: Unit[] = [];
      let slots = 0;
      for (const v of line(s, targetsSide)) { if (slots >= att.size) break; ts.push(v); slots += v.size; }
      return ts;
    }
    if (active(att) && CARDS[att.id].cleave) {
      return s.v4 ? [...new Set(targetSlots(s, targetsSide).slice(0, 2))] : targetSlots(s, targetsSide).slice(0, 2);
    }
    if (side === 1 && hasR(s, 'r_twincrown') && s.lines[0].length >= 2) {
      const pick = (s.twinToggle || 0) % 2;
      s.twinToggle = (s.twinToggle || 0) + 1;
      return [targetSlots(s, 0)[pick] || front(s, 0)!];
    }
    return [front(s, targetsSide)!];
  };

  for (const [first, side] of [[A, 0], [B, 1]] as const) {
    let att: Unit | undefined = first;
    if (att.obstacle) {
      att = s.v4 ? line(s, side).find((u) => alive(u) && !u.obstacle) : line(s, side)[1];
      if (!att || att.obstacle) continue;
      snapAtk[att.uid] = effAtk(s, att);
    }
    if (att.stun) { log(s, 'stunned', { uid: att.uid }); continue; }
    const aVal = snapAtk[att.uid];
    if (aVal <= 0) continue;
    plans.push({ att, side, targets: makeTargets(att, side) });
    // 双王冠：己方 1、2 号位都参与常规交锋
    const joint = !s.expedition || !s.crown || (s.crown === 'alternate'
      ? s.round % 2 === 1 : s.round <= (s.crown === 'twice' ? 2 : 1));
    if (joint && side === 0 && hasR(s, 'r_twincrown') && att === first && att.size === 1) {
      const second = line(s, 0)[1];
      if (second && !second.obstacle && !second.stun && second.size === 1) {
        const sVal = effAtk(s, second);
        if (sVal > 0) {
          snapAtk[second.uid] = sVal;
          plans.push({ att: second, side: 0, targets: makeTargets(second, 0) });
        }
      }
    }
  }
  // 插队（R4）：队首将受致命一击时，插队者顶上并承受这一击（非 V4 保持原快照后插队）
  if (!s.v4) {
    for (const p of plans) {
      const tside = foe(p.side);
      const f = front(s, tside);
      if (!f || !p.targets.includes(f)) continue;
      const ins = intercept(s, f, snapAtk[p.att.uid]);
      if (ins === f) continue;
      if (s.expedition) p.targets[p.targets.indexOf(f)] = ins;
      else p.targets = p.targets.map((t) => (t === f ? ins : t));
    }
  }
  for (const p of plans) {
    s.atomic++;
    p.att.clashedRound = s.round;
    if (s.v4 && p.side === 0 && s.lines[0][0] === p.att.uid) p.att.attackedWhileFront = true;
    log(s, 'attack', { src: p.att.uid, uids: p.targets.map((t) => t.uid), label: 'clash' });
    const cRatio = active(p.att) && CARDS[p.att.id].cleaveRatio ? CARDS[p.att.id].cleaveRatio![p.att.lvl - 1] : undefined;
    // 巨型横扫与阿克兰顺劈比例结算
    p.targets.forEach((t, k) => attackHit(
      s, p.att, t,
      k && cRatio !== undefined
        ? Math.ceil(snapAtk[p.att.uid] * cRatio)
        : k && p.att.size > 1
          ? Math.floor(snapAtk[p.att.uid] * CFG.sweepRatio)
          : snapAtk[p.att.uid],
      { shatter: !p.att.silenced && !p.att.sealed && CARDS[p.att.id].shatter, label: 'clash' },
    ));
    emit(s, 'clashAttack', { unit: p.att, target: p.targets[0] });
    // V4 大饰品【并肩战旗】：前 3 轮我方常规交锋者完成普攻后，身后首名非障碍友军立即协同普攻
    if (s.v4 && p.side === 0 && s.round <= 3 && hasT(s, 't_shoulder_banner')) {
      const L0 = line(s, 0);
      const pos = L0.indexOf(p.att);
      const follower = pos >= 0 ? L0.slice(pos + 1).find((x) => alive(x) && !x.obstacle && !x.stun) : undefined;
      if (follower) extraAttack(s, follower, () => front(s, 1), { label: 'assist' });
    }
  }
  // 连击
  for (const p of plans) {
    const n = p.att.combo;
    if (!n) continue;
    p.att.combo = 0;
    for (let i = 0; i < n; i++) extraAttack(s, p.att, () => front(s, foe(p.side)), { label: 'combo' });
  }
}

export function advance(s: BattleState, beforeAttack?: (s: BattleState) => void): BattleState {
  if (s.result || s.phase !== 'window') return s;
  // 扩展规则会在攻击前直接造成死亡，先清空后续亡语，再拍交锋快照。
  // 旧版沿用既有日志时序，原型对照测试依赖该顺序。
  const settle = () => {
    resolveDeaths(s);
    if (beforeAttack) drain(s);
  };
  s.round++;
  s.passiveUsed = false;
  s.phase = 'round';
  log(s, 'round');
  // ① 攻击前
  const fronts = [s.lines[0][0], s.lines[1][0]];
  s.atomic++;
  beforeAttack?.(s);
  emit(s, 'beforeAttack', {});
  drain(s);
  settle();
  if (checkEnd(s)) return s;
  // R1：V4 仅当敌方攻击前击杀了我方队首才作废本轮普攻；旧版任一队首阵亡均作废
  const voided = s.v4 ? !!s.units[fronts[0]]?.dead : fronts.some((id) => s.units[id].dead);
  if (!voided) { s.inClash = true; clash(s); drain(s); settle(); s.inClash = false; }
  else log(s, 'void');
  // 冰冻只持续一轮；解冻后 CFG.thaw 轮内不能再被冰冻
  for (const side of [0, 1] as const) for (const u of line(s, side)) {
    if (u.stun) { u.stun--; if (!u.stun) u.thaw = CFG.thaw + 1; }
    if (u.thaw) u.thaw--;
    if (u.mark) u.mark--;
    if (u.vulnRounds) u.vulnRounds--;
    if (u.flawRounds) u.flawRounds--;
    if (u.tmpAtk) { u.atk -= u.tmpAtk; u.tmpAtk = 0; }
  }
  if (checkEnd(s)) return s;
  // ⑥ 交锋后：疲劳 → 灼烧 → 自动触发器 → 疾令者/放逐归队 → 英雄
  const fatigueStart = CFG.fatigueStart + (hasR(s, 'r_lantern') ? 3 : 0);
  if (s.round >= fatigueStart) {
    const n = s.round - fatigueStart + 1;
    log(s, 'fatigue', { n });
    for (const side of [0, 1] as const) for (const u of line(s, side)) injure(s, u, n, null, 'fatigue');
    settle();
    if (checkEnd(s)) return s;
  }
  let anyBurn = false;
  for (const side of [0, 1] as const) for (const u of line(s, side)) {
    if (u.burn && u.burn > 0) {
      anyBurn = true;
      injure(s, u, u.burn, null, 'burn');
    }
  }
  if (anyBurn) {
    settle();
    if (checkEnd(s)) return s;
  }
  s.atomic++;
  emit(s, 'afterClash', {});
  if (hasAffix(s, 'haster')) {
    for (const e of line(s, 1)) if (active(e) && CARDS[e.id].charge) addCharge(s, e, 1);
  }
  drain(s);
  settle();
  // V4 前哨兽卵轮末自动破壳
  if (s.v4) {
    let hatched = false;
    for (const u of line(s, 0)) {
      if (u.id === 'v4_egg' && alive(u) && !u.silenced && !u.sealed) {
        u.dead = true;
        hatched = true;
      }
    }
    if (hatched) {
      settle();
      if (checkEnd(s)) return s;
    }
  }
  if (s.banished?.length) {
    const stay: NonNullable<BattleState['banished']> = [];
    for (const b of s.banished) {
      if (s.round >= b.returnRound) {
        if (s.v4 && alive(s.units[b.uid])) {
          const need = s.units[b.uid].size;
          while (used(s, b.side) + need > cap(s, b.side)) {
            const evict = line(s, b.side).filter((x) => x.token && !x.obstacle).at(-1);
            if (!evict) break;
            s.lines[b.side] = s.lines[b.side].filter((id) => id !== evict.uid);
            evict.dead = true;
          }
        }
        s.lines[b.side].push(b.uid);
        log(s, 'unbanish', { uid: b.uid, side: b.side });
      } else stay.push(b);
    }
    s.banished = stay.length ? stay : undefined;
    refreshFront(s);
    if (s.expedition) drain(s);
  }
  if (checkEnd(s)) return s;
  gainEnergy(s, CFG.energyPerRound, 'round');
  if (!s.ultUsed && s.ultMeter < CFG.ultCharge) s.ultMeter++;
  s.phase = 'window';
  return s;
}

/** 不用英雄，直接打到结束 */
export function runToEnd(s: BattleState): BattleState {
  if (s.phase === 'setup') startBattle(s);
  while (!s.result) advance(s);
  return s;
}

// ---------- 给卡牌用的接口 ----------
export const API = {
  line, targetSlots, front, idx, lv3, useOnce, addBlock, addShield, addBurn, wound, silence, clearShield, clearBlock, buff, heal,
  castDamage, extraAttack, physicalBurst, intercept, effAtk, effGold, swapUnits, knockback, pullToFront, redirect, rand, addCharge,
  summon, summonAt, devour, devourV4, revive, freeSlots, injure, freeze, cap, isFull, def, log,
  back: backUnit,
  ahead: aheadUnit,
  behind: (s: BattleState, u: Unit): Unit[] => { const L = line(s, u.side); return L.slice(L.indexOf(u) + 1); },
  enemyFront: (s: BattleState, u: Unit): Unit | undefined => front(s, foe(u.side)),
  enemyTail: (s: BattleState, u: Unit): Unit | undefined => { const L = line(s, foe(u.side)); return L[L.length - 1]; },
  allies: (s: BattleState, u: Unit): Unit[] => line(s, u.side),
  isAlly: (a: Unit | undefined, b: Unit | undefined): boolean => !!a && !!b && a.side === b.side,
};

// 独立试玩规则复用正式引擎的同步伤害、补位和先进先出结算，不替换 v2 技能表。
export const intervention = {
  moveToFront, moved, attackHit, refreshFront, intercept,
  resolve(s: BattleState, action: () => void) {
    s.atomic++;
    action();
    drain(s);
    resolveDeaths(s);
    drain(s);
    checkEnd(s);
  },
};
