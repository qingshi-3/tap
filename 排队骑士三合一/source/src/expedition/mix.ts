import type { Drill } from '../core/v2/types';
import { CARDS } from '../core/v2/cards';

// 搭配只说明已有技能之间的作用，不按上阵颜色发额外数值。
// partners 是需要留下的队员，hire 必须在引荐允许的货架范围内。
export interface Mix {
  name: string;
  partners: string[];
  hire: string;
  play: string;
  order: string[];
}
export const mixes: Mix[] = [
  {
    name: '守阵协同',
    partners: ['squire'],
    hire: 'seeker',
    order: ['squire', 'seeker'],
    play: '侍从在前，寻刃者站第 2 格。侍从格挡多撑一轮，就能再带出一次协同。',
  },
  {
    name: '换位布盾',
    partners: ['stepper'],
    hire: 'windblade',
    order: ['stepper', 'windblade'],
    play: '忍徒守队首，统领紧跟。统领换上来时会给自己和后邻格挡，保护刚换下的忍徒。',
  },
  {
    name: '吞噬反击',
    partners: ['squire', 'recruit'],
    hire: 'ninemoons',
    order: ['squire', 'ninemoons', 'recruit'],
    play: '收割者插在侍从与新兵之间，开战吞新兵继承援击。三星时还会多吞一人。',
  },
  {
    name: '冰甲充能',
    partners: ['snowchaser'],
    hire: 'sunriser',
    order: ['snowchaser', 'sunriser'],
    play: '填满队伍让追猎者召狼失败，换取格挡。格挡消耗时为晨曦骑士充能，甲虫在队首能多挡一次。',
  },
  {
    name: '反冻续战',
    partners: ['beetle'],
    hire: 'vanguard',
    order: ['beetle', 'vanguard'],
    play: '甲虫顶在前面反冻，先锋紧跟。甲虫受伤存活时先锋为它加生命。',
  },
  {
    name: '传功连击',
    partners: ['fanblade'],
    hire: 'bloodmoon',
    order: ['bloodmoon', 'fanblade'],
    play: '祭司放在刺客正前方。阵亡时先传攻血，刺客补位后用新攻击打连击。',
  },
  {
    name: '灵狼引火',
    partners: ['fox'],
    hire: 'gravity',
    order: ['fox', 'gravity'],
    play: '让狐守队首，重力井扩编召狼。灵狼倒下，狐再补位施法。这里触发的是补位。',
  },
  {
    name: '灵狼蓄势',
    partners: ['snowchaser'],
    hire: 'stormkage',
    order: ['snowchaser', 'stormkage'],
    play: '留一格让追猎者召狼。狼倒下后队友补位，风暴影充能。累计补位三次狙击队尾，三星需两次。',
  },
  {
    name: '影子追猎',
    partners: ['crawler'],
    hire: 'wolfraven',
    order: ['crawler', 'wolfraven'],
    play: '影爬虫先上阵，阵亡后召出影子。影子再倒下，留在后排的狼鸦就会追击。',
  },
  {
    name: '亡语召狼',
    partners: ['shadowdancer'],
    hire: 'fenrir',
    order: ['fenrir', 'shadowdancer'],
    play: '战主在前，影舞者压后。战主阵亡时召狼，影舞者同时追加法伤。',
  },
];
export const alliances = mixes.map((m): Mix => {
  if (m.hire === 'ninemoons')
    return {
      ...m,
      partners: ['recruit'],
      order: ['ninemoons', 'recruit'],
      play: '收割者紧挨在新兵前。吞二星以上新兵获格挡，消耗时反击。侍从可站更前触发援击。三星收割者会多吞一人。',
    };
  if (m.hire === 'vanguard')
    return { ...m, play: '甲虫在前，先锋紧跟。反冻成功立刻给甲虫 2 护盾，挨打存活再加 1 生命。' };
  return m;
});
export function mixFor(hire: string, team: string[], edition = 32) {
  return (edition >= 33 ? alliances : mixes).find(
    (m) => m.hire === hire && m.partners.every((id) => team.includes(id)),
  );
}
export function mixedOffer(team: string[], source: string, pool: string[], first: string) {
  const options = pool.filter((id) => id !== first && mixFor(id, team));
  return options.find((id) => mixFor(id, team)!.partners.includes(source)) ?? options[0];
}
export function mixLabel(m: Mix) {
  const names: Record<string, string> = { shield: '圣盾', blade: '影刃', abyss: '深渊', frost: '霜境' };
  return names[CARDS[m.partners[0]].faction] + ' × ' + names[CARDS[m.hire].faction];
}
// 授勋时比较替换前后，避免把已退役的人算成接班人的搭档。
export function exchangeNote(team: string[], index: number, id: string, compass = false, edition = 32) {
  const rest = team.filter((_, i) => i !== index);
  const gain = mixFor(id, rest, edition),
    lost = mixFor(id, team, edition);
  if (lost && !gain) return '换掉' + CARDS[team[index]].name + '将缺少「' + lost.name + '」搭档';
  const broken = mixes.find(
    (m) =>
      team.includes(m.hire) &&
      mixFor(m.hire, team, edition) &&
      (![...rest, id].includes(m.hire) || !mixFor(m.hire, [...rest, id], edition)),
  );
  if (broken) return '换下后拆开「' + broken.name + '」' + (gain ? '，可转「' + gain.name + '」' : '');
  if (gain && compass) return compassAdvice(gain);
  return gain ? '可转「' + gain.name + '」 · ' + gain.order.map((x) => CARDS[x].name).join(' → ') : '';
}

// 试阵只给站位建议。实际吞噬、休战、沉默等结果以同一面板的战前模拟为准。
export function trialMix(team: string[], after: string[], id: string, compass = false, edition = 32) {
  const m = mixFor(id, team, edition);
  if (!m) return '';
  const missing = m.partners.find((partner) => !after.includes(partner));
  if (missing) return '换下' + CARDS[missing].name + '将缺少「' + m.name + '」搭档';
  if (compass) return compassAdvice(m);
  return '「' + m.name + '」建议从前到后排 ' + m.order.map((x) => CARDS[x].name).join(' → ');
}

export function compassAdvice(m: Mix) {
  if (m.hire === 'ninemoons' && m.partners.length === 1)
    return '罗盘会反转偶数位前后邻，建议收割者第一、新兵第二，先试阵确认。';
  if (m.hire === 'ninemoons') return '逆向罗盘会让第二位收割者吞掉侍从。先试阵，确认吞噬目标。';
  return '「' + m.name + '」逆向罗盘会反转偶数位前后邻，先试阵核对站位。';
}

// 同一路线的稀有搭档获得更多抽取机会，先满足升星意愿，再避免跨幕重复。
// 先筛到实际可选的卡牌，再用独立种子抽取。预览和重进不推进商店或战斗随机数。
export function rotatingOffer(
  team: string[],
  source: string,
  pool: string[],
  first: string,
  previous: string[] = [],
  trained: string[] = [],
  roll = 0,
  edition = 32,
  drill?: Drill,
) {
  let choices = pool.filter((id) => id !== first && mixFor(id, team, edition));
  if (!choices.length) return;
  const supports = (id: string) => mixFor(id, team, edition)!.partners.includes(source);
  if (choices.some(supports)) choices = choices.filter(supports);
  const fresh = choices.filter((id) => !previous.includes(id));
  if (fresh.length) choices = fresh;
  const weights = choices.map((id) => {
    const m = mixFor(id, team, edition)!;
    const rare =
      id === 'vanguard' || id === 'wolfraven'
        ? 5
        : ['seeker', 'sunriser', 'stormkage', 'ninemoons', 'fenrir'].includes(id)
          ? 2
          : 1;
    const fit =
      drill &&
      {
        ward: ['vanguard', 'sunriser', 'windblade'],
        feast: ['ninemoons', 'bloodmoon', 'fenrir'],
        rush: ['windblade', 'stormkage', 'gravity', 'bloodmoon'],
        pack: ['gravity', 'fenrir', 'wolfraven', 'stormkage'],
        relay: ['seeker', 'vanguard', 'ninemoons'],
      }[drill].includes(id);
    return (fit ? 2 : 1) * rare * (m.partners.some((x) => trained.includes(x)) ? 2 : 1);
  });
  let n = roll * weights.reduce((a, b) => a + b, 0);
  return choices.find((_, i) => (n -= weights[i]) < 0) ?? choices[0];
}
