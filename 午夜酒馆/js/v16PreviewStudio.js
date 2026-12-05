// v16.6 Effect Preview Studio — Live Showcase for all 8 Pixel Maps, 8 Dynamic Weathers,
// 5 Celestial Eclipse Card Tiers (C -> SSS) + Seals, and MIT pixelfx Combat VFX!
(function () {
  window.MT = window.MT || {};

  const WEATHER_CATALOG = [
    { id: 'drizzle',       label: '夜雨',       group: 'everyday', desc: '像素斜雨 + 桥面水花' },
    { id: 'snow',          label: '飞雪',       group: 'everyday', desc: '多层像素飘雪' },
    { id: 'fireflies',     label: '萤火',       group: 'everyday', desc: '暖光萤火虫浮游' },
    { id: 'mist',          label: '幽雾',       group: 'everyday', desc: '低空漂移浓雾' },
    { id: 'blood_embers',  label: '血蚀余烬暴', group: 'fantasy',  desc: '血月压迫 + 疾风火星' },
    { id: 'arcane_storm',  label: '奥术紫电暴', group: 'fantasy',  desc: '暴雨 + 像素分叉落雷' },
    { id: 'meteor_shower', label: '星陨流星雨', group: 'fantasy',  desc: '斜掠金青像素流星' },
    { id: 'void_rift',     label: '虚空裂隙尘', group: 'fantasy',  desc: '反重力浮升虚空碎片' }
  ];

  const VFX_SHOWCASE = [
    { id: 'pfx_sword_slash',      label: '剑刃斩击', cat: '近战' },
    { id: 'pfx_double_slash',     label: '黄金双连', cat: '近战' },
    { id: 'pfx_heavy_cleave',     label: '烈焰重劈', cat: '近战' },
    { id: 'pfx_blood_claws',      label: '血爪撕裂', cat: '近战' },
    { id: 'pfx_scythe_reap',      label: '死神镰割', cat: '近战' },
    { id: 'pfx_shield_block',     label: '寒冰盾防', cat: '防御' },
    { id: 'pfx_crit_hit',         label: '金光暴击', cat: '冲击' },
    { id: 'pfx_ground_slam',      label: '裂地震击', cat: '冲击' },
    { id: 'pfx_acid_splash',      label: '剧毒溅射', cat: '剧毒' },
    { id: 'pfx_venom_blast',      label: '毒雾爆裂', cat: '剧毒' },
    { id: 'pfx_frost_nova',       label: '冰霜新星', cat: '冰霜' },
    { id: 'pfx_ice_shatter',      label: '碎冰爆破', cat: '冰霜' },
    { id: 'pfx_blood_drain',      label: '血契汲魂', cat: '暗影' },
    { id: 'pfx_dark_explosion',   label: '暗影湮灭', cat: '暗影' },
    { id: 'pfx_holy_smite',       label: '圣光惩戒', cat: '奥术' },
    { id: 'pfx_star_fall',        label: '星陨天降', cat: '奥术' },
    { id: 'pfx_lightning_strike', label: '雷霆落雷', cat: '雷电' },
    { id: 'pfx_flame_pillar',     label: '炎柱爆发', cat: '火焰' },
    { id: 'pfx_coin_drop',        label: '金币雨落', cat: '增益' },
    { id: 'pfx_plasma_death',     label: '终结处决', cat: '终结' }
  ];

  // 主将技能特效点播（按 HEROES_META 全部 12 位出战主将顺序排列，零复用通用单位特效）
  const HERO_SKILL_FX = {
    hero_01: {
      unitId: 'f1_spellbladeadept',
      live: true, // 直接跑局内 V14BattleStage + 局内同款 HUD，演出代码与战斗完全同一套
      items: [
        { kind: 'live_combo',  label: '完整连段（一手 9 段出手）', sub: '1/2/3 号位轮流出手 ×3 轮 → 每满 3 段依次触发 一斩 / 二斩 / 三斩', wide: true, primary: true },
        { kind: 'live_slash',  arg: 1, label: '一斩',       sub: '主将位显形拔刀 + 单道樱花剑气波' },
        { kind: 'live_slash',  arg: 2, label: '二斩 (×1.5)', sub: '双道交错剑气波 + 绯红闪屏' },
        { kind: 'live_slash',  arg: 3, label: '三斩 (×2.0)', sub: '三道剑气波 + 金樱满屏闪光' },
        { kind: 'live_step',   label: '+1 段出手',  sub: '下一位队员出手，飞樱充能剑势槽（满 3 段自动追斩）' },
        { kind: 'live_charge', arg: 0, label: '剑势充能',   sub: '受击处飞樱灌入左上角剑势槽' },
        { kind: 'live_charge', arg: 1, label: '充能 · 就绪', sub: '第 2 段后金樱就绪待发' },
        { kind: 'live_reset',  label: '重置状态',   sub: '清空剑势与追斩计数' }
      ]
    },
    hero_02: {
      unitId: 'f1_3rdgeneral',
      gauge: true,
      gaugeId: 'ace/aegis-gauge',
      gaugeLabel: '圣盾纹章槽（战斗左上角同款）',
      items: [
        { kind: 'aegis_combo', label: '完整连段分解', sub: '开场留盾 → 蓄力盾击 ×2 → Ⅱ阶破蓄力 ×4 → ⅢA 盾山半留 → ⅢB 盾转攻不碎盾', wide: true, primary: true },
        { kind: 'aegis_ward',  arg: 0, label: 'Ⅰ阶 开场留盾 (50%)', sub: '脚下冰蓝六棱城垛阵 + 圣光护盾柱' },
        { kind: 'aegis_ward',  arg: 1, label: 'ⅢA 盾山全留 (100%)', sub: '铂金双层城墙棱盾锁死全额护盾' },
        { kind: 'aegis_bash',  arg: 0, label: 'Ⅰ阶 盾击爆发 (×2碎盾)', sub: '巨型鸢盾猛撞 + 冰蓝碎晶飞溅' },
        { kind: 'aegis_bash',  arg: 1, label: 'Ⅱ阶 重锤破蓄 (×4破蓄)', sub: '重装圣锤砸碎敌方蓄力红环' },
        { kind: 'aegis_bash',  arg: 2, label: 'ⅢA 盾山镇压 (留半盾)', sub: '半壁金盾回流保留 + 棱晶震波' },
        { kind: 'aegis_bash',  arg: 3, label: 'ⅢB 盾转攻 (不碎盾!)', sub: '圣盾化黄金枪阵贯敌，护盾完好无损', wide: true }
      ]
    },
    hero_04: {
      unitId: 'f3_allomancer',
      gauge: true,
      gaugeId: 'ace/gilded-gauge',
      gaugeLabel: '鎏金天平槽（战斗左上角同款）',
      items: [
        { kind: 'gilded_combo', label: '完整连段分解', sub: '金币铸印 → 金币雨3枚 → Ⅱ阶破蓄金币雨 → ⅢA 透支赤红血契雨 → ⅢB 复利6枚满贯', wide: true, primary: true },
        { kind: 'gilded_mint',  arg: 0, label: 'Ⅰ阶 黄金铸印 (回金)', sub: '脚下八角金库阵 + 浮空旋转金币' },
        { kind: 'gilded_mint',  arg: 1, label: 'ⅢA 透支血契印 (负债)', sub: '猩红欠条锁链缠绕鎏金天平' },
        { kind: 'gilded_rain',  arg: { coins: 3, canBreak: 0, debt: 0 }, label: 'Ⅰ阶 金币雨 (3枚)', sub: '天降三道皇室金币流星轰顶' },
        { kind: 'gilded_rain',  arg: { coins: 5, canBreak: 1, debt: 0 }, label: 'Ⅱ阶 一掷千金 (破蓄力)', sub: '5枚重金巨币砸碎首领蓄力条' },
        { kind: 'gilded_rain',  arg: { coins: 6, canBreak: 1, debt: 1 }, label: 'ⅢA 透支豪雨 (负债6枚)', sub: '赤金血契硬币狂暴倾泻 (-20G)' },
        { kind: 'gilded_rain',  arg: { coins: 6, canBreak: 0, debt: 0 }, label: 'ⅢB 复利满贯 (6枚金雨)', sub: '金库满额利息 · 六星金柱齐落', wide: true }
      ]
    },
    hero_05: {
      unitId: 'f5_rancour',
      gauge: true,
      gaugeId: 'ace/eclipse-gauge',
      gaugeLabel: '孤狼日珥槽（战斗左上角同款）',
      items: [
        { kind: 'eclipse_combo', label: '完整连段分解', sub: '空槽狼嚎共鸣 → Ⅰ阶补位爪击 → Ⅱ阶孤狼撕裂 → ⅢA 独行三连扑杀 → ⅢB 头狼领群', wide: true, primary: true },
        { kind: 'eclipse_howl',  label: '空槽狼魂共鸣', sub: '空缺机位燃起琥珀日珥狼爪火柱' },
        { kind: 'eclipse_pounce', arg: 0, label: 'Ⅰ阶 补位利爪', sub: '琥珀斜向三道狼爪撕裂 + 火星迸射' },
        { kind: 'eclipse_pounce', arg: 1, label: 'Ⅱ阶 孤狼突袭', sub: '交叉双爪狂暴扑击 + 残影狼牙印' },
        { kind: 'eclipse_pounce', arg: 2, label: 'ⅢA/B 独行·头狼绝杀', sub: '白热耀金狼首咬合 + 三重裂空爪痕', wide: true }
      ]
    },
    hero_06: {
      unitId: 'f2_grandmasterzendo',
      gauge: true,
      gaugeId: 'ace/echo-gauge',
      gaugeLabel: '翡翠竖琴槽（战斗左上角同款）',
      items: [
        { kind: 'echo_combo',     label: '完整连段分解', sub: 'Ⅰ阶单槽回声丝带 → 回声重奏斩 → ⅢA 全槽翡翠交响 → ⅢB 三重回声终章', wide: true, primary: true },
        { kind: 'echo_ribbon',    arg: 0, label: 'Ⅰ/Ⅱ阶 翡翠音律传导', sub: '五线谱流光丝带跃迁 + 八分音符浮升' },
        { kind: 'echo_ribbon',    arg: 1, label: 'ⅢA/B 三重交响共鸣', sub: '金碧双色音浪贯通三机位琴弦' },
        { kind: 'echo_crescendo', arg: 0, label: 'Ⅰ阶 回声重奏冲击', sub: '受击点炸开翡翠音叉波纹与高音谱号' },
        { kind: 'echo_crescendo', arg: 1, label: 'ⅢB 三重回声终章 (×3)', sub: '三重扩音金环 + 竖琴光柱圣咏齐鸣', wide: true }
      ]
    },
    hero_07: {
      unitId: 'f4_blacksolus',
      gauge: true,
      gaugeId: 'ace/venom-gauge',
      gaugeLabel: '炼金毒瓶槽（战斗左上角同款）',
      items: [
        { kind: 'venom_combo',    label: '完整连段分解', sub: '叠毒充能 → Ⅰ阶主动催化翻倍 → 毒发蚀骨 → ⅢA 毒根永续晶簇 → ⅢB 淬毒普攻紫爆', wide: true, primary: true },
        { kind: 'venom_catalyze', label: 'Ⅰ/Ⅱ阶 主动催化 (毒×2)', sub: '倾倒翡翠烧瓶 + 双螺旋毒液沸腾翻倍' },
        { kind: 'venom_bloom',    arg: { root: 0, temper: 0 }, label: 'Ⅰ阶 剧毒发作跳伤', sub: '酸绿毒泡炸裂 + 骷髅毒雾升腾' },
        { kind: 'venom_bloom',    arg: { root: 1, temper: 0 }, label: 'ⅢA 毒根扎地 (永不清空)', sub: '脚下蔓延翡翠毒藤荆棘锁死毒层' },
        { kind: 'venom_bloom',    arg: { root: 0, temper: 1 }, label: 'ⅢB 淬毒穿刺 (附50%毒伤)', sub: '紫罗兰剧毒晶刺贯穿首领躯干', wide: true }
      ]
    },
    hero_03: {
      unitId: 'f2_altgeneral',
      gauge: true,
      gaugeId: 'ace/deal-gauge',
      gaugeLabel: '秘法牌扇槽（战斗左上角同款）',
      items: [
        { kind: 'deal_combo',   label: '完整连段分解', sub: '弃牌洗切 → Ⅱ阶3选1秘牌 → ⅢA 无限灵手 → ⅢB 谢幕回弃牌 → 满层飞牌绝杀', wide: true, primary: true },
        { kind: 'deal_shuffle', arg: 0, label: 'Ⅰ/Ⅱ阶 灵手洗牌换牌', sub: '洋红秘法扑克螺旋飞旋 + 命运抽选闪光' },
        { kind: 'deal_shuffle', arg: 1, label: 'ⅢB 谢幕返场洗切', sub: '鎏金王牌扇形展开，弃牌重返牌库' },
        { kind: 'deal_strike',  label: '高潮 · 秘法飞牌贯杀', sub: '高速旋转王牌切裂首领 + 四花色星芒爆散', wide: true }
      ]
    },
    hero_08: {
      unitId: 'f3_grandmasternoshrak',
      gauge: true,
      gaugeId: 'ace/rune-gauge',
      gaugeLabel: '星盘刻位槽（战斗左上角同款）',
      items: [
        { kind: 'rune_combo',   label: '完整连段分解', sub: 'Ⅰ阶单槽星刻 → 星纹共振斩 → Ⅱ阶双刻连携 → ⅢA 铭刻强化 ×2.5 → ⅢB 三槽星轨满阵', wide: true, primary: true },
        { kind: 'rune_leyline', arg: { dual: 0, formation: 0, amp: 0 }, label: 'Ⅰ阶 单槽星纹刻位', sub: '脚下亮起靛紫六芒星轨阵' },
        { kind: 'rune_leyline', arg: { dual: 1, formation: 0, amp: 1 }, label: 'Ⅱ/ⅢA 双刻铭文强化', sub: '双机位紫金星桥交汇 + 符文浮柱' },
        { kind: 'rune_leyline', arg: { dual: 1, formation: 1, amp: 0 }, label: 'ⅢB 三槽星轨大阵', sub: '全队三槽连成完整黄道星象仪' },
        { kind: 'rune_strike',  arg: 0, label: 'Ⅰ阶 刻位再动星击', sub: '紫晶星芒落雷贯顶' },
        { kind: 'rune_strike',  arg: 1, label: 'ⅢA 铭刻强化崩星击', sub: '双环黄金星盘坍缩轰击首领', wide: true }
      ]
    },
    hero_09: {
      unitId: 'f1_altgeneral',
      gauge: true,
      gaugeId: 'ace/vault-gauge',
      gaugeLabel: '古董轮盘槽（战斗左上角同款）',
      items: [
        { kind: 'vault_combo',  label: '完整连段分解', sub: 'Ⅰ阶双宝轮值 → 宝具光束齐射 → Ⅱ阶鉴宝升阶 → ⅢA 藏家三宝齐鸣 → ⅢB 凑对共振', wide: true, primary: true },
        { kind: 'vault_rotate', arg: { count: 2, pair: 0 }, label: 'Ⅰ阶 轮值唤醒 (2件遗物)', sub: '黄铜发条齿轮咬合 + 双古董浮空点亮' },
        { kind: 'vault_rotate', arg: { count: 3, pair: 0 }, label: 'ⅢA 藏家三宝齐转 (3件)', sub: '三枚传世圣物环绕星盘高速轮转' },
        { kind: 'vault_rotate', arg: { count: 2, pair: 1 }, label: 'ⅢB 凑对羁绊共鸣', sub: '同系双宝具架起翡翠鎏金共鸣拱桥' },
        { kind: 'vault_beam',   label: '传世宝具 · 棱镜射线', sub: '青铜星晷聚焦多棱圣光贯穿敌阵', wide: true }
      ]
    },
    hero_10: {
      unitId: 'f4_reaperninemoons',
      gauge: true,
      gaugeId: 'ace/abyss-gauge',
      gaugeLabel: '深渊契印槽（战斗左上角同款）',
      items: [
        { kind: 'abyss_combo', label: '完整连段分解', sub: 'Ⅰ阶缔结血契 → 契约镰割 → Ⅱ阶三印狂化 → ⅢA 深渊加注(4印) → ⅢB 赎罪净火洗礼', wide: true, primary: true },
        { kind: 'abyss_seal',  arg: 0, label: 'Ⅰ/ⅢA 深渊缔契黑炎', sub: '黑紫禁书阵裂开 + 猩红锁链契印烙下' },
        { kind: 'abyss_seal',  arg: 1, label: 'ⅢB 赎罪净火解契', sub: '苍白圣炎焚断黑锁，净化诅咒回血增伤' },
        { kind: 'abyss_reap',  label: '深渊契约 · 冥镰收割', sub: '新月黑曜死神巨镰横斩 + 噬魂紫电迸裂', wide: true }
      ]
    },
    hero_11: {
      unitId: 'f2_onnabugeisha',
      gauge: true,
      gaugeId: 'ace/higan-gauge',
      gaugeLabel: '彼岸红伞槽（战斗左上角同款）',
      items: [
        { kind: 'higan_combo',     label: '完整连段分解',     sub: '献祭 → 凝刃斩 → 残血再动 → 红伞锁 1 血 → 血盾罩 → 刀尖起舞 ×2', wide: true, primary: true },
        { kind: 'higan_pact',      arg: 0, label: 'Ⅰ阶 燃血献祭',   sub: '脚下曼珠沙华法阵 + 反重力凝血螺旋' },
        { kind: 'higan_retrigger', label: 'Ⅱ阶 残血再动',     sub: '双连环彼岸踏阵 + 朱金燕尾疾风翼 (+1动)' },
        { kind: 'higan_pact',      arg: 1, label: 'ⅢB 血盾红伞罩', sub: '头顶旋开十骨朱漆蛇目伞护罩 + 流苏光幕' },
        { kind: 'higan_slash',     arg: 1, label: 'Ⅰ阶 燃血凝刃 ×1.5', sub: '黑漆衬底朱金袈裟斩 + 绷断红丝绽彼岸花' },
        { kind: 'higan_slash',     arg: 2, label: 'ⅢA 刀尖起舞 ×2', sub: '1 血十字双斩 + 十骨蛇目伞轮 + 金蕊双冠彼岸花' },
        { kind: 'higan_parasol',   label: 'ⅢA 彼岸红伞 · 锁1血', sub: '绝境斜撑红伞弹反致命一击 + 檐口滴落血雨', wide: true }
      ]
    },
    hero_12: {
      unitId: 'neutral_mercgambitgirl',
      gauge: true,
      gaugeId: 'ace/dice-gauge',
      gaugeLabel: '霓虹星骰槽（战斗左上角同款）',
      items: [
        { kind: 'dice_combo',   label: '完整连段分解', sub: '未触发攒星运 → 星骰掷点 → Ⅱ阶双骰豪客 → ⅢA 天选必中虹彩骰 → ⅢB 头奖777大爆发', wide: true, primary: true },
        { kind: 'dice_roll',    arg: 0, label: 'Ⅰ/Ⅱ阶 霓虹星骰掷点', sub: '品红青电六面骰弹跳旋转 + 概率点数闪光' },
        { kind: 'dice_roll',    arg: 1, label: 'ⅢA 天选老千骰 (必中)', sub: '黄金六点锁死朝上 + 虹彩星环护航' },
        { kind: 'dice_jackpot', label: 'ⅢB 头奖 777 · 星彩满贯', sub: '三枚金7同轴定格 + 漫天霓虹星币礼花爆裂', wide: true }
      ]
    }
  };

  class PreviewStudio {
    constructor(app) {
      this.app = app;
      this.modal = document.getElementById('preview-studio-modal');
      this.isOpen = false;
      this.tab = 'scene'; // 'scene' | 'cards'

      this.mapId = 'mirror_lake';
      this.weather = 'arcane_storm';
      let savedTheme = '';
      try {
        savedTheme = (typeof localStorage !== 'undefined' && localStorage.getItem('mt_card_theme')) || '';
      } catch (_) {}
      savedTheme = savedTheme || document.documentElement.dataset.cardTheme || 'eclipse_tarot';
      this.cardTheme = ['clean_slab', 'clean_band', 'clean_tarot'].includes(savedTheme) ? 'eclipse_tarot' : savedTheme;
      document.documentElement.dataset.cardTheme = this.cardTheme;
      this.seals = { redSeal: false, glassBlade: false, ironPlated: false, greedBadge: false };
      this.sampleOffset = 0;

      this.rafId = 0;
      this.lastTs = 0;
      this.time = 0;
      this.activeVfx = [];
      this.bossFlash = 0;
      this.bossKnock = 0;
      this.heroAnimTimer = 0;
      this.lastVfxLabel = '点击右侧特效或上方任意卡牌即可在舞台预览';

      this.sceneBuf = document.createElement('canvas');
      this.sceneBuf.width = 860;
      this.sceneBuf.height = 300;
      this.sceneBufCtx = this.sceneBuf.getContext('2d');

      this.reflBuf = document.createElement('canvas');
      this.reflBuf.width = 860;
      this.reflBuf.height = 200;
      this.reflBufCtx = this.reflBuf.getContext('2d');

      this._bindChrome();
    }

    _bindChrome() {
      if (!this.modal) return;
      const closeBtn = document.getElementById('ps-close-btn');
      if (closeBtn) closeBtn.onclick = () => this.close();
      const tabScene = document.getElementById('ps-tab-scene');
      const tabCards = document.getElementById('ps-tab-cards');
      const tabHero = document.getElementById('ps-tab-hero');
      const tabSkill = document.getElementById('ps-tab-skill');
      const tabCardBack = document.getElementById('ps-tab-cardback');
      if (tabSkill) tabSkill.onclick = () => this.switchTab('skill');
      if (tabScene) tabScene.onclick = () => this.switchTab('scene');
      if (tabCards) tabCards.onclick = () => this.switchTab('cards');
      if (tabHero) tabHero.onclick = () => this.switchTab('hero');
      if (tabCardBack) tabCardBack.onclick = () => this.switchTab('cardback');
      this.modal.addEventListener('click', (ev) => {
        if (ev.target === this.modal) this.close();
      });
    }

    open(initialTab = 'skill') {
      if (!this.modal) return;
      const cur = this.app && this.app.run && this.app.run.waveScene;
      if (cur && cur.mapId) this.mapId = cur.mapId;
      if (cur && cur.weather) this.weather = cur.weather;

      this.isOpen = true;
      this.modal.classList.remove('hidden');
      this.switchTab(initialTab);
      this._startLoop();
    }

    close() {
      if (!this.modal) return;
      this.isOpen = false;
      this.modal.classList.add('hidden');
      this._stopLoop();
      this.activeVfx = [];
      if (this._gaugeUi) this._gaugeUi.stop();
      this._liveStop();
    }

    switchTab(tab) {
      const valid = ['skill', 'scene', 'cards', 'hero', 'cardback'];
      this.tab = valid.includes(tab) ? tab : 'skill';
      for (const k of valid) {
        const tEl = document.getElementById(`ps-tab-${k}`);
        const pEl = document.getElementById(`ps-pane-${k}`);
        if (tEl) tEl.classList.toggle('active', this.tab === k);
        if (pEl) pEl.classList.toggle('hidden', this.tab !== k);
      }
      if (this.tab !== 'skill' && this._gaugeUi) this._gaugeUi.stop();
      if (this.tab !== 'skill') this._liveStop();

      this.activeVfx = [];
      if (this.tab === 'scene') {
        this._renderSceneControls();
      } else if (this.tab === 'cards') {
        this._renderCardsPane();
      } else if (this.tab === 'skill') {
        this._renderSkillPane();
      } else if (this.tab === 'cardback') {
        this._renderCardBackPane();
      } else {
        this._renderHeroShowcasePane();
      }
    }

    _renderCardBackPane() {
      const pane = document.getElementById('ps-pane-cardback');
      if (!pane) return;
      const list = window.MT.CARD_BACKS || [];
      const curId = (window.MT.getCardBackId && window.MT.getCardBackId()) || (list[0] && list[0].id) || 'obsidian_crown';
      pane.innerHTML = `
        <div class="ps-cb-bar">
          <div class="ps-cb-bar-left">
            <span class="ps-cb-title">开包卡背挑选（点击任意一款立即设为当前开包卡背）</span>
          </div>
        </div>
        <div class="ps-cb-grid">
          ${list.map((b) => {
            const active = b.id === curId;
            return `
              <div class="ps-cb-item ${active ? 'is-active' : ''}" data-cb-pick="${b.id}">
                <div class="ps-cb-card-wrap">
                  <div class="ps-cb-back">
                    <img class="ps-cb-art" src="${b.src}" alt="${b.name}" draggable="false" />
                    <i class="ps-cb-sheen" aria-hidden="true"></i>
                    <i class="ps-cb-rim" aria-hidden="true"></i>
                  </div>
                </div>
                <div class="ps-cb-meta">
                  <div class="ps-cb-name-row">
                    <strong>${b.name}</strong>
                    <span class="ps-cb-tag">${b.tag}</span>
                  </div>
                  <p class="ps-cb-desc">${b.desc}</p>
                  <button type="button" class="ps-cb-use-btn ${active ? 'is-active' : ''}" data-cb-pick="${b.id}">
                    ${active ? '✓ 当前使用中' : '选用此卡背'}
                  </button>
                </div>
              </div>
            `;
          }).join('')}
        </div>
      `;
      pane.querySelectorAll('[data-cb-pick]').forEach((el) => {
        el.onclick = (e) => {
          e.stopPropagation();
          const id = el.dataset.cbPick;
          if (window.MT.setCardBackId) window.MT.setCardBackId(id);
          if (this.app && this.app.toast) {
            const obj = window.MT.getCardBackObj && window.MT.getCardBackObj(id);
            this.app.toast(`已切换卡背：${obj ? obj.name : id}`);
          }
          this._renderCardBackPane();
        };
      });
    }

    _renderHeroShowcasePane() {
      const pane = document.getElementById('ps-pane-hero');
      const M = window.MT.V14_META || {};
      const heroes = M.HEROES_META || [];
      if (!pane || !heroes.length) return;
      if (!this.previewHeroId) {
        this.previewHeroId = (this.app && this.app.run && this.app.run.hero && this.app.run.hero.id) || heroes[0].id;
      }
      const hero = heroes.find((h) => h.id === this.previewHeroId) || heroes[0];
      const evoCfg = (M.HERO_EVOLUTIONS && M.HERO_EVOLUTIONS[hero.id]) || {};
      const w3 = evoCfg.w3;
      const w6List = Array.isArray(evoCfg.w6) ? evoCfg.w6 : (evoCfg.w6 ? [evoCfg.w6] : []);

      pane.innerHTML = `
        <div class="ps-hero-left">
          <div class="ps-sec-label" style="margin-top:0;">选择主将（全部 ${heroes.length} 位厚涂立绘）</div>
          <div class="ps-hero-grid">
            ${heroes.map((h) => `
              <button type="button" class="ps-hero-pick ${h.id === hero.id ? 'active' : ''}" data-ps-hero="${h.id}">
                <img class="ps-hp-img" src="${h.portrait || ''}" alt="" style="object-position:${h.avatarPos || '50% 22%'};" />
                <div class="ps-hp-meta">
                  <span class="ps-hp-code">NO.${h.code || '01'}</span>
                  <strong class="ps-hp-name">${(h.name || '').replace(/^英雄\d+\s*·\s*/, '')}</strong>
                </div>
              </button>
            `).join('')}
          </div>
        </div>
        <div class="ps-hero-right">
          <div class="ps-hero-stage" style="--ps-h-acc:${hero.accent || '#ffd966'};">
            <div class="ps-hero-portrait-box">
              <img class="ps-hero-big-img" src="${hero.portrait || ''}" alt="" style="object-position:${hero.slicePos || '50% 20%'};" />
              <div class="ps-hero-big-label">
                <span>NO.${hero.code || '01'} · ${hero.codename || ''}</span>
                <strong>${hero.name || ''}</strong>
              </div>
            </div>
            <div class="ps-hero-info-col">
              <div class="ps-hero-trait"><span>初始被动</span><p>${hero.desc || ''}</p></div>
              ${w3 ? `<div class="ps-hero-trait is-ex"><span>W3 专属进化 · ${w3.name}</span><p>${w3.desc}</p></div>` : ''}
              ${w6List.map((w6) => `<div class="ps-hero-trait is-ex"><span>W6 路线${w6.route || ''} · ${w6.name}</span><p>${w6.desc}</p></div>`).join('')}
              <div class="ps-hero-btns">
                <button type="button" class="ps-act-btn primary" id="ps-btn-dnf-kill">▶ 播放 DNF 立绘 · 终结斩杀</button>
                <button type="button" class="ps-act-btn primary" id="ps-btn-dnf-evo">▶ 播放 DNF 立绘 · 主将觉醒</button>
                <button type="button" class="ps-act-btn" id="ps-btn-evo-w3">预览 W3 主将进化弹窗 (Ⅱ阶)</button>
                <button type="button" class="ps-act-btn" id="ps-btn-evo-w6">预览 W6 主将进化弹窗 (Ⅲ阶)</button>
              </div>
            </div>
          </div>
        </div>
      `;

      pane.querySelectorAll('[data-ps-hero]').forEach((btn) => {
        btn.onclick = () => {
          this.previewHeroId = btn.dataset.psHero;
          this._renderHeroShowcasePane();
        };
      });
      const fireCutIn = (title, kicker) => {
        if (this.app && this.app.playDnfAwakeningCutIn) {
          this.app.playDnfAwakeningCutIn(title, '', { hero, kicker, duration: 1080 });
        }
      };
      const bKill = document.getElementById('ps-btn-dnf-kill');
      if (bKill) bKill.onclick = () => fireCutIn('终结斩杀！', `NO.${hero.code || '01'} · ${hero.codename || ''} · LETHAL`);
      const bEvo = document.getElementById('ps-btn-dnf-evo');
      if (bEvo) bEvo.onclick = () => fireCutIn(`Ⅱ阶觉醒 · ${w3 ? w3.name : '主将突破'}`, `NO.${hero.code || '01'} · ${hero.codename || ''} · Ⅱ`);
      const btnW3 = document.getElementById('ps-btn-evo-w3');
      if (btnW3) btnW3.onclick = () => this.app && this.app.previewHeroEvolutionModal && this.app.previewHeroEvolutionModal(hero.id, 2);
      const btnW6 = document.getElementById('ps-btn-evo-w6');
      if (btnW6) btnW6.onclick = () => this.app && this.app.previewHeroEvolutionModal && this.app.previewHeroEvolutionModal(hero.id, 3);
    }

    _getAllHeroes() {
      const D = window.MT.V14_DATA || {};
      if (D.ALL_HERO_MAP) return Object.values(D.ALL_HERO_MAP);
      return [...(D.STARTER_TEMPLATES || []), ...(D.SHOP_HEROES || [])];
    }

    _getSampleSquad() {
      const D = window.MT.V14_DATA || {};
      const all = this._getAllHeroes();
      const bosses = D.BOSS_POOL || [];
      const heroes = [
        all.find((h) => h.tier === 'C') || all[0],
        all.find((h) => h.tier === 'A') || all[4],
        all.find((h) => h.tier === 'SSS') || all[all.length - 1]
      ].filter(Boolean);
      const boss = bosses[1] || bosses[0] || { unitId: 'boss_ironclad', name: '幻影构装' };
      return { heroes, boss };
    }

    _renderSceneControls() {
      const maps = window.MT.BATTLE_MAPS || [];
      const mapGrid = document.getElementById('ps-map-grid');
      if (mapGrid) {
        mapGrid.innerHTML = maps.map((m, idx) => `
          <button type="button" class="ps-chip ${m.id === this.mapId ? 'active' : ''}" data-map="${m.id}">
            <span class="ps-chip-num">0${idx + 1}</span>
            <span class="ps-chip-name">${m.name}</span>
          </button>
        `).join('');
        mapGrid.querySelectorAll('[data-map]').forEach((btn) => {
          btn.onclick = () => {
            this.mapId = btn.dataset.map;
            if (window.MT.getBattleMapImage) window.MT.getBattleMapImage(this.mapId);
            if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
            this._renderSceneControls();
          };
        });
      }

      const everydayGrid = document.getElementById('ps-weather-everyday');
      const fantasyGrid = document.getElementById('ps-weather-fantasy');
      const renderW = (list) => list.map((w) => `
        <button type="button" class="ps-chip ps-weather-chip ${w.group === 'fantasy' ? 'is-fantasy' : ''} ${w.id === this.weather ? 'active' : ''}" data-weather="${w.id}" title="${w.desc}">
          <span class="ps-chip-name">${w.label}</span>
          <span class="ps-chip-sub">${w.desc}</span>
        </button>
      `).join('');
      if (everydayGrid) everydayGrid.innerHTML = renderW(WEATHER_CATALOG.filter((w) => w.group === 'everyday'));
      if (fantasyGrid) fantasyGrid.innerHTML = renderW(WEATHER_CATALOG.filter((w) => w.group === 'fantasy'));

      document.querySelectorAll('#ps-pane-scene [data-weather]').forEach((btn) => {
        btn.onclick = () => {
          this.weather = btn.dataset.weather;
          if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
          this._renderSceneControls();
        };
      });

      const randomBtn = document.getElementById('ps-btn-random-scene');
      if (randomBtn) {
        randomBtn.onclick = () => {
          if (maps.length > 1) {
            const others = maps.filter((m) => m.id !== this.mapId);
            this.mapId = others[Math.floor(Math.random() * others.length)].id;
          }
          const wOthers = WEATHER_CATALOG.filter((w) => w.id !== this.weather);
          this.weather = wOthers[Math.floor(Math.random() * wOthers.length)].id;
          if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
          this._renderSceneControls();
        };
      }

      const applyBtn = document.getElementById('ps-btn-apply-scene');
      if (applyBtn) {
        const hasRun = Boolean(this.app && this.app.run);
        applyBtn.disabled = !hasRun;
        applyBtn.textContent = hasRun ? '应用到当前波' : '开局后可应用';
        applyBtn.onclick = () => {
          if (!this.app || !this.app.run) return;
          const mapCfg = window.MT.getBattleMapConfig ? window.MT.getBattleMapConfig(this.mapId) : null;
          const scene = {
            wave: this.app.run.wave || 1,
            mapId: this.mapId,
            mapName: mapCfg ? mapCfg.name : this.mapId,
            biome: (mapCfg && mapCfg.biome) || 'default',
            weather: this.weather
          };
          this.app.run.waveScene = scene;
          if (this.app.battleStage) {
            this.app.battleStage.mapCfg = mapCfg || this.app.battleStage.mapCfg;
            this.app.battleStage.biome = scene.biome;
            this.app.battleStage.weather = scene.weather;
            if (window.MT.getBattleMapImage) window.MT.getBattleMapImage(this.mapId);
          }
          if (this.app.tavernShopStage) {
            this.app.tavernShopStage.campMapId = this.mapId;
            this.app.tavernShopStage.campBiome = scene.biome;
            this.app.tavernShopStage.campWeather = scene.weather;
            this.app.tavernShopStage._campStatic = null;
          }
          const wObj = WEATHER_CATALOG.find((w) => w.id === this.weather);
          if (this.app.toast) {
            this.app.toast(`已切换场景：${scene.mapName} · ${wObj ? wObj.label : this.weather}`);
          }
        };
      }

      const canvas = document.getElementById('ps-scene-canvas');
      if (canvas && !canvas._psBound) {
        canvas._psBound = true;
        canvas.onclick = () => {
          const pick = VFX_SHOWCASE[Math.floor(Math.random() * VFX_SHOWCASE.length)];
          this._triggerVfx(pick.id, pick.label, 'scene');
        };
      }

      const mapCfg = window.MT.getBattleMapConfig ? window.MT.getBattleMapConfig(this.mapId) : null;
      const wObj = WEATHER_CATALOG.find((w) => w.id === this.weather);
      const caption = document.getElementById('ps-scene-caption');
      if (caption) {
        caption.innerHTML = `<b>${mapCfg ? mapCfg.name : this.mapId}</b><span>·</span><b>${wObj ? wObj.label : this.weather}</b><small>（点击画面可试放战斗特效）</small>`;
      }
    }

    _renderCardsPane() {
      const D = window.MT.V14_DATA || {};
      const all = this._getAllHeroes();
      const tiers = ['C', 'B', 'A', 'S', 'SSS'];
      const THEME_CATALOG = {
        eclipse_tarot: {
          label: '★ 融合·星蚀塔罗',
          titles: { C: 'C · 星尘手札', B: 'B · 青铜星图', A: 'A · 紫蚀星盘', S: 'S · 烫金日环', SSS: 'SSS · 黑日禁印' }
        },
        eclipse: {
          label: '现版·星蚀',
          titles: { C: 'C · 静谧星光', B: 'B · 蓝晶折光', A: 'A · 紫蚀星环', S: 'S · 黄金日环食', SSS: 'SSS · 黑日蚀暴' }
        },
        glass: {
          label: '1·教堂彩窗',
          titles: { C: 'C · 灰铅毛玻璃', B: 'B · 钴蓝尖拱窗', A: 'A · 紫罗兰玫瑰窗', S: 'S · 金箔圣坛窗', SSS: 'SSS · 神谕万花窗' }
        },
        tarot: {
          label: '2·炼金塔罗',
          titles: { C: 'C · 旧羊皮手札', B: 'B · 青铜星图尺', A: 'A · 秘银炼金阵', S: 'S · 烫金大阿卡纳', SSS: 'SSS · 猩红禁书印' }
        },
        gem: {
          label: '3·暗黑晶矿',
          titles: { C: 'C · 锻铁原矿', B: 'B · 寒冰海蓝晶', A: 'A · 裂隙紫水晶', S: 'S · 熔金太阳石', SSS: 'SSS · 虹彩星核镜' }
        },
        cyber: {
          label: '4·霓虹赛博',
          titles: { C: 'C · 灰终端', B: 'B · 青电矩阵', A: 'A · 紫电脉冲', S: 'S · 金频超载', SSS: 'SSS · 虹膜故障' }
        },
        ink: {
          label: '5·水墨描金',
          titles: { C: 'C · 淡墨宣纸', B: 'B · 青绿远山', A: 'A · 紫雾祥云', S: 'S · 金箔屏风', SSS: 'SSS · 朱砂流金' }
        },
        velvet: {
          label: '6·皇室织锦',
          titles: { C: 'C · 暗麻压线', B: 'B · 深蓝丝绒', A: 'A · 紫罗兰锦缎', S: 'S · 御用金丝绒', SSS: 'SSS · 绯红王袍' }
        }
      };
      const curThemeObj = THEME_CATALOG[this.cardTheme] || THEME_CATALOG.eclipse;
      const tierTitles = curThemeObj.titles;

      // Theme switcher + Seal toggles
      const sealsWrap = document.getElementById('ps-seals-bar');
      if (sealsWrap) {
        const sealDefs = [
          { key: 'redSeal',    label: '红印' },
          { key: 'glassBlade', label: '琉璃' },
          { key: 'ironPlated', label: '镀铁' },
          { key: 'greedBadge', label: '贪欲' }
        ];
        const themeBtns = Object.entries(THEME_CATALOG).map(([id, cfg]) => `
          <button type="button" class="ps-theme-btn ${this.cardTheme === id ? 'active' : ''}" data-card-theme-pick="${id}">${cfg.label}</button>
        `).join('');
        const appliedTheme = document.documentElement.dataset.cardTheme || 'eclipse_tarot';
        const isApplied = appliedTheme === this.cardTheme;
        sealsWrap.innerHTML =
          `<div class="ps-theme-strip">${themeBtns}<button type="button" class="ps-theme-apply ${isApplied ? 'applied' : ''}" id="ps-btn-apply-card-theme">${isApplied ? '已应用全局 ✓' : '应用到全局'}</button></div>` +
          `<div class="ps-seal-strip">` +
          sealDefs.map((s) => `
            <button type="button" class="ps-seal-btn ${this.seals[s.key] ? 'active' : ''}" data-seal="${s.key}">${s.label}</button>
          `).join('') +
          `<button type="button" class="ps-seal-btn ps-cycle-btn" id="ps-btn-cycle-cards">换队员 ↻</button></div>`;

        sealsWrap.querySelectorAll('[data-card-theme-pick]').forEach((btn) => {
          btn.onclick = () => {
            this.cardTheme = btn.dataset.cardThemePick;
            if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
            this._renderCardsPane();
          };
        });
        const applyBtn = document.getElementById('ps-btn-apply-card-theme');
        if (applyBtn) {
          applyBtn.onclick = () => {
            document.documentElement.dataset.cardTheme = this.cardTheme;
            try { localStorage.setItem('mt_card_theme', this.cardTheme); } catch (_) {}
            if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
            if (this.app && this.app.toast) this.app.toast(`已切换全局卡面风格：${curThemeObj.label}`);
            this._renderCardsPane();
          };
        }
        sealsWrap.querySelectorAll('[data-seal]').forEach((btn) => {
          btn.onclick = () => {
            const k = btn.dataset.seal;
            this.seals[k] = !this.seals[k];
            if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
            this._renderCardsPane();
          };
        });
        const cyc = document.getElementById('ps-btn-cycle-cards');
        if (cyc) {
          cyc.onclick = () => {
            this.sampleOffset += 1;
            if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
            this._renderCardsPane();
          };
        }
      }

      // 5 Tier Cards Showcase (tagged with data-card-theme so live CSS + Canvas update immediately!)
      const row = document.getElementById('ps-cards-row');
      if (row) row.dataset.cardTheme = this.cardTheme;
      if (row && this.app && this.app._unitCardInner) {
        const cardsHtml = tiers.map((tier) => {
          const pool = all.filter((h) => h.tier === tier);
          const base = pool.length ? pool[this.sampleOffset % pool.length] : all[0];
          if (!base) return '';
          const theme = (D.THEMES && D.THEMES[base.theme]) || { bg: 'rgba(255,217,102,0.18)' };
          const h = Object.assign({}, base, {
            uid: `preview_${tier}`,
            atk: this.seals.redSeal || this.seals.glassBlade ? base.atk + 25 : base.atk,
            baseAtk: base.atk,
            redSeal: this.seals.redSeal,
            glassBlade: this.seals.glassBlade,
            ironPlated: this.seals.ironPlated,
            greedBadge: this.seals.greedBadge
          });
          return `
            <div class="ps-card-col">
              <div class="ps-tier-label tier-${tier}">${tierTitles[tier]}</div>
              <div class="v14-card v14-card-tier-${tier} ps-preview-card" data-vfx="${base.vfx || 'pfx_sword_slash'}" data-name="${base.shortName || base.name}" style="--card-glow:${theme.bg}">
                ${this.app._unitCardInner(h, '', { packMode: true })}
              </div>
            </div>
          `;
        }).join('');
        row.innerHTML = cardsHtml;
        row.querySelectorAll('.v14-card-sprite').forEach((sp) => {
          if (this.app.sprites && this.app.sprites.createDomSprite) {
            sp.appendChild(this.app.sprites.createDomSprite(sp.dataset.unit, 'idle', 76));
          }
        });
        // Reuse the EXACT same 3D holographic pointer tilt & Celestial Eclipse canvas loop as Battle Hand!
        row.querySelectorAll('.ps-preview-card').forEach((cardEl) => {
          const isB = cardEl.classList.contains('v14-card-tier-B');
          const maxY = isB ? 8 : 15;
          const maxX = isB ? 6 : 12;
          if (!cardEl.classList.contains('v14-card-tier-C')) {
            cardEl.onpointermove = (ev) => {
              const rect = cardEl.getBoundingClientRect();
              if (!rect.width || !rect.height) return;
              cardEl._hoveringTilt = true;
              const nx = Math.max(-1, Math.min(1, ((ev.clientX - rect.left) / rect.width) * 2 - 1));
              const ny = Math.max(-1, Math.min(1, ((ev.clientY - rect.top) / rect.height) * 2 - 1));
              const ry = nx * maxY;
              const rx = -ny * maxX;
              cardEl.style.setProperty('--rx', `${rx.toFixed(2)}deg`);
              cardEl.style.setProperty('--ry', `${ry.toFixed(2)}deg`);
              cardEl.style.setProperty('--mx', `${(50 + nx * 42).toFixed(1)}%`);
              cardEl.style.setProperty('--my', `${(50 + ny * 42).toFixed(1)}%`);
              cardEl.style.setProperty('--sh-x', `${(-ry * 0.8).toFixed(1)}px`);
              cardEl.style.setProperty('--sh-y', `${(9 + rx * 0.6).toFixed(1)}px`);
            };
            cardEl.onpointerleave = () => {
              cardEl._hoveringTilt = false;
              if (isB) {
                cardEl.style.setProperty('--rx', '0deg');
                cardEl.style.setProperty('--ry', '0deg');
                cardEl.style.setProperty('--mx', '50%');
                cardEl.style.setProperty('--my', '35%');
              }
            };
          }
          cardEl.onclick = () => {
            const vfxId = cardEl.dataset.vfx || 'pfx_sword_slash';
            const nm = cardEl.dataset.name || '技能';
            this._triggerVfx(vfxId, `${nm} · ${vfxId}`, 'cards');
          };
        });
        if (this.app && this.app.startCardFxLoop) {
          this.app.startCardFxLoop();
        }
      }

      // VFX Buttons Grid
      const vfxGrid = document.getElementById('ps-vfx-grid');
      if (vfxGrid) {
        vfxGrid.innerHTML = VFX_SHOWCASE.map((v) => `
          <button type="button" class="ps-vfx-btn" data-vfx="${v.id}" data-label="${v.label}">
            <span class="ps-vfx-cat">${v.cat}</span>
            <span class="ps-vfx-name">${v.label}</span>
          </button>
        `).join('');
        vfxGrid.querySelectorAll('[data-vfx]').forEach((btn) => {
          btn.onclick = () => {
            this._triggerVfx(btn.dataset.vfx, btn.dataset.label, 'cards');
          };
        });
      }
      const vfxLabel = document.getElementById('ps-vfx-status');
      if (vfxLabel) vfxLabel.textContent = this.lastVfxLabel;
    }

    _triggerVfx(vfxId, label, mode) {
      const vfx = window.MT.vfx;
      if (!vfx) return;
      const fn = vfx.spawn || vfx.createInstance;
      if (!fn) return;
      const x = mode === 'scene' ? 660 : 340;
      const y = mode === 'scene' ? 228 : 112;
      const scale = mode === 'scene' ? 1.55 : 1.45;
      const inst = fn.call(vfx, vfxId, x, y, { scale });
      if (inst) this.activeVfx.push(inst);
      this.bossFlash = 0.16;
      this.bossKnock = 14;
      this.heroAnimTimer = 0.48;
      this.lastVfxLabel = `正在播放：${label}`;
      const vfxLabel = document.getElementById('ps-vfx-status');
      if (vfxLabel) vfxLabel.textContent = this.lastVfxLabel;
      if (this.app && this.app.audio && this.app.audio.playSlash) this.app.audio.playSlash();
    }

    _startLoop() {
      if (this.rafId) return;
      this.lastTs = performance.now();
      const tick = (now) => {
        if (!this.isOpen) { this.rafId = 0; return; }
        // 被 perf 限帧跳过的帧不能动 lastTs，否则跳过的时间整段丢失 → 24fps 限帧下 1× 实际只有约 0.4× 速
        if (window.MT.perf && !window.MT.perf.gate(this, 'bg')) {
          this.rafId = requestAnimationFrame(tick);
          return;
        }
        const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTs) / 1000));
        this.lastTs = now;
        this.time += dt;
        this._update(dt);
        if (this.tab === 'scene') this._renderSceneCanvas();
        else if (this.tab === 'skill' && !this._live) { this._updateSkill(dt); this._renderSkillCanvas(); }
        else if (this.tab === 'cards') this._renderVfxCanvas();
        this.rafId = requestAnimationFrame(tick);
      };
      this.rafId = requestAnimationFrame(tick);
    }

    _stopLoop() {
      if (this.rafId) {
        cancelAnimationFrame(this.rafId);
        this.rafId = 0;
      }
    }

    _update(dt) {
      if (this.bossFlash > 0) this.bossFlash = Math.max(0, this.bossFlash - dt);
      this.bossKnock *= Math.pow(0.001, dt);
      if (this.heroAnimTimer > 0) this.heroAnimTimer = Math.max(0, this.heroAnimTimer - dt);
      if (window.MT.vfx && window.MT.vfx.update) {
        for (let i = this.activeVfx.length - 1; i >= 0; i--) {
          window.MT.vfx.update(this.activeVfx[i], dt);
          if (this.activeVfx[i].done) this.activeVfx.splice(i, 1);
        }
      }
    }

    _renderSceneCanvas() {
      const canvas = document.getElementById('ps-scene-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;  // 860
      const H = canvas.height; // 484
      const bridgeY = Math.round(H * 0.56); // 271px — flat stone road center
      const t = this.time;

      const mapCfg = window.MT.getBattleMapConfig ? window.MT.getBattleMapConfig(this.mapId) : null;
      const mapImg = (mapCfg && window.MT.getBattleMapImage) ? window.MT.getBattleMapImage(mapCfg.id) : null;
      const hasMap = Boolean(mapImg && mapImg.complete && mapImg.naturalWidth > 0 && window.MT.drawBattleMapAligned);
      const layout = hasMap ? window.MT.getBattleMapLayout(mapCfg, H, bridgeY) : { shiftY: 0, waterY: bridgeY + 28 };
      const waterY = layout.waterY;

      // 1. Render Upper World (sky + weather + units standing squarely on stone road) into sceneBuf for water reflection
      const sctx = this.sceneBufCtx;
      sctx.save();
      sctx.imageSmoothingEnabled = false;
      sctx.clearRect(0, 0, W, this.sceneBuf.height);

      if (hasMap) {
        sctx.save();
        sctx.beginPath(); sctx.rect(0, 0, W, bridgeY + 18); sctx.clip();
        window.MT.drawBattleMapAligned(sctx, mapCfg, mapImg, W, H, bridgeY);
        sctx.restore();
      } else {
        const g = sctx.createLinearGradient(0, 0, 0, bridgeY);
        g.addColorStop(0, '#070912'); g.addColorStop(1, '#1b263b');
        sctx.fillStyle = g; sctx.fillRect(0, 0, W, bridgeY);
      }

      // Dynamic Weather on upper world
      if (window.MT.renderPixelWeather) {
        window.MT.renderPixelWeather(sctx, this.weather, t, W, bridgeY, {
          biome: (mapCfg && mapCfg.biome) || 'default',
          intensity: 1.0
        });
      }

      // Ground shadows + Sample Heroes & Boss standing dead-center on the stone road (y = bridgeY)
      const sprites = this.app && this.app.sprites;
      const { heroes, boss } = this._getSampleSquad();
      if (sprites && sprites.drawUnit) {
        const xs = [155, 275, 395];
        sctx.fillStyle = 'rgba(5, 4, 12, 0.54)';
        for (const ux of xs) {
          sctx.beginPath(); sctx.ellipse(ux, bridgeY + 2, 24, 5, 0, 0, Math.PI * 2); sctx.fill();
        }
        sctx.beginPath(); sctx.ellipse(Math.round(660 + this.bossKnock), bridgeY + 2, 36, 6, 0, 0, Math.PI * 2); sctx.fill();

        heroes.forEach((h, i) => {
          sprites.drawUnit(sctx, h.unitId, 'idle', t + i * 0.45, xs[i], bridgeY, {
            scale: 1.45,
            flipX: false,
            outlineColor: i === 2 ? '#ff5e8e' : i === 1 ? '#d48cff' : '#e6eefc'
          });
        });
        sprites.drawUnit(sctx, boss.unitId, 'idle', t, Math.round(660 + this.bossKnock), bridgeY, {
          scale: 1.88,
          flipX: true,
          flashWhite: this.bossFlash > 0 ? Math.min(0.85, this.bossFlash / 0.14) : 0,
          outlineColor: this.bossFlash > 0 ? '#ffffff' : '#f2f6ff'
        });
      }

      // Active pixelfx VFX
      if (window.MT.vfx && window.MT.vfx.draw) {
        for (const inst of this.activeVfx) window.MT.vfx.draw(sctx, inst);
      }
      sctx.restore();

      // 2. Composite Full Undistorted Map + Upper Units + Mirror-Lake Reflection strictly below waterY!
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.clearRect(0, 0, W, H);
      if (hasMap) {
        window.MT.drawBattleMapAligned(ctx, mapCfg, mapImg, W, H, bridgeY);
      }
      // Draw upper world (weather + units on road) cleanly down to bridgeY + 8
      ctx.drawImage(this.sceneBuf, 0, 0, W, bridgeY + 8, 0, 0, W, bridgeY + 8);

      // Lower Lake Reflection strictly below the bridge stone parapet (y >= waterY)
      const lakeH = Math.max(24, H - waterY);
      ctx.save();
      ctx.beginPath(); ctx.rect(0, waterY, W, lakeH); ctx.clip();
      const rctx = this.reflBufCtx;
      rctx.save();
      rctx.clearRect(0, 0, W, this.reflBuf.height);
      rctx.translate(0, lakeH);
      rctx.scale(1, -1);
      rctx.drawImage(this.sceneBuf, 0, bridgeY - lakeH, W, lakeH, 0, 0, W, lakeH);
      rctx.restore();

      ctx.globalAlpha = 0.40;
      for (let sy = 0; sy < lakeH; sy += 10) {
        const h = Math.min(10, lakeH - sy);
        const ripple = Math.round(Math.sin(sy * 0.09 + t * 3.4) * (1.2 + (sy / lakeH) * 2.0));
        ctx.drawImage(this.reflBuf, 0, sy, W, h, ripple, waterY + sy, W, h);
      }
      ctx.globalAlpha = 1;
      const wg = ctx.createLinearGradient(0, waterY, 0, H);
      wg.addColorStop(0, 'rgba(6, 10, 20, 0.22)');
      wg.addColorStop(1, 'rgba(4, 5, 12, 0.68)');
      ctx.fillStyle = wg;
      ctx.fillRect(0, waterY, W, lakeH);
      ctx.restore();
      ctx.restore();
    }

    // ─── 单将特效分解（按 HEROES_META 全 12 位出战主将顺序点播） ──────────────────
    _skillState() {
      if (!this._sk) {
        this._sk = {
          t: 0, speed: 1, queue: [], vfx: [], ghosts: [], texts: [],
          bossFlash: 0, bossKnock: 0, shake: 0, heroAnim: 0, heroAt: null, heroAtT: 0,
          count: 0, power: 0, handSlash: 0, comboToken: 0, gaugeOpts: {}, gaugeLabelTxt: '就绪'
        };
      }
      return this._sk;
    }

    _renderSkillPane() {
      const M = window.MT.V14_META || {};
      const heroes = (M.HEROES_META || []).filter((h) => Boolean(HERO_SKILL_FX[h.id]));
      const sk = this._skillState();
      if (!this.skillHeroId || !HERO_SKILL_FX[this.skillHeroId]) this.skillHeroId = heroes.length ? heroes[0].id : null;
      const heroWrap = document.getElementById('ps-skill-heroes');
      const btnWrap = document.getElementById('ps-skill-btns');
      const speedWrap = document.getElementById('ps-skill-speed');
      if (heroWrap) {
        heroWrap.innerHTML = heroes.length ? heroes.map((h) => `
          <button type="button" class="ps-chip ${h.id === this.skillHeroId ? 'active' : ''}" data-ps-skill-hero="${h.id}">
            <span class="ps-chip-num">NO.${h.code || ''}</span><span class="ps-chip-name">${h.name} · ${h.skillName || ''}</span>
          </button>`).join('') : '<div class="ps-skill-empty">还没有主将做了专属技能特效。</div>';
        heroWrap.querySelectorAll('[data-ps-skill-hero]').forEach((b) => {
          b.onclick = () => {
            if (this.skillHeroId !== b.dataset.psSkillHero) {
              this.skillHeroId = b.dataset.psSkillHero;
              const sk2 = this._skillState();
              sk2.gaugeOpts = {}; sk2.gaugeLabelTxt = '';
              this._skillPlay_reset();
              sk2.vfx = []; sk2.ghosts = []; sk2.texts = []; sk2.heroAt = null; sk2.heroAtT = 0; sk2.bossKnock = 0; sk2.bossAnim = 0;
            }
            this._renderSkillPane();
          };
        });
      }
      const cfg = HERO_SKILL_FX[this.skillHeroId];
      if (btnWrap) {
        btnWrap.innerHTML = cfg ? cfg.items.map((it, i) => `
          <button type="button" class="ps-act-btn ${(it.primary || it.kind === 'combo') ? 'primary' : ''} ${it.wide ? 'wide' : ''}" data-ps-skill-i="${i}">
            ▶ ${it.label}<small>${it.sub || ''}</small>
          </button>`).join('') : '';
        btnWrap.querySelectorAll('[data-ps-skill-i]').forEach((b) => {
          b.onclick = () => {
            const it = cfg.items[Number(b.dataset.psSkillI)];
            const fn = this[`_skillPlay_${it.kind}`];
            if (fn) fn.call(this, it.arg);
            this._skillStatus(`正在播放：${it.label}`);
          };
        });
      }
      if (speedWrap) {
        speedWrap.innerHTML = [0.25, 0.5, 1].map((v) => `<button type="button" class="ps-chip ${sk.speed === v ? 'active' : ''}" data-ps-skill-speed="${v}"><span class="ps-chip-name">${v}×</span></button>`).join('');
        speedWrap.querySelectorAll('[data-ps-skill-speed]').forEach((b) => {
          b.onclick = () => {
            sk.speed = Number(b.dataset.psSkillSpeed);
            if (this._live) this._live.stage.setSpeed(sk.speed);
            this._renderSkillPane();
          };
        });
      }
      const isLive = Boolean(cfg && cfg.live);
      const liveWrap = document.getElementById('ps-live-wrap');
      const oldCanvas = document.getElementById('ps-skill-canvas');
      if (liveWrap) liveWrap.classList.toggle('hidden', !isLive);
      if (oldCanvas) oldCanvas.classList.toggle('hidden', isLive);
      if (isLive) {
        if (this._gaugeUi) { this._gaugeUi.stop(); this._gaugeUi = null; }
        const gr = document.querySelector('#ps-pane-skill .ps-skill-gauge-row');
        if (gr) gr.style.display = 'none';
        if (this.isOpen && this.tab === 'skill') this._liveEnsure();
        if (!sk.statusSet) this._skillStatus('局内实景：直接运行战斗舞台与左上角同款 HUD，点右侧按钮播放。');
        return;
      }
      this._liveStop();
      const gaugeRow = document.querySelector('#ps-pane-skill .ps-skill-gauge-row');
      if (gaugeRow) {
        gaugeRow.style.display = '';
        gaugeRow.style.visibility = cfg && cfg.gauge ? 'visible' : 'hidden';
        const lbl = gaugeRow.querySelector('.ps-sec-label');
        if (lbl && cfg && cfg.gaugeLabel) lbl.textContent = cfg.gaugeLabel;
      }
      const targetGaugeId = (cfg && cfg.gaugeId) || 'ace/sakura-gauge';
      if (this._gaugeUi && this._gaugeEffectId !== targetGaugeId) {
        this._gaugeUi.stop();
        this._gaugeUi = null;
      }
      if (cfg && cfg.gauge && !this._gaugeUi && window.MT.vfx && window.MT.vfx.mountUi) {
        this._gaugeEffectId = targetGaugeId;
        this._gaugeUi = window.MT.vfx.mountUi(document.getElementById('ps-skill-gauge-canvas'), targetGaugeId, { flash: 0 });
      }
      this._skillSyncGauge();
      if (this._gaugeUi) this._gaugeUi.start();
      if (!sk.statusSet) this._skillStatus('点右侧按钮单测拆解特效。');
    }

    _skillStatus(text) {
      const el = document.getElementById('ps-skill-status');
      if (el) el.textContent = text;
      this._skillState().statusSet = true;
    }

    _skillGeo() {
      const R = 0.72, W = 860, floorY = 300;
      const heroHome = 190, bossX = 650;
      return { R, W, floorY, heroHome, bossX, hitX: bossX - 6 * R, hitY: floorY - 82 * R, fxScale: 1.65 * R, toX: bossX - 70 * R };
    }

    _skillAt(delay, fn) {
      const sk = this._skillState();
      sk.queue.push({ at: sk.t + delay, fn });
    }

    _skillSpawn(id, x, y, scale, opts = {}) {
      const vfx = window.MT.vfx;
      if (!vfx) return null;
      const inst = vfx.spawn(id, x, y, Object.assign({ scale }, opts));
      if (inst) this._skillState().vfx.push(inst);
      return inst;
    }

    _skillText(x, y, text, color, size) {
      this._skillState().texts.push({ x, y, text, color, size, t: 0, life: 0.9 });
    }

    _skillImpact(dmg, label, color = '#ffd966', flashCol = '#ffd078', big = false) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.bossFlash = 0.16;
      sk.bossKnock = Math.max(sk.bossKnock, (big ? 24 : 15) * G.R);
      sk.shake = Math.max(sk.shake, big ? 0.16 : 0.10);
      sk.shakeAmp = (big ? 7.4 : 4.6) * G.R;
      sk.hitstop = big ? 0.075 : 0.045;
      if (big) { sk.screenFlash = 0.15; sk.flashColor = flashCol; }
      if (this.app && this.app.audio && this.app.audio.tone) {
        this.app.audio.tone(big ? 235 : 185, 0.12, 'sawtooth', 0.06, 0, 92);
      }
      if (label) this._skillText(G.hitX - 10, G.hitY - 96 * G.R, label, color, big ? 26 : 21);
      if (dmg) this._skillText(G.hitX + 16, G.hitY - 52 * G.R, `-${dmg}`, '#ffe8a8', big ? 23 : 19);
    }

    _skillSyncGauge(flash = false) {
      const sk = this._skillState();
      const num = document.getElementById('ps-skill-gauge-num');
      const hid = this.skillHeroId;
      const defaults = {
        hero_01: [{ fill: Math.min(1, sk.count / 3), count: sk.count, every: 3, ready: sk.count === 2 ? 1 : 0 }, () => Math.round(sk.power).toLocaleString()],
        hero_02: [{ shieldFill: 0.72, armed: 1, keepAll: 0, charges: 1, maxCharges: 2, doubleBreak: 1 }, () => '🛡48 · ×4'],
        hero_04: [{ coins: 4, maxCoins: 6, armed: 1, canBreak: 1, inDebt: 0, compound: 0 }, () => '💰40G'],
        hero_05: [{ emptySlots: 2, branch: 1, soloTriple: 1 }, () => '空2槽·孤狼'],
        hero_06: [{ echoSlot: 0, echoAll: 0, trio: 0 }, () => '♪1号回声'],
        hero_07: [{ poisonFill: 0.65, armed: 1, rootFloor: 0, temper: 0 }, () => '🧪毒38'],
        hero_03: [{ exileFill: 0.6, climax: 1, infinite: 0, encore: 0 }, () => '🃏灵手就绪'],
        hero_08: [{ engraved: 2, amp: 1, formation: 0 }, () => '✦刻2槽'],
        hero_09: [{ relicFill: 0.75, appraise: 1, collector: 0, pair: 0 }, () => '⚙轮值2件'],
        hero_10: [{ pacts: 2, abyssAmp: 0, atone: 0 }, () => '⛧血契×2'],
        hero_11: [{ hpPct: sk.higanHpPct != null ? sk.higanHpPct : 0.28, tier: 3, lowReady: sk.higanLow != null ? sk.higanLow : 1, parasolState: sk.higanParasol != null ? sk.higanParasol : 1, dance1Hp: sk.higanDance ? 1 : 0, shieldMode: sk.higanShield ? 1 : 0 }, () => sk.higanDance ? '×2狂舞' : sk.higanShield ? '血盾' : '×1.5'],
        hero_12: [{ pityFill: 0.5, armed: 1, highRoller: 1, chosen: 0 }, () => '🎲星运+30%']
      };
      const entry = defaults[hid] || defaults.hero_01;
      const merged = Object.assign({}, entry[0], sk.gaugeOpts || {});
      if (this._gaugeUi) {
        Object.assign(this._gaugeUi.opts, merged);
        if (flash) this._gaugeUi.opts.flash = 1;
      }
      if (num) num.textContent = sk.gaugeLabelTxt || entry[1]();
      const g = document.querySelector('#ps-pane-skill .ps-skill-gauge');
      if (g) g.classList.toggle('ready', Boolean(merged.ready || merged.armed || merged.climax || merged.dance1Hp));
    }

    // ═══ 局内真实战斗舞台复用（live）：V14BattleStage + 局内 HUD 克隆，演出与战斗同一套代码 ═══
    _liveActive() {
      const cfg = HERO_SKILL_FX[this.skillHeroId];
      return Boolean(cfg && cfg.live && this.tab === 'skill' && this.isOpen);
    }

    _liveEnsure() {
      const M = window.MT.V14_META || {};
      if (this._live && this._live.heroId === this.skillHeroId) return this._live;
      this._liveStop();
      const wrap = document.getElementById('ps-live-wrap');
      const scaler = wrap && wrap.querySelector('.ps-live-scaler');
      if (!scaler || !window.MT.V14BattleStage) return null;
      const hero = (M.HEROES_META || []).find((h) => h.id === this.skillHeroId) || {};

      // 1) 1280×720 局内战斗视图：画布 + 局内顶栏 HUD 克隆（同 id 同 class，局内样式原样生效）+ 计分覆盖层
      const bv = document.createElement('div');
      bv.id = 'battle-view';
      bv.className = 'ps-live-bv';
      const cv = document.createElement('canvas');
      cv.className = 'ps-live-canvas'; cv.width = 1280; cv.height = 720;
      bv.appendChild(cv);
      for (const id of ['battle-top-bar', 'bt-boss-box']) {
        const src = document.getElementById(id);
        if (src) bv.appendChild(src.cloneNode(true));
      }
      const ov = document.createElement('canvas');
      ov.className = 'ps-live-overlay'; ov.width = 1280; ov.height = 720;
      bv.appendChild(ov);
      scaler.innerHTML = '';
      scaler.appendChild(bv);
      this._liveFillHud(bv, hero);

      // 2) 局内同一个战斗舞台类：1~3 号位队员 + 首领 + 当前地图天气
      const stage = new window.MT.V14BattleStage(cv, { hudRoot: bv, overlayCanvas: ov, preview: true });
      const { heroes, boss } = this._getSampleSquad();
      stage.start({ unitId: boss.unitId, name: boss.name }, 'default', hero, { mapId: this.mapId, weather: this.weather });
      stage.syncSlots(heroes.map((h, i) => ({ ...h, uid: `ps_live_${i}`, atk: h.atk || 30 })), { slot3Locked: false });
      const live = {
        heroId: this.skillHeroId, hero, stage, bv,
        gauge: { el: bv.querySelector('#bt-blade-gauge') },
        st: { heroPassive: { id: hero.id, evoFx: { ...(hero.baseFx || {}) } }, bladePower: 0, bladeCount: 0 },
        sim: { power: 0, count: 0, slashIndex: 0, turn: 0 },
        bossMaxHp: 9999, bossHp: 9999,
        chain: Promise.resolve()
      };
      this._live = live;
      stage.syncBossState({ bossHp: live.bossHp }, null);
      stage.setSpeed(this._skillState().speed);
      this._liveSetGauge(0, 0, false);
      this._liveLayout();
      if (!this._liveRO && window.ResizeObserver) {
        this._liveRO = new ResizeObserver(() => this._liveLayout());
        this._liveRO.observe(wrap);
      }
      return live;
    }

    _liveLayout() {
      const wrap = document.getElementById('ps-live-wrap');
      const scaler = wrap && wrap.querySelector('.ps-live-scaler');
      if (!scaler || !wrap.clientWidth) return;
      scaler.style.transform = `scale(${wrap.clientWidth / 1280})`;
    }

    _liveFillHud(bv, hero) {
      const q = (id) => bv.querySelector(`#${id}`);
      const acc = hero.accent || '#ffd966', acc2 = hero.accent2 || '#ff6e96';
      bv.style.setProperty('--bt-acc', acc);
      bv.style.setProperty('--bt-acc2', acc2);
      const avatar = q('bt-hero-avatar');
      if (avatar) { avatar.src = hero.portraitChar || hero.portrait || ''; avatar.style.objectPosition = hero.avatarPos || '50% 22%'; }
      const badge = q('bt-hero-tier-badge');
      if (badge) { badge.textContent = 'Ⅰ'; badge.classList.remove('is-evolved', 'is-max'); }
      const title = q('bt-title');
      if (title) title.innerHTML = `<span class="v15-hud-tag squad-hero-lbl">${hero.name || ''}</span>`;
      const sq = q('bt-squad-hp-text'); if (sq) sq.textContent = '100/100';
      ['bt-squad-hp-fill', 'bt-squad-hp-lag'].forEach((id) => { const e = q(id); if (e) e.style.width = '100%'; });
      const sh = q('bt-squad-shield-fill'); if (sh) sh.style.width = '0%';
      const wave = q('bt-wave-text'); if (wave) wave.textContent = '技能预览 · 局内实景';
      const round = q('bt-round-text'); if (round) round.textContent = hero.skillName || '';
      const pips = q('bt-wave-pips'); if (pips) pips.innerHTML = '';
      ['bt-hero-proc-toast', 'bt-hero-tip'].forEach((id) => { const e = q(id); if (e) e.classList.add('hidden'); });
      const { boss } = this._getSampleSquad();
      const bn = q('bt-boss-name'); if (bn) bn.textContent = boss.name || '';
      this._liveBossHud(bv, 1, 9999, 9999);
    }

    _liveBossHud(bv, pct, hp, max) {
      const txt = bv.querySelector('#bt-boss-hp-text');
      if (txt) txt.textContent = `${hp} / ${max}`;
      const bar = bv.querySelector('#bt-boss-hp-bar');
      if (!bar) return;
      const w = `${Math.max(0, Math.min(100, pct * 100))}%`;
      bar.innerHTML = `<div class="boss-hp-track"><div class="boss-hp-lag" style="width:${w}"></div><div class="boss-hp-fill" style="width:${w}"></div></div>`;
    }

    _liveStop() {
      const live = this._live;
      if (!live) return;
      this._live = null;
      live.stage.stop();
      if (live.gauge._bladeGaugeUi) live.gauge._bladeGaugeUi.stop();
      const scaler = document.querySelector('#ps-live-wrap .ps-live-scaler');
      if (scaler) scaler.innerHTML = '';
    }

    // 剑势槽刷新：直接调用局内 _syncHeroGauge（同一套槽位逻辑，只是目标换成预览里的 HUD 克隆）
    _liveSetGauge(power, count, slashed) {
      const live = this._live;
      if (!live || !this.app || !this.app._syncHeroGauge) return;
      live.st.bladePower = power;
      live.st.bladeCount = count;
      this.app._syncHeroGauge(live.st, slashed, live.gauge);
    }

    _liveEvery() {
      const live = this._live;
      return (live && live.st.heroPassive.evoFx.bladeEvery) || 3;
    }

    // 与局内 makePlayEventHooks 对应的钩子：剑势充能 / 追斩清槽走局内同一段代码
    _liveHooks() {
      const live = this._live;
      return {
        onBeforeBossDamage: async (ev) => {
          if (ev && ev.type === 'strike' && ev.bladeAfter !== undefined) {
            this.app.playBladeChargeForStrike(ev, live.stage, this._liveEvery(), (p, c, sl) => this._liveSetGauge(p, c, sl));
          }
        },
        onBossDamage: (dmg) => {
          live.bossHp -= Math.max(0, Number(dmg) || 0);
          if (live.bossHp <= live.bossMaxHp * 0.08) live.bossHp = live.bossMaxHp; // 预览首领不死，见底回满
          this._liveBossHud(live.bv, live.bossHp / live.bossMaxHp, live.bossHp, live.bossMaxHp);
        },
        onHeroSlash: async (ev) => { this._liveSetGauge(0, ev.bladeCountAfter || 0, true); },
        onHeroGaugeFlash: () => { if (this.app._syncHeroGauge) this.app._syncHeroGauge(live.st, true, live.gauge); },
        onSyncHud: () => {}
      };
    }

    // 按引擎同样的规则生成一段出手（v14Engine：每段把实际伤害的 bladePct 存进剑势，满 bladeEvery 段追斩，同一手第 n 刀 ×(1+n·step)）
    _liveStrikeEvents(slotIdx) {
      const live = this._live, sim = live.sim;
      const fx = live.st.heroPassive.evoFx;
      const u = live.stage.slotUnits[slotIdx];
      const dmg = 120 + Math.round(Math.random() * 90);
      sim.power += Math.round(dmg * (fx.bladePct || 0.3));
      sim.count += 1;
      const evs = [{ type: 'strike', slotIdx, dmg, baseAtk: dmg, baseMult: 1, heroName: u ? u.name : '', bladeAfter: sim.power, bladeCountAfter: sim.count }];
      if (sim.count >= this._liveEvery()) {
        sim.count = 0;
        evs.push(this._liveSlashEvent(slotIdx));
      }
      return evs;
    }

    _liveSlashEvent(slotIdx = 1) {
      const sim = this._live.sim;
      const fx = this._live.st.heroPassive.evoFx;
      if (sim.slashIndex >= 3) sim.slashIndex = 0; // 预览里一手最多演到三斩，之后从一斩重来
      const n = sim.slashIndex;
      const dmg = Math.max(1, Math.round(sim.power * (1 + n * (fx.bladeEscStep || 0.5))));
      sim.power = 0;
      sim.slashIndex = n + 1;
      return { type: 'hero_slash', idx: n + 1, dmg, slotIdx, bladeAfter: 0, bladeCountAfter: 0 };
    }

    // 串行排队播放（与局内一样一手一手地播）；tally=true 时套上局内的计分火焰
    _livePlay(buildEvents, tally = false) {
      const live = this._live;
      if (!live) return;
      live.chain = live.chain.then(async () => {
        if (this._live !== live) return;
        const evs = buildEvents();
        const hooks = this._liveHooks();
        if (tally) live.stage.beginScoringTally(live.bossHp, hooks);
        try { await live.stage.playEvents(evs, hooks); } catch (_) {}
        if (tally && this._live === live) live.stage.endScoringTally();
      });
    }

    _skillPlay_live_step() {
      if (!this._liveEnsure()) return;
      this._livePlay(() => {
        const sim = this._live.sim;
        const slot = sim.turn % 3;
        sim.turn += 1;
        return this._liveStrikeEvents(slot);
      });
    }

    _skillPlay_live_combo() {
      this._skillPlay_live_reset();
      if (!this._live) return;
      this._livePlay(() => {
        const evs = [];
        for (let k = 0; k < 9; k++) evs.push(...this._liveStrikeEvents(k % 3));
        return evs;
      }, true);
    }

    _skillPlay_live_slash(lv = 1) {
      if (!this._liveEnsure()) return;
      this._livePlay(() => {
        const sim = this._live.sim;
        sim.slashIndex = Math.max(0, Math.min(2, (lv || 1) - 1));
        sim.power = 160 + Math.round(Math.random() * 60);
        this._liveSetGauge(sim.power, this._liveEvery(), false);
        return [this._liveSlashEvent(1)];
      });
    }

    _skillPlay_live_charge(ready = 0) {
      const live = this._liveEnsure();
      if (!live) return;
      const every = this._liveEvery();
      const cnt = ready ? every - 1 : 1;
      const pwr = live.sim.power + 48;
      live.stage.spawnBladeCharge(Boolean(ready), () => this._liveSetGauge(pwr, cnt, false));
    }

    _skillPlay_live_reset() {
      const live = this._liveEnsure();
      if (!live) return;
      live.chain = Promise.resolve();
      Object.assign(live.sim, { power: 0, count: 0, slashIndex: 0, turn: 0 });
      live.bossHp = live.bossMaxHp;
      this._liveBossHud(live.bv, 1, live.bossHp, live.bossMaxHp);
      this._liveSetGauge(0, 0, false);
    }

    _skillPlay_reset() {
      const sk = this._skillState();
      sk.count = 0; sk.power = 0; sk.handSlash = 0; sk.busy = false;
      sk.queue = []; sk.comboToken++;
      this._skillSyncGauge();
    }

    // ─── 2. 克莱尔 (hero_02 · 盾击) ───
    _skillPlay_aegis_ward(keepAll = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.36;
      sk.gaugeOpts = { shieldFill: keepAll ? 1 : 0.55, armed: 1, keepAll: keepAll ? 1 : 0, charges: 1, maxCharges: keepAll ? 2 : 1, doubleBreak: 1 };
      sk.gaugeLabelTxt = keepAll ? '🛡盾山全留' : '🛡留盾50%';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_aegis_ward', G.heroHome, G.floorY, G.fxScale * 1.12, { fx: { keepAll: keepAll ? 1 : 0 } });
      this._skillText(G.heroHome, G.floorY - 122 * G.R, keepAll ? '🏰 盾山 · 护盾100%永续' : '🛡 坚壁 · 保留50%护盾', '#9ee8ff', 20);
    }
    _skillPlay_aegis_bash(mode = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.78; sk.heroAnim = 0.52;
      sk.gaugeOpts = { shieldFill: mode >= 2 ? (mode === 3 ? 0.9 : 0.45) : 0.05, armed: mode === 3 ? 1 : 0, keepAll: mode === 2 ? 1 : 0, charges: mode === 3 ? 1 : 0, maxCharges: 2, doubleBreak: mode === 1 ? 1 : 0 };
      sk.gaugeLabelTxt = ['盾击 ×2', '重锤 ×4破蓄', '盾山半留', '盾转攻·不碎'][mode] || '盾击';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_aegis_bash', G.hitX, G.floorY, G.fxScale * 1.18, { fx: { mode } });
      this._skillAt(0.14, () => {
        const labels = ['🛡 盾击爆发 ×2!', '🔨 重锤破蓄 ×4!', '🏰 盾山镇压(留半盾)!', '⚜ 盾转攻 · 不碎盾!'];
        this._skillImpact(220 + mode * 110, labels[mode], mode >= 2 ? '#ffd978' : '#9ee8ff', '#9ee8ff', mode >= 1);
      });
    }
    _skillPlay_aegis_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_aegis_ward(0)], [1.15, () => this._skillPlay_aegis_bash(0)], [2.35, () => this._skillPlay_aegis_bash(1)], [3.60, () => this._skillPlay_aegis_ward(1)], [4.65, () => this._skillPlay_aegis_bash(2)], [5.90, () => this._skillPlay_aegis_bash(3)]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 3. 维奥拉 (hero_04 · 金币雨) ───
    _skillPlay_gilded_mint(debt = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.36;
      sk.gaugeOpts = { coins: debt ? 6 : 4, maxCoins: 6, armed: 1, canBreak: 1, inDebt: debt ? 1 : 0, compound: debt ? 0 : 1 };
      sk.gaugeLabelTxt = debt ? '🩸负债-18G' : '💰铸印+12G';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_gilded_mint', G.heroHome, G.floorY, G.fxScale * 1.1, { fx: { debt: debt ? 1 : 0 } });
      this._skillText(G.heroHome, G.floorY - 122 * G.R, debt ? '⚖ 透支血契 (-20G上限)' : '💰 黄金铸印 +金币', debt ? '#ff647c' : '#ffd966', 20);
    }
    _skillPlay_gilded_rain(cfg = {}) {
      const sk = this._skillState(), G = this._skillGeo();
      const coins = cfg.coins || 4, canBreak = cfg.canBreak ? 1 : 0, debt = cfg.debt ? 1 : 0;
      sk.heroAnim = 0.48;
      sk.gaugeOpts = { coins, maxCoins: 6, armed: 1, canBreak, inDebt: debt, compound: !debt && coins >= 6 ? 1 : 0 };
      sk.gaugeLabelTxt = debt ? '🩸透支豪雨' : canBreak ? '💥千金破蓄' : `💰×${coins}枚`;
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_gilded_rain', G.hitX, G.floorY, G.fxScale * 1.18, { fx: { coins, canBreak, debt } });
      this._skillAt(0.18, () => {
        this._skillImpact(coins * 95, debt ? '🩸 透支血契豪雨!' : canBreak ? '💰 一掷千金 · 破蓄力!' : `💰 金币雨 ×${coins}!`, debt ? '#ff647c' : '#ffd966', '#ffd966', coins >= 5);
      });
    }
    _skillPlay_gilded_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_gilded_mint(0)], [1.10, () => this._skillPlay_gilded_rain({ coins: 3 })], [2.35, () => this._skillPlay_gilded_rain({ coins: 5, canBreak: 1 })], [3.65, () => this._skillPlay_gilded_mint(1)], [4.65, () => this._skillPlay_gilded_rain({ coins: 6, canBreak: 1, debt: 1 })], [6.00, () => this._skillPlay_gilded_rain({ coins: 6 })]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 4. 琳恩 (hero_05 · 补位) ───
    _skillPlay_eclipse_howl() {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.4;
      sk.gaugeOpts = { emptySlots: 2, branch: 1, soloTriple: 1 };
      sk.gaugeLabelTxt = '🐺空2槽·狂嗥';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_eclipse_howl', G.heroHome + 70 * G.R, G.floorY, G.fxScale * 1.12);
      this._skillText(G.heroHome + 40 * G.R, G.floorY - 124 * G.R, '🐺 空槽补位 · 孤狼共鸣!', '#ffb347', 21);
    }
    _skillPlay_eclipse_pounce(mode = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.76; sk.heroAnim = 0.52;
      sk.gaugeOpts = { emptySlots: mode >= 2 ? 2 : 1, branch: mode >= 1 ? 1 : 0, soloTriple: mode >= 2 ? 1 : 0 };
      sk.gaugeLabelTxt = ['补位×1.5', 'Ⅱ阶孤狼', 'Ⅲ阶独行×3'][mode] || '孤狼';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_eclipse_pounce', G.hitX, G.floorY, G.fxScale * (1.1 + mode * 0.08), { fx: { mode } });
      this._skillAt(0.13, () => {
        const labels = ['🐺 补位利爪!', '🐺 孤狼突袭 ×2!', '☀ 独行天狼 · 三连绝杀!'];
        this._skillImpact(240 + mode * 160, labels[mode], '#ffc45c', '#ffb347', mode >= 1);
      });
    }
    _skillPlay_eclipse_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_eclipse_howl()], [1.10, () => this._skillPlay_eclipse_pounce(0)], [2.30, () => this._skillPlay_eclipse_pounce(1)], [3.55, () => this._skillPlay_eclipse_pounce(2)]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 5. 尤莉 (hero_06 · 回声) ───
    _skillPlay_echo_ribbon(trio = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.4;
      sk.gaugeOpts = { echoSlot: 1, echoAll: trio ? 1 : 0, trio: trio ? 1 : 0 };
      sk.gaugeLabelTxt = trio ? '♬全槽三重奏' : '♪回声传导';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_echo_ribbon', G.heroHome + 46 * G.R, G.floorY, G.fxScale * 1.12, { fx: { spanX: 96, trio: trio ? 1 : 0 } });
      this._skillText(G.heroHome + 46 * G.R, G.floorY - 124 * G.R, trio ? '♬ 翡翠交响 · 全槽共鸣!' : '♪ 音律回声 +1动', '#5ef2d6', 20);
    }
    _skillPlay_echo_crescendo(trio = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.72; sk.heroAnim = 0.5;
      sk.gaugeOpts = { echoSlot: 2, echoAll: trio ? 1 : 0, trio: trio ? 1 : 0 };
      sk.gaugeLabelTxt = trio ? '♬终章×3!' : '♪重奏斩';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_echo_crescendo', G.hitX, G.hitY, G.fxScale * (trio ? 1.2 : 1.1), { fx: { trio: trio ? 1 : 0 } });
      this._skillAt(0.12, () => {
        this._skillImpact(trio ? 520 : 275, trio ? '♬ 三重回声终章 ×3!' : '♪ 回声重奏冲击!', '#68ffe0', '#5ef2d6', Boolean(trio));
      });
    }
    _skillPlay_echo_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_echo_ribbon(0)], [1.10, () => this._skillPlay_echo_crescendo(0)], [2.30, () => this._skillPlay_echo_ribbon(1)], [3.40, () => this._skillPlay_echo_crescendo(1)]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 6. 薇洛 (hero_07 · 催化) ───
    _skillPlay_venom_catalyze() {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.44;
      sk.gaugeOpts = { poisonFill: 1, armed: 0, rootFloor: 1, temper: 1 };
      sk.gaugeLabelTxt = '🧪催化×2!';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_venom_catalyze', G.hitX, G.floorY, G.fxScale * 1.16);
      this._skillAt(0.15, () => {
        this._skillImpact(310, '🧪 剧毒催化 · 层数翻倍!', '#7dff59', '#6eff47', true);
      });
    }
    _skillPlay_venom_bloom(cfg = {}) {
      const sk = this._skillState(), G = this._skillGeo();
      const root = cfg.root ? 1 : 0, temper = cfg.temper ? 1 : 0;
      sk.heroAnim = 0.4;
      sk.gaugeOpts = { poisonFill: 0.82, armed: 1, rootFloor: root, temper };
      sk.gaugeLabelTxt = temper ? '💜淬毒穿刺' : root ? '🌿毒根永续' : '🧪毒发蚀骨';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_venom_bloom', G.hitX, G.floorY, G.fxScale * 1.15, { fx: { root, temper } });
      this._skillAt(0.13, () => {
        const lbl = temper ? '💜 淬毒普攻 (+50%毒伤)!' : root ? '🌿 毒根扎地 · 永不衰减!' : '☠ 剧毒发作跳伤!';
        this._skillImpact(temper ? 420 : 250, lbl, temper ? '#d982ff' : '#7dff59', temper ? '#c864ff' : '#6eff47', Boolean(root || temper));
      });
    }
    _skillPlay_venom_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_venom_bloom({ root: 0, temper: 0 })], [1.20, () => this._skillPlay_venom_catalyze()], [2.50, () => this._skillPlay_venom_bloom({ root: 1, temper: 0 })], [3.80, () => this._skillPlay_venom_bloom({ root: 1, temper: 1 })]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 7. 莱拉 (hero_03 · 灵手) ───
    _skillPlay_deal_shuffle(encore = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.4;
      sk.gaugeOpts = { exileFill: encore ? 0.9 : 0.65, climax: 1, infinite: 1, encore: encore ? 1 : 0 };
      sk.gaugeLabelTxt = encore ? '🃏谢幕返牌' : '🃏灵手洗切';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_deal_shuffle', G.heroHome + 24 * G.R, G.floorY, G.fxScale * 1.14, { fx: { encore: encore ? 1 : 0 } });
      this._skillText(G.heroHome + 24 * G.R, G.floorY - 126 * G.R, encore ? '🎭 谢幕返场 · 弃牌归库!' : '🃏 灵手换牌 · 命运重抽!', '#ff7ad9', 20);
    }
    _skillPlay_deal_strike() {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.72; sk.heroAnim = 0.5;
      sk.gaugeOpts = { exileFill: 1, climax: 1, infinite: 1, encore: 1 };
      sk.gaugeLabelTxt = '♠王牌绝杀!';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_deal_strike', G.hitX, G.hitY, G.fxScale * 1.18);
      this._skillAt(0.12, () => {
        this._skillImpact(480, '♠ 秘法王牌 · 飞牌贯杀!', '#ff85e0', '#ff5cc8', true);
      });
    }
    _skillPlay_deal_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_deal_shuffle(0)], [1.20, () => this._skillPlay_deal_shuffle(1)], [2.40, () => this._skillPlay_deal_strike()]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 8. 塞拉 (hero_08 · 刻位) ───
    _skillPlay_rune_leyline(cfg = {}) {
      const sk = this._skillState(), G = this._skillGeo();
      const dual = cfg.dual ? 1 : 0, formation = cfg.formation ? 1 : 0, amp = cfg.amp ? 1 : 0;
      sk.heroAnim = 0.38;
      sk.gaugeOpts = { engraved: formation ? 3 : dual ? 2 : 1, amp, formation };
      sk.gaugeLabelTxt = formation ? '✦三槽星阵' : dual ? '✦双刻共鸣' : '✦1号星刻';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_rune_leyline', G.heroHome + 30 * G.R, G.floorY, G.fxScale * 1.15, { fx: { dual, formation, amp } });
      this._skillText(G.heroHome + 30 * G.R, G.floorY - 124 * G.R, formation ? '🌌 星轨满阵 · 全槽激活!' : dual ? '✦ 双槽星刻联动!' : '✦ 1号位星纹铭刻', '#c79bff', 20);
    }
    _skillPlay_rune_strike(amp = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.72; sk.heroAnim = 0.5;
      sk.gaugeOpts = { engraved: amp ? 2 : 1, amp: amp ? 1 : 0, formation: amp ? 1 : 0 };
      sk.gaugeLabelTxt = amp ? '✦铭刻崩星!' : '✦刻位再动';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_rune_strike', G.hitX, G.hitY, G.fxScale * (amp ? 1.2 : 1.1), { fx: { amp: amp ? 1 : 0 } });
      this._skillAt(0.13, () => {
        this._skillImpact(amp ? 510 : 280, amp ? '🌟 铭刻强化 · 崩星落雷!' : '✦ 星纹刻位 · 再动轰击!', amp ? '#ffe28a' : '#c79bff', '#b57cff', Boolean(amp));
      });
    }
    _skillPlay_rune_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_rune_leyline({ dual: 0, formation: 0, amp: 0 })], [1.10, () => this._skillPlay_rune_strike(0)], [2.25, () => this._skillPlay_rune_leyline({ dual: 1, formation: 0, amp: 1 })], [3.35, () => this._skillPlay_rune_leyline({ dual: 1, formation: 1, amp: 1 })], [4.50, () => this._skillPlay_rune_strike(1)]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 9. 艾达 (hero_09 · 轮值) ───
    _skillPlay_vault_rotate(cfg = {}) {
      const sk = this._skillState(), G = this._skillGeo();
      const count = cfg.count || 2, pair = cfg.pair ? 1 : 0;
      sk.heroAnim = 0.4;
      sk.gaugeOpts = { relicFill: count >= 3 ? 1 : 0.72, appraise: 1, collector: count >= 3 ? 1 : 0, pair };
      sk.gaugeLabelTxt = pair ? '⚙凑对共振' : `⚙轮值${count}宝`;
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_vault_rotate', G.heroHome + 20 * G.R, G.floorY, G.fxScale * 1.15, { fx: { count, pair } });
      this._skillText(G.heroHome + 20 * G.R, G.floorY - 124 * G.R, pair ? '🏺 凑对共振 · 双宝齐鸣!' : `⚙ 古董轮盘 · 唤醒 ${count} 件遗物!`, '#ffd478', 20);
    }
    _skillPlay_vault_beam() {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.72; sk.heroAnim = 0.5;
      sk.gaugeOpts = { relicFill: 1, appraise: 1, collector: 1, pair: 1 };
      sk.gaugeLabelTxt = '🏺宝具齐射!';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_vault_beam', G.hitX, G.hitY, G.fxScale * 1.18);
      this._skillAt(0.13, () => {
        this._skillImpact(465, '🏺 传世宝具 · 棱镜射线!', '#ffe082', '#ffd478', true);
      });
    }
    _skillPlay_vault_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_vault_rotate({ count: 2, pair: 0 })], [1.20, () => this._skillPlay_vault_beam()], [2.45, () => this._skillPlay_vault_rotate({ count: 3, pair: 0 })], [3.65, () => this._skillPlay_vault_rotate({ count: 2, pair: 1 })], [4.80, () => this._skillPlay_vault_beam()]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 10. 卡米拉 (hero_10 · 深渊契约) ───
    _skillPlay_abyss_seal(atone = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.4;
      sk.gaugeOpts = { pacts: atone ? 1 : 4, abyssAmp: atone ? 0 : 1, atone: atone ? 1 : 0 };
      sk.gaugeLabelTxt = atone ? '🕯赎罪净火' : '⛧血契×4';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_abyss_seal', G.heroHome, G.floorY, G.fxScale * 1.15, { fx: { atone: atone ? 1 : 0 } });
      this._skillText(G.heroHome, G.floorY - 124 * G.R, atone ? '🕯 赎罪净火 · 焚断诅咒!' : '⛧ 深渊缔契 · 禁忌加注!', atone ? '#ffe8b8' : '#d668ff', 20);
    }
    _skillPlay_abyss_reap() {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.76; sk.heroAnim = 0.54;
      sk.gaugeOpts = { pacts: 4, abyssAmp: 1, atone: 0 };
      sk.gaugeLabelTxt = '⛧冥镰收割!';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_abyss_reap', G.hitX, G.hitY, G.fxScale * 1.2);
      this._skillAt(0.13, () => {
        this._skillImpact(560, '⛧ 深渊冥镰 · 噬魂收割!', '#e07aff', '#b845ff', true);
      });
    }
    _skillPlay_abyss_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_abyss_seal(0)], [1.20, () => this._skillPlay_abyss_reap()], [2.55, () => this._skillPlay_abyss_seal(1)], [3.75, () => this._skillPlay_abyss_reap()]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 11. 红叶 (hero_11 · 彼岸红伞 · 燃血凝刃) ───
    _skillPlay_higan_pact(shield = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      const hx = sk.heroAt != null ? sk.heroAt : G.heroHome;
      sk.heroAnim = 0.36;
      sk.higanShield = Boolean(shield);
      sk.higanDance = false;
      sk.higanHpPct = shield ? 0.55 : 0.42;
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_higan_pact', hx, G.floorY, G.fxScale * (shield ? 1.12 : 1.06), { fx: { shield: shield ? 1 : 0 } });
      this._skillAt(0.14, () => {
        if (this.app && this.app.audio && this.app.audio.tone) {
          this.app.audio.tone(shield ? 520 : 392, 0.11, 'triangle', 0.06, 0, shield ? 780 : 587);
        }
        this._skillText(hx, G.floorY - 122 * G.R, shield ? '☂ 燃血 · 血盾护罩' : '✦ 燃血凝刃 ×1.5', shield ? '#ffd078' : '#ff5c72', 20);
      });
    }
    _skillPlay_higan_retrigger() {
      const sk = this._skillState(), G = this._skillGeo();
      const hx = sk.heroAt != null ? sk.heroAt : G.heroHome;
      sk.heroAnim = 0.42;
      sk.higanHpPct = 0.22; sk.higanLow = 1; sk.higanDance = false;
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_higan_retrigger', hx, G.floorY, G.fxScale * 1.1);
      this._skillAt(0.12, () => {
        if (this.app && this.app.audio && this.app.audio.tone) this.app.audio.tone(466, 0.10, 'triangle', 0.07, 0, 698);
        this._skillText(hx + 8, G.floorY - 128 * G.R, '残血再动 +1动!', '#ffd078', 22);
      });
    }
    _skillPlay_higan_slash(lv = 1) {
      const sk = this._skillState(), G = this._skillGeo();
      lv = lv >= 2 ? 2 : 1;
      sk.higanDance = lv >= 2;
      sk.higanHpPct = lv >= 2 ? 0.01 : 0.35;
      this._skillSyncGauge(true);
      const dist = G.toX - G.heroHome;
      for (let k = 1; k <= 3; k++) {
        sk.ghosts.push({ x: G.heroHome + dist * (k / 3), t: 0, life: 0.20, el: 0.07 * k, tint: k === 3 ? '#ffd078' : '#b81422', a: 0.30 + k * 0.13 });
      }
      sk.heroAt = G.toX; sk.heroAtT = 0.82; sk.heroAnim = 0.56;
      this._skillAt(0.08, () => {
        this._skillSpawn('pfx_ace_higan_slash', G.hitX, G.hitY, G.fxScale * (lv >= 2 ? 1.18 : 1.08), { fx: { level: lv } });
      });
      const hits = lv >= 2 ? [0.07, 0.18] : [0.10];
      hits.forEach((ht, h) => {
        this._skillAt(0.08 + ht, () => {
          const last = h === hits.length - 1;
          sk.bossFlash = 0.16;
          sk.bossKnock = Math.max(sk.bossKnock, (last ? (lv >= 2 ? 26 : 18) : 10) * G.R);
          sk.shake = Math.max(sk.shake, last ? 0.16 : 0.08);
          sk.shakeAmp = (last ? (lv >= 2 ? 8.2 : 5.5) : 3.2) * G.R;
          sk.hitstop = last ? (lv >= 2 ? 0.085 : 0.055) : 0.03;
          if (this.app && this.app.audio && this.app.audio.tone) {
            this.app.audio.tone(185 + lv * 28 + h * 42, 0.13, 'sawtooth', 0.055, 0, 92);
          }
          if (last) {
            const dmg = lv >= 2 ? 540 : 285;
            this._skillText(G.hitX - 10, G.hitY - 96 * G.R, lv >= 2 ? '刀尖起舞 ×2!' : '燃血凝刃 ×1.5', lv >= 2 ? '#ffd078' : '#ff5c72', lv >= 2 ? 28 : 23);
            this._skillText(G.hitX + 16, G.hitY - 52 * G.R, `-${dmg}`, '#ffe29a', lv >= 2 ? 24 : 20);
            if (lv >= 2) { sk.screenFlash = 0.15; sk.flashColor = '#ffd078'; }
          }
        });
      });
    }
    _skillPlay_higan_parasol() {
      const sk = this._skillState(), G = this._skillGeo();
      const guardX = G.heroHome + 118 * G.R;
      const parryX = G.heroHome + 148 * G.R;
      sk.higanParasol = 1; sk.higanDance = false; sk.higanHpPct = 0.26;
      this._skillSyncGauge();
      sk.heroAt = guardX; sk.heroAtT = 1.32; sk.heroAnim = 0.48;
      sk.bossAnim = 0.56;
      sk.bossKnock = -215 * G.R;
      this._skillAt(0.06, () => {
        this._skillSpawn('pfx_ace_higan_parasol', parryX, G.floorY, G.fxScale * 1.18);
      });
      this._skillAt(0.17, () => {
        sk.higanParasol = 2; sk.higanDance = true; sk.higanHpPct = 0.01;
        this._skillSyncGauge(true);
        sk.bossFlash = 0.16;
        sk.bossKnock = 26 * G.R;
        sk.hitstop = 0.09;
        sk.shake = 0.20;
        sk.shakeAmp = 7.6 * G.R;
        sk.screenFlash = 0.16;
        sk.flashColor = '#ffd078';
        if (this.app && this.app.audio && this.app.audio.tone) {
          this.app.audio.tone(587, 0.11, 'triangle', 0.08, 0, 880);
          this.app.audio.tone(294, 0.16, 'sine', 0.07, 0, 220);
        }
        this._skillText(parryX + 6, G.floorY - 146 * G.R, '☂ 彼岸红伞 · 锁住 1 血!', '#ffd078', 26);
      });
    }
    _skillPlay_higan_combo() {
      this._skillPlay_reset();
      const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_higan_pact(0)], [0.95, () => this._skillPlay_higan_slash(1)], [2.20, () => this._skillPlay_higan_retrigger()], [3.15, () => this._skillPlay_higan_parasol()], [5.05, () => this._skillPlay_higan_pact(1)], [6.10, () => this._skillPlay_higan_slash(2)]].forEach(([at, fn]) => this._skillAt(at, () => { if (sk.comboToken === tok) fn(); }));
    }

    // ─── 12. 洛蒂 (hero_12 · 星骰) ───
    _skillPlay_dice_roll(chosen = 0) {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.42;
      sk.gaugeOpts = { pityFill: chosen ? 1 : 0.65, armed: 1, highRoller: 1, chosen: chosen ? 1 : 0 };
      sk.gaugeLabelTxt = chosen ? '🎲天选必中!' : '🎲双骰掷点';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_dice_roll', G.heroHome + 32 * G.R, G.floorY, G.fxScale * 1.15, { fx: { chosen: chosen ? 1 : 0 } });
      this._skillText(G.heroHome + 32 * G.R, G.floorY - 124 * G.R, chosen ? '🎲 老千天选骰 · 100%必中!' : '🎲 星骰飞旋 · 幸运判定!', '#68f2ff', 20);
    }
    _skillPlay_dice_jackpot() {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAt = G.toX; sk.heroAtT = 0.76; sk.heroAnim = 0.54;
      sk.gaugeOpts = { pityFill: 1, armed: 1, highRoller: 1, chosen: 1 };
      sk.gaugeLabelTxt = '🎰777头奖!';
      this._skillSyncGauge(true);
      this._skillSpawn('pfx_ace_dice_jackpot', G.hitX, G.hitY, G.fxScale * 1.22);
      this._skillAt(0.14, () => {
        this._skillImpact(777, '🎰 JACKPOT 777 · 星彩满贯!', '#ffd966', '#ff66d9', true);
      });
    }
    _skillPlay_dice_combo() {
      this._skillPlay_reset(); const sk = this._skillState(), tok = sk.comboToken;
      [[0.08, () => this._skillPlay_dice_roll(0)], [1.20, () => this._skillPlay_dice_roll(1)], [2.40, () => this._skillPlay_dice_jackpot()]].forEach(([t, fn]) => this._skillAt(t, () => { if (sk.comboToken === tok) fn(); }));
    }

    _updateSkill(rawDt) {
      const sk = this._skillState();
      if (sk.hitstop > 0) { sk.hitstop -= rawDt; return; }
      const dt = rawDt * sk.speed;
      sk.t += dt;
      sk.queue.sort((a, b) => a.at - b.at);
      while (sk.queue.length && sk.queue[0].at <= sk.t) sk.queue.shift().fn();
      const vfx = window.MT.vfx;
      for (let i = sk.vfx.length - 1; i >= 0; i--) {
        vfx.update(sk.vfx[i], dt);
        if (sk.vfx[i].done) sk.vfx.splice(i, 1);
      }
      for (let i = sk.ghosts.length - 1; i >= 0; i--) { sk.ghosts[i].t += dt; if (sk.ghosts[i].t >= sk.ghosts[i].life) sk.ghosts.splice(i, 1); }
      for (let i = sk.texts.length - 1; i >= 0; i--) { sk.texts[i].t += dt; if (sk.texts[i].t >= sk.texts[i].life) sk.texts.splice(i, 1); }
      sk.bossFlash = Math.max(0, sk.bossFlash - dt);
      sk.bossAnim = Math.max(0, (sk.bossAnim || 0) - dt);
      sk.bossKnock *= Math.pow(0.002, dt);
      sk.shake = Math.max(0, sk.shake - dt);
      sk.screenFlash = Math.max(0, (sk.screenFlash || 0) - dt);
      sk.heroAnim = Math.max(0, sk.heroAnim - dt);
      if (sk.heroAtT > 0) { sk.heroAtT -= dt; if (sk.heroAtT <= 0) sk.heroAt = null; }
    }

    _renderSkillCanvas() {
      const canvas = document.getElementById('ps-skill-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width, H = canvas.height;
      const sk = this._skillState(), G = this._skillGeo();
      const cfg = HERO_SKILL_FX[this.skillHeroId];
      const sprites = this.app && this.app.sprites;
      const { boss } = this._getSampleSquad();
      const t = this.time;
      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#0a0b18'); bg.addColorStop(0.78, '#181a2e'); bg.addColorStop(1, '#090a12');
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
      if (sk.shake > 0) ctx.translate(Math.round((Math.random() - 0.5) * 2 * (sk.shakeAmp || 3)), Math.round((Math.random() - 0.5) * 2 * (sk.shakeAmp || 3) * 0.5));
      ctx.fillStyle = '#262a42'; ctx.fillRect(-10, G.floorY, W + 20, 6);
      ctx.fillStyle = '#141729'; ctx.fillRect(-10, G.floorY + 6, W + 20, H - G.floorY);
      for (let x = 0; x < W; x += 40) { ctx.fillStyle = '#0b0d18'; ctx.fillRect(x, G.floorY, 2, 20); }
      if (sprites && sprites.drawUnit && cfg) {
        ctx.fillStyle = 'rgba(4, 4, 10, 0.6)';
        const hx = sk.heroAt != null ? sk.heroAt : G.heroHome;
        ctx.beginPath(); ctx.ellipse(hx, G.floorY + 2, 24, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(G.bossX + sk.bossKnock, G.floorY + 2, 36, 6, 0, 0, Math.PI * 2); ctx.fill();
        if (boss && boss.unitId) {
          const bAtk = (sk.bossAnim || 0) > 0;
          sprites.drawUnit(ctx, boss.unitId, bAtk ? 'attack' : 'idle', t, Math.round(G.bossX + sk.bossKnock), G.floorY, {
            scale: 1.7, flipX: true, loop: !bAtk, elapsedOverride: bAtk ? Math.max(0, 0.56 - sk.bossAnim) : null,
            flashWhite: sk.bossFlash > 0 ? Math.min(0.85, sk.bossFlash / 0.14) : 0
          });
        }
        for (const gh of sk.ghosts) {
          sprites.drawUnit(ctx, cfg.unitId, 'attack', 0, gh.x, G.floorY, { scale: 2.08 * G.R, loop: false, elapsedOverride: gh.el, tintColor: gh.tint, alpha: gh.a * (1 - gh.t / gh.life) });
        }
        const atk = sk.heroAnim > 0;
        sprites.drawUnit(ctx, cfg.unitId, atk ? 'attack' : 'idle', t, hx, G.floorY, {
          scale: 2.08 * G.R, loop: !atk, elapsedOverride: atk ? Math.max(0, 0.48 - sk.heroAnim) : null
        });
      }
      const vfx = window.MT.vfx;
      if (vfx) for (const inst of sk.vfx) vfx.draw(ctx, inst);
      for (const tx of sk.texts) {
        const k = tx.t / tx.life;
        ctx.globalAlpha = 1 - Math.max(0, (k - 0.6) / 0.4);
        ctx.font = `bold ${tx.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4; ctx.strokeStyle = '#3a0a14';
        const y = tx.y - k * 24;
        ctx.strokeText(tx.text, tx.x, y);
        ctx.fillStyle = tx.color; ctx.fillText(tx.text, tx.x, y);
        ctx.globalAlpha = 1;
      }
      ctx.restore();
      if (sk.screenFlash > 0) {
        ctx.save(); ctx.globalAlpha = 0.16 * (sk.screenFlash / 0.14); ctx.fillStyle = sk.flashColor || '#ff8fb0'; ctx.fillRect(0, 0, W, H); ctx.restore();
      }
    }

    _renderVfxCanvas() {
      const canvas = document.getElementById('ps-vfx-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;  // 480
      const H = canvas.height; // 196
      const floorY = H - 30;
      const t = this.time;

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, '#090c18');
      bg.addColorStop(0.76, '#141c2e');
      bg.addColorStop(1, '#080912');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, W, H);

      // Stone floor strip
      ctx.fillStyle = '#242c42';
      ctx.fillRect(0, floorY, W, 6);
      ctx.fillStyle = '#141929';
      ctx.fillRect(0, floorY + 6, W, H - floorY - 6);
      for (let x = 0; x < W; x += 36) {
        ctx.fillStyle = '#0a0d17';
        ctx.fillRect(x, floorY, 2, 18);
      }

      const sprites = this.app && this.app.sprites;
      const { heroes, boss } = this._getSampleSquad();
      const hero = heroes[2] || heroes[0];
      if (sprites && sprites.drawUnit) {
        // Ground shadows
        ctx.fillStyle = 'rgba(4, 4, 10, 0.6)';
        ctx.beginPath(); ctx.ellipse(130, floorY + 2, 26, 5, 0, 0, Math.PI * 2); ctx.fill();
        ctx.beginPath(); ctx.ellipse(340 + this.bossKnock, floorY + 2, 38, 6, 0, 0, Math.PI * 2); ctx.fill();

        const hAnim = this.heroAnimTimer > 0 ? 'attack' : 'idle';
        if (hero && hero.unitId) {
          sprites.drawUnit(ctx, hero.unitId, hAnim, hAnim === 'attack' ? (0.48 - this.heroAnimTimer) : t, 130, floorY, {
            scale: 1.65,
            flipX: false,
            loop: hAnim !== 'attack',
            elapsedOverride: hAnim === 'attack' ? (0.48 - this.heroAnimTimer) : null,
            outlineColor: '#ffd966'
          });
        }
        if (boss && boss.unitId) {
          sprites.drawUnit(ctx, boss.unitId, 'idle', t, Math.round(340 + this.bossKnock), floorY, {
            scale: 1.9,
            flipX: true,
            flashWhite: this.bossFlash > 0 ? Math.min(0.85, this.bossFlash / 0.14) : 0,
            outlineColor: this.bossFlash > 0 ? '#ffffff' : '#ff8a9e'
          });
        }
      }

      if (window.MT.vfx && window.MT.vfx.draw) {
        for (const inst of this.activeVfx) window.MT.vfx.draw(ctx, inst);
      }
      ctx.restore();
    }
  }

  // Alternate & Fused 5-Tier Card Visual Themes: 'eclipse_tarot' | 'glass' | 'tarot' | 'gem' | 'cyber' | 'ink' | 'velvet'
  function paintAltCardTheme(theme, ctx, kind, W, H, cx, cy, t, dt, pts) {
    const tickPts = (speedMult = 1) => {
      if (!pts) return;
      pts.forEach((p) => {
        p.y += p.vy * dt * speedMult;
        p.x += (p.vx + Math.sin(t * 1.8 + p.ph) * 4) * dt;
        if (p.y < -3) { p.y = H + 2; p.x = Math.random() * W; }
        if (p.x < 0) p.x += W;
        if (p.x >= W) p.x -= W;
      });
    };

    if (theme === 'eclipse_tarot') {
      // ═══ FUSED EDITION: ECLIPSE × ALCHEMICAL TAROT (星蚀塔罗融合版 · 仅保留外框四线) ═══
      if (kind === 'C') {
        // C · 星尘手札: Aged sepia-slate parchment folio + corner notches + faint meridian crosshairs + warm lunar mist
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#2a221b'); bg.addColorStop(0.52, '#1b1716'); bg.addColorStop(1, '#0d0c10');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        // Subtle antique parchment vertical weave bands
        ctx.fillStyle = 'rgba(218, 194, 158, 0.035)';
        for (let x = 6; x < W - 6; x += 6) ctx.fillRect(x, 6, 2, H - 12);
        // Delicate corner notches (inner border removed)
        ctx.fillStyle = 'rgba(222, 198, 162, 0.55)';
        [[7, 7], [W - 9, 7], [7, H - 9], [W - 9, H - 9]].forEach(([x, y]) => ctx.fillRect(x, y, 2, 2));
        // Faint etched celestial meridian crosshair behind hero
        ctx.strokeStyle = 'rgba(206, 186, 156, 0.14)';
        ctx.lineWidth = 1;
        ctx.beginPath();
        ctx.moveTo(cx, 12); ctx.lineTo(cx, H - 28);
        ctx.moveTo(10, cy); ctx.lineTo(W - 10, cy);
        ctx.stroke();
        ctx.beginPath(); ctx.arc(cx, cy, 14, 0, Math.PI * 2); ctx.stroke();
        // Warm-silver candlelit mist behind sprite
        const mist = ctx.createRadialGradient(cx, cy, 2, cx, cy, 34);
        mist.addColorStop(0, `rgba(226, 214, 192, ${(0.24 + Math.sin(t * 1.5) * 0.04).toFixed(3)})`);
        mist.addColorStop(0.55, 'rgba(148, 136, 118, 0.10)');
        mist.addColorStop(1, 'rgba(20, 18, 22, 0)');
        ctx.fillStyle = mist; ctx.fillRect(0, 0, W, H);
        tickPts(0.75);
        if (pts) pts.forEach((p) => {
          const tw = 0.30 + 0.55 * (0.5 + 0.5 * Math.sin(t * 2.2 + p.ph));
          ctx.fillStyle = `rgba(232, 222, 204, ${tw.toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, 1);
        });
      } else if (kind === 'B') {
        // B · 青铜星图: Deep sapphire-bronze astrolabe + compass ticks + meridian arcs + slanted prism beam (inner borders removed)
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#0f2b44'); bg.addColorStop(0.52, '#0a1c30'); bg.addColorStop(1, '#050d18');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        // Slanted sapphire prism light beam
        const shift = Math.sin(t * 0.9) * 5;
        const b1 = ctx.createLinearGradient(0, 0, W, H);
        b1.addColorStop(0, 'rgba(98, 214, 255, 0)');
        b1.addColorStop(0.46, 'rgba(116, 228, 255, 0.16)');
        b1.addColorStop(0.62, 'rgba(204, 248, 255, 0.08)');
        b1.addColorStop(1, 'rgba(98, 214, 255, 0)');
        ctx.fillStyle = b1;
        ctx.beginPath();
        ctx.moveTo(W * 0.08 + shift, 0); ctx.lineTo(W * 0.42 + shift, 0);
        ctx.lineTo(W * 0.90 + shift, H); ctx.lineTo(W * 0.52 + shift, H);
        ctx.closePath(); ctx.fill();
        // Volumetric sapphire backlight
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 40);
        glow.addColorStop(0, `rgba(156, 236, 255, ${(0.42 + Math.sin(t * 2.1) * 0.07).toFixed(3)})`);
        glow.addColorStop(0.48, 'rgba(56, 168, 242, 0.22)');
        glow.addColorStop(1, 'rgba(8, 24, 52, 0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);
        // Slowly rotating bronze-sapphire astrolabe compass ring with 12 degree ticks + inner meridian diamond
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.14);
        ctx.strokeStyle = 'rgba(156, 232, 255, 0.54)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, 20.5, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(222, 196, 146, 0.38)';
        ctx.beginPath(); ctx.arc(0, 0, 16.5, 0, Math.PI * 2); ctx.stroke();
        for (let k = 0; k < 12; k++) {
          const a = (k / 12) * Math.PI * 2;
          const major = k % 3 === 0;
          ctx.strokeStyle = major ? 'rgba(232, 248, 255, 0.72)' : 'rgba(136, 214, 240, 0.42)';
          ctx.beginPath();
          ctx.moveTo(Math.cos(a) * (major ? 16 : 18), Math.sin(a) * (major ? 16 : 18));
          ctx.lineTo(Math.cos(a) * 22.5, Math.sin(a) * 22.5);
          ctx.stroke();
        }
        ctx.restore();
        tickPts(0.95);
        if (pts) pts.forEach((p, idx) => {
          const tw = 0.42 + 0.58 * (0.5 + 0.5 * Math.sin(t * 3.2 + p.ph));
          const ix = Math.round(p.x), iy = Math.round(p.y);
          ctx.fillStyle = tw > 0.8 ? `rgba(236,252,255,${tw.toFixed(2)})` : `rgba(124,218,255,${(tw * 0.92).toFixed(2)})`;
          if (idx % 4 === 0 && tw > 0.68) { ctx.fillRect(ix - 1, iy, 3, 1); ctx.fillRect(ix, iy - 1, 1, 3); }
          else ctx.fillRect(ix, iy, p.s, p.s);
        });
      } else if (kind === 'A') {
        // A · 紫蚀星盘: Royal amethyst nebula + rotating alchemical hexagram + segmented rune arcs (inner borders removed)
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#250e3c'); bg.addColorStop(0.52, '#2b104a'); bg.addColorStop(1, '#11061e');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        const ag = ctx.createRadialGradient(cx, cy, 4, cx, cy, 42);
        ag.addColorStop(0, `rgba(242, 188, 255, ${(0.58 + Math.sin(t * 2.5) * 0.1).toFixed(3)})`);
        ag.addColorStop(0.45, 'rgba(176, 82, 248, 0.34)');
        ag.addColorStop(1, 'rgba(22, 6, 42, 0)');
        ctx.fillStyle = ag; ctx.fillRect(0, 0, W, H);
        // Rotating alchemical hexagram + outer segmented eclipse rune arcs
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.22);
        ctx.strokeStyle = 'rgba(232, 184, 255, 0.48)';
        ctx.lineWidth = 1;
        const drawTri = (ph) => {
          ctx.beginPath();
          for (let i = 0; i <= 3; i++) {
            const a = (i / 3) * Math.PI * 2 + ph;
            const px = Math.cos(a) * 18.5, py = Math.sin(a) * 18.5;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        };
        drawTri(-Math.PI / 2); drawTri(Math.PI / 2);
        ctx.restore();
        ctx.strokeStyle = 'rgba(244, 204, 255, 0.72)';
        ctx.lineWidth = 1.3;
        for (let k = 0; k < 4; k++) {
          const st = (k * Math.PI) / 2 - t * 0.38;
          ctx.beginPath(); ctx.arc(cx, cy, 22.5, st, st + 0.92); ctx.stroke();
        }
        tickPts(1.0);
        if (pts) pts.forEach((p) => {
          const tw = 0.45 + 0.55 * (0.5 + 0.5 * Math.sin(t * 4.2 + p.ph));
          ctx.fillStyle = tw > 0.78 ? `rgba(252,238,255,${tw.toFixed(2)})` : `rgba(214,140,255,${(tw * 0.92).toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        });
      } else if (kind === 'S') {
        // S · 烫金日环: Major Arcana gilded velvet + 4 corner gold stars + golden annular eclipse & sunburst rays (inner borders removed)
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#362308'); bg.addColorStop(0.48, '#201305'); bg.addColorStop(1, '#0d0702');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        // Rotating volumetric golden god-rays
        ctx.save();
        ctx.translate(cx, cy);
        for (let i = 0; i < 10; i++) {
          const ang = (i / 10) * Math.PI * 2 + t * 0.22;
          const rayA = 0.09 + 0.05 * Math.sin(t * 2.4 + i * 1.3);
          ctx.fillStyle = `rgba(255, 224, 118, ${rayA.toFixed(3)})`;
          ctx.beginPath(); ctx.moveTo(0, 0);
          ctx.lineTo(Math.cos(ang - 0.13) * 78, Math.sin(ang - 0.13) * 78);
          ctx.lineTo(Math.cos(ang + 0.13) * 78, Math.sin(ang + 0.13) * 78);
          ctx.closePath(); ctx.fill();
        }
        ctx.restore();
        // 4 corner 4-point stars (inner borders removed)
        ctx.fillStyle = '#ffe89c';
        [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]].forEach(([sx, sy]) => {
          ctx.fillRect(sx - 3, sy, 7, 1); ctx.fillRect(sx, sy - 3, 1, 7);
        });
        // Radiant golden annular eclipse + subtle rotating alchemical hexagram inside
        const sg = ctx.createRadialGradient(cx, cy, 8, cx, cy, 44);
        sg.addColorStop(0, `rgba(255, 244, 182, ${(0.76 + Math.sin(t * 3.0) * 0.1).toFixed(3)})`);
        sg.addColorStop(0.45, 'rgba(255, 192, 58, 0.44)');
        sg.addColorStop(1, 'rgba(28, 14, 2, 0)');
        ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.16);
        ctx.strokeStyle = 'rgba(255, 232, 148, 0.52)';
        ctx.lineWidth = 1;
        const drawTriS = (ph) => {
          ctx.beginPath();
          for (let i = 0; i <= 3; i++) {
            const a = (i / 3) * Math.PI * 2 + ph;
            const px = Math.cos(a) * 20.5, py = Math.sin(a) * 20.5;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        };
        drawTriS(-Math.PI / 2); drawTriS(Math.PI / 2);
        ctx.restore();
        ctx.strokeStyle = '#fff5c8';
        ctx.lineWidth = 2.0;
        ctx.beginPath(); ctx.arc(cx, cy, 21.5, 0, Math.PI * 2); ctx.stroke();
        ctx.strokeStyle = 'rgba(255, 196, 64, 0.65)';
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(cx, cy, 25.5, 0, Math.PI * 2); ctx.stroke();
        tickPts(1.2);
        if (pts) pts.forEach((p) => {
          const tw = 0.5 + 0.5 * (0.5 + 0.5 * Math.sin(t * 4.5 + p.ph));
          ctx.fillStyle = tw > 0.78 ? `rgba(255,252,226,${tw.toFixed(2)})` : `rgba(255,212,84,${(tw * 0.94).toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        });
      } else if (kind === 'SSS') {
        // SSS · 黑日禁印: Original sleek Black Sun Eclipse Storm & rotating hexagram seal (remove corner + in SHOGUN_UI)
        const bg = ctx.createLinearGradient(0, 0, 0, H);
        bg.addColorStop(0, '#12030a'); bg.addColorStop(0.50, '#260614'); bg.addColorStop(1, '#360718');
        ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);
        if (!window.MT.SHOGUN_UI) {
          ctx.fillStyle = '#ffe89c';
          [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]].forEach(([sx, sy]) => {
            ctx.fillRect(sx - 3, sy, 7, 1); ctx.fillRect(sx, sy - 3, 1, 7);
          });
        }
        // Original sleek Black Sun aura
        const aura = ctx.createRadialGradient(cx, cy, 10, cx, cy, 40);
        aura.addColorStop(0, 'rgba(255, 232, 130, 0.94)');
        aura.addColorStop(0.32, 'rgba(255, 72, 112, 0.72)');
        aura.addColorStop(0.68, 'rgba(180, 18, 62, 0.30)');
        aura.addColorStop(1, 'rgba(40, 4, 18, 0)');
        ctx.fillStyle = aura; ctx.fillRect(0, 0, W, H);
        // Rotating crimson-gold alchemical hexagram seal orbiting outside the Black Sun
        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(t * 0.28);
        ctx.strokeStyle = 'rgba(255, 214, 118, 0.68)';
        ctx.lineWidth = 1;
        const drawTriX = (ph) => {
          ctx.beginPath();
          for (let i = 0; i <= 3; i++) {
            const a = (i / 3) * Math.PI * 2 + ph;
            const px = Math.cos(a) * 23, py = Math.sin(a) * 23;
            if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
          }
          ctx.stroke();
        };
        drawTriX(-Math.PI / 2); drawTriX(Math.PI / 2);
        ctx.beginPath(); ctx.arc(0, 0, 24.5, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
        // Original sleek Black Sun core & solar flares
        for (let i = 0; i < 16; i++) {
          const ang = (i / 16) * Math.PI * 2 + t * 0.55;
          const flare = 14 + Math.sin(t * 5.2 + i * 1.9) * 3.2 + (i % 2 ? 2.2 : 0);
          ctx.fillStyle = i % 2 === 0 ? '#ffd966' : '#ff4d7a';
          ctx.fillRect(Math.round(cx + Math.cos(ang) * flare) - 1, Math.round(cy + Math.sin(ang) * flare) - 1, 2, 2);
        }
        ctx.fillStyle = '#fff0b0'; ctx.beginPath(); ctx.arc(cx, cy, 13.5, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#ff3d6e'; ctx.beginPath(); ctx.arc(cx, cy, 12.6, 0, Math.PI * 2); ctx.fill();
        ctx.fillStyle = '#070208'; ctx.beginPath(); ctx.arc(cx, cy, 11.2, 0, Math.PI * 2); ctx.fill();
        // Whipping crimson-gold ember storm
        if (pts) pts.forEach((p) => {
          p.x += p.vx * dt; p.y += p.vy * dt;
          if (p.y < -4 || p.x > W + 4) {
            if (Math.random() < 0.5) { p.x = Math.random() * W * 0.7; p.y = H + 2; }
            else { p.x = -2; p.y = H * 0.35 + Math.random() * H * 0.65; }
          }
          const ix = Math.round(p.x), iy = Math.round(p.y);
          ctx.fillStyle = 'rgba(255, 58, 102, 0.65)'; ctx.fillRect(ix - 2, iy + 2, 2, 1);
          ctx.fillStyle = p.s > 1 ? '#fff4c2' : '#ff8aa8'; ctx.fillRect(ix, iy, p.s, p.s);
        });
      }
      return true;
    }

    if (theme === 'glass') {
      // ═══ THEME 1: STAINED GLASS CATHEDRAL (教堂彩窗风) ═══
      const pals = {
        C:   { top: '#1a1e2b', mid: '#121520', bot: '#090b12', panes: ['rgba(120,136,168,0.14)', 'rgba(92,106,136,0.10)'], lead: 'rgba(18,22,34,0.85)', glow: '168,186,216' },
        B:   { top: '#0c294a', mid: '#0b1e3b', bot: '#050e1f', panes: ['rgba(68,196,255,0.22)', 'rgba(42,146,218,0.16)', 'rgba(124,234,255,0.14)'], lead: 'rgba(8,18,34,0.88)', glow: '96,216,255' },
        A:   { top: '#2c0e4a', mid: '#1f0a38', bot: '#0d041a', panes: ['rgba(208,108,255,0.28)', 'rgba(142,52,224,0.22)', 'rgba(255,112,188,0.18)'], lead: 'rgba(16,6,28,0.9)', glow: '216,132,255' },
        S:   { top: '#4a2e08', mid: '#2c1904', bot: '#120902', panes: ['rgba(255,216,88,0.34)', 'rgba(235,148,36,0.26)', 'rgba(255,244,168,0.22)'], lead: 'rgba(28,16,4,0.88)', glow: '255,218,96' },
        SSS: { top: '#4a0c26', mid: '#24082c', bot: '#0d0414', panes: ['rgba(255,76,132,0.36)', 'rgba(255,214,88,0.30)', 'rgba(88,226,255,0.24)'], lead: 'rgba(18,4,14,0.9)', glow: '255,112,158' }
      };
      const pal = pals[kind] || pals.C;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pal.top); bg.addColorStop(0.55, pal.mid); bg.addColorStop(1, pal.bot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Diamond leaded glass lattice across card
      const cell = kind === 'C' ? 16 : 13;
      for (let gy = -cell; gy < H + cell; gy += cell) {
        for (let gx = -cell; gx < W + cell; gx += cell) {
          const idx = Math.abs(Math.floor(gx / cell) * 7 + Math.floor(gy / cell) * 13);
          const shimmer = 0.72 + 0.28 * Math.sin(t * 2.2 + idx * 0.9);
          ctx.fillStyle = pal.panes[idx % pal.panes.length];
          ctx.globalAlpha = shimmer;
          ctx.beginPath();
          ctx.moveTo(gx, gy - cell * 0.5);
          ctx.lineTo(gx + cell * 0.5, gy);
          ctx.lineTo(gx, gy + cell * 0.5);
          ctx.lineTo(gx - cell * 0.5, gy);
          ctx.closePath();
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = pal.lead;
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }

      // B+: Gothic pointed arch lead framing
      if (kind !== 'C') {
        ctx.strokeStyle = kind === 'S' ? 'rgba(255,224,124,0.58)' : kind === 'SSS' ? 'rgba(255,186,118,0.68)' : `rgba(${pal.glow},0.46)`;
        ctx.lineWidth = kind === 'S' || kind === 'SSS' ? 1.6 : 1.1;
        ctx.beginPath();
        ctx.moveTo(6, H - 10); ctx.lineTo(6, 26); ctx.quadraticCurveTo(6, 6, cx, 4);
        ctx.quadraticCurveTo(W - 6, 6, W - 6, 26); ctx.lineTo(W - 6, H - 10);
        ctx.stroke();
      }

      // A / S / SSS: Cathedral Rose Window geometry behind hero!
      if (kind === 'A' || kind === 'S' || kind === 'SSS') {
        const petals = kind === 'SSS' ? 12 : kind === 'S' ? 10 : 8;
        const rOut = kind === 'SSS' ? 26 : kind === 'S' ? 24 : 21;
        const rot = kind === 'SSS' ? t * 0.28 : kind === 'S' ? t * 0.14 : 0;
        const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, rOut + 16);
        glow.addColorStop(0, `rgba(${pal.glow}, ${kind === 'SSS' ? 0.65 : kind === 'S' ? 0.56 : 0.42})`);
        glow.addColorStop(1, 'rgba(0,0,0,0)');
        ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

        ctx.save();
        ctx.translate(cx, cy);
        ctx.rotate(rot);
        for (let i = 0; i < petals; i++) {
          const a0 = (i / petals) * Math.PI * 2;
          const a1 = ((i + 1) / petals) * Math.PI * 2;
          ctx.fillStyle = pal.panes[i % pal.panes.length];
          ctx.beginPath(); ctx.moveTo(0, 0); ctx.arc(0, 0, rOut, a0, a1); ctx.closePath(); ctx.fill();
          ctx.strokeStyle = pal.lead; ctx.lineWidth = 1.1; ctx.stroke();
        }
        ctx.strokeStyle = `rgba(${pal.glow}, 0.85)`;
        ctx.lineWidth = 1.4;
        ctx.beginPath(); ctx.arc(0, 0, rOut, 0, Math.PI * 2); ctx.stroke();
        ctx.beginPath(); ctx.arc(0, 0, rOut * 0.52, 0, Math.PI * 2); ctx.stroke();
        ctx.restore();
      }

      // S / SSS: Diagonal sunlit cathedral shafts piercing through glass
      if (kind === 'S' || kind === 'SSS') {
        const shift = Math.sin(t * 1.1) * 6;
        const beam = ctx.createLinearGradient(0, 0, W, H);
        beam.addColorStop(0, 'rgba(255,244,188,0)');
        beam.addColorStop(0.45, kind === 'SSS' ? 'rgba(255,224,148,0.22)' : 'rgba(255,232,142,0.20)');
        beam.addColorStop(1, 'rgba(255,244,188,0)');
        ctx.fillStyle = beam;
        ctx.beginPath();
        ctx.moveTo(W * 0.1 + shift, 0); ctx.lineTo(W * 0.46 + shift, 0);
        ctx.lineTo(W * 0.92 + shift, H); ctx.lineTo(W * 0.56 + shift, H);
        ctx.closePath(); ctx.fill();
      }

      tickPts(kind === 'SSS' ? 1.3 : 0.9);
      if (pts) {
        pts.forEach((p, i) => {
          const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.5 + p.ph));
          ctx.fillStyle = kind === 'SSS' && i % 3 === 0 ? `rgba(138,238,255,${tw.toFixed(2)})` : `rgba(${pal.glow},${tw.toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        });
      }
      return true;
    }

    if (theme === 'tarot') {
      // ═══ THEME 2: ALCHEMICAL TAROT & PARCHMENT (炼金塔罗风 — echoes Sdorica portraits!) ═══
      const pals = {
        C:   { top: '#241d17', mid: '#1a1410', bot: '#100c09', line: 'rgba(182,158,126,0.34)', acc: '#c9b496', glow: '188,164,128' },
        B:   { top: '#17232c', mid: '#101920', bot: '#090e13', line: 'rgba(126,196,214,0.44)', acc: '#9ee4f5', glow: '116,204,228' },
        A:   { top: '#261830', mid: '#1b1024', bot: '#0e0814', line: 'rgba(216,162,248,0.52)', acc: '#e8c4ff', glow: '210,148,255' },
        S:   { top: '#2b2010', mid: '#1a1308', bot: '#0d0904', line: 'rgba(255,214,108,0.68)', acc: '#ffe699', glow: '255,214,108' },
        SSS: { top: '#3a0d1a', mid: '#240710', bot: '#100308', line: 'rgba(255,198,108,0.78)', acc: '#ffe499', glow: '255,108,136' }
      };
      const pal = pals[kind] || pals.C;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pal.top); bg.addColorStop(0.55, pal.mid); bg.addColorStop(1, pal.bot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Subtle parchment / velvet vignette + double-ruled Tarot inner border
      ctx.strokeStyle = pal.line;
      ctx.lineWidth = 1;
      ctx.strokeRect(4.5, 4.5, W - 9, H - 9);
      if (kind !== 'C') {
        ctx.strokeRect(7.5, 7.5, W - 15, H - 15);
      }

      // Warm central tarot radiance
      const rad = ctx.createRadialGradient(cx, cy, 4, cx, cy, kind === 'C' ? 28 : 42);
      rad.addColorStop(0, `rgba(${pal.glow}, ${kind === 'C' ? 0.16 : kind === 'B' ? 0.28 : kind === 'A' ? 0.40 : 0.56})`);
      rad.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = rad; ctx.fillRect(0, 0, W, H);

      // B+: Celestial astrolabe meridian arcs & degree ticks
      if (kind !== 'C') {
        ctx.save();
        ctx.translate(cx, cy);
        const r1 = kind === 'SSS' ? 25 : kind === 'S' ? 23 : kind === 'A' ? 21 : 17;
        ctx.strokeStyle = pal.line;
        ctx.lineWidth = 1;
        ctx.beginPath(); ctx.arc(0, 0, r1, 0, Math.PI * 2); ctx.stroke();

        // A / S / SSS: Rotating Alchemical Hexagram / Astrolabe Geometry!
        if (kind === 'A' || kind === 'S' || kind === 'SSS') {
          ctx.rotate(t * (kind === 'SSS' ? 0.34 : 0.18));
          const drawPoly = (sides, r, phase) => {
            ctx.beginPath();
            for (let i = 0; i <= sides; i++) {
              const a = (i / sides) * Math.PI * 2 + phase;
              const px = Math.cos(a) * r, py = Math.sin(a) * r;
              if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
            }
            ctx.stroke();
          };
          ctx.strokeStyle = kind === 'SSS' ? 'rgba(255,214,118,0.72)' : pal.line;
          drawPoly(3, r1 - 1, -Math.PI / 2);
          drawPoly(3, r1 - 1, Math.PI / 2);
          if (kind === 'S' || kind === 'SSS') {
            ctx.beginPath(); ctx.arc(0, 0, r1 + 4, 0, Math.PI * 2); ctx.stroke();
            for (let k = 0; k < 8; k++) {
              const a = (k / 8) * Math.PI * 2;
              const px = Math.round(Math.cos(a) * (r1 + 4));
              const py = Math.round(Math.sin(a) * (r1 + 4));
              ctx.fillStyle = pal.acc;
              ctx.fillRect(px - 1, py - 1, 2, 2);
            }
          }
        }
        ctx.restore();
      }

      // Corner 4-point tarot gold stars on S / SSS
      if (kind === 'S' || kind === 'SSS') {
        const corners = [[10, 10], [W - 10, 10], [10, H - 10], [W - 10, H - 10]];
        ctx.fillStyle = pal.acc;
        for (const [sx, sy] of corners) {
          ctx.fillRect(sx - 3, sy, 7, 1);
          ctx.fillRect(sx, sy - 3, 1, 7);
        }
      }

      tickPts(kind === 'SSS' ? 1.25 : 0.8);
      if (pts) {
        pts.forEach((p) => {
          const tw = 0.32 + 0.68 * (0.5 + 0.5 * Math.sin(t * 3.0 + p.ph));
          ctx.fillStyle = `rgba(${pal.glow}, ${tw.toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        });
      }
      return true;
    }

    if (theme === 'gem') {
      // ═══ THEME 3: OBSIDIAN FORGE & GEMCRAFT (暗黑晶矿风 — zero circles, pure faceted crystal & molten veins!) ═══
      const pals = {
        C:   { top: '#1d2026', mid: '#13151a', bot: '#090a0e', facet: 'rgba(148,162,186,0.10)', vein: 'rgba(156,170,196,0.22)', glow: '164,178,202' },
        B:   { top: '#0c2336', mid: '#081726', bot: '#040a14', facet: 'rgba(92,212,255,0.16)',  vein: 'rgba(128,232,255,0.45)', glow: '102,222,255' },
        A:   { top: '#241036', mid: '#170924', bot: '#0a0412', facet: 'rgba(202,114,255,0.18)', vein: 'rgba(224,148,255,0.58)', glow: '208,124,255' },
        S:   { top: '#291708', mid: '#170c04', bot: '#0a0502', facet: 'rgba(255,186,58,0.18)',  vein: 'rgba(255,214,88,0.82)',  glow: '255,198,64' },
        SSS: { top: '#1a0a24', mid: '#14081e', bot: '#09040e', facet: 'rgba(255,96,158,0.18)',  vein: 'rgba(136,242,255,0.78)', glow: '255,118,176' }
      };
      const pal = pals[kind] || pals.C;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pal.top); bg.addColorStop(0.55, pal.mid); bg.addColorStop(1, pal.bot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Angular crystal facet planes (geometric polygonal sheen, no round rings!)
      const sweep = Math.sin(t * (kind === 'SSS' ? 2.4 : 1.3));
      const facets = [
        [[0, 0], [W * 0.62, 0], [W * 0.28, H * 0.48], [0, H * 0.34]],
        [[W, 0], [W * 0.56, 0], [W * 0.78, H * 0.52], [W, H * 0.38]],
        [[0, H], [W * 0.38, H * 0.58], [W * 0.72, H], [0, H]]
      ];
      facets.forEach((poly, i) => {
        ctx.fillStyle = kind === 'SSS'
          ? (i === 0 ? 'rgba(255,86,148,0.22)' : i === 1 ? 'rgba(92,232,255,0.20)' : 'rgba(255,218,96,0.20)')
          : pal.facet;
        ctx.globalAlpha = 0.55 + 0.45 * Math.sin(t * 2.0 + i * 2.1);
        ctx.beginPath();
        poly.forEach(([px, py], idx) => idx === 0 ? ctx.moveTo(px, py) : ctx.lineTo(px, py));
        ctx.closePath();
        ctx.fill();
      });
      ctx.globalAlpha = 1;

      // Central crystalline glow
      const glow = ctx.createRadialGradient(cx, cy, 4, cx, cy, 38);
      glow.addColorStop(0, `rgba(${pal.glow}, ${kind === 'C' ? 0.14 : kind === 'B' ? 0.34 : kind === 'A' ? 0.42 : 0.60})`);
      glow.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = glow; ctx.fillRect(0, 0, W, H);

      // A / S / SSS: Glowing crystalline fracture veins / molten gold fissures!
      if (kind === 'A' || kind === 'S' || kind === 'SSS') {
        const pulse = 0.68 + 0.32 * Math.sin(t * 3.4);
        ctx.save();
        ctx.strokeStyle = pal.vein;
        ctx.globalAlpha = pulse;
        ctx.lineWidth = kind === 'S' || kind === 'SSS' ? 1.5 : 1.1;
        const cracks = [
          [[2, 18], [16, 26], [24, 38], [cx - 8, cy]],
          [[W - 2, 22], [W - 14, 32], [W - 22, 44], [cx + 8, cy + 2]],
          [[10, H - 14], [22, H - 28], [cx - 4, cy + 12]],
          [[W - 8, H - 18], [W - 20, H - 30], [cx + 6, cy + 10]]
        ];
        cracks.forEach((ptsArr) => {
          ctx.beginPath();
          ptsArr.forEach(([x, y], idx) => idx === 0 ? ctx.moveTo(x, y) : ctx.lineTo(x, y));
          ctx.stroke();
        });
        ctx.restore();
      }

      // SSS: Diagonal iridescent prism wave sweeping across obsidian facets
      if (kind === 'SSS') {
        const px = ((t * 34) % (W + 40)) - 20;
        const prism = ctx.createLinearGradient(px - 18, 0, px + 18, H * 0.6);
        prism.addColorStop(0, 'rgba(255,76,142,0)');
        prism.addColorStop(0.35, 'rgba(255,86,154,0.28)');
        prism.addColorStop(0.50, 'rgba(255,238,148,0.34)');
        prism.addColorStop(0.65, 'rgba(102,238,255,0.28)');
        prism.addColorStop(1, 'rgba(102,238,255,0)');
        ctx.fillStyle = prism;
        ctx.fillRect(0, 0, W, H);
      }

      tickPts(kind === 'S' || kind === 'SSS' ? 1.35 : 0.9);
      if (pts) {
        pts.forEach((p, i) => {
          const tw = 0.4 + 0.6 * (0.5 + 0.5 * Math.sin(t * 4.2 + p.ph + sweep));
          ctx.fillStyle = kind === 'SSS'
            ? (i % 3 === 0 ? `rgba(255,236,142,${tw.toFixed(2)})` : i % 3 === 1 ? `rgba(255,96,158,${tw.toFixed(2)})` : `rgba(118,242,255,${tw.toFixed(2)})`)
            : `rgba(${pal.glow},${tw.toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        });
      }
      return true;
    }

    if (theme === 'cyber') {
      // ═══ THEME 4: NEON CYBER HOLOGRAM (霓虹赛博风) ═══
      const pals = {
        C:   { top: '#11161f', bot: '#070a0f', main: '142,164,196', hi: '#b8cde8' },
        B:   { top: '#062030', bot: '#030c14', main: '56,226,255',  hi: '#9ef6ff' },
        A:   { top: '#1e0836', bot: '#090314', main: '216,86,255',  hi: '#f2b8ff' },
        S:   { top: '#2b1c04', bot: '#0c0702', main: '255,204,56',  hi: '#fff09c' },
        SSS: { top: '#22061c', bot: '#06030c', main: '255,64,148',  hi: '#7cf6ff' }
      };
      const pal = pals[kind] || pals.C;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pal.top); bg.addColorStop(1, pal.bot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // CRT horizontal scanlines
      ctx.fillStyle = 'rgba(0, 0, 0, 0.24)';
      for (let y = 0; y < H; y += 3) ctx.fillRect(0, y, W, 1);

      // B+: Retro-wave perspective grid floor at lower half
      if (kind !== 'C') {
        ctx.strokeStyle = `rgba(${pal.main}, ${kind === 'B' ? 0.20 : 0.30})`;
        ctx.lineWidth = 1;
        const horizon = Math.round(H * 0.56);
        for (let i = -4; i <= 4; i++) {
          ctx.beginPath(); ctx.moveTo(cx + i * 7, horizon); ctx.lineTo(cx + i * 22, H); ctx.stroke();
        }
        const scroll = (t * 14) % 8;
        for (let y = horizon; y < H; y += 8) {
          const yy = Math.min(H, y + scroll);
          ctx.beginPath(); ctx.moveTo(0, yy); ctx.lineTo(W, yy); ctx.stroke();
        }
      }

      // Sweeping horizontal laser scanner bar
      const scanY = ((t * (kind === 'SSS' ? 42 : 24)) % (H + 12)) - 6;
      const sg = ctx.createLinearGradient(0, scanY - 8, 0, scanY + 8);
      sg.addColorStop(0, `rgba(${pal.main}, 0)`);
      sg.addColorStop(0.5, `rgba(${pal.main}, ${kind === 'C' ? 0.14 : 0.34})`);
      sg.addColorStop(1, `rgba(${pal.main}, 0)`);
      ctx.fillStyle = sg; ctx.fillRect(0, scanY - 8, W, 16);

      // A / S / SSS: HUD corner targeting brackets + frequency waveform bars
      if (kind === 'A' || kind === 'S' || kind === 'SSS') {
        ctx.strokeStyle = `rgba(${pal.main}, 0.72)`;
        ctx.lineWidth = 1.2;
        const b = 8;
        [[4, 4, 1, 1], [W - 4, 4, -1, 1], [4, H - 4, 1, -1], [W - 4, H - 4, -1, -1]].forEach(([x, y, dx, dy]) => {
          ctx.beginPath(); ctx.moveTo(x, y + dy * b); ctx.lineTo(x, y); ctx.lineTo(x + dx * b, y); ctx.stroke();
        });
        // Equalizer / pulse bars behind hero
        const bars = 11;
        for (let i = 0; i < bars; i++) {
          const bh = 6 + Math.round((0.5 + 0.5 * Math.sin(t * 6.5 + i * 0.9)) * (kind === 'SSS' ? 18 : 13));
          const bx = Math.round(cx - (bars * 4) / 2 + i * 4);
          ctx.fillStyle = kind === 'SSS' && i % 3 === 0 ? 'rgba(98,242,255,0.42)' : `rgba(${pal.main}, 0.32)`;
          ctx.fillRect(bx, cy + 12 - bh, 2, bh);
        }
      }

      // SSS: Chromatic RGB glitch slices
      if (kind === 'SSS') {
        const gY = Math.round(((Math.sin(t * 7.3) * 0.5 + 0.5) * H));
        ctx.fillStyle = 'rgba(82, 246, 255, 0.28)'; ctx.fillRect(0, gY, W, 2);
        ctx.fillStyle = 'rgba(255, 64, 148, 0.32)'; ctx.fillRect(4, gY + 2, W - 4, 2);
      }

      // Falling/rising matrix data bits
      tickPts(kind === 'SSS' ? 1.6 : 1.1);
      if (pts) {
        pts.forEach((p, i) => {
          ctx.fillStyle = kind === 'SSS' && i % 2 === 0 ? '#7cf6ff' : pal.hi;
          ctx.globalAlpha = 0.55;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), 1, p.s + 2);
        });
        ctx.globalAlpha = 1;
      }
      return true;
    }

    if (theme === 'ink') {
      // ═══ THEME 5: ORIENTAL INK WASH & GOLD LEAF (水墨描金风) ═══
      const pals = {
        C:   { top: '#24262b', mid: '#17191e', bot: '#0c0d11', ink: 'rgba(182,190,204,0.16)', gold: '204,210,222' },
        B:   { top: '#10282e', mid: '#0b1c22', bot: '#060f14', ink: 'rgba(96,204,196,0.22)',  gold: '132,232,220' },
        A:   { top: '#251530', mid: '#170d22', bot: '#0b0612', ink: 'rgba(202,138,242,0.24)', gold: '226,184,255' },
        S:   { top: '#261d10', mid: '#161108', bot: '#0a0704', ink: 'rgba(248,202,92,0.26)',  gold: '255,218,108' },
        SSS: { top: '#360c14', mid: '#1c060b', bot: '#0a0305', ink: 'rgba(255,86,96,0.32)',   gold: '255,210,96' }
      };
      const pal = pals[kind] || pals.C;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pal.top); bg.addColorStop(0.55, pal.mid); bg.addColorStop(1, pal.bot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Soft ink-wash mountain / cloud silhouettes
      const drawInkWave = (baseY, amp, freq, spd, fill) => {
        ctx.fillStyle = fill;
        ctx.beginPath();
        ctx.moveTo(0, H);
        for (let x = 0; x <= W; x += 4) {
          const y = baseY + Math.sin(x * freq + t * spd) * amp + Math.cos(x * freq * 1.7 - t * spd * 0.6) * (amp * 0.5);
          ctx.lineTo(x, y);
        }
        ctx.lineTo(W, H); ctx.closePath(); ctx.fill();
      };
      drawInkWave(H * 0.56, 5, 0.08, 0.3, pal.ink);
      if (kind !== 'C') drawInkWave(H * 0.44, 6, 0.06, -0.4, pal.ink);

      // Warm ink-wash moon / gilded sun disc behind hero (soft painterly, zero harsh vector ring)
      const discR = kind === 'SSS' ? 24 : kind === 'S' ? 22 : kind === 'A' ? 18 : 15;
      const dg = ctx.createRadialGradient(cx, cy - 2, 2, cx, cy - 2, discR + 12);
      dg.addColorStop(0, `rgba(${pal.gold}, ${kind === 'C' ? 0.16 : kind === 'B' ? 0.28 : kind === 'A' ? 0.36 : 0.62})`);
      dg.addColorStop(0.6, `rgba(${pal.gold}, ${kind === 'S' || kind === 'SSS' ? 0.22 : 0.10})`);
      dg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = dg; ctx.fillRect(0, 0, W, H);

      // S / SSS: Floating gilded gold-leaf flakes (碎金箔) + crimson cinnabar brush arc on SSS
      if (kind === 'SSS') {
        ctx.strokeStyle = 'rgba(255, 78, 92, 0.65)';
        ctx.lineWidth = 3;
        ctx.beginPath();
        ctx.arc(cx, cy, 22, -Math.PI * 0.75 + Math.sin(t) * 0.2, Math.PI * 0.45 + Math.sin(t) * 0.2);
        ctx.stroke();
      }
      tickPts(kind === 'SSS' ? 1.1 : 0.7);
      if (pts) {
        pts.forEach((p, i) => {
          const tw = 0.38 + 0.62 * (0.5 + 0.5 * Math.sin(t * 2.8 + p.ph));
          const isLeaf = (kind === 'S' || kind === 'SSS') && i % 2 === 0;
          ctx.fillStyle = isLeaf ? `rgba(255, 224, 118, ${tw.toFixed(2)})` : `rgba(${pal.gold}, ${(tw * 0.8).toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), isLeaf ? 3 : p.s, isLeaf ? 2 : p.s);
        });
      }
      return true;
    }

    if (theme === 'velvet') {
      // ═══ THEME 6: ROYAL VELVET & GOLD DAMASK (皇室丝绒织锦风) ═══
      const pals = {
        C:   { top: '#1e1f26', mid: '#14151a', bot: '#0a0b0e', stitch: 'rgba(164,172,192,0.14)', thread: '188,196,214' },
        B:   { top: '#0e2242', mid: '#09162e', bot: '#040b18', stitch: 'rgba(138,214,255,0.18)', thread: '152,226,255' },
        A:   { top: '#2b1142', mid: '#1b092b', bot: '#0d0416', stitch: 'rgba(224,158,255,0.22)', thread: '234,186,255' },
        S:   { top: '#332208', mid: '#1f1404', bot: '#0e0902', stitch: 'rgba(255,218,108,0.26)', thread: '255,226,124' },
        SSS: { top: '#420a1c', mid: '#260510', bot: '#100207', stitch: 'rgba(255,214,116,0.32)', thread: '255,222,128' }
      };
      const pal = pals[kind] || pals.C;
      const bg = ctx.createLinearGradient(0, 0, 0, H);
      bg.addColorStop(0, pal.top); bg.addColorStop(0.55, pal.mid); bg.addColorStop(1, pal.bot);
      ctx.fillStyle = bg; ctx.fillRect(0, 0, W, H);

      // Quilted diamond damask embroidery across velvet background
      const step = kind === 'C' ? 14 : 11;
      ctx.strokeStyle = pal.stitch;
      ctx.lineWidth = 1;
      for (let x = -H; x < W + H; x += step) {
        ctx.beginPath(); ctx.moveTo(x, 0); ctx.lineTo(x + H, H); ctx.stroke();
        ctx.beginPath(); ctx.moveTo(x + H, 0); ctx.lineTo(x, H); ctx.stroke();
      }
      // Gold/silver tufted pinpoints at diamond intersections for B+
      if (kind !== 'C') {
        ctx.fillStyle = `rgba(${pal.thread}, ${kind === 'B' ? 0.34 : kind === 'A' ? 0.44 : 0.62})`;
        for (let y = step / 2; y < H; y += step) {
          for (let x = step / 2; x < W; x += step) {
            ctx.fillRect(Math.round(x), Math.round(y), 1, 1);
          }
        }
      }

      // Silk sheen wave undulating softly across the velvet
      const silkX = cx + Math.sin(t * 1.1) * (W * 0.25);
      const sg = ctx.createRadialGradient(silkX, cy, 4, silkX, cy, 44);
      sg.addColorStop(0, `rgba(${pal.thread}, ${kind === 'C' ? 0.12 : kind === 'B' ? 0.22 : kind === 'A' ? 0.30 : 0.44})`);
      sg.addColorStop(1, 'rgba(0,0,0,0)');
      ctx.fillStyle = sg; ctx.fillRect(0, 0, W, H);

      // S / SSS: Ornate stitched inner filigree frame
      if (kind === 'S' || kind === 'SSS') {
        ctx.strokeStyle = `rgba(${pal.thread}, 0.72)`;
        ctx.setLineDash([3, 2]);
        ctx.strokeRect(5.5, 5.5, W - 11, H - 11);
        ctx.setLineDash([]);
      }

      tickPts(0.75);
      if (pts) {
        pts.forEach((p) => {
          const tw = 0.35 + 0.65 * (0.5 + 0.5 * Math.sin(t * 3.0 + p.ph));
          ctx.fillStyle = `rgba(${pal.thread}, ${(tw * 0.85).toFixed(2)})`;
          ctx.fillRect(Math.round(p.x), Math.round(p.y), p.s, p.s);
        });
      }
      return true;
    }
    return false;
  }

  window.MT.paintAltCardTheme = paintAltCardTheme;
  window.MT.PreviewStudio = PreviewStudio;
})();
