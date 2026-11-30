// v14.0 Midnight Tavern: Live-Gear Heroes x 7-Phase Event Bus x 51-Card Pool
// Naming: [Theme] [Tier C/B/A/S/SSS] · [Core Function] — zero cringe idioms, instant clarity!
// Incorporates all GPT v14 Logic Fixes + Deep Single-Card Permanent Scaling.
(function () {
  window.MT = window.MT || {};

  const THEMES = {
    core:    { id: 'core',    name: '通用', short: '通用', color: '#ffd966', bg: '#3c2f16', desc: '全流派可用的战力、再动、易伤、空位与金币加成' },
    discard: { id: 'discard', name: '换牌', short: '换牌', color: '#6be5ff', bg: '#153447', desc: '通过换牌弃牌触发飞刀、加攻与追打' },
    shield:  { id: 'shield',  name: '盾反', short: '盾反', color: '#78b7ff', bg: '#1a2d4c', desc: '叠护盾抗伤害，并用护盾与受击反击' },
    poison:  { id: 'poison',  name: '剧毒', short: '剧毒', color: '#7ef28a', bg: '#163b22', desc: '叠毒翻倍与回合末无视护盾扣血，还能产金加攻' },
    frost:   { id: 'frost',   name: '极寒', short: '极寒', color: '#9cf4ff', bg: '#11344a', desc: '叠冰降敌攻（回合末保留 50%），满 10 层冻结脆化（受伤 ×1.3）并碎冰爆发' },
    hand:    { id: 'hand',    name: '留手', short: '留手', color: '#f0b85b', bg: '#3d2c12', desc: '留在手牌里即可全队增伤、成长与场下追打' },
    summon:  { id: 'summon',  name: '献祭', short: '献祭', color: '#e288ff', bg: '#361547', desc: '吞噬队友继承战力、空位招剑灵与退场爆发' },
    blood:   { id: 'blood',   name: '燃血', short: '燃血', color: '#ff5c72', bg: '#4a1220', desc: '扣血换高倍率伤害、残血再动与锁血反杀' },
    dice:    { id: 'dice',    name: '奇运', short: '奇运', color: '#ffe066', bg: '#453512', desc: '抛硬币掷骰子触发幸运暴击、加盾与赢金币' }
  };

  const TIERS = {
    C:   { id: 'C',   label: 'C',   color: '#c4ccde', bg: '#2c3242', weight: 0 },
    B:   { id: 'B',   label: 'B',   color: '#79d2ff', bg: '#16334a', weight: 36 },
    A:   { id: 'A',   label: 'A',   color: '#d48cff', bg: '#341c4a', weight: 32 },
    S:   { id: 'S',   label: 'S',   color: '#ffd966', bg: '#473311', weight: 22 },
    SSS: { id: 'SSS', label: 'SSS', color: '#ff6b8b', bg: '#4a1426', weight: 10 }
  };

  // === 单位与秘宝：来自 数据表/*.xlsx → js/content.gen.js（node tools/content.cjs build） ===
  // 效果由 js/v14Effects.js 解释，这里只做模板整理，不再写任何效果字段。
  const CONTENT = window.MT.CONTENT || { units: [], relics: [] };
  const FXR = window.MT.V14_FX;

  function finishUnitTpl(u) {
    const t = { ...u };
    t.ui = FXR ? FXR.deriveUi(t) : {};
    return t;
  }

  const STARTER_TEMPLATES = {};
  const SHOP_HEROES = [];
  for (const u of CONTENT.units) {
    if (u.enabled === false) continue;
    const t = finishUnitTpl(u);
    if (u.kind === 'starter') STARTER_TEMPLATES[t.id] = t;
    else SHOP_HEROES.push(t);
  }

  const ALL_HERO_MAP = {};
  Object.values(STARTER_TEMPLATES).forEach((h) => { ALL_HERO_MAP[h.id] = h; });
  SHOP_HEROES.forEach((h) => { ALL_HERO_MAP[h.id] = h; });

  const RELICS = CONTENT.relics.filter((r) => r.enabled !== false).map((r) => {
    const init = r.init || {};
    return { ...r, initState: () => ({ ...init }) };
  });

  if (FXR) {
    FXR.register(Object.values(ALL_HERO_MAP));
    FXR.register(RELICS);
  }

  // === 6 Tavern Inscriptions (Alchemy / Enhancements) ===
  const INSCRIPTIONS = [
    { id: 'm_red_seal', name: '铭文 S · 双连印', icon: 'icon-c4f8e5f2138f76ed2cd8b08a', color: '#ff5c72', needsHero: true,
      desc: '赋予 1 名队员【双连印】：每次出战自动出手 2 次。' },
    { id: 'm_glass',    name: '铭文 S · 玻璃刃', icon: 'icon-c859b77ca06b34684765a733', color: '#7be8ff', needsHero: true,
      desc: '赋予 1 名队员【玻璃刃】：伤害 ×2.0，出手后本波退场。' },
    { id: 'm_greed',    name: '铭文 A · 贪财徽', icon: 'icon-d7fb4a7519b997571b4ff455', color: '#ffd966', needsHero: true,
      desc: '赋予 1 名队员【贪财徽】：每次出手额外 +2G。' },
    { id: 'm_iron',     name: '铭文 A · 铁壁甲', icon: 'icon-01cd7f904e07647a3ea00e54', color: '#78b7ff', needsHero: true,
      desc: '赋予 1 名队员【铁壁甲】：每次出手额外 +18 护盾。' },
    { id: 'm_clone',    name: '铭文 SSS · 镜像克隆', icon: 'icon-f4767c4065ec5a27484f02e6', color: '#e288ff', needsHero: true,
      desc: '完整复制 1 名队员（保留铭文与全部成长）加入牌组。' },
    { id: 'm_banish',   name: '铭文 B · 驱逐', icon: 'icon-f2c70661b51894b44fd1664b', color: '#ffb84d', needsHero: true, minRoster: 4,
      desc: '永久移除 1 名队员（牌组至少保留 4 人）。' }
  ];

  // === 4 Slot Upgrades (Replaces Poker Hand Level-Ups; now single-purchase shop goods) ===
  const SLOT_UPGRADES = [
    { id: 'slot1', name: '1号位 · 先锋', cost: 4, color: '#78b7ff', short: '升级 +15攻 +12盾',
      desc: '每升 1 级：1 号位出手 +15 攻击、+12 护盾。' },
    { id: 'slot2', name: '2号位 · 中军', cost: 4, color: '#ffd966', short: '升级 +28攻',
      desc: '每升 1 级：2 号位出手 +28 攻击。' },
    { id: 'slot3', name: '3号位 · 压轴', cost: 4, color: '#ff7b6b', short: '升级 +0.25×伤',
      desc: '每升 1 级：3 号位出手 +0.25× 伤害倍率。' },
    { id: 'hand',  name: '手牌区 · 待命', cost: 4, color: '#7ef28a', short: '升级 留手+6攻',
      desc: '每升 1 级：回合结束时留在手牌的队员永久 +6 攻击。' }
  ];

  function getSlotUpgradeCost(slotId, currentLv = 1) {
    const u = SLOT_UPGRADES.find((x) => x.id === slotId);
    const base = u ? u.cost : 4;
    return base + Math.max(0, (currentLv || 1) - 1);
  }

  // === 5 Shop Booster Packs (random 2 per shop, chapter-weighted) ===
  const PACKS = [
    {
      id: 'pack_hero', kind: 'hero', size: 'normal', name: '普通招募包', subtitle: '4选1 招募队员', cost: 4, count: 4,
      icon: 'icon-c73309688fafee8ff6bcb5cd', accent: '#6be5ff', glow: '#369cff', burstVfx: 'fx_f6_winterswake',
      desc: '4 选 1 招募队员加入牌组（概率自带随机铭文）。'
    },
    {
      id: 'pack_hero_deluxe', kind: 'hero', size: 'big', name: '精选招募包', subtitle: '6选1 招募队员', cost: 6, count: 6,
      icon: 'icon-c73309688fafee8ff6bcb5cd', accent: '#ffd966', glow: '#ff9c36', burstVfx: 'fx_f6_winterswake',
      desc: '6 选 1 招募队员加入牌组（更多选项，更易凑齐核心）。'
    },
    {
      id: 'pack_inscription', kind: 'inscription', size: 'normal', name: '普通铭文匣', subtitle: '3选1 强化铭文', cost: 4, count: 3,
      icon: 'icon-0d75e9fcb8c79b6b313ec227', accent: '#df7dff', glow: '#a93dff', burstVfx: 'fx_f4_shadownova',
      desc: '3 选 1 铭文强化队员：双连印、玻璃刃、贪财徽、铁壁甲、克隆或驱逐。'
    },
    {
      id: 'pack_inscription_big', kind: 'inscription', size: 'big', name: '大铭文匣', subtitle: '5选1 强化铭文', cost: 6, count: 5,
      icon: 'icon-0d75e9fcb8c79b6b313ec227', accent: '#ff9ee8', glow: '#c84dff', burstVfx: 'fx_f4_shadownova',
      desc: '5 选 1 铭文强化队员，几乎覆盖全铭文池，后期精修利器。'
    },
    {
      id: 'pack_upgrade', kind: 'upgrade', size: 'normal', name: '强化包', subtitle: '2选1 站位强化', cost: 4, count: 2,
      icon: 'icon-466a5b65794d8ccb2a0b2c48', accent: '#7ef28a', glow: '#38c76a', burstVfx: 'fx_f6_winterswake',
      desc: '从随机 2 个站位强化中 2 选 1，立刻提升对应站位等级。'
    }
  ];

  // Chapter-based pack weights: early favors recruit, late favors inscription
  function getPackWeightsForChapter(chapter = 1) {
    if (chapter <= 2) {
      return { pack_hero: 52, pack_hero_deluxe: 12, pack_inscription: 16, pack_inscription_big: 4, pack_upgrade: 16 };
    }
    if (chapter <= 5) {
      return { pack_hero: 26, pack_hero_deluxe: 18, pack_inscription: 22, pack_inscription_big: 14, pack_upgrade: 20 };
    }
    return { pack_hero: 12, pack_hero_deluxe: 18, pack_inscription: 24, pack_inscription_big: 26, pack_upgrade: 20 };
  }

  function rollShopPackIds(chapter = 1, guaranteeRecruit = false) {
    const weights = getPackWeightsForChapter(chapter);
    const entries = PACKS.map((p) => ({ id: p.id, w: weights[p.id] || 10 }));
    const totalW = entries.reduce((s, e) => s + e.w, 0);
    const pickOne = () => {
      let r = Math.random() * totalW;
      for (const e of entries) {
        r -= e.w;
        if (r <= 0) return e.id;
      }
      return entries[0].id;
    };
    const res = [];
    if (guaranteeRecruit) {
      res.push(Math.random() < 0.8 ? 'pack_hero' : 'pack_hero_deluxe');
    } else {
      res.push(pickOne());
    }
    res.push(pickOne());
    return res;
  }

  // === 5 Tavern Contracts (Balatro Vouchers — Boss-shop only, max 1 purchase per run) ===
  const CONTRACTS = [
    { id: 'c_extra_shelf',      name: '扩充货架',   cost: 9,  color: '#ffd966', icon: 'icon-869de204d8fbc7464e607644',
      short: '商品格 +1',     desc: '每家商店的货架商品格永久 +1（3 格 → 4 格），本局立即生效。' },
    { id: 'c_regular_discount', name: '熟客折扣',   cost: 8,  color: '#6be5ff', icon: 'icon-d7fb4a7519b997571b4ff455',
      short: '刷新基础价 -1G', desc: '商店刷新基础价格永久 -1G（最低 1G），本局立即生效。' },
    { id: 'c_compound_ledger',  name: '复利账本',   cost: 9,  color: '#7ef28a', icon: 'icon-e4ce3c3a0cb7e1c7a1cc0927',
      short: '利息上限 +2G',   desc: '每场战斗结算的金币利息上限永久 +2G（如 5G → 7G）。' },
    { id: 'c_thick_pack',       name: '加厚包装',   cost: 8,  color: '#df7dff', icon: 'icon-c73309688fafee8ff6bcb5cd',
      short: '卡包选项 +1',    desc: '本局开启任意卡包时，可选牌数永久 +1。' },
    { id: 'c_relic_cabinet',    name: '秘宝陈列柜', cost: 10, color: '#ff8a6b', icon: 'icon-585d48d205e145d530bfa722',
      short: '秘宝槽 +1',      desc: '可同时装备的秘宝上限永久 +1，立即生效。' }
  ];

  // === 4 Outpost Skip Tags ===
  const SKIP_TAGS = [
    { id: 'tag_big_pack',   name: '大包券', color: '#df7dff', short: '下家店送免费大卡包',
      desc: '下家商店免费赠送 1 个精选招募包或大铭文匣（0G 开启）。' },
    { id: 'tag_half_relic', name: '半价券', color: '#ffd966', short: '下家店秘宝半价',
      desc: '下家商店随机 1 件秘宝半价出售。' },
    { id: 'tag_cash',       name: '现金',   color: '#7ef28a', short: '立即 +8G',
      desc: '跳过前哨战并立即获得 +8G 军资。' },
    { id: 'tag_reroll',     name: '刷新券', color: '#6be5ff', short: '下家店免费刷新 2 次',
      desc: '下家商店获得 2 次免费刷新机会。' }
  ];

  function rollSkipTag() {
    return SKIP_TAGS[Math.floor(Math.random() * SKIP_TAGS.length)];
  }

  // ===========================================================================
  // 敌人与 Boss 池（docs/设计-敌人与Boss池.md）
  // band：1 = 第 1–3 章，2 = 第 4–6 章，3 = 第 7–8 章。每局开局按段抽好整局顺序（run.encounterSeq）。
  // unitId 是想用的单位；素材还没导入时用 stand 顶替，导入后自动切换（resolveUnit）。
  // ===========================================================================

  // 特性：Boss 自带、前哨敌人、词缀共用
  const ENEMY_TRAITS = {
    armor:    { id: 'armor',    name: '铁皮', color: '#c9d3e6', desc: '每段攻击伤害 −{armor}' },
    dodge:    { id: 'dodge',    name: '灵巧', color: '#9cf4ff', desc: '每回合第一段攻击落空' },
    purity:   { id: 'purity',   name: '净体', color: '#7ef28a', desc: '中毒伤害减半' },
    icy:      { id: 'icy',      name: '冰心', color: '#9cf4ff', desc: '冻结需要 15 层冰霜' },
    regen:    { id: 'regen',    name: '再生', color: '#7ef28a', desc: '回合结束回复 4% 最大血量' },
    bulwark:  { id: 'bulwark',  name: '壁垒', color: '#78b7ff', desc: '每回合最多承受 {capPct}% 最大血量的伤害' },
    enrage:   { id: 'enrage',   name: '激怒', color: '#ff667d', desc: '血量低于一半后伤害 +40%' },
    thick:    { id: 'thick',    name: '厚皮', color: '#f0b85b', desc: '血量 ×1.25，伤害 ×0.75' },
    fragile:  { id: 'fragile',  name: '易碎', color: '#ff9a2e', desc: '血量 ×0.7，伤害 ×1.3' },
    thief:    { id: 'thief',    name: '偷金', color: '#ffd966', desc: '每次攻击偷走当前金币的 10%（至少 1G）' }
  };
  const TRAIT_NUM = {
    armorPctOfChapterHp: 0.008, // 铁皮：每段减伤 = 本章 Boss 基础血量 × 0.8%（前哨、Boss 同值）
    dodgeHits: 1,
    purityMult: 0.5,
    icyFreezeAt: 15,
    baseFreezeAt: 10,
    regenPct: 0.04,
    bulwarkPctBoss: 0.30,
    bulwarkPctOutpost: 0.45,
    enrageBelow: 0.5,
    enrageMult: 1.4,
    thickHp: 1.25, thickDmg: 0.75,
    fragileHp: 0.7, fragileDmg: 1.3,
    thiefPct: 0.10
  };
  // 词缀：第 4–6 章 Boss +1，第 7–8 章 +2；第 5 章起前哨 +1（不和自带重复，厚皮/易碎互斥）
  const AFFIX_RULES = {
    bossByChapter: { 4: 1, 5: 1, 6: 1, 7: 2, 8: 2 },
    outpostFromChapter: 5,
    pool: ['armor', 'dodge', 'purity', 'icy', 'regen', 'bulwark', 'enrage', 'thick', 'fragile', 'thief'],
    exclusive: [['thick', 'fragile'], ['armor', 'dodge']]
  };

  // 招式：倍率相对本场 heavyDmg
  const INTENT_NUM = {
    shield: 0.65, lock3: 0.72, thorns: 0.7,
    pierce: 0.85,   // 破甲击：无视小队护盾
    cleanse: 0.5,   // 净化：清空自身毒和冰
    drain: 0.9,     // 吸血：按未被护盾挡住的比例，回复 10% 最大血量
    drainHealPct: 0.10,
    burn: 0.6,      // 焚手：回合开始烧掉 2 张手牌
    burnCards: 2,
    seal: 0.8,      // 禁换：本回合不能换牌
    disarm: 0.75,   // 缴械：手牌里攻击最高的一张本回合不能上场
    curse: 0.6,     // 诅咒：往抽牌堆塞 2 张诅咒牌（本场有效）
    curseCards: 2
  };

  // 诅咒牌：只在战斗里存在，不进商店、不进卡组
  const CURSE_TPL = finishUnitTpl({
    id: 'curse_hex', kind: 'curse', enabled: true, theme: 'core', tier: 'C',
    shortName: '诅咒', name: '诅咒', atk: 0, cost: 0, tag: '诅咒',
    short: '0 攻 · 占位', desc: 'Boss 塞进来的废牌：0 攻，只能占位。本场战斗结束后消失。',
    isBridge: false, unitId: 'neutral_fog', vfx: 'pfx_shadow_tendrils', placeholder: false,
    effects: [], note: '', isCurse: true
  });
  ALL_HERO_MAP[CURSE_TPL.id] = CURSE_TPL;

  const OUTPOST_POOL = [
    // —— 第 1–3 章 ——
    { id: 'o_spellblade', band: 1, unitId: 'f1_ranged',                     name: '巡逻弓手', title: '前哨斥候', traits: ['fragile'] },
    { id: 'o_sparrow',    band: 1, unitId: 'f2_caster',                     name: '绯衣术士', title: '前哨斥候', traits: ['dodge'] },
    { id: 'o_allomancer', band: 1, unitId: 'neutral_mercarchonspellbinder', name: '金翼缚法者', title: '前哨卫兵', traits: ['purity'] },
    { id: 'o_lanternfox', band: 1, unitId: 'f2_lanternfox',                 name: '灯尾狐',   title: '前哨伏兵', traits: ['dodge'] },
    { id: 'o_towershield',band: 1, unitId: 'f1_tank',          stand: 'f1_ranged',   name: '塔盾卫',   title: '前哨卫兵', traits: ['armor'] },
    { id: 'o_snowfiend',  band: 1, unitId: 'f6_snowman',       stand: 'f6_frostdrake', name: '雪魇',   title: '前哨伏兵', traits: ['icy'] },
    { id: 'o_hornflame',  band: 1, unitId: 'neutral_xho',      stand: 'f2_caster',   name: '角焰兽',   title: '前哨斥候', traits: ['fragile'] },
    { id: 'o_seamgolem',  band: 1, unitId: 'neutral_golemstormmetal', stand: 'neutral_mercarchonspellbinder', name: '熔缝石像', title: '前哨卫兵', traits: ['thick'] },
    { id: 'o_pyromancer', band: 1, unitId: 'f3_pyromancer',                 name: '焰术士',   title: '前哨斥候', traits: ['enrage'] },
    { id: 'o_siren',      band: 1, unitId: 'f4_siren',                      name: '碎石魅妖', title: '前哨伏兵', traits: ['thief'] },
    // —— 第 4–6 章 ——
    { id: 'o_reaper',     band: 2, unitId: 'neutral_mercgambitgirl',        name: '红巾游侠', title: '前哨伏兵', traits: ['thief'] },
    { id: 'o_rancour',    band: 2, unitId: 'f5_primordialgazer',            name: '原初凝视者', title: '前哨精锐', traits: ['regen'] },
    { id: 'o_seraphim',   band: 2, unitId: 'f6_frostdrake',                 name: '晶棘霜龙', title: '前哨精锐', traits: ['icy'] },
    { id: 'o_lizardvet',  band: 2, unitId: 'f5_silitharveteran', stand: 'f5_primordialgazer', name: '白甲蜥兵', title: '前哨精锐', traits: ['armor'] },
    { id: 'o_locust',     band: 2, unitId: 'neutral_blacklocust',           name: '黑钩蝗',   title: '前哨伏兵', traits: ['dodge'] },
    { id: 'o_ogremonk',   band: 2, unitId: 'f2_ogremonk02',                 name: '石臂武僧', title: '前哨卫兵', traits: ['thick'] },
    { id: 'o_voidfiend',  band: 2, unitId: 'f4_daemonvoid',                 name: '虚空魔',   title: '前哨精锐', traits: ['enrage'] },
    { id: 'o_rhyno',      band: 2, unitId: 'f6_arcticrhyno',                name: '霜犀',     title: '前哨卫兵', traits: ['bulwark'] },
    { id: 'o_mechcannon', band: 2, unitId: 'neutral_mechaz0rsuper',         name: '机炮兵',   title: '前哨精锐', traits: ['fragile'] },
    { id: 'o_anubis',     band: 2, unitId: 'f3_anubis',                     name: '扇盾祭司', title: '前哨卫兵', traits: ['purity'] },
    // —— 第 7–8 章 ——
    { id: 'o_solus',      band: 3, unitId: 'neutral_mercflamebloodwarlock', name: '焰骨术师', title: '前哨统领', traits: ['enrage'] },
    { id: 'o_crusader',   band: 3, unitId: 'neutral_monsterdancingblades',  name: '悬刃构装', title: '终末前哨', traits: ['armor'] },
    { id: 'o_bonereaper', band: 3, unitId: 'neutral_bonereaper',            name: '骨镰魂主', title: '前哨统领', traits: ['regen'] },
    { id: 'o_chaoselem',  band: 3, unitId: 'neutral_chaoselemental',        name: '混沌元素', title: '终末前哨', traits: ['fragile'] },
    { id: 'o_blighter',   band: 3, unitId: 'neutral_deathblighter', stand: 'neutral_bonereaper', name: '猩须兽', title: '前哨统领', traits: ['purity'] },
    { id: 'o_wyvern',     band: 3, unitId: 'f6_whitewyvern',  stand: 'f6_frostdrake', name: '白骨飞龙', title: '终末前哨', traits: ['dodge'] },
    { id: 'o_rook',       band: 3, unitId: 'neutral_rook',    stand: 'neutral_mechaz0rsuper', name: '炮台机甲', title: '终末前哨', traits: ['bulwark'] },
    { id: 'o_widow',      band: 3, unitId: 'neutral_whitewidow', stand: 'neutral_mercgambitgirl', name: '白寡妇', title: '前哨统领', traits: ['thief'] },
    { id: 'o_purgatos',   band: 3, unitId: 'neutral_purgatos', stand: 'neutral_chaoselemental', name: '冰血使', title: '终末前哨', traits: ['icy'] },
    { id: 'o_kolossus',   band: 3, unitId: 'f5_kolossus',                   name: '青焰甲兽', title: '前哨统领', traits: ['thick'] }
  ];
  OUTPOST_POOL.forEach((o) => { o.pattern = ['heavy', 'heavy', 'heavy', 'heavy']; o.vfx = o.vfx || 'pfx_heavy_cleave'; });

  const BOSS_POOL = [
    // —— 第 1–3 章 ——
    { id: 'b_antiswarm',  band: 1, unitId: 'boss_antiswarm',       name: '噬群巨魔',   title: '先锋',     vfx: 'pfx_acid_splash',     pattern: ['heavy', 'charge', 'heavy', 'heavy'] },
    { id: 'b_decepticle', band: 1, unitId: 'boss_decepticleprime', name: '幻影构装',   title: '机械卫兵', vfx: 'pfx_zap_hit',         pattern: ['shield', 'charge', 'heavy', 'shield'] },
    { id: 'b_solfist',    band: 1, unitId: 'boss_solfist',         name: '烈阳铁拳',   title: '熔火守门', vfx: 'pfx_flame_pillar',    pattern: ['heavy', 'charge', 'thorns', 'heavy'] },
    { id: 'b_wolfpunch',  band: 1, unitId: 'boss_wolfpunch',  stand: 'boss_solfist',   name: '碎甲拳手', title: '破阵者', vfx: 'pfx_heavy_cleave', dmgMult: 0.6, pattern: ['pierce', 'charge', 'heavy', 'pierce'] },
    { id: 'b_protector',  band: 1, unitId: 'boss_protector',  stand: 'boss_decepticle', name: '铜壁守卫', title: '铁律机兵', vfx: 'pfx_zap_hit', traits: ['armor'], hpMult: 0.9, pattern: ['heavy', 'shield', 'heavy', 'charge'] },
    { id: 'b_skurge',     band: 1, unitId: 'boss_skurge',     stand: 'boss_antiswarm', name: '朱刃游侠', title: '影步刺客', vfx: 'pfx_blood_claws', traits: ['dodge'], pattern: ['heavy', 'charge', 'heavy', 'heavy'] },
    { id: 'b_umbra',      band: 1, unitId: 'boss_umbra',      stand: 'boss_antiswarm', name: '双首蝎兽', title: '沙穴毒王', vfx: 'pfx_acid_splash', traits: ['purity'], pattern: ['heavy', 'cleanse', 'heavy', 'charge'] },
    { id: 'b_kane',       band: 1, unitId: 'boss_kane',       stand: 'boss_decepticle', name: '霜枪骑士', title: '寒霜先锋', vfx: 'pfx_ice_spikes', traits: ['icy'], pattern: ['lock3', 'charge', 'heavy', 'heavy'] },
    // —— 第 4–6 章 ——
    { id: 'b_vampire',    band: 2, unitId: 'boss_vampire',         name: '猩红伯爵',   title: '血月领主', vfx: 'pfx_blood_claws',     pattern: ['charge', 'drain', 'lock3', 'heavy'] },
    { id: 'b_boreal',     band: 2, unitId: 'boss_borealjuggernaut',name: '极北冰巨兽', title: '永冬霸主', vfx: 'pfx_ice_spikes',      pattern: ['lock3', 'charge', 'shield', 'heavy'] },
    { id: 'b_cindera',    band: 2, unitId: 'boss_cindera',         name: '灰烬女皇',   title: '焚城妖姬', vfx: 'pfx_heavy_cleave',    hpMult: 1.1, pattern: ['thorns', 'charge', 'heavy', 'heavy'] },
    { id: 'b_malyk',      band: 2, unitId: 'boss_malyk',      stand: 'boss_cindera',   name: '裂角咒术师', title: '黑焰巫首', vfx: 'pfx_shadow_tendrils', hpMult: 0.85, pattern: ['curse', 'charge', 'heavy', 'lock3'] },
    { id: 'b_sandpanther',band: 2, unitId: 'boss_sandpanther', stand: 'boss_borealjuggernaut', name: '砂金猎豹', title: '荒丘猎首', vfx: 'pfx_flame_pillar', traits: ['enrage'], hpMult: 0.9, pattern: ['burn', 'heavy', 'charge', 'burn'] },
    { id: 'b_taskmaster', band: 2, unitId: 'boss_taskmaster', stand: 'boss_vampire',   name: '鞭笞监工', title: '苦役之主', vfx: 'pfx_blood_claws', pattern: ['seal', 'heavy', 'charge', 'seal'] },
    { id: 'b_wraith',     band: 2, unitId: 'boss_wraith',     stand: 'boss_vampire',   name: '牵颚怨灵', title: '噬魂者', vfx: 'pfx_shadow_tendrils', traits: ['regen'], hpMult: 0.82, pattern: ['drain', 'charge', 'heavy', 'drain'] },
    { id: 'b_emp',        band: 2, unitId: 'boss_emp',        stand: 'boss_decepticleprime', name: '电弧拳魔', title: '雷甲斗士', vfx: 'pfx_zap_hit', traits: ['armor'], hpMult: 0.8, pattern: ['disarm', 'heavy', 'charge', 'pierce'] },
    // —— 第 7–8 章 ——
    { id: 'b_chaosknight',band: 3, unitId: 'boss_chaosknight',     name: '混沌黑骑',   title: '裂隙统帅', vfx: 'pfx_shadow_tendrils', pattern: ['shield', 'charge', 'lock3', 'heavy'] },
    { id: 'b_skyfall',    band: 3, unitId: 'boss_skyfalltyrant',   name: '天陨暴君',   title: '终末之影', vfx: 'pfx_dark_explosion',  pattern: ['charge', 'thorns', 'lock3', 'heavy'] },
    { id: 'b_invader',    band: 3, unitId: 'boss_invader',         name: '裂空侵略者', title: '星门先驱', vfx: 'pfx_zap_hit',  traits: ['bulwark'], hpMult: 0.85, pattern: ['heavy', 'charge', 'pierce', 'heavy'] },
    { id: 'b_shinkage',   band: 3, unitId: 'boss_shinkagezendo',   name: '影流剑圣',   title: '无明之刃', vfx: 'pfx_heavy_cleave', traits: ['dodge'], dmgMult: 0.8, pattern: ['pierce', 'disarm', 'charge', 'heavy'] },
    { id: 'b_wujin',      band: 3, unitId: 'boss_wujin',           name: '赤甲武尊',   title: '不动明王', vfx: 'pfx_flame_pillar', traits: ['enrage', 'armor'], hpMult: 0.8, dmgMult: 0.9, pattern: ['heavy', 'charge', 'seal', 'heavy'] },
    { id: 'b_manaman',    band: 3, unitId: 'boss_manaman',         name: '金角秘法师', title: '万法归一', vfx: 'pfx_zap_hit',  traits: ['purity'], hpMult: 0.9, pattern: ['cleanse', 'shield', 'charge', 'curse'] },
    { id: 'b_gol',        band: 3, unitId: 'boss_gol',        stand: 'boss_manaman',     name: '蓝焰判官', title: '冥火审判', vfx: 'pfx_ice_spikes', traits: ['icy'], hpMult: 0.9, pattern: ['curse', 'lock3', 'charge', 'drain'] },
    { id: 'b_unhallowed', band: 3, unitId: 'boss_unhallowed', stand: 'boss_shinkagezendo', name: '白首亡主', title: '不洁之冠', vfx: 'pfx_dark_explosion', traits: ['regen'], hpMult: 0.9, pattern: ['burn', 'drain', 'charge', 'heavy'] }
  ];

  // 旧版固定顺序（教程关和没有 encounterSeq 的旧存档用）
  const LEGACY_BOSS_SEQ = ['b_antiswarm', 'b_decepticle', 'b_solfist', 'b_vampire', 'b_boreal', 'b_cindera', 'b_chaosknight', 'b_skyfall'];
  const LEGACY_OUTPOST_SEQ = ['o_spellblade', 'o_sparrow', 'o_allomancer', 'o_reaper', 'o_rancour', 'o_seraphim', 'o_solus', 'o_crusader'];

  const BOSS_MAP = {}; BOSS_POOL.forEach((b) => { BOSS_MAP[b.id] = b; });
  const OUTPOST_MAP = {}; OUTPOST_POOL.forEach((o) => { OUTPOST_MAP[o.id] = o; });

  function bandOfChapter(chapter) { return chapter <= 3 ? 1 : chapter <= 6 ? 2 : 3; }

  function hasUnitArt(unitId) {
    const man = (typeof globalThis !== 'undefined' && globalThis.DuelystH5Manifest) || null;
    if (!man || !man.units) return true; // 拿不到清单（如模拟器）就按原样用
    return Boolean(man.units[unitId]);
  }
  function resolveUnit(tpl) {
    if (!tpl.stand || hasUnitArt(tpl.unitId)) return tpl.unitId;
    return tpl.stand;
  }

  function shuffled(arr, rnd) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(rnd() * (i + 1));
      [a[i], a[j]] = [a[j], a[i]];
    }
    return a;
  }

  function rollAffixes(n, existing, rnd) {
    const out = [];
    const taken = new Set(existing);
    const blocked = (id) => taken.has(id) || AFFIX_RULES.exclusive.some((grp) => grp.includes(id) && grp.some((x) => x !== id && taken.has(x)));
    for (const id of shuffled(AFFIX_RULES.pool, rnd)) {
      if (out.length >= n) break;
      if (blocked(id)) continue;
      out.push(id);
      taken.add(id);
    }
    return out;
  }

  // 开局抽好整局：每章 Boss、前哨敌人和词缀。同一段不重复。
  function rollEncounterSeq(chapters = 8, rnd = Math.random, opts = {}) {
    const boss = [];
    const outpost = [];
    const bossAffix = [];
    const outpostAffix = [];
    const bagBoss = {};
    const bagOut = {};
    for (let ch = 1; ch <= chapters; ch++) {
      const band = bandOfChapter(Math.min(ch, 8));
      if (!bagBoss[band] || !bagBoss[band].length) bagBoss[band] = shuffled(BOSS_POOL.filter((b) => b.band === band).map((b) => b.id), rnd);
      if (!bagOut[band] || !bagOut[band].length) bagOut[band] = shuffled(OUTPOST_POOL.filter((o) => o.band === band).map((o) => o.id), rnd);
      const bId = (opts.forceBoss && opts.forceBoss[ch]) || bagBoss[band].pop();
      const oId = bagOut[band].pop();
      boss.push(bId);
      outpost.push(oId);
      const nB = opts.noAffix ? 0 : (AFFIX_RULES.bossByChapter[Math.min(ch, 8)] || 0);
      bossAffix.push(rollAffixes(nB, (BOSS_MAP[bId] && BOSS_MAP[bId].traits) || [], rnd));
      const nO = (!opts.noAffix && ch >= AFFIX_RULES.outpostFromChapter) ? 1 : 0;
      outpostAffix.push(rollAffixes(nO, (OUTPOST_MAP[oId] && OUTPOST_MAP[oId].traits) || [], rnd));
    }
    return { v: 1, boss, outpost, bossAffix, outpostAffix, bossRerolls: 0 };
  }

  // 广告换 Boss：同段重抽一个本局还没出现过的，词缀一并重抽
  function rerollSeqBoss(seq, chapter, rnd = Math.random) {
    if (!seq || !seq.boss) return null;
    const i = chapter - 1;
    const band = bandOfChapter(Math.min(chapter, 8));
    const used = new Set(seq.boss);
    const cands = BOSS_POOL.filter((b) => b.band === band && !used.has(b.id));
    if (!cands.length) return null;
    const pick = cands[Math.floor(rnd() * cands.length)];
    seq.boss[i] = pick.id;
    const nB = (seq.bossAffix[i] || []).length;
    seq.bossAffix[i] = rollAffixes(nB, pick.traits || [], rnd);
    seq.bossRerolls = (seq.bossRerolls || 0) + 1;
    return pick;
  }

  function traitText(id, enc) {
    const t = ENEMY_TRAITS[id];
    if (!t) return id;
    return t.desc.replace('{armor}', enc && enc.armor ? enc.armor : '?').replace('{capPct}', enc && enc.bulwarkPct ? Math.round(enc.bulwarkPct * 100) : '?');
  }

  // 8 Chapters × (Outpost -> Boss) = 16 Fights & 16 Shops
  // 2026-11-29 随机敌人池上线后按 16 战结构重调第 4–8 章首领血量（node sim/cli.js run，老手 AI、标准难度、零广告）：
  // 通关率 42.7% → 28.2%（新种子复测），第 4–8 章本章通过 74 / 79 / 82 / 74 / 80%。
  // 同日加强第 4–8 章前哨（原来几乎不掉血，等于白给一家店）：前哨胜率 89–94%、每场掉 9–13 血，
  // 老手通关 31.5%（种子 7001）。第 1–3 章前哨保持原值，新手 AI 打过第 3 章仍约 60%。
  const WAVE_CONFIG = [
    { wave: 1, hp: 480,   heavyDmg: 22, ultDmg: 32, baseReward: 5,  outpost: { hp: 240,   heavyDmg: 12, baseReward: 3, maxRounds: 3 } },
    { wave: 2, hp: 740,   heavyDmg: 26, ultDmg: 38, baseReward: 5,  outpost: { hp: 400,   heavyDmg: 14, baseReward: 3, maxRounds: 3 } },
    { wave: 3, hp: 1300,  heavyDmg: 28, ultDmg: 40, baseReward: 6,  outpost: { hp: 720,   heavyDmg: 16, baseReward: 4, maxRounds: 3 } },
    { wave: 4, hp: 3900,  heavyDmg: 38, ultDmg: 52, baseReward: 6,  outpost: { hp: 2300,  heavyDmg: 30, baseReward: 4, maxRounds: 3 } },
    { wave: 5, hp: 8000,  heavyDmg: 46, ultDmg: 60, baseReward: 7,  outpost: { hp: 5000,  heavyDmg: 38, baseReward: 4, maxRounds: 3 } },
    { wave: 6, hp: 19000, heavyDmg: 50, ultDmg: 63, baseReward: 7,  outpost: { hp: 13000, heavyDmg: 46, baseReward: 5, maxRounds: 3 } },
    { wave: 7, hp: 33000, heavyDmg: 54, ultDmg: 66, baseReward: 8,  outpost: { hp: 24000, heavyDmg: 52, baseReward: 5, maxRounds: 3 } },
    { wave: 8, hp: 54000, heavyDmg: 62, ultDmg: 74, baseReward: 10, outpost: { hp: 40000, heavyDmg: 58, baseReward: 6, maxRounds: 3 } }
  ];

  // seq 为空（教程 / 旧存档）时走旧版固定顺序
  function getStageEncounter(chapter, stage = 'boss', seq = null) {
    const idx = Math.min(WAVE_CONFIG.length - 1, Math.max(0, chapter - 1));
    const cfg = WAVE_CONFIG[idx];
    const extraScale = chapter > 8 ? Math.pow(1.62, chapter - 8) : 1;
    const isOutpost = stage === 'outpost';
    const si = chapter - 1;
    let tpl;
    let affixes = [];
    if (isOutpost) {
      const id = seq && seq.outpost && seq.outpost[si];
      tpl = (id && OUTPOST_MAP[id]) || OUTPOST_MAP[LEGACY_OUTPOST_SEQ[idx]];
      if (id && seq.outpostAffix) affixes = seq.outpostAffix[si] || [];
    } else {
      const id = seq && seq.boss && seq.boss[si];
      tpl = (id && BOSS_MAP[id]) || BOSS_MAP[LEGACY_BOSS_SEQ[idx]];
      if (id && seq.bossAffix) affixes = seq.bossAffix[si] || [];
    }
    const baseTraits = tpl.traits || [];
    const traits = baseTraits.concat(affixes.filter((a) => !baseTraits.includes(a)));
    const has = (t) => traits.includes(t);
    let hpMult = (tpl.hpMult || 1) * (has('thick') ? TRAIT_NUM.thickHp : 1) * (has('fragile') ? TRAIT_NUM.fragileHp : 1);
    let dmgMult = (tpl.dmgMult || 1) * (has('thick') ? TRAIT_NUM.thickDmg : 1) * (has('fragile') ? TRAIT_NUM.fragileDmg : 1);
    const baseHp = isOutpost ? cfg.outpost.hp : cfg.hp;
    const maxHp = Math.round(baseHp * extraScale * hpMult);
    const heavy = Math.round((isOutpost ? cfg.outpost.heavyDmg : cfg.heavyDmg) * dmgMult);
    const ult = Math.round((isOutpost ? cfg.outpost.heavyDmg : cfg.ultDmg) * dmgMult);
    const enc = {
      ...tpl,
      unitId: resolveUnit(tpl),
      artUnitId: tpl.unitId,
      wave: chapter,
      chapter,
      stage: isOutpost ? 'outpost' : 'boss',
      isOutpost,
      maxRounds: isOutpost ? (cfg.outpost.maxRounds || 3) : 4,
      maxHp,
      heavyDmg: heavy,
      ultDmg: ult,
      breakThreshold: Math.round(maxHp * (isOutpost ? 0.35 : 0.28)),
      shieldGain: isOutpost ? 0 : Math.round(maxHp * 0.20),
      reward: (isOutpost ? cfg.outpost.baseReward : cfg.baseReward) + (chapter > 8 ? (isOutpost ? 1 : 2) : 0),
      traits,
      baseTraits,
      affixes,
      armor: has('armor') ? Math.max(2, Math.round(cfg.hp * extraScale * TRAIT_NUM.armorPctOfChapterHp)) : 0,
      bulwarkPct: has('bulwark') ? (isOutpost ? TRAIT_NUM.bulwarkPctOutpost : TRAIT_NUM.bulwarkPctBoss) : 0
    };
    enc.trait = describeEncounter(enc);
    return enc;
  }

  const INTENT_LABELS = {
    heavy: '重击', charge: '蓄力', shield: '魔盾', lock3: '封 3', thorns: '反伤',
    pierce: '破甲', cleanse: '净化', drain: '吸血', burn: '焚手', seal: '禁换', disarm: '缴械', curse: '诅咒'
  };

  // 名字下方那行短说明：特性 + 招式里的特殊招
  function describeEncounter(enc) {
    const parts = (enc.traits || []).map((t) => (ENEMY_TRAITS[t] ? ENEMY_TRAITS[t].name : t));
    const special = [];
    for (const k of enc.pattern || []) {
      if (k === 'heavy' || k === 'charge') continue;
      const lbl = INTENT_LABELS[k] || k;
      if (!special.includes(lbl)) special.push(lbl);
    }
    const all = parts.concat(special);
    return all.length ? all.join(' · ') : (enc.isOutpost ? '常规突袭' : '高伤重击');
  }

  function getWaveBoss(wave, stage = 'boss', seq = null) {
    return getStageEncounter(wave, stage, seq);
  }

  let _uidSeq = 1;
  // 单位实例：模板字段 + uid + 当前攻击 + 计数器 fx + 铭文。效果本身不拷贝，始终按 tplId 查模板（存档更小、改表即生效）
  function makeHeroInstance(tplIdOrObj, overrides = {}) {
    const tpl = typeof tplIdOrObj === 'string' ? ALL_HERO_MAP[tplIdOrObj] : tplIdOrObj;
    const baseAtk = tpl.atk || 0;
    const { effects, note, ...rest } = tpl;
    return {
      ...rest,
      uid: 'u14_' + (_uidSeq++) + '_' + Math.random().toString(36).slice(2, 6),
      tplId: tpl.id,
      baseAtk,
      atk: baseAtk + (overrides.bonusAtk || 0),
      fx: overrides.fx ? JSON.parse(JSON.stringify(overrides.fx)) : {},
      redSeal: Boolean(overrides.redSeal),
      glassBlade: Boolean(overrides.glassBlade),
      greedBadge: Boolean(overrides.greedBadge),
      ironPlated: Boolean(overrides.ironPlated)
    };
  }

  function cloneHeroInstance(src) {
    return makeHeroInstance(src.tplId, {
      bonusAtk: src.atk - src.baseAtk,
      fx: src.fx,
      redSeal: src.redSeal,
      glassBlade: src.glassBlade,
      greedBadge: src.greedBadge,
      ironPlated: src.ironPlated
    });
  }

  // 单位是否已成长（攻击变高或有永久计数），给界面打「已成长」标
  function heroHasGrown(h) {
    if (!h) return false;
    if ((h.atk || 0) > (h.baseAtk || 0)) return true;
    return Object.keys(h.fx || {}).some((k) => !k.startsWith('@') && !k.includes('#') && Number(h.fx[k]) > 0);
  }

  // 刷新存档里的模板字段（改表后旧存档也能看到新文案/新派生信息）
  function refreshHeroFromTpl(h) {
    const tpl = ALL_HERO_MAP[h.tplId || h.id];
    if (!tpl) return false;
    const { effects, note, atk, ...rest } = tpl;
    Object.assign(h, rest, { tplId: tpl.id, baseAtk: atk || 0 });
    if (!h.fx) h.fx = {};
    return true;
  }

  function makeRelicInstance(tpl) {
    const { effects, note, ...rest } = tpl;
    return {
      ...rest,
      uid: 'r14_' + (_uidSeq++) + '_' + Math.random().toString(36).slice(2, 6),
      state: tpl.initState ? tpl.initState() : {}
    };
  }

  function createStarterRoster() {
    const ids = [
      'st_blade', 'st_blade', 'st_blade',
      'st_guard', 'st_guard',
      'st_scout',
      'st_drummer',
      'st_waiter'
    ];
    return ids.map((id) => makeHeroInstance(id));
  }

  function weightedPick(pool, count, excludeIds = new Set()) {
    const avail = pool.filter((item) => !excludeIds.has(item.id));
    const picked = [];
    const used = new Set();
    while (picked.length < count && used.size < avail.length) {
      const rem = avail.filter((x) => !used.has(x.id));
      const totalW = rem.reduce((s, x) => s + ((TIERS[x.tier] && TIERS[x.tier].weight) || 20), 0);
      let r = Math.random() * totalW;
      let chosen = rem[0];
      for (const item of rem) {
        r -= ((TIERS[item.tier] && TIERS[item.tier].weight) || 20);
        if (r <= 0) { chosen = item; break; }
      }
      used.add(chosen.id);
      picked.push(chosen);
    }
    return picked;
  }

  function getActiveShopHeroes(activeThemes = ['discard', 'shield', 'poison']) {
    const allowed = new Set(['core', ...activeThemes]);
    return SHOP_HEROES.filter((h) => allowed.has(h.theme));
  }

  function getActiveRelics(activeThemes = ['discard', 'shield', 'poison']) {
    const allowed = new Set(['core', ...activeThemes]);
    return RELICS.filter((r) => allowed.has(r.theme));
  }

  window.MT.V14_DATA = {
    THEMES,
    TIERS,
    ACTIVE_THEMES: ['discard', 'shield', 'poison'],
    STARTER_TEMPLATES,
    SHOP_HEROES,
    ALL_HERO_MAP,
    RELICS,
    INSCRIPTIONS,
    SLOT_UPGRADES,
    PACKS,
    CONTRACTS,
    SKIP_TAGS,
    OUTPOST_POOL,
    BOSS_POOL,
    BOSS_MAP,
    OUTPOST_MAP,
    ENEMY_TRAITS,
    TRAIT_NUM,
    AFFIX_RULES,
    INTENT_NUM,
    INTENT_LABELS,
    CURSE_TPL,
    WAVE_CONFIG,
    SQUAD_MAX_HP: 100,
    MAX_ROUNDS: 4,            // Boss 速胜基准：4 回合内击杀拿速胜金；前哨战为 3 回合
    BERSERK_MULT: 1.5,        // 超出速胜基准回合起「日蚀狂暴」：重击固定 ×1.5
    HARD_ROUND_CAP: 10,       // 安全上限，仅防极端堆盾卡死，正常不应触发
    WAVE_CLEAR_HEAL_PCT: 0.30,// 血条跨波继承：Boss 战过关回复最大血量 30%（前哨战不回血）
    REVIVE_HP_PCT: 0.50,      // 广告复活时血量回到 50%
    BASE_DISCARDS: 2,
    HAND_SIZE: 6,
    BASE_POISON_PER_STACK: 10,
    getSlotUpgradeCost,
    getPackWeightsForChapter,
    rollShopPackIds,
    rollSkipTag,
    getStageEncounter,
    getWaveBoss,
    rollEncounterSeq,
    rerollSeqBoss,
    bandOfChapter,
    traitText,
    describeEncounter,
    makeHeroInstance,
    cloneHeroInstance,
    makeRelicInstance,
    createStarterRoster,
    heroHasGrown,
    refreshHeroFromTpl,
    weightedPick,
    getActiveShopHeroes,
    getActiveRelics
  };
})();
