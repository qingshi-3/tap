// v14.2 Meta Progression: Orbs + Shards (10->1), 10 Neutral Heroes, 6 Live Theme Packs (3 Free + 3 Unlockable),
// Achievements (12), Active-Run Resume Snapshot, and TapTap Cloud Save Sync.
(function () {
  window.MT = window.MT || {};
  const RNG = () => window.MT.V14_RNG;

  const STORAGE_KEY = 'mt_v14_2_meta_v1';
  const LEGACY_KEY = 'mt_v14_1_meta_v1';

  const HEROES_META = [
    { id: 'hero_01', code: '01', codename: 'CRIMSON BLADE', group: '主力主将', accent: '#ffd966', accent2: '#ff5c8a', uiAccent: '#b8323f', portrait: './assets/heroes/hero_01.webp?v=252', cutout: './assets/heroes/cutout/hero_01.webp?v=278', slicePos: '50% 20%', artScale: 0.98, artY: -30, avatarPos: '50% 22%', title: '绯红之刃', name: '露西娅', cost: 0,  unitId: 'f1_spellbladeadept', skillType: '被动', skillName: '剑舞连段', desc: '每 3 次出手，露西娅亲自冲上场追斩一刀：伤害 = 剑势（每一段出手把实际伤害的 30% 存进剑里）；同一手里第 2 刀 ×1.5、第 3 刀 ×2，依次递增。', baseFx: { bladeDance: true, bladePct: 0.3, bladeEvery: 3, bladeEscStep: 0.5 } },
    { id: 'hero_02', code: '02', codename: 'AEGIS MAIDEN',  group: '主力主将', coreTheme: 'frost', accent: '#6be5ff', accent2: '#3a88ff', uiAccent: '#5fb6d6', portrait: './assets/heroes/hero_02.webp?v=263', cutout: './assets/heroes/cutout/hero_02.webp?v=281', slicePos: '50% 22%', artScale: 0.99, artY: -34, avatarPos: '50% 22%', title: '霜晶壁垒', name: '克莱尔', cost: 0,  unlockMilestone: { ascLv: 1, label: '通关进阶 1 免费解锁', shortLabel: '阶1' }, unitId: 'f1_3rdgeneral',      skillType: '主动', skillName: '壁垒', desc: 'Boss 不攻击的回合，回合末保留 50% 护盾（Boss 出伤后清空）。【壁垒】出手前按下：本回合上场队员的守值翻倍（每场 1 次）。纯防御，不加伤害。', baseFx: { mods: { '护盾保留': 0.5 }, skill: 'shieldBash', bashCharges: 1 } },
    { id: 'hero_05', code: '04', codename: 'LONE ECLIPSE',  group: '主力主将', accent: '#ff7a52', accent2: '#ffd24c', uiAccent: '#d0782a', portrait: './assets/heroes/hero_05.webp?v=252', cutout: './assets/heroes/cutout/hero_05.webp?v=278', slicePos: '52% 20%', artScale: 0.98, artY: -18, avatarPos: '55% 26%', title: '孤狼日蚀', name: '琳恩',   cost: 0,  unlockMilestone: { ascLv: 3, label: '通关进阶 3 免费解锁', shortLabel: '阶3' }, unitId: 'f5_rancour',         skillType: '被动', skillName: '补位', desc: '每个空出战位，由琳恩本人从场下出手 1 次（攻击 40，每章 +24）。', baseFx: { lynn: true, lynnBase: 40, lynnPerWave: 24 } },
    { id: 'hero_04', code: '09', codename: 'GILDED QUEEN',  group: '主力主将', accent: '#f5b841', accent2: '#fff2a6', uiAccent: '#b07a3a', portrait: './assets/heroes/hero_04.webp?v=263', cutout: './assets/heroes/cutout/hero_04.webp?v=281', slicePos: '50% 22%', artScale: 0.99, artY: -36, avatarPos: '48% 24%', title: '鎏金女王', name: '维奥拉', cost: 30, unitId: 'f3_allomancer',      skillType: '主动', skillName: '金币雨', desc: '开局自带 8G，每场胜利赏金 +2G。【金币雨】出手前按下：花掉最多 8G，每 1G 对 Boss 造成它最大血量 4% 的伤害（每回合 1 次；无视护盾，可削弱读条和蓄怒，Ⅱ 阶起还能削弱蓄力斩）。本场花掉的金币，胜利后返还一半。', startGold: 8, rewardDelta: 2, baseFx: { skill: 'goldRain', rainMax: 8, rainPct: 0.04 } },
    { id: 'hero_06', code: '10', codename: 'ECHO DANCER',   group: '主力主将', accent: '#ff8c42', accent2: '#ff5286', uiAccent: '#c9577f', portrait: './assets/heroes/hero_06.jpg?v=260',  cutout: './assets/heroes/cutout/hero_06.webp?v=278', slicePos: '50% 20%', artScale: 0.96, artY: -8,  avatarPos: '36% 28%', title: '绯日舞者', name: '尤莉',   cost: 42, unitId: 'f2_grandmasterzendo',skillType: '被动', skillName: '回声', desc: '每回合 3 号位首次出手后，2 号位再出手 1 次。', slot3TriggersSlot2: true },
    { id: 'hero_07', code: '05', codename: 'VENOM ROSE',    group: '主力主将', coreTheme: 'poison', accent: '#7ef28a', accent2: '#a855f0', uiAccent: '#7a4fc2', portrait: './assets/heroes/hero_07.jpg?v=262',  cutout: './assets/heroes/cutout/hero_07.webp?v=280', slicePos: '50% 24%', artScale: 0.99, artY: -44, avatarPos: '52% 24%', title: '暗夜蔷薇', name: '薇洛',   cost: 48, unitId: 'f4_blacksolus',      skillType: '主动', skillName: '催化', desc: '开局给 Boss 挂 8 层剧毒。【催化】出手前按下：本回合出手的直接伤害全部转化为剧毒（每 15 点伤害 1 层，不吃负面翻倍）；注意：开启催化的回合末暂停毒伤结算（闷炉蓄毒留待下回合爆发），不限次数。', startBossPoison: 8, baseFx: { skill: 'catalyze', catalyzeDiv: 15 } },
    { id: 'hero_03', code: '03', codename: 'PHANTOM DEAL',  group: '主力主将', coreTheme: 'discard', accent: '#4ef0c4', accent2: '#38a6e8', uiAccent: '#2f8a64', portrait: './assets/heroes/hero_03.webp?v=263', cutout: './assets/heroes/cutout/hero_03.webp?v=281', slicePos: '50% 22%', artScale: 0.98, artY: -34, avatarPos: '50% 24%', title: '诡影牌师', name: '莱拉',   cost: 52, unitId: 'f2_altgeneral',      skillType: '被动', skillName: '灵手', desc: '每场换牌次数 +2。换牌触发洗牌后，本回合每次出手加攻，数值为本回合换掉和挑牌移除的队员攻击总和的 25%。', extraDiscards: 2, baseFx: { climaxPct: 0.25 } },
    { id: 'hero_08', code: '06', codename: 'RUNE WEAVER',   group: '主力主将', accent: '#c97dff', accent2: '#ff7aa8', uiAccent: '#9b7fd4', portrait: './assets/heroes/hero_08.webp?v=285', cutout: './assets/heroes/cutout/hero_08.webp?v=285', slicePos: '50% 24%', artScale: 0.95, artY: -4,  avatarPos: '50% 26%', title: '星纹织者', name: '塞拉',   cost: 68, unitId: 'f3_grandmasternoshrak',skillType: '被动', skillName: '刻位', desc: '兵纹和魂印可以刻在出战位上：谁站这个位置谁享受（自身同类槽空着时生效）。每个出战位可刻 2 条（兵纹、魂印各 1）。每次首领战胜利后，商店里的一个卡包换成免费的兵纹 / 魂印 3 选 1。', baseFx: { slotEngrave: 2, bossEngravePack: 1 } },
    { id: 'hero_09', code: '07', codename: 'VAULT KEEPER',  group: '主力主将', accent: '#ffe066', accent2: '#6be5ff', uiAccent: '#2f7fb8', portrait: './assets/heroes/hero_09.webp?v=263', cutout: './assets/heroes/cutout/hero_09.webp?v=281', slicePos: '50% 22%', artScale: 0.94, artY: 2,   avatarPos: '50% 24%', title: '星穹司库', name: '艾达',   cost: 90, unitId: 'f1_altgeneral',      skillType: '主动', skillName: '轮值', desc: '秘宝槽 +1（共 6 槽）。【轮值】出手前点按钮选一件秘宝：它本回合效果翻倍（每回合可以换）。', extraRelicSlots: 1, baseFx: { skill: 'rotation', rotationK: 2 } },
    { id: 'hero_10', code: '08', codename: 'ABYSS CROWN',   group: '主力主将', accent: '#ff5286', accent2: '#c97dff', uiAccent: '#8e2f5a', portrait: './assets/heroes/hero_10.webp?v=252', cutout: './assets/heroes/cutout/hero_10.webp?v=278', slicePos: '50% 20%', artScale: 0.99, artY: -30, avatarPos: '52% 24%', title: '深渊王冠', name: '卡米拉', cost: 100, unitId: 'f4_reaperninemoons', skillType: '契约', skillName: '深渊契约', desc: '开局从 3 件 S/SSS 秘宝里选 1 件签约（自带 1 格秘宝槽），每件附带一份整局有效的代价；之后每次首领战胜利，可以再签一份或拒绝（之后的契约秘宝占普通秘宝槽）。第 5 章后选择深渊或赎罪。不走标准进化。', baseFx: { contracts: true } },
    { id: 'hero_12', code: 'E01', codename: 'SCARLET DICE', group: '绑定主将', coreTheme: 'dice', boundTheme: 'dice', bundledWithTheme: 'dice', accent: '#ff5e7e', accent2: '#ffd166', uiAccent: '#b8324c', portrait: './assets/heroes/exp_01_scarlet_dice_card.jpg?v=260', cutout: './assets/heroes/exp_01_scarlet_dice_card.jpg?v=260', slicePos: '50% 20%', artScale: 0.98, artY: -40, avatarPos: '50% 22%', title: '星骰千金', name: '洛蒂', cost: 0, unitId: 'neutral_mercgambitgirl', skillType: '主动', skillName: '星骰', desc: '【奇运专属·随奇运包解锁】【星骰】每回合 1 次，出手前按下：手牌中运势最低的一张重掷运势（保底 ≥4 且必不降点）；本回合下一次判定为反面时，重掷一次。', baseFx: { skill: 'starDice' } },
    { id: 'hero_11', code: 'E11', codename: 'SPIDER LILY', group: '绑定主将', coreTheme: 'blood', boundTheme: 'blood', bundledWithTheme: 'blood', accent: '#ff5268', accent2: '#ff9671', uiAccent: '#b52b40', portrait: './assets/heroes/exp_11_spider_lily_card.jpg?v=260', cutout: './assets/heroes/exp_11_spider_lily_card.jpg?v=260', slicePos: '50% 18%', artScale: 0.95, artY: -2, avatarPos: '50% 20%', title: '彼岸红伞', name: '红叶', cost: 0, unitId: 'f2_onnabugeisha', skillType: '绑定', skillName: '燃血凝刃', desc: '【燃血专属·随燃血包解锁】自扣血的效果：扣血量 ×1.25，那次出手的伤害 ×1.5。', baseFx: { bloodMult: 1.5, bloodCostMult: 1.25 } }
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
    { id: 'exp_12', code: 'E12', codename: 'JADE DRAGON',      group: '东方异闻', previewOnly: true, locked: true, accent: '#5ef2b6', accent2: '#ffd966', uiAccent: '#2f9670', portrait: './assets/heroes/exp_12_jade_dragon_card.jpg?v=260',      slicePos: '50% 18%', artScale: 0.97, artY: -16, title: '青龙戏珠',   name: '青璃',   cost: 0, desc: '三军齐出唤起苍龙破甲，全队连携倍增，敬请期待。' },
    { id: 'exp_13', code: 'E13', codename: 'EMBER PIPA',       group: '东方异闻', previewOnly: true, locked: true, accent: '#ff8a4c', accent2: '#ffd25a', uiAccent: '#c45b2b', portrait: './assets/heroes/exp_13_ember_pipa_card.jpg?v=260',       slicePos: '50% 18%', artScale: 0.97, artY: -22, title: '琵琶焚音',   name: '云霓',   cost: 0, desc: '急弦催动多段连击，随出手次数层层升温，敬请期待。' },
    { id: 'exp_14', code: 'E14', codename: 'LOTUS SERPENT',    group: '东方异闻', previewOnly: true, locked: true, accent: '#9eff9e', accent2: '#f6d365', uiAccent: '#4f9c64', portrait: './assets/heroes/exp_14_lotus_serpent_card.jpg?v=285',    slicePos: '50% 20%', artScale: 0.98, artY: -34, title: '金莲白蛇',   name: '白芷',   cost: 0, desc: '金莲芳华化作层层剧毒，回合末引爆蚀骨奇效，敬请期待。' },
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
  const HERO_GROUPS = ['主力主将', '绑定主将', '典藏预告', '午夜暗街', '深海秘境', '东方异闻', '发条绯月'];

  const THEME_PACKS_META = [
    { id: 'discard', name: '主题包 · 换牌', cost: 0,  live: true,  desc: '免费开放 · 弃牌飞刀、弃牌加攻与免费追打' },
    { id: 'poison',  name: '主题包 · 剧毒', cost: 0,  live: true,  desc: '免费开放 · 叠毒翻倍、吞毒加攻与毒伤产金' },
    { id: 'frost',   name: '主题包 · 极寒', cost: 0,  live: true,  desc: '免费开放 · 叠冰降攻、主动冰封与碎冰爆发' }, // 核心循环 v2：盾反删除后极寒改为免费
    { id: 'hand',    name: '主题包 · 留手', cost: 40, live: true,  desc: '可解锁 · 留手增伤、场下追打与满手爆发' },
    { id: 'summon',  name: '主题包 · 献祭', cost: 46, live: true,  desc: '可解锁 · 吞噬继承、空位招剑灵与退场爆发' },
    { id: 'dice',    name: '主题包 · 奇运', cost: 78, live: true,  grantHeroId: 'hero_12', desc: '同捆解锁 · 含主将【洛蒂】 · 抛币掷骰、幸运改命与赏金再动' },
    { id: 'blood',   name: '主题包 · 燃血', cost: 88, live: true,  grantHeroId: 'hero_11', desc: '同捆解锁 · 含主将【红叶】 · 扣血换伤、残血再动与锁血反杀' }
  ];

  // 双流派桥接秘宝连携对（抽随机流派槽时权重 ×1.5；同时自动读取 CONTENT.relics 动态扩展）
  const DEFAULT_BRIDGE_PAIRS = [
    ['discard', 'summon'], ['hand', 'summon'],
    ['discard', 'hand'], ['discard', 'poison'], ['discard', 'frost'],
    ['poison', 'frost'], ['dice', 'hand']
  ];
  function hasBridgeRelic(a, b) {
    if (!a || !b || a === b) return false;
    const key1 = `${a}+${b}`;
    const key2 = `${b}+${a}`;
    const relics = window.MT && window.MT.CONTENT && window.MT.CONTENT.relics;
    if (Array.isArray(relics) && relics.length) {
      return relics.some((r) => r && (r.theme === key1 || r.theme === key2));
    }
    return DEFAULT_BRIDGE_PAIRS.some((p) => (p[0] === a && p[1] === b) || (p[0] === b && p[1] === a));
  }
  function safePickWeighted(pool, weightFn) {
    if (!pool || !pool.length) return null;
    const rMod = RNG();
    if (rMod && rMod.pickWeighted) {
      const res = rMod.pickWeighted(pool, weightFn, 1);
      if (res && res.length) return res[0];
    }
    let total = 0;
    const ws = pool.map((x) => { const w = Math.max(0, Number(weightFn(x)) || 0); total += w; return w; });
    if (!(total > 0)) return pool[0];
    let r = Math.random() * total;
    for (let i = 0; i < pool.length; i++) {
      r -= ws[i];
      if (r <= 0) return pool[i];
    }
    return pool[pool.length - 1];
  }

  // 2026-12-06 难度曲线（参考杀戮尖塔）：老手 AI 零广告目标 进阶0 ≈40% → 进阶5 ≈10–12%
  const ASCENSIONS = [
    { lv: 0, name: '标准难度', firstClearOrbs: 0,  hpMult: 1.0,  dmgMult: 1.0,  rerollCost: 3, handDelta: 0, discardDelta: 0, curseCards: 0, desc: '标准 8 章（前哨 + 首领）平衡体验。' },
    { lv: 1, name: '进阶 1',   firstClearOrbs: 3,  hpMult: 1.15, dmgMult: 1.0,  rerollCost: 3, handDelta: 0, discardDelta: 0, curseCards: 0, desc: '敌方血量 +15%（首通赠 +3 宝珠，并免费解锁主将【克莱尔】）。' },
    { lv: 2, name: '进阶 2',   firstClearOrbs: 4,  hpMult: 1.18, dmgMult: 1.0,  rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 0, desc: '敌方血量 +18% · 刷新起价涨至 4G（首通赠 +4 宝珠）。' },
    { lv: 3, name: '进阶 3',   firstClearOrbs: 5,  hpMult: 1.26, dmgMult: 1.10, rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 0, desc: '敌方血量 +26% · 敌方攻击 +10%（首通赠 +5 宝珠，并免费解锁主将【琳恩】）。' },
    { lv: 4, name: '进阶 4',   firstClearOrbs: 6,  hpMult: 1.32, dmgMult: 1.10, rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 1, desc: '敌方血量 +32% · 敌方攻击 +10% · 每场开局塞 1 张不可净化【厄咒】（首通赠 +6 宝珠）。' },
    { lv: 5, name: '进阶 5',   firstClearOrbs: 8,  hpMult: 1.35, dmgMult: 1.15, rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 2, desc: '敌方血量 +35% · 敌方攻击 +15% · 每场开局塞 2 张不可净化【厄咒】 · 终极挑战（首通赠 +8 宝珠）。' }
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
      schemaVersion: 3,
      revision: 1,
      savedAt: Date.now(),
      playtimeSec: 0,
      orbs: 10,
      shards: 0,
      unlockedHeroes: ['hero_01'],
      trialedHeroes: [],           // 历史试用记录，首位主将免费试用一次
      dailyTrialHeroes: [],
      dailyAdTrials: 0,
      unlockedThemes: ['discard', 'poison', 'frost'],
      bannedThemeId: null,          // 解锁 >=5 个流派后可屏蔽 1 个不进随机池
      guaranteedNextThemes: [],     // 新购流派包下一局必进池（打完至少 1 场战斗后消除）
      pendingThemeOrder: [],        // 当前待出征酒馆流派队列（切英雄/0战秒退不刷新）
      prepWishUnlocked: false,     // 只对下一次正式出征生效，准备期间允许改选
      prepWishTheme: null,
      dailyFreeThemeRerollUsed: false,
      unlockedAchievements: [],
      maxAscensionUnlocked: 0,
      clearedAscensions: [],
      reviewGuide: { clears: 0, lastRunId: '', invites: 0, lastAt: 0, lastClear: 0 },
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
      this.ensurePendingThemeOrder();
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
      // 兼容旧版已取得的自选资格。历史试用不占用新版当日次数。
      if (data.prepAdRerollCount >= 2) data.prepWishUnlocked = true;
      delete data.prepAdRerollCount;
      if (!data.prepWishUnlocked) data.prepWishTheme = null;
      if (!Array.isArray(data.trialedHeroes)) data.trialedHeroes = [];
      if (!Array.isArray(data.dailyTrialHeroes)) data.dailyTrialHeroes = [];
      if (!Number.isInteger(data.dailyAdTrials) || data.dailyAdTrials < 0) data.dailyAdTrials = 0;
      data.unlockedHeroes = Array.isArray(data.unlockedHeroes)
        ? data.unlockedHeroes.filter((id) => playableIds.has(id))
        : ['hero_01'];
      if (!Array.isArray(data.unlockedThemes)) data.unlockedThemes = ['discard', 'poison', 'frost'];
      // 核心循环 v2：盾反流派删除——旧存档里的盾反换成极寒（免费），并清掉所有指向盾反的选择
      if (data.unlockedThemes.includes('shield')) {
        data.unlockedThemes = data.unlockedThemes.filter((t) => t !== 'shield');
        if (!data.unlockedThemes.includes('frost')) data.unlockedThemes.push('frost');
      }
      if (data.bannedThemeId === 'shield') data.bannedThemeId = null;
      if (data.prepWishTheme === 'shield') data.prepWishTheme = null;
      if (Array.isArray(data.guaranteedNextThemes)) data.guaranteedNextThemes = data.guaranteedNextThemes.filter((t) => t !== 'shield');
      if (Array.isArray(data.pendingThemeOrder)) data.pendingThemeOrder = data.pendingThemeOrder.filter((t) => t !== 'shield');
      // 同捆一致性：已解锁同捆流派包则确保对应专属主将同步解锁；反之亦然
      for (const tp of THEME_PACKS_META) {
        if (!tp.grantHeroId) continue;
        const hasTp = data.unlockedThemes.includes(tp.id);
        const hasHero = data.unlockedHeroes.includes(tp.grantHeroId);
        if (hasTp && !hasHero) data.unlockedHeroes.push(tp.grantHeroId);
        else if (hasHero && !hasTp) data.unlockedThemes.push(tp.id);
      }
      // 难度通关里程碑一致性：读档时若已达成对应通关记录则自动补发免费主将
      if (Array.isArray(data.clearedAscensions) && data.clearedAscensions.length > 0) {
        const maxCleared = Math.max(...data.clearedAscensions);
        for (const h of HEROES_META) {
          if (h.unlockMilestone && maxCleared >= h.unlockMilestone.ascLv && !data.unlockedHeroes.includes(h.id)) {
            data.unlockedHeroes.push(h.id);
          }
        }
      }
      if (!data.unlockedHeroes.length) data.unlockedHeroes = ['hero_01'];
      if (!playableIds.has(data.selectedHeroId)) {
        data.selectedHeroId = data.unlockedHeroes[0] || 'hero_01';
      }
      if (data.activeRun && data.activeRun.hero && !playableIds.has(data.activeRun.hero.id)) {
        data.activeRun = null;
      }
      if (!Array.isArray(data.guaranteedNextThemes)) data.guaranteedNextThemes = [];
      if (!Array.isArray(data.pendingThemeOrder)) data.pendingThemeOrder = [];
      if (data.unlockedThemes.length < 5) data.bannedThemeId = null;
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
        // Remember recent check-in receipts across local date changes, including time-zone travel.
        // Older saves already contain today's receipt in the three daily fields.
        const d = this.data;
        const receipts = Array.isArray(d.checkinReceipts) ? d.checkinReceipts : [];
        if (d.dailyCheckedIn) {
          receipts.unshift({ date: d.dailyDate, base: d.dailyCheckinBase, doubled: d.dailyCheckinDoubled });
        }
        const previous = receipts.find(r => r?.date === k);
        d.checkinReceipts = receipts.filter(r => r && r.date !== k).slice(0, 7);
        this.data.dailyDate = k;
        this.data.dailyCheckedIn = !!previous;
        this.data.dailyCheckinBase = previous?.base || 0;
        this.data.dailyCheckinDoubled = !!previous?.doubled;
        this.data.dailyFirstRunDone = false;
        this.data.dailyFreeThemeRerollUsed = false;
        this.data.dailyTrialHeroes = [];
        this.data.dailyAdTrials = 0;
        this.save(true);
      }
    }

    getHero(id) {
      return HEROES_META.find((h) => h.id === id) || HEROES_META[0];
    }

    getGalleryHero(id) {
      return ALL_HEROES_META.find((h) => h.id === id) || HEROES_META[0];
    }

    getHeroCoreTheme(heroOrId) {
      const h = typeof heroOrId === 'string' ? this.getHero(heroOrId) : heroOrId;
      return (h && (h.coreTheme || h.boundTheme)) || null;
    }

    getHeroUnlockInfo(heroOrId) {
      const h = typeof heroOrId === 'string' ? this.getGalleryHero(heroOrId) : heroOrId;
      if (!h || h.previewOnly) return { isBundled: false, isMilestone: false, milestone: null, cost: 0, bundleTp: null };
      if (h.unlockMilestone) {
        return { isBundled: false, isMilestone: true, milestone: h.unlockMilestone, cost: 0, bundleTp: null };
      }
      if (h.bundledWithTheme) {
        const tp = THEME_PACKS_META.find((t) => t.id === h.bundledWithTheme) || null;
        return { isBundled: true, isMilestone: false, milestone: null, cost: tp ? tp.cost : 0, bundleTp: tp };
      }
      return { isBundled: false, isMilestone: false, milestone: null, cost: h.cost || 0, bundleTp: null };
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

    heroTrialStatus(id) {
      this.checkDailyReset();
      if (!HEROES_META.some((h) => h.id === id) || this.isHeroUnlocked(id)) return 'unavailable';
      if (this.data.dailyTrialHeroes.includes(id)) return 'used';
      if (!this.data.trialedHeroes.length) return 'free';
      return this.data.dailyAdTrials < 2 ? 'ad' : 'limit';
    }

    canTrialHero(id) {
      const status = this.heroTrialStatus(id);
      return status === 'free' || status === 'ad';
    }

    buyHero(id) {
      if (this.isPreviewHero(id)) return false;
      const h = HEROES_META.find((item) => item.id === id);
      if (!h || this.isHeroUnlocked(id) || h.unlockMilestone) return false;
      if (h.bundledWithTheme) {
        const ok = this.buyThemePack(h.bundledWithTheme);
        if (ok) {
          this.data.selectedHeroId = id;
          this.save();
        }
        return ok;
      }
      if (this.data.orbs < h.cost) return false;
      this.data.orbs -= h.cost;
      this.data.unlockedHeroes.push(id);
      this.data.selectedHeroId = id;
      this.save();
      if (this.data.unlockedHeroes.length >= 3) this.unlockAchievement('ach_hero_3');
      return true;
    }

    markHeroTrialed(id) {
      const status = this.heroTrialStatus(id);
      if (status !== 'free' && status !== 'ad') return false;
      if (status === 'ad') this.data.dailyAdTrials++;
      this.data.dailyTrialHeroes.push(id);
      if (!this.data.trialedHeroes.includes(id)) this.data.trialedHeroes.push(id);
      this.save();
      return true;
    }

    // ─── 酒馆流派池：常驻 core + 3 个流派槽（核心保底 + 桥接加权抽取 + 每局自选 + 1 屏蔽位）───
    isThemeUnlocked(id) {
      return this.data.unlockedThemes.includes(id);
    }

    getLiveUnlockedThemes() {
      return (this.data.unlockedThemes || []).filter((id) => {
        const tp = THEME_PACKS_META.find((t) => t.id === id);
        return Boolean(tp && tp.live);
      });
    }

    buyThemePack(id) {
      const tp = THEME_PACKS_META.find((t) => t.id === id);
      if (!tp || !tp.live || this.isThemeUnlocked(id)) return false;
      if (this.data.orbs < tp.cost) return false;
      this.data.orbs -= tp.cost;
      this.data.unlockedThemes.push(id);
      if (tp.grantHeroId && !this.data.unlockedHeroes.includes(tp.grantHeroId)) {
        this.data.unlockedHeroes.push(tp.grantHeroId);
        if (this.data.unlockedHeroes.length >= 3) this.unlockAchievement('ach_hero_3');
      }
      // 新购流派包：打标「下一局必进池」，并置入待发队列首位
      const g = Array.isArray(this.data.guaranteedNextThemes) ? this.data.guaranteedNextThemes.filter((x) => x !== id) : [];
      g.unshift(id);
      this.data.guaranteedNextThemes = g;
      const ord = Array.isArray(this.data.pendingThemeOrder) ? this.data.pendingThemeOrder.filter((x) => x !== id) : [];
      ord.unshift(id);
      this.data.pendingThemeOrder = ord;
      if (this.data.bannedThemeId === id) this.data.bannedThemeId = null;
      this.save();
      this.unlockAchievement('ach_pack_unlock');
      return true;
    }

    canBanTheme() {
      return this.getLiveUnlockedThemes().length >= 5;
    }

    toggleBanTheme(id) {
      if (!this.canBanTheme() || !this.isThemeUnlocked(id)) return false;
      if (this.data.bannedThemeId === id) {
        this.data.bannedThemeId = null;
      } else {
        this.data.bannedThemeId = id;
        if (this.data.prepWishTheme === id) this.data.prepWishTheme = null;
        this.data.guaranteedNextThemes = (this.data.guaranteedNextThemes || []).filter((x) => x !== id);
      }
      this.ensurePendingThemeOrder();
      this.save(true);
      return true;
    }

    _rollWeightedThemeOrder(pool, anchorTheme = null) {
      const rem = pool.slice();
      const out = [];
      while (rem.length > 0) {
        const anchors = out.length < 3
          ? (anchorTheme ? [anchorTheme, ...out] : out.slice())
          : [];
        const picked = safePickWeighted(rem, (cand) => {
          if (!anchors.length) return 1;
          return anchors.some((a) => hasBridgeRelic(a, cand)) ? 1.5 : 1;
        });
        const idx = rem.indexOf(picked);
        out.push(rem.splice(idx >= 0 ? idx : 0, 1)[0]);
      }
      return out;
    }

    ensurePendingThemeOrder(anchorTheme = null) {
      const unlocked = this.getLiveUnlockedThemes();
      const cur = Array.isArray(this.data.pendingThemeOrder)
        ? this.data.pendingThemeOrder.filter((id) => unlocked.includes(id))
        : [];
      const missing = unlocked.filter((id) => !cur.includes(id));
      if (cur.length === 0) {
        this.data.pendingThemeOrder = this._rollWeightedThemeOrder(unlocked, anchorTheme);
      } else if (missing.length > 0) {
        this.data.pendingThemeOrder = [...cur, ...this._rollWeightedThemeOrder(missing, anchorTheme || cur[0])];
      } else {
        this.data.pendingThemeOrder = cur;
      }
      return this.data.pendingThemeOrder;
    }

    // 只读预览：切英雄时从同一条 pendingThemeOrder 稳定读取，绝不刷新队列
    previewRunThemes(heroOrId = null) {
      this.checkDailyReset();
      const h = typeof heroOrId === 'string'
        ? this.getHero(heroOrId)
        : (heroOrId || this.getHero(this.data.selectedHeroId || 'hero_01'));
      const coreTheme = (h && !h.previewOnly) ? this.getHeroCoreTheme(h) : null;
      const unlocked = this.getLiveUnlockedThemes();
      const order = this.ensurePendingThemeOrder(coreTheme);
      const ban = this.canBanTheme() ? (this.data.bannedThemeId || null) : null;
      const wish = (this.data.prepWishUnlocked && unlocked.includes(this.data.prepWishTheme))
        ? this.data.prepWishTheme
        : null;
      const guaranteed = (this.data.guaranteedNextThemes || []).filter((id) => unlocked.includes(id) && id !== ban);

      const themes = [];
      const pushUnique = (id) => {
        if (id && !themes.includes(id) && themes.length < 3) themes.push(id);
      };
      // 1. 专属主将核心槽（即使该包暂被屏蔽或处于免费试用未解锁，本局也强制带入）
      if (coreTheme) pushUnique(coreTheme);
      // 2. 本局自选流派
      if (wish && wish !== coreTheme) pushUnique(wish);
      // 3. 刚购买的新流派包（首局必见）
      for (const gid of guaranteed) pushUnique(gid);
      // 4. 从待发队列按序补满 3 槽（跳过屏蔽位）
      for (const tid of order) {
        if (tid === ban) continue;
        pushUnique(tid);
      }
      // 兜底：极端情况下未满 3 槽则忽略屏蔽位补齐
      for (const tid of unlocked) pushUnique(tid);

      const activePool = unlocked.filter((id) => id !== ban && id !== coreTheme);
      const randomSlotsNeeded = 3 - (coreTheme ? 1 : 0);
      const canReroll = unlocked.length >= 4 && activePool.length > randomSlotsNeeded;
      return {
        themes: themes.slice(0, 3),
        coreTheme,
        wishTheme: wish,
        guaranteedThemes: guaranteed,
        bannedThemeId: ban,
        canReroll,
        freeRerollAvailable: canReroll && !this.data.dailyFreeThemeRerollUsed,
        canUnlockWish: canReroll && !this.data.prepWishUnlocked,
        canPickWish: unlocked.length >= 4 && this.data.prepWishUnlocked
      };
    }

    // 每日一次免费换池。保留主将和自选，尽量保留新购流派，至少换进一个新流派。
    rerollPrepThemes(heroOrId = null) {
      const before = this.previewRunThemes(heroOrId);
      if (!before.freeRerollAvailable) return before;
      const { coreTheme, wishTheme, bannedThemeId, guaranteedThemes } = before;
      const pinned = new Set([coreTheme, wishTheme].filter(Boolean));
      const guaranteed = guaranteedThemes.filter(id => !pinned.has(id));
      const keep = guaranteed.slice(0, 2 - pinned.size);
      const active = this.getLiveUnlockedThemes().filter(id => id !== bannedThemeId);
      const order = this._rollWeightedThemeOrder(active, coreTheme);
      const slots = 3 - pinned.size - keep.length;
      const fresh = order.filter(id => !before.themes.includes(id)).slice(0, Math.ceil(slots / 2));
      if (!fresh.length) return before;
      this.data.pendingThemeOrder = [...fresh, ...order.filter(id => !fresh.includes(id))];
      this.data.guaranteedNextThemes = guaranteedThemes.filter(id => pinned.has(id) || keep.includes(id));
      this.data.dailyFreeThemeRerollUsed = true;
      this.save();
      return this.previewRunThemes(heroOrId);
    }

    grantPrepWish(heroOrId = null) {
      if (!this.previewRunThemes(heroOrId).canUnlockWish) return false;
      this.data.prepWishUnlocked = true;
      this.save();
      return true;
    }

    setPrepWishTheme(themeId) {
      if (!this.data.prepWishUnlocked) return false;
      if (themeId && !this.getLiveUnlockedThemes().includes(themeId)) return false;
      const wish = themeId && this.data.prepWishTheme !== themeId ? themeId : null;
      if (wish && this.data.bannedThemeId === wish) this.data.bannedThemeId = null;
      this.data.prepWishTheme = wish;
      this.save();
      return true;
    }

    // 出征时与新局快照一起保存。继续、放弃或结束旧局不消耗为下一局准备的资格。
    consumePrepWish() {
      this.data.prepWishUnlocked = false;
      this.data.prepWishTheme = null;
    }

    // 真正打完至少 1 场战斗（过第 1 章前哨或结算战败/通关）后刷新下一局待发流派队列
    refreshPrepPoolAfterRun(anchorHeroId = null) {
      const h = this.getHero(anchorHeroId || this.data.selectedHeroId || 'hero_01');
      const core = this.getHeroCoreTheme(h);
      const unlocked = this.getLiveUnlockedThemes();
      const ban = this.canBanTheme() ? (this.data.bannedThemeId || null) : null;
      const active = unlocked.filter((id) => id !== ban);
      const rolled = this._rollWeightedThemeOrder(active, core);
      this.data.pendingThemeOrder = ban && unlocked.includes(ban) ? [...rolled, ban] : rolled;
      // 继续旧局时保留尚未进入该局的新购流派。
      const played = this.data.activeRun?.activeThemes || [];
      this.data.guaranteedNextThemes = this.data.guaranteedNextThemes.filter(id => !played.includes(id));
      this.save(true);
    }

    // 兼容传入 heroId（如 'hero_02'）或旧版直接传 coreTheme（如 'blood'）
    resolveRunThemes(heroIdOrCoreTheme = null, opts = {}) {
      let hero = null;
      let directTheme = null;
      if (typeof heroIdOrCoreTheme === 'string') {
        const matchedHero = HEROES_META.find((x) => x.id === heroIdOrCoreTheme);
        if (matchedHero) hero = matchedHero;
        else directTheme = heroIdOrCoreTheme;
      } else if (heroIdOrCoreTheme && typeof heroIdOrCoreTheme === 'object') {
        hero = heroIdOrCoreTheme;
      }
      const prev = this.previewRunThemes(hero || this.data.selectedHeroId || 'hero_01');
      let themes = prev.themes.slice();
      if (directTheme && !themes.includes(directTheme)) {
        themes = [directTheme, ...themes].slice(0, 3);
      }
      const bonusMult = opts && opts.randomHeroBonus ? 1.25 : 1.0;
      return { themes, bonusMult, coreTheme: directTheme || prev.coreTheme || null };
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

    claimDailyCheckin(doubled = false) {
      this.checkDailyReset();
      if (this.data.dailyCheckedIn) return { base: 0, mergedOrbs: 0 };
      const base = RNG().rollInt(ECONOMY.CHECKIN_MIN, ECONOMY.CHECKIN_MAX);
      this.data.dailyCheckedIn = true;
      this.data.dailyCheckinBase = base;
      // A completed video can grant both copies in a single save, with one roll.
      this.data.dailyCheckinDoubled = doubled === true;
      const res = this.addShards(this.data.dailyCheckinDoubled ? base * 2 : base);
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

    // 同一进阶重复通关也计数。跟随结算保存，关闭结算页前不发起邀评。
    recordReviewClear(run) {
      const guide = this.data.reviewGuide;
      if (!guide || !run.runId || run.isTutorial || run.chaptersCleared !== 8 ||
          guide.done || guide.invites >= 2 || guide.lastRunId === run.runId) return;
      guide.lastRunId = run.runId;
      guide.clears++;
    }

    inviteAfterClear(runId, bridge) {
      const guide = this.data.reviewGuide;
      if (!runId || guide?.lastRunId !== runId || guide.done || guide.invites >= 2) return;
      const now = Date.now();
      if (guide.invites > 0 && (guide.clears - guide.lastClear < 3 ||
          now - guide.lastAt < 30 * 86400000)) return;
      if (!bridge?.canRequestReview()) return;

      // 打开原生界面可能切后台，先保留名额。明确未展示时才退回，保留期间新增的通关。
      const { invites, lastAt, lastClear } = guide;
      Object.assign(guide, { invites: invites + 1, lastAt: now, lastClear: guide.clears });
      this.save();
      bridge.requestReview(alreadyReviewed => {
        if (this.data.reviewGuide !== guide || guide.lastAt !== now) return;
        Object.assign(guide, { invites, lastAt, lastClear, done: alreadyReviewed });
        this.save();
      });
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
      const maxCleared = this.data.clearedAscensions.length ? Math.max(...this.data.clearedAscensions) : lv;
      const unlockedHeroes = [];
      for (const h of HEROES_META) {
        if (h.unlockMilestone && maxCleared >= h.unlockMilestone.ascLv && !this.data.unlockedHeroes.includes(h.id)) {
          this.data.unlockedHeroes.push(h.id);
          unlockedHeroes.push(h);
        }
      }
      this.save();
      if (unlockedHeroes.length > 0 && this.data.unlockedHeroes.length >= 3) {
        this.unlockAchievement('ach_hero_3');
      }
      return { bonusOrbs, nextUnlocked: this.data.maxAscensionUnlocked, unlockedHeroes };
    }

    // Mid-run Resume Snapshot (deep-cloned so mid-battle mutations cannot be save-scummed via Home/Resume)
    saveActiveRun(runSnapshot) {
      if (runSnapshot && runSnapshot.isTutorial) return; // the tutorial level never becomes a resumable run
      this.data.activeRun = runSnapshot ? JSON.parse(JSON.stringify(runSnapshot)) : null;
      this.save();
    }

    saveActiveRunDefeatPending(run, battle) {
      if (!run || run.isTutorial) return;
      // 金币、最高伤害、永久成长都以败局时为准。仅存复盘文字，渲染时统一转义。
      this.saveActiveRun({ ...run,
        pendingDefeatBossHp: Math.max(0, Math.round(battle.bossHp || 0)),
        pendingDefeat: { squadHp: battle.squadHp, round: battle.round, review: battle.lossReview }
      });
    }

    clearActiveRun(opts = {}) {
      const prev = this.data.activeRun;
      const fought = Boolean(
        (opts && opts.completedBattle) ||
        (prev && !prev.isTutorial && (prev.poolConsumed || prev.lastClearedStage || (prev.chaptersCleared || 0) > 0))
      );
      this.data.activeRun = null;
      if (fought && !(prev && prev.poolConsumed)) {
        this.refreshPrepPoolAfterRun();
      }
      this.save();
    }
  }

  // ─── Hero Evolution System: after wave 2 -> Tier II, after wave 5 -> Tier III ───
  // (Retimed 2026-11-29: W4/W5 are the difficulty wall, so both picks land before it.
  //  Internal keys w3/w6 and ids evo_hXX_w3/_w6 are kept for save compatibility.)
  // Budget (sim/ scan evos, 1 point = +10% team damage all run): Tier II ≈ 1.5, Tier III ≈ 2.
  const HERO_EVO_AFTER_WAVE = { 2: 2, 3: 5 };
  // 体系重做第二版（docs/设计-英雄重写.md）：进化按英雄配置
  // - w3 / w6 可以是一个选项，也可以是两条路线 [A, B]（两条路线时只配 1 个通用）
  // - w6ByBranch：Ⅲ 阶跟着 Ⅱ 阶的选择走（琳恩）
  // - 卡米拉不走标准进化：每次首领战后的契约就是她的成长（pickHeroEvolutionOptions 里单独处理）
  const HERO_EVOLUTIONS = {
    hero_01: {
      quoteW3: '「节奏稳了，接下来每一手都要更利落。」',
      quoteW6: '「终局就在眼前，手里的牌就是全部底气。」',
      excludeGen: [],
      w3: { id: 'evo_h01_w3', kind: 'exclusive', tier: 2, name: '剑势', shortTag: '剑势·Ⅱ', desc: '每段存进剑里的比例 30% → 40%；连斩递增加快：二斩 ×2、三斩 ×3。', fx: { bladePctOverride: 0.4, bladeEscStepOverride: 1.0 } },
      w6: [
        { id: 'evo_h01_w6', kind: 'exclusive', tier: 3, route: 'A', name: '疾风', shortTag: '疾风·Ⅲ', desc: '路线 A（连携）：每 2 段出手就追斩一刀（原为每 3 段）。', fx: { bladeEveryOverride: 2 } },
        { id: 'evo_h01_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '一闪', shortTag: '一闪·Ⅲ', desc: '路线 B（王牌）：不再每 3 段斩一次，而是把本回合的剑势攒到回合末一次斩出：伤害 ×(1 + 0.2 × 本回合段数)，无视铁皮和 Boss 护盾。', fx: { bladeHandEnd: true, bladeIgnoreArmor: true } }
      ]
    },
    hero_02: {
      quoteW3: '「阵线已经筑牢，盾面所向即是锋芒。」',
      quoteW6: '「无人能破此壁垒，反击之时已至。」',
      excludeGen: ['gen_start_shield'],
      w3: { id: 'evo_h02_w3', kind: 'exclusive', tier: 2, name: '盾势', shortTag: '盾势·Ⅱ', desc: '壁垒每场 2 次。', fx: { bashChargesBonus: 1 } },
      w6: [
        { id: 'evo_h02_w6', kind: 'exclusive', tier: 3, route: 'A', name: '盾山', shortTag: '盾山·Ⅲ', desc: '路线 A（囤盾）：Boss 不攻击的回合护盾不衰减，攒下的护盾都留到 Boss 出伤（出伤后清空）。', fx: { mods: { '护盾保留': 1 } } },
        { id: 'evo_h02_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '回春', shortTag: '回春·Ⅲ', desc: '路线 B（续航）：Boss 出伤时，护盾挡下的伤害有 25% 回复为小队血量；壁垒每场次数 +1。', fx: { blockHealPct: 0.25, bashChargesBonus: 1 } }
      ]
    },
    hero_04: {
      quoteW3: '「会花钱，更要会让钱自己生钱。」',
      quoteW6: '「金币堆到这个份上，本身就是最锋利的武器。」',
      excludeGen: ['gen_wave_bounty'],
      w3: { id: 'evo_h04_w3', kind: 'exclusive', tier: 2, name: '金雨破阵', shortTag: '金雨·Ⅱ', desc: '金币雨也能按伤害削弱下一次蓄力斩。蓄力清空时，这一斩造成 0 伤害。', fx: { rainBreak: true } },
      w6: [
        { id: 'evo_h04_w6', kind: 'exclusive', tier: 3, route: 'A', name: '复利', shortTag: '复利·Ⅲ', desc: '路线 A：去掉利息上限。', fx: { noInterestCap: true } },
        { id: 'evo_h04_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '借贷', shortTag: '借贷·Ⅲ', desc: '路线 B：金币雨可以透支最多 10G（金币变成负数，从之后的赏金里扣回）。', fx: { rainDebt: 10 } }
      ]
    },
    hero_05: {
      quoteW3: '「人多反倒碍事，空出的位置就是我的杀域。」',
      quoteW6: '「一人成军，一剑双影。」',
      excludeGen: ['gen_full_squad_mult'],
      w3: [
        { id: 'evo_h05_w3', kind: 'exclusive', tier: 2, route: 'A', name: '孤狼', shortTag: '孤狼·Ⅱ', desc: '决定这局的用法 · 孤狼：琳恩补位时，每个空出战位让她 +50%。', fx: { lynnLonePct: 0.5 } },
        { id: 'evo_h05_w3b', kind: 'exclusive', tier: 2, route: 'B', name: '狼群', shortTag: '狼群·Ⅱ', desc: '决定这局的用法 · 狼群：琳恩补位时视为站在那个出战位上，吃该号位的站位强化和站位效果。', fx: { lynnPack: true } }
      ],
      w6ByBranch: {
        evo_h05_w3: { id: 'evo_h05_w6', kind: 'exclusive', tier: 3, route: 'A', name: '独行', shortTag: '独行·Ⅲ', desc: '孤狼加深：只派 1 名队员出战时，琳恩出手 3 次（原为 2 次）。', fx: { lynnSoloTriple: true } },
        evo_h05_w3b: { id: 'evo_h05_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '头狼', shortTag: '头狼·Ⅲ', desc: '狼群加深：琳恩补位出手后，相邻的队员各再出手 1 次。', fx: { lynnPackRetrig: true } }
      }
    },
    hero_06: {
      quoteW3: '「听好节拍——第二声回响会比第一声更响。」',
      quoteW6: '「尾音落下，全阵共鸣，三重奏鸣！」',
      excludeGen: [],
      w3: { id: 'evo_h06_w3', kind: 'exclusive', tier: 2, name: '定音', shortTag: '定音·Ⅱ', desc: '每回合自己指定回声位：出手前点按钮，在 1 号位和 2 号位之间切换。', fx: { echoPick: true } },
      w6: [
        { id: 'evo_h06_w6', kind: 'exclusive', tier: 3, route: 'A', name: '全员回响', shortTag: '回响·Ⅲ', desc: '路线 A：3 号位每次出手后（不只第一次），回声位都再出手 1 次。', fx: { echoAll: true } },
        { id: 'evo_h06_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '三重奏', shortTag: '三重奏·Ⅲ', desc: '路线 B：回声出手时，另一个前排位也同步再出手 1 次。', fx: { echoTrio: true } }
      ]
    },
    hero_07: {
      quoteW3: '「毒雾已渗入骨髓，它再也甩不掉了。」',
      quoteW6: '「听见了吗？那是毒素同时引爆的声音。」',
      excludeGen: [],
      w3: { id: 'evo_h07_w3', kind: 'exclusive', tier: 2, name: '毒根', shortTag: '毒根·Ⅱ', desc: '回合末 Boss 剧毒不低于 10 层。', fx: { poisonFloor: 10 } },
      w6: [
        { id: 'evo_h07_w6', kind: 'exclusive', tier: 3, route: 'A', name: '蔓延', shortTag: '蔓延·Ⅲ', desc: '路线 A：首领战胜利时，Boss 剩余剧毒的 50% 带到下一场开局。', fx: { poisonCarry: 0.5 } },
        { id: 'evo_h07_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '淬炼', shortTag: '淬炼·Ⅲ', desc: '路线 B：每次回合末剧毒结算，全队本场 + 结算伤害 3% 的攻击。', fx: { poisonTemper: 0.03 } }
      ]
    },
    hero_03: {
      quoteW3: '「好牌不是等来的，是亲手洗出来的。」',
      quoteW6: '「每一次换牌，都在为致命一击蓄力。」',
      excludeGen: ['gen_extra_discard'],
      w3: { id: 'evo_h03_w3', kind: 'exclusive', tier: 2, name: '挑牌', shortTag: '挑牌·Ⅱ', desc: '换牌补抽后，若抽牌堆还有牌，多摸 1 张，再从新牌中选 1 张放进离场区。', fx: { pickDraw: true } },
      w6: [
        { id: 'evo_h03_w6', kind: 'exclusive', tier: 3, route: 'A', name: '千术', shortTag: '千术·Ⅲ', desc: '路线 A：每场额外获得 99 次换牌。', fx: { extraDiscards: 99 } },
        { id: 'evo_h03_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '满堂彩', shortTag: '满堂彩·Ⅲ', desc: '路线 B：每回合首次触发洗牌高潮时，本回合换掉和挑牌移除的队员再触发 1 次被弃效果。', fx: { climaxReplay: true } }
      ]
    },
    hero_08: {
      quoteW3: '「普通武器已经不够用了，把符文刻深一点。」',
      quoteW6: '「铭文彼此呼应之时，战局便已注定。」',
      excludeGen: ['gen3_engrave'],
      w3: { id: 'evo_h08_w3', kind: 'exclusive', tier: 2, name: '博纹', shortTag: '博纹·Ⅱ', desc: '铭文匣多 1 个选项。', fx: { bonusInscripOption: 1 } }, // 2026-12-09：双刻并入基础刻位（reports/2026-12-08-hero-weak-check.md）
      w6: [
        { id: 'evo_h08_w6', kind: 'exclusive', tier: 3, route: 'A', name: '神装', shortTag: '神装·Ⅲ', desc: '路线 A：铁壁、淬毒、凝霜纹的盾、毒、冰量及破绽、幸运、血刃纹的增伤 ×1.5。', fx: { mods: { '铭文增幅': 1 } } },
        { id: 'evo_h08_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '阵纹', shortTag: '阵纹·Ⅲ', desc: '路线 B：三个出战位都刻了铭文时，全队 +40%。', fx: { fullEngravePct: 0.4 } }
      ]
    },
    hero_09: {
      quoteW3: '「秘宝越多，整支小队的星辉就越炽盛。」',
      quoteW6: '「第七格秘匣已启，尽情收纳星界之力吧。」',
      excludeGen: [],
      w3: { id: 'evo_h09_w3', kind: 'exclusive', tier: 2, name: '鉴宝', shortTag: '鉴宝·Ⅱ', desc: '轮值的秘宝效果 ×3（原为翻倍）。', fx: { rotationK: 3 } },
      w6: [
        { id: 'evo_h09_w6', kind: 'exclusive', tier: 3, route: 'A', name: '典藏', shortTag: '典藏·Ⅲ', desc: '路线 A：商店里可以买到已经拥有的秘宝（仿品，效果叠加）；秘宝槽 +1。', fx: { allowDupRelics: true, extraRelicSlots: 1 } },
        { id: 'evo_h09_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '双轮值', shortTag: '双轮值·Ⅲ', desc: '路线 B：轮值同时作用于选中秘宝和它右边的一件。', fx: { rotationPair: true } }
      ]
    },
    hero_10: {
      quoteW3: '「契约已立，代价由你来付。」',
      quoteW6: '「深渊在凝视你——要回应它，还是赎回自己？」',
      excludeGen: [],
      contracts: true
    },
    hero_11: {
      quoteW3: '「血还没流干，刀就不会停。」',
      quoteW6: '「红伞之下，只剩最后一滴血——也足够了。」',
      excludeGen: ['gen_max_hp_heal'],
      w3: { id: 'evo_h11_w3', kind: 'exclusive', tier: 2, name: '残血再动', shortTag: '残血·Ⅱ', desc: '小队血量 ≤ 30% 时，每回合第一位出手的队员再出手 1 次。', fx: { bloodLowExtraAct: 0.3 } },
      w6: [
        { id: 'evo_h11_w6', kind: 'exclusive', tier: 3, route: 'A', name: '刀尖起舞', shortTag: '起舞·Ⅲ', desc: '路线 A：每场第一次致命伤锁 1 血；小队处于 1 血时，全队伤害 ×2。', fx: { bloodLock: true, oneHpMult: 2 } },
        { id: 'evo_h11_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '血盾', shortTag: '血盾·Ⅲ', desc: '路线 B（续航）：自扣血时，同时获得等量护盾。', fx: { bloodShield: true } }
      ]
    },
    hero_12: {
      quoteW3: '「骰子还在转，命运就还没写完。」',
      quoteW6: '「这一把，我全押。」',
      excludeGen: [],
      w3: { id: 'evo_h12_w3', kind: 'exclusive', tier: 2, name: '天降鸿运', shortTag: '鸿运·Ⅱ', desc: '厄运必中的那一次，那次出手 +100%。', fx: { forcedWinPct: 1.0 } },
      w6: [
        { id: 'evo_h12_w6', kind: 'exclusive', tier: 3, route: 'A', name: '豪赌', shortTag: '豪赌·Ⅲ', desc: '路线 A：厄运满 2 层就必中。', fx: { mods: { '厄运阈值': -1 } } },
        { id: 'evo_h12_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '天命所归', shortTag: '运势·Ⅲ', desc: '路线 B：运势最高的那一名队员（运势 ≥ 4），本回合多出手 1 次。', fx: { fortuneTopExtra: true } }
      ]
    }
  };

  // 卡米拉的契约（docs/设计-英雄重写.md 4.10）：S/SSS 秘宝 + 一份整局有效的代价
  const CONTRACT_COSTS = [
    { id: 'c_hand',    text: '手牌上限 −1',              fx: { handLimitBonus: -1 } },
    { id: 'c_bossatk', text: 'Boss 伤害 +15%',           fx: { bossDmgPct: 0.15 } },
    { id: 'c_curse',   text: '每场开局塞 1 张诅咒牌进抽牌堆', fx: { curseCards: 1 } },
    { id: 'c_discard', text: '每场换牌次数 −1',           fx: { extraDiscards: -1 } },
    { id: 'c_hp',      text: '小队血量上限 −20',          fx: { maxHpBonus: -20 } },
    { id: 'c_bounty',  text: '每场胜利赏金 −1G',          fx: { rewardDeltaBonus: -1 } }
  ];
  function rollContractOptions(run, n) {
    const D = window.MT && window.MT.V14_DATA;
    if (!D || !D.getActiveRelics) return [];
    const owned = new Set(((run && run.relics) || []).map((r) => r.id || r.tplId));
    const pool = D.getActiveRelics((run && run.activeThemes) || []).filter((r) => (r.tier === 'S' || r.tier === 'SSS') && !owned.has(r.id) && !r.requiresCat);
    const shuffledPool = RNG().shuffle(pool);
    const shuffledCosts = RNG().shuffle(CONTRACT_COSTS);
    const out = [];
    const count = Math.min(n, shuffledPool.length, shuffledCosts.length);
    for (let i = 0; i < count; i++) {
      const r = shuffledPool[i];
      const c = shuffledCosts[i];
      out.push({ id: `contract_${r.id}_${c.id}_${Date.now() % 100000}_${out.length}`, kind: 'contract', tier: 2, name: `契约 · ${r.shortName || r.name}`, shortTag: '契约',
        desc: `获得 ${r.tier} 秘宝【${r.shortName || r.name}】：${r.desc || r.short || ''}<br>代价：${c.text}（整局有效）。`, fx: { ...c.fx, grantRelicId: r.id, contractCost: c.id } });
    }
    return out;
  }
  const CONTRACT_DECLINE = { id: 'contract_decline', kind: 'contract', tier: 2, name: '拒绝', shortTag: '拒绝', desc: '这次不签约。', fx: {} };
  const CONTRACT_FINALE = [
    { id: 'evo_h10_abyss', kind: 'exclusive', tier: 3, route: 'A', name: '深渊', shortTag: '深渊·Ⅲ', desc: '每背着一份契约代价，全队 +15%。', fx: { abyssPct: 0.15 } },
    { id: 'evo_h10_atone', kind: 'exclusive', tier: 3, route: 'B', name: '赎罪', shortTag: '赎罪·Ⅲ', desc: '解除已签契约的代价，保留秘宝，每份 +6G。新签契约仍有代价。', fx: { atonement: true } }
  ];

  // 这一章首领战打完后要不要进化：返回 2（Ⅱ 阶）/ 3（Ⅲ 阶）/ 0
  function heroEvoStageAfter(heroId, clearedWave) {
    const cfg = HERO_EVOLUTIONS[heroId];
    if (cfg && cfg.contracts) return clearedWave === HERO_EVO_AFTER_WAVE[3] ? 3 : (clearedWave >= 1 && clearedWave <= 7 ? 2 : 0);
    return clearedWave === HERO_EVO_AFTER_WAVE[2] ? 2 : clearedWave === HERO_EVO_AFTER_WAVE[3] ? 3 : 0;
  }

  const GENERAL_EVOLUTIONS = [
    // 体系重做：Ⅱ 阶通用进化 = 一条主循环规则、只做一件事（docs/设计-第二层与通用进化.md 4.3）；Ⅲ 阶通用改接第 2 层（阶段 5）
    { id: 'gen_hand_plus1',      kind: 'general', name: '广袖', shortTag: '广袖', desc: '手牌上限 +1。', fx: { handLimitBonus: 1 } },
    { id: 'gen_extra_discard',   kind: 'general', name: '神速', shortTag: '神速', desc: '每场换牌次数 +1。', fx: { extraDiscards: 1 } },
    { id: 'gen_all_slots_lv1',   kind: 'general', name: '全阵', shortTag: '全阵', desc: '2 号与 3 号战位立刻各 +1 级。', fx: { immediateSlotsUp: { slot2: 1, slot3: 1 } } },
    { id: 'gen_full_squad_mult', kind: 'general', name: '三军齐发', shortTag: '齐发', desc: '派满 3 名队员出战时，全队 +30%。', fx: { fullSquadPct: 0.3 } },
    { id: 'gen_few_squad',       kind: 'general', name: '孤军', shortTag: '孤军', desc: '只派 1–2 名队员出战时，全队 +30%。', fx: { fewSquadPct: 0.3 } },
    { id: 'gen_start_shield',    kind: 'general', name: '铁壁', shortTag: '铁壁', desc: '上场队员守值各 +4（纯防御）。', fx: { defPerUnit: 4 } },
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
    { id: 'gen3_destiny',  kind: 'general', tier3: true, cat: '判定',    name: '天命', shortTag: '天命', desc: '抛币正面概率翻倍，最高 90%。掷骰两次，取较高点数。', fx: { mods: { '概率翻倍': 1 } } },
    { id: 'gen3_chain',    kind: 'general', tier3: true, cat: '额外出手', name: '连环', shortTag: '连环', desc: '每回合首次额外出手之后，再追加 1 次同样的额外出手。', fx: { mods: { '连环': 1 } } },
    { id: 'gen3_engrave',  kind: 'general', tier3: true, cat: '铭文',    name: '刻骨', shortTag: '刻骨', desc: '铁壁、淬毒、凝霜纹的盾、毒、冰量及破绽、幸运、血刃纹的增伤 ×1.5。', fx: { mods: { '铭文增幅': 1 } } }
  ];
  // 同一类别的第 2 层秘宝已经拿了，就不再给同效果的进化（第 2 层不叠第二次）
  const LAYER2_RELIC_OF = { '开打时': 'r_l2_chime', '被弃时': 'r_disc_double', '回合末': 'r_l2_night', '退场时': 'r_l2_requiem', 'Boss负面': 'r_l2_deepchill',
    '护盾': 'r_l2_bulwark', '自扣血': 'r_l2_bloodoath', '判定': 'r_l2_destiny', '额外出手': 'r_l2_chain', '铭文': 'r_l2_engrave' };

  function pickLayer2General(run, picked, excluded = new Set()) {
    const D = window.MT && window.MT.V14_DATA;
    if (!run || !D || !D.countCategory) return null;
    const ownedRelics = new Set((run.relics || []).map((r) => r && (r.id || r.tplId)));
    const usable = LAYER2_EVOLUTIONS.filter((g) => !picked.has(g.id) && !excluded.has(g.id) && !ownedRelics.has(LAYER2_RELIC_OF[g.cat])
      && D.countCategory(g.cat, run.roster || [], run.relics || []) >= 2);
    return RNG().pickOne(usable);
  }

  function pickHeroEvolutionOptions(heroId, stage, pickedIds = [], run = null) {
    const cfg = HERO_EVOLUTIONS[heroId] || HERO_EVOLUTIONS.hero_01;
    const picked = new Set(pickedIds || []);
    // 卡米拉：契约就是成长
    if (cfg.contracts) {
      if (stage === 3) return { stage, quote: cfg.quoteW6, badge: '深渊抉择', options: CONTRACT_FINALE.slice() };
      const isStart = !run || !(run.chaptersCleared > 0);
      const offers = rollContractOptions(run, isStart ? 3 : 2);
      return { stage, quote: cfg.quoteW3, badge: isStart ? '开局契约 · 三选一' : '首领战后 · 再签一份契约', options: isStart ? offers : [...offers, CONTRACT_DECLINE] };
    }
    let exclusive = stage === 2 ? cfg.w3 : cfg.w6;
    if (stage !== 2 && cfg.w6ByBranch) {
      const branch = Object.keys(cfg.w6ByBranch).find((k) => picked.has(k));
      exclusive = branch ? cfg.w6ByBranch[branch] : Object.values(cfg.w6ByBranch);
    }
    const exclusives = (Array.isArray(exclusive) ? exclusive : [exclusive]).filter(Boolean);
    const excluded = new Set(cfg.excludeGen || []);
    let candidates = GENERAL_EVOLUTIONS.filter((g) => !picked.has(g.id) && !excluded.has(g.id));
    if (candidates.length < 2) candidates = GENERAL_EVOLUTIONS.filter((g) => !picked.has(g.id));
    const pool = candidates.slice();
    const generals = [];
    const nGen = Math.max(1, 3 - exclusives.length);
    // Ⅲ 阶：一个通用位换成第 2 层（抽不到用得上的，就退回 Ⅱ 阶通用；同时遵守主将 excludeGen 排重）
    if (stage !== 2) { const l2 = pickLayer2General(run, picked, excluded); if (l2) generals.push(l2); }
    if (generals.length < nGen && pool.length > 0) {
      generals.push(...RNG().shuffle(pool).slice(0, nGen - generals.length));
    }
    return {
      stage,
      quote: stage === 2 ? cfg.quoteW3 : cfg.quoteW6,
      options: [...exclusives, ...generals]
    };
  }

  // 进化选完后的一次性效果（主游戏和模拟器共用）。返回要提示的文字
  // 确认框和结算共用同一笔出售，等价时依次取最左侧的一件。
  function contractSale(run) {
    if (!run.relics?.length || run.relics.length < (run.maxRelicSlots || 5)) return null;
    const relic = run.relics.reduce((a,b) => (b.cost || 0) < (a.cost || 0) ? b : a);
    return { relic, gold: Math.max(2, Math.floor((relic.cost || 0) / 2)) };
  }

  function applyEvolutionGrants(run, chosen, D) {
    const msgs = [];
    const f = (chosen && chosen.fx) || {};
    if (f.immediateSlotsUp) {
      const sl = run.slotLevels || { slot1: 1, slot2: 1, slot3: 1, hand: 1 };
      for (const [k, n] of Object.entries(f.immediateSlotsUp)) sl[k] = (sl[k] || 1) + n;
      run.slotLevels = sl;
    }
    if (f.immediateHeal) run.squadHp = Math.min(run.squadMaxHp || 100, (run.squadHp || run.squadMaxHp || 100) + f.immediateHeal);
    if (f.grantRelicId) {
      const tpl = (D.RELICS || []).find((r) => r.id === f.grantRelicId);
      if (tpl) {
        const sale = contractSale(run);
        if (sale) {
          run.relics.splice(run.relics.indexOf(sale.relic),1);
          run.gold = (run.gold || 0) + sale.gold;
          msgs.push(`已出售【${sale.relic.shortName || sale.relic.name}】+${sale.gold}G`);
        }
        run.relics.push(D.makeRelicInstance(tpl));
        msgs.push(`契约生效：获得【${tpl.shortName || tpl.name}】`);
      }
    }
    if (f.atonement) {
      const n = (run.heroEvolutions || []).filter((e) => e && e.kind === 'contract' && e.fx && e.fx.contractCost).length;
      if (n > 0) { run.gold += n * 6; msgs.push(`赎罪：解除 ${n} 份代价，+${n * 6}G`); }
    }
    return msgs;
  }

  function buildEffectiveHero(baseHero, evolutions = []) {
    const h = { ...baseHero };
    const evos = Array.isArray(evolutions) ? evolutions : [];
    // 英雄自带的被动效果（baseFx）与进化效果走同一套字段
    const fx = { ...(baseHero.baseFx || {}) };
    // 赎罪只解除当时已签的契约。按进化顺序重建，旧存档和后来新签的契约同样适用。
    const atoneAt = evos.findIndex(e => e?.fx?.atonement);
    for (const [index,evo] of evos.entries()) {
      if (index < atoneAt && evo?.kind === 'contract') continue;
      const f = (evo && evo.fx) || {};
      if (f.extraDrawPerPlay) fx.extraDrawPerPlay = (fx.extraDrawPerPlay || 0) + f.extraDrawPerPlay;
      if (f.handLimitBonus) fx.handLimitBonus = (fx.handLimitBonus || 0) + f.handLimitBonus;
      if (f.extraStartShield) h.startShield = (h.startShield || 0) + f.extraStartShield;
      if (f.defPerUnit) h.defPerUnit = (h.defPerUnit || 0) + f.defPerUnit;
      if (f.rewardDeltaBonus) h.rewardDelta = (h.rewardDelta || 0) + f.rewardDeltaBonus;
      if (f.extraDiscards) h.extraDiscards = (h.extraDiscards || 0) + f.extraDiscards;
      if (f.poisonFloor) fx.poisonFloor = Math.max(fx.poisonFloor || 0, f.poisonFloor);
      if (f.extraRelicSlots) h.extraRelicSlots = (h.extraRelicSlots || 0) + f.extraRelicSlots;
      if (f.maxHpBonus) h.maxHpBonus = (h.maxHpBonus || 0) + f.maxHpBonus;
      if (f.fullSquadPct) fx.fullSquadPct = (fx.fullSquadPct || 0) + f.fullSquadPct;
      if (f.fewSquadPct) fx.fewSquadPct = (fx.fewSquadPct || 0) + f.fewSquadPct;
      if (f.startBossVuln) { fx.startBossVuln = true; fx.bossVulnRounds = Math.max(fx.bossVulnRounds || 1, f.bossVulnRounds || 1); }
      // 露西娅·剑舞连段的进化
      if (f.bladePctOverride) fx.bladePct = Math.max(fx.bladePct || 0, f.bladePctOverride);
      if (f.bladeEscStepOverride) fx.bladeEscStep = Math.max(fx.bladeEscStep || 0, f.bladeEscStepOverride);
      if (f.bladeEveryOverride) fx.bladeEvery = Math.min(fx.bladeEvery || 3, f.bladeEveryOverride);
      if (f.bladeHandEnd) fx.bladeHandEnd = true;
      // 体系重做第二版英雄
      for (const k of ['bashChargeDouble', 'bashHalf', 'bashKeep', 'rainBreak', 'noInterestCap', 'lynnPack', 'lynnSoloTriple', 'lynnPackRetrig', 'echoPick', 'echoAll', 'echoTrio',
        'pickDraw', 'climaxReplay', 'rotationPair', 'allowDupRelics', 'bloodLock', 'bloodShield', 'fortuneTopExtra', 'bladeIgnoreArmor']) if (f[k]) fx[k] = true;
      for (const k of ['bashChargesBonus', 'lynnLonePct', 'rainDebt', 'slotEngraveBonus', 'bonusInscripOption', 'fullEngravePct', 'poisonCarry', 'poisonTemper', 'bloodLowExtraAct', 'forcedWinPct', 'abyssPct', 'curseCards', 'bossDmgPct', 'blockHealPct']) {
        if (f[k]) fx[k] = (fx[k] || 0) + f[k];
      }
      if (f.rotationK) fx.rotationK = Math.max(fx.rotationK || 2, f.rotationK);
      if (f.oneHpMult) fx.oneHpMult = Math.max(fx.oneHpMult || 1, f.oneHpMult);
      if (f.atonement) fx.atonement = true;
      // Ⅲ 阶通用（第 2 层）：修正键并入 evoFx.mods，由 queryMod 读取
      if (f.mods) { fx.mods = { ...(fx.mods || {}) }; for (const [k, v] of Object.entries(f.mods)) fx.mods[k] = (fx.mods[k] || 0) + v; }
    }
    if (fx.abyssPct) {
      const n = fx.atonement ? 0 : evos.filter((e) => e && e.kind === 'contract' && e.fx && e.fx.contractCost).length;
      fx.teamDmgPctAdd = (fx.teamDmgPctAdd || 0) + n * fx.abyssPct;
    }
    if (fx.noInterestCap) h.maxInterest = 99;
    // 契约秘宝：只有开局那份自带一格秘宝槽；之后签的契约秘宝占普通槽（2026-12-07：原来每份都送一格，
    // 卡米拉整局能多拿 6–7 件 S/SSS，进阶 5 通关率 36–38%，远超其他主将。改成和商店秘宝争槽位，签约变成取舍）
    h.extraRelicSlots = (h.extraRelicSlots || 0) + (evos.some((e) => e && e.kind === 'contract' && e.fx && e.fx.grantRelicId) ? 1 : 0);
    // 主动技能每场次数
    if (fx.skill === 'shieldBash') fx.bashCharges = (fx.bashCharges || 1) + (fx.bashChargesBonus || 0);
    if (fx.slotEngrave) fx.slotEngrave += (fx.slotEngraveBonus || 0);
    h.evoTier = evos.some(e => e?.tier === 3 && e.kind !== 'contract') ? 3 : 1 + evos.filter(e => e && e.kind !== 'contract').length;
    h.evoFx = fx;
    h.evoList = evos;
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
    CONTRACT_COSTS,
    contractSale,
    heroEvoStageAfter,
    applyEvolutionGrants,
    HERO_EVO_AFTER_WAVE,
    pickHeroEvolutionOptions,
    buildEffectiveHero,
    manager: new MetaManager(),
    ECONOMY
  };
})();
