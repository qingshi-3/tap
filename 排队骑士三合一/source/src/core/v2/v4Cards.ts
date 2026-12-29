// V4.0 第二轮定案卡池：84 张玩家单位（6 大流派 × 12 张 2/3/3/2/2 + 精锐中立 12 张 2/4/3/3/0）
// + 5 种专属衍生物 + 三幕定案首领（狼拳 v_keeper、沙豹与碑、噬魂双卫、机甲主宰）。
// 所有单位绑定独立无冲突精灵（manifest.json），并通过 v4: true, runOnly: true 与旧版 POOL / RUN_POOL 物理隔离。
import type { Api, BattleState, CardDef, Lvl, Payload, Side, Unit } from './types';

const me = (u: Unit, p: Payload): boolean => p.unit === u;
const opp = (u: Unit): Side => (1 - u.side) as Side;
const ally = (u: Unit, p: Payload): boolean => !!p.unit && p.unit !== u && p.unit.side === u.side;
const byLvl = <T>(u: Unit, vals: [T, T, T]): T => vals[u.lvl - 1];

function recordGrowth(s: BattleState, u: Unit, atk: number, hp: number, key: string, maxPerNode = 1): boolean {
  if (u.side !== 0 || !u.rosterUid) return false;
  const lockKey = `perm_${key}_${u.rosterUid}`;
  const used = u.uses[lockKey] || 0;
  if (used >= maxPerNode) return false;
  u.uses[lockKey] = used + 1;
  s.nodeGrowth ??= {};
  const cur = (s.nodeGrowth[u.rosterUid] ??= { atk: 0, hp: 0 });
  cur.atk += atk;
  cur.hp += hp;
  return true;
}

function recordTargetGrowth(
  s: BattleState,
  mentor: Unit,
  target: Unit | undefined,
  atk: number,
  hp: number,
  key: string,
  maxPerNode = 1,
): boolean {
  if (mentor.side !== 0 || !target || target.side !== 0 || !target.rosterUid || target.token || target.obstacle)
    return false;
  const lockKey = `mentor_${key}`;
  const used = mentor.uses[lockKey] || 0;
  if (used >= maxPerNode) return false;
  mentor.uses[lockKey] = used + 1;
  s.nodeGrowth ??= {};
  const cur = (s.nodeGrowth[target.rosterUid] ??= { atk: 0, hp: 0 });
  cur.atk += atk;
  cur.hp += hp;
  return true;
}

function recordWolfGrowth(s: BattleState, u: Unit, atk: number, hp: number, source: 'voice' | 'fenrir'): void {
  if (u.side !== 0) return;
  s.nodeWolfGrowth ??= { atk: 0, hp: 0 };
  if (s.nodeWolfGrowth[source]) return;
  s.nodeWolfGrowth[source] = true;
  s.nodeWolfGrowth.atk += atk;
  s.nodeWolfGrowth.hp += hp;
}

function frontNonObstacleEnemies(s: BattleState, u: Unit, count: number, A: Api): Unit[] {
  return A.line(s, opp(u))
    .filter((x) => !x.dead && !x.obstacle)
    .slice(0, count);
}

function frontDistinctSlots(s: BattleState, side: Side, count: number, A: Api): Unit[] {
  const out: Unit[] = [];
  for (const x of A.targetSlots(s, side).slice(0, count)) {
    if (!x.dead && !out.includes(x)) out.push(x);
  }
  return out;
}

function frontEnds(s: BattleState, side: Side, all: boolean, A: Api): Unit[] {
  const live = A.line(s, side).filter((x) => !x.dead);
  if (!live.length) return [];
  if (all || live.length === 1) return live;
  return [live[0], live[live.length - 1]];
}

export function registerV4Catalog(register: (def: CardDef) => CardDef): void {
  const v4 = (def: Omit<CardDef, 'runOnly' | 'v4'>): CardDef =>
    register({ ...def, runOnly: true, v4: true });

  // ================= 5 种 V4 专属衍生物 =================
  v4({
    id: 'v4_wolf', name: '霜狼', faction: 'token', tier: 0, role: '衍生物', pos: 'front',
    atk: 2, hp: 1, art: 'f_wolf',
    text: '霜境衍生物（基础 2/1，自动享受本局霜狼常驻加成）', lv3: '—',
  });
  v4({
    id: 'v4_shade', name: '暗影', faction: 'token', tier: 0, role: '衍生物', pos: 'front',
    atk: 1, hp: 1, art: 'a_shade',
    text: '深渊衍生物（1/1）', lv3: '—',
  });
  v4({
    id: 'v4_drakelet', name: '熔岩幼龙', faction: 'token', tier: 0, role: '衍生物', pos: 'front',
    atk: 2, hp: 2, art: 't_drakelet',
    text: '熔岩衍生物（攻血依召唤源而定）', lv3: '—',
  });
  v4({
    id: 'v4_wisp', name: '潮汐灵', faction: 'token', tier: 0, role: '衍生物', pos: 'front',
    atk: 2, hp: 1, art: 't_wisp',
    text: '潮汐匣衍生物（2/1）', lv3: '—',
  });
  v4({
    id: 'v4_stake', name: '铁盾桩', faction: 'token', tier: 0, role: '掩体', pos: 'front',
    atk: 0, hp: 4, obstacle: true, art: 'f_gravity',
    text: '0 容量障碍掩体，替身后友军承接队首攻击', lv3: '—',
  });

  // ================= 1. 霜境（12 张 · 2 / 3 / 3 / 2 / 2） =================
  v4({
    id: 'v4_snowchaser', name: '雪原追猎者', faction: 'frost', tier: 1, role: '铺狼·溢出', pos: 'back',
    atk: 2, hp: 3, art: 'f_snowchaser',
    text: '开战：在队首召唤 1 只【霜狼】（2★ 使其 +1/+1）。',
    lv3: '召唤 2 只【霜狼】且各 +1/+1',
    lvlText: (l: Lvl) =>
      l === 1 ? '开战：在队首召唤 1 只【霜狼】。'
      : l === 2 ? '开战：在队首召唤 1 只【霜狼】并使其 +1/+1。'
      : '开战：在队首召唤 2 只【霜狼】且各 +1/+1。',
    on: {
      start(s, u, _p, A) {
        const count = u.lvl >= 3 ? 2 : 1;
        const bonus = u.lvl >= 2 ? { atk: 1, hp: 1 } : undefined;
        for (let i = 0; i < count; i++) A.summon(s, u.side, 'v4_wolf', 1, 'front', u, undefined, undefined, undefined, bonus);
      },
    },
  });

  v4({
    id: 'v4_beetle', name: '冰晶甲虫', faction: 'frost', tier: 1, role: '反冻·成长', pos: 'front',
    atk: 1, hp: 6, art: 'f_beetle',
    text: '受击时【冰冻】攻击者（限 1/2/3 次）；当战冰冻过则战后永久 +1/+1（2★ +1/+2）。',
    lv3: '受击冰冻限 3 次，战后永久 +2/+2',
    lvlText: (l: Lvl) => `受击时【冰冻】攻击者（限 ${l} 次）；当战冰冻过则战后永久 +${l === 3 ? 2 : 1}/+${l === 1 ? 1 : 2}。`,
    on: {
      hit(s, u, p, A) {
        if (!me(u, p) || !p.src) return;
        if ((u.uses.frz || 0) < u.lvl && A.freeze(s, p.src, u)) {
          u.uses.frz = (u.uses.frz || 0) + 1;
          recordGrowth(s, u, u.lvl === 3 ? 2 : 1, u.lvl === 1 ? 1 : 2, 'beetle', 1);
        }
      },
    },
  });

  v4({
    id: 'v4_voice', name: '风之声', faction: 'frost', tier: 2, role: '养狼导师', pos: 'back',
    atk: 2, hp: 4, art: 'f_voice',
    text: '友方【霜狼】交锋后，本局【霜狼】永久 +1/+1（2★ +2/+1，每节点限 1 次）。',
    lv3: '本局【霜狼】永久 +2/+2（每节点限 1 次）',
    lvlText: (l: Lvl) => `友方【霜狼】交锋后，本局【霜狼】永久 +${l >= 2 ? 2 : 1}/+${l === 3 ? 2 : 1}（每节点限 1 次）。`,
    on: {
      clashAttack(s, u, p, A) {
        if (A.isAlly(u, p.unit) && p.unit?.id === 'v4_wolf') {
          recordWolfGrowth(s, u, u.lvl >= 2 ? 2 : 1, u.lvl === 3 ? 2 : 1, 'voice');
        }
      },
    },
  });

  v4({
    id: 'v4_sentinel', name: '冰角哨兽', faction: 'frost', tier: 2, role: '极简胚子', pos: 'mid',
    atk: 3, hp: 4, art: 'v_sentinel',
    text: '友方非障碍衍生物登场时追击敌首（限 1/2/3 次）。',
    lv3: '每场限 3 次',
    lvlText: (l: Lvl) => `友方非障碍衍生物登场时追击敌首（限 ${l} 次）。`,
    on: {
      summoned(s, u, p, A) {
        const t = p.unit;
        if (!t || t.side !== u.side || !t.token || t.obstacle || u.stun) return;
        if (A.useOnce(u, 'sentinel', u.lvl)) {
          A.extraAttack(s, u, () => A.enemyFront(s, u), { label: '猛扑' });
        }
      },
    },
  });

  v4({
    id: 'v4_waterbear', name: '冰原水熊', faction: 'frost', tier: 2, role: '极简胚子', pos: 'front',
    atk: 3, hp: 5, art: 'v_bear',
    text: '交锋命中时【冰冻】目标（限 1/2/3 次）。',
    lv3: '每场限 3 次',
    lvlText: (l: Lvl) => `交锋命中时【冰冻】目标（限 ${l} 次）。`,
    on: {
      clashAttack(s, u, p, A) {
        if (me(u, p) && p.target && (u.uses.bearFrz || 0) < u.lvl && A.freeze(s, p.target, u)) {
          u.uses.bearFrz = (u.uses.bearFrz || 0) + 1;
        }
      },
    },
  });

  v4({
    id: 'v4_fenrir', name: '芬里尔战主', faction: 'frost', tier: 3, role: '亡语养狼', pos: 'front',
    atk: 2, hp: 3, art: 'f_fenrir',
    text: '亡语：原位召 1 只带格挡的【霜狼】，本局【霜狼】永久 +1/+0（2★ +1/+1，每节点限 1 次）。',
    lv3: '本局【霜狼】永久 +2/+2（每节点限 1 次）',
    lvlText: (l: Lvl) => `亡语：原位召 1 只带格挡的【霜狼】，本局【霜狼】永久 +${l === 3 ? 2 : 1}/+${l === 1 ? 0 : l === 2 ? 1 : 2}（每节点限 1 次）。`,
    on: {
      death(s, u, _p, A) {
        recordWolfGrowth(s, u, u.lvl === 3 ? 2 : 1, u.lvl === 1 ? 0 : u.lvl === 2 ? 1 : 2, 'fenrir');
        const wolf = A.summonAt(s, u.side, 'v4_wolf', u.survivingAhead ?? u.deadIdx ?? 0, u, { block: 1 });
        if (wolf && wolf.block < 1) A.addBlock(s, wolf, 1);
      },
    },
  });

  v4({
    id: 'v4_drake', name: '霜龙', faction: 'frost', tier: 3, role: '蓄力冰炮', pos: 'mid',
    atk: 3, hp: 4, art: 'f_drake',
    initCharge: () => 2,
    charge: () => 3,
    text: '交锋后【蓄力】+1（开战自带 2 点）；蓄满 3 时冰冻最前非障碍敌并施法 3/5/8 点。',
    lv3: '蓄满施法 8 点',
    lvlText: (l: Lvl) => `交锋后【蓄力】+1（开战自带 2 点）；蓄满 3 时冰冻最前非障碍敌并施法 ${[3, 5, 8][l - 1]} 点。`,
    fire(s, u, A) {
      const tgt = frontNonObstacleEnemies(s, u, 1, A)[0];
      if (!tgt) return;
      A.freeze(s, tgt, u);
      A.castDamage(s, u, tgt, byLvl(u, [3, 5, 8]), '寒息');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_bonechill', name: '刺骨冰墙', faction: 'frost', tier: 3, role: '反冻冰障', pos: 'front',
    atk: 0, hp: 5, obstacle: true, art: 'f_bonechill',
    text: '受击时【冰冻】攻击者并使后邻本场 +2/+3/+5 攻；亡语：使后邻获 1 层格挡。',
    lv3: '受击使后邻本场 +5 攻',
    lvlText: (l: Lvl) => `受击时【冰冻】攻击者并使后邻本场 +${[2, 3, 5][l - 1]} 攻；亡语：使后邻获 1 层格挡。`,
    on: {
      hit(s, u, p, A) {
        if (!me(u, p)) return;
        if (p.src) A.freeze(s, p.src, u);
        const b = A.back(s, u);
        if (b && !b.obstacle) A.buff(s, b, byLvl(u, [2, 3, 5]), 0);
      },
      death(s, u, _p, A) {
        const heir = u.heirUid ? s.units[u.heirUid] : A.line(s, u.side)[u.survivingAhead ?? u.deadIdx ?? 0];
        if (heir && !heir.dead && !heir.obstacle) A.addBlock(s, heir, 1);
      },
    },
  });

  v4({
    id: 'v4_treant', name: '霜林古树', faction: 'frost', tier: 4, role: '冰控充能', pos: 'mid',
    atk: 3, hp: 7, art: 'v_treant',
    text: '敌人被【冰冻】时：对其施法 3/5/8 点，并使后邻友军【蓄力】+1（每轮限 2 次）。',
    lv3: '每次施法 8 点',
    lvlText: (l: Lvl) => `敌人被【冰冻】时：对其施法 ${[3, 5, 8][l - 1]} 点，并使后邻友军【蓄力】+1（每轮限 2 次）。`,
    on: {
      enemyFrozen(s, u, p, A) {
        if (!p.unit || p.unit.side === u.side) return;
        if (!A.useOnce(u, 'treant_' + s.round, 2)) return;
        A.castDamage(s, u, p.unit, byLvl(u, [3, 5, 8]), '霜刺');
        const b = A.back(s, u);
        if (b) A.addCharge(s, b, 1);
      },
    },
  });

  v4({
    id: 'v4_wolfraven', name: '狼鸦', faction: 'frost', tier: 4, role: '衍生突袭', pos: 'back',
    atk: 4, hp: 6, art: 'f_wolfraven',
    text: '友方非障碍衍生物登场时立即扑击敌首（每轮限 2 次）；在场使友方非障碍衍生物 +1/+2/+4 攻。',
    lv3: '在场使友方非障碍衍生物 +4 攻',
    lvlText: (l: Lvl) => `友方非障碍衍生物登场时立即扑击敌首（每轮限 2 次）；在场使友方非障碍衍生物 +${[1, 2, 4][l - 1]} 攻。`,
    on: {
      summoned(s, u, p, A) {
        const t = p.unit;
        if (!t || t.side !== u.side || !t.token || t.obstacle) return;
        if (A.useOnce(u, 'raven_' + s.round, 2)) {
          A.extraAttack(s, t, () => A.enemyFront(s, t), { label: '狼鸦扑击' });
        }
      },
    },
  });

  v4({
    id: 'v4_locke', name: '霜鹰猎主', faction: 'frost', tier: 5, role: '召唤统帅', pos: 'back',
    atk: 4, hp: 6, art: 'n_locke',
    text: '开战及每 2 轮末在队首召唤 1 只【霜狼】，使其附加猎主 50%/75%/100% 攻击力。',
    lv3: '每次召唤 2 只且附加 100% 攻击力',
    lvlText: (l: Lvl) => `开战及每 2 轮末在队首召唤 ${l === 3 ? 2 : 1} 只【霜狼】，使其附加猎主 ${[50, 75, 100][l - 1]}% 攻击力。`,
    on: {
      start(s, u, _p, A) {
        const count = u.lvl >= 3 ? 2 : 1;
        const addAtk = Math.floor(A.effAtk(s, u) * byLvl(u, [0.5, 0.75, 1]));
        for (let i = 0; i < count; i++) A.summon(s, u.side, 'v4_wolf', 1, 'front', u, undefined, undefined, undefined, { atk: addAtk });
      },
      afterClash(s, u, _p, A) {
        if (s.round % 2 !== 0) return;
        const count = u.lvl >= 3 ? 2 : 1;
        const addAtk = Math.floor(A.effAtk(s, u) * byLvl(u, [0.5, 0.75, 1]));
        for (let i = 0; i < count; i++) A.summon(s, u.side, 'v4_wolf', 1, 'front', u, undefined, undefined, undefined, { atk: addAtk });
      },
    },
  });

  v4({
    id: 'v4_seismic', name: '地震元素', faction: 'frost', tier: 5, role: '巨型冰震', pos: 'back',
    size: 2, atk: 8, hp: 18, art: 'f_seismic',
    text: '开战及每 2 轮交锋后：冰冻最前 1/2/2 名非障碍敌人，并对已冻敌人施法 4/6/10 点。',
    lv3: '冰冻最前 2 名非障碍敌，对已冻敌人施法 10 点',
    lvlText: (l: Lvl) => `开战及每 2 轮交锋后：冰冻最前 ${l >= 2 ? 2 : 1} 名非障碍敌人，并对已冻敌人施法 ${[4, 6, 10][l - 1]} 点。`,
    on: {
      start(s, u, _p, A) {
        for (const e of frontNonObstacleEnemies(s, u, u.lvl >= 2 ? 2 : 1, A)) A.freeze(s, e, u);
        for (const e of A.line(s, opp(u)).filter((x) => !x.dead && x.stun > 0)) {
          A.castDamage(s, u, e, byLvl(u, [4, 6, 10]), '冰震');
        }
      },
      afterClash(s, u, _p, A) {
        if (s.round % 2 !== 0) return;
        for (const e of frontNonObstacleEnemies(s, u, u.lvl >= 2 ? 2 : 1, A)) A.freeze(s, e, u);
        for (const e of A.line(s, opp(u)).filter((x) => !x.dead && x.stun > 0)) {
          A.castDamage(s, u, e, byLvl(u, [4, 6, 10]), '冰震');
        }
      },
    },
  });

  // ================= 2. 深渊（12 张 · 2 / 3 / 3 / 2 / 2） =================
  v4({
    id: 'v4_crawler', name: '影爬虫', faction: 'abyss', tier: 1, role: '极简锚点', pos: 'front',
    atk: 1, hp: 2, art: 'a_crawler',
    text: '亡语：在队首召唤 1/2/3 只 1/1 暗影。',
    lv3: '召唤 3 只 1/1 暗影',
    lvlText: (l: Lvl) => `亡语：在队首召唤 ${l} 只 1/1 暗影。`,
    on: {
      death(s, u, _p, A) {
        for (let i = 0; i < u.lvl; i++) A.summon(s, u.side, 'v4_shade', 1, 'front', u);
      },
    },
  });

  v4({
    id: 'v4_nightsorrow', name: '夜哀刺客', faction: 'abyss', tier: 1, role: '亡语斩首', pos: 'front',
    atk: 3, hp: 2, art: 'a_nightsorrow',
    text: '亡语：对当前生命最高的敌人施放自身攻击力 50%/75%/100%（保底 2/3/5）的法伤。',
    lv3: '施放 100% 攻击力（保底 5）法伤',
    lvlText: (l: Lvl) => `亡语：对生命最高的敌人施放自身攻击力 ${[50, 75, 100][l - 1]}%（保底 ${[2, 3, 5][l - 1]}）的法伤。`,
    on: {
      death(s, u, _p, A) {
        const dmg = Math.max(byLvl(u, [2, 3, 5]), Math.floor(u.atk * byLvl(u, [0.5, 0.75, 1])));
        A.castDamage(
          s,
          u,
          () => [...A.line(s, opp(u))].filter((x) => !x.dead).sort((a, b) => b.hp - a.hp)[0],
          dmg,
          '夜哀',
        );
      },
    },
  });

  v4({
    id: 'v4_darkspine', name: '暗脊魔', faction: 'abyss', tier: 2, role: '祭亡成长', pos: 'mid',
    atk: 2, hp: 4, art: 'a_darkspine',
    text: '其他友军阵亡时本场 +1/+0（2★ +1/+1）；满 2 人战后永久 +1/+1（2★ +2/+1）。',
    lv3: '本场 +2/+1，满 2 人战后永久 +2/+2',
    lvlText: (l: Lvl) => `其他友军阵亡时本场 +${l === 3 ? 2 : 1}/+${l >= 2 ? 1 : 0}；满 2 人战后永久 +${l >= 2 ? 2 : 1}/+${l === 3 ? 2 : 1}。`,
    on: {
      allyDeath(s, u, p, A) {
        if (!ally(u, p)) return;
        A.buff(s, u, u.lvl === 3 ? 2 : 1, u.lvl >= 2 ? 1 : 0);
        u.uses.deathsSeen = (u.uses.deathsSeen || 0) + 1;
        if (u.uses.deathsSeen >= 2) {
          recordGrowth(s, u, u.lvl >= 2 ? 2 : 1, u.lvl === 3 ? 2 : 1, 'darkspine', 1);
        }
      },
    },
  });

  v4({
    id: 'v4_gloomchaser', name: '幽影追猎者', faction: 'abyss', tier: 2, role: '极简锚点', pos: 'back',
    atk: 3, hp: 2, art: 'a_gloomchaser',
    text: '开战：在队首召唤 1/2/3 只 1/1 暗影。',
    lv3: '召唤 3 只 1/1 暗影',
    lvlText: (l: Lvl) => `开战：在队首召唤 ${l} 只 1/1 暗影。`,
    on: {
      start(s, u, _p, A) {
        for (let i = 0; i < u.lvl; i++) A.summon(s, u.side, 'v4_shade', 1, 'front', u);
      },
    },
  });

  v4({
    id: 'v4_revenant', name: '冥铠剑卫', faction: 'abyss', tier: 2, role: '极简胚子', pos: 'front',
    atk: 3, hp: 3, art: 'e_revenant',
    text: '首次阵亡时以 1/3/6 血原位复生（保留当前攻击力）。',
    lv3: '以 6 血原位复生',
    lvlText: (l: Lvl) => `首次阵亡时以 ${[1, 3, 6][l - 1]} 血原位复生（保留当前攻击力）。`,
  });

  v4({
    id: 'v4_bloodmoon', name: '血月祭司', faction: 'abyss', tier: 3, role: '亡语传功', pos: 'front',
    atk: 3, hp: 3, art: 'a_bloodmoon',
    text: '亡语：使身后首名非障碍队员本场获得自身 50%/75%/100% 攻血（向上取整）。',
    lv3: '传递 100% 攻血',
    lvlText: (l: Lvl) => `亡语：使身后首名非障碍队员本场获得自身 ${[50, 75, 100][l - 1]}% 攻血（向上取整）。`,
    on: {
      death(s, u, _p, A) {
        const heir = u.heirUid ? s.units[u.heirUid] : A.line(s, u.side).slice(u.survivingAhead ?? u.deadIdx ?? 0).find((x) => !x.dead && !x.obstacle);
        if (!heir || heir.dead || heir.obstacle) return;
        const r = byLvl(u, [0.5, 0.75, 1]);
        A.buff(s, heir, Math.ceil(u.atk * r), Math.ceil(u.maxHp * r), { src: u.uid, why: 'bloodmoon' });
      },
    },
  });

  v4({
    id: 'v4_shadowdancer', name: '影舞者', faction: 'abyss', tier: 3, role: '亡语炮台', pos: 'back',
    atk: 2, hp: 4, art: 'a_shadowdancer',
    text: '友军触发【亡语】时：对敌首施法 2/3/5 点，并治疗 1 号位 1/2/3 生命。',
    lv3: '施法 5 点并治疗 1 号位 3 生命',
    lvlText: (l: Lvl) => `友军触发【亡语】时：对敌首施法 ${[2, 3, 5][l - 1]} 点，并治疗 1 号位 ${l} 生命。`,
    on: {
      deathrattle(s, u, p, A) {
        if (p.unit?.side !== u.side) return;
        A.castDamage(s, u, () => A.enemyFront(s, u), byLvl(u, [2, 3, 5]), '影舞');
        const f = A.front(s, u.side);
        if (f && !f.obstacle) A.heal(s, f, u.lvl);
      },
    },
  });

  v4({
    id: 'v4_daemongate', name: '恶魔之门', faction: 'abyss', tier: 3, role: '自毁复活', pos: 'back',
    atk: 0, hp: 4, obstacle: true, art: 'a_daemongate',
    text: '其他正式队员阵亡时本门自毁；亡语：使其以 50%/75%/100% 生命并带 1 层格挡原位复活。',
    lv3: '以 100% 生命并带 1 层格挡原位复活',
    lvlText: (l: Lvl) => `其他正式队员阵亡时本门自毁；亡语：使其以 ${[50, 75, 100][l - 1]}% 生命并带 1 层格挡原位复活。`,
    on: {
      allyDeath(s, u, p) {
        const v = p.unit;
        if (!v || v.side !== u.side || v === u || v.token || v.obstacle || v.devouredInPrep || v.revivedByGate) return;
        if (u.uses.shattered) return;
        u.uses.shattered = 1;
        v.revivedByGate = true;
        u.gateTarget = {
          id: v.id,
          lvl: v.lvl,
          atk: v.baseAtk ?? v.atk,
          hp: v.baseMaxHp ?? v.maxHp,
          paladinMark: v.paladinMark,
          rosterUid: v.rosterUid,
          pos: v.survivingAhead ?? v.deadIdx ?? 0,
        };
        u.dead = true;
      },
      death(s, u, _p, A) {
        if (!u.gateTarget || u.uses.gateRevived) return;
        u.uses.gateRevived = 1;
        const t = u.gateTarget;
        const revived = A.summonAt(s, u.side, t.id, t.pos, u, {
          exactAtk: t.atk,
          exactMaxHp: t.hp,
          lvl: t.lvl,
          paladinMark: t.paladinMark,
          rosterUid: t.rosterUid,
          block: 1,
        });
        if (revived) {
          revived.revivedByGate = true;
          revived.hp = Math.max(1, Math.ceil(revived.maxHp * byLvl(u, [0.5, 0.75, 1])));
          if (revived.block < 1) A.addBlock(s, revived, 1);
          const gIdx = s.grave[u.side].findIndex((g) => g.id === t.id && g.lvl === t.lvl);
          if (gIdx >= 0) s.grave[u.side].splice(gIdx, 1);
          A.log(s, 'revive', { uid: revived.uid });
        }
      },
    },
  });

  v4({
    id: 'v4_ninemoons', name: '九月收割者', faction: 'abyss', tier: 4, role: '战备恐魔', pos: 'mid',
    atk: 4, hp: 5, art: 'a_ninemoons',
    text: '战备吞噬后邻单格队员（触发其亡语），本场获其 50%/75%/100% 攻血。',
    lv3: '获得被吞噬者 100% 攻血',
    lvlText: (l: Lvl) => `战备吞噬后邻单格队员（触发其亡语），本场获其 ${[50, 75, 100][l - 1]}% 攻血。`,
    on: {
      prep(s, u, _p, A) {
        const b = A.back(s, u);
        if (!b || b.obstacle || b.size !== 1) return;
        const ratio = byLvl(u, [0.5, 0.75, 1]);
        A.devourV4(s, u, b, ratio);
      },
    },
  });

  v4({
    id: 'v4_siren', name: '塞壬', faction: 'abyss', tier: 4, role: '溢出轰炸', pos: 'back',
    atk: 3, hp: 6, art: 'a_siren',
    text: '友方【召唤溢出】或非障碍【衍生物】阵亡时，对最前非障碍敌人施法 2/3/5 点。',
    lv3: '每次施法 5 点',
    lvlText: (l: Lvl) => `友方【召唤溢出】或非障碍【衍生物】阵亡时，对最前非障碍敌人施法 ${[2, 3, 5][l - 1]} 点。`,
    on: {
      summonFail(s, u, p, A) {
        if (p.side !== u.side) return;
        A.castDamage(s, u, () => frontNonObstacleEnemies(s, u, 1, A)[0] ?? A.enemyFront(s, u), byLvl(u, [2, 3, 5]), '塞壬');
      },
      allyDeath(s, u, p, A) {
        if (!p.unit || p.unit.side !== u.side || !p.unit.token || p.unit.obstacle) return;
        A.castDamage(s, u, () => frontNonObstacleEnemies(s, u, 1, A)[0] ?? A.enemyFront(s, u), byLvl(u, [2, 3, 5]), '塞壬');
      },
    },
  });

  v4({
    id: 'v4_tether', name: '冥河缚灵师', faction: 'abyss', tier: 5, role: '蓄力成长', pos: 'back',
    atk: 4, hp: 6, art: 'n_tether',
    charge: () => 2,
    text: '友军阵亡时【蓄力】+1；蓄满 2 时对敌首尾各施法 3/5/8 点，自身永久 +1/+1（每节点限 2 次）。',
    lv3: '施法 8 点，自身永久 +2/+2（每节点限 2 次）',
    lvlText: (l: Lvl) => `友军阵亡时【蓄力】+1；蓄满 2 时对敌首尾各施法 ${[3, 5, 8][l - 1]} 点，自身永久 +${l >= 2 ? 2 : 1}/+${l === 3 ? 2 : 1}（每节点限 2 次）。`,
    fire(s, u, A) {
      const dmg = byLvl(u, [3, 5, 8]);
      for (const e of frontEnds(s, opp(u), false, A)) A.castDamage(s, u, e, dmg, '冥缚');
      const ga = u.lvl >= 2 ? 2 : 1;
      const gh = u.lvl === 3 ? 2 : 1;
      if (recordGrowth(s, u, ga, gh, 'tether', 2)) A.buff(s, u, ga, gh);
    },
    on: {
      allyDeath(s, u, p, A) {
        if (ally(u, p)) A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_juggernaut', name: '吞噬巨兽', faction: 'abyss', tier: 5, role: '亡语双倍', pos: 'back',
    size: 2, atk: 8, hp: 18, resonance: true, art: 'a_juggernaut',
    text: '在场时友方【亡语】触发 2 次；每当友军触发亡语，自身本场 +1/+2（2★ +2/+3）。',
    lv3: '每次亡语自身本场 +3/+5',
    lvlText: (l: Lvl) => `在场时友方【亡语】触发 2 次；每当友军触发亡语，自身本场 +${[1, 2, 3][l - 1]}/+${[2, 3, 5][l - 1]}。`,
    on: {
      deathrattle(s, u, p, A) {
        if (p.unit?.side === u.side) A.buff(s, u, byLvl(u, [1, 2, 3]), byLvl(u, [2, 3, 5]));
      },
    },
  });

  // ================= 3. 圣盾（12 张 · 2 / 3 / 3 / 2 / 2） =================
  v4({
    id: 'v4_squire', name: '银卫侍从', faction: 'shield', tier: 1, role: '供挡成长', pos: 'front',
    atk: 1, hp: 4, art: 'l_shield',
    text: '开战：自身与后邻获 1 层格挡；己方耗挡满 2 次战后永久 +1/+1（3★ +2/+1）。',
    lv3: '开战自身与身后全体获 1 格挡，耗挡满 2 次战后永久 +2/+1',
    lvlText: (l: Lvl) => `开战：自身与${l === 3 ? '身后全体' : '后邻'}获 1 层格挡；己方耗挡满 2 次战后永久 +${l === 3 ? 2 : 1}/+1。`,
    on: {
      start(s, u, _p, A) {
        A.addBlock(s, u, 1);
        const targets = u.lvl >= 3 ? A.behind(s, u) : [A.back(s, u)];
        for (const x of targets) if (x && !x.obstacle) A.addBlock(s, x, 1);
      },
      blockConsumed(s, u, p, A) {
        if (!A.isAlly(u, p.unit)) return;
        u.uses.blkSeen = (u.uses.blkSeen || 0) + 1;
        if (u.uses.blkSeen >= 2) {
          recordGrowth(s, u, u.lvl === 3 ? 2 : 1, 1, 'squire', 1);
        }
      },
    },
  });

  v4({
    id: 'v4_recruit', name: '圣殿新兵', faction: 'shield', tier: 1, role: '格挡反击', pos: 'front',
    atk: 2, hp: 4, art: 'l_vigil',
    text: '自身或前邻消耗格挡时：自身本场 +1/+2/+3 攻，并对敌首反击 1 次（每轮限 1 次）。',
    lv3: '耗挡本场 +3 攻并反击',
    lvlText: (l: Lvl) => `自身或前邻消耗格挡时：自身本场 +${l} 攻，并对敌首反击 1 次（每轮限 1 次）。`,
    on: {
      blockConsumed(s, u, p, A) {
        if (!p.unit || (p.unit !== u && A.ahead(s, u) !== p.unit)) return;
        A.buff(s, u, u.lvl, 0);
        if (!u.stun && A.useOnce(u, 'recruit_' + s.round, 1)) {
          A.extraAttack(s, u, () => A.enemyFront(s, u), { label: p.unit === u ? '格挡反击' : '援击' });
        }
      },
    },
  });

  v4({
    id: 'v4_lionknight', name: '金甲狮骑', faction: 'shield', tier: 2, role: '极简胚子', pos: 'front',
    atk: 3, hp: 4, art: 'l_zir',
    text: '开战获得 1 / 2 / 3 层【格挡】。',
    lv3: '开战获得 3 层【格挡】',
    lvlText: (l: Lvl) => `开战获得 ${l} 层【格挡】。`,
    on: {
      start(s, u, _p, A) {
        A.addBlock(s, u, u.lvl);
      },
    },
  });

  v4({
    id: 'v4_warden', name: '盾墙卫士', faction: 'shield', tier: 2, role: '极简锚点', pos: 'mid',
    atk: 2, hp: 6, art: 'l_warden',
    taunt: () => 'adjacent',
    text: '【援护】相邻友军；开战获得 2 / 4 / 6 护盾。',
    lv3: '开战获得 6 护盾',
    lvlText: (l: Lvl) => `【援护】相邻友军；开战获得 ${l * 2} 护盾。`,
    on: {
      start(s, u, _p, A) {
        A.addShield(s, u, u.lvl * 2);
      },
    },
  });

  v4({
    id: 'v4_templar', name: '日石圣骑', faction: 'shield', tier: 2, role: '传挡导师', pos: 'front',
    atk: 2, hp: 5, art: 'l_templar',
    text: '自身耗挡时使后邻获 1 层格挡（限 1/2/3 次）。2★【授勋】传艺退役：后邻永获 +2/+2、开战 1 挡与首次耗挡传挡。',
    lv3: '耗挡传挡限 3 次',
    lvlText: (l: Lvl) => `自身耗挡时使后邻获 1 层格挡（限 ${l} 次）。2★【授勋】传艺退役：后邻永获 +2/+2、开战 1 挡与首次耗挡传挡。`,
    on: {
      blockConsumed(s, u, p, A) {
        if (!me(u, p)) return;
        const b = A.back(s, u);
        if (b && !b.obstacle && A.useOnce(u, 'templarPass', u.lvl)) {
          A.addBlock(s, b, 1, { src: u.uid, why: 'templar' });
        }
      },
    },
  });

  v4({
    id: 'v4_sunriser', name: '晨曦骑士', faction: 'shield', tier: 3, role: '蓄力圣炮', pos: 'back',
    atk: 4, hp: 4, art: 'l_sunriser',
    initCharge: (u) => (u.lvl >= 2 ? 1 : 0),
    charge: (u) => (u.lvl >= 3 ? 2 : 3),
    text: '友军消耗格挡时【蓄力】+1（2★ 起开战自带 1 蓄力）；蓄满 3/3/2 时对敌前 2 格施放自身攻击力法伤。',
    lv3: '开战自带 1 蓄力，蓄满 2 即释放',
    lvlText: (l: Lvl) => `友军消耗格挡时【蓄力】+1${l >= 2 ? '（开战自带 1 蓄力）' : ''}；蓄满 ${l >= 3 ? 2 : 3} 时对敌前 2 格施放自身攻击力法伤。`,
    fire(s, u, A) {
      const dmg = A.effAtk(s, u);
      for (const e of frontDistinctSlots(s, opp(u), 2, A)) A.castDamage(s, u, e, dmg, '晨曦');
    },
    on: {
      blockConsumed(s, u, p, A) {
        if (A.isAlly(u, p.unit)) A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_maiden', name: '日石修女', faction: 'shield', tier: 3, role: '治满生挡', pos: 'back',
    atk: 2, hp: 4, art: 'l_angel',
    text: '交锋后治疗最受伤友军 2/3/5 生命；将其治满时使其获 1 层格挡（每轮限 1 次）。',
    lv3: '治疗 5 生命，治满赐 1 层格挡',
    lvlText: (l: Lvl) => `交锋后治疗最受伤友军 ${[2, 3, 5][l - 1]} 生命；将其治满时使其获 1 层格挡（每轮限 1 次）。`,
    on: {
      afterClash(s, u, _p, A) {
        const hurt = A.allies(s, u)
          .filter((x) => !x.obstacle && x.hp < x.maxHp)
          .sort((a, b) => b.maxHp - b.hp - (a.maxHp - a.hp))[0];
        if (!hurt) return;
        A.heal(s, hurt, byLvl(u, [2, 3, 5]));
        if (hurt.hp >= hurt.maxHp && A.useOnce(u, 'maiden_' + s.round, 1)) {
          A.addBlock(s, hurt, 1);
        }
      },
    },
  });

  v4({
    id: 'v4_vanguard', name: '银鬃先锋', faction: 'shield', tier: 3, role: '前排导师', pos: 'mid',
    atk: 2, hp: 5, art: 'l_knight',
    text: '前邻每场首次消耗格挡或实际受伤存活时，使其永久 +1/+1、+2/+2、+3/+3（每节点限 1 次）。',
    lv3: '使其永久 +3/+3（每节点限 1 次）',
    lvlText: (l: Lvl) => `前邻每场首次消耗格挡或实际受伤存活时，使其永久 +${l}/+${l}（每节点限 1 次）。`,
    on: {
      blockConsumed(s, u, p, A) {
        const f = A.ahead(s, u);
        if (p.unit && p.unit === f && !f.dead && !f.obstacle && A.useOnce(u, 'vg_battle', 1)) {
          A.buff(s, f, u.lvl, u.lvl, { src: u.uid, why: 'mentor' });
          recordTargetGrowth(s, u, f, u.lvl, u.lvl, 'vanguard', 1);
        }
      },
      damaged(s, u, p, A) {
        const f = A.ahead(s, u);
        if (p.unit && p.unit === f && f.hp > 0 && !f.dead && !f.obstacle && A.useOnce(u, 'vg_battle', 1)) {
          A.buff(s, f, u.lvl, u.lvl, { src: u.uid, why: 'mentor' });
          recordTargetGrowth(s, u, f, u.lvl, u.lvl, 'vanguard', 1);
        }
      },
    },
  });

  v4({
    id: 'v4_azurelion', name: '碧鬃战狮', faction: 'shield', tier: 4, role: '阵地强化', pos: 'back',
    atk: 4, hp: 6, art: 'l_azurelion',
    text: '每轮交锋后：使 1 号位获 2/3/5 护盾与本场 +1/+2/+3 攻。',
    lv3: '使 1 号位获 5 护盾与本场 +3 攻',
    lvlText: (l: Lvl) => `每轮交锋后：使 1 号位获 ${[2, 3, 5][l - 1]} 护盾与本场 +${l} 攻。`,
    on: {
      afterClash(s, u, _p, A) {
        const f = A.front(s, u.side);
        if (!f) return;
        A.addShield(s, f, byLvl(u, [2, 3, 5]));
        if (!f.obstacle) A.buff(s, f, u.lvl, 0);
      },
    },
  });

  v4({
    id: 'v4_windblade', name: '风刃统领', faction: 'shield', tier: 4, role: '轮转防线', pos: 'mid',
    atk: 4, hp: 6, art: 'l_windblade',
    text: '【补位】时自身与后邻获 1 层格挡；友军【生还退阵】时获 2/4/6 护盾。',
    lv3: '【补位】时自身与身后全体获 1 层格挡；生还退阵获 6 护盾',
    lvlText: (l: Lvl) => `【补位】时自身与${l === 3 ? '身后全体' : '后邻'}获 1 层格挡；友军【生还退阵】时获 ${l * 2} 护盾。`,
    on: {
      enterFront(s, u, p, A) {
        if (!me(u, p)) return;
        A.addBlock(s, u, 1);
        for (const x of u.lvl >= 3 ? A.behind(s, u) : [A.back(s, u)]) {
          if (x && !x.obstacle) A.addBlock(s, x, 1);
        }
      },
      retreatAlive(s, u, p, A) {
        if (p.unit?.side === u.side) A.addShield(s, u, u.lvl * 2);
      },
    },
  });

  v4({
    id: 'v4_archon', name: '圣堂剑卫', faction: 'shield', tier: 5, role: '耗挡剑圣', pos: 'mid',
    atk: 5, hp: 7, art: 'l_archon',
    text: '开战获 1 格挡。其他友军耗挡时自身本场 +1/+2/+3 攻：无挡则获 1 格挡，有挡则挥砍敌首（限 3/4/5 次）。',
    lv3: '每次 +3 攻，限 5 次',
    lvlText: (l: Lvl) => `开战获 1 格挡。其他友军耗挡时自身本场 +${l} 攻：无挡则获 1 格挡，有挡则挥砍敌首（限 ${l + 2} 次）。`,
    on: {
      start(s, u, _p, A) {
        A.addBlock(s, u, 1);
      },
      blockConsumed(s, u, p, A) {
        if (!ally(u, p)) return;
        if (!A.useOnce(u, 'archon', u.lvl + 2)) return;
        A.buff(s, u, u.lvl, 0);
        if (u.block <= 0) A.addBlock(s, u, 1);
        else if (!u.stun) A.extraAttack(s, u, () => A.enemyFront(s, u), { label: '圣剑挥砍' });
      },
    },
  });

  v4({
    id: 'v4_ironcliffe', name: '铁崖守护者', faction: 'shield', tier: 5, role: '全队堡垒', pos: 'back',
    size: 2, atk: 6, hp: 18, armor: 1, art: 'l_ironcliffe',
    taunt: (u) => ((u.uses['cliff_' + (u.uses._curRound || 0)] || 0) < u.lvl ? 'all' : ('none' as never)),
    text: '护甲 1。为其他全体友军提供【援护】（每轮限 1/2/3 次），拦截受击时自身获 2/3/5 护盾。',
    lv3: '每轮援护限 3 次，每次拦截获 5 护盾',
    lvlText: (l: Lvl) => `护甲 1。为其他全体友军提供【援护】（每轮限 ${l} 次），拦截受击时自身获 ${[2, 3, 5][l - 1]} 护盾。`,
    on: {
      redirected(s, u, p, A) {
        if (!me(u, p)) return;
        const key = 'cliff_' + s.round;
        u.uses._curRound = s.round;
        u.uses[key] = (u.uses[key] || 0) + 1;
        A.addShield(s, u, byLvl(u, [2, 3, 5]));
      },
    },
  });

  // ================= 4. 影刃（12 张 · 2 / 3 / 3 / 2 / 2） =================
  v4({
    id: 'v4_fox', name: '灯笼狐', faction: 'blade', tier: 1, role: '补位法刺', pos: 'mid',
    atk: 2, hp: 3, art: 's_fox',
    text: '【补位】时对敌首施放等同自身攻击力的法伤（限 2/3/4 次）。',
    lv3: '每场限 4 次',
    lvlText: (l: Lvl) => `【补位】时对敌首施放等同自身攻击力的法伤（限 ${l + 1} 次）。`,
    on: {
      enterFront(s, u, p, A) {
        if (me(u, p) && A.useOnce(u, 'fox', u.lvl + 1)) {
          A.castDamage(s, u, () => A.enemyFront(s, u), A.effAtk(s, u), '灯笼狐');
        }
      },
    },
  });

  v4({
    id: 'v4_stepper', name: '影步忍徒', faction: 'blade', tier: 1, role: '极简锚点', pos: 'front',
    atk: 3, hp: 3, art: 's_step',
    text: '交锋存活后与后邻互换位置（限 1/2/3 次）。',
    lv3: '每场限 3 次',
    lvlText: (l: Lvl) => `交锋存活后与后邻互换位置（限 ${l} 次）。`,
    on: {
      afterClash(s, u, _p, A) {
        if (A.idx(s, u) !== 0 || u.clashedRound !== s.round) return;
        const b = A.back(s, u);
        if (b && !b.obstacle && b.size === 1 && A.useOnce(u, 'step', u.lvl)) {
          A.swapUnits(s, u, b);
        }
      },
    },
  });

  v4({
    id: 'v4_panda', name: '竹林熊猫', faction: 'blade', tier: 2, role: '受击轮转', pos: 'front',
    atk: 2, hp: 7, art: 's_viper',
    text: '在 1 号位实际受伤存活后，与后邻单格队员互换（限 1/2/3 次）。',
    lv3: '每场限 3 次',
    lvlText: (l: Lvl) => `在 1 号位实际受伤存活后，与后邻单格队员互换（限 ${l} 次）。`,
    on: {
      damaged(s, u, p, A) {
        if (!me(u, p) || u.hp <= 0 || u.dead || A.idx(s, u) !== 0) return;
        const b = A.back(s, u);
        if (b && !b.obstacle && b.size === 1 && A.useOnce(u, 'panda', u.lvl)) {
          A.swapUnits(s, u, b);
        }
      },
    },
  });

  v4({
    id: 'v4_fanblade', name: '扇刃刺客', faction: 'blade', tier: 2, role: '极简胚子', pos: 'mid',
    atk: 3, hp: 4, art: 's_backstab',
    text: '【补位】使下次普攻获得【连击】1 / 2 / 3。',
    lv3: '获得【连击】3',
    lvlText: (l: Lvl) => `【补位】使下次普攻获得【连击】${l}。`,
    on: {
      enterFront(_s, u, p) {
        if (me(u, p)) u.combo = Math.max(u.combo, u.lvl);
      },
    },
  });

  v4({
    id: 'v4_gambit', name: '劫掠游侠', faction: 'blade', tier: 2, role: '轮转赏金', pos: 'mid',
    atk: 2, hp: 3, art: 'n_gambit',
    text: '1★ 因【生还退阵】补位、2★/3★ 任意【补位】后首次普攻，战后获 +1/+1/+2 金币（全队每节点限 1 次）。',
    lv3: '任意补位后普攻，战后获 +2 金币（全队每节点限 1 次）',
    lvlText: (l: Lvl) => `${l === 1 ? '因【生还退阵】补位' : '任意【补位】'}后首次普攻，战后获 +${l === 3 ? 2 : 1} 金币（全队每节点限 1 次）。`,
    on: {
      enterFront(s, u, p) {
        if (!me(u, p)) return;
        if (u.lvl >= 2 || s.retreatCause) u.uses.bountyArmed = 1;
      },
      clashAttack(s, u, p) {
        if (!me(u, p) || !u.uses.bountyArmed || u.side !== 0) return;
        u.uses.bountyArmed = 0;
        const gain = u.lvl >= 3 ? 2 : 1;
        s.nodeBountyGold = Math.max(s.nodeBountyGold ?? 0, gain);
      },
    },
  });

  v4({
    id: 'v4_seeker', name: '寻刃者', faction: 'blade', tier: 3, role: '二位协击', pos: 'mid',
    atk: 3, hp: 4, art: 's_hunter',
    text: '位于第 2 受击格（3★ 第 2、3 格）时，前邻普攻后协同攻击目标（限 2/3/4 次）。',
    lv3: '第 2、3 受击格皆生效，限 4 次',
    lvlText: (l: Lvl) => `位于第 2${l === 3 ? '、3' : ''} 受击格时，前邻普攻后协同攻击目标（限 ${l + 1} 次）。`,
    on: {
      clashAttack(s, u, p, A) {
        if (!A.isAlly(u, p.unit) || p.unit === u || u.stun) return;
        if (A.ahead(s, u) !== p.unit) return;
        const slot = A.targetSlots(s, u.side).indexOf(u);
        if ((slot === 1 || (u.lvl >= 3 && slot === 2)) && A.useOnce(u, 'seeker', u.lvl + 1)) {
          A.extraAttack(s, u, () => (p.target && !p.target.dead ? p.target : A.enemyFront(s, u)), { label: 'assist' });
        }
      },
    },
  });

  v4({
    id: 'v4_fourwinds', name: '四风法师', faction: 'blade', tier: 3, role: '击退破阵', pos: 'back',
    atk: 2, hp: 5, startPhase: 'dispel', art: 's_fourwinds',
    text: '开战：击退敌首至敌尾，并对新敌首施放 3/5/8 点法伤。',
    lv3: '对新敌首施放 8 点法伤',
    lvlText: (l: Lvl) => `开战：击退敌首至敌尾，并对新敌首施放 ${[3, 5, 8][l - 1]} 点法伤。`,
    on: {
      start(s, u, _p, A) {
        A.knockback(s, opp(u));
        A.castDamage(s, u, () => A.enemyFront(s, u), byLvl(u, [3, 5, 8]), '四风');
      },
    },
  });

  v4({
    id: 'v4_twins', name: '双影剑师', faction: 'blade', tier: 3, role: '折返导师', pos: 'back',
    atk: 2, hp: 4, art: 'n_twins',
    text: '友军完成普攻后【生还退阵】时，使其永久 +2/+2、+3/+3、+4/+4（每节点限 1 次）。',
    lv3: '使其永久 +4/+4（每节点限 1 次）',
    lvlText: (l: Lvl) => `友军完成普攻后【生还退阵】时，使其永久 +${l + 1}/+${l + 1}（每节点限 1 次）。`,
    on: {
      retreatAlive(s, u, p, A) {
        const target = p.unit;
        if (!target || target.side !== u.side || !p.attacked || target.dead) return;
        const g = u.lvl + 1;
        if (A.useOnce(u, 'twins_battle', 1)) {
          A.buff(s, target, g, g, { src: u.uid, why: 'mentor' });
          recordTargetGrowth(s, u, target, g, g, 'twins', 1);
        }
      },
    },
  });

  v4({
    id: 'v4_stormkage', name: '风暴影', faction: 'blade', tier: 4, role: '蓄力狙尾', pos: 'back',
    atk: 4, hp: 5, art: 's_master',
    charge: (u) => (u.lvl >= 2 ? 2 : 3),
    text: '己方每【补位】1 次自身【蓄力】+1；蓄满 3/2/2 时对敌尾造成自身攻击力伤害。',
    lv3: '蓄满 2 时对敌尾狙击',
    lvlText: (l: Lvl) => `己方每【补位】1 次自身【蓄力】+1；蓄满 ${l >= 2 ? 2 : 3} 时对敌尾造成自身攻击力伤害。`,
    fire(s, u, A) {
      A.extraAttack(s, u, () => A.enemyTail(s, u), { snipe: true, label: 'snipe' });
    },
    on: {
      sideRefill(s, u, p, A) {
        if (p.side === u.side) A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_phantom', name: '死亡幻影', faction: 'blade', tier: 4, role: '护送轮转', pos: 'mid',
    atk: 4, hp: 5, art: 's_ninja',
    text: '在 2 号位时，使交锋存活的 1 号位与其互换（限 1/2/2 次）；友军【生还退阵】使新旧队首获 2/3/5 护盾。',
    lv3: '主动护送限 2 次，每次生还退阵获 5 护盾',
    lvlText: (l: Lvl) => `在 2 号位时，使交锋存活的 1 号位与其互换（限 ${l >= 2 ? 2 : 1} 次）；友军【生还退阵】使新旧队首获 ${[2, 3, 5][l - 1]} 护盾。`,
    on: {
      afterClash(s, u, _p, A) {
        if (A.idx(s, u) !== 1 || u.size !== 1) return;
        const f = A.front(s, u.side);
        if (!f || f.dead || f.obstacle || f.size !== 1 || f.clashedRound !== s.round) return;
        if (A.useOnce(u, 'escort', u.lvl >= 2 ? 2 : 1)) {
          A.swapUnits(s, f, u);
        }
      },
      retreatAlive(s, u, p, A) {
        if (p.unit?.side !== u.side) return;
        const sh = byLvl(u, [2, 3, 5]);
        if (p.unit && !p.unit.dead) A.addShield(s, p.unit, sh);
        if (p.target && !p.target.dead && p.target !== p.unit) A.addShield(s, p.target, sh);
      },
    },
  });

  v4({
    id: 'v4_monk', name: '怒拳武僧', faction: 'blade', tier: 5, role: '插队救主', pos: 'back',
    atk: 5, hp: 8, art: 'n_windrunner',
    insert: (_s, u) => (u.uses.ins || 0) < u.lvl,
    onInsert(s, u, _p, A) {
      u.uses.ins = (u.uses.ins || 0) + 1;
      A.addBlock(s, u, 1);
    },
    text: '1 号位将受致命攻击（含连击总伤）时插队承受并获 1 层格挡（限 1/2/3 次，原队首计生还退阵）。',
    lv3: '每场插队限 3 次',
    lvlText: (l: Lvl) => `1 号位将受致命攻击（含连击总伤）时插队承受并获 1 层格挡（限 ${l} 次，原队首计生还退阵）。`,
  });

  v4({
    id: 'v4_chakri', name: '查克里化身', faction: 'blade', tier: 5, role: '折返合击', pos: 'mid',
    atk: 5, hp: 7, art: 's_dancer',
    text: '曾【生还退阵】的队员再次【补位】登首时（限 2/3/4 次），两人本场各 +2/+3/+5 攻并各突袭敌首 1 次。',
    lv3: '限 4 次，每次各 +5 攻并各突袭 1 次',
    lvlText: (l: Lvl) => `曾【生还退阵】的队员再次【补位】登首时（限 ${l + 1} 次），两人本场各 +${[2, 3, 5][l - 1]} 攻并各突袭敌首 1 次。`,
    on: {
      enterFront(s, u, p, A) {
        const ret = p.unit;
        if (!ret || ret.side !== u.side || !ret.everRetreated) return;
        if (!A.useOnce(u, 'chakri', u.lvl + 1)) return;
        const g = byLvl(u, [2, 3, 5]);
        A.buff(s, ret, g, 0);
        if (ret !== u) A.buff(s, u, g, 0);
        if (!ret.stun) A.extraAttack(s, ret, () => A.enemyFront(s, ret), { label: '折返突袭' });
        if (ret !== u && !u.stun) A.extraAttack(s, u, () => A.enemyFront(s, u), { label: '合击' });
      },
    },
  });

  // ================= 5. 熔岩·狂兽（12 张 · 2 / 3 / 3 / 2 / 2） =================
  v4({
    id: 'v4_egg', name: '前哨兽卵', faction: 'magma', tier: 1, role: '极简锚点', pos: 'front',
    atk: 0, hp: 1, art: 'm_egg',
    text: '亡语：原位召 3/3、5/5、8/8 熔岩幼龙；轮末自破壳。',
    lv3: '原位召 8/8 熔岩幼龙',
    lvlText: (l: Lvl) => `亡语：原位召 ${[3, 5, 8][l - 1]}/${[3, 5, 8][l - 1]} 熔岩幼龙；轮末自破壳。`,
    on: {
      damaged(_s, u, p) {
        if (me(u, p) && (p.amount ?? 0) > 0) u.dead = true;
      },
      death(s, u, _p, A) {
        const st = byLvl(u, [3, 5, 8]);
        A.summonAt(s, u.side, 'v4_drakelet', u.survivingAhead ?? u.deadIdx ?? 0, u, { exactAtk: st, exactMaxHp: st });
      },
    },
  });

  v4({
    id: 'v4_kujata', name: '翠角蛮牛', faction: 'magma', tier: 1, role: '自伤点火', pos: 'mid',
    atk: 2, hp: 3, art: 'm_kujata',
    text: '开战：使前邻本场 +1/+1、+2/+2、+3/+3，再对其造成 1 点穿盾伤。',
    lv3: '使前邻 +3/+3 再受 1 点穿盾伤',
    lvlText: (l: Lvl) => `开战：使前邻本场 +${l}/+${l}，再对其造成 1 点穿盾伤。`,
    on: {
      start(s, u, _p, A) {
        const f = A.ahead(s, u);
        if (!f || f.obstacle) return;
        A.buff(s, f, u.lvl, u.lvl);
        A.injure(s, f, 1, u, 'sacrifice', true);
      },
    },
  });

  v4({
    id: 'v4_earthwalker', name: '岩背幼兽', faction: 'magma', tier: 2, role: '极简胚子', pos: 'front',
    atk: 2, hp: 8, art: 'm_earthwalker',
    text: '实际受伤存活时，本场 +2 / +3 / +5 攻。',
    lv3: '实际受伤存活时本场 +5 攻',
    lvlText: (l: Lvl) => `实际受伤存活时，本场 +${[2, 3, 5][l - 1]} 攻。`,
    on: {
      damaged(s, u, p, A) {
        if (me(u, p) && u.hp > 0 && !u.dead) A.buff(s, u, byLvl(u, [2, 3, 5]), 0);
      },
    },
  });

  v4({
    id: 'v4_whelp', name: '吞火幼兽', faction: 'magma', tier: 2, role: '受伤养成', pos: 'back',
    atk: 2, hp: 4, art: 'm_whelp',
    text: '其他友军实际受伤存活时本场 +1/+1（限 2 次），满 2 次战后永久 +1/+1（2★ +2/+1）。',
    lv3: '满 2 次战后永久 +2/+2',
    lvlText: (l: Lvl) => `其他友军实际受伤存活时本场 +1/+1（限 2 次），满 2 次战后永久 +${l >= 2 ? 2 : 1}/+${l === 3 ? 2 : 1}。`,
    on: {
      damaged(s, u, p, A) {
        if (!ally(u, p) || !p.unit || p.unit.hp <= 0 || p.unit.dead || p.unit.obstacle) return;
        if (!A.useOnce(u, 'whelp', 2)) return;
        A.buff(s, u, 1, 1);
        if (u.uses.whelp >= 2) {
          recordGrowth(s, u, u.lvl >= 2 ? 2 : 1, u.lvl === 3 ? 2 : 1, 'whelp', 1);
        }
      },
    },
  });

  v4({
    id: 'v4_raptor', name: '迅龙老兵', faction: 'magma', tier: 2, role: '极简胚子', pos: 'mid',
    atk: 3, hp: 4, art: 'm_raptor',
    text: '前邻实际受伤存活时追击敌首（限 1/2/3 次）。',
    lv3: '每场限 3 次',
    lvlText: (l: Lvl) => `前邻实际受伤存活时追击敌首（限 ${l} 次）。`,
    on: {
      damaged(s, u, p, A) {
        const f = A.ahead(s, u);
        if (!p.unit || p.unit !== f || f.hp <= 0 || f.dead || u.stun) return;
        if (A.useOnce(u, 'raptor', u.lvl)) {
          A.extraAttack(s, u, () => A.enemyFront(s, u), { label: '撕咬追击' });
        }
      },
    },
  });

  v4({
    id: 'v4_thorn', name: '棘背狂兽', faction: 'magma', tier: 3, role: '登首横扫', pos: 'front',
    atk: 3, hp: 5, art: 'e_thorn',
    text: '开战在 1 号位或【补位】时：对敌前 2 格各造成 2/3/5 点物理伤害。',
    lv3: '各造成 5 点物理伤害',
    lvlText: (l: Lvl) => `开战在 1 号位或【补位】时：对敌前 2 格各造成 ${[2, 3, 5][l - 1]} 点物理伤害。`,
    on: {
      start(s, u, _p, A) {
        if (A.idx(s, u) !== 0) return;
        const dmg = byLvl(u, [2, 3, 5]);
        for (const e of frontDistinctSlots(s, opp(u), 2, A)) A.physicalBurst(s, u, e, dmg, '棘刺横扫');
      },
      enterFront(s, u, p, A) {
        if (!me(u, p)) return;
        const dmg = byLvl(u, [2, 3, 5]);
        for (const e of frontDistinctSlots(s, opp(u), 2, A)) A.physicalBurst(s, u, e, dmg, '棘刺横扫');
      },
    },
  });

  v4({
    id: 'v4_bloodstone', name: '沸血术士', faction: 'magma', tier: 3, role: '蓄力沸血', pos: 'back',
    atk: 2, hp: 4, art: 'n_bloodstone',
    charge: () => 3,
    text: '友军实际受伤存活时【蓄力】+1；蓄满 3 时治疗 1 号位 3/5/8 血并使其本场 +2/+3/+5 攻。',
    lv3: '治疗 1 号位 8 血并使其 +5 攻',
    lvlText: (l: Lvl) => `友军实际受伤存活时【蓄力】+1；蓄满 3 时治疗 1 号位 ${[3, 5, 8][l - 1]} 血并使其本场 +${[2, 3, 5][l - 1]} 攻。`,
    fire(s, u, A) {
      const f = A.line(s, u.side).find((x) => !x.dead && !x.obstacle);
      if (!f) return;
      A.heal(s, f, byLvl(u, [3, 5, 8]));
      A.buff(s, f, byLvl(u, [2, 3, 5]), 0);
    },
    on: {
      damaged(s, u, p, A) {
        if (A.isAlly(u, p.unit) && p.unit && p.unit.hp > 0 && !p.unit.dead && !p.unit.obstacle) {
          A.addCharge(s, u, 1);
        }
      },
    },
  });

  v4({
    id: 'v4_incubator', name: '看巢兽母', faction: 'magma', tier: 3, role: '受击产龙', pos: 'mid',
    atk: 2, hp: 6, art: 'm_incubator',
    text: '自身或前邻实际受伤存活时（限 1/2/3 次），在队首召唤 1 只 2/2、3/3、5/5 熔岩幼龙。',
    lv3: '限 3 次，召唤 5/5 熔岩幼龙',
    lvlText: (l: Lvl) => `自身或前邻实际受伤存活时（限 ${l} 次），在队首召唤 1 只 ${[2, 3, 5][l - 1]}/${[2, 3, 5][l - 1]} 熔岩幼龙。`,
    on: {
      damaged(s, u, p, A) {
        if (!p.unit || p.unit.hp <= 0 || p.unit.dead || (p.unit !== u && A.ahead(s, u) !== p.unit)) return;
        if (!A.useOnce(u, 'incubate', u.lvl)) return;
        const st = byLvl(u, [2, 3, 5]);
        A.summon(s, u.side, 'v4_drakelet', 1, 'front', u, undefined, undefined, undefined, { exactAtk: st, exactMaxHp: st });
      },
    },
  });

  v4({
    id: 'v4_rex', name: '合巢暴龙', faction: 'magma', tier: 4, role: '溢出合巢', pos: 'back',
    atk: 3, hp: 5, art: 'm_rex',
    text: '开战队首召 1 只 2/2（3/3、4/4）熔岩幼龙；友方【召唤溢出】时将其 50%/75%/100% 攻血并入 1 号位。',
    lv3: '召 4/4 幼龙，召唤溢出 100% 攻血并入 1 号位',
    lvlText: (l: Lvl) => `开战队首召 1 只 ${l + 1}/${l + 1} 熔岩幼龙；友方【召唤溢出】时将其 ${[50, 75, 100][l - 1]}% 攻血并入 1 号位。`,
    on: {
      start(s, u, _p, A) {
        const st = u.lvl + 1;
        A.summon(s, u.side, 'v4_drakelet', 1, 'front', u, undefined, undefined, undefined, { exactAtk: st, exactMaxHp: st });
      },
      summonFail(s, u, p, A) {
        if (p.side !== u.side || !p.unit) return;
        const f = A.line(s, u.side).find((x) => !x.dead && !x.obstacle);
        if (!f) return;
        const r = byLvl(u, [0.5, 0.75, 1]);
        A.buff(s, f, Math.ceil(A.effAtk(s, p.unit) * r), Math.ceil(p.unit.maxHp * r));
      },
    },
  });

  v4({
    id: 'v4_worm', name: '裂甲岩虫', faction: 'magma', tier: 4, role: '蓄力破甲', pos: 'front',
    atk: 4, hp: 7, art: 'd_worm',
    charge: () => 2,
    text: '受击存活或交锋后【蓄力】+1；蓄满 2 时震击敌前 2 格（自身攻击力）并破甲 1/2/3。',
    lv3: '震击敌前 2 格并破甲 3',
    lvlText: (l: Lvl) => `受击存活或交锋后【蓄力】+1；蓄满 2 时震击敌前 2 格（自身攻击力）并破甲 ${l}。`,
    fire(s, u, A) {
      const dmg = A.effAtk(s, u);
      for (const e of frontDistinctSlots(s, opp(u), 2, A)) {
        A.physicalBurst(s, u, e, dmg, '裂甲震击', u.lvl);
      }
    },
    on: {
      damaged(s, u, p, A) {
        if (me(u, p) && u.hp > 0 && !u.dead) A.addCharge(s, u, 1);
      },
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_imp', name: '赤甲狂武士', faction: 'magma', tier: 5, role: '狂怒吸血', pos: 'front',
    atk: 5, hp: 7, art: 'a_imp',
    text: '友军每次实际受伤存活，自身本场 +1/+2/+3 攻；普攻恢复造成伤害 50% 的生命。',
    lv3: '友军每次受伤存活自身 +3 攻',
    lvlText: (l: Lvl) => `友军每次实际受伤存活，自身本场 +${l} 攻；普攻恢复造成伤害 50% 的生命。`,
    on: {
      damaged(s, u, p, A) {
        if (A.isAlly(u, p.unit) && p.unit && p.unit.hp > 0 && !p.unit.dead && !p.unit.obstacle) {
          A.buff(s, u, u.lvl, 0);
        }
        if (p.src === u && p.unit?.side !== u.side && (p.amount ?? 0) > 0 && !u.dead) {
          const leech = Math.floor((p.amount ?? 0) * 0.5);
          if (leech > 0) A.heal(s, u, leech);
        }
      },
    },
  });

  v4({
    id: 'v4_heart', name: '万兽之母', faction: 'magma', tier: 5, role: '狂兽统帅', pos: 'back',
    size: 2, atk: 8, hp: 19, art: 'm_heart',
    text: '开战及每 2 轮末：其他友军 +1/+1、+2/+2、+3/+3 并受 1 穿盾伤，再于队首召 4/4、6/6、9/9 熔岩幼龙。',
    lv3: '其他友军 +3/+3 并受 1 穿盾伤，召 9/9 熔岩幼龙',
    lvlText: (l: Lvl) => `开战及每 2 轮末：其他友军 +${l}/+${l} 并受 1 穿盾伤，再于队首召 ${[4, 6, 9][l - 1]}/${[4, 6, 9][l - 1]} 熔岩幼龙。`,
    on: {
      start(s, u, _p, A) {
        for (const a of A.allies(s, u)) {
          if (a === u || a.obstacle) continue;
          A.buff(s, a, u.lvl, u.lvl);
          A.injure(s, a, 1, u, 'sacrifice', true);
        }
        const st = byLvl(u, [4, 6, 9]);
        A.summon(s, u.side, 'v4_drakelet', 1, 'front', u, undefined, undefined, undefined, { exactAtk: st, exactMaxHp: st });
      },
      afterClash(s, u, _p, A) {
        if (s.round % 2 !== 0) return;
        for (const a of A.allies(s, u)) {
          if (a === u || a.obstacle) continue;
          A.buff(s, a, u.lvl, u.lvl);
          A.injure(s, a, 1, u, 'sacrifice', true);
        }
        const st = byLvl(u, [4, 6, 9]);
        A.summon(s, u.side, 'v4_drakelet', 1, 'front', u, undefined, undefined, undefined, { exactAtk: st, exactMaxHp: st });
      },
    },
  });

  // ================= 6. 荒漠·行商（12 张 · 2 / 3 / 3 / 2 / 2） =================
  v4({
    id: 'v4_artificer', name: '宫廷饰匠', faction: 'desert', tier: 1, role: '极简锚点', pos: 'back',
    atk: 1, hp: 2, art: 'd_artificer',
    text: '出售时：共获得 2 / 4 / 6 金币。',
    lv3: '出售共获得 6 金币',
    lvlText: (l: Lvl) => `出售时：共获得 ${l * 2} 金币。`,
  });

  v4({
    id: 'v4_grenadier', name: '荒漠掷弹兵', faction: 'desert', tier: 1, role: '蓄力清杂', pos: 'mid',
    atk: 2, hp: 3, art: 'n_grenadier',
    charge: () => 2,
    text: '交锋后【蓄力】+1；蓄满 2 时对敌前 2 格各施放 2/3/5 点法伤。',
    lv3: '对敌前 2 格各施放 5 点法伤',
    lvlText: (l: Lvl) => `交锋后【蓄力】+1；蓄满 2 时对敌前 2 格各施放 ${[2, 3, 5][l - 1]} 点法伤。`,
    fire(s, u, A) {
      const dmg = byLvl(u, [2, 3, 5]);
      for (const e of frontDistinctSlots(s, opp(u), 2, A)) A.castDamage(s, u, e, dmg, '掷弹');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_howler', name: '沙嚎护商犬', faction: 'desert', tier: 2, role: '刷店成长', pos: 'front',
    atk: 2, hp: 3, art: 'd_howler',
    text: '整备每刷新 1 次酒馆，永久 +1/+0、+1/+1、+2/+1（每节点限 2 次，重试不计）。',
    lv3: '每次刷新永久 +2/+1（每节点限 2 次）',
    lvlText: (l: Lvl) => `整备每刷新 1 次酒馆，永久 +${l === 3 ? 2 : 1}/+${l >= 2 ? 1 : 0}（每节点限 2 次，重试不计）。`,
  });

  v4({
    id: 'v4_dervish', name: '旋刃沙灵', faction: 'desert', tier: 2, role: '极简胚子', pos: 'front',
    atk: 1, hp: 4, art: 'd_dervish',
    text: '【连击】1 / 2 / 3（普攻额外攻击 1/2/3 次）。',
    lv3: '【连击】3',
    lvlText: (l: Lvl) => `【连击】${l}（普攻额外攻击 ${l} 次）。`,
    on: {
      beforeAttack(_s, u) {
        u.combo = Math.max(u.combo, u.lvl);
      },
    },
  });

  v4({
    id: 'v4_goldob', name: '金焰方尖碑', faction: 'desert', tier: 2, role: '蓄力方尖碑', pos: 'front',
    atk: 0, hp: 6, obstacle: true, art: 'd_goldob',
    text: '开战：使后邻获 3/5/8 护盾且【蓄力】+1；亡语：使全队【蓄力】+1。',
    lv3: '开战使后邻获 8 护盾且蓄力 +1',
    lvlText: (l: Lvl) => `开战：使后邻获 ${[3, 5, 8][l - 1]} 护盾且【蓄力】+1；亡语：使全队【蓄力】+1。`,
    on: {
      start(s, u, _p, A) {
        const b = A.back(s, u);
        if (!b) return;
        A.addShield(s, b, byLvl(u, [3, 5, 8]));
        A.addCharge(s, b, 1);
      },
      death(s, u, _p, A) {
        for (const a of A.allies(s, u)) A.addCharge(s, a, 1);
      },
    },
  });

  v4({
    id: 'v4_dunecaster', name: '沙丘法师', faction: 'desert', tier: 3, role: '余金定投', pos: 'mid',
    atk: 2, hp: 4, art: 'd_dunecaster',
    text: '余金 ≥ 2 出战：使前邻获 2/3/5 护盾，且永久 +1/+1、+1/+2、+2/+2（每节点限 1 次）。',
    lv3: '使前邻获 5 护盾且永久 +2/+2',
    lvlText: (l: Lvl) => `余金 ≥ 2 出战：使前邻获 ${[2, 3, 5][l - 1]} 护盾，且永久 +${l === 3 ? 2 : 1}/+${l >= 2 ? 2 : 1}（每节点限 1 次）。`,
    on: {
      start(s, u, _p, A) {
        if (A.effGold(s) < 2) return;
        const f = A.ahead(s, u);
        if (!f) return;
        A.addShield(s, f, byLvl(u, [2, 3, 5]));
        if (!f.obstacle) {
          const ga = u.lvl === 3 ? 2 : 1;
          const gh = u.lvl >= 2 ? 2 : 1;
          A.buff(s, f, ga, gh, { src: u.uid, why: 'mentor' });
          recordTargetGrowth(s, u, f, ga, gh, 'dunecaster', 1);
        }
      },
    },
  });

  v4({
    id: 'v4_zenrui', name: '撑伞旅商', faction: 'desert', tier: 3, role: '升星犒赏', pos: 'back',
    atk: 2, hp: 4, art: 'n_zenrui',
    text: '友军【升星】或完成【授勋】时，使其永久 +2/+2、+3/+3、+5/+5。',
    lv3: '使其永久 +5/+5',
    lvlText: (l: Lvl) => `友军【升星】或完成【授勋】时，使其永久 +${[2, 3, 5][l - 1]}/+${[2, 3, 5][l - 1]}。`,
  });

  v4({
    id: 'v4_zyx', name: '藏宝行商', faction: 'desert', tier: 3, role: '替补孵化', pos: 'back',
    atk: 2, hp: 2, art: 'n_zyx',
    text: '位于替补席时，每经历 1 场节点首战永久 +2/+2、+3/+3、+5/+5（限 3 场）。',
    lv3: '每场永久 +5/+5（限 3 场）',
    lvlText: (l: Lvl) => `位于替补席时，每经历 1 场节点首战永久 +${[2, 3, 5][l - 1]}/+${[2, 3, 5][l - 1]}（限 3 场）。`,
  });

  v4({
    id: 'v4_golem', name: '符砂魔像', faction: 'desert', tier: 4, role: '蓄力重炮', pos: 'back',
    atk: 4, hp: 6, art: 'e_golem',
    charge: () => 3,
    text: '交锋后【蓄力】+1；蓄满 3 时对敌首尾施放自身攻击力法伤（2★ 起留 1 蓄力）。',
    lv3: '对敌全体施放自身攻击力法伤，释放后留 1 蓄力',
    lvlText: (l: Lvl) => `交锋后【蓄力】+1；蓄满 3 时对敌${l === 3 ? '全体' : '首尾'}施放自身攻击力法伤${l >= 2 ? '（释放后留 1 蓄力）' : ''}。`,
    fire(s, u, A) {
      const dmg = A.effAtk(s, u);
      for (const e of frontEnds(s, opp(u), u.lvl >= 3, A)) A.castDamage(s, u, e, dmg, '符砂炮');
      if (u.lvl >= 2) u.charge = Math.max(u.charge, 1);
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_hourglass', name: '日钢司时卫', faction: 'desert', tier: 4, role: '蓄力共振', pos: 'front',
    atk: 4, hp: 8, art: 'd_hourglass',
    text: '友军释放【蓄力】技能时：自身获 2/3/5 护盾并对敌首追击 1 次（每轮限 2/3/4 次）。',
    lv3: '获 5 护盾并追击敌首（每轮限 4 次）',
    lvlText: (l: Lvl) => `友军释放【蓄力】技能时：自身获 ${[2, 3, 5][l - 1]} 护盾并对敌首追击 1 次（每轮限 ${l + 1} 次）。`,
    on: {
      chargeFired(s, u, p, A) {
        if (!A.isAlly(u, p.unit)) return;
        if (!A.useOnce(u, 'hg_' + s.round, u.lvl + 1)) return;
        A.addShield(s, u, byLvl(u, [2, 3, 5]));
        if (!u.stun) A.extraAttack(s, u, () => A.enemyFront(s, u), { label: '司时追击' });
      },
    },
  });

  v4({
    id: 'v4_pharaoh', name: '胡狼法老', faction: 'desert', tier: 5, role: '余金统帅', pos: 'mid',
    atk: 5, hp: 7, art: 'd_pharaoh',
    text: '开战每有 1 枚余金（上限 5 金）：自身本场 +1/+1、+2/+2、+3/+3，且开战使全队【蓄力】+1。',
    lv3: '每枚余金 +3/+3，开战使全队【蓄力】+2',
    lvlText: (l: Lvl) => `开战每有 1 枚余金（上限 5 金）：自身本场 +${l}/+${l}，且开战使全队【蓄力】+${l === 3 ? 2 : 1}。`,
    on: {
      start(s, u, _p, A) {
        const coins = Math.min(5, A.effGold(s));
        if (coins > 0) A.buff(s, u, coins * u.lvl, coins * u.lvl);
        const chg = u.lvl >= 3 ? 2 : 1;
        for (const a of A.allies(s, u)) A.addCharge(s, a, chg);
      },
    },
  });

  v4({
    id: 'v4_statue', name: '巨岩泰坦', faction: 'desert', tier: 5, role: '共鸣巨像', pos: 'back',
    size: 2, atk: 8, hp: 19, art: 't_statue',
    charge: () => 3,
    text: '交锋后及其他友军释放【蓄力】技能时自身【蓄力】+1；蓄满 3 时对敌全体施法 5/8/12 点。',
    lv3: '对敌全体施法 12 点',
    lvlText: (l: Lvl) => `交锋后及其他友军释放【蓄力】技能时自身【蓄力】+1；蓄满 3 时对敌全体施法 ${[5, 8, 12][l - 1]} 点。`,
    fire(s, u, A) {
      const dmg = byLvl(u, [5, 8, 12]);
      for (const e of A.line(s, opp(u)).filter((x) => !x.dead)) A.castDamage(s, u, e, dmg, '泰坦轰鸣');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
      chargeFired(s, u, p, A) {
        if (ally(u, p)) A.addCharge(s, u, 1);
      },
    },
  });

  // ================= 7. 精锐中立（12 张 · 2 / 4 / 3 / 3 / 0） =================
  v4({
    id: 'v4_sworn', name: '誓盾佣兵', faction: 'neutral', tier: 1, role: '极简标尺', pos: 'front',
    atk: 2, hp: 7, armor: 1, armorByLvl: [1, 2, 3], art: 'n_sworndef',
    text: '护甲 1 / 2 / 3。',
    lv3: '护甲 3',
    lvlText: (l: Lvl) => `护甲 ${l}。`,
  });

  v4({
    id: 'v4_oracle', name: '护旗先知', faction: 'neutral', tier: 1, role: '极简标尺', pos: 'mid',
    atk: 1, hp: 4, art: 'n_oracle',
    text: '开战：使前邻本场 +2 / +3 / +5 攻。',
    lv3: '使前邻本场 +5 攻',
    lvlText: (l: Lvl) => `开战：使前邻本场 +${[2, 3, 5][l - 1]} 攻。`,
    on: {
      start(s, u, _p, A) {
        const f = A.ahead(s, u);
        if (f && !f.obstacle) A.buff(s, f, byLvl(u, [2, 3, 5]), 0);
      },
    },
  });

  v4({
    id: 'v4_needler', name: '穿刺佣兵', faction: 'neutral', tier: 2, role: '极简胚子', pos: 'front',
    atk: 3, hp: 4, armorShred: 1, armorShredByLvl: [1, 2, 3], art: 'n_pirate',
    text: '攻击附带破甲 1 / 2 / 3（可削至负护甲）。',
    lv3: '攻击附带破甲 3',
    lvlText: (l: Lvl) => `攻击附带破甲 ${l}（可削至负护甲）。`,
  });

  v4({
    id: 'v4_guard', name: '重盾护卫', faction: 'neutral', tier: 2, role: '极简锚点', pos: 'mid',
    atk: 2, hp: 6, art: 'n_rejuv',
    taunt: () => 'backOne',
    text: '【援护】后邻；开战获得 1 / 2 / 3 层格挡。',
    lv3: '开战获得 3 层格挡',
    lvlText: (l: Lvl) => `【援护】后邻；开战获得 ${l} 层格挡。`,
    on: {
      start(s, u, _p, A) {
        A.addBlock(s, u, u.lvl);
      },
    },
  });

  v4({
    id: 'v4_mindwarp', name: '破法猎手', faction: 'neutral', tier: 2, role: '驱散禁疗', pos: 'mid',
    atk: 2, hp: 4, startPhase: 'dispel', art: 'n_mindwarp',
    text: '开战及每 2 轮攻击前：消去敌前 1 / 2 / 3 格护盾与格挡，并施加【重伤】。',
    lv3: '作用于敌前 3 格',
    lvlText: (l: Lvl) => `开战及每 2 轮攻击前：消去敌前 ${l} 格护盾与格挡，并施加【重伤】。`,
    on: {
      start(s, u, _p, A) {
        for (const e of frontDistinctSlots(s, opp(u), u.lvl, A)) {
          A.clearShield(s, e);
          A.clearBlock(s, e);
          A.wound(s, e);
        }
      },
      beforeAttack(s, u, _p, A) {
        if (s.round % 2 !== 0) return;
        for (const e of frontDistinctSlots(s, opp(u), u.lvl, A)) {
          A.clearShield(s, e);
          A.clearBlock(s, e);
          A.wound(s, e);
        }
      },
    },
  });

  v4({
    id: 'v4_whistler', name: '鸣镝射手', faction: 'neutral', tier: 2, role: '蓄力点尾', pos: 'back',
    atk: 2, hp: 4, art: 'n_whistler',
    charge: () => 2,
    text: '交锋后【蓄力】+1；蓄满 2 时对敌尾施放 3 / 5 / 8 点法伤。',
    lv3: '对敌尾施放 8 点法伤',
    lvlText: (l: Lvl) => `交锋后【蓄力】+1；蓄满 2 时对敌尾施放 ${[3, 5, 8][l - 1]} 点法伤。`,
    fire(s, u, A) {
      A.castDamage(s, u, () => A.enemyTail(s, u), byLvl(u, [3, 5, 8]), '鸣镝');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_talon', name: '战爪猎手', faction: 'neutral', tier: 3, role: '拉尾斩首', pos: 'mid',
    atk: 3, hp: 4, startPhase: 'dispel', art: 's_lord',
    text: '开战：将敌尾拉至敌首，并对其施放 2 / 4 / 6 点法伤。',
    lv3: '拉拽并施放 6 点法伤',
    lvlText: (l: Lvl) => `开战：将敌尾拉至敌首，并对其施放 ${l * 2} 点法伤。`,
    on: {
      start(s, u, _p, A) {
        const raw = A.enemyTail(s, u);
        if (!raw) return;
        const t = A.redirect(s, raw, 'pull');
        A.pullToFront(s, t);
        A.castDamage(s, u, t, u.lvl * 2, '利爪');
      },
    },
  });

  v4({
    id: 'v4_justicar', name: '金甲破法者', faction: 'neutral', tier: 3, role: '破稳抑蓄', pos: 'mid',
    atk: 3, hp: 4, startPhase: 'dispel', art: 'n_justicar',
    text: '开战消去敌首【稳固】与【援护】；每轮交锋后使敌最高蓄力 −1（限 1/2/3 次）。',
    lv3: '压制敌方蓄力限 3 次',
    lvlText: (l: Lvl) => `开战消去敌首【稳固】与【援护】；每轮交锋后使敌最高蓄力 −1（限 ${l} 次）。`,
    on: {
      start(s, u, _p, A) {
        const f = A.enemyFront(s, u);
        if (!f) return;
        f.steady = false;
        f.steadyBroken = true;
        f.tauntBroken = true;
        A.log(s, 'dispel', { uid: f.uid, src: u.uid });
      },
      afterClash(s, u, _p, A) {
        if ((u.uses.delay || 0) >= u.lvl) return;
        const E = A.line(s, opp(u)).filter((x) => !x.dead && x.charge > 0);
        if (!E.length) return;
        E.sort((a, b) => b.charge - a.charge);
        u.uses.delay = (u.uses.delay || 0) + 1;
        E[0].charge = Math.max(0, E[0].charge - 1);
        A.log(s, 'delay', { uid: E[0].uid, src: u.uid });
      },
    },
  });

  v4({
    id: 'v4_devourer', name: '噬魂魔仆', faction: 'neutral', tier: 3, role: '稀有吞噬', pos: 'mid',
    atk: 2, hp: 2, shopWeight: 0.5, art: 'a_deep',
    text: '【吞噬】：销毁前邻队员，使随机友军永久获其攻血（2★/3★ 另 +2/+2、+5/+5）。',
    lv3: '吞噬另 +5/+5（未施放出战具亡语：后邻 +6 攻）',
    lvlText: (l: Lvl) =>
      `【吞噬】：销毁前邻队员，使随机友军永久获其攻血${l === 2 ? '（另 +2/+2）' : l === 3 ? '（另 +5/+5）' : ''}。`,
    on: {
      death(s, u, _p, A) {
        const heir = u.heirUid ? s.units[u.heirUid] : A.line(s, u.side)[u.survivingAhead ?? u.deadIdx ?? 0];
        if (heir && !heir.dead && !heir.obstacle) A.buff(s, heir, u.lvl * 2, 0);
      },
    },
  });

  v4({
    id: 'v4_icegolem', name: '寒冰魔像', faction: 'neutral', tier: 4, role: '稳固重卫', pos: 'front',
    atk: 4, hp: 9, armor: 1, armorByLvl: [1, 2, 3], steady: true, art: 'n_icegolem',
    text: '护甲 1 / 2 / 3。开战：使自身与相邻友军获得【稳固】。',
    lv3: '护甲 3，自身与邻格获得【稳固】',
    lvlText: (l: Lvl) => `护甲 ${l}。开战：使自身与相邻友军获得【稳固】。`,
    on: {
      start(s, u, _p, A) {
        u.steady = true;
        const a = A.ahead(s, u), b = A.back(s, u);
        if (a) a.steady = true;
        if (b) b.steady = true;
      },
    },
  });

  v4({
    id: 'v4_akrane', name: '剑圣阿克兰', faction: 'neutral', tier: 4, role: '极简胚子', pos: 'front',
    atk: 5, hp: 6, cleave: true, cleaveRatio: [0.5, 0.75, 1], art: 'e_twin',
    text: '普攻同时对第 2 格敌人造成 50% / 75% / 100% 攻击伤害。',
    lv3: '对第 2 格造成 100% 攻击伤害',
    lvlText: (l: Lvl) => `普攻同时对第 2 格敌人造成 ${[50, 75, 100][l - 1]}% 攻击伤害。`,
  });

  v4({
    id: 'v4_scribe', name: '移魂侍僧', faction: 'neutral', tier: 4, role: '稀有移魂', pos: 'mid',
    atk: 2, hp: 4, shopWeight: 0.4, art: 'n_scribe',
    text: '【移魂】：将前邻老兵的后天常驻加成与传艺转给后邻（2★/3★ 另 +2/+2、+5/+5）。',
    lv3: '移魂另 +5/+5（未施放出战开战给相邻 +8 护盾）',
    lvlText: (l: Lvl) =>
      `【移魂】：将前邻老兵的后天常驻加成与传艺转给后邻${l === 2 ? '（另 +2/+2）' : l === 3 ? '（另 +5/+5）' : ''}。`,
    on: {
      start(s, u, _p, A) {
        const sh = byLvl(u, [3, 5, 8]);
        const a = A.ahead(s, u), b = A.back(s, u);
        if (a) A.addShield(s, a, sh);
        if (b) A.addShield(s, b, sh);
      },
    },
  });

  // ================= V4 首领与独立精灵敌人 =================
  // 一幕首领：狼拳（换绑独立精灵 v_keeper，消除与芬里尔战主同源撞图）
  v4({
    id: 'v4_boss_wolfpunch', name: '狼拳', faction: 'enemy', boss: true, tier: 3, role: '第一幕首领', pos: 'front',
    atk: 2, hp: 16, art: 'v_keeper',
    text: '位于 1 号位时，每轮普攻附带二连击（共 3 段攻击）。', lv3: '—',
    intent: () => '每轮二连击',
    on: {
      beforeAttack(s, u, _p, A) {
        if (A.idx(s, u) === 0) u.combo = 2;
      },
    },
  });

  // 一幕首领 2：沙暴前哨（古碑 e_tomb + 幼年沙豹 d_onyx）
  v4({
    id: 'v4_act1_tomb', name: '风蚀古碑', faction: 'enemy', boss: true, tier: 2, role: '首领随从', pos: 'front',
    atk: 0, hp: 9, obstacle: true, art: 'e_tomb',
    text: '障碍物。每轮交锋后使己方队尾【蓄力】+1。', lv3: '—',
    intent: () => '充能古碑',
    on: {
      afterClash(s, u, _p, A) {
        const tail = A.line(s, u.side).at(-1);
        if (tail && tail !== u) A.addCharge(s, tail, 1);
      },
    },
  });

  v4({
    id: 'v4_act1_panther', name: '沙暴猎豹', faction: 'enemy', boss: true, tier: 3, role: '第一幕首领', pos: 'back',
    atk: 2, hp: 15, art: 'd_onyx',
    charge: () => 3,
    text: '隔碑普攻；交锋后蓄力+1，蓄满 3 对我方前 2 格各施法 4 点。', lv3: '—',
    intent: (x) => `${x.charge}/3 → 前2格 ${Math.floor(4 * x.atkScale)}`,
    fire(s, u, A) {
      const dmg = Math.floor(4 * u.atkScale);
      for (const e of frontDistinctSlots(s, opp(u), 2, A)) A.castDamage(s, u, e, dmg, '沙暴炮');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  // 二幕首领 1：北境巨兽（独立精灵 e_frostq + v_snowman + v_queen，EHP ≈ 62）
  v4({
    id: 'v4_boss_boreal', name: '北境巨兽', faction: 'enemy', boss: true, tier: 4, role: '第二幕首领', pos: 'front',
    size: 2, atk: 4, hp: 30, armor: 1, steady: true, art: 'e_frostq',
    text: '双格横扫 · 护甲 1 · 稳固。每 2 轮交锋后【冰冻】我方 1 号位。', lv3: '—',
    intent: () => '双格横扫·双轮冰冻',
    on: {
      afterClash(s, u, _p, A) {
        if (s.round % 2 === 0) A.freeze(s, A.enemyFront(s, u), u);
      },
    },
  });

  v4({
    id: 'v4_boreal_guard', name: '冰原雪怪', faction: 'enemy', boss: true, tier: 3, role: '首领随从', pos: 'mid',
    atk: 3, hp: 10, art: 'v_snowman',
    text: '开战获得 2 点护盾。', lv3: '—',
    intent: () => '冰原护卫',
    on: {
      start(s, u, _p, A) {
        A.addShield(s, u, 2);
      },
    },
  });

  v4({
    id: 'v4_boreal_seer', name: '霜冠祭司', faction: 'enemy', boss: true, tier: 3, role: '首领随从', pos: 'back',
    atk: 2, hp: 10, art: 'v_queen',
    text: '交锋后治疗最前受伤友军 2 点生命。', lv3: '—',
    intent: () => '治疗前排',
    on: {
      afterClash(s, u, _p, A) {
        const hurt = A.line(s, u.side).find((x) => !x.dead && !x.obstacle && x.hp < x.maxHp);
        if (hurt) A.heal(s, hurt, 2);
      },
    },
  });

  // 二幕首领 2：熔岩巨像（独立精灵 e_warlord + m_bloodcaller + e_pyre，EHP ≈ 64）
  v4({
    id: 'v4_kolossus_vanguard', name: '誓约铁卫', faction: 'enemy', boss: true, tier: 3, role: '首领前卫', pos: 'front',
    atk: 3, hp: 13, armor: 1, art: 'e_warlord',
    text: '护甲 1。开战获得 1 层格挡。', lv3: '—',
    intent: () => '重甲前卫',
    on: {
      start(s, u, _p, A) {
        A.addBlock(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_boss_kolossus', name: '熔岩巨像', faction: 'enemy', boss: true, tier: 4, role: '第二幕首领', pos: 'mid',
    size: 2, atk: 4, hp: 28, steady: true, art: 'm_bloodcaller',
    text: '双格横扫 · 稳固。普攻横扫我方前 2 格并施加 1 层【灼烧】。', lv3: '—',
    intent: () => '双格横扫+灼烧',
    on: {
      clashAttack(s, u, p, A) {
        if (!me(u, p)) return;
        for (const t of frontDistinctSlots(s, opp(u), 2, A)) A.addBurn(s, t, 1);
      },
    },
  });

  v4({
    id: 'v4_kolossus_pyre', name: '炎血术士', faction: 'enemy', boss: true, tier: 3, role: '首领随从', pos: 'back',
    atk: 2, hp: 10, art: 'e_pyre',
    charge: () => 2,
    text: '交锋后蓄力+1；蓄满 2 对我方队尾施法 4 点。', lv3: '—',
    intent: (x) => `${x.charge}/2 → 队尾 ${Math.floor(4 * x.atkScale)}`,
    fire(s, u, A) {
      const tail = A.enemyTail(s, u);
      if (tail) A.castDamage(s, u, tail, Math.floor(4 * u.atkScale), '炎血火球');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  // 三幕终局首领 ①：机甲主宰（EHP ≈ 106）
  v4({
    id: 'v4_mech_chassis', name: '机甲底盘', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'front',
    atk: 2, hp: 20, armor: 2, steady: true, art: 'e_shield',
    taunt: () => 'adjacent',
    text: '护甲 2 · 稳固 · 援护相邻部件 · 开战获得 2 层格挡。', lv3: '—',
    intent: () => '重甲援护邻格',
    on: {
      start(s, u, _p, A) {
        A.addBlock(s, u, 2);
      },
    },
  });

  v4({
    id: 'v4_mech_sword', name: '机甲剑臂', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'mid',
    atk: 5, hp: 14, cleave: true, art: 'l_caliber',
    text: '普攻顺劈我方前 2 格。', lv3: '—',
    intent: () => '顺劈前2格',
  });

  v4({
    id: 'v4_mech_cannon', name: '机甲主炮', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'back',
    atk: 2, hp: 12, art: 'n_mechcannon',
    charge: () => 3,
    text: '交锋后蓄力+1；蓄满 3 对我方 1 号位施法 7 点。', lv3: '—',
    intent: (x) => `${x.charge}/3 → 1号位 ${Math.floor(7 * x.atkScale)}`,
    fire(s, u, A) {
      A.castDamage(s, u, () => A.enemyFront(s, u), Math.floor(7 * u.atkScale), '主炮');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  v4({
    id: 'v4_mech_wing', name: '机甲机翼', faction: 'enemy', boss: true, mechPart: true, tier: 4, role: '主宰部位', pos: 'back',
    atk: 2, hp: 12, art: 'v_wyvern',
    text: '每 2 轮交锋后【冰冻】我方 1 号位。', lv3: '—',
    intent: () => '每2轮冰冻1号位',
    on: {
      afterClash(s, u, _p, A) {
        if (s.round % 2 === 0) A.freeze(s, A.enemyFront(s, u), u);
      },
    },
  });

  v4({
    id: 'v4_mech_prime', name: '机甲主宰·Prime', faction: 'enemy', boss: true, tier: 5, role: '终幕二阶段', pos: 'front',
    size: 2, atk: 6, hp: 24, armor: 1, steady: true, art: 'm_titan',
    text: '双格横扫 · 护甲 1 · 稳固。普攻横扫前 2 格并挂 1 灼烧，登场使其余存活部件 +1/+1。', lv3: '—',
    intent: () => '双格横扫+灼烧',
    on: {
      clashAttack(s, u, p, A) {
        if (!me(u, p)) return;
        for (const t of frontDistinctSlots(s, opp(u), 2, A)) A.addBurn(s, t, 1);
      },
    },
  });

  // 三幕终局首领 ②：沙豹与碑（EHP ≈ 104）
  v4({
    id: 'v4_boss_tomb', name: '沙暴古碑', faction: 'enemy', boss: true, tier: 4, role: '终局首领', pos: 'front',
    atk: 0, hp: 28, armor: 1, obstacle: true, art: 'e_tomb',
    text: '障碍物 · 护甲 1。每轮首次指向黄金沙豹的单体远程技能（施法 / 狙击 / 拉拽）改为命中本碑。', lv3: '—',
    intent: () => '每轮首拦远程',
  });

  v4({
    id: 'v4_boss_tomb_broken', name: '残破古碑', faction: 'enemy', boss: true, tier: 3, role: '重建古碑', pos: 'front',
    atk: 0, hp: 14, armor: 0, obstacle: true, art: 'e_tomb',
    text: '障碍物（半血重建，0 护甲）。每轮首次指向黄金沙豹的单体远程技能改为命中本碑。', lv3: '—',
    intent: () => '残碑首拦远程',
  });

  v4({
    id: 'v4_boss_panther', name: '黄金沙豹', faction: 'enemy', boss: true, tier: 5, role: '终局首领', pos: 'back',
    atk: 6, hp: 58, armor: 1, art: 'd_onyx',
    charge: () => 3,
    text: '护甲 1 · 隔着古碑每轮普攻 1 号位。蓄满 3 轰前 2 格各 7 法伤（第 3 轮首炮若碑存则满疗古碑并 +2 攻，若碑碎则落空破绽 1 轮并重建半血残碑）。',
    lv3: '—',
    intent: (x) => `${x.charge}/3 → 前2格 ${Math.floor(7 * x.atkScale)}`,
    fire(s, u, A) {
      if (!u.uses.firstCannonDone) {
        u.uses.firstCannonDone = 1;
        const tomb = A.line(s, u.side).find((x) => !x.dead && x.id === 'v4_boss_tomb');
        if (tomb) {
          const miss = tomb.maxHp - tomb.hp;
          if (miss > 0) {
            tomb.hp = tomb.maxHp;
            A.log(s, 'heal', { uid: tomb.uid, n: miss });
          }
          A.buff(s, u, 2, 0);
        } else {
          u.flawRounds = 2; // 本轮末减 1，保证下一整轮处于破绽（受伤 +2）
          A.log(s, 'pantherFlaw', { uid: u.uid });
          if (!s.obeliskRebuilt) {
            s.obeliskRebuilt = true;
            A.summon(s, u.side, 'v4_boss_tomb_broken', 1, 'front', u, u.scale, u.atkScale);
          }
          return;
        }
      }
      const dmg = Math.floor(7 * u.atkScale);
      for (const e of frontDistinctSlots(s, opp(u), 2, A)) A.castDamage(s, u, e, dmg, '沙暴炮');
    },
    on: {
      afterClash(s, u, _p, A) {
        A.addCharge(s, u, 1);
      },
    },
  });

  // 三幕终局首领 ③：噬魂双卫（EHP ≈ 108）
  v4({
    id: 'v4_soul_guard1', name: '镇魂首卫', faction: 'enemy', boss: true, tier: 4, role: '终局前卫', pos: 'front',
    atk: 4, hp: 24, armor: 1, art: 'e_nightk',
    text: '护甲 1。在场时【封印】玩家起始第 2 受击格的全部技能，首卫阵亡立即解封。', lv3: '—',
    intent: () => '封印起始2号格',
  });

  v4({
    id: 'v4_soul_guard2', name: '裂魂次卫', faction: 'enemy', boss: true, tier: 4, role: '终局次卫', pos: 'mid',
    atk: 5, hp: 22, steady: true, art: 'a_nightmare',
    text: '稳固。每 2 轮横扫我方前 2 格各 4 伤；亡语：至少留出 1 次英雄号令窗口后，使领主预告对 1 号位发动 12 点【噬魂重击】。',
    lv3: '—',
    intent: () => '双轮横扫·亡语重击',
    on: {
      beforeAttack(s, u, _p, A) {
        if (s.round % 2 !== 0) return;
        const targets = frontDistinctSlots(s, opp(u), 2, A);
        if (!targets.length) return;
        const power = Math.floor(4 * u.atkScale);
        A.log(s, 'intent', { src: u.uid, targets: targets.map((t) => t.uid), label: '裂魂横扫' });
        for (const t of targets) A.physicalBurst(s, u, t, power, '裂魂横扫');
      },
      death(s) {
        // 无论死于交锋还是号令窗口，均保底留出 1 次完整新英雄号令窗口后再结算 12 伤重击
        s.nextSoulCrushRound = s.phase === 'window' ? s.round + 2 : s.round + 1;
      },
    },
  });

  v4({
    id: 'v4_soul_lord', name: '噬魂领主', faction: 'enemy', boss: true, tier: 5, role: '终局首领', pos: 'back',
    atk: 6, hp: 48, armor: 1, art: 'e_void',
    text: '护甲 1。前卫在场时每 3 轮对队尾施法 6 点；登首后每 3 轮吸取队尾 5 点生命，并响应次卫亡语发动 12 点【噬魂重击】。',
    lv3: '—',
    intent: () => '袭尾·噬魂重击',
    on: {
      beforeAttack(s, u, _p, A) {
        if (s.nextSoulCrushRound === s.round) {
          s.nextSoulCrushRound = undefined;
          let v = A.enemyFront(s, u);
          if (v) {
            v = A.redirect(s, v, 'snipe');
            v = A.intercept(s, v, Math.floor(12 * u.atkScale));
            A.log(s, 'intent', { src: u.uid, targets: [v.uid], label: '噬魂重击' });
            A.physicalBurst(s, u, v, Math.floor(12 * u.atkScale), '噬魂重击');
          }
        }
        if (s.round % 3 !== 0) return;
        const tail = A.enemyTail(s, u);
        if (!tail) return;
        if (A.idx(s, u) > 0) {
          A.castDamage(s, u, tail, Math.floor(6 * u.atkScale), '暗影袭尾');
        } else {
          const drainAmt = Math.floor(5 * u.atkScale);
          A.castDamage(s, u, tail, drainAmt, '汲魂');
          A.heal(s, u, drainAmt);
        }
      },
    },
  });
}
