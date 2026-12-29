// V4.0 酒馆战棋式【大小饰品（Trinkets）】定案目录与智能四选一抽取引擎。
// 小饰品（14 件，第二幕入口四选一，1~2 金）+ 大饰品（12 件，第三幕入口明示终局首领后四选一，1~3 金）。
// 严格剔除本局休战的 2 个流派，槽位 1&2 适配当前主力方向，槽位 3 提供 1~2 金转型补贴并赠 1★ 核心，槽位 4 提供通用/英雄战术强化。
import { CARDS } from '../core/v2/cards';
import { mulberry } from '../core/v2/teams';
import type { Faction } from '../core/v2/types';
import type { Campaign } from './rules';

export type TrinketTier = 'lesser' | 'greater';
export type TrinketSlot = 'fit' | 'pivot' | 'tactical';

export interface TrinketDef {
  id: string;
  name: string;
  tier: TrinketTier;
  slot: TrinketSlot;
  faction: Faction;
  price: number;
  art: string;
  text: string;
  hint: string;
  gifts?: string[];
  wolfGain?: { atk: number; hp: number };
  xpGain?: number;
  freeRefresh?: boolean;
  honorDiscount?: boolean;
  gluttonBonus?: boolean;
}

export const TRINKETS: Record<string, TrinketDef> = {
  // ================= 小饰品（14 件 · 第二幕入口 · 四选一） =================
  t_dawn_codex: {
    id: 't_dawn_codex', name: '晨光圣契', tier: 'lesser', slot: 'fit', faction: 'shield', price: 2, art: 'eq_halo',
    text: '每场己方前 2 次消耗【格挡】时，使耗挡者与后邻本场各 +1/+1。',
    hint: '适合圣盾或任何跨派带挡前排，让 1、2 号位越挡越厚。',
  },
  t_royal_writ: {
    id: 't_royal_writ', name: '王庭征召令', tier: 'lesser', slot: 'pivot', faction: 'shield', price: 1, art: 'sp_shield',
    gifts: ['v4_sunriser'],
    text: '立刻获得 1 张 1★【晨曦骑士】；开战时己方 1 号位额外获得 1 层格挡。',
    hint: '1 金补贴转型：自带开战格挡源并直接送三阶蓄力法炮核心。',
  },
  t_wind_chime: {
    id: 't_wind_chime', name: '折返风铃', tier: 'lesser', slot: 'fit', faction: 'blade', price: 2, art: 'sp_haste',
    text: '每场前 2 次【生还退阵】的队员恢复 4 生命，且本场 +2 攻。',
    hint: '忍徒、熊猫或骑将撤步退下的队员满血再战，越转越猛。',
  },
  t_shadow_letter: {
    id: 't_shadow_letter', name: '暗影密函', tier: 'lesser', slot: 'pivot', faction: 'blade', price: 1, art: 'eq_duel',
    gifts: ['v4_twins'],
    text: '立刻获得 1 张 1★【双影剑师】；英雄使用号令移动友军后使其获得 3 护盾。',
    hint: '1 金补贴转型：立得折返永久成长导师，配合骑将冲锋/撤步更稳。',
  },
  t_bone_urn: {
    id: 't_bone_urn', name: '刻魂骨瓮', tier: 'lesser', slot: 'fit', faction: 'abyss', price: 2, art: 'f_bone',
    text: '友军触发【亡语】时，使当前 1 号位与该友军后邻本场 +1/+1（每场限 4 次，同人单次不重复）。',
    hint: '与遗物【骨铃】正交叠加，每次亡语同步撑起前排与接班人。',
  },
  t_blood_chalice: {
    id: 't_blood_chalice', name: '血月圣杯', tier: 'lesser', slot: 'pivot', faction: 'abyss', price: 1, art: 'sp_soul',
    gifts: ['v4_bloodmoon'],
    text: '立刻获得 1 张 1★【血月祭司】；每场首个触发亡语的友军额外使后邻获得 1 层格挡。',
    hint: '1 金补贴转型：立得传功核心并补齐格挡防护。',
  },
  t_wolf_drum: {
    id: 't_wolf_drum', name: '头狼皮鼓', tier: 'lesser', slot: 'fit', faction: 'frost', price: 2, art: 'f_horn',
    wolfGain: { atk: 1, hp: 1 },
    text: '本局【霜狼】常驻立即 +1/+1；每场首只登场的友方【霜狼】获得 1 层格挡。',
    hint: '立刻拔高全局霜狼底盘，带挡头狼稳定触发风之声交锋养成。',
  },
  t_frost_horn: {
    id: 't_frost_horn', name: '极寒号角', tier: 'lesser', slot: 'pivot', faction: 'frost', price: 1, art: 'sp_freeze',
    gifts: ['v4_drake'],
    text: '立刻获得 1 张 1★【霜龙】；每场己方首次【冰冻】敌人时，全队本场 +1 攻。',
    hint: '1 金补贴转型：送开战 2 蓄力霜龙，控场同时号令全军加攻。',
  },
  t_blood_ember: {
    id: 't_blood_ember', name: '沸血火种', tier: 'lesser', slot: 'fit', faction: 'magma', price: 2, art: 'rl_ember',
    text: '友军实际受伤存活时，额外获得本场 +1 攻并恢复 1 生命（每名友军限 2 次）。',
    hint: '蛮牛点火与前排挨打几乎无损回血，同时叠加高额攻击。',
  },
  t_dragon_flint: {
    id: 't_dragon_flint', name: '龙巢火石', tier: 'lesser', slot: 'pivot', faction: 'magma', price: 1, art: 'eq_flame',
    gifts: ['v4_incubator'],
    text: '立刻获得 1 张 1★【看巢兽母】；开战时使 1 号位获 +1/+2 并受 1 点穿盾伤。',
    hint: '1 金补贴转型：开战自动点火 1 号位狂怒或秒破龙卵，并送产龙核心。',
  },
  t_abacus: {
    id: 't_abacus', name: '商会银算盘', tier: 'lesser', slot: 'fit', faction: 'desert', price: 2, art: 'rl_reserve',
    freeRefresh: true,
    text: '每次整备免费刷新次数 +1（与会员券累加）；出战每有 1 余金使 1 号位获 1 护盾（上限 4）。',
    hint: '每站白送一次刷店喂沙嚎护商犬，留余金还能自动厚盾护前排。',
  },
  t_camel_bell: {
    id: 't_camel_bell', name: '流金驼铃', tier: 'lesser', slot: 'pivot', faction: 'desert', price: 1, art: 'coin',
    gifts: ['v4_dunecaster'],
    text: '立刻获得 1 张 1★【沙丘法师】；结算所有【余金】效果时视同额外多持有 2 枚余金。',
    hint: '1 金补贴转型：花光金币出战也能照常启动沙丘法师永久定投！',
  },
  t_forced_march: {
    id: 't_forced_march', name: '急行军符', tier: 'lesser', slot: 'tactical', faction: 'neutral', price: 2, art: 'order',
    text: '每场战斗你的第 1 次英雄号令不消耗次数（仍守每轮限 1 次规则）。',
    hint: '普通战号令翻倍、首领战高达 4 次临场干预。',
  },
  t_veteran_ribbon: {
    id: 't_veteran_ribbon', name: '老兵勋绶', tier: 'lesser', slot: 'tactical', faction: 'neutral', price: 2, art: 'rl_medal',
    xpGain: 2, honorDiscount: true,
    text: '立刻获得 2 点公共经验；本幕下一次【授勋】费用减免 2 金。',
    hint: '相当于 2 金买下 2 点经验外加 1 金即可完成二幕授勋晋升或接班。',
  },

  // ================= 大饰品（12 件 · 第三幕入口 · 四选一） =================
  t_holy_crest: {
    id: 't_holy_crest', name: '神圣机械纹章', tier: 'greater', slot: 'fit', faction: 'shield', price: 3, art: 'eq_halo',
    text: '每当友军消耗【格挡】，使全队本场 +1 攻，且前 3 次随机使另一无挡队员获 1 层格挡。',
    hint: '圣盾终幕引擎：连环续挡并让全队攻击力节节攀升。',
  },
  t_twin_seal: {
    id: 't_twin_seal', name: '双影合击印', tier: 'greater', slot: 'fit', faction: 'blade', price: 3, art: 'eq_duel',
    text: '己方每次因【生还退阵】发生补位，新 1 号位与退阵者本场各 +2 攻，前 2 次新 1 号位立即突袭敌首 1 次。',
    hint: '影刃终幕引擎：每次活人换位即刻转化为双人加攻与免费白嫖突袭。',
  },
  t_dead_symphony: {
    id: 't_dead_symphony', name: '亡者交响曲', tier: 'greater', slot: 'fit', faction: 'abyss', price: 3, art: 'sp_soul',
    text: '友方单位（含衍生物）每阵亡 2 名，对敌首与敌尾各施法 4 点，并随机使 2 名在场队员本场 +2/+1。',
    hint: '深渊与召唤混搭终幕大核：小怪阵亡也能高频轰穿首领首尾并养肥在场主 C。',
  },
  t_wolf_totem: {
    id: 't_wolf_totem', name: '群狼狩猎图腾', tier: 'greater', slot: 'fit', faction: 'frost', price: 3, art: 'f_horn',
    wolfGain: { atk: 2, hp: 2 },
    text: '本局【霜狼】常驻立即 +2/+2；每场前 3 只登场的友方非障碍衍生物获 +2 攻与 1 层格挡（场上无狼鸦时立即扑击敌首 1 次）。',
    hint: '霜境与召唤终幕图腾：前 3 只霜狼/幼龙自带格挡高攻，没抽到狼鸦也能落地猛扑！',
  },
  t_furnace_heart: {
    id: 't_furnace_heart', name: '巨兽熔炉之心', tier: 'greater', slot: 'fit', faction: 'magma', price: 3, art: 'eq_flame',
    text: '友军每次实际受伤存活时额外获本场 +1/+1；每场前 3 次受伤存活使 1 号位获 3 护盾并对敌首施法 3 点。',
    hint: '熔岩终幕引擎：万兽之母或蛮牛一轮点火即可瞬间叠盾、轰炸加全体膨胀。',
  },
  t_pharaoh_scepter: {
    id: 't_pharaoh_scepter', name: '黄金法老权杖', tier: 'greater', slot: 'fit', faction: 'desert', price: 3, art: 'eq_hourglass',
    text: '开战时全体【蓄力】友军蓄力 +1；己方所有【蓄力】技能所需上限 −1（最低降至 2）。',
    hint: '六派通用蓄力终极加速器：3 蓄重炮全部变 2 蓄，开战即迎第一波齐射！',
  },
  t_armor_buster: {
    id: 't_armor_buster', name: '重装拆解包', tier: 'greater', slot: 'pivot', faction: 'neutral', price: 2, art: 'sp_sunder',
    gifts: ['v4_akrane', 'v4_needler'],
    text: '立刻获得 1 张 1★【剑圣阿克兰】与 1 张 1★【穿刺佣兵】（满员入暂存队列）。',
    hint: '2 金终幕针对包：破甲削负甲配合双格顺劈，专克机甲主宰与沙豹古碑！',
  },
  t_siren_casket: {
    id: 't_siren_casket', name: '海妖潮汐匣', tier: 'greater', slot: 'pivot', faction: 'abyss', price: 1, art: 'f_amulet',
    gifts: ['v4_siren'],
    text: '立刻获得 1 张 1★【塞壬】；随从开战技结算后，在队首召唤 2 只 2/1【潮汐灵】。',
    hint: '1 金衍生破局包：满阵开战直接触发 2 次召唤溢出开炮，留空则送两只挡刀突击手。',
  },
  t_dragon_casket: {
    id: 't_dragon_casket', name: '巨龙合巢匣', tier: 'greater', slot: 'pivot', faction: 'magma', price: 1, art: 'f_amulet',
    gifts: ['v4_rex'],
    text: '立刻获得 1 张 1★【合巢暴龙】；随从开战技结算后，在队首召唤 2 只 2/1【潮汐灵】。',
    hint: '1 金合巢破局包：满阵开战直接把潮汐灵攻血并入 1 号位养出巨型前排。',
  },
  t_raven_casket: {
    id: 't_raven_casket', name: '群鸦潮汐匣', tier: 'greater', slot: 'pivot', faction: 'frost', price: 1, art: 'f_amulet',
    gifts: ['v4_wolfraven'],
    text: '立刻获得 1 张 1★【狼鸦】；随从开战技结算后，在队首召唤 2 只 2/1【潮汐灵】。',
    hint: '1 金突击破局包：潮汐灵登场即享狼鸦加攻与连环扑击。',
  },
  t_iron_wall: {
    id: 't_iron_wall', name: '不动铁壁令', tier: 'greater', slot: 'pivot', faction: 'neutral', price: 1, art: 'eq_guard',
    gifts: ['v4_icegolem'],
    text: '立刻获得 1 张 1★【寒冰魔像】；开战时全队本场获得 +0/+3 生命，且 1 号位获 1 层格挡。',
    hint: '1 金稳血破局包：全队抬高斩杀线并立得四阶护甲稳固重卫。',
  },
  t_glutton_box: {
    id: 't_glutton_box', name: '贪食魔盒', tier: 'greater', slot: 'tactical', faction: 'neutral', price: 3, art: 'rl_runebox',
    gifts: ['v4_scribe'], gluttonBonus: true,
    text: '立刻获得 1 张 1★【移魂侍僧】；本局下一次发动【移魂】时，接收者额外永久获得 +4/+4 与开战 1 层格挡。',
    hint: '终幕无损搬家神器：把早期老兵培养一次性翻倍注入四五阶终极主 C！',
  },
  t_shoulder_banner: {
    id: 't_shoulder_banner', name: '并肩战旗', tier: 'greater', slot: 'tactical', faction: 'neutral', price: 3, art: 'eq_banner',
    text: '每场战斗前 3 轮，我方常规交锋者完成普攻后，其身后首名非障碍友军立即对敌首发动 1 次 100% 攻击力协同普攻。',
    hint: '双核物理队神装，哪怕 1 号位立着铁盾桩或方尖碑，2、3 号位照常双刀集火！',
  },
  t_marshal_seal: {
    id: 't_marshal_seal', name: '统帅金印', tier: 'greater', slot: 'tactical', faction: 'neutral', price: 2, art: 'x_crown',
    text: '首领战与精英战英雄号令预算 +2，每次下达号令后全队恢复 2 生命并本场 +1 攻。',
    hint: '把每一次临场调位、投桩或燃血都变成全队群体回血与号角增益。',
  },
};

export const TRINKET_LIST: TrinketDef[] = Object.values(TRINKETS).filter(
  (t) => t.id !== 't_dragon_casket' && t.id !== 't_raven_casket',
);

export function activeCasketId(activeFactions: Faction[]): string {
  if (activeFactions.includes('abyss')) return 't_siren_casket';
  if (activeFactions.includes('magma')) return 't_dragon_casket';
  return 't_raven_casket';
}

export function needsLesserTrinket(c: Campaign): boolean {
  return (
    c.edition === 36 &&
    c.run.act === 1 &&
    c.run.layer === -1 &&
    !c.run.currentNodeId &&
    c.run.phase === 'map' &&
    !c.lesserTrinketDone
  );
}

export function needsGreaterTrinket(c: Campaign): boolean {
  return (
    c.edition === 36 &&
    c.run.act === 2 &&
    c.run.layer === -1 &&
    !c.run.currentNodeId &&
    c.run.phase === 'map' &&
    !c.greaterTrinketDone
  );
}

export function trinketOffers(c: Campaign, tier: TrinketTier): TrinketDef[] {
  const active = c.activeFactions ?? ['shield', 'blade', 'abyss', 'frost'];
  const rng = mulberry((c.run.seed ^ (tier === 'lesser' ? 0x2468ace1 : 0x13579bdf)) >>> 0);
  const owned = [...c.run.team, ...c.run.hand];
  const countByFac = new Map<Faction, number>();
  for (const f of active) countByFac.set(f, 0);
  for (const u of owned) {
    const f = CARDS[u.id]?.faction;
    if (f && countByFac.has(f)) countByFac.set(f, (countByFac.get(f) || 0) + (u.lvl >= 2 ? 2 : 1));
  }
  const hasCharge = owned.some((u) => !!CARDS[u.id]?.charge);

  const casket = activeCasketId(active);
  const pool = Object.values(TRINKETS).filter((t) => {
    if (t.tier !== tier) return false;
    if (t.id === 't_siren_casket' || t.id === 't_dragon_casket' || t.id === 't_raven_casket') {
      return t.id === casket;
    }
    return t.faction === 'neutral' || active.includes(t.faction);
  });

  const fits = pool
    .filter((t) => t.slot === 'fit')
    .map((t) => ({
      t,
      score:
        (countByFac.get(t.faction) || 0) +
        (t.id === 't_pharaoh_scepter' && hasCharge ? 2.5 : 0) +
        rng() * 0.8,
    }))
    .sort((a, b) => b.score - a.score);

  const pivots = pool
    .filter((t) => t.slot === 'pivot')
    .map((t) => {
      const invested = t.faction !== 'neutral' ? (countByFac.get(t.faction) || 0) : 0;
      const bossId = c.run.nodes.find((n) => n.kind === 'boss')?.bossId;
      const bossBonus =
        t.id === 't_armor_buster' && (bossId === 'v4_decepticle' || bossId === 'v4_sandpanther') ? 1.5 : 0;
      return { t, score: (invested < 2 ? 3 : 0.5) + bossBonus + rng() };
    })
    .sort((a, b) => b.score - a.score);

  const tacticals = pool
    .filter((t) => t.slot === 'tactical')
    .map((t) => ({ t, score: rng() }))
    .sort((a, b) => b.score - a.score);

  const chosen: TrinketDef[] = [];
  const push = (t?: TrinketDef) => {
    if (t && !chosen.includes(t)) chosen.push(t);
  };
  push(fits[0]?.t);
  push(fits[1]?.t);
  push(pivots[0]?.t);
  push(tacticals[0]?.t);
  for (const x of [...fits, ...pivots, ...tacticals]) {
    if (chosen.length >= 4) break;
    push(x.t);
  }
  return chosen.slice(0, 4);
}
