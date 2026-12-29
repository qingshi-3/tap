// 起手两人和图鉴的后期阵型分开。后者仍按原来的核心牌统计，允许途中转向。
export interface Opener {
  path: string;
  lead: string;
  partner: string;
  name: string;
  play: string;
  next: string[];
}
export const openers: Opener[] = [
  {
    path: 'dawn',
    lead: 'squire',
    partner: 'recruit',
    name: '格挡反击',
    play: '新兵紧跟侍从拿格挡。侍从格挡时新兵援击，自己格挡时再反击，冰冻会打断出手。',
    next: ['templar', 'sunriser'],
  },
  {
    path: 'guard',
    lead: 'squire',
    partner: 'whistler',
    name: '掩护狙击',
    play: '让侍从顶在前面，射手留后排。队友挡下一击，射手就能提前充能，狙击队尾。',
    next: ['lion', 'wall'],
  },
  {
    path: 'rotation',
    lead: 'stepper',
    partner: 'fanblade',
    name: '换位突袭',
    play: '忍徒受伤存活后换下，刺客换到队首立即突袭。怕重击时改用熊猫带头。',
    next: ['panda', 'stormkage'],
  },
  {
    path: 'ambush',
    lead: 'stepper',
    partner: 'fox',
    name: '狐火穿甲',
    play: '让忍徒把灯笼狐换到队首，狐火穿过护甲和格挡。后续用猎手拉来敌方队尾。',
    next: ['talon', 'seeker'],
  },
  {
    path: 'legacy',
    lead: 'nightsorrow',
    partner: 'gloomchaser',
    name: '吞噬抢攻',
    play: '幽影追猎者放在夜哀前面。开战吞噬夜哀，拿到攻血并提前打出亡语。',
    next: ['bloodmoon', 'ninemoons'],
  },
  {
    path: 'revival',
    lead: 'nightsorrow',
    partner: 'darkspine',
    name: '阵亡接棒',
    play: '夜哀放在前排，留到交锋时出手。夜哀阵亡会打出法伤，暗脊魔留在后面加攻。',
    next: ['shadowdancer', 'daemongate'],
  },
  {
    path: 'pack',
    lead: 'snowchaser',
    partner: 'voice',
    name: '留位召狼',
    play: '留一格给灵狼。风之声强化召唤物，追猎者召出的第一只狼还带格挡。',
    next: ['fenrir', 'wolfraven'],
  },
  {
    path: 'overflow',
    lead: 'snowchaser',
    partner: 'beetle',
    name: '满阵反冻',
    play: '甲虫放队首，填满队伍。召狼失败时甲虫获得格挡，挡下攻击仍能冰冻对手。',
    next: ['drake', 'siren'],
  },
];

export const v4Openers: Opener[] = [
  {
    path: 'v4_shield_chain',
    lead: 'v4_squire',
    partner: 'v4_recruit',
    name: '格挡反击',
    play: '侍从在前给后邻新兵格挡，任意一方耗挡新兵都能加攻并反击敌首。',
    next: ['v4_templar', 'v4_sunriser', 'v4_vanguard'],
  },
  {
    path: 'v4_blade_dance',
    lead: 'v4_stepper',
    partner: 'v4_fox',
    name: '换位狐火',
    play: '忍徒交锋存活后与灯笼狐互换，狐狸补位登首直喷穿甲法伤。',
    next: ['v4_fanblade', 'v4_twins', 'v4_panda'],
  },
  {
    path: 'v4_abyss_tide',
    lead: 'v4_crawler',
    partner: 'v4_nightsorrow',
    name: '双亡接力',
    play: '夜哀精准轰炸敌方最高血量单位，影爬虫亡语补出暗影喂暗脊魔成长。',
    next: ['v4_darkspine', 'v4_bloodmoon', 'v4_shadowdancer'],
  },
  {
    path: 'v4_frost_pack',
    lead: 'v4_snowchaser',
    partner: 'v4_beetle',
    name: '霜狼寒甲',
    play: '留空召霜狼配风之声养狼，或让甲虫受击反冻叠加永久攻血。',
    next: ['v4_voice', 'v4_sentinel', 'v4_fenrir'],
  },
  {
    path: 'v4_magma_rage',
    lead: 'v4_kujata',
    partner: 'v4_sworn',
    name: '蛮牛点火',
    play: '翠角蛮牛站在狂兽或前排身后，开战加攻加血并穿盾点火受伤技能。',
    next: ['v4_earthwalker', 'v4_whelp', 'v4_raptor'],
  },
  {
    path: 'v4_desert_charge',
    lead: 'v4_grenadier',
    partner: 'v4_sworn',
    name: '重盾掷弹',
    play: '前排稳住阵线，掷弹兵在后排每两轮双格法伤清扫重甲护卫。',
    next: ['v4_goldob', 'v4_dervish', 'v4_dunecaster'],
  },
];
const allOpeners = () => [...openers, ...v4Openers];

export function starter(id: string, owned: string[]) {
  if (owned.includes(id)) return;
  return allOpeners().find(
    (o) => (o.lead === id && owned.includes(o.partner)) || (o.partner === id && owned.includes(o.lead)),
  );
}

// 只从实际可引荐的牌里挑选，每个方向取一名。已集齐起步搭档时优先给进阶选择。
export function openingOffers(source: string, owned: string[], pool: string[]) {
  const choices: string[] = [];
  for (const o of allOpeners()) {
    if (source !== o.lead) continue;
    const other = o.partner;
    const candidates = owned.includes(other) ? o.next : [other];
    const id = candidates.find((x) => pool.includes(x) && !choices.includes(x));
    if (id) choices.push(id);
  }
  return choices;
}

// 第二、三幕从实际出战的两人找一位进阶搭档。优先延续刚升星的路线，其次看队列顺序。
export function nextPartners(team: string[], source: string, pool: string[]) {
  const available = allOpeners().filter((o) => team.includes(o.lead) && team.includes(o.partner));
  const priority = (o: Opener) => (source === o.lead || source === o.partner ? 0 : 10) + team.indexOf(o.partner);
  return available.sort((a, b) => priority(a) - priority(b)).flatMap((o) => o.next.filter((id) => pool.includes(id)));
}

export function followUp(id: string, team: string[]) {
  const o = allOpeners().find((o) => team.includes(o.lead) && team.includes(o.partner) && o.next.includes(id));
  if (!o) return;
  return { name: o.name + ' · 进阶', play: upgrades[id] };
}

export function openingAdvice(source: string, id: string, owned: string[]) {
  const first = starter(id, [source]);
  if (first) return first;
  const next = followUp(id, owned);
  if (next) return next;
  return starter(id, owned);
}

const upgrades: Record<string, string> = {
  templar: '让圣骑站在侍从和新兵之间，格挡可以多传一人。',
  sunriser: '让骑士待在后方，把前排消耗的格挡转成法伤。',
  lion: '每轮给前排补盾，为射手争取时间。',
  wall: '让卫士紧挨射手，替他接下单体施法、狙击或拉拽。',
  panda: '让熊猫替忍徒先挨打，受伤存活就能把刺客换到队首。',
  stormkage: '放在后排等前排换人，补位越多，狙击越快。',
  talon: '开场把敌人队尾拉到前面，让狐火追击。',
  seeker: '把寻刃者放第 2 格协同攻击。想换位打狐火时，换回灯笼狐。',
  bloodmoon: '改让追猎者吞掉祭司，给祭司身后的人传功。',
  ninemoons: '用收割者接替追猎者。吞掉夜哀后，收割者阵亡也能触发夜哀的亡语。',
  shadowdancer: '把影舞者留在后排，夜哀阵亡时追加法伤。',
  daemongate: '把门放在队尾，有空位时可复活坟场里阶层最低的队员。',
  fenrir: '战主在前排阵亡，风之声还能强化下一只狼。',
  wolfraven: '让狼鸦压阵，灵狼阵亡时追击敌方队首。',
  drake: '让霜龙排在追猎者前，先冻住队首。再招塞壬可追加冰爆。',
  siren: '满阵召狼失败会触发施法。敌方队首若已冰冻，再追加一次冰爆。',
};
