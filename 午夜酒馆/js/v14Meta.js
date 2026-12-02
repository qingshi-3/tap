// v14.2 Meta Progression: Orbs + Shards (10->1), 10 Neutral Heroes, 6 Live Theme Packs (3 Free + 3 Unlockable),
// Achievements (12), Active-Run Resume Snapshot, and TapTap Cloud Save Sync.
(function () {
  window.MT = window.MT || {};

  const STORAGE_KEY = 'mt_v14_2_meta_v1';
  const LEGACY_KEY = 'mt_v14_1_meta_v1';

  const HEROES_META = [
    { id: 'hero_01', code: '01', codename: 'CRIMSON BLADE', group: '主力主将', accent: '#ffd966', accent2: '#ff5c8a', uiAccent: '#b8323f', portrait: './assets/heroes/hero_01.webp?v=252', cutout: './assets/heroes/cutout/hero_01.webp?v=278', slicePos: '50% 20%', artScale: 0.98, artY: -30, avatarPos: '50% 22%', title: '绯红之刃', name: '露西娅', cost: 0,  unitId: 'f1_spellbladeadept', skillType: '被动', skillName: '剑舞连段', desc: '每 3 次出手，露西娅亲自冲上场追斩一刀：伤害 = 剑势（每一段出手把实际伤害的 30% 存进剑里）；同一手里第 2 刀 ×1.5、第 3 刀 ×2，依次递增。', baseFx: { bladeDance: true, bladePct: 0.3, bladeEvery: 3, bladeEscStep: 0.5 } },
    { id: 'hero_02', code: '02', codename: 'AEGIS MAIDEN',  group: '主力主将', accent: '#6be5ff', accent2: '#3a88ff', uiAccent: '#5fb6d6', portrait: './assets/heroes/hero_02.webp?v=263', cutout: './assets/heroes/cutout/hero_02.webp?v=281', slicePos: '50% 22%', artScale: 0.99, artY: -34, avatarPos: '50% 22%', title: '霜晶壁垒', name: '克莱尔', cost: 12, unitId: 'f1_3rdgeneral',      skillType: '被动', skillName: '圣盾庇护', desc: '每场开局 +15 护盾，小队血量上限 +15。', startShield: 15, maxHpBonus: 15 },
    { id: 'hero_03', code: '03', codename: 'PHANTOM DEAL',  group: '主力主将', accent: '#4ef0c4', accent2: '#38a6e8', uiAccent: '#2f8a64', portrait: './assets/heroes/hero_03.webp?v=263', cutout: './assets/heroes/cutout/hero_03.webp?v=281', slicePos: '50% 22%', artScale: 0.98, artY: -34, avatarPos: '50% 24%', title: '诡影牌师', name: '莱拉',   cost: 20, unitId: 'f2_altgeneral',      skillType: '被动', skillName: '灵手洗牌', desc: '每场换牌次数 +1。', extraDiscards: 1 },
    { id: 'hero_05', code: '04', codename: 'LONE ECLIPSE',  group: '主力主将', accent: '#ff7a52', accent2: '#ffd24c', uiAccent: '#d0782a', portrait: './assets/heroes/hero_05.webp?v=252', cutout: './assets/heroes/cutout/hero_05.webp?v=278', slicePos: '52% 20%', artScale: 0.98, artY: -18, avatarPos: '55% 26%', title: '孤狼日蚀', name: '琳恩',   cost: 28, unitId: 'f5_rancour',         skillType: '被动', skillName: '孤锋掠影', desc: '每空 1 个出战位：全队伤害 ×1.05，手牌最高攻队员从场下追打 1 次。', emptySlotExtraMult: 1.05, emptySlotHandStrikes: 1 },
    { id: 'hero_07', code: '05', codename: 'VENOM ROSE',    group: '主力主将', accent: '#7ef28a', accent2: '#a855f0', uiAccent: '#7a4fc2', portrait: './assets/heroes/hero_07.jpg?v=262',  cutout: './assets/heroes/cutout/hero_07.webp?v=280', slicePos: '50% 24%', artScale: 0.99, artY: -44, avatarPos: '52% 24%', title: '暗夜蔷薇', name: '薇洛',   cost: 36, unitId: 'f4_blacksolus',      skillType: '被动', skillName: '蔷薇毒雾', desc: '每场开局给敌人施加 12 层【剧毒】；回合末 Boss 剧毒不低于 10 层。', startBossPoison: 12, baseFx: { poisonFloor: 10 } },
    { id: 'hero_08', code: '06', codename: 'RUNE WEAVER',   group: '主力主将', accent: '#c97dff', accent2: '#ff7aa8', uiAccent: '#9b7fd4', portrait: './assets/heroes/hero_08.webp?v=264', cutout: './assets/heroes/cutout/hero_08.webp?v=282', slicePos: '50% 24%', artScale: 0.95, artY: -4,  avatarPos: '50% 26%', title: '星纹织者', name: '塞拉',   cost: 48, unitId: 'f3_grandmasternoshrak',skillType: '被动', skillName: '织纹附魔', desc: '铭文匣便宜 1G；招募包队员 40% 概率自带铭文。', inscriptionDiscount: 1, bonusHeroInscripRate: 0.40 },
    { id: 'hero_09', code: '07', codename: 'VAULT KEEPER',  group: '主力主将', accent: '#ffe066', accent2: '#6be5ff', uiAccent: '#2f7fb8', portrait: './assets/heroes/hero_09.webp?v=263', cutout: './assets/heroes/cutout/hero_09.webp?v=281', slicePos: '50% 22%', artScale: 0.94, artY: 2,   avatarPos: '50% 24%', title: '星穹司库', name: '艾达',   cost: 60, unitId: 'f1_altgeneral',      skillType: '被动', skillName: '秘库典藏', desc: '初始秘宝槽 +1（共 6 槽）；首领战后商店的首件秘宝便宜 2G。', extraRelicSlots: 1, firstRelicDiscount: 2, firstRelicBossShopOnly: true },
    { id: 'hero_10', code: '08', codename: 'ABYSS CROWN',   group: '主力主将', accent: '#ff5286', accent2: '#c97dff', uiAccent: '#8e2f5a', portrait: './assets/heroes/hero_10.webp?v=252', cutout: './assets/heroes/cutout/hero_10.webp?v=278', slicePos: '50% 20%', artScale: 0.99, artY: -30, avatarPos: '52% 24%', title: '深渊王冠', name: '卡米拉', cost: 72, unitId: 'f4_reaperninemoons', skillType: '被动', skillName: '深渊献礼', desc: '开局获得 1 件随机 S/SSS 秘宝，且开局额外 +3G（自带 9G）。', startHighRelic: true, startGold: 9 },
    { id: 'hero_04', code: '09', codename: 'GILDED QUEEN',  group: '主力主将', accent: '#f5b841', accent2: '#fff2a6', uiAccent: '#b07a3a', portrait: './assets/heroes/hero_04.webp?v=263', cutout: './assets/heroes/cutout/hero_04.webp?v=281', slicePos: '50% 22%', artScale: 0.99, artY: -36, avatarPos: '48% 24%', title: '鎏金女王', name: '维奥拉', cost: 85, unitId: 'f3_allomancer',      skillType: '被动', skillName: '复利金库', desc: '开局自带 8G，每场胜利赏金 +2G，利息上限提至 8G。', startGold: 8, rewardDelta: 2, maxInterest: 8 },
    { id: 'hero_06', code: '10', codename: 'ECHO DANCER',   group: '主力主将', accent: '#ff8c42', accent2: '#ff5286', uiAccent: '#c9577f', portrait: './assets/heroes/hero_06.jpg?v=260',  cutout: './assets/heroes/cutout/hero_06.webp?v=278', slicePos: '50% 20%', artScale: 0.96, artY: -8,  avatarPos: '36% 28%', title: '绯日舞者', name: '尤莉',   cost: 100, unitId: 'f2_grandmasterzendo',skillType: '被动', skillName: '双影回响', desc: '每手 3 号位首次出手后，2 号位额外再出手 1 次。', slot3TriggersSlot2: true }
  ];

  // 26 Preview-only Heroes (6 Backup + 20 Expansion) — strictly isolated from playable roster, runs, and preloader
  const PREVIEW_HEROES_META = [
    // 典藏预告 (6)
    { id: 'bk_01', code: 'B1', codename: 'TEMPLAR',          group: '典藏预告', previewOnly: true, locked: true, accent: '#dbe8ff', accent2: '#7fb3ff', uiAccent: '#6b8ec4', portrait: './assets/heroes/backup_01.jpg?v=260', slicePos: '50% 20%', artScale: 0.98, artY: -34, title: '白银圣殿', name: '艾丝特尔', cost: 0, desc: '白银圣殿的年轻骑士，敬请期待。' },
    { id: 'bk_02', code: 'B2', codename: 'WINE ORACLE',      group: '典藏预告', previewOnly: true, locked: true, accent: '#ff7a9e', accent2: '#b03a6c', uiAccent: '#9e355b', portrait: './assets/heroes/backup_02.jpg?v=260', slicePos: '50% 18%', artScale: 0.98, artY: -22, title: '微醺占星', name: '苏菲',     cost: 0, desc: '摇晃酒杯窥见星象，敬请期待。' },
    { id: 'bk_03', code: 'B3', codename: 'DAWN PRINCESS',    group: '典藏预告', previewOnly: true, locked: true, accent: '#ffe6a3', accent2: '#ffb870', uiAccent: '#c89b52', portrait: './assets/heroes/backup_03.jpg?v=260', slicePos: '50% 18%', artScale: 0.97, artY: -12, title: '晨曦白纱', name: '芙蕾雅',   cost: 0, desc: '身披晨曦白纱的祈福者，敬请期待。' },
    { id: 'bk_04', code: 'B4', codename: 'JADE FAN',         group: '典藏预告', previewOnly: true, locked: true, accent: '#7ce8c8', accent2: '#5cb3e6', uiAccent: '#3d8f7d', portrait: './assets/heroes/backup_04.jpg?v=260', slicePos: '50% 18%', artScale: 0.98, artY: -24, title: '烟雨羽扇', name: '沈青梅',   cost: 0, desc: '烟雨羽扇轻摇破阵，敬请期待。' },
    { id: 'bk_05', code: 'B5', codename: 'ALCHEMY',          group: '典藏预告', previewOnly: true, locked: true, accent: '#ffd278', accent2: '#9a7bff', uiAccent: '#8666bd', portrait: './assets/heroes/backup_05.jpg?v=260', slicePos: '50% 18%', artScale: 0.98, artY: -26, title: '星钟炼金', name: '帕蒂',     cost: 0, desc: '星钟工坊的炼金学徒，敬请期待。' },
    { id: 'bk_06', code: 'B6', codename: 'WOLF BOW',         group: '典藏预告', previewOnly: true, locked: true, accent: '#8ee8ff', accent2: '#5e9cff', uiAccent: '#4b86b8', portrait: './assets/heroes/backup_06.jpg?v=265', slicePos: '50% 20%', artScale: 0.95, artY: -4,   title: '雪原银狼', name: '雪见',     cost: 0, desc: '雪原银狼相伴的弓手，敬请期待。' },

    // 主题一：午夜暗街 (5)
    { id: 'exp_01', code: 'E01', codename: 'SCARLET DICE',     group: '午夜暗街', previewOnly: true, locked: true, accent: '#ff5e7e', accent2: '#ffd166', uiAccent: '#b8324c', portrait: './assets/heroes/exp_01_scarlet_dice_card.jpg?v=260',     slicePos: '50% 20%', artScale: 0.98, artY: -40, title: '星骰千金',   name: '洛蒂',   cost: 0, desc: '转动命运星骰改写奇运倍率，敬请期待。' },
    { id: 'exp_02', code: 'E02', codename: 'IVORY MARIONETTE', group: '午夜暗街', previewOnly: true, locked: true, accent: '#e8dff5', accent2: '#9f82d8', uiAccent: '#7b63a8', portrait: './assets/heroes/exp_02_ivory_marionette_card.jpg?v=260', slicePos: '50% 18%', artScale: 0.98, artY: -28, title: '苍白偶师',   name: '艾玛',   cost: 0, desc: '提线牵引秘偶协同追打再动，敬请期待。' },
    { id: 'exp_03', code: 'E03', codename: 'OBSIDIAN SHEARS',  group: '午夜暗街', previewOnly: true, locked: true, accent: '#c9a6ff', accent2: '#ff6b9e', uiAccent: '#6f4c9e', portrait: './assets/heroes/exp_03_obsidian_shears_card.jpg?v=260',  slicePos: '50% 24%', artScale: 0.98, artY: -44, title: '黑天鹅裁缝', name: '薇薇安', cost: 0, desc: '裁剪命运丝线，精修核心队员战力，敬请期待。' },
    { id: 'exp_04', code: 'E04', codename: 'MIRROR THIEF',     group: '午夜暗街', previewOnly: true, locked: true, accent: '#8be0ff', accent2: '#b388ff', uiAccent: '#4f7ea8', portrait: './assets/heroes/exp_04_mirror_thief_card.jpg?v=260',     slicePos: '50% 18%', artScale: 0.98, artY: -28, title: '镜中盗影',   name: '米拉',   cost: 0, desc: '碎镜折射幻影，复刻相邻站位出手，敬请期待。' },
    { id: 'exp_05', code: 'E05', codename: 'LANTERN WIDOW',    group: '午夜暗街', previewOnly: true, locked: true, accent: '#7ff5e3', accent2: '#5596c8', uiAccent: '#3a7a7e', portrait: './assets/heroes/exp_05_lantern_widow_card.jpg?v=260',    slicePos: '50% 18%', artScale: 0.98, artY: -26, title: '提灯守夜',   name: '海伦娜', cost: 0, desc: '提灯积蓄幽蓝灵火，引爆高额破甲伤害，敬请期待。' },

    // 主题二：深海秘境 (5)
    { id: 'exp_06', code: 'E06', codename: 'PEARL SIREN',      group: '深海秘境', previewOnly: true, locked: true, accent: '#ff96c2', accent2: '#6be5ff', uiAccent: '#b05c84', portrait: './assets/heroes/exp_06_pearl_siren_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.97, artY: -18, title: '珊瑚歌姬',   name: '玛丽娜', cost: 0, desc: '深海潮音回荡，削弱强敌攻势并增幅全队，敬请期待。' },
    { id: 'exp_07', code: 'E07', codename: 'ABYSS CORSAIR',    group: '深海秘境', previewOnly: true, locked: true, accent: '#ffd36b', accent2: '#46a8d6', uiAccent: '#a87b32', portrait: './assets/heroes/exp_07_abyss_corsair_card.jpg?v=260',    slicePos: '50% 18%', artScale: 0.97, artY: -24, title: '沉船船长',   name: '安妮',   cost: 0, desc: '首击掠夺赏金，按金库储量追加重炮齐射，敬请期待。' },
    { id: 'exp_08', code: 'E08', codename: 'JELLY ORACLE',     group: '深海秘境', previewOnly: true, locked: true, accent: '#7ce8ff', accent2: '#c58cff', uiAccent: '#4a7ec4', portrait: './assets/heroes/exp_08_jelly_oracle_card.jpg?v=260',     slicePos: '50% 18%', artScale: 0.98, artY: -24, title: '幽光水母',   name: '露露',   cost: 0, desc: '凝结深海荧光护盾，跨回合蓄积反击，敬请期待。' },
    { id: 'exp_09', code: 'E09', codename: 'TIDE LANCER',      group: '深海秘境', previewOnly: true, locked: true, accent: '#5ee6ff', accent2: '#3f7cff', uiAccent: '#2e7ba8', portrait: './assets/heroes/exp_09_tide_lancer_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.97, artY: -18, title: '潮汐剑鱼',   name: '妮娜',   cost: 0, desc: '潮汐急刺贯穿防线，强化 1 号先锋破盾爆发，敬请期待。' },
    { id: 'exp_10', code: 'E10', codename: 'AMBER DIVER',      group: '深海秘境', previewOnly: true, locked: true, accent: '#ffb85c', accent2: '#5ac8d8', uiAccent: '#b3742d', portrait: './assets/heroes/exp_10_amber_diver_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.98, artY: -28, title: '琥珀寻宝',   name: '科拉',   cost: 0, desc: '潜入遗迹打捞秘宝，联动多槽位共鸣增伤，敬请期待。' },

    // 主题三：东方异闻 (5)
    { id: 'exp_11', code: 'E11', codename: 'SPIDER LILY',      group: '东方异闻', previewOnly: true, locked: true, accent: '#ff5268', accent2: '#ff9671', uiAccent: '#b52b40', portrait: './assets/heroes/exp_11_spider_lily_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.95, artY: -2,  title: '彼岸红伞',   name: '红叶',   cost: 0, desc: '红伞轻旋燃血凝刃，残血爆发致命斩击，敬请期待。' },
    { id: 'exp_12', code: 'E12', codename: 'JADE DRAGON',      group: '东方异闻', previewOnly: true, locked: true, accent: '#5ef2b6', accent2: '#ffd966', uiAccent: '#2f9670', portrait: './assets/heroes/exp_12_jade_dragon_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.97, artY: -16, title: '青龙戏珠',   name: '青璃',   cost: 0, desc: '三军齐出唤起苍龙破甲，全队连携倍增，敬请期待。' },
    { id: 'exp_13', code: 'E13', codename: 'EMBER PIPA',       group: '东方异闻', previewOnly: true, locked: true, accent: '#ff8a4c', accent2: '#ffd25a', uiAccent: '#c45b2b', portrait: './assets/heroes/exp_13_ember_pipa_card.jpg?v=260',       slicePos: '50% 18%', artScale: 0.97, artY: -22, title: '琵琶焚音',   name: '云霓',   cost: 0, desc: '急弦催动多段连击，随出手次数层层升温，敬请期待。' },
    { id: 'exp_14', code: 'E14', codename: 'LOTUS SERPENT',    group: '东方异闻', previewOnly: true, locked: true, accent: '#9eff9e', accent2: '#f6d365', uiAccent: '#4f9c64', portrait: './assets/heroes/exp_14_lotus_serpent_card.jpg?v=260',    slicePos: '50% 20%', artScale: 0.98, artY: -34, title: '金莲白蛇',   name: '白芷',   cost: 0, desc: '金莲芳华化作层层剧毒，回合末引爆蚀骨奇效，敬请期待。' },
    { id: 'exp_15', code: 'E15', codename: 'PAPER ONMYO',      group: '东方异闻', previewOnly: true, locked: true, accent: '#a8b8ff', accent2: '#ff7fa8', uiAccent: '#6472b8', portrait: './assets/heroes/exp_15_paper_onmyo_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.98, artY: -26, title: '符阵阴阳',   name: '晴雪',   cost: 0, desc: '纸式神随换牌飞旋助阵，强化弃牌流派连携，敬请期待。' },

    // 主题四：发条与绯月 (5)
    { id: 'exp_16', code: 'E16', codename: 'THORN INQUISITOR', group: '发条绯月', previewOnly: true, locked: true, accent: '#ff667a', accent2: '#d9b56e', uiAccent: '#992e42', portrait: './assets/heroes/exp_16_thorn_inquisitor_card.jpg?v=260', slicePos: '50% 18%', artScale: 0.97, artY: -18, title: '荆棘圣裁',   name: '伊莎贝拉', cost: 0, desc: '精简出战席位换取孤军高倍裁决重击，敬请期待。' },
    { id: 'exp_17', code: 'E17', codename: 'CLOCKWORK DOLL',   group: '发条绯月', previewOnly: true, locked: true, accent: '#ffd37a', accent2: '#c4834b', uiAccent: '#ad7d39', portrait: './assets/heroes/exp_17_clockwork_doll_card.jpg?v=260',   slicePos: '50% 20%', artScale: 0.97, artY: -32, title: '发条音乐盒', name: '艾琳',     cost: 0, desc: '精密发条跨回合蓄势，周期触发全队再动，敬请期待。' },
    { id: 'exp_18', code: 'E18', codename: 'CRIMSON NOCTURNE', group: '发条绯月', previewOnly: true, locked: true, accent: '#ff4268', accent2: '#b342ff', uiAccent: '#9c2244', portrait: './assets/heroes/exp_18_crimson_nocturne_card.jpg?v=260', slicePos: '50% 18%', artScale: 0.97, artY: -20, title: '绯月夜曲',   name: '丽莎',     cost: 0, desc: '绯月之下燃血换取狂暴倍率与续航，敬请期待。' },
    { id: 'exp_19', code: 'E19', codename: 'GLASS BUTTERFLY',  group: '发条绯月', previewOnly: true, locked: true, accent: '#80e5ff', accent2: '#ff8ad4', uiAccent: '#5e88c9', portrait: './assets/heroes/exp_19_glass_butterfly_card.jpg?v=260',  slicePos: '50% 18%', artScale: 0.97, artY: -18, title: '琉璃蝶梦',   name: '芙洛',     cost: 0, desc: '留驻手牌化蝶增幅，场下支援前台出击，敬请期待。' },
    { id: 'exp_20', code: 'E20', codename: 'DUNE MIRAGE',      group: '发条绯月', previewOnly: true, locked: true, accent: '#ffcf6b', accent2: '#ff7d52', uiAccent: '#bd8435', portrait: './assets/heroes/exp_20_dune_mirage_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.98, artY: -26, title: '沙海星砂',   name: '娜迪亚',   cost: 0, desc: '星砂沙漏逐回合流转，持续瓦解敌方护甲，敬请期待。' }
  ];

  // Default launch whitelist of preview heroes (pass `?all_previews=1` locally to view all 26)
  const DEFAULT_KEEP_PREVIEW_HERO_IDS = ['bk_01', 'bk_06', 'exp_01', 'exp_03', 'exp_11', 'exp_14', 'exp_17'];
  const showAllPreviews = typeof location !== 'undefined' && /[?&]all_previews=1\b/.test(location.search || '');
  const activeKeepPreviewIds = showAllPreviews
    ? null
    : (Array.isArray(window.MT.KEEP_PREVIEW_HERO_IDS) ? window.MT.KEEP_PREVIEW_HERO_IDS : DEFAULT_KEEP_PREVIEW_HERO_IDS);
  const ACTIVE_PREVIEW_HEROES_META = Array.isArray(activeKeepPreviewIds)
    ? PREVIEW_HEROES_META.filter((h) => activeKeepPreviewIds.includes(h.id))
    : PREVIEW_HEROES_META;

  const ALL_HEROES_META = [...HEROES_META, ...ACTIVE_PREVIEW_HEROES_META];
  const HERO_GROUPS = ['主力主将', '典藏预告', '午夜暗街', '深海秘境', '东方异闻', '发条绯月'];

  const THEME_PACKS_META = [
    { id: 'discard', name: '主题包 · 换牌', cost: 0,  live: true,  desc: '免费开放 · 弃牌飞刀、弃牌加攻与免费追打' },
    { id: 'shield',  name: '主题包 · 盾反', cost: 0,  live: true,  desc: '免费开放 · 叠盾抗伤、借势蓄力与护盾反击' },
    { id: 'poison',  name: '主题包 · 剧毒', cost: 0,  live: true,  desc: '免费开放 · 叠毒翻倍、吞毒加攻与毒伤产金' },
    { id: 'frost',   name: '主题包 · 极寒', cost: 18, live: true,  desc: '可解锁 · 叠冰降攻、10 层冻结与碎冰爆发' },
    { id: 'hand',    name: '主题包 · 留手', cost: 30, live: true,  desc: '可解锁 · 留手增伤、场下追打与满手爆发' },
    { id: 'summon',  name: '主题包 · 献祭', cost: 42, live: true,  desc: '可解锁 · 吞噬继承、空位招剑灵与退场爆发' },
    { id: 'blood',   name: '主题包 · 燃血', cost: 55, live: true,  desc: '可解锁 · 扣血换伤、残血再动与锁血反杀' },
    { id: 'dice',    name: '主题包 · 奇运', cost: 70, live: true,  desc: '可解锁 · 抛币掷骰、幸运改命与赏金再动' }
  ];

  const ASCENSIONS = [
    { lv: 0, name: '标准难度', firstClearOrbs: 0,  hpMult: 1.0,  dmgMult: 1.0,  rerollCost: 3, handDelta: 0,  discardDelta: 0,  desc: '标准 8 章（前哨 + 首领）平衡体验。' },
    { lv: 1, name: '进阶 1',   firstClearOrbs: 3,  hpMult: 1.20, dmgMult: 1.0,  rerollCost: 3, handDelta: 0,  discardDelta: 0,  desc: '敌方血量 +20%（首通赠 +3 宝珠）。' },
    { lv: 2, name: '进阶 2',   firstClearOrbs: 4,  hpMult: 1.25, dmgMult: 1.0,  rerollCost: 4, handDelta: 0,  discardDelta: 0,  desc: '敌方血量 +25% · 刷新起价涨至 4G（首通赠 +4 宝珠）。' },
    { lv: 3, name: '进阶 3',   firstClearOrbs: 5,  hpMult: 1.30, dmgMult: 1.15, rerollCost: 4, handDelta: 0,  discardDelta: 0,  desc: '敌方血量 +30% · 敌方攻击 +15%（首通赠 +5 宝珠）。' },
    { lv: 4, name: '进阶 4',   firstClearOrbs: 6,  hpMult: 1.35, dmgMult: 1.15, rerollCost: 4, handDelta: -1, discardDelta: 0,  desc: '手牌上限 6→5 张（首通赠 +6 宝珠）。' },
    { lv: 5, name: '进阶 5',   firstClearOrbs: 8,  hpMult: 1.45, dmgMult: 1.20, rerollCost: 4, handDelta: -1, discardDelta: -1, desc: '基础换牌 2→1 次 · 终极挑战（首通赠 +8 宝珠）。' }
  ];

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  // ─── Meta economy (tuned for an ad-funded free launch) ───────────────────
  // Front-loaded: the first unlock lands on day one, the curve then climbs
  // steeply so unlocking everything is a ~3-month goal at 5 runs/day (~7 weeks
  // for players who watch the settlement ×2 ad, ~5 weeks for strong players who
  // do). Validate with: node sim/cli.js economy
  const ECONOMY = {
    SHARDS_PER_ORB: 10,
    SHARDS_PER_WAVE: 2,      // per wave cleared, win or lose
    CLEAR_BONUS: 10,         // extra for clearing all 8 waves
    ASC_BONUS_PER_LV: 0.1,   // +10% run shards per difficulty level
    DAILY_FIRST_RUN: 10,     // first finished run of the day
    CHECKIN_MIN: 5,
    CHECKIN_MAX: 10
  };

  function defaultSave() {
    return {
      schemaVersion: 2,
      revision: 1,
      savedAt: Date.now(),
      playtimeSec: 0,
      orbs: 10,
      shards: 0,
      unlockedHeroes: ['hero_01'],
      trialedHeroes: [],
      unlockedThemes: ['discard', 'shield', 'poison'],
      themeMode: 'pick', // 'pick' | 'random' (+25% shard bonus when >=4 themes unlocked)
      selectedThemes: ['discard', 'shield', 'poison'],
      unlockedAchievements: [],
      maxAscensionUnlocked: 0,
      clearedAscensions: [],
      selectedAscension: 0,
      dailyDate: todayKey(),
      dailyCheckedIn: false,
      dailyCheckinBase: 0,
      dailyCheckinDoubled: false,
      dailyFirstRunDone: false,
      tutorialDone: false,   // first 开始游戏 always enters the tutorial level
      tutorialRewarded: false,
      tipsOff: false,        // contextual tips switch (each tip still shows only once)
      seenTips: [],
      selectedHeroId: 'hero_01',
      totalAdsWatched: 0,
      activeRun: null // Mid-run resume snapshot!
    };
  }

  class MetaManager {
    constructor() {
      this.data = this.load();
      this.checkDailyReset();
      this.sessionStartTs = Date.now();
    }

    load() {
      try {
        let raw = localStorage.getItem(STORAGE_KEY);
        if (!raw) raw = localStorage.getItem(LEGACY_KEY);
        if (!raw) return defaultSave();
        const parsed = JSON.parse(raw);
        // Saves from before the tutorial existed: players who already have progress skip it.
        if (parsed.tutorialDone === undefined) {
          const hasProgress = (parsed.playtimeSec || 0) > 120 || (parsed.unlockedHeroes || []).length > 1
            || (parsed.clearedAscensions || []).length > 0 || Boolean(parsed.activeRun);
          parsed.tutorialDone = hasProgress;
          if (hasProgress) parsed.tutorialRewarded = true;
        }
        const merged = { ...defaultSave(), ...parsed };
        return this._sanitizePlayableHeroes(merged);
      } catch (_) {
        return defaultSave();
      }
    }

    _sanitizePlayableHeroes(data) {
      if (!data) return defaultSave();
      const playableIds = new Set(HEROES_META.map((h) => h.id));
      data.unlockedHeroes = Array.isArray(data.unlockedHeroes)
        ? data.unlockedHeroes.filter((id) => playableIds.has(id))
        : ['hero_01'];
      if (!data.unlockedHeroes.length) data.unlockedHeroes = ['hero_01'];
      if (!playableIds.has(data.selectedHeroId)) {
        data.selectedHeroId = data.unlockedHeroes[0] || 'hero_01';
      }
      if (data.activeRun && data.activeRun.hero && !playableIds.has(data.activeRun.hero.id)) {
        data.activeRun = null;
      }
      return data;
    }

    save(skipCloud = false) {
      this.data.revision = (this.data.revision || 0) + 1;
      this.data.savedAt = Date.now();
      const elapsedSec = Math.floor((Date.now() - this.sessionStartTs) / 1000);
      if (elapsedSec > 0) {
        this.data.playtimeSec = (this.data.playtimeSec || 0) + elapsedSec;
        this.sessionStartTs = Date.now();
      }
      try {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(this.data));
      } catch (_) {}
      if (!skipCloud && window.MT.V14_TAP && window.MT.V14_TAP.bridge) {
        window.MT.V14_TAP.bridge.scheduleCloudSync({
          schemaVersion: 2,
          revision: this.data.revision,
          savedAt: this.data.savedAt,
          playtimeSec: this.data.playtimeSec,
          meta: this.data
        });
      }
    }

    syncFromCloud(onUpdated) {
      if (!window.MT.V14_TAP || !window.MT.V14_TAP.bridge) return;
      window.MT.V14_TAP.bridge.pullCloudSave(
        { revision: this.data.revision, savedAt: this.data.savedAt },
        (remote) => {
          if (remote && remote.meta && remote.revision > this.data.revision) {
            this.data = this._sanitizePlayableHeroes({ ...defaultSave(), ...remote.meta });
            this.save(true);
            if (onUpdated) onUpdated(this.data);
          }
        }
      );
    }

    checkDailyReset() {
      const k = todayKey();
      if (this.data.dailyDate !== k) {
        this.data.dailyDate = k;
        this.data.dailyCheckedIn = false;
        this.data.dailyCheckinBase = 0;
        this.data.dailyCheckinDoubled = false;
        this.data.dailyFirstRunDone = false;
        this.save(true);
      }
    }

    getHero(id) {
      return HEROES_META.find((h) => h.id === id) || HEROES_META[0];
    }

    getGalleryHero(id) {
      return ALL_HEROES_META.find((h) => h.id === id) || HEROES_META[0];
    }

    isPreviewHero(id) {
      const h = ALL_HEROES_META.find((item) => item.id === id);
      return Boolean(h && h.previewOnly);
    }

    setSelectedPlayableHero(id) {
      if (this.isPreviewHero(id)) return false;
      const h = HEROES_META.find((item) => item.id === id);
      if (!h || !this.isHeroUnlocked(id)) return false;
      this.data.selectedHeroId = id;
      this.save(true);
      return true;
    }

    isHeroUnlocked(id) {
      if (this.isPreviewHero(id)) return false;
      return this.data.unlockedHeroes.includes(id);
    }

    canTrialHero(id) {
      if (this.isPreviewHero(id)) return false;
      return !this.isHeroUnlocked(id) && !this.data.trialedHeroes.includes(id);
    }

    buyHero(id) {
      if (this.isPreviewHero(id)) return false;
      const h = HEROES_META.find((item) => item.id === id);
      if (!h || this.isHeroUnlocked(id)) return false;
      if (this.data.orbs < h.cost) return false;
      this.data.orbs -= h.cost;
      this.data.unlockedHeroes.push(id);
      this.data.selectedHeroId = id;
      this.save();
      if (this.data.unlockedHeroes.length >= 3) this.unlockAchievement('ach_hero_3');
      return true;
    }

    markHeroTrialed(id) {
      if (!this.data.trialedHeroes.includes(id)) {
        this.data.trialedHeroes.push(id);
      }
      this.save();
    }

    // Theme Packs Unlock & Selection (Random 3 vs Pick 3)
    isThemeUnlocked(id) {
      return this.data.unlockedThemes.includes(id);
    }

    buyThemePack(id) {
      const tp = THEME_PACKS_META.find((t) => t.id === id);
      if (!tp || !tp.live || this.isThemeUnlocked(id)) return false;
      if (this.data.orbs < tp.cost) return false;
      this.data.orbs -= tp.cost;
      this.data.unlockedThemes.push(id);
      this.save();
      this.unlockAchievement('ach_pack_unlock');
      return true;
    }

    toggleSelectTheme(id) {
      if (!this.isThemeUnlocked(id)) return false;
      this.data.themeMode = 'pick';
      const sel = this.data.selectedThemes.slice();
      const idx = sel.indexOf(id);
      if (idx >= 0) {
        if (sel.length <= 1) return false;
        sel.splice(idx, 1);
      } else {
        if (sel.length >= 3) sel.shift();
        sel.push(id);
      }
      this.data.selectedThemes = sel;
      this.save(true);
      return true;
    }

    setThemeMode(mode) {
      this.data.themeMode = mode === 'random' ? 'random' : 'pick';
      this.save(true);
    }

    resolveRunThemes() {
      const unlocked = this.data.unlockedThemes.filter((id) => {
        const tp = THEME_PACKS_META.find((t) => t.id === id);
        return tp && tp.live;
      });
      if (this.data.themeMode === 'random' && unlocked.length >= 4) {
        const shuffled = unlocked.slice().sort(() => Math.random() - 0.5);
        return { themes: shuffled.slice(0, 3), bonusMult: 1.25 };
      }
      let picked = (this.data.selectedThemes || []).filter((id) => unlocked.includes(id));
      for (const id of unlocked) {
        if (picked.length >= 3) break;
        if (!picked.includes(id)) picked.push(id);
      }
      return { themes: picked.slice(0, 3), bonusMult: 1.0 };
    }

    // Orbs & Shards (10 shards -> 1 orb)
    addOrbs(n) {
      this.data.orbs = Math.max(0, (this.data.orbs || 0) + n);
      this.save();
    }

    addShards(n) {
      if (n <= 0) return { mergedOrbs: 0, shards: this.data.shards };
      this.data.shards = (this.data.shards || 0) + n;
      const mergedOrbs = Math.floor(this.data.shards / ECONOMY.SHARDS_PER_ORB);
      if (mergedOrbs > 0) {
        this.data.orbs = (this.data.orbs || 0) + mergedOrbs;
        this.data.shards = this.data.shards % ECONOMY.SHARDS_PER_ORB;
      }
      this.save();
      return { mergedOrbs, shards: this.data.shards };
    }

    claimDailyCheckin() {
      this.checkDailyReset();
      if (this.data.dailyCheckedIn) return { base: 0, mergedOrbs: 0 };
      const base = ECONOMY.CHECKIN_MIN + Math.floor(Math.random() * (ECONOMY.CHECKIN_MAX - ECONOMY.CHECKIN_MIN + 1));
      this.data.dailyCheckedIn = true;
      this.data.dailyCheckinBase = base;
      const res = this.addShards(base);
      return { base, mergedOrbs: res.mergedOrbs };
    }

    doubleDailyCheckin() {
      this.checkDailyReset();
      if (!this.data.dailyCheckedIn || this.data.dailyCheckinDoubled) return { extra: 0, mergedOrbs: 0 };
      const extra = this.data.dailyCheckinBase || 5;
      this.data.dailyCheckinDoubled = true;
      const res = this.addShards(extra);
      return { extra, mergedOrbs: res.mergedOrbs };
    }

    recordAdWatch() {
      this.data.totalAdsWatched += 1;
      this.save();
    }

    // Run reward: per wave cleared (losing still pays), a clear bonus, and a
    // difficulty multiplier. bonusMult is the random-themes +25%.
    calcRunShards(wavesCleared, clearedAll, bonusMult = 1.0, ascLv = 0) {
      const base = wavesCleared * ECONOMY.SHARDS_PER_WAVE + (clearedAll ? ECONOMY.CLEAR_BONUS : 0);
      return Math.round(base * bonusMult * (1 + ECONOMY.ASC_BONUS_PER_LV * (ascLv || 0)));
    }

    // Tutorial: done flag + one-time reward (replays and skips give nothing).
    completeTutorial(rewardShards = 10) {
      this.data.tutorialDone = true;
      let res = { shards: 0, mergedOrbs: 0 };
      if (!this.data.tutorialRewarded) {
        this.data.tutorialRewarded = true;
        res = { shards: rewardShards, mergedOrbs: this.addShards(rewardShards).mergedOrbs };
      }
      this.save();
      return res;
    }

    skipTutorial() {
      this.data.tutorialDone = true;
      this.save();
    }

    // Contextual tips: each id shows at most once, and never when switched off.
    shouldShowTip(id) {
      return !this.data.tipsOff && !(this.data.seenTips || []).includes(id);
    }

    markTipSeen(id) {
      if (!this.data.seenTips) this.data.seenTips = [];
      if (!this.data.seenTips.includes(id)) this.data.seenTips.push(id);
      this.save(true);
    }

    // First finished run of the day pays a flat bonus (brings players back daily).
    claimDailyFirstRun() {
      this.checkDailyReset();
      if (this.data.dailyFirstRunDone) return { shards: 0, mergedOrbs: 0 };
      this.data.dailyFirstRunDone = true;
      const res = this.addShards(ECONOMY.DAILY_FIRST_RUN);
      return { shards: ECONOMY.DAILY_FIRST_RUN, mergedOrbs: res.mergedOrbs };
    }

    // The cheapest thing still locked (hero or theme pack), for "next unlock" hints.
    nextUnlock() {
      const items = [
        ...HEROES_META.filter((h) => !this.data.unlockedHeroes.includes(h.id) && h.cost > 0).map((h) => ({ kind: 'hero', id: h.id, name: h.name, cost: h.cost })),
        ...THEME_PACKS_META.filter((t) => t.live && !this.data.unlockedThemes.includes(t.id) && t.cost > 0).map((t) => ({ kind: 'theme', id: t.id, name: t.name, cost: t.cost }))
      ].sort((a, b) => a.cost - b.cost);
      if (!items.length) return null;
      const it = items[0];
      const have = (this.data.orbs || 0) + (this.data.shards || 0) / ECONOMY.SHARDS_PER_ORB;
      return { ...it, missing: Math.max(0, Math.ceil(it.cost - have)), ready: (this.data.orbs || 0) >= it.cost };
    }

    // Achievements
    unlockAchievement(achId) {
      if (this.data.unlockedAchievements.includes(achId)) return null;
      const list = (window.MT.V14_TAP && window.MT.V14_TAP.ACHIEVEMENTS) || [];
      const ach = list.find((a) => a.id === achId);
      if (!ach) return null;
      this.data.unlockedAchievements.push(achId);
      const res = this.addShards(ach.shards);
      if (window.MT.V14_TAP && window.MT.V14_TAP.bridge) {
        window.MT.V14_TAP.bridge.reportAchievement(achId);
      }
      return { ach, mergedOrbs: res.mergedOrbs };
    }

    getAscension(lv) {
      return ASCENSIONS.find((a) => a.lv === lv) || ASCENSIONS[0];
    }

    setSelectedAscension(lv) {
      if (lv < 0 || lv > (this.data.maxAscensionUnlocked || 0)) return false;
      this.data.selectedAscension = lv;
      this.save(true);
      return true;
    }

    recordAscensionClear(lv) {
      let bonusOrbs = 0;
      const asc = this.getAscension(lv);
      if (!this.data.clearedAscensions.includes(lv)) {
        this.data.clearedAscensions.push(lv);
        if (asc && asc.firstClearOrbs > 0) {
          bonusOrbs = asc.firstClearOrbs;
          this.data.orbs += bonusOrbs;
        }
      }
      if (lv >= (this.data.maxAscensionUnlocked || 0) && lv < ASCENSIONS.length - 1) {
        this.data.maxAscensionUnlocked = lv + 1;
      }
      this.save();
      return { bonusOrbs, nextUnlocked: this.data.maxAscensionUnlocked };
    }

    // Mid-run Resume Snapshot (deep-cloned so mid-battle mutations cannot be save-scummed via Home/Resume)
    saveActiveRun(runSnapshot) {
      if (runSnapshot && runSnapshot.isTutorial) return; // the tutorial level never becomes a resumable run
      this.data.activeRun = runSnapshot ? JSON.parse(JSON.stringify(runSnapshot)) : null;
      this.save();
    }

    saveActiveRunDefeatPending(bossHpLeft) {
      if (!this.data.activeRun || this.data.activeRun.isTutorial) return;
      this.data.activeRun.pendingDefeatBossHp = Math.max(0, Math.round(bossHpLeft || 0));
      this.save();
    }

    clearActiveRun() {
      this.data.activeRun = null;
      this.save();
    }
  }

  // ─── Hero Evolution System: after wave 2 -> Tier II, after wave 5 -> Tier III ───
  // (Retimed 2026-11-29: W4/W5 are the difficulty wall, so both picks land before it.
  //  Internal keys w3/w6 and ids evo_hXX_w3/_w6 are kept for save compatibility.)
  // Budget (sim/ scan evos, 1 point = +10% team damage all run): Tier II ≈ 1.5, Tier III ≈ 2.
  const HERO_EVO_AFTER_WAVE = { 2: 2, 3: 5 };
  // Strictly theme-neutral; every hero's exclusive evolutions deepen its own passive
  // (with hard caps on scaling effects), paired with a conflict-filtered general pool.
  const HERO_EVOLUTIONS = {
    hero_01: {
      quoteW3: '「节奏稳了，接下来每一手都要更利落。」',
      quoteW6: '「终局就在眼前，手里的牌就是全部底气。」',
      excludeGen: [],
      w3: { id: 'evo_h01_w3', kind: 'exclusive', tier: 2, name: '剑势', shortTag: '剑势·Ⅱ', desc: '每段存进剑里的比例 30% → 40%；连斩递增加快：二斩 ×2、三斩 ×3。', fx: { bladePctOverride: 0.4, bladeEscStepOverride: 1.0 } },
      w6: { id: 'evo_h01_w6', kind: 'exclusive', tier: 3, name: '疾风', shortTag: '疾风·Ⅲ', desc: '每 2 段出手就追斩一刀（原为每 3 段）。', fx: { bladeEveryOverride: 2 } }
    },
    hero_02: {
      quoteW3: '「阵线已经筑牢，盾面所向即是锋芒。」',
      quoteW6: '「无人能破此壁垒，反击之时已至。」',
      excludeGen: ['gen_start_shield', 'gen_max_hp_heal'],
      w3: { id: 'evo_h02_w3', kind: 'exclusive', tier: 2, name: '重甲启阵', shortTag: '重甲·Ⅱ', desc: '每波开局护盾 15 → 60，且每波首手全队攻击额外 +45。', fx: { extraStartShield: 45, firstHandFlatAtk: 45 } },
      w6: { id: 'evo_h02_w6', kind: 'exclusive', tier: 3, name: '壁垒反震', shortTag: '壁垒·Ⅲ', desc: '每回合开始 +15 护盾；小队持有护盾时，每 10 点护盾使全队终伤 +10%（上限 +60%）。', fx: { shieldDmgPctPer10: 0.10, shieldDmgPctCap: 0.60, roundStartShield: 15 } }
    },
    hero_03: {
      quoteW3: '「好牌不是等来的，是亲手洗出来的。」',
      quoteW6: '「每一次换牌，都在为致命一击蓄力。」',
      excludeGen: ['gen_extra_discard', 'gen_wave_bounty'],
      w3: { id: 'evo_h03_w3', kind: 'exclusive', tier: 2, name: '无损洗牌', shortTag: '洗牌·Ⅱ', desc: '每波换牌次数再 +1，且每次换牌额外多抽 1 张手牌。', fx: { extraDiscards: 1, extraDrawPerDiscard: 1 } },
      w6: { id: 'evo_h03_w6', kind: 'exclusive', tier: 3, name: '换牌蓄势', shortTag: '蓄势·Ⅲ', desc: '每波换牌次数再 +1；本波每换过 1 次牌，全队本波伤害 +20%（上限 +80%）。', fx: { discardDmgPct: 0.20, discardDmgCap: 0.80, extraDiscards: 1 } }
    },
    hero_05: {
      quoteW3: '「人多反倒碍事，空出的位置就是我的杀域。」',
      quoteW6: '「一人成军，一剑双影。」',
      excludeGen: ['gen_full_squad_mult', 'gen_all_slots_lv1'],
      w3: { id: 'evo_h05_w3', kind: 'exclusive', tier: 2, name: '孤锋绝影', shortTag: '孤狼·Ⅱ', desc: '场上每空 1 个出战位的伤害倍率由 ×1.05 强化至 ×1.25（单人 ×1.56）。', fx: { emptySlotMultOverride: 1.25 } },
      w6: { id: 'evo_h05_w6', kind: 'exclusive', tier: 3, name: '独行连斩', shortTag: '独行·Ⅲ', desc: '场上仅上阵 1 名队员时，该队员每次出手后额外再追打 2 次。', fx: { soloFirstStrikeDouble: true, soloDoubleEveryHand: true, soloExtraStrikes: 2 } }
    },
    hero_07: {
      quoteW3: '「毒雾已渗入骨髓，它再也甩不掉了。」',
      quoteW6: '「听见了吗？那是毒素同时引爆的声音。」',
      excludeGen: ['gen_boss_vuln_open'],
      w3: { id: 'evo_h07_w3', kind: 'exclusive', tier: 2, name: '浓毒蚀骨', shortTag: '浓毒·Ⅱ', desc: '每波开局给 Boss 挂毒 12 → 20 层；剧毒每回合结算伤害 +50%。', fx: { extraStartPoison: 8, poisonDmgPct: 0.5 } },
      w6: { id: 'evo_h07_w6', kind: 'exclusive', tier: 3, name: '毒爆引燃', shortTag: '毒爆·Ⅲ', desc: '每波开局额外给敌人挂 +20 层毒；每手首次出手命中带毒敌人时，引爆当前毒层 ×8 的直伤（上限目标最大生命 10%）。', fx: { extraStartPoison: 20, firstHitDetonatePoisonMult: 8, firstHitDetonateCapPct: 0.10, detonateEveryHand: true } }
    },
    hero_08: {
      quoteW3: '「普通武器已经不够用了，把符文刻深一点。」',
      quoteW6: '「铭文彼此呼应之时，战局便已注定。」',
      excludeGen: [],
      w3: { id: 'evo_h08_w3', kind: 'exclusive', tier: 2, name: '大师铭刻', shortTag: '铭刻·Ⅱ', desc: '立刻为 1 名队员刻上随机铭文；招募包必定自带随机铭文，且铭文匣价格再 -1G（最低 1G）。', fx: { immediateInscriptions: 1, bonusInscripRateOverride: 1, extraInscripDiscount: 1 } },
      w6: { id: 'evo_h08_w6', kind: 'exclusive', tier: 3, name: '符文共鸣', shortTag: '共鸣·Ⅲ', desc: '队员身上每有 1 条铭文，该队员出手伤害额外 +35%（单人上限 +105%）。', fx: { dmgPctPerInscrip: 0.35, dmgPctPerInscripCap: 1.05 } }
    },
    hero_09: {
      quoteW3: '「秘宝越多，整支小队的星辉就越炽盛。」',
      quoteW6: '「第七格秘匣已启，尽情收纳星界之力吧。」',
      excludeGen: [],
      w3: { id: 'evo_h09_w3', kind: 'exclusive', tier: 2, name: '宝库加护', shortTag: '宝库·Ⅱ', desc: '每装备 1 件秘宝，全队所有队员攻击 +5（上限 +30）。', fx: { atkPerRelic: 5, atkPerRelicCap: 30 } },
      w6: { id: 'evo_h09_w6', kind: 'exclusive', tier: 3, name: '七星秘匣', shortTag: '七星·Ⅲ', desc: '秘宝槽上限再 +1（共 7 槽），且每装备 1 件秘宝全队终伤 +7%（上限 +49%）。', fx: { extraRelicSlots: 1, dmgPctPerRelic: 0.07, dmgPctPerRelicCap: 0.49 } }
    },
    hero_10: {
      quoteW3: '「深渊的威压正在苏醒，无人可挡。」',
      quoteW6: '「再来一件王冠级秘宝，把对面彻底碾碎。」',
      excludeGen: ['gen_max_hp_heal'],
      w3: { id: 'evo_h10_w3', kind: 'exclusive', tier: 2, name: '深渊回春', shortTag: '深渊·Ⅱ', desc: '小队血量上限 +20（并立刻回复 20 血）；持有 S/SSS 秘宝时全队终伤 +25%。', fx: { maxHpBonus: 20, immediateHeal: 20, highRelicDmgPct: 0.25 } },
      w6: { id: 'evo_h10_w6', kind: 'exclusive', tier: 3, name: '王冠再临', shortTag: '王冠·Ⅲ', desc: '秘宝槽上限 +1 并立刻获赠 1 件随机 S/SSS 秘宝（满槽改为 +18G），且全队终伤 +25%。', fx: { extraRelicSlots: 1, grantHighRelic: true, teamDmgPct: 0.25 } }
    },
    hero_04: {
      quoteW3: '「会花钱，更要会让钱自己生钱。」',
      quoteW6: '「金币堆到这个份上，本身就是最锋利的武器。」',
      excludeGen: ['gen_wave_bounty'],
      w3: { id: 'evo_h04_w3', kind: 'exclusive', tier: 2, name: '金库生息', shortTag: '金库·Ⅱ', desc: '立刻获得 +6G；每波利息上限 8G → 12G，且每波营地商店首次刷新免费。', fx: { immediateGold: 6, extraMaxInterest: 4, freeFirstReroll: true } },
      w6: { id: 'evo_h04_w6', kind: 'exclusive', tier: 3, name: '黄金威压', shortTag: '黄金·Ⅲ', desc: '当前每持有 10G，全队终伤 +10%（上限 +40%）。', fx: { dmgPctPer10Gold: 0.10, dmgPctPer10GoldCap: 0.40 } }
    },
    hero_06: {
      quoteW3: '「听好节拍——第二声回响会比第一声更响。」',
      quoteW6: '「尾音落下，全阵共鸣，三重奏鸣！」',
      excludeGen: ['gen_full_squad_mult'],
      w3: { id: 'evo_h06_w3', kind: 'exclusive', tier: 2, name: '回响增幅', shortTag: '回响·Ⅱ', desc: '3 号位触发 2 号位复读时，该次复读伤害额外 ×1.8。', fx: { echoSlot2Mult: 1.8 } },
      w6: { id: 'evo_h06_w6', kind: 'exclusive', tier: 3, name: '三重奏鸣', shortTag: '奏鸣·Ⅲ', desc: '每手 3 号位首次出手后，除 2 号位复读外，1 号位也额外再出手 1 次。', fx: { firstHandSlot3TriggersSlot1: true, slot1EchoEveryHand: true } }
    }
  };

  const GENERAL_EVOLUTIONS = [
    // 体系重做：Ⅱ 阶通用进化 = 一条主循环规则、只做一件事（docs/设计-第二层与通用进化.md 4.3）；Ⅲ 阶通用改接第 2 层（阶段 5）
    { id: 'gen_hand_plus1',      kind: 'general', name: '广袖', shortTag: '广袖', desc: '手牌上限 +1。', fx: { handLimitBonus: 1 } },
    { id: 'gen_extra_discard',   kind: 'general', name: '神速', shortTag: '神速', desc: '每场换牌次数 +1。', fx: { extraDiscards: 1 } },
    { id: 'gen_all_slots_lv1',   kind: 'general', name: '全阵', shortTag: '全阵', desc: '2 号与 3 号战位立刻各 +1 级。', fx: { immediateSlotsUp: { slot2: 1, slot3: 1 } } },
    { id: 'gen_full_squad_mult', kind: 'general', name: '三军齐发', shortTag: '齐发', desc: '派满 3 名队员出战时，全队 +30%。', fx: { fullSquadPct: 0.3 } },
    { id: 'gen_few_squad',       kind: 'general', name: '孤军', shortTag: '孤军', desc: '只派 1–2 名队员出战时，全队 +30%。', fx: { fewSquadPct: 0.3 } },
    { id: 'gen_start_shield',    kind: 'general', name: '铁壁', shortTag: '铁壁', desc: '每场开局获得 90 护盾。', fx: { extraStartShield: 90 } },
    { id: 'gen_boss_vuln_open',  kind: 'general', name: '破甲', shortTag: '破甲', desc: '每场前 3 回合，Boss 处于易伤。', fx: { startBossVuln: true, bossVulnRounds: 3 } },
    { id: 'gen_max_hp_heal',     kind: 'general', name: '坚韧', shortTag: '坚韧', desc: '小队血量上限 +45，并立刻回满。', fx: { maxHpBonus: 45, immediateHeal: 999 } },
    { id: 'gen_wave_bounty',     kind: 'general', name: '战利', shortTag: '战利', desc: '此后每场胜利赏金 +1G。', fx: { rewardDeltaBonus: 1 } }
  ];

  // Ⅲ 阶通用 = 第 2 层元机制（docs/设计-第二层与通用进化.md 4.4）：只抽牌组里用得上的（该类别至少 2 件）
  const LAYER2_EVOLUTIONS = [
    { id: 'gen3_chime',    kind: 'general', tier3: true, cat: '开打时',  name: '鸣响', shortTag: '鸣响', desc: '所有「开打时」效果触发 2 次。', fx: { mods: { '开打时触发': 1 } } },
    { id: 'gen3_echo',     kind: 'general', tier3: true, cat: '被弃时',  name: '余音', shortTag: '余音', desc: '所有「被弃时」效果再触发 1 次。', fx: { mods: { '换牌触发': 1 } } },
    { id: 'gen3_night',    kind: 'general', tier3: true, cat: '回合末',  name: '长夜', shortTag: '长夜', desc: '所有「回合末」效果触发 2 次（含剧毒结算）。', fx: { mods: { '回合末触发': 1 } } },
    { id: 'gen3_requiem',  kind: 'general', tier3: true, cat: '退场时',  name: '安魂', shortTag: '安魂', desc: '所有「退场时」效果触发 2 次。', fx: { mods: { '退场时触发': 1 } } },
    { id: 'gen3_deep',     kind: 'general', tier3: true, cat: 'Boss负面', name: '深寒剧毒', shortTag: '深寒', desc: '给 Boss 施加的剧毒、冰霜翻倍；Boss 易伤时额外 +20%。', fx: { mods: { '负面翻倍': 1 } } },
    { id: 'gen3_bulwark',  kind: 'general', tier3: true, cat: '护盾',    name: '坚壁', shortTag: '坚壁', desc: '获得的护盾翻倍。', fx: { mods: { '护盾翻倍': 1 } } },
    { id: 'gen3_oath',     kind: 'general', tier3: true, cat: '自扣血',  name: '血誓', shortTag: '血誓', desc: '自扣血的效果：扣血翻倍，那次出手的伤害也翻倍。', fx: { mods: { '血誓': 1 } } },
    { id: 'gen3_destiny',  kind: 'general', tier3: true, cat: '判定',    name: '天命', shortTag: '天命', desc: '所有判定的正面概率翻倍（上限不变）。', fx: { mods: { '概率翻倍': 1 } } },
    { id: 'gen3_chain',    kind: 'general', tier3: true, cat: '额外出手', name: '连环', shortTag: '连环', desc: '每手第一次额外出手之后，再追加 1 次同样的额外出手。', fx: { mods: { '连环': 1 } } },
    { id: 'gen3_engrave',  kind: 'general', tier3: true, cat: '铭文',    name: '刻骨', shortTag: '刻骨', desc: '所有铭文的数值效果 ×1.5。', fx: { mods: { '铭文增幅': 1 } } }
  ];
  // 同一类别的第 2 层秘宝已经拿了，就不再给同效果的进化（第 2 层不叠第二次）
  const LAYER2_RELIC_OF = { '开打时': 'r_l2_chime', '被弃时': 'r_disc_double', '回合末': 'r_l2_night', '退场时': 'r_l2_requiem', 'Boss负面': 'r_l2_deepchill',
    '护盾': 'r_l2_bulwark', '自扣血': 'r_l2_bloodoath', '判定': 'r_l2_destiny', '额外出手': 'r_l2_chain', '铭文': 'r_l2_engrave' };

  function pickLayer2General(run, picked) {
    const D = window.MT && window.MT.V14_DATA;
    if (!run || !D || !D.countCategory) return null;
    const ownedRelics = new Set((run.relics || []).map((r) => r && (r.id || r.tplId)));
    const usable = LAYER2_EVOLUTIONS.filter((g) => !picked.has(g.id) && !ownedRelics.has(LAYER2_RELIC_OF[g.cat])
      && D.countCategory(g.cat, run.roster || [], run.relics || []) >= 2);
    return usable.length ? usable[Math.floor(Math.random() * usable.length)] : null;
  }

  function pickHeroEvolutionOptions(heroId, stage, pickedIds = [], run = null) {
    const cfg = HERO_EVOLUTIONS[heroId] || HERO_EVOLUTIONS.hero_01;
    const exclusive = stage === 2 ? cfg.w3 : cfg.w6;
    const picked = new Set(pickedIds || []);
    const excluded = new Set(cfg.excludeGen || []);
    let candidates = GENERAL_EVOLUTIONS.filter((g) => !picked.has(g.id) && !excluded.has(g.id));
    if (candidates.length < 2) candidates = GENERAL_EVOLUTIONS.filter((g) => !picked.has(g.id));
    const pool = candidates.slice();
    const generals = [];
    // Ⅲ 阶：一个通用位换成第 2 层（抽不到用得上的，就退回 Ⅱ 阶通用）
    if (stage !== 2) { const l2 = pickLayer2General(run, picked); if (l2) generals.push(l2); }
    while (generals.length < 2 && pool.length > 0) generals.push(pool.splice(Math.floor(Math.random() * pool.length), 1)[0]);
    return {
      stage,
      quote: stage === 2 ? cfg.quoteW3 : cfg.quoteW6,
      options: [exclusive, ...generals]
    };
  }

  function buildEffectiveHero(baseHero, evolutions = []) {
    const h = { ...baseHero };
    const evos = Array.isArray(evolutions) ? evolutions : [];
    // 英雄自带的被动效果（baseFx）与进化效果走同一套字段
    const fx = { ...(baseHero.baseFx || {}) };
    for (const evo of evos) {
      const f = (evo && evo.fx) || {};
      if (f.freeFirstDiscard) fx.freeFirstDiscard = true;
      if (f.extraDrawPerPlay) fx.extraDrawPerPlay = (fx.extraDrawPerPlay || 0) + f.extraDrawPerPlay;
      if (f.handLimitBonus) fx.handLimitBonus = (fx.handLimitBonus || 0) + f.handLimitBonus;
      if (f.reserve3Mult) fx.reserve3Mult = Math.max(fx.reserve3Mult || 1, f.reserve3Mult);
      if (f.extraStartShield) h.startShield = (h.startShield || 0) + f.extraStartShield;
      if (f.firstHandFlatAtk) fx.firstHandFlatAtk = (fx.firstHandFlatAtk || 0) + f.firstHandFlatAtk;
      if (f.shieldDmgPctPer10) { fx.shieldDmgPctPer10 = f.shieldDmgPctPer10; fx.shieldDmgPctCap = f.shieldDmgPctCap || 0.36; }
      if (f.rewardDeltaBonus) h.rewardDelta = (h.rewardDelta || 0) + f.rewardDeltaBonus;
      if (f.firstDiscardHeal) fx.firstDiscardHeal = (fx.firstDiscardHeal || 0) + f.firstDiscardHeal;
      if (f.extraDiscards) h.extraDiscards = (h.extraDiscards || 0) + f.extraDiscards;
      if (f.discardDmgPct) { fx.discardDmgPct = f.discardDmgPct; fx.discardDmgCap = f.discardDmgCap || 0.36; }
      if (f.emptySlotMultOverride) h.emptySlotExtraMult = f.emptySlotMultOverride;
      if (f.soloFirstStrikeDouble) fx.soloFirstStrikeDouble = true;
      if (f.extraStartPoison) h.startBossPoison = (h.startBossPoison || 0) + f.extraStartPoison;
      if (f.poisonFloor) fx.poisonFloor = Math.max(fx.poisonFloor || 0, f.poisonFloor);
      if (f.firstHitDetonatePoisonMult) { fx.firstHitDetonatePoisonMult = f.firstHitDetonatePoisonMult; fx.firstHitDetonateCap = f.firstHitDetonateCap || 240; }
      if (f.bonusInscripRateOverride) h.bonusHeroInscripRate = Math.max(h.bonusHeroInscripRate || 0, f.bonusInscripRateOverride);
      if (f.extraInscripDiscount) h.inscriptionDiscount = (h.inscriptionDiscount || 0) + f.extraInscripDiscount;
      if (f.dmgPctPerInscrip) { fx.dmgPctPerInscrip = f.dmgPctPerInscrip; fx.dmgPctPerInscripCap = f.dmgPctPerInscripCap || 0.54; }
      if (f.atkPerRelic) { fx.atkPerRelic = f.atkPerRelic; fx.atkPerRelicCap = f.atkPerRelicCap || 36; }
      if (f.extraRelicSlots) h.extraRelicSlots = (h.extraRelicSlots || 0) + f.extraRelicSlots;
      if (f.dmgPctPerRelic) { fx.dmgPctPerRelic = f.dmgPctPerRelic; fx.dmgPctPerRelicCap = f.dmgPctPerRelicCap || 0.35; }
      if (f.maxHpBonus) h.maxHpBonus = (h.maxHpBonus || 0) + f.maxHpBonus;
      if (f.highRelicDmgPct) fx.highRelicDmgPct = (fx.highRelicDmgPct || 0) + f.highRelicDmgPct;
      if (f.extraMaxInterest) h.maxInterest = (h.maxInterest || 5) + f.extraMaxInterest;
      if (f.freeFirstReroll) fx.freeFirstReroll = true;
      if (f.dmgPctPer10Gold) { fx.dmgPctPer10Gold = f.dmgPctPer10Gold; fx.dmgPctPer10GoldCap = f.dmgPctPer10GoldCap || 0.30; }
      if (f.echoSlot2Mult) fx.echoSlot2Mult = Math.max(fx.echoSlot2Mult || 1, f.echoSlot2Mult);
      if (f.firstHandSlot3TriggersSlot1) fx.firstHandSlot3TriggersSlot1 = true;
      if (f.fullSquadMult) fx.fullSquadMult = Math.max(fx.fullSquadMult || 1, f.fullSquadMult);
      if (f.fullSquadPct) fx.fullSquadPct = (fx.fullSquadPct || 0) + f.fullSquadPct;
      if (f.fewSquadPct) fx.fewSquadPct = (fx.fewSquadPct || 0) + f.fewSquadPct;
      if (f.extraRestHealPct) fx.extraRestHealPct = (fx.extraRestHealPct || 0) + f.extraRestHealPct;
      if (f.startBossVuln) { fx.startBossVuln = true; fx.bossVulnRounds = Math.max(fx.bossVulnRounds || 1, f.bossVulnRounds || 1); }
      if (f.burstExtraCharges) h.burstPerWave = (h.burstPerWave || 1) + f.burstExtraCharges;
      if (f.burstMultOverride) h.handBurstMult = Math.max(h.handBurstMult || 1, f.burstMultOverride);
      if (f.soloDoubleEveryHand) fx.soloDoubleEveryHand = true;
      if (f.poisonDmgPct) fx.poisonDmgPct = (fx.poisonDmgPct || 0) + f.poisonDmgPct;
      if (f.firstHitDetonateCapPct) fx.firstHitDetonateCapPct = f.firstHitDetonateCapPct;
      if (f.detonateEveryHand) fx.detonateEveryHand = true;
      if (f.slot1EchoEveryHand) fx.slot1EchoEveryHand = true;
      if (f.extraDrawPerDiscard) fx.extraDrawPerDiscard = (fx.extraDrawPerDiscard || 0) + f.extraDrawPerDiscard;
      if (f.roundStartShield) fx.roundStartShield = (fx.roundStartShield || 0) + f.roundStartShield;
      if (f.soloExtraStrikes) fx.soloExtraStrikes = Math.max(fx.soloExtraStrikes || 1, f.soloExtraStrikes);
      if (f.teamDmgPct) fx.teamDmgPct = (fx.teamDmgPct || 0) + f.teamDmgPct;
      // 露西娅·剑舞连段的进化
      if (f.bladePctOverride) fx.bladePct = Math.max(fx.bladePct || 0, f.bladePctOverride);
      if (f.bladeEscStepOverride) fx.bladeEscStep = Math.max(fx.bladeEscStep || 0, f.bladeEscStepOverride);
      if (f.bladeEveryOverride) fx.bladeEvery = Math.min(fx.bladeEvery || 3, f.bladeEveryOverride);
      if (f.bladeHandEnd) fx.bladeHandEnd = true;
      // Ⅲ 阶通用（第 2 层）：修正键并入 evoFx.mods，由 queryMod 读取
      if (f.mods) { fx.mods = { ...(fx.mods || {}) }; for (const [k, v] of Object.entries(f.mods)) fx.mods[k] = (fx.mods[k] || 0) + v; }
    }
    h.evoFx = fx;
    h.evoList = evos;
    h.evoTier = 1 + evos.length; // 1 = I, 2 = II, 3 = III
    return h;
  }

  window.MT.V14_META = {
    HEROES_META,
    PREVIEW_HEROES_META,
    ALL_HEROES_META,
    HERO_GROUPS,
    THEME_PACKS_META,
    ASCENSIONS,
    HERO_EVOLUTIONS,
    GENERAL_EVOLUTIONS,
    LAYER2_EVOLUTIONS,
    HERO_EVO_AFTER_WAVE,
    pickHeroEvolutionOptions,
    buildEffectiveHero,
    manager: new MetaManager(),
    ECONOMY
  };
})();
