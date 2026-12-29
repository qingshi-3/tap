// v14.2 Meta Progression: Orbs + Shards (10->1), 10 Neutral Heroes, 6 Live Theme Packs (3 Free + 3 Unlockable),
// Achievements, Active-Run Resume Snapshot, and TapTap Cloud Save Sync.
(function (localStorage) {
  window.MT = window.MT || {};
  const RNG = () => window.MT.V14_RNG;

  const STORAGE_KEY = 'mt_v14_2_meta_v1';
  const BACKUP_KEY = STORAGE_KEY + '_backup';
  const LEGACY_KEY = 'mt_v14_1_meta_v1';
  const RETRY_KEY = STORAGE_KEY + '_reward_retry';
  // Local change detector only. Never copy the save or an account ID into a retry.
  function retryStamp(raw) {
    let a = 0, b = 1;
    for (let i = 0; i < raw.length; i++) {
      a = (Math.imul(a, 31) + raw.charCodeAt(i)) | 0;
      b = Math.imul(b ^ raw.charCodeAt(i), 16777619);
    }
    return [raw.length,a,b].join('.');
  }
  function retryOwner() {
    const value = localStorage.getItem('mt_honor_owner_v1');
    if (!value) return '';
    const id = JSON.parse(value)?.openid;
    if (typeof id !== 'string' || !id) throw Error('Invalid account marker');
    return retryStamp(id);
  }
  function choiceOwner() {
    const owner = retryOwner();
    const earned = localStorage.getItem('mt_achievement_sync_v1');
    if (earned == null) return owner;
    const other = JSON.parse(earned)?.owner;
    if (typeof other !== 'string' || !other || (owner && retryStamp(other) !== owner))
      throw Error('Invalid save owner');
    return retryStamp(other);
  }
  const CHECKIN_REPAIR = Symbol('local check-in repair');
  const CLOUD_RECOVERY = Symbol('verified cloud recovery');
  // Choice backups are independent from the rolling primary/backup pair.
  // Reuse a matching entry, never evict another entry to make space.
  const CHOICE_PREFIX = STORAGE_KEY + '_choice_';
  const SELECTED_KEY = STORAGE_KEY + '_selected';
  // Independently retain evidence of a choice. Loss of the primary and selection
  // marker together must not turn an old unrelated backup into a legacy save.
  const HAS_CHOICE_KEY = STORAGE_KEY + '_has_choice';
  const previews = new WeakMap();
  function archiveChoice(owner,side,raw) {
    const value = JSON.stringify({version:1,owner,side,raw});
    const key = CHOICE_PREFIX + retryStamp(value);
    const previous = localStorage.getItem(key);
    if (previous === null) localStorage.setItem(key,value);
    if (localStorage.getItem(key) !== value) throw Error('Unverified save backup');
    return {stamp:retryStamp(value), verify:()=>localStorage.getItem(key) === value};
  }

  // The rolling backup predates a choice until a regular save rotates it.
  // Keep an independent reference to the chosen archive, then trust only
  // verified rotations from that branch. Never fall through to the legacy key.
  function selectedBackup(marker, backup) {
    const {version,owner,side,stamp,pending} = JSON.parse(marker);
    if (version !== 1 || pending || typeof owner !== 'string' || (owner && choiceOwner() !== owner))
      throw Error('Unconfirmed backup owner or choice');
    if (side === 'rolling') {
      if (backup == null || retryStamp(backup) !== stamp) throw Error('Unverified rotation');
      return backup;
    }
    if (side !== 'local' && side !== 'cloud') throw Error('Invalid choice');
    const entry = localStorage.getItem(CHOICE_PREFIX + stamp);
    if (!entry || retryStamp(entry) !== stamp) throw Error('Missing choice archive');
    const archived = JSON.parse(entry);
    if (archived.version !== 1 || archived.owner !== owner || archived.side !== side ||
        typeof archived.raw !== 'string') throw Error('Invalid archive');
    return side === 'local' ? archived.raw : JSON.stringify(JSON.parse(archived.raw).meta);
  }

  function selectionMarker(owner,side,stamp,pending=false) {
    // Reserve space for committing an interrupted marker and later rotations.
    return JSON.stringify({version:1,owner,side,stamp,pending}).padEnd(160);
  }

  // Restrict telemetry to enumerated outcomes. Never forward storage errors or save data.
  function saveEvent(stage, result, reason, err) {
    try {
      const code = Number.isSafeInteger(err?.code) ? err.code : 0;
      window.MT.health?.('save', stage, result, reason, {code});
    } catch (_) { /* Diagnostics must never interrupt a write or recovery. */ }
  }

  function badHonor(data) {
    const records=window.MT.HonorRecords;
    return data?.honorRecords!=null && records?.readable && !records.readable(data.honorRecords);
  }

  function newerFormat(data) {
    return data?.schemaVersion > 3 || data?.achievementCatalog > 1 || data?.honorRecords?.version > 1;
  }

  const HEROES_META = [
    { id: 'hero_01', code: '01', codename: 'CRIMSON BLADE', group: '主力主将', accent: '#ffd966', accent2: '#ff5c8a', uiAccent: '#b8323f', portrait: './assets/heroes/hero_01.webp?v=252', cutout: './assets/heroes/cutout/hero_01.webp?v=278', slicePos: '50% 20%', artScale: 0.98, artY: -30, avatarPos: '50% 22%', title: '绯红之刃', name: '露西娅', cost: 0,  unitId: 'f1_spellbladeadept', skillType: '被动', skillName: '剑舞连段', desc: '队员每次出手将实际伤害的 30% 存为剑势。每 3 次出手消耗剑势追斩 1 刀，飞刀、追斩不算。每手首刀伤害为剑势的 1 倍，之后每刀多 0.5 倍。', baseFx: { bladeDance: true, bladePct: 0.3, bladeEvery: 3, bladeEscStep: 0.5 } },
    { id: 'hero_02', code: '02', codename: 'AEGIS MAIDEN',  group: '主力主将', coreTheme: 'frost', accent: '#6be5ff', accent2: '#3a88ff', uiAccent: '#5fb6d6', portrait: './assets/heroes/hero_02.webp?v=263', cutout: './assets/heroes/cutout/hero_02.webp?v=281', slicePos: '50% 22%', artScale: 0.99, artY: -34, avatarPos: '50% 22%', title: '霜晶壁垒', name: '克莱尔', cost: 0,  unlockMilestone: { ascLv: 1, label: '通关进阶 1 免费解锁', shortLabel: '阶1' }, unitId: 'f1_3rdgeneral',      skillType: '主动', skillName: '壁垒', desc: '出伤回合结束时清空护盾，即使敌人跳过行动或伤害为 0。其余回合保留 50% 余盾（含破绽反击后）。【壁垒】每场 1 次，出手前发动，本回合上阵队员守值翻倍。', baseFx: { mods: { '护盾保留': 0.5 }, skill: 'shieldBash', bashCharges: 1 } },
    { id: 'hero_05', code: '04', codename: 'LONE ECLIPSE',  group: '主力主将', accent: '#ff7a52', accent2: '#ffd24c', uiAccent: '#d0782a', portrait: './assets/heroes/hero_05.webp?v=252', cutout: './assets/heroes/cutout/hero_05.webp?v=278', slicePos: '52% 20%', artScale: 0.98, artY: -18, avatarPos: '55% 26%', title: '孤狼日蚀', name: '琳恩',   cost: 0,  unlockMilestone: { ascLv: 3, label: '通关进阶 3 免费解锁', shortLabel: '阶3' }, unitId: 'f5_rancour',         skillType: '被动', skillName: '补位', desc: '每个空出战位，由琳恩本人从场下出手 1 次（攻击 40，每章 +24）。', baseFx: { lynn: true, lynnBase: 40, lynnPerWave: 24 } },
    { id: 'hero_04', code: '09', codename: 'GILDED QUEEN',  group: '主力主将', accent: '#f5b841', accent2: '#fff2a6', uiAccent: '#b07a3a', portrait: './assets/heroes/hero_04.webp?v=263', cutout: './assets/heroes/cutout/hero_04.webp?v=281', slicePos: '50% 22%', artScale: 0.99, artY: -36, avatarPos: '48% 24%', title: '鎏金女王', name: '维奥拉', cost: 30, unitId: 'f3_allomancer',      skillType: '主动', skillName: '金币雨', desc: '开局自带 8G，每场胜利赏金 +2G。【金币雨】每回合可选 4、8 或 12G，出击时按实付金币造成伤害，无视护盾。每金伤害随章节提升，至第八章封顶。商店投资可提高伤害，并强化本回合各阵位的首次普攻。', startGold: 8, rewardDelta: 2, baseFx: { skill: 'goldRain' } },
    { id: 'hero_06', code: '10', codename: 'ECHO DANCER',   group: '主力主将', accent: '#ff8c42', accent2: '#ff5286', uiAccent: '#c9577f', portrait: './assets/heroes/hero_06.jpg?v=260',  cutout: './assets/heroes/cutout/hero_06.webp?v=278', slicePos: '50% 20%', artScale: 0.96, artY: -8,  avatarPos: '36% 28%', title: '绯日舞者', name: '尤莉',   cost: 42, unitId: 'f2_grandmasterzendo',skillType: '被动', skillName: '回声', desc: '每回合 3 号位首次行动后，2 号位再出手 1 次。指定再动和追打不触发回声。', slot3TriggersSlot2: true },
    { id: 'hero_07', code: '05', codename: 'VENOM ROSE',    group: '主力主将', coreTheme: 'poison', accent: '#7ef28a', accent2: '#a855f0', uiAccent: '#7a4fc2', portrait: './assets/heroes/hero_07.jpg?v=262',  cutout: './assets/heroes/cutout/hero_07.webp?v=280', slicePos: '50% 24%', artScale: 0.99, artY: -44, avatarPos: '52% 24%', title: '暗夜蔷薇', name: '薇洛',   cost: 48, unitId: 'f4_blacksolus',      skillType: '主动', skillName: '催化', desc: '每场开局给敌人施加 8 层剧毒。每回合出手前可开启【催化】，每 15 点出手直伤转为 1 层剧毒，转毒不受负面翻倍影响，也不破熔甲、不灭魂灯。本回合末暂停毒伤结算。', startBossPoison: 8, baseFx: { skill: 'catalyze', catalyzeDiv: 15 } },
    { id: 'hero_03', code: '03', codename: 'PHANTOM DEAL',  group: '主力主将', coreTheme: 'discard', accent: '#4ef0c4', accent2: '#38a6e8', uiAccent: '#2f8a64', portrait: './assets/heroes/hero_03.webp?v=291', cutout: './assets/heroes/cutout/hero_03.webp?v=291', slicePos: '54% 16%', artScale: 0.96, artY: 6, avatarPos: '54% 21%', title: '诡影牌师', name: '莱拉',   cost: 52, unitId: 'f2_altgeneral',      skillType: '被动', skillName: '灵手', desc: '每场换牌次数 +2。换牌触发洗牌后，本回合每次出手加攻，数值为本回合换掉和挑牌移除的队员攻击总和的 25%。', extraDiscards: 2, baseFx: { climaxPct: 0.25 } },
    { id: 'hero_08', code: '06', codename: 'RUNE WEAVER',   group: '主力主将', accent: '#c97dff', accent2: '#ff7aa8', uiAccent: '#9b7fd4', portrait: './assets/heroes/hero_08.webp?v=285', cutout: './assets/heroes/cutout/hero_08.webp?v=285', slicePos: '50% 24%', artScale: 0.95, artY: -4,  avatarPos: '50% 26%', title: '星纹织者', name: '塞拉',   cost: 68, unitId: 'f3_grandmasternoshrak',skillType: '被动', skillName: '刻位', desc: '每个出战位可刻兵纹、魂印各 1 枚。队员同类槽空着时可借用部分效果，共鸣印可与其他魂印同用。刻位效果见预览。每次首领战胜利后，商店中 1 个卡包换为免费铭文三选一。', baseFx: { slotEngrave: 2, bossEngravePack: 1 } },
    { id: 'hero_09', code: '07', codename: 'VAULT KEEPER',  group: '主力主将', accent: '#ffe066', accent2: '#6be5ff', uiAccent: '#2f7fb8', portrait: './assets/heroes/hero_09.webp?v=263', cutout: './assets/heroes/cutout/hero_09.webp?v=281', slicePos: '50% 22%', artScale: 0.94, artY: 2,   avatarPos: '50% 24%', title: '星穹司库', name: '艾达',   cost: 90, unitId: 'f1_altgeneral',      skillType: '主动', skillName: '轮值', desc: '秘宝槽 +1。出手前可切换轮值秘宝，额外触发 1 次。每次追加的伤害倍率最高 ×2。成长只记一次，限次效果共用次数。', extraRelicSlots: 1, baseFx: { skill: 'rotation', rotationK: 2 } },
    { id: 'hero_10', code: '08', codename: 'ABYSS CROWN',   group: '主力主将', accent: '#ff5286', accent2: '#c97dff', uiAccent: '#8e2f5a', portrait: './assets/heroes/hero_10.webp?v=252', cutout: './assets/heroes/cutout/hero_10.webp?v=278', slicePos: '50% 20%', artScale: 0.99, artY: -30, avatarPos: '52% 24%', title: '深渊王冠', name: '卡米拉', cost: 100, unitId: 'f4_reaperninemoons', skillType: '契约', skillName: '深渊契约', desc: '开局从 3 件 S/SSS 秘宝中签 1 件，自带 1 格秘宝槽。第 1–4、6–7 章首领战后可再签或拒绝，再签占普通槽。每份契约附带代价。第 5 章后选深渊或赎罪，取代常规进化。', baseFx: { contracts: true } },
    { id: 'hero_12', code: 'E01', codename: 'SCARLET DICE', group: '绑定主将', coreTheme: 'dice', boundTheme: 'dice', bundledWithTheme: 'dice', accent: '#ff5e7e', accent2: '#ffd166', uiAccent: '#b8324c', portrait: './assets/heroes/exp_01_scarlet_dice_card.jpg?v=260', cutout: './assets/heroes/exp_01_scarlet_dice_card.jpg?v=260', slicePos: '50% 20%', artScale: 0.98, artY: -40, avatarPos: '50% 22%', title: '星骰千金', name: '洛蒂', cost: 0, unitId: 'neutral_mercgambitgirl', skillType: '主动', skillName: '星骰', desc: '【奇运专属·随奇运包解锁】每回合 1 次，出手前重掷手牌中最低的运势，至少 4 点且不会降低。本回合抛币或幸运纹首次出反面时，重掷 1 次。', baseFx: { skill: 'starDice' } },
    { id: 'hero_11', code: 'E11', codename: 'SPIDER LILY', group: '绑定主将', coreTheme: 'blood', boundTheme: 'blood', bundledWithTheme: 'blood', accent: '#ff5268', accent2: '#ff9671', uiAccent: '#b52b40', portrait: './assets/heroes/exp_11_spider_lily_card.jpg?v=260', cutout: './assets/heroes/exp_11_spider_lily_card.jpg?v=260', slicePos: '50% 18%', artScale: 0.95, artY: -2, avatarPos: '50% 20%', title: '彼岸红伞', name: '红叶', cost: 0, unitId: 'f2_onnabugeisha', skillType: '绑定', skillName: '燃血凝刃', desc: '【燃血专属·随燃血包解锁】队员技能或秘宝主动扣血时，扣血量 ×1.25，本次出手伤害 ×1.5。扣至指定血量时只提高伤害。', baseFx: { bloodMult: 1.5, bloodCostMult: 1.25 } }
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
    { id: 'frost',   name: '主题包 · 极寒', cost: 0,  live: true,  desc: '免费开放 · 叠加冰霜降攻，配合冰冻打出爆发' }, // 核心循环 v2：盾反删除后极寒改为免费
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
    { lv: 2, name: '进阶 2',   firstClearOrbs: 4,  hpMult: 1.25, dmgMult: 1.05, rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 0, desc: '敌方初始血量 +18%。第 4 章起逐步提高，末章血量 +25%、攻击 +5%。刷新起价 4G（首通赠 +4 宝珠）。' },
    { lv: 3, name: '进阶 3',   firstClearOrbs: 5,  hpMult: 1.40, dmgMult: 1.10, rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 0, desc: '敌方初始血量 +26%、攻击 +10%。第 4 章起血量逐步升至 +40%（首通赠 +5 宝珠，并免费解锁主将【琳恩】）。' },
    { lv: 4, name: '进阶 4',   firstClearOrbs: 6,  hpMult: 1.60, dmgMult: 1.15, rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 1, desc: '敌方初始血量 +32%、攻击 +10%。第 4 章起逐步提高，末章血量 +60%、攻击 +15%。每场开局加入 1 张不可净化的【厄咒】（首通赠 +6 宝珠）。' },
    { lv: 5, name: '进阶 5',   firstClearOrbs: 8,  hpMult: 1.90, dmgMult: 1.25, rerollCost: 4, handDelta: 0, discardDelta: 0, curseCards: 2, desc: '敌方初始血量 +35%、攻击 +15%。第 4 章起逐步提高，末章血量 +90%、攻击 +25%。每场开局加入 2 张不可净化的【厄咒】。终极挑战（首通赠 +8 宝珠）。' }
  ];

  // Match the original opening, then ramp to the tier cap by chapter eight.
  const openingHp = [1, 1.15, 1.18, 1.26, 1.32, 1.35];
  const openingDmg = [1, 1, 1, 1.10, 1.10, 1.15];
  function battleAscension(lv, chapter) {
    const cap = ASCENSIONS[lv] || ASCENSIONS[0];
    if (cap.lv < 2 || chapter >= 8) return cap;
    const t = Math.max(0, ((chapter || 1) - 3) / 5);
    const scale = (from, to) => +(from + (to - from) * t).toFixed(4);
    return { ...cap, hpMult: scale(openingHp[lv], cap.hpMult), dmgMult: scale(openingDmg[lv], cap.dmgMult) };
  }

  function todayKey() {
    const d = new Date();
    return `${d.getFullYear()}-${d.getMonth() + 1}-${d.getDate()}`;
  }

  // Comparable local dates, so a clock rollback cannot reopen a paid chest.
  function chestDay() {
    const d = new Date();
    return d.getFullYear()*10000 + (d.getMonth()+1)*100 + d.getDate();
  }
  const chestTiers = [10,15,20,25,30,35,40,45,50];
  const chestShards = tier => tier === 50 ? 50 : chestTiers.includes(tier) ? tier-5 : 0;

  // Compare receipts, not balances: a newer save may already have spent a reward.
  function rewardRegression(local, next) {
    const oldCount = local.totalAdsWatched === undefined ? 0 : local.totalAdsWatched;
    const newCount = next.totalAdsWatched === undefined ? 0 : next.totalAdsWatched;
    if (!Number.isSafeInteger(oldCount) || oldCount < 0 ||
        !Number.isSafeInteger(newCount) || newCount < oldCount) return 'ad_count';
    const chest = local.endlessChest, candidate = next.endlessChest;
    if (chest?.paid > 0 && (chest.day === candidate?.day || chest.day === chestDay()) &&
        (candidate?.day !== chest.day || candidate.tier !== chest.tier ||
          candidate.paid !== chest.paid)) return 'chest_receipt';
    const day = todayKey();
    const receipt = (data, date) => data.dailyDate === date
      ? (data.dailyCheckedIn ? {base:data.dailyCheckinBase,doubled:data.dailyCheckinDoubled} : null)
      : Array.isArray(data.checkinReceipts) && data.checkinReceipts.find(r => r?.date === date);
    const preserves = date => {
      const before = receipt(local,date), after = receipt(next,date);
      return !before || !!(after && (!before.doubled || after.doubled === true) &&
        (after.base || ECONOMY.CHECKIN_MIN) === (before.base || ECONOMY.CHECKIN_MIN));
    };
    if (!preserves(day) || (local.dailyDate && local.dailyDate !== day &&
        local.dailyDate === next.dailyDate && !preserves(local.dailyDate))) return 'checkin_receipt';
    return '';
  }
  const retainsRewards = (local,next) => !rewardRegression(local,next);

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

  // Meta loads before the map, story and battle scripts. Validate the persisted
  // map format directly, without regenerating a route or consuming any RNG.
  const mapStories = new Set(['sendoff','caravan','messenger','spring','ferryman',
    'mirror','forge','letters','pawn','twins','clinic']);
  function validExploration(run) {
    const {explore:m, encounterSeq:seq, wave, stage, phase, kings} = run;
    if (m?.version === 4) return !!window.MT.JourneyV4?.valid(run) && validCampaignEnd(run);
    if (m?.version === 3) return !!window.MT.JourneyRun?.valid(run,mapStories) && validCampaignEnd(run);
    const record = v => v && typeof v === 'object' && !Array.isArray(v);
    const acts = m?.version === 2, approach = acts && ['approach','support'].includes(stage);
    if (acts && (!Array.isArray(m.approaches) || m.approaches.length !== 8 ||
        !Array.isArray(m.trail) || m.trail.length !== wave-1-Number(stage==='outpost' && phase==='shop') ||
        !Array.isArray(m.supports) || m.supports.length !== 8 || !record(m.drafts) ||
        !Array.isArray(m.supportTrail) || m.supportTrail.length !== m.trail.length-Number(stage==='approach') ||
        Object.keys(m.drafts).some(k=>!(/^[2-8]$/.test(k)) || Number(k)>m.supportTrail.length+1) ||
        (approach && (wave < 2 || run.savedShop || run.savedPack)))) return false;
    if ((!acts && m?.version !== 1) || run.endless || run.isTutorial || seq?.expedition !== 1 ||
        !Number.isInteger(m.seed) || !record(m.resolved) || !record(m.flags) ||
        !Number.isInteger(wave) || wave < 1 || wave > 8 ||
        (!approach && !['outpost','boss'].includes(stage)) || !['shop','battle'].includes(phase) ||
        !Array.isArray(m.columns) || m.columns.length !== 8 ||
        !Array.isArray(m.chosen) || m.chosen[0] !== '1p' ||
        m.chosen.length !== (approach || (stage === 'outpost' && phase === 'shop') ? wave - 1 : wave)) return false;
    let previous;
    for (let i = 0; i < 8; i++) {
      const column = m.columns[i], next = m.columns[i+1], w = i+1;
      if (!Array.isArray(column) || !column.length || column.length > 3 ||
          (i < 7 && !Array.isArray(next))) return false;
      const ids = new Set();
      for (const node of column) {
        if (!record(node) || !['post','elite','camp','story'].includes(node.kind)) return false;
        const suffix = node.kind === 'post' ? 'p' : node.kind === 'elite' ? 'e' : 's';
        if (node.id !== w + suffix || ids.has(node.id) ||
            !Array.isArray(node.next)) return false;
        if (acts ? node.next.length !== 1 || node.next[0] !== w+'b'
          : (i < 7) !== (node.next.length > 0) ||
            node.next.some(id => typeof id !== 'string' || !next.some(n => n?.id === id))) return false;
        ids.add(node.id);
        if (node.kind === 'camp' ? !['rest','relief'].includes(node.event)
          : node.kind === 'story' ? !mapStories.has(node.event) : node.event != null) return false;
      }
      if (acts) {
        const leads = m.approaches[i], supports = m.supports[i];
        if (!Array.isArray(supports) || supports.length !== (i ? 3 : 0)) return false;
        for (const [j,n] of supports.entries()) {
          const via = j===1 ? [column[1]] : column.slice(j===0?0:1,j===0?2:3);
          if (!record(n) || n.id !== w+'u'+j ||
              !(j===1 ? ['bypass','skirmish'] : ['rescue','relay']).includes(n.kind) ||
              (n.kind==='bypass' ? n.foe!==null : typeof n.foe!=='string'||!n.foe.startsWith('o_')) ||
              !Array.isArray(n.next) || n.next.length !== via.length || n.next.some((id,k)=>id!==via[k]?.id)) return false;
        }
        if (!Array.isArray(leads) || leads.length !== (i ? 2 : 0) || column.length !== (i ? 3 : 1)) return false;
        for (const [j,lead] of leads.entries()) {
          if (!record(lead) || !['patrol','raid'].includes(lead.kind) ||
              lead.id !== w+(lead.kind==='raid'?'r':'a') || ids.has(lead.id) ||
              typeof lead.foe !== 'string' || !lead.foe.startsWith('o_') ||
              !Array.isArray(lead.next) || lead.next.length !== 2 ||
              lead.next.some((id,k)=>id!==supports[j+k].id)) return false;
          ids.add(lead.id);
        }
        if (i && i <= m.trail.length) {
          previous = leads.find(n=>n.id===m.trail[i-1]);
          if (!previous) return false;
          if (i <= m.supportTrail.length) {
            const node=supports.find(n=>n.id===m.supportTrail[i-1]);
            if (!node || !previous.next.includes(node.id) ||
                (node.kind==='bypass' && w===wave && stage==='support' && phase==='battle')) return false;
            const draft=m.drafts[w], canDraft=['rescue','relay'].includes(node.kind);
            if (draft ? !canDraft || draft.id!==node.kind || ![0,1,2].includes(draft.index) ||
                (w===wave && stage==='support' && phase==='battle')
              : canDraft && i<m.chosen.length) return false;
            previous=node;
          }
        }
      }
      const chosen = column.find(n => n.id === m.chosen[i]);
      if (i < m.chosen.length) {
        if (!chosen || (previous && !previous.next.includes(chosen.id)) ||
            seq.routeChoices[i] !== (chosen.kind === 'elite' ? 'elite' : 'post')) return false;
        previous = chosen;
      }
      const receipt = m.resolved[w];
      if (receipt != null) {
        if (!chosen?.event || receipt.id !== chosen.event || ![0,1,2].includes(receipt.index)) return false;
      } else if (chosen?.event && (w < wave || (stage === 'boss' && phase === 'battle'))) return false;
    }
    return validCampaignEnd(run);
  }

  function validCampaignEnd(run) {
    const {wave,stage,phase,kings}=run;
    const record=v=>v && typeof v==='object' && !Array.isArray(v);
    // A completed campaign without its challenge state would replay chapter 8
    // and grant the campaign payout a second time.
    if (kings == null) return run.chaptersCleared === wave - 1;
    const {index,lineup,locked} = kings;
    return wave === 8 && run.chaptersCleared === 8 && stage === 'boss' && phase === 'battle' &&
      Number.isInteger(index) && index >= 0 && index < 10 &&
      Array.isArray(lineup) && lineup.length === 10 &&
      lineup.every(b => typeof b?.id === 'string' && b.id && Number.isInteger(b.level) && b.level > 0 && b.level <= 20) &&
      new Set(lineup.map(b => b.id)).size === 10 &&
      Array.isArray(locked?.roster) && locked.roster.length > 0 && locked.roster.every(record) &&
      Array.isArray(locked.relics) && Array.isArray(locked.contracts) && Array.isArray(locked.heroEvolutions) &&
      Number.isFinite(locked.gold) && ['slot1','slot2','slot3','hand'].every(id =>
        Number.isInteger(locked.slotLevels?.[id]) && Array.isArray(locked.slotMods?.[id]));
  }

  // Reject malformed snapshots before they can replace the last readable save.
  function validMeta(data) {
    if (!data || typeof data !== 'object' || !Number.isFinite(data.orbs) ||
        !Array.isArray(data.unlockedHeroes)) return false;
    if (data.revision !== undefined && (!Number.isSafeInteger(data.revision) || data.revision < 0)) return false;
    if (data.shards !== undefined && !Number.isFinite(data.shards)) return false;
    for (const key of ['unlockedThemes', 'unlockedAchievements', 'clearedAscensions', 'seenTips', 'giftReceipts']) {
      if (data[key] !== undefined && !Array.isArray(data[key])) return false;
    }
    const run = data.activeRun;
    if (run?.encounterSeq?.expedition === 1 || run?.journey) {
      const seq=run.encounterSeq, j=run.journey;
      const record=v=>v && typeof v==='object' && !Array.isArray(v);
      const key=v=>Number.isInteger(v) && v>=0 && v<12;
      if (seq?.expedition!==1 || !Array.isArray(j?.choices) || !j.choices.length ||
          !j.choices.every(id=>typeof id==='string') || (j.starter!=null && !j.choices.includes(j.starter)) ||
          !record(j.rewards) || !record(j.receipts) || !Object.values(j.rewards).every(key) ||
          !Object.values(j.receipts).every(x=>key(x?.key) && key(x.elite)) ||
          !Array.isArray(seq.routeChoices) || seq.routeChoices[0]!=='post' ||
          !seq.routeChoices.every(v=>v==null || v==='post' || v==='elite') ||
          !Array.isArray(seq.elites) || seq.elites.length!==8 ||
          !Array.isArray(seq.outpost) || seq.outpost.length!==8 ||
          !Array.isArray(seq.boss) || seq.boss.length!==8) return false;
      for (let i=1;i<8;i++) {
        const id=seq.elites[i];
        if (!key(id) || Math.floor(id/4)!==(i<3?0:i<6?1:2)) return false;
      }
    }
    if ((run?.explore != null || run?.kings != null) && !validExploration(run)) return false;
    return run == null || (typeof run.hero?.id === 'string' && Array.isArray(run.roster) &&
      Number.isInteger(run.wave) && run.wave > 0);
  }

  function migrateSave(parsed) {
    // Saves from before the tutorial existed: players with progress skip it.
    if (parsed.tutorialDone === undefined) {
      const hasProgress = (parsed.playtimeSec || 0) > 120 || parsed.unlockedHeroes.length > 1
        || (parsed.clearedAscensions || []).length > 0 || Boolean(parsed.activeRun);
      parsed.tutorialDone = hasProgress;
      if (hasProgress) parsed.tutorialRewarded = true;
    }
    return MetaManager.prototype._sanitizePlayableHeroes({ ...defaultSave(), savedAt:0, ...parsed });
  }

  function resetDay(d,k) {
    // Remember recent check-in receipts across local date changes, including time-zone travel.
    // Older saves already contain today's receipt in the three daily fields.
    const receipts = Array.isArray(d.checkinReceipts) ? d.checkinReceipts : [];
    if (d.dailyCheckedIn) {
      receipts.unshift({ date: d.dailyDate, base: d.dailyCheckinBase, doubled: d.dailyCheckinDoubled });
    }
    const previous = receipts.find(r => r?.date === k);
    d.checkinReceipts = receipts.filter(r => r && r.date !== k).slice(0, 7);
    d.dailyDate = k;
    d.dailyCheckedIn = !!previous;
    d.dailyCheckinBase = previous?.base || 0;
    d.dailyCheckinDoubled = !!previous?.doubled;
    d.dailyFirstRunDone = false;
    d.dailyFreeThemeRerollUsed = false;
    d.dailyTrialHeroes = [];
    d.dailyAdTrials = 0;
  }

  // Compare two generations using the same deterministic migrations as load().
  // No writes, new timestamps or RNG draws while inspecting either side.
  function comparable(meta,otherMeta) {
    if (!validMeta(meta) || badHonor(meta) || newerFormat(meta)) return null;
    const data = migrateSave(JSON.parse(JSON.stringify(meta)));
    if (meta.activeRun && !data.activeRun) return null;
    window.MT.HonorRecords?.update(data,{type:'migrate'});
    const day = todayKey();
    if (data.dailyDate !== day) resetDay(data,day);
    if (!data.pendingThemeOrder.length && Array.isArray(otherMeta?.pendingThemeOrder)) {
      // A first load rolls a theme queue in memory before the next save.
      data.pendingThemeOrder = otherMeta.pendingThemeOrder.slice();
    }
    return data;
  }

  class MetaManager {
    constructor() {
      try { this._loadedOwner = choiceOwner(); } catch (_) {}
      this.data = this.load();
      if (this._fresh && window.MT.AchievementRecords) this.data.achievementCatalog = 1;
      if (this._lastGood && !this.saveWarning) {
        try {
          const saved = localStorage.getItem(RETRY_KEY);
          if (saved) {
            const r = JSON.parse(saved);
            const stamp = retryStamp(this._lastGood);
            if ((r?.stamp === stamp || r?.nextStamp === stamp) && typeof r.owner === 'string') {
              this._retry = { data:this.data, owner:r.owner, saved, daily:r.daily, chest:r.chest };
              if (!r.owner && this._loadedOwner) this.onFirstOwnerBound();
            }
          }
        } catch (_) { /* A damaged optional receipt must not affect the main save. */ }
      }
      this.recordHonor('migrate');
      this.checkDailyReset(true);
      this.ensurePendingThemeOrder();
      this.sessionStartTs = Date.now();
    }

    // Share the normal save/settlement boundary; ranking must never block a run or a save.
    recordHonor(type, run, details) {
      if (type !== 'migrate' && (!run || run.isTutorial || (type !== 'floor' && run.endless))) return;
      try {
        window.MT.HonorRecords?.update(this.data, { type, run, ...details });
      } catch (err) {
        console.warn('荣耀战绩更新失败', type, err);
      }
    }

    _setSelection(next) {
      if (localStorage.getItem(SELECTED_KEY) !== this._selection) throw Error('Other window');
      localStorage.setItem(SELECTED_KEY,next);
      if (localStorage.getItem(SELECTED_KEY) !== next) throw Error('Unconfirmed selection');
      this._selection = next;
      if (!this._choiceGuard) {
        localStorage.setItem(HAS_CHOICE_KEY,'1');
        if (localStorage.getItem(HAS_CHOICE_KEY)!=='1') throw Error('Unconfirmed choice guard');
        this._choiceGuard = true;
      }
    }

    load() {
      let damaged = false;
      for (const key of [STORAGE_KEY, BACKUP_KEY, LEGACY_KEY]) {
        // An obsolete migration copy must not replace a damaged current generation.
        if (key === LEGACY_KEY && damaged) break;
        const stage = key === STORAGE_KEY ? 'primary' : key === BACKUP_KEY ? 'backup' : 'legacy';
        let raw, original;
        try {
          raw = original = localStorage.getItem(key);
          if (key === STORAGE_KEY) {
            this._loadedPrimary = raw;
            this._selection = localStorage.getItem(SELECTED_KEY);
            this._choiceGuard = localStorage.getItem(HAS_CHOICE_KEY)!=null;
            const syncedOwner=window.MT.V14_TAP?.bridge?.savedOwner?.();
            if (syncedOwner && syncedOwner!==this._loadedOwner) {
              saveEvent('load','blocked','owner_changed');
              this._pauseWrites('存档账号待核对，已保留原档，请切回原账号');
              return defaultSave();
            }
            if (this._selection != null) {
              const chosen=JSON.parse(this._selection);
              if (chosen.version!==1 || typeof chosen.owner!=='string' ||
                  (chosen.owner && chosen.owner!==this._loadedOwner)) {
                saveEvent('load','blocked','owner_changed');
                this._pauseWrites('存档账号待核对，已保留原档，请切回原账号');
                return defaultSave();
              }
            }
          } else if (key === BACKUP_KEY && this._choiceGuard && this._selection == null) {
            saveEvent('restore','blocked','choice_required');
            this._pauseWrites('存档选择记录异常，已暂停恢复并保留原档');
            return defaultSave();
          } else if (key === BACKUP_KEY && this._selection != null) {
            raw = selectedBackup(this._selection,raw);
            if (!raw || !validMeta(JSON.parse(raw))) throw Error('Invalid chosen backup');
          }
        } catch (err) {
          // An inaccessible slot may contain a newer save than any of the fallbacks.
          saveEvent(stage, 'blocked', 'read_error', err);
          this._pauseWrites('读取存档失败，已暂停保存，请重新进入游戏');
          return defaultSave();
        }
        if (raw == null) continue;
        let parsed;
        try { parsed = JSON.parse(raw); }
        catch (err) {
          damaged = true;
          saveEvent(stage, 'failed', 'parse', err);
          continue;
        }
        // Test the version before applying this build's structural requirements.
        if (newerFormat(parsed)) {
          this._unsupportedSave = true;
          saveEvent(stage, 'blocked', 'future_version');
          this._pauseWrites('存档版本不兼容，已保留原档');
          return defaultSave();
        }
        if (badHonor(parsed)) {
          saveEvent(stage,'blocked','invalid_honor');
          this._pauseWrites('战绩数据异常，已保留原档');
          return defaultSave();
        }
        if (!validMeta(parsed)) {
          damaged = true;
          saveEvent(stage, 'failed', 'invalid');
          continue;
        }
        try {
          const data = migrateSave(parsed);
          if (key === LEGACY_KEY) this._loadedLegacy = raw;
          // Never turn a compatibility filter into deletion during an automatic upgrade.
          this._unsupportedRun = Boolean(parsed.activeRun && !data.activeRun);
          if (this._unsupportedRun) {
            saveEvent(stage, 'blocked', 'unsupported_run');
            this._pauseWrites('存档版本不兼容，已保留原档');
            return data;
          }
          if (key !== STORAGE_KEY) {
            // The rolling backup / legacy slot can predate an explicit choice.
            // Its higher counter does not establish descent from the last cloud
            // snapshot. Forget that ancestry *before* restoring the fallback.
            const seen = localStorage.getItem('mt_cloud_seen_v1');
            if (localStorage.getItem(STORAGE_KEY) !== this._loadedPrimary || localStorage.getItem(key) !== original ||
                localStorage.getItem(SELECTED_KEY) !== this._selection) {
              this._pauseWrites('存档已在其他窗口更新，请重新进入游戏');
              return data;
            }
            if (seen != null) {
              window.MT.V14_TAP?.bridge?.invalidateCloudBase?.(seen);
              if (localStorage.getItem('mt_cloud_seen_v1') != null) {
                this._pauseWrites('原有存档已保留，请重新进入游戏核对云端进度');
                return data;
              }
            }
          }
          if (key === STORAGE_KEY) this._lastGood = raw;
          else if (key === BACKUP_KEY) {
            if (this._loadedPrimary != null) {
              try { archiveChoice(choiceOwner(),'damaged',this._loadedPrimary); }
              catch (_) {
                saveEvent('restore','blocked','backup_failed');
                this._pauseWrites('原始存档备份失败，已暂停写入，请释放空间后重试');
                return data;
              }
            }
            const restored = this._persist(data,true,CLOUD_RECOVERY);
            saveEvent('restore', restored ? 'ok' : 'failed', 'backup');
          }
          saveEvent(stage, 'ok', 'loaded');
          return data;
        } catch (err) {
          saveEvent(stage, 'blocked', 'migration', err);
          this._pauseWrites('存档加载异常，已保留原档');
          return defaultSave();
        }
      }
      if (damaged) {
        // Keep cloud reads enabled. Only a validated remote snapshot may replace
        // damaged data, and only if no other window has repaired it meanwhile.
        this._recoveryOnly = true;
        this.saveWarning = '本机存档异常，已暂停保存并保留原档';
        const bridge = window.MT.V14_TAP?.bridge;
        if (bridge) {
          bridge.localWriteFailed = true;
          bridge.setSyncStatus?.(this.saveWarning);
        }
        saveEvent('load', 'blocked', 'no_readable_copy');
        return defaultSave();
      }
      this._fresh = true;
      saveEvent('load', 'ok', 'fresh');
      return defaultSave();
    }

    _pauseWrites(reason) {
      window.MT?.RuntimeHealth?.record('save_failed', {phase:'blocked'});
      this._recoveryOnly = false;
      this.saveWarning = reason;
      const bridge = window.MT.V14_TAP?.bridge;
      if (bridge) {
        bridge.cloudFrozen = true;
        bridge.localWriteFailed = true;
        bridge.setSyncStatus?.(reason);
      }
      window.MT.app?.toast?.(reason);
      return false;
    }

    _persist(data, preserveBackup = false, recovery) {
      if (this._checkpointPending) return false;
      const bridge = window.MT.V14_TAP?.bridge;
      let phase = 'validation';
      try {
        if (this.saveWarning && !(this._recoveryOnly && recovery === CLOUD_RECOVERY)) return false;
        if (!validMeta(data) || newerFormat(data) || badHonor(data)) throw new Error('Invalid save');
        phase = 'serialize';
        const raw = JSON.stringify(data);
        const previous = this._lastGood;
        // A second game instance may already have paid a receipt, resumed or settled.
        // Protect its primary and backup, including the first write after a fresh boot.
        const expected = previous ?? this._loadedPrimary;
        phase = 'read_error';
        if (this._loadedOwner && choiceOwner()!==this._loadedOwner) {
          saveEvent('write','blocked','owner_changed');
          return this._pauseWrites('登录账号已变化，已暂停写入，请切回原账号');
        }
        if (localStorage.getItem(STORAGE_KEY) !== expected ||
            localStorage.getItem(SELECTED_KEY) !== this._selection) {
          saveEvent('write', 'blocked', 'other_window');
          return this._pauseWrites('存档已在其他窗口更新，请重新进入游戏');
        }
        phase = 'storage';
        if (this._retry && previous && recovery !== CLOUD_RECOVERY) {
          this._stageRetries(raw,data);
          // A second window may have added an ad receipt after repair preflight.
          if (recovery === CHECKIN_REPAIR && (!this._retry || this._retry.data !== this.data ||
              this._retry.owner !== choiceOwner() || localStorage.getItem(RETRY_KEY) !== this._retry.saved ||
              localStorage.getItem('mt_cloud_seen_v1') != null ||
              localStorage.getItem('mt_cloud_update_pending_v1') != null)) return false;
          if (localStorage.getItem(STORAGE_KEY) !== previous ||
              localStorage.getItem(SELECTED_KEY) !== this._selection)
            return this._pauseWrites('存档已在其他窗口更新，请重新进入游戏');
        }
        try {
          localStorage.setItem(STORAGE_KEY, raw);
        } catch (err) {
          // A failed setItem leaves the old value intact. Only reclaim the backup
          // if the primary still contains our verified previous snapshot.
          if (preserveBackup || err?.name !== 'QuotaExceededError' || !previous) throw err;
          const unchanged = () => localStorage.getItem(STORAGE_KEY) === previous &&
            localStorage.getItem(SELECTED_KEY) === this._selection &&
            (!this._loadedOwner || choiceOwner() === this._loadedOwner);
          const backup = localStorage.getItem(BACKUP_KEY);
          if (!unchanged()) throw err;
          localStorage.removeItem(BACKUP_KEY);
          try {
            // Another window may have written while space was being freed.
            if (!unchanged() || localStorage.getItem(BACKUP_KEY) != null)
              return this._pauseWrites('存档已在其他窗口更新，请重新进入游戏');
            localStorage.setItem(STORAGE_KEY, raw);
          } finally {
            // Silent refusals need the same backup restoration as exceptions.
            try {
              if (backup != null && unchanged() && localStorage.getItem(BACKUP_KEY) == null) {
                localStorage.setItem(BACKUP_KEY, backup);
                if (localStorage.getItem(BACKUP_KEY) !== backup) throw Error('Unconfirmed backup');
              }
            } catch (restoreError) { saveEvent('backup', 'failed', 'restore_quota', restoreError); }
          }
          if (localStorage.getItem(STORAGE_KEY) === raw) saveEvent('write', 'recovered', 'quota');
        }
        // Verify every primary before rotating backups, paying a receipt or
        // queuing cloud sync. Some hosts silently drop writes under pressure.
        if (localStorage.getItem(STORAGE_KEY) !== raw ||
            localStorage.getItem(SELECTED_KEY) !== this._selection) {
          saveEvent(recovery === CLOUD_RECOVERY ? 'restore' : 'write','blocked','readback_failed');
          return this._pauseWrites('存档写入未确认，请保留本机数据并重新进入游戏');
        }
        this._lastGood = raw;
        this._loadedPrimary = null;
        if (recovery === CLOUD_RECOVERY) this._retry = null;
        else if (this._retry) this._storeRetries(data);
        if (previous && previous !== raw && recovery !== CLOUD_RECOVERY && recovery !== CHECKIN_REPAIR) {
          try {
            localStorage.setItem(BACKUP_KEY, previous);
            if (this._selection != null) {
              if (localStorage.getItem(BACKUP_KEY) !== previous || localStorage.getItem(STORAGE_KEY) !== raw)
                throw Error('Unconfirmed rotation');
              this._setSelection(selectionMarker(choiceOwner(),'rolling',retryStamp(previous)));
            }
          }
          catch (err) { saveEvent('backup', 'failed', 'rotation', err); }
        }
        if (this._writeFailed) saveEvent('write', 'recovered', 'local');
        else if (!this._reportedWrite) saveEvent('write', 'ok', 'first');
        this._reportedWrite = true;
        this._writeFailed = false;
        if (bridge) bridge.localWriteFailed = false;
        // Cloud restores and receipt claims install their next snapshot after _persist returns.
        if (window.MT.HonorSync || window.MT.AchievementSync) {
          const revision = data.revision;
          Promise.resolve().then(() => {
            if (this._lastGood === raw && this.data?.revision === revision && !bridge?.localWriteFailed) {
              // The next settlement may already be mutating this.data in place.
              window.MT.AchievementSync?.schedule();
              return window.MT.HonorSync?.schedule(JSON.parse(raw),false,raw);
            }
          }).catch(err => console.warn('荣耀战绩待同步', err));
        }
        return true;
      } catch (err) {
        this._writeFailed = true;
        window.MT?.RuntimeHealth?.record('save_failed', {phase:err?.name === 'QuotaExceededError' ? 'quota' : phase});
        saveEvent('write', 'failed', err?.name === 'QuotaExceededError' ? 'quota' : phase, err);
        if (bridge) {
          bridge.localWriteFailed = true;
          bridge.setSyncStatus?.('本机保存失败');
        }
        return false;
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

    // The previous backup must never combine an unfinished battle with its payout.
    commitSettlement(apply, afterSave) {
      if (this._checkpointPending || this._settling) return false;
      // Retry receipts are pinned to the live data object. Only mutate a draft.
      const original = this.data;
      const completed = JSON.parse(JSON.stringify(original));
      const achievements = [];
      this.data = completed;
      this._settlementAchievements = achievements;
      this._settling=true;
      try { apply(); }
      finally {
        this._settling=false;
        this._settlementAchievements = null;
        this.data = original;
      }
      const finish = () => {
        for (const earned of achievements) this.onAchievement?.(earned);
        afterSave?.();
      };
      // Keep the completed settlement, never run the payout callbacks twice.
      if (this.commitReward(completed)) {
        finish();
        return true;
      }
      return this._holdCheckpoint(() => this.commitReward(completed), finish);
    }

    _holdCheckpoint(write, resume) {
      const app = window.MT.app;
      if (app?.meta !== this || !app._showSaveRetry) return false;
      const owner = this.data;
      const retry = () => {
        if (this._checkpointPending !== retry || this.data !== owner || app.meta !== this || this.saveWarning) return false;
        this._checkpointPending = null;
        if (write()) return true;
        this._checkpointPending = retry;
        return false;
      };
      this._checkpointPending = retry;
      app._showSaveRetry(retry, resume);
      return false;
    }

    save(skipCloud = false) {
      if (this._settling) return true;
      if (this._checkpointPending || this.saveWarning) return false;
      this.data.revision = (this.data.revision || 0) + 1;
      this.data.savedAt = Date.now();
      const elapsedSec = Math.floor((Date.now() - this.sessionStartTs) / 1000);
      if (elapsedSec > 0) {
        this.data.playtimeSec = (this.data.playtimeSec || 0) + elapsedSec;
        this.sessionStartTs = Date.now();
      }
      // A rejected primary write must not advance the remote copy.
      if (!this._persist(this.data)) return false;
      this._fresh = false;
      if (!skipCloud) this._queueMetaCloud();
      return true;
    }

    _queueMetaCloud() {
      if (window.MT.V14_TAP?.bridge) {
        window.MT.V14_TAP.bridge.scheduleCloudSync({
          schemaVersion: 2,
          revision: this.data.revision,
          savedAt: this.data.savedAt,
          playtimeSec: this.data.playtimeSec,
          meta: this.data
        });
      }
    }

    getLocalSaveSnapshot() {
      const preview = {meta:null,raw:null,fresh:!!this._fresh,savedAt:null,revision:null,
        ok:false,reason:'missing_local'};
      try {
        const primary = localStorage.getItem(STORAGE_KEY);
        const legacy = this._loadedLegacy && primary == null ? localStorage.getItem(LEGACY_KEY) : null;
        if (this.saveWarning || this._unsupportedRun || this._unsupportedSave)
          return {...preview,reason:'invalid_local'};
        if (primary !== (this._lastGood ?? this._loadedPrimary) ||
            localStorage.getItem(SELECTED_KEY) !== this._selection ||
            (primary == null && this._loadedLegacy && legacy !== this._loadedLegacy))
          return {...preview,reason:'local_changed'};
        let owner;
        try { owner = choiceOwner(); } catch (_) { return {...preview,reason:'owner_changed'}; }
        if ((this._loadedOwner && owner !== this._loadedOwner) ||
            (this._retry?.owner && owner !== this._retry.owner))
          return {...preview,reason:'owner_changed'};
        const raw = primary ?? legacy;
        if (raw != null) {
          const parsed = JSON.parse(raw);
          const meta = comparable(parsed);
          if (!meta) return {...preview,reason:'invalid_local'};
          // Never show the current clock for an old save without a timestamp.
          const savedAt = Number.isFinite(parsed.savedAt) && parsed.savedAt > 0 ? parsed.savedAt : null;
          Object.assign(preview,{meta,raw,savedAt,revision:meta.revision,ok:true,reason:''});
        } else if (!this._fresh) return {...preview,reason:'invalid_local'};
        if (this.pendingDailyReward() || this.pendingChestReward(this.data.endlessChest))
          return {...preview,ok:false,reason:'pending_reward'};
        if (this._writeFailed) return {...preview,ok:false,reason:'invalid_local'};
        previews.set(preview,{manager:this,owner,primary,legacy,raw,data:this.data,selection:this._selection,
          backup:localStorage.getItem(BACKUP_KEY),memory:JSON.stringify(this.data)});
        return preview;
      } catch (_) { return {...preview,ok:false,reason:'storage_error'}; }
    }

    // Called only after an explicit user choice and a second remote read.
    // Neither clock nor currency is merged. Retain both original branches.
    prepareSaveChoice(local,remote,side) {
      const fail = reason => {
        saveEvent('choice','blocked',reason);
        return {ok:false,reason};
      };
      const base = previews.get(local);
      if (base?.manager !== this) return fail(local?.reason || 'local_changed');
      if (side !== 'local' && side !== 'cloud') return fail('invalid_local');
      if (side === 'local' && !base.raw) return fail('missing_local');
      if (side === 'cloud' && !remote) return fail('invalid_cloud');
      const check = () => {
        try {
          const mt = window.MT;
          if (this._settling || mt.V14_TAP?.bridge?.adBusy ||
              (mt.app?.run && !mt.app.canChooseSave?.())) return 'busy';
          if (this.saveWarning || this._writeFailed) return 'invalid_local';
          if (base.owner !== choiceOwner()) return 'owner_changed';
          if (this.pendingDailyReward() || this.pendingChestReward(this.data.endlessChest))
            return 'pending_reward';
          if (base.data !== this.data || base.memory !== JSON.stringify(this.data) ||
              this._selection !== base.selection || localStorage.getItem(SELECTED_KEY) !== base.selection ||
              localStorage.getItem(STORAGE_KEY) !== base.primary ||
              localStorage.getItem(BACKUP_KEY) !== base.backup ||
              (base.legacy && localStorage.getItem(LEGACY_KEY) !== base.legacy)) return 'local_changed';
          return '';
        } catch (_) { return 'storage_error'; }
      };
      const problem = check();
      if (problem) return fail(problem);
      let cloudRaw, cloud;
      if (remote) {
        try {
          cloudRaw = JSON.stringify(remote);
          cloud = comparable(remote.meta);
          if (!cloud || remote.schemaVersion !== 2 || !Number.isSafeInteger(remote.revision) ||
              remote.revision < 1 || remote.revision !== remote.meta.revision ||
              !Number.isFinite(remote.meta.savedAt) || remote.savedAt !== remote.meta.savedAt)
            return fail('invalid_cloud');
        } catch (_) { return fail('invalid_cloud'); }
      }
      const meta = side === 'local' ? comparable(JSON.parse(base.raw)) : cloud;
      // Upgraded saves may still be readable locally but unsuitable as cloud
      // envelopes. Never replace a readable remote with one the SDK cannot load.
      if (!meta || !Number.isSafeInteger(meta.revision) || meta.revision < 1 ||
          !Number.isFinite(meta.savedAt) || !validMeta(meta) || badHonor(meta) || newerFormat(meta))
        return fail(side === 'local' ? 'invalid_local' : 'invalid_cloud');
      const envelope = {schemaVersion:2,revision:meta.revision,savedAt:meta.savedAt,
        playtimeSec:meta.playtimeSec,meta};
      const candidate = JSON.stringify(envelope);
      const backups = {};
      try {
        if (base.raw) backups.local = archiveChoice(base.owner,'local',base.raw);
        if (cloudRaw) backups.cloud = archiveChoice(base.owner,'cloud',cloudRaw);
        // Protect the current local snapshot before handing it to the host.
        // Even if upload fails, this is still the exact, unchanged local save.
        if (side === 'local') {
          if (check()) return fail('local_changed');
          this._setSelection(selectionMarker(base.owner,side,backups.local.stamp));
          base.selection = this._selection;
        }
      } catch (_) { return fail('backup_failed'); }
      let applied = false;
      const valid = () => {
        try {
          return !applied && !check() && JSON.stringify(envelope) === candidate &&
            (!remote || JSON.stringify(remote) === cloudRaw) && Object.values(backups).every(b=>b.verify());
        } catch (_) { return false; }
      };
      if (!valid()) return fail(check() || 'backup_failed');
      const commit = expected => {
        if (side !== expected || !valid()) return false;
        if (side === 'local' && base.primary != null) {
          // No rewriting, timestamp update, or rotation for an existing save.
          applied = true;
          return true;
        }
        // Never reclaim quota by deleting either the previous rolling backup
        // or a choice archive. Keep memory untouched if the primary write fails.
        const next = JSON.parse(candidate).meta;
        const hadGuard = this._choiceGuard;
        if (side === 'cloud') {
          // A crash between writes must never reactivate an unrelated backup.
          try { this._setSelection(selectionMarker(base.owner,side,backups.cloud.stamp,true)); }
          catch (_) { return false; }
        }
        if (!this._persist(next,true,CLOUD_RECOVERY)) {
          if (side === 'cloud') {
            try {
              if (localStorage.getItem(STORAGE_KEY) === base.primary &&
                  localStorage.getItem(SELECTED_KEY) === this._selection) {
                if (base.selection == null) localStorage.removeItem(SELECTED_KEY);
                else localStorage.setItem(SELECTED_KEY,base.selection);
                this._selection = localStorage.getItem(SELECTED_KEY);
                if (!hadGuard && this._selection == null &&
                    localStorage.getItem(STORAGE_KEY) === base.primary && choiceOwner() === base.owner) {
                  // A rejected first choice must not disqualify the original backup.
                  localStorage.removeItem(HAS_CHOICE_KEY);
                  this._choiceGuard = localStorage.getItem(HAS_CHOICE_KEY)!=null;
                }
              }
            } catch (_) { /* Leave the pending guard in place on storage failure. */ }
          }
          return false;
        }
        applied = true;
        this.data = next;
        this._fresh = false;
        this.sessionStartTs = Date.now();
        if (side === 'cloud') {
          try { this._setSelection(selectionMarker(base.owner,side,backups.cloud.stamp)); }
          catch (_) { return this._pauseWrites('存档已写入，备份状态待确认，请重新进入游戏核对'); }
        }
        saveEvent('choice','ok',side);
        return true;
      };
      return {ok:true,valid,envelope,apply:()=>commit('cloud'),commitLocal:()=>commit('local')};
    }

    syncFromCloud(onUpdated) {
      if (!window.MT.V14_TAP || !window.MT.V14_TAP.bridge) return;
      const start = { fresh: !!(this._fresh || this._recoveryOnly), revision: this.data.revision, savedAt: this.data.savedAt, meta: this.data };
      window.MT.V14_TAP.bridge.pullCloudSave(start, (remote) => {
        if (!remote) return true;
        // Cloud revisions belong to different branches. A higher number alone
        // must never silently replace an existing playable local save.
        if (!start.fresh || !(this._fresh || this._recoveryOnly) || this._writeFailed) {
          saveEvent('restore','blocked','choice_required');
          return false;
        }
        if (window.MT.app?.run || window.MT.V14_TAP.bridge.adBusy ||
            this.data !== start.meta || this.data.revision !== start.revision ||
            !validMeta(remote.meta) || !Number.isSafeInteger(remote.revision) ||
            remote.revision !== remote.meta.revision || (remote.revision <= start.revision && !start.fresh)) return false;
        // Recheck the binding and backup before accepting a delayed first load.
        if (this._loadedOwner && this._loadedOwner !== choiceOwner()) return false;
        if (this._fresh && (localStorage.getItem(BACKUP_KEY) !== null ||
            localStorage.getItem(LEGACY_KEY) !== null)) return false;
        const next = comparable(remote.meta);
        if (!next) return false;
        if ((this.saveWarning && !this._recoveryOnly) || newerFormat(remote.meta) ||
            (remote.meta.activeRun && !next.activeRun)) return false;
        // A failed grant has no new revision; it may arrive during the cloud read.
        if (this.pendingDailyReward() || this.pendingChestReward(this.data.endlessChest)) return false;
        const records = window.MT.HonorRecords;
        if (records) {
          // Migrate in the candidate only. Returning false makes the existing
          // cloud bridge freeze the slot before either saved copy is replaced.
          records.update(next, {type:'migrate'});
          if (!records.canRestore(this.data.honorRecords, next.honorRecords)) return false;
        }
        if (this._recoveryOnly && this._loadedPrimary != null) {
          try {
            if (localStorage.getItem(STORAGE_KEY) === this._loadedPrimary)
              archiveChoice(retryOwner(),'local',this._loadedPrimary);
          } catch (_) {
            saveEvent('restore','blocked','backup_failed');
            return false;
          }
        }
        if (!this._persist(next, true, CLOUD_RECOVERY)) {
          saveEvent('restore', 'failed', 'cloud');
          return false;
        }
        this.data = next;
        if (this._recoveryOnly) {
          this.saveWarning = null;
          this._recoveryOnly = false;
          saveEvent('restore', 'recovered', 'cloud');
        } else saveEvent('restore', 'ok', 'cloud');
        this._fresh = false;
        if (onUpdated) onUpdated(this.data);
        return true;
      });
    }

    checkDailyReset(startup = false) {
      const k = todayKey();
      if (this.data.dailyDate !== k) {
        resetDay(this.data,k);
        // At startup, a calendar rollover must not outrank an as-yet unread cloud save.
        if (startup) { if (!this._unsupportedRun) this._persist(this.data); }
        else this.save(true);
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

    buyHero(id, afterSave) {
      if (this.isPreviewHero(id)) return false;
      const h = HEROES_META.find((item) => item.id === id);
      if (!h || this.isHeroUnlocked(id) || h.unlockMilestone) return false;
      if (h.bundledWithTheme) return this.buyThemePack(h.bundledWithTheme, afterSave, true);
      if (this.data.orbs < h.cost) return false;
      return this.commitSettlement(() => {
        this.data.orbs -= h.cost;
        this.data.unlockedHeroes.push(id);
        this.data.selectedHeroId = id;
        if (this.data.unlockedHeroes.length >= 3) this.unlockAchievement('ach_hero_3');
      }, afterSave);
    }

    markHeroTrialed(id, countAd = false) {
      const status = this.heroTrialStatus(id);
      if (status !== 'free' && status !== 'ad') return false;
      const d = this.data;
      return this.commitReward({
        dailyAdTrials:d.dailyAdTrials + (status === 'ad' ? 1 : 0),
        dailyTrialHeroes:[...d.dailyTrialHeroes,id],
        trialedHeroes:d.trialedHeroes.includes(id) ? d.trialedHeroes : [...d.trialedHeroes,id]
      }, status === 'ad' && countAd);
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

    buyThemePack(id, afterSave, selectGrantedHero = false) {
      const tp = THEME_PACKS_META.find((t) => t.id === id);
      if (!tp || !tp.live || this.isThemeUnlocked(id)) return false;
      if (this.data.orbs < tp.cost) return false;
      return this.commitSettlement(() => {
        this.data.orbs -= tp.cost;
        this.data.unlockedThemes.push(id);
        if (tp.grantHeroId && !this.data.unlockedHeroes.includes(tp.grantHeroId)) {
          this.data.unlockedHeroes.push(tp.grantHeroId);
          if (this.data.unlockedHeroes.length >= 3) this.unlockAchievement('ach_hero_3');
        }
        if (selectGrantedHero && tp.grantHeroId) this.data.selectedHeroId = tp.grantHeroId;
        // 新购流派包：打标「下一局必进池」，并置入待发队列首位
        for (const key of ['guaranteedNextThemes','pendingThemeOrder']) {
          const order = Array.isArray(this.data[key]) ? this.data[key] : [];
          this.data[key] = [id, ...order.filter(x => x !== id)];
        }
        if (this.data.bannedThemeId === id) this.data.bannedThemeId = null;
        this.unlockAchievement('ach_pack_unlock');
      }, afterSave);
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

    grantPrepWish(heroOrId = null, countAd = false) {
      if (!this.previewRunThemes(heroOrId).canUnlockWish) return false;
      return this.commitReward({prepWishUnlocked:true}, countAd);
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

    endlessChestStatus() {
      const day = chestDay();
      const saved = this.data.endlessChest;
      const current = saved?.day === day ? saved : null;
      const tier = chestShards(current?.tier) ? current.tier : 0;
      const e = this.data.activeRun?.endless;
      const passed = Math.max(0, (e?.floor || 1)-1, e?.chestTier || 0);
      const next = chestTiers.find(n => n > Math.max(tier,passed));
      return { day, tier, base:chestShards(tier), paid:current?.paid || 0,
        locked:saved?.day > day, passed, next, nextBase:chestShards(next) };
    }

    // Called only for a newly won floor, before persisting the next checkpoint.
    // Never derive rewards from a restored floor, defeat or lifetime best.
    recordEndlessTier(run, floor) {
      const e = run?.endless;
      if (!e || e.floor !== floor || !chestTiers.includes(floor) ||
          floor <= (e.chestTier || 0)) return;
      e.chestTier = floor;
      const c = this.endlessChestStatus();
      if (c.locked || c.paid || floor <= c.tier) return;
      this.data.endlessChest = {day:c.day,tier:floor,paid:0};
    }

    // A receipt may predate the first verified leaderboard identity. Pin it
    // exactly once to that account, never move it between known identities.
    onFirstOwnerBound() {
      try {
        const owner = choiceOwner(), r = this._retry;
        if (!owner || (this._loadedOwner && this._loadedOwner !== owner)) return;
        this._loadedOwner = owner;
        if (!r || r.owner !== '' || r.data !== this.data || this.saveWarning) return;
        if (this._lastGood && (localStorage.getItem(STORAGE_KEY) !== this._lastGood ||
            localStorage.getItem(RETRY_KEY) !== r.saved)) return;
        r.owner = owner;
        this._storeRetries(this.data);
      } catch (_) { /* A missing account marker leaves the original receipt in place. */ }
    }

    // A kill between the primary write and receipt cleanup must leave either
    // primary recognizable. Paid flags in the primary prevent a second grant.
    _remainingRewards(r,next) {
      return {
        daily:r.daily && r.daily.day === next.dailyDate && !next.dailyCheckinDoubled &&
          !!next.dailyCheckedIn === r.daily.extra ? r.daily : null,
        chest:r.chest && r.chest.day === next.endlessChest?.day &&
          r.chest.tier === next.endlessChest?.tier && !next.endlessChest?.paid ? r.chest : null
      };
    }

    _stageRetries(raw,next) {
      const r = this._retry;
      if (!r || r.data !== this.data || r.owner !== choiceOwner() ||
          localStorage.getItem(RETRY_KEY) !== r.saved) return;
      // Paying the last outstanding reward is itself a durable receipt. Keep the
      // previous stamp intact until commit even if the retry key is unwritable.
      const left=this._remainingRewards(r,next);
      if (!left.daily && !left.chest) return;
      const saved = JSON.stringify({stamp:retryStamp(this._lastGood),nextStamp:retryStamp(raw),
        owner:r.owner,daily:r.daily,chest:r.chest});
      localStorage.setItem(RETRY_KEY,saved);
      if (localStorage.getItem(RETRY_KEY) !== saved) throw Error('Unconfirmed reward receipt');
      r.saved = saved;
    }

    // A failed claim keeps the roll and ad decision, never a wallet or run snapshot.
    // Rebind only after a verified local write so an unrelated checkpoint can
    // advance without stranding the reward. Cloud replacements discard the retry.
    _storeRetries(next) {
      const r = this._retry;
      if (!r || r.data !== this.data || !this._lastGood || this.saveWarning) return;
      try {
        const owner = choiceOwner();
        if ((this._loadedOwner && owner !== this._loadedOwner) ||
            localStorage.getItem(STORAGE_KEY) !== this._lastGood ||
            localStorage.getItem(RETRY_KEY) !== r.saved) return;
        if (r.owner === '' && owner) r.owner = this._loadedOwner = owner;
        if (r.owner !== owner) return;
        Object.assign(r,this._remainingRewards(r,next));
        if (!r.daily && !r.chest) {
          this._retry = null;
          if (r.saved) localStorage.removeItem(RETRY_KEY);
          return;
        }
        const saved = JSON.stringify({stamp:retryStamp(this._lastGood),owner:r.owner,daily:r.daily,chest:r.chest});
        localStorage.setItem(RETRY_KEY,saved);
        if (localStorage.getItem(RETRY_KEY) === saved) r.saved = saved;
      } catch (_) { /* Retry in this session if local storage is full. */ }
    }

    _rememberReward(kind, offer) {
      if (this.saveWarning || this._settling) return;
      let owner, saved;
      try {
        owner = choiceOwner();
        if ((this._loadedOwner && owner !== this._loadedOwner) ||
            (this._retry?.owner && owner !== this._retry.owner)) return;
        if (owner) this._loadedOwner = owner;
        if (this._retry?.owner === '' && owner) this.onFirstOwnerBound();
        saved = localStorage.getItem(RETRY_KEY);
      } catch (_) { /* Session only. */ }
      if (this._retry?.data !== this.data || this._retry.owner !== owner) {
        this._retry = { data:this.data, owner, saved };
      }
      this._retry[kind] = offer;
      this._storeRetries(this.data);
    }

    _pendingReward(kind) {
      const r = this._retry;
      if (!r?.[kind] || r.data !== this.data || this.saveWarning) return null;
      try {
        const owner = choiceOwner();
        if (r.owner === '' && owner) this.onFirstOwnerBound();
        if ((this._loadedOwner && owner !== this._loadedOwner) ||
            (r.owner !== undefined && r.owner !== owner)) return null;
      } catch (_) { return null; }
      return r[kind];
    }

    commitReward(patch, countAd = false) {
      if (this._settling || this.saveWarning) return false;
      const d = this.data;
      const next = {...d,...patch, revision:(d.revision || 0)+1, savedAt:Date.now()};
      const elapsedSec = Math.floor((next.savedAt - this.sessionStartTs) / 1000);
      if (elapsedSec > 0) next.playtimeSec = (d.playtimeSec || 0) + elapsedSec;
      if (countAd === true) next.totalAdsWatched = (d.totalAdsWatched || 0)+1;
      if (!this._persist(next)) return false;
      Object.assign(d,next);
      if (elapsedSec > 0) this.sessionStartTs = next.savedAt;
      this._fresh = false;
      try { this._queueMetaCloud(); }
      catch (_) { console.warn('奖励已保存，云同步待重试'); }
      return true;
    }

    pendingChestReward(offer) {
      const r = this._pendingReward('chest');
      if (!r || !offer || r.day !== offer.day || r.tier !== offer.tier) return false;
      const c = this.endlessChestStatus();
      return !!c.base && !c.locked && !c.paid && r.day === c.day && r.tier === c.tier && r.doubled === true;
    }

    claimEndlessChest(expected, doubled = false, countAd = false) {
      const c = this.endlessChestStatus();
      if (!c.base || c.locked || c.paid || expected.day !== c.day || expected.tier !== c.tier) return false;
      if (doubled && this.pendingChestReward(c)) countAd = this._retry.chest.countAd;
      const d = this.data, paid = c.base * (doubled ? 2 : 1);
      const total = (d.shards || 0) + paid, per = ECONOMY.SHARDS_PER_ORB;
      // Journal the confirmed ad before attempting the wallet write, even on
      // hosts that silently discard the primary and force read-only recovery.
      if (doubled && countAd) this._rememberReward('chest',{day:c.day,tier:c.tier,doubled:true,countAd});
      const ok = this.commitReward({endlessChest:{day:c.day,tier:c.tier,paid},
        shards:total%per, orbs:(d.orbs || 0) + Math.floor(total/per)}, countAd);
      if (!ok && doubled) this._rememberReward('chest', {day:c.day,tier:c.tier,doubled:true,countAd});
      return ok;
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

    pendingDailyReward() {
      const r = this._pendingReward('daily'), d = this.data;
      if (!r || r.day !== todayKey() || r.day !== d.dailyDate || d.dailyCheckinDoubled ||
          r.extra !== !!d.dailyCheckedIn || typeof r.doubled !== 'boolean' ||
          !Number.isInteger(r.base) || r.base < ECONOMY.CHECKIN_MIN || r.base > ECONOMY.CHECKIN_MAX ||
          (r.extra && (!r.doubled || r.base !== (d.dailyCheckinBase || ECONOMY.CHECKIN_MIN)))) return null;
      return {base:r.base, doubled:r.doubled, extra:r.extra};
    }

    retryDailyReward() {
      return this.pendingDailyReward() ? this._commitDaily(this._retry.daily) : null;
    }

    // Never turn an already paid day or an ad receipt into a new free claim.
    canRepairFreeCheckin() {
      const offer = this.pendingDailyReward();
      return !!offer && !offer.extra && !offer.doubled && this._retry.daily.countAd === false &&
        !this.data.dailyCheckedIn && !this._checkpointPending && !this._settling && !this.saveWarning;
    }

    repairFreeCheckin(preview, cloud) {
      const bridge = window.MT.V14_TAP?.bridge;
      const fail = reason => {
        saveEvent('checkin_repair','failed',reason);
        return {ok:false,reason};
      };
      if (!this.canRepairFreeCheckin()) return fail('local_changed');
      if (bridge?.adBusy || bridge?.choiceBusy || bridge?.syncInFlight || bridge?.cloudUncertain ||
          (bridge?.pendingSyncPayload && !bridge.cloudFrozen) || bridge?.attemptedCloud) return fail('busy');
      if (bridge?.caps?.canCloud && (!cloud || !Object.prototype.hasOwnProperty.call(cloud,'remote'))) return fail('cloud_error');
      const r = this._retry, d = this.data, day = d.dailyDate;
      const local = this.getLocalSaveSnapshot();
      if (local.reason !== 'pending_reward' || (preview && (preview.raw !== local.raw ||
          preview.fresh !== local.fresh))) return fail('local_changed');
      try {
        let primary = this._lastGood ?? null;
        const unchanged = () => this._retry === r && r.data === d && this.data === d && todayKey() === day &&
          choiceOwner() === r.owner && localStorage.getItem(STORAGE_KEY) === primary &&
          localStorage.getItem(SELECTED_KEY) === this._selection && localStorage.getItem(RETRY_KEY) === r.saved;
        if (!unchanged() || localStorage.getItem('mt_cloud_update_pending_v1') != null)
          return fail('local_changed');
        if (r.saved != null) {
          const saved = JSON.parse(r.saved);
          const stamp = primary && retryStamp(primary);
          if (!stamp || (saved.stamp !== stamp && saved.nextStamp !== stamp) ||
              saved.owner !== r.owner || JSON.stringify(saved.daily) !== JSON.stringify(r.daily) ||
              JSON.stringify(saved.chest ?? null) !== JSON.stringify(r.chest ?? null))
            return fail('local_changed');
        }
        if (!validMeta(d) || newerFormat(d) || badHonor(d)) return fail('invalid_local');
        let first = null, fallback = false;
        if (!primary && (!local.fresh || this._loadedLegacy || r.chest || this._selection != null ||
            [BACKUP_KEY, LEGACY_KEY, HAS_CHOICE_KEY].some(k=>localStorage.getItem(k)!=null)))
          return fail('invalid_local');
        // Repair never proves descent from a previously seen cloud snapshot.
        // Leave both branches for the player, including across a cold restart.
        const seen = localStorage.getItem('mt_cloud_seen_v1');
        if (seen != null) {
          if (!cloud?.remote) return fail('local_changed');
          bridge?.invalidateCloudBase?.(seen);
          if (localStorage.getItem('mt_cloud_seen_v1') != null || !unchanged())
            return fail('local_changed');
        }
        if (!primary && cloud?.remote && d.revision > 1) {
          // Preserve first-session progress as a local candidate. The cloud
          // branch stays untouched until the player explicitly compares them.
          first = JSON.stringify(d);
          localStorage.setItem(STORAGE_KEY,first);
          if (localStorage.getItem(STORAGE_KEY)!==first) return fail('storage_error');
        } else if (!primary && !cloud?.remote) {
          // Only initialize an empty device after the cloud list has verified an empty slot.
          if (bridge?.caps?.canCloud && (bridge.initialRead || !bridge.emptyVerified || bridge.cloudFrozen ||
              cloud.uuid || ['mt_cloud_slot_v1','mt_cloud_seen_v1','mt_cloud_create_intent_v1']
                .some(k=>localStorage.getItem(k)!=null))) return fail('busy');
          first = JSON.stringify(d);
          try { localStorage.setItem(STORAGE_KEY,first); }
          catch (e) {
            if (!unchanged() || !localStorage.recoverFirst?.(first)) throw e;
            fallback = true;
          }
          if (localStorage.getItem(STORAGE_KEY)!==first) return fail('storage_error');
        } else if (primary) {
          // Write a different, complete snapshot. This also saves progress made
          // since a rejected write (e.g. the tutorial), without uploading it.
          const next = {...d, revision:(d.revision || 0)+1, savedAt:Date.now()};
          const prior = r.saved;
          if (!this._persist(next,true,CHECKIN_REPAIR)) {
            // Undo only our own staged receipt if the original save is intact.
            if (r.saved !== prior && unchanged()) {
              if (prior == null) localStorage.removeItem(RETRY_KEY);
              else localStorage.setItem(RETRY_KEY,prior);
              if (localStorage.getItem(RETRY_KEY)===prior) r.saved=prior;
            }
            return fail('storage_error');
          }
          primary = this._lastGood;
          Object.assign(d,next);
          if (!unchanged()) return fail('local_changed');
          if (r.chest) {
            const keep = JSON.stringify({stamp:retryStamp(primary),owner:r.owner,daily:null,chest:r.chest});
            localStorage.setItem(RETRY_KEY,keep);
            if (localStorage.getItem(RETRY_KEY)!==keep) return fail('storage_error');
            r.saved = keep;
          } else if (r.saved != null) {
            localStorage.removeItem(RETRY_KEY);
            if (localStorage.getItem(RETRY_KEY)!=null) return fail('storage_error');
          }
        } else {
          // A remote-only player must remain eligible to restore the cloud copy.
          // Never initialize an empty primary or upload a placeholder here.
          const probe = STORAGE_KEY + '_probe_' + Date.now() + '_' + Math.random().toString(36).slice(2);
          const raw = JSON.stringify(cloud.remote.meta);
          if (!raw || localStorage.getItem(probe)!=null) return fail('invalid_local');
          try {
            localStorage.setItem(probe,raw);
            if (localStorage.getItem(probe)!==raw) return fail('storage_error');
          } finally {
            if (localStorage.getItem(probe)===raw) localStorage.removeItem(probe);
          }
          if (localStorage.getItem(probe)!=null || !unchanged()) return fail('local_changed');
        }
        if (first) {
          this._lastGood = first;
          this._fresh = false;
          this._loadedPrimary = null;
        }
        this._retry = r.chest ? {...r,daily:null} : null;
        this._writeFailed = false;
        if (bridge) {
          bridge.localWriteFailed = false;
          if (cloud?.remote) {
            bridge.cloudFrozen = true;
            bridge.setSyncStatus?.('请核对本机和云端存档');
          } else bridge.setSyncStatus?.('已保存(本机)');
        }
        saveEvent('checkin_repair','recovered',fallback?'alternate':'local');
        return {ok:true,reason:fallback?'alternate':'local'};
      } catch (e) {
        return fail(e?.name==='QuotaExceededError'?'quota':'storage_error');
      }
    }

    _commitDaily(offer) {
      const {base, doubled, extra, countAd} = offer;
      if (!Number.isInteger(base) || base < ECONOMY.CHECKIN_MIN || base > ECONOMY.CHECKIN_MAX) return null;
      const total = (this.data.shards || 0) + base * (doubled && !extra ? 2 : 1);
      const mergedOrbs = Math.floor(total / ECONOMY.SHARDS_PER_ORB);
      if (doubled && countAd) this._rememberReward('daily',offer);
      if (!this.commitReward({dailyCheckedIn:true, dailyCheckinBase:base, dailyCheckinDoubled:doubled,
          shards:total % ECONOMY.SHARDS_PER_ORB, orbs:(this.data.orbs || 0)+mergedOrbs}, countAd)) {
        this._rememberReward('daily',offer);
        return null;
      }
      return extra ? {extra:base,mergedOrbs} : {base,mergedOrbs};
    }

    claimDailyCheckin(doubled = false, countAd = false) {
      this.checkDailyReset();
      if (this.data.dailyCheckedIn || this.saveWarning) return null;
      const pending = this.pendingDailyReward();
      if (pending && (pending.doubled || !doubled)) return this.retryDailyReward();
      const base = pending?.base ?? RNG().rollInt(ECONOMY.CHECKIN_MIN, ECONOMY.CHECKIN_MAX);
      return this._commitDaily({day:this.data.dailyDate,base,doubled:doubled === true,extra:false,countAd});
    }

    doubleDailyCheckin(countAd = false) {
      this.checkDailyReset();
      if (!this.data.dailyCheckedIn || this.data.dailyCheckinDoubled || this.saveWarning) return null;
      if (this.pendingDailyReward()) return this.retryDailyReward();
      const base = this.data.dailyCheckinBase || ECONOMY.CHECKIN_MIN;
      return this._commitDaily({day:this.data.dailyDate,base,doubled:true,extra:true,countAd});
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
    // Upgrade one verified save as a single transaction. Never infer hidden
    // feats from the current gold, HP or inventory of a resumed expedition.
    grantLegacyAchievements() {
      const d=this.data, mt=window.MT, bridge=mt.V14_TAP?.bridge;
      if (this.saveWarning || this._unsupportedRun || !mt.AchievementRecords || d.achievementCatalog != null || this._fresh ||
          this._settling || bridge?.cloudFrozen || bridge?.localWriteFailed ||
          (bridge?.caps?.canCloud && (!bridge.cloudBase || bridge.initialRead)) ||
          !validMeta(d) || !Number.isSafeInteger(d.orbs) || !Number.isSafeInteger(d.shards) ||
          d.orbs < 0 || d.shards < 0 || d.schemaVersion > 3) return [];
      let awards;
      try {
        if (localStorage.getItem(STORAGE_KEY) !== (this._lastGood ?? null)) return [];
        const source=this._lastGood ?? localStorage.getItem(LEGACY_KEY);
        if (!source) return [];
        const saved=JSON.parse(source);
        if (JSON.stringify(saved.activeRun ?? null)!==JSON.stringify(d.activeRun ?? null) ||
            saved.orbs!==d.orbs || (saved.shards ?? 0)!==d.shards ||
            (saved.revision ?? 1)!==d.revision || saved.achievementCatalog!=null ||
            JSON.stringify(saved.unlockedAchievements ?? [])!==JSON.stringify(d.unlockedAchievements)) return [];
        const progress=mt.AchievementRecords.progress(d,bridge?.getLocalBoard?.());
        awards=mt.V14_TAP.ACHIEVEMENTS.filter(a=>!d.unlockedAchievements.includes(a.id) &&
          progress[a.id]>=a.target);
        const total=d.shards+awards.reduce((sum,a)=>sum+a.shards,0);
        const per=ECONOMY.SHARDS_PER_ORB;
        const next={...d,achievementCatalog:1,revision:d.revision+1,savedAt:Date.now(),
          unlockedAchievements:[...d.unlockedAchievements,...awards.map(a=>a.id)],
          shards:total%per,orbs:d.orbs+Math.floor(total/per)};
        if (!Number.isSafeInteger(total) || !Number.isSafeInteger(next.orbs) ||
            !this._persist(next,true)) return [];
        Object.assign(d,next);
      } catch (err) {
        console.warn('成就补发待重试',err);
        return [];
      }
      this._queueMetaCloud();
      return awards;
    }

    unlockAchievement(achId) {
      if (this.data.unlockedAchievements.includes(achId)) return null;
      const list = (window.MT.V14_TAP && window.MT.V14_TAP.ACHIEVEMENTS) || [];
      const ach = list.find((a) => a.id === achId);
      if (!ach) return null;
      this.data.unlockedAchievements.push(achId);
      const res = this.addShards(ach.shards);
      const earned = { ach, mergedOrbs: res.mergedOrbs };
      if (this._settlementAchievements) this._settlementAchievements.push(earned);
      else this.onAchievement?.(earned);
      return earned;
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
    saveActiveRun(runSnapshot, resume) {
      if (runSnapshot && runSnapshot.isTutorial) return true; // the tutorial level never becomes a resumable run
      if (this._checkpointPending) return false;
      const activeRun = runSnapshot ? JSON.parse(JSON.stringify(runSnapshot)) : null;
      if (this._settling) {
        this.data.activeRun = activeRun;
        return true;
      }
      if (this.commitReward({activeRun})) return true;
      return this._holdCheckpoint(() => this.commitReward({activeRun}), resume);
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
      if (fought && !opts?.poolConsumed && !(prev && prev.poolConsumed)) {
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
        { id: 'evo_h01_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '一闪', shortTag: '一闪·Ⅲ', desc: '路线 B（王牌）：手末追打前集中斩 1 刀，伤害为剑势 ×（1 + 0.2 × 已出手段数），无视铁皮和护盾。手末追打积攒的剑势留到下回合。', fx: { bladeHandEnd: true, bladeIgnoreArmor: true } }
      ]
    },
    hero_02: {
      quoteW3: '「阵线已经筑牢，盾面所向即是锋芒。」',
      quoteW6: '「无人能破此壁垒，反击之时已至。」',
      excludeGen: ['gen_start_shield'],
      w3: { id: 'evo_h02_w3', kind: 'exclusive', tier: 2, name: '盾势', shortTag: '盾势·Ⅱ', desc: '壁垒每场 2 次。', fx: { bashChargesBonus: 1 } },
      w6: [
        { id: 'evo_h02_w6', kind: 'exclusive', tier: 3, route: 'A', name: '盾山', shortTag: '盾山·Ⅲ', desc: '路线 A（囤盾）：非出伤回合保留全部余盾（含破绽反击后）。出伤回合结束时清空，即使跳过或伤害为 0。', fx: { mods: { '护盾保留': 1 } } },
        { id: 'evo_h02_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '回春', shortTag: '回春·Ⅲ', desc: '路线 B（续航）：Boss 出伤时，护盾挡下的伤害有 25% 回复为小队血量；壁垒每场次数 +1。', fx: { blockHealPct: 0.25, bashChargesBonus: 1 } }
      ]
    },
    hero_04: {
      quoteW3: '「会花钱，更要会让钱自己生钱。」',
      quoteW6: '「金币堆到这个份上，本身就是最锋利的武器。」',
      excludeGen: ['gen_wave_bounty'],
      w3: { id: 'evo_h04_w3', kind: 'exclusive', tier: 2, name: '金雨破阵', shortTag: '金雨·Ⅱ', desc: '金币雨也能按伤害削弱下一次蓄力斩。蓄力清空时，这一斩造成 0 伤害。', fx: { rainBreak: true } },
      w6: [
        { id: 'evo_h04_w6', kind: 'exclusive', tier: 3, route: 'A', name: '复利', shortTag: '复利·Ⅲ', desc: '路线 A：每场胜利的基础利息上限从 5G 提高到 8G。', fx: { maxInterest: 8 } },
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
        { id: 'evo_h06_w6', kind: 'exclusive', tier: 3, route: 'A', name: '全员回响', shortTag: '回响·Ⅲ', desc: '路线 A：3 号位每次行动后，回声位都再出手 1 次。指定再动和追打不触发回声。', fx: { echoAll: true } },
        { id: 'evo_h06_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '三重奏', shortTag: '三重奏·Ⅲ', desc: '路线 B：回声出手时，另一个前排位也同步再出手 1 次。', fx: { echoTrio: true } }
      ]
    },
    hero_07: {
      quoteW3: '「毒雾已渗入骨髓，它再也甩不掉了。」',
      quoteW6: '「听见了吗？那是毒素同时引爆的声音。」',
      excludeGen: [],
      w3: { id: 'evo_h07_w3', kind: 'exclusive', tier: 2, name: '毒根', shortTag: '毒根·Ⅱ', desc: '回合末剧毒结算后，若仍有剧毒，至少保留 10 层。催化回合跳过结算。', fx: { poisonFloor: 10 } },
      w6: [
        { id: 'evo_h07_w6', kind: 'exclusive', tier: 3, route: 'A', name: '蔓延', shortTag: '蔓延·Ⅲ', desc: '路线 A：首领战胜利时，下一场开局继承剩余剧毒的 50%。无尽模式带入上限为 4,000 层。', fx: { poisonCarry: 0.5 } },
        { id: 'evo_h07_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '淬炼', shortTag: '淬炼·Ⅲ', desc: '路线 B：每次回合末剧毒结算，全队本场 + 结算伤害 3% 的攻击。', fx: { poisonTemper: 0.03 } }
      ]
    },
    hero_03: {
      quoteW3: '「好牌不是等来的，是亲手洗出来的。」',
      quoteW6: '「每一次换牌，都在为致命一击蓄力。」',
      excludeGen: ['gen_extra_discard'],
      w3: { id: 'evo_h03_w3', kind: 'exclusive', tier: 2, name: '挑牌', shortTag: '挑牌·Ⅱ', desc: '换牌补抽后，若抽牌堆还有牌，多摸 1 张，再从新牌中选 1 张放进离场区。', fx: { pickDraw: true } },
      w6: [
        { id: 'evo_h03_w6', kind: 'exclusive', tier: 3, route: 'A', name: '千术', shortTag: '千术·Ⅲ', desc: '路线 A：每场额外获得 3 次换牌。', fx: { extraDiscards: 3 } },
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
      w3: { id: 'evo_h09_w3', kind: 'exclusive', tier: 2, name: '鉴宝', shortTag: '鉴宝·Ⅱ', desc: '轮值秘宝改为额外触发 2 次。每次追加的伤害倍率最高 ×2。', fx: { rotationK: 3 } },
      w6: [
        { id: 'evo_h09_w6', kind: 'exclusive', tier: 3, route: 'A', name: '典藏', shortTag: '典藏·Ⅲ', desc: '路线 A：商店里可以买到已经拥有的秘宝（仿品，效果叠加）；秘宝槽 +1。', fx: { allowDupRelics: true, extraRelicSlots: 1 } },
        { id: 'evo_h09_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '双轮值', shortTag: '双轮值·Ⅲ', desc: '选中秘宝和右边相邻的秘宝同时轮值。', fx: { rotationPair: true } }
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
        { id: 'evo_h11_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '血盾', shortTag: '血盾·Ⅲ', desc: '路线 B（续航）：队员技能或秘宝主动扣血时，获得与实际扣血量相等的护盾。', fx: { bloodShield: true } }
      ]
    },
    hero_12: {
      quoteW3: '「骰子还在转，命运就还没写完。」',
      quoteW6: '「这一把，我全押。」',
      excludeGen: [],
      w3: { id: 'evo_h12_w3', kind: 'exclusive', tier: 2, name: '天降鸿运', shortTag: '鸿运·Ⅱ', desc: '出手时抛币触发厄运必中，本次伤害 +100%。', fx: { forcedWinPct: 1.0 } },
      w6: [
        { id: 'evo_h12_w6', kind: 'exclusive', tier: 3, route: 'A', name: '豪赌', shortTag: '豪赌·Ⅲ', desc: '路线 A：厄运必中所需层数 −1，通常由 3 层降至 2 层。', fx: { mods: { '厄运阈值': -1 } } },
        { id: 'evo_h12_w6b', kind: 'exclusive', tier: 3, route: 'B', name: '天命所归', shortTag: '运势·Ⅲ', desc: '路线 B：比较上阵和留手队员的运势。运势最高且 ≥4 的队员上阵时多行动 1 次，并列时只取先行动的 1 人。', fx: { fortuneTopExtra: true } }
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
    { id: 'gen_all_slots_lv1',   kind: 'general', name: '全阵', shortTag: '全阵', desc: '2、3 号位各升 1 级。2 号位 +28 攻，3 号位伤害 ×1.25。已有或新买的站位强化词条会替代该位置的加成。', fx: { immediateSlotsUp: { slot2: 1, slot3: 1 } } },
    { id: 'gen_full_squad_mult', kind: 'general', name: '三军齐发', shortTag: '齐发', desc: '派满 3 名队员出战时，全队 +30%。', fx: { fullSquadPct: 0.3 } },
    { id: 'gen_few_squad',       kind: 'general', name: '孤军', shortTag: '孤军', desc: '只派 1–2 名队员出战时，全队 +30%。', fx: { fewSquadPct: 0.3 } },
    { id: 'gen_start_shield',    kind: 'general', name: '铁壁', shortTag: '铁壁', desc: '上场队员守值各 +4（纯防御）。', fx: { defPerUnit: 4 } },
    { id: 'gen_boss_vuln_open',  kind: 'general', name: '破甲', shortTag: '破甲', desc: '每场前 3 回合，Boss 处于易伤。', fx: { startBossVuln: true, bossVulnRounds: 3 } },
    { id: 'gen_max_hp_heal',     kind: 'general', name: '坚韧', shortTag: '坚韧', desc: '小队血量上限 +45，并立刻回满。', fx: { maxHpBonus: 45, immediateHeal: 999 } },
    { id: 'gen_wave_bounty',     kind: 'general', name: '战利', shortTag: '战利', desc: '此后每场胜利赏金 +1G。', fx: { rewardDeltaBonus: 1 } }
  ];

  // Ⅲ 阶通用 = 第 2 层元机制（docs/设计-第二层与通用进化.md 4.4）：只抽牌组里用得上的（该类别至少 2 件）
  const LAYER2_EVOLUTIONS = [
    { id: 'gen3_chime',    kind: 'general', tier3: true, cat: '开打时',  name: '鸣响', shortTag: '鸣响', desc: '队员的「开打时」技能触发 2 次。自身额外行动次数不变。', fx: { mods: { '开打时触发': 1 } } },
    { id: 'gen3_echo',     kind: 'general', tier3: true, cat: '被弃时',  name: '余音', shortTag: '余音', desc: '换牌弃掉队员时，该队员的被弃效果再触发 1 次。', fx: { mods: { '换牌触发': 1 } } },
    { id: 'gen3_night',    kind: 'general', tier3: true, cat: '回合末',  name: '长夜', shortTag: '长夜', desc: '队员和秘宝的「回合末」效果、剧毒结算各触发 2 次。铭文与强化词条次数不变。', fx: { mods: { '回合末触发': 1 } } },
    { id: 'gen3_requiem',  kind: 'general', tier3: true, cat: '退场时',  name: '安魂', shortTag: '安魂', desc: '队员退场时，自身的退场效果额外触发 1 次。', fx: { mods: { '退场时触发': 1 } } },
    { id: 'gen3_deep',     kind: 'general', tier3: true, cat: 'Boss负面', name: '深寒剧毒', shortTag: '深寒', desc: '给 Boss 施加的剧毒、冰霜翻倍；Boss 易伤时额外 +20%。', fx: { mods: { '负面翻倍': 1 } } },
    { id: 'gen3_bulwark',  kind: 'general', tier3: true, cat: '护盾',    name: '坚壁', shortTag: '坚壁', desc: '额外护盾翻倍。上阵守值和克莱尔「壁垒」提供的护盾按原值计算。', fx: { mods: { '护盾翻倍': 1 } } },
    { id: 'gen3_oath',     kind: 'general', tier3: true, cat: '自扣血',  name: '血誓', shortTag: '血誓', desc: '队员技能或秘宝主动扣血时，扣血量和本次出手伤害翻倍，至少留 1 血。扣至指定血量时只翻倍伤害。', fx: { mods: { '血誓': 1 } } },
    { id: 'gen3_destiny',  kind: 'general', tier3: true, cat: '判定',    name: '天命', shortTag: '天命', desc: '抛币正面概率翻倍，最高 90%。掷骰两次，取较高点数。', fx: { mods: { '概率翻倍': 1 } } },
    { id: 'gen3_chain',    kind: 'general', tier3: true, cat: '额外出手', name: '连环', shortTag: '连环', desc: '每回合首次指定出战位上的队员再动时，该队员额外出手 1 次。自身多行动不计。', fx: { mods: { '连环': 1 } } },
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
    let evos = Array.isArray(evolutions) ? evolutions : [];
    // 续玩时只更新艾达旧进化的展示文字，保留原有选项、效果和扩展字段。
    if (baseHero.id === 'hero_09') {
      const { w3, w6 } = HERO_EVOLUTIONS.hero_09;
      evos = evos.map(e => {
        const current = e?.id === w3.id ? w3 : w6.find(item => item.id === e?.id);
        return current && current.desc !== e.desc ? { ...e, desc: current.desc } : e;
      });
    }
    // 旧局内嵌了千术、复利的旧说明和效果。只刷新对应条目，保留其他进化和存档字段。
    if (['hero_03','hero_04','hero_07'].includes(baseHero.id)) {
      const current = HERO_EVOLUTIONS[baseHero.id].w6.find(e => e.route === 'A');
      evos = evos.map(e => {
        if (e?.id !== current.id || e === current) return e;
        const fx = { ...e.fx, ...current.fx };
        if (current.id === 'evo_h04_w6') delete fx.noInterestCap;
        if (current.id === 'evo_h07_w6') delete fx.poisonCarryCap;
        return { ...e, desc: current.desc, fx };
      });
    }
    // 英雄自带的被动效果（baseFx）与进化效果走同一套字段
    const fx = { ...(baseHero.baseFx || {}) };
    // 赎罪只解除当时已签的契约。按进化顺序重建，旧存档和后来新签的契约同样适用。
    const atoneAt = evos.findIndex(e => e?.fx?.atonement);
    for (const [index,evo] of evos.entries()) {
      if (index < atoneAt && evo?.kind === 'contract') continue;
      // Old saves embed the evolution effect as it was at selection time.
      const f = evo?.id === 'evo_h07_w6' ? HERO_EVOLUTIONS.hero_07.w6.find(x => x.id === evo.id).fx : (evo && evo.fx) || {};
      if (f.poisonCarryCap) fx.poisonCarryCap = f.poisonCarryCap;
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
      for (const k of ['bashChargeDouble', 'bashHalf', 'bashKeep', 'rainBreak', 'lynnPack', 'lynnSoloTriple', 'lynnPackRetrig', 'echoPick', 'echoAll', 'echoTrio',
        'pickDraw', 'climaxReplay', 'rotationPair', 'allowDupRelics', 'bloodLock', 'bloodShield', 'fortuneTopExtra', 'bladeIgnoreArmor']) if (f[k]) fx[k] = true;
      for (const k of ['bashChargesBonus', 'lynnLonePct', 'rainDebt', 'slotEngraveBonus', 'bonusInscripOption', 'fullEngravePct', 'poisonCarry', 'poisonTemper', 'bloodLowExtraAct', 'forcedWinPct', 'abyssPct', 'curseCards', 'bossDmgPct', 'blockHealPct']) {
        if (f[k]) fx[k] = (fx[k] || 0) + f[k];
      }
      if (f.maxInterest) h.maxInterest = f.maxInterest;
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
    validMeta, newerFormat, retainsRewards, rewardRegression, comparable, choiceOwner,
    HEROES_META,
    PREVIEW_HEROES_META,
    ALL_HEROES_META,
    HERO_GROUPS,
    THEME_PACKS_META,
    ASCENSIONS, battleAscension,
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
    ECONOMY
  };
  // The migration uses HEROES_META to resolve names from legacy endless records.
  window.MT.V14_META.manager = new MetaManager();
})(window.MT?.SaveStorage || (typeof localStorage !== 'undefined' ? localStorage : undefined));
