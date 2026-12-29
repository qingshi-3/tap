import type { Drill } from '../core/v2/types';
import { CARDS } from '../core/v2/cards';
import { mulberry } from '../core/v2/teams';
import type { Campaign } from './rules';

export const packSources = ['snowchaser', 'fenrir', 'gravity', 'crawler', 'daemongate'];
export const drills = {
  relay: {
    name: '后援',
    art: 'rl_relay',
    text: '接力成功发动时，接力队员获得每级 2 点护盾。',
    hint: '让二星队员领队，想保护的新人跟在后面。',
  },
  ward: {
    name: '凝霜',
    art: 'sp_shield',
    text: '首次冻住敌人或消耗格挡，触发者获得每级 1 点护盾。',
    hint: '甲虫能抵消部分当次伤害。换成格挡队员也能沿用。',
  },
  feast: {
    name: '薪火',
    art: 'rl_ember',
    text: '首次吞噬者获得每级 1 攻。若亡语先触发，改给最前的队员。',
    hint: '收割者先吞新兵，加攻后再反击。也可让祭司阵亡传攻。',
  },
  rush: {
    name: '突进',
    art: 'eq_banner',
    text: '首次补位加 1 攻。二级时，若有未沉默的补位技能则改加 2 攻。',
    hint: '队首阵亡或换位都能创造机会。灯笼狐会用新攻击施法。',
  },
  pack: {
    name: '群生',
    art: 'eq_tome',
    text: '首次召唤时，新单位每级 +1/+1。满阵失败则给最前的队员。',
    hint: '留空位养灵狼，或满阵让追猎者强化前排。',
  },
} satisfies Record<Drill, { name: string; art: string; text: string; hint: string }>;
export const drillRule = '触发则战后升一级，每战一次，最高二级。重试不升级。合拍的混搭更易被引荐。';
export function needsDrill(c: Campaign) {
  return (c.edition ?? 26) >= 33 && c.edition !== 36 && c.run.act === 1 && c.run.phase === 'map' && !c.drill;
}
// 第二幕抵达时选一次。V3.5 保留一个适配项，其余两项按本局种子抽取。
export function drillFit(c: Campaign, id: Drill) {
  const preferred = {
    ward: ['beetle', 'squire', 'windblade', 'snowchaser', 'drake', 'bonechill', 'seismic', 'icegolem'],
    feast: ['ninemoons', 'gloomchaser'],
    relay: ['squire', 'templar', 'bloodmoon', 'recruit'],
    rush: ['fox', 'stepper', 'fanblade', 'panda', 'windblade'],
    pack: packSources,
  };
  return c.run.team.reduce(
    (score, u) => {
      return score + (preferred[id].includes(u.id) || (id === 'feast' && CARDS[u.id].on?.death) ? u.lvl + 1 : 0);
    },
    id === 'rush' && c.edition !== 35 ? 1 : 0,
  );
}
export function drillOffers(c: Campaign): Drill[] {
  const random = mulberry((c.run.seed ^ 0x178a924b) >>> 0);
  const pool: Drill[] = ['ward', 'feast', 'relay'];
  if (drillFit(c, 'pack') > 0) pool.push('pack');
  if (c.edition === 35) {
    const low = c.run.team.some((u) => u.lvl >= 2 && CARDS[u.id].tier <= 2);
    if (!pool.includes('pack') && low) pool.push('pack');
    pool.push('rush');
    const order = pool.map((id) => ({ id, k: drillFit(c, id) + random() })).sort((a, b) => b.k - a.k);
    const others = order
      .slice(1)
      .map((o) => ({ ...o, k: random() }))
      .sort((a, b) => b.k - a.k);
    return [order[0].id, others[0].id, others[1].id];
  }
  const options = pool.map((id) => ({ id, score: drillFit(c, id) + random() })).sort((a, b) => b.score - a.score);
  const rest = options.slice(1).filter((x) => x.score >= 1 || x.id === 'relay');
  const alternate = rest.length ? rest : options.slice(1);
  return [options[0].id, 'rush', alternate[Math.floor(random() * alternate.length)].id];
}
export function chooseDrill(c: Campaign, id: Drill) {
  if (!needsDrill(c) || !drillOffers(c).includes(id)) return false;
  c.drill = { id, rank: 0 };
  return true;
}

export function drillHint(id: Drill, c: Campaign) {
  return id === 'pack' && (c.edition ?? 26) >= 34
    ? '出战无召唤者时，一二阶二星以上队员阵亡，有空位和未沉默队友可召一只灵狼。'
    : drills[id].hint;
}
