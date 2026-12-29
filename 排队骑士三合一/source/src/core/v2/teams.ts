// v2 组队、机制遭遇、精英词缀与正式首领（按 CONTENT-DESIGN.md §11.3、§11.4）。
// 随机组队（makeTeam / makeEncounter）保持与 prototype/teams.js 100% 一致，供对等测试与平衡模拟使用。
import { POOL } from './cards';
import type { AffixId, Faction, Lvl, UnitSpec } from './types';

export type StageKey = 'early' | 'mid' | 'late';
export interface Stage { key: StageKey; name: string; tiers: number[]; lvls: Lvl[]; giant: boolean }

export const STAGES: Stage[] = [
  { key: 'early', name: '第一幕（1～2 阶，1 级）', tiers: [1, 2], lvls: [1], giant: false },
  { key: 'mid', name: '第二幕（1～3 阶，1～2 级）', tiers: [1, 2, 3], lvls: [1, 1, 2], giant: false },
  { key: 'late', name: '第三幕（2～5 阶，1～3 级，含巨型）', tiers: [2, 3, 4, 5], lvls: [1, 2, 2, 3], giant: true },
];

export type Rng = () => number;

export function mulberry(seed: number): Rng {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

const POS = { front: 0, mid: 1, back: 2 } as const;

// 精英词缀目录（CONTENT-DESIGN.md §11.3）
export interface AffixDef { id: AffixId; name: string; text: string }
export const AFFIXES: Record<AffixId, AffixDef> = {
  silencer:   { id: 'silencer',   name: '沉默者', text: '开战时沉默玩家 2 号位（清除技能、光环与亡语）' },
  suppressor: { id: 'suppressor', name: '压制者', text: '本场玩家战斗容量 −1' },
  shatterer:  { id: 'shatterer',  name: '碎甲者', text: '敌方攻击附带碎盾（清格挡）与破甲 1' },
  corrupter:  { id: 'corrupter',  name: '腐蚀者', text: '敌方攻击命中施加重伤（本场无法被治疗）' },
  haster:     { id: 'haster',     name: '疾令者', text: '敌方蓄力技能每轮额外 +1 充能' },
  banisher:   { id: 'banisher',   name: '放逐者', text: '开战时放逐玩家队尾 2 轮，2 轮后归队' },
  steadfast:  { id: 'steadfast',  name: '磐石',   text: '敌方全体稳固（免疫推拉位移）' },
  undying:    { id: 'undying',    name: '不死',   text: '敌方全体复生（首次阵亡后以 1 血原位复生）' },
};
export const AFFIX_IDS: AffixId[] = Object.keys(AFFIXES) as AffixId[];

// 机制遭遇：一个机制敌人 + 护卫。lvl 按幕替换（第一幕 1 级，第二幕 1～2 级，第三幕 2～3 级）
export const ENCOUNTERS: Record<string, Array<{ id: string }>> = {
  '炮台阵': [{ id: 'golem' }, { id: 'sworn' }, { id: 'cannon' }, { id: 'lion' }],
  '连拳': [{ id: 'puncher' }, { id: 'maiden' }, { id: 'recruit' }, { id: 'fox' }],
  '处刑': [{ id: 'panda' }, { id: 'templar' }, { id: 'reaper' }, { id: 'sunriser' }],
  '噬魂': [{ id: 'soul' }, { id: 'squire' }, { id: 'fanblade' }, { id: 'fox' }],
  '双机制': [{ id: 'puncher' }, { id: 'sworn' }, { id: 'cannon' }],
  '三机制': [{ id: 'soul' }, { id: 'cannon' }, { id: 'reaper' }],
};

/** 遭遇系数：数字 = 血量、伤害同乘；{ hp, atk } = 分开乘 */
export type EncScale = number | { hp: number; atk: number };

// 遭遇的数值强度：按幕给整支遭遇队伍乘一个系数（血量、伤害、施法伤害）。
// 机制决定"怎么打"，系数决定"有多难"。目标：玩家看着敌阵排好站位、不用英雄时胜率约 30%。
// 第三幕血量、伤害分开乘（伤害只吃血量增幅的 25%），否则伤害一起翻倍，战斗只打 4～5 轮。
export const ENC_SCALE: Record<string, Record<StageKey, EncScale>> = {
  '炮台阵': { early: 1.5, mid: 1.35, late: { hp: 2.5, atk: 1.38 } },
  '连拳': { early: 1, mid: 1.3, late: { hp: 2.35, atk: 1.34 } },
  '处刑': { early: 1.45, mid: 1.4, late: { hp: 2.35, atk: 1.34 } },
  '噬魂': { early: 1.1, mid: 1.35, late: { hp: 2.45, atk: 1.36 } },
  '双机制': { early: 1, mid: 1.35, late: { hp: 2.35, atk: 1.34 } },
  '三机制': { early: 0.85, mid: 1, late: { hp: 2.25, atk: 1.31 } },
};

// 5 个正式幕末首领遭遇（CONTENT-DESIGN.md §11.4）
export interface BossEncounterDef {
  id: string;
  name: string;
  act: 0 | 1 | 2;
  units: Array<{ id: string; lvl?: Lvl }>;
  scale: EncScale;
  hint: string;
}

export const BOSS_ENCOUNTERS: Record<string, BossEncounterDef> = {
  wolfpunch: {
    id: 'wolfpunch', name: '狼拳', act: 0,
    units: [{ id: 'boss_wolfpunch', lvl: 1 }, { id: 'squire', lvl: 1 }, { id: 'fox', lvl: 1 }],
    scale: { hp: 1.05, atk: 0.95 },
    hint: '狼拳在 1 号位每轮二连击：用格挡抗住、震退到队尾或冰冻打断',
  },
  sandpanther: {
    id: 'sandpanther', name: '沙豹', act: 0,
    units: [{ id: 'boss_obelisk', lvl: 1 }, { id: 'boss_obelisk', lvl: 1 }, { id: 'boss_sandpanther', lvl: 1 }],
    scale: { hp: 1.0, atk: 0.95 },
    hint: '两座方尖碑在前为沙豹加速蓄力：钩索/狙击直取沙豹，或用迟滞拖慢炮击',
  },
  soulstealer: {
    id: 'soulstealer', name: '噬魂者', act: 1,
    units: [{ id: 'squire', lvl: 2 }, { id: 'crawler', lvl: 2 }, { id: 'nightsorrow', lvl: 2 }, { id: 'boss_soulstealer', lvl: 2 }],
    scale: { hp: 1.25, atk: 1.08 },
    hint: '开战沉默玩家 2 号位，护卫阵亡会不断强化后排噬魂者：用钩索/狙击先切后排或留好控制',
  },
  boreal: {
    id: 'boreal', name: '北境巨兽', act: 1,
    units: [{ id: 'boss_boreal', lvl: 2 }, { id: 'dryad', lvl: 2 }, { id: 'snowchaser', lvl: 2 }],
    scale: { hp: 1.12, atk: 1.02 },
    hint: '3 格巨型横扫 + 稳固免疫位移，每 2 轮冰冻队首：叠护甲/格挡或用破甲/灼烧速杀',
  },
  decepticle: {
    id: 'decepticle', name: '机甲主宰', act: 2,
    units: [{ id: 'mech_chassis', lvl: 2 }, { id: 'mech_sword', lvl: 2 }, { id: 'mech_helm', lvl: 2 }, { id: 'mech_wing', lvl: 2 }],
    scale: { hp: 1.05, atk: 0.98 },
    hint: '多部位首领（底盘重盾/剑臂顺劈/头盔主炮/机翼冰冻）：击破 2 个部位后将召唤 Prime 二阶段形态',
  },
};

export const V4_BOSS_ENCOUNTERS: Record<string, BossEncounterDef> = {
  // V4 精确数值首领（以 1.0× 实值录入 v4Cards.ts，makeBossEncounter 按难度直接缩放）
  v4_wolfpunch: {
    id: 'v4_wolfpunch', name: '狼拳', act: 0,
    units: [{ id: 'v4_boss_wolfpunch', lvl: 1 }, { id: 'v4_squire', lvl: 1 }, { id: 'v4_fox', lvl: 1 }],
    scale: 1,
    hint: '狼拳在 1 号位每轮打满三段攻击：用格挡/高甲前排硬抗，或用冰冻/击退打断连击',
  },
  v4_act1_sand: {
    id: 'v4_act1_sand', name: '沙暴猎豹', act: 0,
    units: [{ id: 'v4_act1_tomb', lvl: 1 }, { id: 'v4_act1_panther', lvl: 1 }],
    scale: 1,
    hint: '风蚀古碑每轮为后排猎豹加速蓄力：速拆古碑，或用远程/拉拽直取猎豹',
  },
  v4_boreal: {
    id: 'v4_boreal', name: '北境巨兽', act: 1,
    units: [{ id: 'v4_boss_boreal', lvl: 1 }, { id: 'v4_boreal_guard', lvl: 1 }, { id: 'v4_boreal_seer', lvl: 1 }],
    scale: 1,
    hint: '北境巨兽(4/30·1甲·稳固·双格横扫)每 2 轮冰冻 1 号位，后排祭司持续治疗：用破甲/重伤压制前排，或直切后排祭司',
  },
  v4_kolossus: {
    id: 'v4_kolossus', name: '熔岩巨像', act: 1,
    units: [{ id: 'v4_kolossus_vanguard', lvl: 1 }, { id: 'v4_boss_kolossus', lvl: 1 }, { id: 'v4_kolossus_pyre', lvl: 1 }],
    scale: 1,
    hint: '誓约铁卫掩护熔岩巨像(4/28·稳固·双格灼烧横扫)与后排炎血术士：先切后排术士，或备足护盾与轮转分摊灼烧',
  },
  v4_decepticle: {
    id: 'v4_decepticle', name: '机甲主宰', act: 2,
    units: [
      { id: 'v4_mech_chassis', lvl: 1 },
      { id: 'v4_mech_sword', lvl: 1 },
      { id: 'v4_mech_cannon', lvl: 1 },
      { id: 'v4_mech_wing', lvl: 1 },
    ],
    scale: 1,
    hint: '底盘(2/20·2甲·稳固·邻格援护·2格挡) + 剑臂(5/14顺劈) + 主炮(3蓄7伤) + 机翼(双轮冰冻)：击破 2 部件召唤双格 Prime(6/24·1甲·灼烧横扫)',
  },
  v4_sandpanther: {
    id: 'v4_sandpanther', name: '沙豹与碑', act: 2,
    units: [{ id: 'v4_boss_tomb', lvl: 1 }, { id: 'v4_boss_panther', lvl: 1 }],
    scale: 1,
    hint: '沙暴古碑(0/28·1甲)每轮首拦指向沙豹的单体远程；第 3 轮首炮若碑尚存则满疗古碑且沙豹+2攻，若碑已碎则炮击落空并暴露破绽(+2易伤)！',
  },
  v4_soulguards: {
    id: 'v4_soulguards', name: '噬魂双卫', act: 2,
    units: [{ id: 'v4_soul_guard1', lvl: 1 }, { id: 'v4_soul_guard2', lvl: 1 }, { id: 'v4_soul_lord', lvl: 1 }],
    scale: 1,
    hint: '镇魂首卫(4/24·1甲)在场封印起始第 2 受击格；裂魂次卫(5/22·稳固)双轮横扫且亡语留出 1 次号令窗口后触发领主 12 伤【噬魂重击】！',
  },
};

export function getBossEncounter(bossId?: string): BossEncounterDef | undefined {
  if (!bossId) return undefined;
  return V4_BOSS_ENCOUNTERS[bossId] ?? BOSS_ENCOUNTERS[bossId];
}

export function makeBossEncounter(bossId: string, factor = 1): UnitSpec[] {
  const b = getBossEncounter(bossId);
  if (!b) throw new Error('unknown boss ' + bossId);
  const rawHp = typeof b.scale === 'number' ? b.scale : b.scale.hp;
  const rawAtk = typeof b.scale === 'number' ? b.scale : b.scale.atk;
  const hp = Number((rawHp * factor).toFixed(2));
  const atk = Number((rawAtk * (1 + (factor - 1) * 0.65)).toFixed(2));
  return b.units.map((u) => ({ id: u.id, lvl: u.lvl ?? 1, scale: hp, atkScale: atk }));
}

export function makeEncounter(name: string, stage: Stage, rnd: Rng, scale: EncScale = ENC_SCALE[name]?.[stage.key] ?? 1): UnitSpec[] {
  const hp = typeof scale === 'number' ? scale : scale.hp, atk = typeof scale === 'number' ? scale : scale.atk;
  const lv: Lvl[] = { early: [1], mid: [1, 2], late: [2, 3] }[stage.key] as Lvl[];
  // 第一幕只带 2 名护卫
  const list = stage.key === 'early' ? ENCOUNTERS[name].slice(0, 3) : ENCOUNTERS[name];
  return list.map((x) => ({ id: x.id, lvl: lv[Math.floor(rnd() * lv.length)], scale: hp, atkScale: atk }));
}

export function makeTeam(stage: Stage, rnd: Rng, faction: Faction | null = null): UnitSpec[] {
  const pool = POOL.filter((c) => stage.tiers.includes(c.tier) && (stage.giant || !c.size) && (!faction || c.faction === faction || c.faction === 'neutral'));
  const team: Array<UnitSpec & { pos: number }> = [];
  let slots = 0, giants = 0;
  for (let tries = 0; tries < 50 && slots < 5; tries++) {
    const c = pool[Math.floor(rnd() * pool.length)];
    const size = c.size || 1;
    if (slots + size > 5 || (size > 1 && giants)) continue;
    if (size > 1) giants++;
    slots += size;
    team.push({ id: c.id, lvl: stage.lvls[Math.floor(rnd() * stage.lvls.length)], pos: POS[c.pos] + rnd() * 0.9 });
  }
  return team.sort((a, b) => a.pos - b.pos).map(({ id, lvl }) => ({ id, lvl }));
}
