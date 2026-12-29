import { CARDS } from '../core/v2/cards';

// 同一行左右各选一张。评估的是整备时能排出的配合，站位要求见 why。
// 只用单位编号，不假定已升到三级、拿到某件遗物或选了特定英雄。
type Link = { name: string; sources: string[]; payoffs: string[]; why: string };
type Pair = { partners: string[]; strength: number; ready?: (ids: string[]) => boolean };
export const links: Link[] = [];
export const v4Links: Link[] = [];
const byCard = new Map<string, Pair[]>();
function registerPair(sources: string[], payoffs: string[], strength = 2, ready?: Pair['ready']) {
  for (const [side, partners] of [
    [sources, payoffs],
    [payoffs, sources],
  ]) {
    const entry = { partners, strength, ready };
    for (const id of side) {
      if (!byCard.has(id)) byCard.set(id, []);
      byCard.get(id)!.push(entry);
    }
  }
}
function link(name: string, sources: string[], payoffs: string[], why: string, strength = 2, ready?: Pair['ready']) {
  links.push({ name, sources, payoffs, why });
  registerPair(sources, payoffs, strength, ready);
}
function v4Link(name: string, sources: string[], payoffs: string[], why: string, strength = 2) {
  v4Links.push({ name, sources, payoffs, why });
  registerPair(sources, payoffs, strength);
}

const blocks = ['squire', 'windblade'];
const selfBlocks = ['monk', 'ironcliffe', 'icegolem'];
const swaps = ['stepper', 'panda'];
const frontHooks = ['fox', 'fanblade', 'windblade', 'chakri'];
const charged = ['whistler', 'stormkage', 'sunriser'];
const rattles = ['crawler', 'nightsorrow', 'bloodmoon', 'fenrir'];
const eaters = ['gloomchaser', 'ninemoons'];
const hatch = ['crawler', 'fenrir'];
const casters = ['fox', 'nightsorrow', 'shadowdancer', 'sunriser', 'siren', 'wolfraven'];
const giants = ['ironcliffe', 'chakri', 'juggernaut', 'seismic'];
const sweep = ['akrane', ...giants];
const has = (ids: string[], candidates: string[]) => candidates.some((id) => ids.includes(id));
// 按基础五格和一级重力井估算。亡语召唤前本体先腾出一格，需共鸣才有第二次召唤。
function free(ids: string[]) {
  return 5 + ids.filter((id) => id === 'gravity').length - ids.reduce((n, id) => n + (CARDS[id]?.size ?? 1), 0);
}
const full = (ids: string[]) => free(ids) <= 0;
const overflow = (ids: string[]) => full(ids) && ids.includes('juggernaut');
const canCall = (ids: string[]) => !full(ids) || has(ids, eaters);

// 格挡在攻击命中时消耗，临时护盾在伤害结算时吸收，分别处理。
link(
  '传递格挡',
  blocks,
  ['templar', 'recruit'],
  '侍从开战、统领补到队首时给后邻格挡。后邻放圣骑可再传一格，放新兵可在消耗时加攻。',
);
link('圣骑接力', ['templar'], ['recruit'], '先给圣骑格挡，新兵紧随其后。圣骑挡下一击把格挡传给新兵。', 2, (ids) =>
  has(ids, blocks),
);
link('晨曦充能', blocks, ['sunriser'], '把晨曦骑士留在后排。前排每消耗一层格挡为它充能，满三层向敌方队首施法。');
link(
  '格挡反击',
  selfBlocks,
  ['sunriser'],
  '魔像开战、守护者援护、武僧插队都有自身格挡。用它们挡住攻击，为后排晨曦骑士充能。',
  1,
);
link(
  '护卫后排',
  ['wall'],
  ['whistler', 'sunriser', 'stormkage', 'shadowdancer', 'voice'],
  '让盾墙卫士紧挨关键后排，替它接下狙击、单体施法或拉拽。',
  1,
);
link(
  '前排续战',
  ['lion', 'maiden', 'vanguard'],
  ['ironcliffe', 'sworn', 'icegolem', 'akrane'],
  '让耐打或顺劈单位守队首。先锋紧跟前排补血量，战狮和修女放后排，靠护盾或治疗争取多一次交锋。',
  1,
);

// 换位、补位、插队与召唤入场是四种不同事件。
link(
  '换位补位',
  swaps,
  ['fox', 'fanblade', 'windblade'],
  '忍徒或熊猫守队首，受伤存活后让后邻补位。灯笼狐打前排，扇刃刺客准备连击，风刃统领给自己和后邻格挡。',
);
link(
  '轮转狙击',
  [...swaps, 'monk'],
  ['stormkage'],
  '把风暴影留在后排。前排换位或武僧插队换了队首，就能加速狙击敌方队尾。',
);
link(
  '幻影传能',
  swaps,
  ['phantom'],
  '忍徒或熊猫紧挨死亡幻影，最后排放蓄力单位。换位带动幻影，给队尾多充一格。',
  3,
  (ids) => has(ids, charged),
);
link(
  '队尾蓄力',
  ['phantom'],
  charged,
  '把射手、风暴影或晨曦骑士放队尾。熊猫或忍徒带动死亡幻影换位，提前触发队尾技能。',
  3,
  (ids) => has(ids, swaps),
);
link(
  '亡语后补位',
  ['nightsorrow', 'bloodmoon'],
  frontHooks,
  '把刺客或祭司放队首先打出亡语，紧随其后的单位触发补位。祭司还能将部分攻血传给接替者。',
);
link(
  '灵狼让位',
  ['gravity'],
  [...frontHooks, 'stormkage'],
  '重力井留在后排，趁空位召狼。狼阵亡后原队首再补位一次，可重触发补位技能或给风暴影充能。',
);
link('武僧开路', ['monk'], ['chakri'], '武僧放在巨型后方。武僧插队也算补位，能给化身加攻，化身再补回队首时获得连击。');

// 吞噬、复活和牺牲。
link(
  '吞噬亡语',
  eaters,
  rattles,
  '让吞噬者紧贴亡语单位前方。战备结束吞掉后邻，获得攻血并提前结算亡语。收割者还会继承亡语。',
);
link('亡语追击', rattles, ['shadowdancer'], '让影舞者站在亡语单位之后。友军亡语触发时，影舞者向敌方队首追加法伤。');
link(
  '亡语共鸣',
  rattles,
  ['juggernaut'],
  '巨兽压后，前面放亡语单位。只要巨兽还在场，亡语会触发两次，非衍生友军阵亡还会给巨兽加攻。',
  3,
);
link(
  '阵亡成长',
  [...hatch, 'gravity', ...eaters],
  ['darkspine'],
  '暗脊魔站在后排，吞噬的友军或前排影子、灵狼阵亡都能给它加攻。',
);
link(
  '复活再战',
  ['nightsorrow', 'bloodmoon'],
  ['daemongate'],
  '让低阶亡语单位先阵亡。恶魔之门在后排等到有空格，复活坟场最低阶友军到队尾，可再次触发亡语。',
);
link(
  '吞噬后复活',
  eaters,
  ['daemongate'],
  '吞噬者吃掉普通友军并获得攻血。保留空位，恶魔之门交锋后可从坟场召回低阶友军。',
  1,
);
link(
  '继承受击技能',
  ['ninemoons'],
  ['beetle', 'recruit', 'templar'],
  '收割者吞掉后邻，带着额外攻血继承甲虫受击冰冻，或继承消耗格挡后加攻、传递格挡的技能。',
  1,
  (ids) => ids.includes('beetle') || has(ids, blocks),
);

// 召唤成功、衍生物死亡、溢出失败分别计分。重力井会预查空位，满格时没有失败事件。
link(
  '强化召唤',
  [...hatch, 'gravity'],
  ['voice'],
  '风之声放后排，让影爬虫、战主的亡语或重力井召出单位。成功入场的影子和灵狼获得额外攻血。',
);
link(
  '衍生物送葬',
  [...hatch, 'gravity'],
  ['wolfraven'],
  '前排放亡语召唤单位或后排放重力井。影子或灵狼阵亡时，后排狼鸦向敌方队首施法。',
);
link(
  '留位召狼',
  ['snowchaser'],
  ['voice', 'wolfraven', 'darkspine'],
  '给开战召唤留一格。风之声在灵狼入场时强化它，狼鸦和暗脊魔在灵狼阵亡时获益。',
  2,
  canCall,
);
link(
  '开场溢出',
  ['snowchaser'],
  ['siren'],
  '满编开战。雪原追猎者召狼失败时获得格挡，塞壬同步向敌方队首施法。',
  2,
  full,
);
link(
  '共鸣溢出',
  hatch,
  ['siren'],
  '满编时巨兽令前排亡语召唤两次。第一只填回空格，第二只溢出，触发塞壬施法。',
  3,
  overflow,
);
link(
  '维持满编',
  [...hatch, 'daemongate'],
  ['seismic'],
  '先用亡语召唤或复活补满空格。后排地震元素每三轮检查满编，满足时冰冻敌方前排。',
  1,
  full,
);
link(
  '冰冻增伤',
  ['beetle', 'bonechill', 'seismic'],
  ['drake'],
  '霜龙留在场上。甲虫或冰墙受击反冻，地震元素满编冻结敌人，冻结期间的法术命中多一点伤害。',
  2,
  (ids) => has(ids, casters),
);
link(
  '冰冻追击',
  ['drake'],
  casters,
  '霜龙配合受击冰冻或满编冰冻，让队首中招期间承受额外法伤。灼烧与狙击按各自规则结算。',
  2,
  (ids) => has(ids, ['beetle', 'bonechill']) || (ids.includes('seismic') && full(ids)),
);

// 中立卡优先考虑克制对象。只有能帮队友发挥的用途才贡献构筑分。
link(
  '护旗增伤',
  ['oracle'],
  ['seeker', 'stormkage', 'whistler'],
  '把先知排在协同者或狙击手正前方。寻刃者站第二位，或让后排射手在光环中狙击。',
);
link(
  '先破防再协同',
  ['golem', 'needler'],
  ['seeker'],
  '把魔像或佣兵放第一位，先破格挡或削护甲。第二位寻刃者随后追击同一个目标。',
);
link(
  '协同守线',
  ['sworn', 'icegolem', 'ironcliffe'],
  ['seeker'],
  '让耐打的队首扛住多轮，寻刃者紧跟着协同攻击。铁崖占两格，身后要用三星寻刃者。',
  1,
);
link(
  '突袭后排',
  ['talon', 'fourwinds'],
  ['seeker', 'drake'],
  '先用拉拽或击退换掉敌方队首，再让后方霜龙冻住新队首，或让第二位寻刃者协同集火。',
  1,
);
link(
  '清除援护',
  ['limiter'],
  ['talon', 'stormkage', 'whistler'],
  '敌方最高血量单位有援护时，让限制者先沉默它，随后拉拽或狙击敌方队尾。',
  1,
);
link(
  '破盾集火',
  ['spellbinder'],
  ['fanblade', 'seeker', 'akrane'],
  '破咒佣兵留在后方。面对临时护盾，攻击前先清除敌方队首的盾，前排连击、顺劈或协同随即跟上。',
  1,
);
link('重伤灼烧', ['warlock'], ['firestarter'], '术士当前排，先给能治疗的敌人挂上重伤。纵火者留在后方持续叠灼烧。', 1);
link(
  '拖延蓄力',
  ['dryad'],
  ['firestarter', 'whistler'],
  '遇到有蓄力的敌人，把树精留在后排压低蓄力。为持续灼烧或射手第二次狙击争取时间。',
  1,
);

// ================= V4 六派双卡联动网（覆盖全部 15 组跨派桥与本派核心） =================
v4Link('养狼大军', ['v4_snowchaser', 'v4_fenrir', 'v4_locke'], ['v4_voice', 'v4_sentinel', 'v4_wolfraven'], '追猎者与战主召唤霜狼，风之声永久提高全局霜狼身材，哨兽与狼鸦把每次登场转化为猛扑。', 3);
v4Link('冰控充能', ['v4_beetle', 'v4_waterbear', 'v4_bonechill', 'v4_drake', 'v4_seismic'], ['v4_treant'], '任何冰冻敌人的动作都能触发霜林古树追加穿甲法伤，并为古树后邻重炮充能。', 3);
v4Link('方尖冰炮', ['v4_goldob', 'v4_pharaoh'], ['v4_drake', 'v4_sunriser', 'v4_stormkage', 'v4_tether'], '开战蓄力 +1 让自带 2 蓄力的霜龙 0 秒开炮，全面加速六派蓄力核心。', 3);
v4Link('亡语传功', ['v4_bloodmoon'], ['v4_revenant', 'v4_fanblade', 'v4_fox', 'v4_akrane', 'v4_dervish'], '血月祭司阵亡向身后首名队员传功，复生剑卫、连击刺客与顺劈剑圣收益翻倍。', 3);
v4Link('自毁复活', ['v4_daemongate'], ['v4_sunriser', 'v4_archon', 'v4_bloodmoon', 'v4_fenrir'], '核心阵亡瞬间恶魔之门自毁并带 1 层格挡原位拉起核心，同步喂饱圣盾耗挡体系。', 2);
v4Link('溢出合巢', ['v4_snowchaser', 'v4_gloomchaser', 'v4_crawler', 'v4_incubator', 'v4_heart'], ['v4_siren', 'v4_rex', 'v4_tether'], '满阵召唤溢出同时触发塞壬穿甲轰炸与合巢暴龙并入 1 号位，衍生物阵亡继续喂塞壬与缚灵师。', 3);
v4Link('耗挡连斩', ['v4_squire', 'v4_lionknight', 'v4_templar', 'v4_windblade', 'v4_guard'], ['v4_recruit', 'v4_sunriser', 'v4_archon'], '多层格挡与传挡链源源不断喂饱圣殿新兵反击、晨曦法炮与圣堂剑卫连斩。', 3);
v4Link('百战先锋', ['v4_vanguard'], ['v4_lionknight', 'v4_stepper', 'v4_earthwalker', 'v4_worm', 'v4_beetle'], '前邻消耗格挡或实际受伤存活时，银鬃先锋赋予跨战永久攻血成长。', 3);
v4Link('生还折返', ['v4_stepper', 'v4_panda', 'v4_phantom', 'v4_monk'], ['v4_twins', 'v4_fox', 'v4_fanblade', 'v4_gambit', 'v4_chakri', 'v4_windblade'], '前排砍完一刀生还退阵，拿双影剑师永久攻血并送刺客/狐狸/游侠补位爆发。', 3);
v4Link('狂怒点火', ['v4_kujata', 'v4_heart'], ['v4_egg', 'v4_earthwalker', 'v4_whelp', 'v4_raptor', 'v4_incubator', 'v4_imp', 'v4_bloodstone'], '开战穿盾 1 伤 0 秒秒破龙卵，并同步激活全队受伤狂怒、追击与永久成长。', 3);
v4Link('蓄力共鸣', ['v4_grenadier', 'v4_bloodstone', 'v4_worm', 'v4_golem', 'v4_drake', 'v4_sunriser', 'v4_whistler'], ['v4_hourglass', 'v4_statue'], '任何友军释放蓄力技能都会带动日钢司时卫叠盾追击，并为巨岩泰坦加速清场。', 3);
v4Link('负甲连斩', ['v4_needler', 'v4_worm'], ['v4_dervish', 'v4_fanblade', 'v4_seeker', 'v4_wolfraven'], '把重甲首领护甲削至负值，让多段连击、协同与群狼扑击刀刀增伤。', 2);
v4Link('行商养成', ['v4_dunecaster', 'v4_zenrui', 'v4_howler', 'v4_zyx'], ['v4_dervish', 'v4_lionknight', 'v4_sentinel', 'v4_akrane', 'v4_scribe'], '留余金、刷店与合星积累厚重永久身材，可由移魂侍僧一键搬运给高倍率胚子。', 2);

export function affinity(card: string, team: string[]): number {
  const possible = byCard.get(card);
  if (!possible) return 0;
  const ids = team.filter((id) => id !== card);
  if (!ids.length) return 0;
  const lineup = [...ids, card];
  let best = 0,
    firstPartner = '';
  let another = false;
  for (const { partners, strength, ready } of possible) {
    const match = ids.find((id) => partners.includes(id));
    if (!match || (ready && !ready(lineup))) continue;
    if (firstPartner && firstPartner !== match) another = true;
    firstPartner ||= match;
    best = Math.max(best, strength);
    if (best === 3 || (best === 2 && another)) return 3;
  }
  return best + Number(another);
}

// 只给卡组特有的额外收益打分。通用战力、英雄资源、经济与路线信息交给外层估价。
export function relicAffinity(relicId: string, team: string[]): number {
  const any = (ids: string[]) => has(team, ids);
  const count = (ids: string[]) => ids.filter((id) => team.includes(id)).length;
  const hasBlock = any(blocks) || any(selfBlocks) || (full(team) && team.includes('snowchaser'));
  switch (relicId) {
    case 'r_dawn':
      return !hasBlock ? 0 : any(['recruit', 'templar', 'sunriser']) ? 3 : 2;
    case 'r_bandage':
      return team.includes('maiden') ? 2 : 0;
    case 'r_scroll':
      return team.length < 2 ? 0 : Math.min(3, count([...swaps, 'monk', 'gravity']) + count(frontHooks));
    case 'r_twin':
      return any(['fanblade', 'chakri']) ? 3 : 0;
    case 'r_bonebell':
      return !any(rattles) ? 0 : any(eaters) || count(rattles) > 1 ? 3 : 2;
    case 'r_pact':
      return team.length < 2
        ? 0
        : Math.min(3, count([...rattles, ...eaters, 'daemongate', 'gravity']) + Number(any(hatch)));
    case 'r_frostht':
      return any(['drake', 'seismic']) ? 0 : any(['seeker', 'akrane', 'firestarter']) ? 1 : 0;
    case 'r_horn':
      if (!full(team) || !(team.includes('snowchaser') || (team.includes('juggernaut') && any(hatch)))) return 0;
      return team.includes('siren') ? 3 : 2;
    case 'r_drum':
      return any(['siren', 'seismic'])
        ? 0
        : Math.min(3, count(['snowchaser', 'daemongate', ...hatch]) + Number(any(giants)));
    case 'r_lantern':
      return Math.min(2, count(['maiden', 'vanguard', 'lion', 'ironcliffe', 'bonechill']));
    case 'r_rearguard':
      return any(['recruit', 'sunriser']) ? 2 : any(['whistler', 'stormkage', 'shadowdancer']) ? 1 : 0;
    case 'r_vanguard':
      return any(sweep) ? 3 : any(['bloodmoon', 'gloomchaser', 'ninemoons']) ? 2 : 0;
    case 'r_ring':
      return any(casters) ? 0 : Math.min(2, count(['sworn', 'maiden', 'vanguard', 'lion', 'ironcliffe']));
    case 'r_compass':
      if (team.length < 2) return 0;
      if (
        team.includes('squire') ||
        (team.length >= 3 && team.includes('oracle') && any(['seeker', 'stormkage', 'whistler']))
      )
        return 2;
      return any([...eaters, 'vanguard', 'templar', ...swaps]) ? 1 : 0;
    case 'r_ouroboros':
      return team.length < 3 ? 0 : any(frontHooks) ? 3 : team.includes('stormkage') ? 1 : 0;
    case 'r_tailgrave':
      return !any(hatch) ? 0 : any(frontHooks) ? 3 : any(['stormkage', 'seeker']) ? 2 : 1;
    case 'r_twincrown':
      return team.length < 2
        ? 0
        : any(['oracle', 'akrane', 'seeker'])
          ? 3
          : any(['needler', 'golem', 'warlock', 'recruit'])
            ? 2
            : 0;
    default:
      return 0;
  }
}
