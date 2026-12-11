// v2 遗物目录（按 CONTENT-DESIGN.md 第 10 章，首批 16 件：四流派放大器 + 通用规则 + 经济）。
import type { Rng } from './teams';

export type RelicGroup = 'shield' | 'blade' | 'abyss' | 'frost' | 'common' | 'econ';

export interface RelicDef {
  id: string;
  name: string;
  group: RelicGroup;
  text: string;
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
  // 通用规则
  r_drum:     { id: 'r_drum',     name: '行军鼓',   group: 'common', text: '扩编：己方战斗容量 +1，但开战时全队 −1 血量（至少留 1 血）' },
  r_lantern:  { id: 'r_lantern',  name: '守夜灯',   group: 'common', text: '疲劳推迟 3 轮触发' },
  r_rearguard:{ id: 'r_rearguard',name: '后卫徽章', group: 'common', text: '队尾友军开战时获得 1 层格挡与 1 点护甲' },
  r_vanguard: { id: 'r_vanguard', name: '先锋旗',   group: 'common', text: '1 号位友军开战时 +2 伤害' },
  r_sandtable:{ id: 'r_sandtable',name: '战术沙盘', group: 'common', text: '英雄能量上限 +1' },
  r_urgent:   { id: 'r_urgent',   name: '急令',     group: 'common', text: '英雄开战时 +2 能量' },
  // 经济与成长
  r_pouch:    { id: 'r_pouch',    name: '钱袋',     group: 'econ',   text: '每场战斗额外 +1 金币' },
  r_member:   { id: 'r_member',   name: '会员券',   group: 'econ',   text: '每次整备第 1 次刷新免费' },
  r_bounty:   { id: 'r_bounty',   name: '赏金令',   group: 'econ',   text: '精英战胜利额外 +5 金币' },
  r_contract: { id: 'r_contract', name: '雇佣契约', group: 'econ',   text: '手牌位 +1' },
  r_shelf:    { id: 'r_shelf',    name: '双倍货架', group: 'econ',   text: '酒馆货架 +1' },
  r_manual:   { id: 'r_manual',   name: '学徒手册', group: 'econ',   text: '每场战斗胜利多获得 1 点经验' },
};

export const RELIC_LIST: RelicDef[] = Object.values(RELICS);

export function rollRelicChoices(owned: string[], rng: Rng, count = 3): RelicDef[] {
  const pool = RELIC_LIST.filter((r) => !owned.includes(r.id));
  const out: RelicDef[] = [];
  const copy = pool.slice();
  while (out.length < count && copy.length) {
    const i = Math.floor(rng() * copy.length);
    out.push(copy.splice(i, 1)[0]);
  }
  return out;
}
