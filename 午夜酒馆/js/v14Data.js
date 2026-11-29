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
    frost:   { id: 'frost',   name: '极寒', short: '极寒', color: '#9cf4ff', bg: '#11344a', desc: '叠冰降 Boss 攻击，满 10 层冻结并碎冰爆发' },
    hand:    { id: 'hand',    name: '留手', short: '留手', color: '#f0b85b', bg: '#3d2c12', desc: '留在手牌里即可全队增伤、成长与场下追打' },
    summon:  { id: 'summon',  name: '献祭', short: '献祭', color: '#e288ff', bg: '#361547', desc: '吞噬队友永久继承战力、空位招剑灵与退场爆发' },
    blood:   { id: 'blood',   name: '燃血', short: '燃血', color: '#ff5c72', bg: '#4a1220', desc: '扣血换高倍率伤害、残血再动与锁血反杀' },
    dice:    { id: 'dice',    name: '赌博', short: '赌博', color: '#ffe066', bg: '#453512', desc: '抛硬币掷骰子赌高倍暴击、加盾与赢金币' }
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

  // === 4 Slot Upgrades (Replaces Poker Hand Level-Ups!) ===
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

  const PACKS = [
    {
      id: 'pack_hero', name: '稀客招募包', subtitle: '4选1 招募队员', cost: 4, count: 4,
      icon: 'icon-c73309688fafee8ff6bcb5cd', accent: '#6be5ff', glow: '#369cff', burstVfx: 'fx_f6_winterswake',
      desc: '4 选 1 招募队员加入牌组（概率自带随机铭文）。'
    },
    {
      id: 'pack_inscription', name: '铭文匣', subtitle: '3选1 强化铭文', cost: 4, count: 3,
      icon: 'icon-0d75e9fcb8c79b6b313ec227', accent: '#df7dff', glow: '#a93dff', burstVfx: 'fx_f4_shadownova',
      desc: '3 选 1 铭文强化队员：双连印、玻璃刃、贪财徽、铁壁甲、克隆或驱逐。'
    }
  ];

  // === 8 Recalibrated Active Mirror-Lake Bosses (GPT Fix #1) ===
  const BOSS_POOL = [
    { id: 'b_antiswarm',  unitId: 'boss_antiswarm',       name: '噬群巨魔',   title: '先锋',     trait: '高伤重击',          vfx: 'pfx_acid_splash',     pattern: ['heavy', 'charge', 'heavy', 'heavy'] },
    { id: 'b_decepticle', unitId: 'boss_decepticle',      name: '幻影构装',   title: '机械卫兵', trait: '护盾防御',          vfx: 'pfx_zap_hit',         pattern: ['shield', 'charge', 'heavy', 'shield'] },
    { id: 'b_solfist',    unitId: 'boss_solfist',         name: '烈阳铁拳',   title: '熔火守门', trait: '受击反伤',          vfx: 'pfx_flame_pillar',    pattern: ['heavy', 'charge', 'thorns', 'heavy'] },
    { id: 'b_vampire',    unitId: 'boss_vampire',         name: '猩红伯爵',   title: '血月领主', trait: '封锁 3 号位',       vfx: 'pfx_blood_claws',     pattern: ['charge', 'heavy', 'lock3', 'heavy'] },
    { id: 'b_boreal',     unitId: 'boss_borealjuggernaut',name: '极北冰巨兽', title: '永冬霸主', trait: '护盾 · 封锁 3 号位', vfx: 'pfx_ice_spikes',      pattern: ['lock3', 'charge', 'shield', 'heavy'] },
    { id: 'b_cindera',    unitId: 'boss_cindera',         name: '灰烬女皇',   title: '焚城妖姬', trait: '猛攻 · 受击反伤',   vfx: 'pfx_heavy_cleave',    pattern: ['thorns', 'charge', 'heavy', 'heavy'] },
    { id: 'b_chaosknight',unitId: 'boss_chaosknight',     name: '混沌黑骑',   title: '裂隙统帅', trait: '护盾 · 封锁 3 号位', vfx: 'pfx_shadow_tendrils', pattern: ['shield', 'charge', 'lock3', 'heavy'] },
    { id: 'b_skyfall',    unitId: 'boss_skyfalltyrant',   name: '天陨暴君',   title: '终末之影', trait: '反伤 · 封锁 3 号位', vfx: 'pfx_dark_explosion',  pattern: ['charge', 'thorns', 'lock3', 'heavy'] }
  ];

  // Calibrated Wave Curve (Smooth W1-W2 onboarding; steep W4-W8 pressure for ~20-30% zero-ad clear rate!)
  // Tuned 2026-11-28 with sim (node sim/cli.js run): W1–W3 eased so new players
  // get past the opening (novice AI W2 39%→87%, W3 cumulative 12%→50%), W4 softened,
  // and W6–W8 hardened so the late game is not a victory lap. Expert AI clear rate
  // stays ~30% at 标准; per-wave pass from W4: 70 / 69 / 81 / 86 / 88%.
  const WAVE_CONFIG = [
    { wave: 1, hp: 480,   heavyDmg: 22, ultDmg: 32, baseReward: 7,  bossIdx: 0 },
    { wave: 2, hp: 740,   heavyDmg: 26, ultDmg: 38, baseReward: 8,  bossIdx: 1 },
    { wave: 3, hp: 1300,  heavyDmg: 28, ultDmg: 40, baseReward: 9,  bossIdx: 2 },
    { wave: 4, hp: 2900,  heavyDmg: 38, ultDmg: 52, baseReward: 10, bossIdx: 3 },
    { wave: 5, hp: 5800,  heavyDmg: 46, ultDmg: 60, baseReward: 11, bossIdx: 4 },
    { wave: 6, hp: 12500, heavyDmg: 50, ultDmg: 63, baseReward: 12, bossIdx: 5 },
    { wave: 7, hp: 24000, heavyDmg: 54, ultDmg: 66, baseReward: 13, bossIdx: 6 },
    { wave: 8, hp: 44000, heavyDmg: 62, ultDmg: 74, baseReward: 16, bossIdx: 7 }
  ];

  function getWaveBoss(wave) {
    const idx = Math.min(WAVE_CONFIG.length - 1, Math.max(0, wave - 1));
    const cfg = WAVE_CONFIG[idx];
    const extraScale = wave > 8 ? Math.pow(1.62, wave - 8) : 1;
    const tpl = BOSS_POOL[cfg.bossIdx];
    const maxHp = Math.round(cfg.hp * extraScale);
    return {
      ...tpl,
      wave,
      maxHp,
      heavyDmg: cfg.heavyDmg,
      ultDmg: cfg.ultDmg,
      breakThreshold: Math.round(maxHp * 0.28),
      shieldGain: Math.round(maxHp * 0.20),
      reward: cfg.baseReward + (wave > 8 ? 2 : 0)
    };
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
    BOSS_POOL,
    WAVE_CONFIG,
    SQUAD_MAX_HP: 100,
    MAX_ROUNDS: 4,            // 速胜基准：4 回合内击杀拿速胜金；第 4 回合后不再判负
    BERSERK_MULT: 1.5,        // 第 5 回合起「日蚀狂暴」：Boss 重击固定 ×1.5
    HARD_ROUND_CAP: 10,       // 安全上限，仅防极端堆盾卡死，正常不应触发
    WAVE_CLEAR_HEAL_PCT: 0.30,// 血条跨波继承：过波回复最大血量 30%
    REVIVE_HP_PCT: 0.50,      // 广告复活时血量回到 50%
    BASE_DISCARDS: 2,
    HAND_SIZE: 6,
    BASE_POISON_PER_STACK: 10,
    getWaveBoss,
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
