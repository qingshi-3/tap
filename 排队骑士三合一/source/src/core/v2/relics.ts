// v2 遗物目录（按 CONTENT-DESIGN.md 第 10 章，26 件：四流派放大器 8 + 通用规则 8 + 经济 6 + 传说破规 4）。
import type { Rng } from './teams';

export type RelicGroup = 'shield' | 'blade' | 'abyss' | 'frost' | 'magma' | 'desert' | 'common' | 'econ' | 'legendary';

export interface RelicDef {
  id: string;
  name: string;
  group: RelicGroup;
  text: string;
  legacy?: boolean;
  v4Only?: boolean;
}

export const RELICS: Record<string, RelicDef> = {
  // 流派放大器（每流派 2 件）
  r_dawn:     { id: 'r_dawn',     name: '晨光圣徽', group: 'shield', text: '每场第一次消耗格挡时，全队获得 1 层格挡' },
  r_bandage:  { id: 'r_bandage',  name: '誓约绷带', group: 'shield', text: '治疗溢出的部分转为临时护盾' },
  r_scroll:   { id: 'r_scroll',   name: '疾影卷轴', group: 'blade',  text: '每场前 3 次己方补位，补位者本场 +2 伤害' },
  r_twin:     { id: 'r_twin',     name: '双刃护符', group: 'blade',  text: '连击的追加攻击伤害 +1' },
  r_bonebell: { id: 'r_bonebell', name: '骨铃',     group: 'abyss',  text: '每场第一个友军亡语额外触发一次' },
  r_pact:     { id: 'r_pact',     name: '冥途契约', group: 'abyss',  text: '每场第 2 名友军阵亡时，全队本场 +1 伤害（每场最多 2 次）' },
  r_frostht:  { id: 'r_frostht',  name: '冰封之心', group: 'frost',  text: '开战时：冰冻敌方 1 号位一轮' },
  r_horn:     { id: 'r_horn',     name: '狼群号角', group: 'frost',  text: '召唤溢出失败时，随机友军本场 +1/+1' },
  // V4 熔岩与荒漠专属放大器（各 2 件）
  r_magma_drum:   { id: 'r_magma_drum',   name: '熔火战鼓', group: 'magma',  text: '每场首次有友军实际受伤存活时，全队本场 +1 攻击', v4Only: true },
  r_dragon_ember: { id: 'r_dragon_ember', name: '龙巢余烬', group: 'magma',  text: '友方非障碍衍生物登场时获得 2 点护盾', v4Only: true },
  r_sand_scale:   { id: 'r_sand_scale',   name: '沙金天平', group: 'desert', text: '出战每有 2 枚余金，1 号位开战获得 3 点护盾（上限 6 金）', v4Only: true },
  r_sundial:      { id: 'r_sundial',      name: '日晷齿轮', group: 'desert', text: '每场首个释放【蓄力】技能的友军立即恢复 1 点蓄力', v4Only: true },
  // 通用规则（旧版 8 件，V4 移除能量制 r_sandtable / r_urgent 保留 6 件）
  r_drum:     { id: 'r_drum',     name: '行军鼓',   group: 'common', text: '扩编：己方战斗容量 +1，但开战时全队 −1 血量（至少留 1 血）' },
  r_lantern:  { id: 'r_lantern',  name: '守夜灯',   group: 'common', text: '疲劳推迟 3 轮触发' },
  r_rearguard:{ id: 'r_rearguard',name: '后卫徽章', group: 'common', text: '队尾友军开战时获得 1 层格挡与 1 点护甲' },
  r_vanguard: { id: 'r_vanguard', name: '先锋旗',   group: 'common', text: '1 号位友军开战时 +2 伤害' },
  r_sandtable:{ id: 'r_sandtable',name: '战术沙盘', group: 'common', text: '英雄能量上限 +1', legacy: true },
  r_urgent:   { id: 'r_urgent',   name: '急令',     group: 'common', text: '英雄开战时 +2 能量', legacy: true },
  r_starchart:{ id: 'r_starchart',name: '星图',     group: 'common', text: '地图上可提前看到本幕所有精英与首领的敌阵与词缀预告' },
  r_ring:     { id: 'r_ring',     name: '坚固盾环', group: 'common', text: '全队护甲 +1，但己方施法伤害 −1' },
  // 经济与成长（6 件）
  r_pouch:    { id: 'r_pouch',    name: '钱袋',     group: 'econ',   text: '每场战斗额外 +1 金币' },
  r_member:   { id: 'r_member',   name: '会员券',   group: 'econ',   text: '每次整备第 1 次刷新免费' },
  r_bounty:   { id: 'r_bounty',   name: '赏金令',   group: 'econ',   text: '精英战胜利额外 +5 金币' },
  r_contract: { id: 'r_contract', name: '雇佣契约', group: 'econ',   text: '手牌位 +1' },
  r_shelf:    { id: 'r_shelf',    name: '双倍货架', group: 'econ',   text: '酒馆货架 +1' },
  r_manual:   { id: 'r_manual',   name: '学徒手册', group: 'econ',   text: '每场战斗胜利多获得 1 点经验' },
  // 传说破规遗物（4 件，V4 用亡魂余响替换葬于队尾）
  r_compass:   { id: 'r_compass',   name: '逆向罗盘', group: 'legendary', text: '【传说】偶数格（2、4 号位）友军的前邻与后邻方向反转' },
  r_ouroboros: { id: 'r_ouroboros', name: '轮回之环', group: 'legendary', text: '【传说】己方队首阵亡后，队尾友军立即轮转到 1 号位；开战时全队血量上限 −25%' },
  r_tailgrave: { id: 'r_tailgrave', name: '葬于队尾', group: 'legendary', text: '【传说】己方亡语召唤物改为进入队尾', legacy: true },
  r_soul_echo: { id: 'r_soul_echo', name: '亡魂余响', group: 'legendary', text: '【传说】每场己方首名阵亡的非障碍正式队员，将自身 50% 攻击力传给当前队首与队尾', v4Only: true },
  r_twincrown: { id: 'r_twincrown', name: '双王冠',   group: 'legendary', text: '【传说】己方 1、2 号位都参与常规交锋，敌方单攻在两者间交替' },
};

export const RELIC_LIST: RelicDef[] = Object.values(RELICS).filter((r) => !r.v4Only);
export const V4_RELIC_LIST: RelicDef[] = Object.values(RELICS).filter((r) => !r.legacy);

const FACTION_GROUPS = new Set<RelicGroup>(['shield', 'blade', 'abyss', 'frost', 'magma', 'desert']);

export function rollRelicChoices(
  owned: string[],
  rng: Rng,
  count = 3,
  includeLegendary = true,
  activeFactions?: string[],
): RelicDef[] {
  const base = activeFactions ? V4_RELIC_LIST : RELIC_LIST;
  const pool = base.filter((r) => {
    if (owned.includes(r.id)) return false;
    if (!includeLegendary && r.group === 'legendary') return false;
    if (activeFactions) {
      if (r.id === 'r_bandage') return activeFactions.includes('shield') || activeFactions.includes('magma');
      if (FACTION_GROUPS.has(r.group)) return activeFactions.includes(r.group);
    }
    return true;
  });
  const out: RelicDef[] = [];
  const copy = pool.slice();
  while (out.length < count && copy.length) {
    const i = Math.floor(rng() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}
