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
      gauge: true,
      gaugeId: 'ace/sakura-gauge',
      gaugeLabel: '绯樱剑势槽（战斗左上角同款）',
      items: [
        { kind: 'combo',  label: '完整连段分解', sub: '出手 ×3 → 追斩，连做三轮：一斩 / 二斩 / 三斩', wide: true, primary: true },
        { kind: 'slash',  arg: 1, label: '一斩',       sub: '樱花风冲刺 + 单刀绽樱' },
        { kind: 'slash',  arg: 2, label: '二斩 (×1.5)', sub: '冲刺 + 绯红十字双闪' },
        { kind: 'slash',  arg: 3, label: '三斩 (×2.0)', sub: '十字双闪 + 横贯居合满月' },
        { kind: 'dash',   label: '樱花风冲刺', sub: '三段绯影疾行与散落花瓣' },
        { kind: 'charge', arg: 0, label: '剑势充能',   sub: '每段出手飞樱存势' },
        { kind: 'charge', arg: 1, label: '充能 · 就绪', sub: '满层金樱闪耀待发' },
        { kind: 'step',   label: '+1 段出手',  sub: '手动推进剑势槽' },
        { kind: 'reset',  label: '重置状态',   sub: '清空计数' }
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
      const tabSandbox = document.getElementById('ps-tab-sandbox');
      const tabScene = document.getElementById('ps-tab-scene');
      const tabCards = document.getElementById('ps-tab-cards');
      const tabHero = document.getElementById('ps-tab-hero');
      const tabSkill = document.getElementById('ps-tab-skill');
      const tabCardBack = document.getElementById('ps-tab-cardback');
      if (tabSandbox) tabSandbox.onclick = () => this.switchTab('sandbox');
      if (tabSkill) tabSkill.onclick = () => this.switchTab('skill');
      if (tabScene) tabScene.onclick = () => this.switchTab('scene');
      if (tabCards) tabCards.onclick = () => this.switchTab('cards');
      if (tabHero) tabHero.onclick = () => this.switchTab('hero');
      if (tabCardBack) tabCardBack.onclick = () => this.switchTab('cardback');
      this.modal.addEventListener('click', (ev) => {
        if (ev.target === this.modal) this.close();
      });
    }

    open(initialTab = 'sandbox') {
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
      if (this._sbGaugeUi) this._sbGaugeUi.stop();
    }

    switchTab(tab) {
      const valid = ['sandbox', 'scene', 'cards', 'hero', 'skill', 'cardback'];
      this.tab = valid.includes(tab) ? tab : 'sandbox';
      for (const k of valid) {
        const tEl = document.getElementById(`ps-tab-${k}`);
        const pEl = document.getElementById(`ps-pane-${k}`);
        if (tEl) tEl.classList.toggle('active', this.tab === k);
        if (pEl) pEl.classList.toggle('hidden', this.tab !== k);
      }
      if (this.tab !== 'skill' && this._gaugeUi) this._gaugeUi.stop();
      if (this.tab !== 'sandbox' && this._sbGaugeUi) this._sbGaugeUi.stop();

      this.activeVfx = [];
      if (this.tab === 'sandbox') {
        this._renderSandboxPane();
      } else if (this.tab === 'scene') {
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
        if (window.MT.perf && !window.MT.perf.gate(this, 'bg')) {
          this.lastTs = now;
          this.rafId = requestAnimationFrame(tick);
          return;
        }
        const dt = Math.min(0.05, Math.max(0.001, (now - this.lastTs) / 1000));
        this.lastTs = now;
        this.time += dt;
        this._update(dt);
        if (this.tab === 'sandbox') { this._updateSandbox(dt); this._renderSandboxCanvas(); }
        else if (this.tab === 'scene') this._renderSceneCanvas();
        else if (this.tab === 'skill') { this._updateSkill(dt); this._renderSkillCanvas(); }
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
          b.onclick = () => { sk.speed = Number(b.dataset.psSkillSpeed); this._renderSkillPane(); };
        });
      }
      const gaugeRow = document.querySelector('#ps-pane-skill .ps-skill-gauge-row');
      if (gaugeRow) {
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
      if (!sk.statusSet) this._skillStatus('点右侧按钮单测拆解特效；想在完整「3友军 + 1首领」模拟战场上看全部 12 位主将交互，请点左上【⚔ 主将实战沙盒】');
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

    // ─── 1. 露西娅 (hero_01) ───
    _skillStrike() {
      const sk = this._skillState(), G = this._skillGeo();
      sk.heroAnim = 0.48;
      this._skillAt(0.16, () => {
        this._skillSpawn('pfx_sword_slash', G.hitX, G.hitY + 30 * G.R, G.fxScale, { palette: ['#3a0a18', '#7a1630', '#c8243f', '#ff6a86', '#ffc0cf', '#fff0f4', '#ffffff'] });
        sk.bossFlash = 0.12; sk.bossKnock = Math.max(sk.bossKnock, 8);
        const dmg = 120 + Math.round(Math.random() * 60);
        sk.power += Math.round(dmg * 0.3);
        this._skillText(G.hitX + 10, G.hitY - 40, `-${dmg}`, '#ffffff', 18);
      });
    }
    _skillPlay_charge(ready) {
      const G = this._skillGeo();
      this._skillSpawn('pfx_ace_sakura_charge', G.hitX, G.hitY, G.fxScale, { fx: { ready: ready ? 1 : 0 } });
    }
    _skillPlay_dash() {
      const sk = this._skillState(), G = this._skillGeo();
      const dist = G.toX - G.heroHome;
      const pxScale = Math.max(1.6, Math.min(2.76, dist / 220)) * G.R;
      this._skillSpawn('pfx_ace_sakura_dash', G.heroHome, G.floorY, pxScale / 2.0 * 1.65, { fx: { len: dist / pxScale } });
      for (let k = 1; k <= 3; k++) sk.ghosts.push({ x: G.heroHome + dist * (k / 3), t: 0, life: 0.18, el: 0.08 * k, tint: k === 3 ? '#ffd0dc' : '#ff4d6a', a: 0.32 + k * 0.12 });
      sk.heroAt = G.toX; sk.heroAtT = 0.75; sk.heroAnim = 0.6;
    }
    _skillPlay_slash(lv = 1) {
      const sk = this._skillState(), G = this._skillGeo();
      lv = Math.max(1, Math.min(3, lv || 1));
      this._skillPlay_dash();
      this._skillAt(0.12, () => {
        this._skillSpawn('pfx_ace_sakura_slash', G.hitX, G.hitY, G.fxScale, { fx: { level: lv } });
        this._skillSyncGauge(true);
      });
      [0.08, 0.19, 0.30].slice(0, lv).forEach((ht, h) => {
        this._skillAt(0.12 + ht, () => {
          const last = h === lv - 1;
          sk.bossFlash = 0.16; sk.bossKnock = Math.max(sk.bossKnock, ((last ? 16 : 8) + lv * 4) * G.R);
          sk.shake = Math.max(sk.shake, last ? 0.14 : 0.08); sk.shakeAmp = (last ? 4.5 + 1.8 * lv : 3) * G.R;
          sk.hitstop = last ? 0.05 + 0.025 * lv : 0.03;
          if (this.app && this.app.audio && this.app.audio.tone) this.app.audio.tone(196 + lv * 20 + h * 30, 0.12, 'sawtooth', 0.05, 0, 98);
          if (last) {
            const nums = ['一', '二', '三'];
            this._skillText(G.hitX - 14, G.hitY - 100 * G.R, `${nums[lv - 1]}斩`, '#ffd966', 26 + lv * 5);
            if (lv >= 3) sk.screenFlash = 0.14;
          }
        });
      });
    }
    _skillPlay_step() {
      const sk = this._skillState();
      if (sk.busy) return;
      this._skillStrike();
      this._skillAt(0.2, () => {
        sk.count += 1;
        if (sk.count >= 3) {
          sk.count = 0;
          sk.handSlash = Math.min(3, sk.handSlash + 1);
          const lv = sk.handSlash;
          sk.busy = true;
          this._skillAt(0.35, () => { this._skillPlay_slash(lv); sk.power = 0; this._skillSyncGauge(); });
          this._skillAt(1.3, () => { sk.busy = false; });
        } else {
          this._skillPlay_charge(sk.count === 2);
        }
        this._skillSyncGauge();
      });
    }
    _skillPlay_reset() {
      const sk = this._skillState();
      sk.count = 0; sk.power = 0; sk.handSlash = 0; sk.busy = false;
      sk.queue = []; sk.comboToken++;
      this._skillSyncGauge();
    }
    _skillPlay_combo() {
      this._skillPlay_reset();
      const sk = this._skillState();
      const tok = sk.comboToken;
      let at = 0.1;
      for (let round = 0; round < 3; round++) {
        for (let k = 0; k < 3; k++) {
          this._skillAt(at, () => { if (sk.comboToken === tok) this._skillPlay_step(); });
          at += k === 2 ? 2.1 : 0.85;
        }
      }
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

    // ═════════════════════════════════════════════════════════════════════════
    // ⚔ 独立 Tab：主将实战模拟沙盒（按 HEROES_META 全 12 位主将 · 3友军占位 + 1敌方首领 + 全交互）
    // ═════════════════════════════════════════════════════════════════════════
    _sbState() {
      if (!this._sb) {
        this._sb = {
          heroId: 'hero_01',
          evoMode: 'w6a', // 'base' | 'w3' | 'w6a' | 'w6b'
          hp: 100,
          maxHp: 100,
          shield: 36,
          gold: 35,
          emptySlots: 1,
          echoSlot: 0,
          poison: 28,
          exileCount: 4,
          engravedSlots: 2,
          relicCount: 2,
          abyssPacts: 2,
          parasolUsed: false,
          dicePity: 3,
          bossCharging: false,
          bossHp: 5000,
          bossMaxHp: 5000,
          bladeCount: 0,
          bladePower: 0,
          bladeHandSlash: 0,
          allyTurn: 0,
          speed: 1,
          backdrop: 'mirror', // 'mirror' | 'dark'
          t: 0,
          hitstop: 0,
          shake: 0,
          shakeAmp: 0,
          screenFlash: 0,
          flashColor: '#ffd078',
          token: 1,
          queue: [],
          vfx: [],
          rings: [],
          texts: [],
          ghosts: [],
          heroCue: null,
          allies: [
            { slot: 0, homeX: 138, x: 138, anim: 0, knock: 0, flash: 0, badge: '', role: '1号 · 先锋卫' },
            { slot: 1, homeX: 244, x: 244, anim: 0, knock: 0, flash: 0, badge: '', role: '2号 · 燃血刃' },
            { slot: 2, homeX: 350, x: 350, anim: 0, knock: 0, flash: 0, badge: '', role: '3号 · 狂剑客' }
          ],
          boss: { homeX: 668, x: 668, anim: 0, knock: 0, flash: 0, intent: '⚔ 待命 · 可随时点右侧触发敌我交互' }
        };
      }
      return this._sb;
    }

    _sbGetUnits() {
      const all = this._getAllHeroes();
      const D = window.MT.V14_DATA || {};
      const bosses = D.BOSS_POOL || [];
      const u0 = all.find((h) => h.tier === 'B') || all[0] || { unitId: 'f1_silverguardknight' };
      const u1 = all.find((h) => (h.effects || []).some((e) => e.action === '扣血')) || all.find((h) => h.tier === 'A') || all[2] || u0;
      const u2 = all.find((h) => h.tier === 'S' && h !== u1) || all[4] || u0;
      const boss = bosses[1] || bosses[0] || { unitId: 'boss_ironclad', name: '深渊铁卫' };
      return { units: [u0, u1, u2], boss };
    }

    _sbHeroGaugeMap(heroId) {
      const map = {
        hero_01: 'ace/sakura-gauge',
        hero_02: 'ace/aegis-gauge',
        hero_04: 'ace/gilded-gauge',
        hero_05: 'ace/eclipse-gauge',
        hero_06: 'ace/echo-gauge',
        hero_07: 'ace/venom-gauge',
        hero_03: 'ace/deal-gauge',
        hero_08: 'ace/rune-gauge',
        hero_09: 'ace/vault-gauge',
        hero_10: 'ace/abyss-gauge',
        hero_11: 'ace/higan-gauge',
        hero_12: 'ace/dice-gauge'
      };
      return map[heroId] || 'ace/sakura-gauge';
    }

    _sbShowHeroCameo(heroId, x = 92, dur = 0.78) {
      const sb = this._sbState();
      const M = window.MT.V14_META || {};
      const hero = (M.HEROES_META || []).find((h) => h.id === heroId) || {};
      const cfg = HERO_SKILL_FX[heroId] || {};
      const acc = hero.accent || '#ffd078';
      sb.heroCue = {
        unitId: hero.unitId || cfg.unitId || 'f1_spellbladeadept',
        x,
        y: 276,
        scale: 1.95,
        t: 0,
        dur,
        auraTop: 'rgba(255, 214, 120, 0.24)',
        auraMid: 'rgba(255, 224, 148, 0.48)',
        outline: acc
      };
    }

    _sbClearTimeline() {
      const sb = this._sbState();
      sb.token++;
      sb.queue = [];
      sb.vfx = [];
      sb.rings = [];
      sb.texts = [];
      sb.ghosts = [];
      sb.heroCue = null;
      sb.hitstop = 0; sb.shake = 0; sb.screenFlash = 0;
      sb.allies.forEach((a) => { a.x = a.homeX; a.anim = 0; a.knock = 0; a.flash = 0; a.badge = ''; a.tween = null; });
      sb.boss.x = sb.boss.homeX; sb.boss.anim = 0; sb.boss.knock = 0; sb.boss.flash = 0; sb.boss.tween = null;
    }

    _sbResetAll() {
      const sb = this._sbState();
      this._sbClearTimeline();
      sb.hp = 100; sb.maxHp = 100;
      sb.shield = sb.heroId === 'hero_02' ? 48 : 0;
      sb.gold = sb.heroId === 'hero_04' ? 40 : 25;
      sb.emptySlots = sb.heroId === 'hero_05' ? 1 : 0;
      sb.echoSlot = 0;
      sb.poison = sb.heroId === 'hero_07' ? 30 : 0;
      sb.exileCount = sb.heroId === 'hero_03' ? 4 : 0;
      sb.engravedSlots = sb.evoMode === 'w6b' ? 3 : sb.evoMode === 'base' ? 1 : 2;
      sb.relicCount = sb.evoMode === 'w6a' ? 3 : 2;
      sb.abyssPacts = sb.evoMode === 'w6a' ? 4 : 2;
      sb.parasolUsed = false;
      sb.dicePity = 3;
      sb.bossCharging = sb.heroId === 'hero_02' || sb.heroId === 'hero_04';
      sb.bossHp = 5000; sb.bossMaxHp = 5000;
      sb.bladeCount = 0; sb.bladePower = 0; sb.bladeHandSlash = 0; sb.allyTurn = 0;
      sb.boss.intent = sb.bossCharging ? '🔥 蓄力重击读条中（可用破蓄力技能打断!）' : '⚔ 待命 · 点击右侧按钮测试不同交互';
      const cutin = document.getElementById('ps-sb-cutin');
      if (cutin) cutin.classList.add('hidden');
      this._sbSyncHud(false);
      this._renderSandboxPane();
      this._sbStatus('已重置模拟战场：3名友军占位 + 1名首领靶标就绪，点击右侧任意交互直接验看特效。');
    }

    _sbAt(delay, fn) {
      const sb = this._sbState();
      const tok = sb.token;
      sb.queue.push({ at: sb.t + delay, fn: () => { if (sb.token === tok) fn(); } });
    }

    _sbTweenX(ent, toX, dur) {
      ent.tween = { fromX: ent.x, toX, t: 0, dur: Math.max(0.04, dur) };
    }

    _sbSpawnVfx(key, x, y, scale, opts = {}) {
      const vfx = window.MT.vfx;
      if (!vfx) return null;
      const inst = vfx.spawn(key, x, y, Object.assign({ scale }, opts));
      if (inst) this._sbState().vfx.push(inst);
      return inst;
    }

    _sbPopup(x, y, text, color = '#ffd966', size = 22) {
      this._sbState().texts.push({ x, y, text, color, size, t: 0, life: 0.95 });
    }

    _sbRing(x, y, color = '#ffd078', maxR = 82, dur = 0.26) {
      this._sbState().rings.push({ x, y, color, maxR, dur, t: 0 });
    }

    _sbPulseMedallion(procText = '') {
      const med = document.getElementById('ps-sb-medallion');
      if (med) {
        med.classList.remove('is-pulsing');
        void med.offsetWidth;
        med.classList.add('is-pulsing');
        clearTimeout(this._sbMedTimer);
        this._sbMedTimer = setTimeout(() => med.classList.remove('is-pulsing'), 460);
      }
      if (procText) {
        const chip = document.getElementById('ps-sb-proc-chip');
        if (chip) {
          chip.textContent = `✦ ${procText}`;
          chip.classList.remove('hidden');
          clearTimeout(this._sbProcTimer);
          this._sbProcTimer = setTimeout(() => chip.classList.add('hidden'), 1150);
        }
      }
    }

    _sbShowCutIn(title, sub) {
      const el = document.getElementById('ps-sb-cutin');
      const tEl = document.getElementById('ps-sb-cutin-title');
      const sEl = document.getElementById('ps-sb-cutin-sub');
      if (!el || !tEl || !sEl) return;
      tEl.textContent = title;
      sEl.textContent = sub || '';
      el.classList.remove('hidden');
      clearTimeout(this._sbCutTimer);
      this._sbCutTimer = setTimeout(() => el.classList.add('hidden'), 1100);
    }

    _sbStatus(msg) {
      const el = document.getElementById('ps-sb-status');
      if (el) el.textContent = msg;
    }

    _sbSyncHud(flashGauge = false) {
      const sb = this._sbState();
      const M = window.MT.V14_META || {};
      const hero = (M.HEROES_META || []).find((h) => h.id === sb.heroId) || { id: 'hero_01', name: '露西娅', skillName: '剑舞连段', accent: '#ff5268' };
      const med = document.getElementById('ps-sb-medallion');
      if (med) med.style.setProperty('--sb-acc', hero.accent || '#ff5268');
      const hImg = document.getElementById('ps-sb-hero-img');
      if (hImg) {
        hImg.src = hero.portrait || '';
        hImg.style.objectPosition = hero.avatarPos || '50% 20%';
      }
      const tierMap = { base: 'Ⅰ', w3: 'Ⅱ', w6a: 'Ⅲ', w6b: 'Ⅲ' };
      const tBadge = document.getElementById('ps-sb-tier-badge');
      if (tBadge) tBadge.textContent = tierMap[sb.evoMode] || 'Ⅲ';
      const hName = document.getElementById('ps-sb-hero-name');
      if (hName) hName.textContent = `${hero.name} · ${hero.skillName || ''}`;

      const hpPct = Math.max(0, Math.min(1, sb.hp / Math.max(1, sb.maxHp)));
      const shPct = Math.max(0, Math.min(1, sb.shield / Math.max(1, sb.maxHp)));
      const hpLbl = document.getElementById('ps-sb-hp-label');
      if (hpLbl) {
        const tag = sb.hp === 1 ? ' · 绝境1血!' : hpPct <= 0.3 ? ' · ≤30%残血' : '';
        const shTag = sb.shield > 0 ? ` +🛡${sb.shield}` : '';
        const goldTag = sb.heroId === 'hero_04' ? ` · 💰${sb.gold}G` : '';
        hpLbl.textContent = `HP ${sb.hp}/${sb.maxHp}${shTag}${goldTag}${tag}`;
      }
      const hpFill = document.getElementById('ps-sb-hp-fill');
      const hpLag = document.getElementById('ps-sb-hp-lag');
      const shFill = document.getElementById('ps-sb-sh-fill');
      if (hpFill) hpFill.style.width = `${(hpPct * 100).toFixed(1)}%`;
      if (hpLag) hpLag.style.width = `${(hpPct * 100).toFixed(1)}%`;
      if (shFill) shFill.style.width = `${(shPct * 100).toFixed(1)}%`;

      const bLbl = document.getElementById('ps-sb-boss-hp-label');
      const bFill = document.getElementById('ps-sb-boss-fill');
      const bInt = document.getElementById('ps-sb-boss-intent');
      if (bLbl) bLbl.textContent = `${Math.max(0, sb.bossHp)} / ${sb.bossMaxHp}${sb.poison > 0 && sb.heroId === 'hero_07' ? ` · 🧪毒${sb.poison}` : ''}`;
      if (bFill) bFill.style.width = `${(Math.max(0, sb.bossHp) / sb.bossMaxHp * 100).toFixed(1)}%`;
      if (bInt) bInt.textContent = sb.boss.intent;

      // Mount & sync all 12 heroes' bespoke PixelFX gauges
      const targetGauge = this._sbHeroGaugeMap(sb.heroId);
      if (this._sbGaugeUi && this._sbGaugeEffectId !== targetGauge) {
        this._sbGaugeUi.stop();
        this._sbGaugeUi = null;
      }
      const gCanvas = document.getElementById('ps-sb-gauge-canvas');
      if (!this._sbGaugeUi && gCanvas && window.MT.vfx && window.MT.vfx.mountUi) {
        this._sbGaugeEffectId = targetGauge;
        this._sbGaugeUi = window.MT.vfx.mountUi(gCanvas, targetGauge, { flash: 0 });
      }
      const gTxt = document.getElementById('ps-sb-gauge-text');
      if (this._sbGaugeUi) {
        const tierNum = sb.evoMode === 'base' ? 1 : sb.evoMode === 'w3' ? 2 : 3;
        let opts = {};
        let txt = '';
        switch (sb.heroId) {
          case 'hero_01': {
            const every = 3;
            const ready = sb.bladeCount >= every - 1 ? 1 : 0;
            opts = { fill: Math.min(1, sb.bladeCount / every), count: sb.bladeCount, every, ready };
            txt = `剑势 ${Math.round(sb.bladePower)} (${sb.bladeCount}/${every})`;
            break;
          }
          case 'hero_02': {
            const keepAll = sb.evoMode === 'w6a' ? 1 : 0;
            const doubleBreak = tierNum >= 2 ? 1 : 0;
            opts = { shieldFill: Math.min(1, sb.shield / 80), armed: sb.shield > 0 ? 1 : 0, keepAll, charges: sb.shield > 0 ? 1 : 0, maxCharges: sb.evoMode === 'w6b' ? 2 : 1, doubleBreak };
            txt = sb.evoMode === 'w6b' ? `🛡${sb.shield} · 盾转攻` : keepAll ? `🛡${sb.shield} · 盾山` : doubleBreak ? `🛡${sb.shield} · ×4破蓄` : `🛡${sb.shield} · ×2盾击`;
            break;
          }
          case 'hero_04': {
            const inDebt = sb.gold < 0 ? 1 : 0;
            const coins = Math.max(1, Math.min(6, Math.ceil(Math.abs(sb.gold) / 10) || 3));
            const canBreak = tierNum >= 2 ? 1 : 0;
            const compound = sb.evoMode === 'w6b' ? 1 : 0;
            opts = { coins, maxCoins: 6, armed: 1, canBreak, inDebt, compound };
            txt = inDebt ? `🩸负债 ${sb.gold}G` : compound ? `💰${sb.gold}G · 复利` : `💰${sb.gold}G · ×${coins}币`;
            break;
          }
          case 'hero_05': {
            const branch = tierNum >= 2 ? 1 : 0;
            const soloTriple = sb.evoMode === 'w6a' && sb.emptySlots >= 2 ? 1 : 0;
            opts = { emptySlots: sb.emptySlots, branch, soloTriple };
            txt = soloTriple ? '☀独行1人 ×3!' : sb.evoMode === 'w6b' ? `🐺头狼 · 空${sb.emptySlots}槽` : `🐺空${sb.emptySlots}槽补位`;
            break;
          }
          case 'hero_06': {
            const echoAll = sb.evoMode === 'w6a' ? 1 : 0;
            const trio = sb.evoMode === 'w6b' ? 1 : 0;
            opts = { echoSlot: sb.echoSlot, echoAll, trio };
            txt = echoAll ? '♬全槽回声共鸣' : trio ? `♬${sb.echoSlot + 1}号三重奏` : `♪${sb.echoSlot + 1}号位回声`;
            break;
          }
          case 'hero_07': {
            const rootFloor = sb.evoMode === 'w6a' ? 1 : 0;
            const temper = sb.evoMode === 'w6b' ? 1 : 0;
            opts = { poisonFill: Math.min(1, sb.poison / 60), armed: sb.poison > 0 ? 1 : 0, rootFloor, temper };
            txt = temper ? `💜毒${sb.poison} · 淬毒` : rootFloor ? `🌿毒${sb.poison} · 毒根` : `🧪剧毒 ${sb.poison}层`;
            break;
          }
          case 'hero_03': {
            const infinite = sb.evoMode === 'w6a' ? 1 : 0;
            const encore = sb.evoMode === 'w6b' ? 1 : 0;
            const climax = sb.exileCount >= 5 ? 1 : 0;
            opts = { exileFill: Math.min(1, sb.exileCount / 6), climax, infinite, encore };
            txt = infinite ? `🃏无限灵手(${sb.exileCount})` : encore ? `🎭谢幕返牌(${sb.exileCount})` : `🃏弃牌流转 ×${sb.exileCount}`;
            break;
          }
          case 'hero_08': {
            const formation = sb.evoMode === 'w6b' ? 1 : 0;
            const amp = sb.evoMode === 'w6a' ? 1 : 0;
            const engraved = formation ? 3 : tierNum >= 2 ? Math.max(2, sb.engravedSlots) : 1;
            opts = { engraved, amp, formation };
            txt = formation ? '🌌三槽星轨满阵' : amp ? `🌟铭刻强化(${engraved}槽)` : `✦刻位 ×${engraved}槽`;
            break;
          }
          case 'hero_09': {
            const appraise = tierNum >= 2 ? 1 : 0;
            const collector = sb.evoMode === 'w6a' ? 1 : 0;
            const pair = sb.evoMode === 'w6b' ? 1 : 0;
            const rc = collector ? 3 : sb.relicCount;
            opts = { relicFill: Math.min(1, rc / 3), appraise, collector, pair };
            txt = collector ? '⚙藏家3宝轮值' : pair ? '🏺凑对共振×2' : `⚙轮值 ${rc}件宝具`;
            break;
          }
          case 'hero_10': {
            const abyssAmp = sb.evoMode === 'w6a' ? 1 : 0;
            const atone = sb.evoMode === 'w6b' ? 1 : 0;
            opts = { pacts: sb.abyssPacts, abyssAmp, atone };
            txt = atone ? `🕯赎罪净火(${sb.abyssPacts})` : abyssAmp ? `⛧深渊加注×${sb.abyssPacts}` : `⛧血契 ×${sb.abyssPacts}`;
            break;
          }
          case 'hero_11': {
            const lowReady = tierNum >= 2 && hpPct <= 0.30 ? 1 : 0;
            const parasolState = sb.evoMode === 'w6a' ? (sb.parasolUsed ? 2 : 1) : 0;
            const dance1Hp = sb.evoMode === 'w6a' && sb.hp === 1 ? 1 : 0;
            const shieldMode = sb.evoMode === 'w6b' ? 1 : 0;
            opts = { hpPct, tier: tierNum, lowReady, parasolState, dance1Hp, shieldMode };
            txt = dance1Hp ? '×2 刀尖狂舞' : shieldMode ? '☂ 血盾激活' : parasolState === 1 ? (lowReady ? '☂护佑 · 再动' : '☂ 彼岸护佑') : lowReady ? '⚡ 残血再动' : '燃血 ×1.5';
            break;
          }
          case 'hero_12': {
            const highRoller = tierNum >= 2 ? 1 : 0;
            const chosen = sb.evoMode === 'w6a' ? 1 : 0;
            opts = { pityFill: Math.min(1, sb.dicePity / 6), armed: 1, highRoller, chosen };
            txt = sb.evoMode === 'w6b' ? `🎰头奖777(运${sb.dicePity})` : chosen ? '🎲老千天选必中' : `🎲星运 +${sb.dicePity * 10}%`;
            break;
          }
        }
        Object.assign(this._sbGaugeUi.opts, opts);
        if (flashGauge) this._sbGaugeUi.opts.flash = 1;
        if (gTxt) gTxt.textContent = txt;
        this._sbGaugeUi.start();
      }
    }

    _sbGetHeroActions(heroId) {
      const commonTail = (hName, code) => [
        { id: 'c_boss_hit', tag: '敌方', tagCls: 'enemy', label: 'Boss 常规重击友军', sub: '敌方首领扑向友军阵线，测试受击反馈与护盾/残血交互' },
        { id: 'c_sortie', tag: '场外', tagCls: 'cinema', label: '开局出征揭幕演出', sub: `播放${hName} NO.${code} 出征横幅过渡动画` },
        { id: 'c_dnf_cutin', tag: '全屏', tagCls: 'cinema', label: '觉醒 / 终结斩杀立绘特写', sub: `播放${hName} DNF 全屏立绘震屏觉醒演出` }
      ];
      switch (heroId) {
        case 'hero_01':
          return [
            { id: 'l_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练露西娅三轮剑舞追斩', sub: '1/2/3号友军轮流出刀攒剑势 → 依次触发 一斩 / 二斩 / 三斩 登桥追斩' },
            { id: 'l_ally_step', tag: '被动', label: '友军出手攒剑势 (+1段)', sub: '受击处飞出樱花光粒汇入剑势槽，满 3 段自动追斩' },
            { id: 'l_slash_1', tag: 'Ⅰ阶', label: '剑舞追斩 · 一斩', sub: '露西娅樱花风三残影冲刺 + 单刀绽五瓣樱' },
            { id: 'l_slash_2', tag: 'Ⅱ阶', label: '剑舞追斩 · 二斩 (×1.5)', sub: '露西娅冲刺 + 绯红十字双闪' },
            { id: 'l_slash_3', tag: 'Ⅲ阶', label: '剑舞追斩 · 三斩 (×2.0)', sub: '十字双闪 + 横贯全场居合满月斩' },
            ...commonTail('露西娅', '01')
          ];
        case 'hero_02':
          return [
            { id: 'c2_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练克莱尔全套圣盾交互', sub: '开场留盾法阵 → Ⅰ阶碎盾猛击 → Ⅱ阶重锤打断Boss蓄力 → ⅢA盾山留半盾 → ⅢB盾转攻不碎盾' },
            { id: 'c2_ward_50', tag: 'Ⅰ阶', label: '回合初留盾法阵 (保留50%)', sub: '全队脚下升起六棱冰蓝城垛护盾阵 pfx_ace_aegis_ward' },
            { id: 'c2_ward_100', tag: 'ⅢA', label: '盾山永续城墙 (保留100%)', sub: '铂金双层城墙棱盾锁死全额护盾 pfx_ace_aegis_ward(keepAll:1)' },
            { id: 'c2_bash_std', tag: '主动', label: '盾击爆发 ×2 (消耗护盾)', sub: '克莱尔登桥顶盾猛撞首领，冰晶碎盾炸裂 mode:0' },
            { id: 'c2_bash_break', tag: 'Ⅱ阶', label: '重锤盾击 ×4 (打断蓄力!)', sub: '砸碎首领脚下蓄力红环并打出4倍重创 mode:1' },
            { id: 'c2_bash_keep', tag: 'ⅢA', label: '盾山镇压 (盾击后保留50%盾)', sub: '重击后金蓝半盾回流护体 mode:2' },
            { id: 'c2_bash_spear', tag: 'ⅢB', label: '盾转攻圣枪阵 (护盾分毫不损!)', sub: '护盾化作黄金圣枪贯敌，自身护盾值100%保留 mode:3' },
            ...commonTail('克莱尔', '02')
          ];
        case 'hero_04':
          return [
            { id: 'v4_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练维奥拉全套金权交互', sub: '友军铸金回币 → Ⅰ阶金币雨 → Ⅱ阶千金破蓄力 → ⅢA负债透支赤红血币雨 → ⅢB复利六星满贯' },
            { id: 'v4_mint', tag: 'Ⅰ阶', label: '友军打金铸印 (+12G)', sub: '2号友军脚下浮现八角金库阵与旋转金币 pfx_ace_gilded_mint' },
            { id: 'v4_rain_base', tag: '主动', label: '皇家金币雨 (消耗金币轰炸)', sub: '维奥拉登桥挥杖，天降多枚巨型金币流星轰顶' },
            { id: 'v4_rain_break', tag: 'Ⅱ阶', label: '一掷千金 · 砸断Boss蓄力!', sub: '重金巨币直接砸碎敌方蓄力读条 pfx_ace_gilded_rain(canBreak:1)' },
            { id: 'v4_rain_debt', tag: 'ⅢA', label: '透支血契豪雨 (负债-18G狂暴)', sub: '猩红欠条锁链铸印 + 赤金血币倾泻 pfx_ace_gilded_rain(debt:1)' },
            { id: 'v4_rain_comp', tag: 'ⅢB', label: '复利满贯 · 六星金柱齐落', sub: '高额存款利息加持，6枚皇家金柱满屏轰炸' },
            ...commonTail('维奥拉', '09')
          ];
        case 'hero_05':
          return [
            { id: 'yn_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练琳恩全套空槽孤狼交互', sub: '空缺机位狼嚎共鸣 → Ⅰ阶补位利爪 → Ⅱ阶双空槽孤狼突袭 → ⅢA独行1人三连绝杀 → ⅢB头狼领群' },
            { id: 'yn_howl', tag: '被动', label: '开手空槽狼魂共鸣', sub: '场上空缺槽位燃起琥珀日珥狼爪火柱 pfx_ace_eclipse_howl' },
            { id: 'yn_pounce_1', tag: 'Ⅰ阶', label: '空1槽 · 补位利爪扑击', sub: '1号友军携琥珀三道狼爪撕裂首领 mode:0' },
            { id: 'yn_pounce_2', tag: 'Ⅱ阶', label: '空2槽 · 孤狼双爪狂袭', sub: '交叉双爪残影 + 狼牙撕咬冲击 mode:1' },
            { id: 'yn_solo_3', tag: 'ⅢA', label: '独行天狼 · 单人三连扑杀!', sub: '场上仅留1号位(空2槽)，连扑3次白热耀金狼首绝杀 mode:2' },
            { id: 'yn_alpha', tag: 'ⅢB', label: '头狼号令 · 群狼齐扑', sub: '空1槽增益全队，1号与2号友军接连狼爪追击' },
            ...commonTail('琳恩', '04')
          ];
        case 'hero_06':
          return [
            { id: 'yu_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练尤莉全套音律回声交互', sub: '指定回声槽传导 → Ⅰ阶重奏二连动 → ⅢA全槽翡翠交响齐鸣 → ⅢB单槽三重回声终章' },
            { id: 'yu_echo_1', tag: 'Ⅰ阶', label: '单槽回声 · 五线谱传导二连', sub: '尤莉奏响竖琴丝带落入2号位，友军连续出刀并绽开音叉波纹' },
            { id: 'yu_pick_slot', tag: 'Ⅱ阶', label: '切换指定回声机位 (1→2→3)', sub: '灵动五线谱流光跃迁至目标友军脚下音环' },
            { id: 'yu_all_symphony', tag: 'ⅢA', label: '全槽回声 · 三友军交响齐奏!', sub: '金碧音浪贯通全部三机位，1/2/3号友军依次触发回声重奏' },
            { id: 'yu_trio_finale', tag: 'ⅢB', label: '三重回声终章 (单槽连响3次!)', sub: '1号位脚下升起三重音环，第三击炸开竖琴圣咏光柱 trio:1' },
            ...commonTail('尤莉', '10')
          ];
        case 'hero_07':
          return [
            { id: 'wi_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练薇洛全套炼金剧毒交互', sub: '友军叠毒 → 主动催化毒层翻倍 → 剧毒发作跳伤 → ⅢA毒根扎地永续 → ⅢB淬毒普攻紫晶穿刺' },
            { id: 'wi_stack', tag: 'Ⅰ阶', label: '友军施毒 (+18层剧毒)', sub: '2号友军攻击首领附加炼金剧毒并充能毒瓶槽' },
            { id: 'wi_catalyze', tag: '主动', label: '主动【催化】· 剧毒层数 ×2!', sub: '薇洛登桥倾倒翡翠烧瓶，双螺旋毒液沸腾翻倍 pfx_ace_venom_catalyze' },
            { id: 'wi_tick', tag: '回合末', label: '剧毒发作蚀骨跳伤', sub: '酸绿毒泡炸裂 + 骷髅毒雾升腾 pfx_ace_venom_bloom' },
            { id: 'wi_root', tag: 'ⅢA', label: '【毒根】发作 · 毒层永不衰减!', sub: '首领脚下缠绕翡翠毒藤荆棘锁死毒层 root:1' },
            { id: 'wi_temper', tag: 'ⅢB', label: '【淬毒】普攻 · 附带50%毒伤紫爆!', sub: '友军直伤触发紫罗兰剧毒晶刺贯穿首领 temper:1' },
            ...commonTail('薇洛', '05')
          ];
        case 'hero_03':
          return [
            { id: 'ly_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练莱拉全套秘法飞牌交互', sub: '主动灵手洗牌 → Ⅱ阶3选1抽命牌 → ⅢA无限灵手连洗 → ⅢB谢幕弃牌返库 → 秘法王牌贯杀' },
            { id: 'ly_shuffle', tag: '主动', label: '主动【灵手】弃牌重抽', sub: '莱拉展开洋红秘法牌扇螺旋洗切 pfx_ace_deal_shuffle' },
            { id: 'ly_pick3', tag: 'Ⅱ阶', label: '千术3选1 · 精准摸王牌', sub: '三张秘法光牌悬停抽选，友军携秘牌加攻追击' },
            { id: 'ly_infinite', tag: 'ⅢA', label: '无限灵手 · 连续洗切攒高潮', sub: '零冷却连续两次飞牌洗切直接叠满高潮槽' },
            { id: 'ly_encore', tag: 'ⅢB', label: '【谢幕】弃牌全数返还牌库!', sub: '鎏金王牌扇形回流，弃牌堆化作金光归库 encore:1' },
            { id: 'ly_climax', tag: '高潮', label: '满层高潮 · 秘法飞牌贯杀!', sub: '高速旋转黑桃王牌切裂首领 + 四花色星芒爆散 pfx_ace_deal_strike' },
            ...commonTail('莱拉', '03')
          ];
        case 'hero_08':
          return [
            { id: 'se_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练塞拉全套星盘刻位交互', sub: 'Ⅰ阶1号位星刻再动 → Ⅱ阶双槽星桥联动 → ⅢA铭刻强化崩星击 → ⅢB三槽黄道星轨满阵' },
            { id: 'se_ley_1', tag: 'Ⅰ阶', label: '1号位刻位触发 (+1再动)', sub: '1号位脚下亮起靛紫六芒星阵，连续两次星芒轰击' },
            { id: 'se_ley_2', tag: 'Ⅱ阶', label: '双槽刻位 · 星桥共振', sub: '1号与2号位架起紫金星桥同步触发刻位 dual:1' },
            { id: 'se_amp', tag: 'ⅢA', label: '【铭刻强化】双环崩星落雷!', sub: '刻位槽位打出双环黄金星盘坍缩重击 amp:1' },
            { id: 'se_form', tag: 'ⅢB', label: '【星轨满阵】三机位全刻齐鸣!', sub: '全队三槽连成完整黄道星象仪，三名友军轮番星击 formation:1' },
            ...commonTail('塞拉', '06')
          ];
        case 'hero_09':
          return [
            { id: 'ad_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练艾达全套古董轮值交互', sub: '回合初发条轮值2宝 → 宝具棱镜齐射 → ⅢA藏家3宝同转 → ⅢB同系凑对羁绊拱桥' },
            { id: 'ad_rot_2', tag: 'Ⅰ阶', label: '回合初轮值唤醒 (2件宝具)', sub: '黄铜发条齿轮咬合，2件传世古董浮空点亮 pfx_ace_vault_rotate' },
            { id: 'ad_beam', tag: '被动', label: '轮值宝具 · 棱镜射线齐射', sub: '友军出手引动青铜星晷聚焦多棱圣光贯敌 pfx_ace_vault_beam' },
            { id: 'ad_rot_3', tag: 'ⅢA', label: '【藏家】三件宝具同台轮转!', sub: '三枚传世圣物环绕星盘高速轮转并增幅齐射 count:3' },
            { id: 'ad_pair', tag: 'ⅢB', label: '【凑对】同系双宝共鸣拱桥!', sub: '架起翡翠鎏金共鸣拱桥，全队获得双倍遗物加成 pair:1' },
            ...commonTail('艾达', '07')
          ];
        case 'hero_10':
          return [
            { id: 'ca_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练卡米拉全套深渊契约交互', sub: '缔结禁忌血契 → 契约冥镰收割 → ⅢA深渊加注四印狂化 → ⅢB赎罪净火焚锁回血' },
            { id: 'ca_seal', tag: 'Ⅰ阶', label: '缔结深渊血契 (+1契印)', sub: '黑紫禁书阵裂开，猩红锁链烙下契印 pfx_ace_abyss_seal' },
            { id: 'ca_reap', tag: '被动', label: '契约增幅 · 新月冥镰收割', sub: '友军携深渊之力挥出黑曜死神巨镰 pfx_ace_abyss_reap' },
            { id: 'ca_amp4', tag: 'ⅢA', label: '【深渊加注】四印满契灭世斩!', sub: '连缔4道禁忌契印，打出毁天灭地紫电冥镰收割' },
            { id: 'ca_atone', tag: 'ⅢB', label: '【赎罪净火】焚断诅咒锁链!', sub: '苍白圣炎净除负面契约并回复小队生命 atone:1' },
            ...commonTail('卡米拉', '08')
          ];
        case 'hero_11':
          return [
            { id: 'm_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练红叶全套实战交互', sub: '燃血出手 → Boss压入残血 → Ⅱ阶残血二连动 → 致命击红伞锁1血 → 1血刀尖起舞×2 → ⅢB燃血叠血盾' },
            { id: 'm_ally_normal', tag: '对照', label: '友军普攻（无燃血对照）', sub: '1号占位友军常规挥砍，对比普通刀光' },
            { id: 'm_blood_card', tag: 'Ⅰ阶', label: '自扣血卡出手 (×1.5)', sub: '2号脚下曼珠沙华抽血螺旋 → 朱金袈裟斩绽彼岸花' },
            { id: 'm_blood_rune', tag: 'Ⅰ阶', label: '【嗜血纹】友军出手', sub: '3号触发兵纹自扣血共鸣 + 燃血凝刃斩' },
            { id: 'm_low_retrig', tag: 'Ⅱ阶', label: '残血再动 (≤30% +1动)', sub: '1号脚下双连环彼岸踏阵+疾风翼，连续冲锋砍两刀' },
            { id: 'm_blood_shield', tag: 'ⅢB', label: '燃血叠血盾 (红伞罩)', sub: '2号头顶旋开十骨蛇目红伞护罩 + 扣血转等量护盾' },
            { id: 'm_boss_lethal', tag: 'ⅢA敌方', tagCls: 'enemy', label: 'Boss 致命击 → 红伞锁1血', sub: '首领 999 致命重击，红叶跃至友军阵前 44° 撑伞弹反锁 1 血!' },
            { id: 'm_1hp_dance', tag: 'ⅢA绝境', label: '1 血刀尖起舞 ×2 (全队)', sub: '1 血下红叶左翼显形助威，十字双斩+蛇目伞轮+双冠彼岸花' },
            ...commonTail('红叶', 'E11')
          ];
        case 'hero_12':
          return [
            { id: 'lo_full_tour', wide: true, primary: true, tag: '全流程', label: '▶ 一键演练洛蒂全套星骰赌局交互', sub: '未中攒星运保底 → Ⅱ阶双骰豪客掷点 → ⅢA老千天选骰100%必中 → ⅢB头奖777星彩满贯大爆发' },
            { id: 'lo_pity', tag: 'Ⅰ阶', label: '未触发概率 · 攒星运保底 (+1)', sub: '星骰槽霓虹灯珠逐颗点亮，下次触发率大幅攀升' },
            { id: 'lo_roll', tag: 'Ⅱ阶', label: '星骰飞旋 · 幸运双倍触发!', sub: '品红青电六面骰在友军脚下弹跳定格 pfx_ace_dice_roll' },
            { id: 'lo_chosen', tag: 'ⅢA', label: '【老千天选】黄金六点锁死必中!', sub: '洛蒂指尖出千，虹彩星环锁死最高点数 chosen:1' },
            { id: 'lo_jackpot', tag: 'ⅢB', label: '【头奖 777】星彩满贯礼花轰炸!', sub: '三枚金7同轴定格 + 漫天霓虹星币暴击首领 pfx_ace_dice_jackpot' },
            ...commonTail('洛蒂', 'E01')
          ];
        default:
          return commonTail('主将', '01');
      }
    }

    _renderSandboxPane() {
      const sb = this._sbState();
      const M = window.MT.V14_META || {};
      const heroes = M.HEROES_META || [];
      if (!heroes.length) return;
      let heroIdx = heroes.findIndex((h) => h.id === sb.heroId);
      if (heroIdx < 0) { heroIdx = 0; sb.heroId = heroes[0].id; }
      const hero = heroes[heroIdx];

      // Medallion click -> toggle hero passive & evolution tooltip
      const med = document.getElementById('ps-sb-medallion');
      const tip = document.getElementById('ps-sb-hero-tip');
      const evoCfg = (M.HERO_EVOLUTIONS && M.HERO_EVOLUTIONS[hero.id]) || {};
      const w6List = Array.isArray(evoCfg.w6) ? evoCfg.w6 : (evoCfg.w6 ? [evoCfg.w6] : []);
      if (med && tip) {
        tip.innerHTML = `
          <div style="color:#ffd978;font-weight:700;margin-bottom:4px;">NO.${hero.code} ${hero.name} · ${hero.skillName}</div>
          <div><b>Ⅰ 初始：</b>${hero.desc || ''}</div>
          ${evoCfg.w3 ? `<div style="margin-top:4px;"><b>Ⅱ 觉醒（${evoCfg.w3.name}）：</b>${evoCfg.w3.desc}</div>` : ''}
          ${w6List.map((x) => `<div style="margin-top:4px;"><b>Ⅲ 路线${x.route || ''}（${x.name}）：</b>${x.desc}</div>`).join('')}
        `;
        med.onclick = () => tip.classList.toggle('hidden');
      }

      // All 12 playable heroes in exact HEROES_META order
      const heroWrap = document.getElementById('ps-sb-heroes');
      if (heroWrap) {
        heroWrap.innerHTML = heroes.map((h, i) => `
          <button type="button" class="ps-chip ${h.id === sb.heroId ? 'active' : ''}" data-sb-hero="${h.id}" title="第 ${i + 1}/12 位 · NO.${h.code} ${h.name}（${h.skillName}）">
            <span class="ps-chip-num">${String(i + 1).padStart(2, '0')}</span><span class="ps-chip-name">${h.name}·${h.skillName}</span>
          </button>`).join('');
        heroWrap.querySelectorAll('[data-sb-hero]').forEach((b) => {
          b.onclick = () => {
            sb.heroId = b.dataset.sbHero;
            sb.evoMode = 'w6a';
            this._sbResetAll();
          };
        });
      }

      const speedWrap = document.getElementById('ps-sb-speed');
      if (speedWrap) {
        speedWrap.innerHTML = [
          { v: 0.25, lbl: '0.25× 逐帧' },
          { v: 0.5, lbl: '0.5× 慢放' },
          { v: 1, lbl: '1× 原速' }
        ].map((it) => `<button type="button" class="ps-chip ${sb.speed === it.v ? 'active' : ''}" data-sb-spd="${it.v}">${it.lbl}</button>`).join('');
        speedWrap.querySelectorAll('[data-sb-spd]').forEach((b) => {
          b.onclick = () => { sb.speed = Number(b.dataset.sbSpd); this._renderSandboxPane(); };
        });
      }

      const bgWrap = document.getElementById('ps-sb-backdrop');
      if (bgWrap) {
        bgWrap.innerHTML = [
          { k: 'mirror', lbl: '镜湖实景' },
          { k: 'dark', lbl: '纯黑特效底' }
        ].map((it) => `<button type="button" class="ps-chip ${sb.backdrop === it.k ? 'active' : ''}" data-sb-bg="${it.k}">${it.lbl}</button>`).join('');
        bgWrap.querySelectorAll('[data-sb-bg]').forEach((b) => {
          b.onclick = () => { sb.backdrop = b.dataset.sbBg; this._renderSandboxPane(); };
        });
      }

      const resetBtn = document.getElementById('ps-sb-reset-btn');
      if (resetBtn) resetBtn.onclick = () => this._sbResetAll();

      // Universal Evolution Switcher + Sequential Stepper + Hero-Specific Resource Presets
      const stPanel = document.getElementById('ps-sb-state-panel');
      if (stPanel) {
        const w3Name = (evoCfg.w3 && evoCfg.w3.name) || 'W3觉醒';
        const w6aName = (w6List[0] && w6List[0].name) || '路线A';
        const w6bName = (w6List[1] && w6List[1].name) || '路线B';
        const evos = [
          { k: 'base', lbl: 'Ⅰ 初始' },
          { k: 'w3', lbl: `Ⅱ ${w3Name}` },
          { k: 'w6a', lbl: `ⅢA ${w6aName}` },
          ...(w6List.length > 1 ? [{ k: 'w6b', lbl: `ⅢB ${w6bName}` }] : [])
        ];

        let extraRow = '';
        if (sb.heroId === 'hero_11') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">血线预设</span>
              ${[{ v: 100, lbl: '满血100' }, { v: 25, lbl: '残血25' }, { v: 1, lbl: '绝境1HP' }].map((h) => `<button type="button" class="ps-sb-mini-chip ${sb.hp === h.v ? 'active' : ''}" data-sb-hp="${h.v}">${h.lbl}</button>`).join('')}
              <button type="button" class="ps-sb-mini-chip" id="ps-sb-rearm-parasol">${sb.parasolUsed ? '↺ 重置红伞' : '☂ 红伞待发'}</button>
            </div>`;
        } else if (sb.heroId === 'hero_02') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">护盾预设</span>
              ${[0, 30, 65].map((v) => `<button type="button" class="ps-sb-mini-chip ${sb.shield === v ? 'active' : ''}" data-sb-sh="${v}">🛡${v}</button>`).join('')}
              <button type="button" class="ps-sb-mini-chip ${sb.bossCharging ? 'active' : ''}" id="ps-sb-toggle-charge">${sb.bossCharging ? '🔥 Boss蓄力中' : '蓄力已断'}</button>
            </div>`;
        } else if (sb.heroId === 'hero_04') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">金库预设</span>
              ${[{ v: 60, l: '富豪60G' }, { v: 30, l: '常规30G' }, { v: -18, l: '透支-18G' }].map((g) => `<button type="button" class="ps-sb-mini-chip ${sb.gold === g.v ? 'active' : ''}" data-sb-gold="${g.v}">${g.l}</button>`).join('')}
            </div>`;
        } else if (sb.heroId === 'hero_05') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">空槽数量</span>
              ${[{ v: 0, l: '满编(空0)' }, { v: 1, l: '空1槽(2人)' }, { v: 2, l: '空2槽(独行1人)' }].map((x) => `<button type="button" class="ps-sb-mini-chip ${sb.emptySlots === x.v ? 'active' : ''}" data-sb-empty="${x.v}">${x.l}</button>`).join('')}
            </div>`;
        } else if (sb.heroId === 'hero_06') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">回声槽位</span>
              ${[0, 1, 2].map((i) => `<button type="button" class="ps-sb-mini-chip ${sb.echoSlot === i && sb.evoMode !== 'w6a' ? 'active' : ''}" data-sb-echo="${i}">♪ ${i + 1}号友军</button>`).join('')}
            </div>`;
        } else if (sb.heroId === 'hero_07') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">敌方毒层</span>
              ${[0, 25, 60].map((v) => `<button type="button" class="ps-sb-mini-chip ${sb.poison === v ? 'active' : ''}" data-sb-psn="${v}">🧪${v}层</button>`).join('')}
            </div>`;
        } else if (sb.heroId === 'hero_08') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">星盘刻位</span>
              ${[1, 2, 3].map((v) => `<button type="button" class="ps-sb-mini-chip ${sb.engravedSlots === v ? 'active' : ''}" data-sb-eng="${v}">✦刻${v}槽</button>`).join('')}
            </div>`;
        } else if (sb.heroId === 'hero_10') {
          extraRow = `
            <div class="ps-sb-state-row">
              <span class="ps-sb-state-lbl">血契层数</span>
              ${[1, 2, 3, 4].map((v) => `<button type="button" class="ps-sb-mini-chip ${sb.abyssPacts === v ? 'active' : ''}" data-sb-pact="${v}">⛧${v}印</button>`).join('')}
            </div>`;
        }

        stPanel.innerHTML = `
          <div class="ps-sb-state-row" style="justify-content:space-between;">
            <span class="ps-sb-state-lbl">顺位 ${heroIdx + 1}/${heroes.length} · NO.${hero.code} ${hero.name}</span>
            <span style="display:flex;gap:4px;">
              <button type="button" class="ps-sb-mini-chip" id="ps-sb-prev-hero">◀ 上一位</button>
              <button type="button" class="ps-sb-mini-chip" id="ps-sb-next-hero">下一位 ▶</button>
            </span>
          </div>
          <div class="ps-sb-state-row">
            <span class="ps-sb-state-lbl">进化阶段</span>
            ${evos.map((e) => `<button type="button" class="ps-sb-mini-chip ${sb.evoMode === e.k ? 'active' : ''}" data-sb-evo="${e.k}">${e.lbl}</button>`).join('')}
          </div>
          ${extraRow}
        `;

        const prevBtn = document.getElementById('ps-sb-prev-hero');
        const nextBtn = document.getElementById('ps-sb-next-hero');
        if (prevBtn) prevBtn.onclick = () => { sb.heroId = heroes[(heroIdx - 1 + heroes.length) % heroes.length].id; sb.evoMode = 'w6a'; this._sbResetAll(); };
        if (nextBtn) nextBtn.onclick = () => { sb.heroId = heroes[(heroIdx + 1) % heroes.length].id; sb.evoMode = 'w6a'; this._sbResetAll(); };

        stPanel.querySelectorAll('[data-sb-evo]').forEach((b) => {
          b.onclick = () => {
            sb.evoMode = b.dataset.sbEvo;
            if (sb.heroId === 'hero_11' && sb.evoMode === 'w6a') sb.parasolUsed = sb.hp === 1;
            if (sb.heroId === 'hero_08') sb.engravedSlots = sb.evoMode === 'w6b' ? 3 : sb.evoMode === 'base' ? 1 : 2;
            if (sb.heroId === 'hero_09') sb.relicCount = sb.evoMode === 'w6a' ? 3 : 2;
            this._sbSyncHud(true);
            this._renderSandboxPane();
            this._sbStatus(`已切换【${hero.name}】进化阶段：${b.textContent}（观察左上角专属像素槽实时形变）`);
          };
        });
        stPanel.querySelectorAll('[data-sb-hp]').forEach((b) => {
          b.onclick = () => { sb.hp = Number(b.dataset.sbHp); if (sb.hp > 1) sb.parasolUsed = false; this._sbSyncHud(true); this._renderSandboxPane(); };
        });
        const rearm = document.getElementById('ps-sb-rearm-parasol');
        if (rearm) rearm.onclick = () => { sb.parasolUsed = false; if (sb.hp <= 1) sb.hp = 28; sb.evoMode = 'w6a'; this._sbSyncHud(true); this._renderSandboxPane(); };
        stPanel.querySelectorAll('[data-sb-sh]').forEach((b) => {
          b.onclick = () => { sb.shield = Number(b.dataset.sbSh); this._sbSyncHud(true); this._renderSandboxPane(); };
        });
        const togCharge = document.getElementById('ps-sb-toggle-charge');
        if (togCharge) togCharge.onclick = () => { sb.bossCharging = !sb.bossCharging; sb.boss.intent = sb.bossCharging ? '🔥 蓄力重击读条中（可用破蓄力打断!）' : '⚔ 待命'; this._sbSyncHud(false); this._renderSandboxPane(); };
        stPanel.querySelectorAll('[data-sb-gold]').forEach((b) => {
          b.onclick = () => { sb.gold = Number(b.dataset.sbGold); this._sbSyncHud(true); this._renderSandboxPane(); };
        });
        stPanel.querySelectorAll('[data-sb-empty]').forEach((b) => {
          b.onclick = () => { sb.emptySlots = Number(b.dataset.sbEmpty); this._sbSyncHud(true); this._renderSandboxPane(); };
        });
        stPanel.querySelectorAll('[data-sb-echo]').forEach((b) => {
          b.onclick = () => { sb.echoSlot = Number(b.dataset.sbEcho); if (sb.evoMode === 'w6a') sb.evoMode = 'w3'; this._sbSyncHud(true); this._renderSandboxPane(); };
        });
        stPanel.querySelectorAll('[data-sb-psn]').forEach((b) => {
          b.onclick = () => { sb.poison = Number(b.dataset.sbPsn); this._sbSyncHud(true); this._renderSandboxPane(); };
        });
        stPanel.querySelectorAll('[data-sb-eng]').forEach((b) => {
          b.onclick = () => { sb.engravedSlots = Number(b.dataset.sbEng); sb.evoMode = sb.engravedSlots >= 3 ? 'w6b' : sb.engravedSlots === 2 ? 'w3' : 'base'; this._sbSyncHud(true); this._renderSandboxPane(); };
        });
        stPanel.querySelectorAll('[data-sb-pact]').forEach((b) => {
          b.onclick = () => { sb.abyssPacts = Number(b.dataset.sbPact); this._sbSyncHud(true); this._renderSandboxPane(); };
        });
      }

      // Interactive Battle Action Buttons
      const actWrap = document.getElementById('ps-sb-actions');
      if (actWrap) {
        const actions = this._sbGetHeroActions(sb.heroId);
        actWrap.innerHTML = actions.map((a) => `
          <button type="button" class="ps-act-btn ${a.primary ? 'primary' : ''} ${a.wide ? 'wide' : ''}" data-sb-act="${a.id}">
            <span class="ps-sb-tag ${a.tagCls || ''}">${a.tag}</span>${a.label}<small>${a.sub}</small>
          </button>
        `).join('');
        actWrap.querySelectorAll('[data-sb-act]').forEach((btn) => {
          btn.onclick = () => this._sbRunAction(btn.dataset.sbAct);
        });
      }

      this._sbSyncHud(false);
    }

    // ─── 通用友军冲锋挥击执行器（支持全 12 位主将受击专属特效覆盖，零复用默认刀光） ───
    _sbAllyStrike(slotIdx, opts = {}) {
      const sb = this._sbState();
      const ally = sb.allies[slotIdx] || sb.allies[0];
      const floorY = 278;
      const hitX = sb.boss.homeX - 18;
      const dashTo = sb.boss.homeX - 78;
      const hLv = opts.higanSlashLv || 0;
      const vfxKey = opts.vfxKey || (hLv > 0 ? 'pfx_ace_higan_slash' : 'pfx_sword_slash');
      const vfxFoot = Boolean(opts.vfxFoot);
      const vfxOpts = opts.vfxOpts || (hLv > 0 ? { fx: { level: hLv } } : {});
      const vfxScale = opts.vfxScale || (hLv >= 2 ? 1.88 : hLv === 1 ? 1.68 : 1.56);
      const dmg = opts.dmg || (hLv >= 2 ? 560 : hLv === 1 ? 270 : 180);
      const preDelay = opts.delay || 0;
      const big = Boolean(opts.big || hLv >= 2);

      this._sbAt(preDelay, () => {
        if (opts.badge) ally.badge = opts.badge;
        this._sbTweenX(ally, dashTo, 0.14);
        ally.anim = 0.44;
        if (hLv >= 2) {
          this._sbShowHeroCameo('hero_11', 74, 0.72);
          this._sbPulseMedallion('刀尖起舞 ×2');
        } else if (opts.cameoHero) {
          this._sbShowHeroCameo(opts.cameoHero, 78, 0.72);
        }
        if (opts.procText) this._sbPulseMedallion(opts.procText);
      });

      this._sbAt(preDelay + 0.14, () => {
        this._sbSpawnVfx(vfxKey, hitX, vfxFoot ? floorY : floorY - 64, vfxScale, vfxOpts);
        this._sbRing(hitX, floorY - 62, opts.ringColor || (hLv >= 2 ? '#ffd078' : hLv === 1 ? '#ef3230' : '#ffd966'), big ? 86 : 62, 0.24);
        if (opts.popTitle) this._sbPopup(hitX - 10, floorY - 134, opts.popTitle, opts.popColor || '#ffd078', big ? 24 : 20);
        else if (hLv >= 2) this._sbPopup(hitX - 10, floorY - 134, '刀尖起舞 ×2!', '#ffd078', 24);
        if (big) { sb.screenFlash = 0.14; sb.flashColor = opts.popColor || '#ffd078'; }
        if (opts.breakCharge && sb.bossCharging) {
          sb.bossCharging = false;
          sb.boss.intent = '💫 蓄力已被彻底打断！';
          this._sbPopup(hitX + 12, floorY - 160, '💥 蓄力打断!', '#7be8ff', 22);
        }
        sb.boss.flash = 0.15;
        sb.boss.knock = big ? 22 : 13;
        sb.bossHp = Math.max(0, sb.bossHp - dmg);
        if (sb.bossHp === 0) sb.bossHp = sb.bossMaxHp;
        sb.hitstop = big ? 0.072 : 0.042;
        sb.shake = big ? 0.16 : 0.10;
        sb.shakeAmp = big ? 6.5 : 3.8;
        this._sbPopup(hitX + 8, floorY - 102, `-${dmg}`, opts.popColor || '#ffe29a', big ? 25 : 21);
        if (this.app && this.app.audio && this.app.audio.tone) {
          this.app.audio.tone(big ? 236 : 188, 0.11, 'sawtooth', 0.06, 0, 90);
        }
        this._sbSyncHud(Boolean(opts.flashGauge || hLv > 0));
      });

      this._sbAt(preDelay + 0.34, () => {
        this._sbTweenX(ally, ally.homeX, 0.14);
        ally.badge = '';
      });
    }

    _sbRunAction(actId) {
      const sb = this._sbState();
      const M = window.MT.V14_META || {};
      const hero = (M.HEROES_META || []).find((h) => h.id === sb.heroId) || (M.HEROES_META || [])[0];
      const floorY = 278;
      const hitX = sb.boss.homeX - 18;

      // Universal Cinema & Boss Counterattack Actions
      if (actId === 'c_sortie' || actId === 'm_sortie' || actId === 'l_sortie') {
        if (this.app && this.app.playHeroSortieTransition) this.app.playHeroSortieTransition(hero);
        this._sbStatus(`正在播放【${hero.name}】开局出征揭幕过渡动画（#hero-sortie-veil）。`);
        return;
      }
      if (actId === 'c_dnf_cutin' || actId === 'm_dnf_cutin' || actId === 'l_dnf_cutin') {
        if (this.app && this.app.playDnfAwakeningCutIn) {
          this.app.playDnfAwakeningCutIn(`Ⅲ阶觉醒 · ${hero.skillName || hero.name}`, '', { hero, kicker: `NO.${hero.code} · ${hero.codename} · AWAKENING`, duration: 1100 });
        }
        this._sbStatus(`正在播放【${hero.name}】全屏 DNF 觉醒 / 终结斩杀立绘特写。`);
        return;
      }

      this._sbClearTimeline();

      if (actId === 'c_boss_hit' || actId === 'm_boss_hit' || actId === 'l_boss_hit') {
        const rawDmg = 55;
        sb.boss.intent = `💥 蓄力猛击 · ${rawDmg} 伤害`;
        this._sbSyncHud(false);
        this._sbTweenX(sb.boss, 430, 0.18);
        sb.boss.anim = 0.52;
        this._sbAt(0.18, () => {
          const blocked = Math.min(sb.shield, rawDmg);
          const lost = rawDmg - blocked;
          sb.shield -= blocked;
          sb.hp = Math.max(18, sb.hp - lost);
          const fullBlocked = lost <= 0;
          this._sbSpawnVfx(fullBlocked ? 'pfx_shield_block' : 'pfx_blunt_hit', 365, floorY - 56, 1.55, { flipX: true });
          this._sbRing(365, floorY - 56, fullBlocked ? '#7be8ff' : '#ff4757', 72, 0.24);
          sb.allies.forEach((a) => { a.knock = fullBlocked ? -8 : -16; a.flash = 0.14; });
          sb.shake = 0.16; sb.shakeAmp = fullBlocked ? 4 : 6.5;
          this._sbPopup(310, floorY - 116, fullBlocked ? `护盾完美挡下 ${blocked}!` : `-${lost} HP${blocked ? ` (挡${blocked})` : ''}`, fullBlocked ? '#7be8ff' : '#ff5c72', 22);
          if (this.app && this.app.audio && this.app.audio.tone) this.app.audio.tone(fullBlocked ? 520 : 118, 0.16, 'sawtooth', 0.08, 0, fullBlocked ? 740 : 52);
          this._sbSyncHud(true);
          this._renderSandboxPane();
        });
        this._sbAt(0.42, () => {
          this._sbTweenX(sb.boss, sb.boss.homeX, 0.18);
          sb.boss.intent = '⚔ 待命 · 可继续触发主将技能交互';
          this._sbSyncHud(false);
        });
        this._sbStatus('【敌方交互 · Boss 常规重击】首领扑向友军三机位，优先结算护盾抵挡并同步更新左上角挂件。');
        return;
      }

      // ─── 1. 露西娅 (hero_01) ───
      const runLuciaSlash = (lv, delay = 0) => {
        this._sbAt(delay, () => {
          const startX = 110, toX = sb.boss.homeX - 78, dist = toX - startX;
          this._sbSpawnVfx('pfx_ace_sakura_dash', startX, floorY, 1.55, { fx: { len: dist / 1.9 } });
          for (let k = 1; k <= 3; k++) {
            sb.ghosts.push({ unitId: 'f1_spellbladeadept', x: startX + dist * (k / 3), t: 0, life: 0.2, el: 0.08 * k, tint: k === 3 ? '#ffd0dc' : '#ff4d6a', a: 0.34 + k * 0.12 });
          }
          this._sbShowHeroCameo('hero_01', toX, 0.68);
          this._sbPulseMedallion(`剑舞追斩 · ${['一', '二', '三'][lv - 1]}斩`);
        });
        this._sbAt(delay + 0.11, () => {
          this._sbSpawnVfx('pfx_ace_sakura_slash', hitX + 2, floorY - 62, 1.72, { fx: { level: lv } });
          sb.bladePower = 0; sb.bladeCount = 0;
          this._sbSyncHud(true);
        });
        [0.08, 0.19, 0.30].slice(0, lv).forEach((ht, idx) => {
          this._sbAt(delay + 0.11 + ht, () => {
            const last = idx === lv - 1;
            sb.boss.flash = 0.15; sb.boss.knock = last ? 18 + lv * 3 : 9;
            sb.hitstop = last ? 0.065 : 0.028; sb.shake = 0.14; sb.shakeAmp = 4 + lv * 1.6;
            if (last) {
              const dmg = 180 * lv;
              sb.bossHp = Math.max(200, sb.bossHp - dmg);
              this._sbPopup(hitX - 14, floorY - 134, `${['一', '二', '三'][lv - 1]}斩!`, '#ffd966', 24 + lv * 2);
              this._sbPopup(hitX + 14, floorY - 98, `-${dmg}`, '#ff9ab2', 22);
              this._sbSyncHud(false);
            }
          });
        });
      };
      if (actId === 'l_ally_step') {
        const idx = sb.allyTurn++ % 3;
        this._sbAllyStrike(idx, { dmg: 140 });
        this._sbAt(0.18, () => {
          sb.bladeCount += 1; sb.bladePower += 42;
          this._sbSpawnVfx('pfx_ace_sakura_charge', hitX, floorY - 62, 1.45, { fx: { ready: sb.bladeCount >= 2 ? 1 : 0 } });
          this._sbSyncHud(false);
          if (sb.bladeCount >= 3) { sb.bladeHandSlash = (sb.bladeHandSlash % 3) + 1; runLuciaSlash(sb.bladeHandSlash, 0.32); }
        });
        this._sbStatus('【露西娅 · 剑势充能】占位友军出手飞樱蓄势，满 3 段后露西娅亲自登桥追斩。');
        return;
      }
      if (actId === 'l_slash_1' || actId === 'l_slash_2' || actId === 'l_slash_3') {
        const lv = Number(actId.slice(-1));
        runLuciaSlash(lv, 0.04);
        this._sbStatus(`【露西娅 · ${['一', '二', '三'][lv - 1]}斩】三残影樱花疾行 + 居合剑舞追斩。`);
        return;
      }
      if (actId === 'l_full_tour') {
        sb.bladeCount = 0; sb.bladePower = 0; sb.bladeHandSlash = 0;
        let t0 = 0.06;
        for (let r = 1; r <= 3; r++) {
          for (let s = 0; s < 3; s++) {
            this._sbAllyStrike(s, { delay: t0, dmg: 135 });
            this._sbAt(t0 + 0.16, () => {
              sb.bladeCount++; sb.bladePower += 40;
              this._sbSpawnVfx('pfx_ace_sakura_charge', hitX, floorY - 62, 1.42, { fx: { ready: sb.bladeCount >= 2 ? 1 : 0 } });
              this._sbSyncHud(false);
            });
            t0 += 0.54;
          }
          runLuciaSlash(r, t0 + 0.08);
          t0 += 1.2;
        }
        this._sbStatus('▶ 正在演练露西娅三轮剑舞追斩（1/2/3号友军轮流出刀 → 一斩 / 二斩 / 三斩）。');
        return;
      }

      // ─── 2. 克莱尔 (hero_02 · 盾击) ───
      const runClaireBash = (mode, delay = 0) => {
        this._sbAt(delay, () => {
          if (sb.shield <= 0) sb.shield = 52;
          sb.evoMode = mode === 3 ? 'w6b' : mode === 2 ? 'w6a' : mode === 1 ? 'w3' : 'base';
          this._sbShowHeroCameo('hero_02', sb.boss.homeX - 92, 0.82);
          const names = ['盾击爆发 ×2', '重锤盾击 ×4破蓄', '盾山镇压(留半盾)', '盾转攻(不碎盾)'];
          this._sbPulseMedallion(names[mode]);
          this._sbShowCutIn(`🛡 ${names[mode]}`, '圣盾纹章 · 主动爆发');
        });
        this._sbAt(delay + 0.14, () => {
          const dmg = (sb.shield || 48) * (mode === 1 ? 4 : 2);
          if (mode === 0 || mode === 1) sb.shield = 0;
          else if (mode === 2) sb.shield = Math.ceil(sb.shield * 0.5);
          this._sbSpawnVfx('pfx_ace_aegis_bash', hitX, floorY, 1.82, { fx: { mode } });
          this._sbRing(hitX, floorY - 56, mode >= 2 ? '#ffd978' : '#8ee8ff', 92, 0.28);
          if (mode === 1 && sb.bossCharging) {
            sb.bossCharging = false;
            sb.boss.intent = '💫 蓄力已被重锤盾击砸断！';
            this._sbPopup(hitX, floorY - 156, '💥 破蓄力 ×4!', '#8ee8ff', 24);
          }
          sb.boss.flash = 0.16; sb.boss.knock = 24; sb.hitstop = 0.08; sb.shake = 0.18; sb.shakeAmp = 7.2;
          sb.bossHp = Math.max(200, sb.bossHp - dmg);
          this._sbPopup(hitX, floorY - 118, `-${dmg}`, '#9ee8ff', 26);
          this._sbSyncHud(true);
          this._renderSandboxPane();
        });
      };
      if (actId === 'c2_ward_50' || actId === 'c2_ward_100') {
        const keepAll = actId === 'c2_ward_100' ? 1 : 0;
        sb.evoMode = keepAll ? 'w6a' : 'base';
        sb.shield = keepAll ? 72 : 44;
        this._sbSpawnVfx('pfx_ace_aegis_ward', 244, floorY, 1.78, { fx: { keepAll } });
        this._sbPopup(244, floorY - 122, keepAll ? '🏰 盾山 · 100%护盾永续!' : '🛡 坚壁 · 保留50%护盾', '#9ee8ff', 21);
        this._sbPulseMedallion(keepAll ? '盾山全留' : '开场留盾');
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbStatus(keepAll ? '【ⅢA · 盾山】回合初铂金双层城垛锁死 100% 护盾不衰减。' : '【Ⅰ阶 · 坚壁】回合初全队升起六棱冰蓝城垛保留 50% 护盾。');
        return;
      }
      if (actId.startsWith('c2_bash_')) {
        const mMap = { c2_bash_std: 0, c2_bash_break: 1, c2_bash_keep: 2, c2_bash_spear: 3 };
        if (actId === 'c2_bash_break') sb.bossCharging = true;
        runClaireBash(mMap[actId] || 0, 0.05);
        this._sbStatus('【克莱尔 · 盾击】克莱尔跃至敌阵前发动专属圣盾猛击 pfx_ace_aegis_bash。');
        return;
      }
      if (actId === 'c2_full_tour') {
        sb.shield = 48; sb.bossCharging = true;
        this._sbAt(0.06, () => { this._sbSpawnVfx('pfx_ace_aegis_ward', 244, floorY, 1.75, { fx: { keepAll: 0 } }); this._sbPopup(244, floorY - 120, '🛡 开场留盾 +48', '#9ee8ff', 20); this._sbSyncHud(true); });
        runClaireBash(0, 1.05);
        this._sbAt(2.15, () => { sb.shield = 56; sb.bossCharging = true; this._sbSyncHud(true); });
        runClaireBash(1, 2.35);
        this._sbAt(3.55, () => { sb.shield = 72; this._sbSpawnVfx('pfx_ace_aegis_ward', 244, floorY, 1.8, { fx: { keepAll: 1 } }); this._sbSyncHud(true); });
        runClaireBash(2, 4.45);
        this._sbAt(5.65, () => { sb.shield = 72; this._sbSyncHud(true); });
        runClaireBash(3, 5.80);
        this._sbStatus('▶ 正在自动演练克莱尔全套交互：留盾阵 → Ⅰ阶碎盾 → Ⅱ阶破蓄力 → ⅢA盾山半留 → ⅢB盾转攻不碎盾！');
        return;
      }

      // ─── 3. 维奥拉 (hero_04 · 金币雨) ───
      const runViolaRain = (coins, canBreak, debt, delay = 0) => {
        this._sbAt(delay, () => {
          this._sbShowHeroCameo('hero_04', 96, 0.85);
          const tag = debt ? '透支血契豪雨' : canBreak ? '一掷千金·破蓄' : `皇家金币雨 ×${coins}`;
          this._sbPulseMedallion(tag);
          this._sbShowCutIn(`💰 ${tag}`, debt ? '负债上限解放 · 赤红血币倾泻' : '金权至上 · 天降横财');
          this._sbSpawnVfx('pfx_ace_gilded_rain', hitX, floorY, 1.82, { fx: { coins, canBreak: canBreak ? 1 : 0, debt: debt ? 1 : 0 } });
        });
        this._sbAt(delay + 0.20, () => {
          const dmg = coins * 115;
          if (canBreak && sb.bossCharging) { sb.bossCharging = false; sb.boss.intent = '💫 蓄力被重金巨币砸断！'; }
          sb.gold = debt ? -18 : Math.max(0, sb.gold - coins * 5);
          sb.boss.flash = 0.16; sb.boss.knock = 22; sb.hitstop = 0.075; sb.shake = 0.18; sb.shakeAmp = 6.8;
          sb.bossHp = Math.max(200, sb.bossHp - dmg);
          this._sbPopup(hitX, floorY - 122, `-${dmg}`, debt ? '#ff647c' : '#ffd966', 26);
          this._sbSyncHud(true); this._renderSandboxPane();
        });
      };
      if (actId === 'v4_mint') {
        sb.gold = Math.max(12, sb.gold + 12);
        const a = sb.allies[1];
        this._sbSpawnVfx('pfx_ace_gilded_mint', a.x, floorY, 1.68, { fx: { debt: sb.gold < 0 ? 1 : 0 } });
        this._sbPopup(a.x, floorY - 120, '💰 黄金铸印 +12G', '#ffd966', 20);
        this._sbPulseMedallion('黄金铸印 +12G');
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(1, { delay: 0.32, dmg: 210, badge: '+12G' });
        this._sbStatus('【Ⅰ阶 · 黄金铸印】友军触发回金效果时脚下绽开八角金库阵 pfx_ace_gilded_mint。');
        return;
      }
      if (actId === 'v4_rain_base') { sb.evoMode = 'base'; sb.gold = 35; runViolaRain(4, 0, 0, 0.05); this._sbStatus('【维奥拉 · 金币雨】消耗金币召唤皇室金币流星轰顶。'); return; }
      if (actId === 'v4_rain_break') { sb.evoMode = 'w3'; sb.bossCharging = true; sb.gold = 45; runViolaRain(5, 1, 0, 0.05); this._sbStatus('【Ⅱ阶 · 一掷千金】重金巨币砸碎首领蓄力红环！'); return; }
      if (actId === 'v4_rain_debt') {
        sb.evoMode = 'w6a'; sb.gold = -18;
        this._sbSpawnVfx('pfx_ace_gilded_mint', 138, floorY, 1.68, { fx: { debt: 1 } });
        runViolaRain(6, 1, 1, 0.35);
        this._sbStatus('【ⅢA · 透支血契】允许负债至 -20G，赤金血契硬币狂暴倾泻！');
        return;
      }
      if (actId === 'v4_rain_comp') { sb.evoMode = 'w6b'; sb.gold = 65; runViolaRain(6, 0, 0, 0.05); this._sbStatus('【ⅢB · 复利满贯】高额存款利息加持，6枚金柱齐落！'); return; }
      if (actId === 'v4_full_tour') {
        sb.gold = 28; sb.bossCharging = true;
        this._sbAt(0.06, () => { sb.gold += 12; this._sbSpawnVfx('pfx_ace_gilded_mint', 244, floorY, 1.68, { fx: { debt: 0 } }); this._sbPopup(244, floorY - 120, '💰 铸印 +12G', '#ffd966', 20); this._sbSyncHud(true); });
        runViolaRain(3, 0, 0, 0.95);
        this._sbAt(2.15, () => { sb.evoMode = 'w3'; sb.gold = 50; sb.bossCharging = true; this._sbSyncHud(true); });
        runViolaRain(5, 1, 0, 2.30);
        this._sbAt(3.55, () => { sb.evoMode = 'w6a'; sb.gold = -18; this._sbSpawnVfx('pfx_ace_gilded_mint', 138, floorY, 1.68, { fx: { debt: 1 } }); this._sbSyncHud(true); });
        runViolaRain(6, 1, 1, 3.90);
        this._sbAt(5.20, () => { sb.evoMode = 'w6b'; sb.gold = 68; this._sbSyncHud(true); });
        runViolaRain(6, 0, 0, 5.35);
        this._sbStatus('▶ 正在演练维奥拉全套金权交互：黄金铸印 → 金币雨 → 千金破蓄 → 透支血契雨 → 复利满贯！');
        return;
      }

      // ─── 4. 琳恩 (hero_05 · 补位) ───
      if (actId === 'yn_howl') {
        if (sb.emptySlots < 1) sb.emptySlots = 2;
        [2, 1].slice(0, sb.emptySlots).forEach((sIdx, i) => {
          this._sbAt(i * 0.14, () => {
            const ax = sb.allies[sIdx].homeX;
            this._sbSpawnVfx('pfx_ace_eclipse_howl', ax, floorY, 1.72);
            this._sbPopup(ax, floorY - 118, '🐺 空槽狼魂 +攻!', '#ffb347', 19);
          });
        });
        this._sbPulseMedallion(`空${sb.emptySlots}槽 · 孤狼共鸣`);
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbStatus('【琳恩 · 空槽共鸣】场上空缺的友军槽位燃起琥珀日珥狼爪火柱 pfx_ace_eclipse_howl。');
        return;
      }
      if (actId === 'yn_pounce_1' || actId === 'yn_pounce_2') {
        const m = actId === 'yn_pounce_2' ? 1 : 0;
        sb.evoMode = m ? 'w3' : 'base';
        sb.emptySlots = m ? 2 : 1;
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(0, { vfxKey: 'pfx_ace_eclipse_pounce', vfxFoot: true, vfxScale: 1.78, vfxOpts: { fx: { mode: m } }, dmg: m ? 390 : 250, big: Boolean(m), popTitle: m ? '🐺 孤狼突袭!' : '🐺 补位利爪!', popColor: '#ffc45c', cameoHero: 'hero_05', procText: m ? 'Ⅱ阶 孤狼突袭' : 'Ⅰ阶 补位' });
        this._sbStatus('【琳恩 · 孤狼扑击】在场友军获得空槽补位加成，挥出琥珀狼爪撕裂 pfx_ace_eclipse_pounce。');
        return;
      }
      if (actId === 'yn_solo_3') {
        sb.evoMode = 'w6a'; sb.emptySlots = 2;
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbSpawnVfx('pfx_ace_eclipse_howl', sb.allies[1].homeX, floorY, 1.7);
        this._sbSpawnVfx('pfx_ace_eclipse_howl', sb.allies[2].homeX, floorY, 1.7);
        [0.32, 0.88, 1.44].forEach((d, i) => {
          this._sbAllyStrike(0, { delay: d, vfxKey: 'pfx_ace_eclipse_pounce', vfxFoot: true, vfxScale: 1.86, vfxOpts: { fx: { mode: 2 } }, dmg: 460 + i * 60, big: i === 2, badge: `独行${i + 1}/3`, popTitle: i === 2 ? '☀ 独行天狼·三连绝杀!' : '', popColor: '#ffd268', cameoHero: i === 0 ? 'hero_05' : null, procText: i === 0 ? 'ⅢA 独行×3动' : '' });
        });
        this._sbStatus('【ⅢA · 独行天狼】仅上阵1名友军(空2槽)，连续扑击 3 次白热耀金狼首绝杀！');
        return;
      }
      if (actId === 'yn_alpha') {
        sb.evoMode = 'w6b'; sb.emptySlots = 1;
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbSpawnVfx('pfx_ace_eclipse_howl', sb.allies[2].homeX, floorY, 1.72);
        this._sbAllyStrike(0, { delay: 0.28, vfxKey: 'pfx_ace_eclipse_pounce', vfxFoot: true, vfxScale: 1.8, vfxOpts: { fx: { mode: 2 } }, dmg: 380, badge: '🐺头狼1', cameoHero: 'hero_05', procText: 'ⅢB 头狼领群' });
        this._sbAllyStrike(1, { delay: 0.84, vfxKey: 'pfx_ace_eclipse_pounce', vfxFoot: true, vfxScale: 1.8, vfxOpts: { fx: { mode: 2 } }, dmg: 410, big: true, badge: '🐺头狼2', popTitle: '🐺 群狼齐扑!', popColor: '#ffc45c' });
        this._sbStatus('【ⅢB · 头狼领群】空1槽强化场上双狼友军接连发动头狼撕裂！');
        return;
      }
      if (actId === 'yn_full_tour') {
        sb.evoMode = 'w6a'; sb.emptySlots = 1; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAt(0.06, () => { this._sbSpawnVfx('pfx_ace_eclipse_howl', sb.allies[2].homeX, floorY, 1.72); this._sbPopup(sb.allies[2].homeX, floorY - 118, '🐺 空槽共鸣!', '#ffb347', 20); });
        this._sbAllyStrike(0, { delay: 0.42, vfxKey: 'pfx_ace_eclipse_pounce', vfxFoot: true, vfxOpts: { fx: { mode: 0 } }, dmg: 250, popTitle: 'Ⅰ阶 补位利爪' });
        this._sbAt(1.35, () => { sb.evoMode = 'w3'; sb.emptySlots = 2; this._sbSpawnVfx('pfx_ace_eclipse_howl', sb.allies[1].homeX, floorY, 1.72); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(0, { delay: 1.68, vfxKey: 'pfx_ace_eclipse_pounce', vfxFoot: true, vfxOpts: { fx: { mode: 1 } }, dmg: 390, big: true, popTitle: 'Ⅱ阶 孤狼突袭' });
        this._sbAt(2.65, () => { sb.evoMode = 'w6a'; sb.emptySlots = 2; this._sbSyncHud(true); this._renderSandboxPane(); });
        [2.85, 3.40, 3.95].forEach((d, i) => {
          this._sbAllyStrike(0, { delay: d, vfxKey: 'pfx_ace_eclipse_pounce', vfxFoot: true, vfxScale: 1.88, vfxOpts: { fx: { mode: 2 } }, dmg: 480, big: i === 2, badge: `独行${i + 1}/3`, popTitle: i === 2 ? '☀ 独行三连绝杀!' : '', cameoHero: i === 0 ? 'hero_05' : null });
        });
        this._sbStatus('▶ 正在演练琳恩全套空槽孤狼交互：狼嚎共鸣 → 补位利爪 → 孤狼突袭 → 独行1人三连扑杀！');
        return;
      }

      // ─── 5. 尤莉 (hero_06 · 回声) ───
      if (actId === 'yu_pick_slot') {
        sb.evoMode = 'w3';
        const prevX = sb.allies[sb.echoSlot].homeX;
        sb.echoSlot = (sb.echoSlot + 1) % 3;
        const nextX = sb.allies[sb.echoSlot].homeX;
        this._sbSpawnVfx('pfx_ace_echo_ribbon', Math.round((prevX + nextX) * 0.5), floorY, 1.72, { fx: { spanX: Math.max(60, Math.abs(nextX - prevX)), trio: 0 } });
        this._sbPopup(nextX, floorY - 120, `♪ 回声锁定 ${sb.echoSlot + 1}号位`, '#5ef2d6', 20);
        this._sbPulseMedallion(`指定 ${sb.echoSlot + 1}号回声`);
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbStatus(`【Ⅱ阶 · 指定回声】五线谱流光跃迁并锁定 ${sb.echoSlot + 1} 号友军机位。`);
        return;
      }
      if (actId === 'yu_echo_1') {
        const s = sb.echoSlot;
        const ax = sb.allies[s].homeX;
        this._sbShowHeroCameo('hero_06', 76, 0.78);
        this._sbSpawnVfx('pfx_ace_echo_ribbon', ax, floorY, 1.7, { fx: { spanX: 84, trio: 0 } });
        this._sbAllyStrike(s, { delay: 0.22, dmg: 220, badge: '原音1' });
        this._sbAllyStrike(s, { delay: 0.78, vfxKey: 'pfx_ace_echo_crescendo', vfxOpts: { fx: { trio: 0 } }, dmg: 285, big: true, badge: '♪回声+1', popTitle: '♪ 回声重奏!', popColor: '#68ffe0', flashGauge: true, procText: '回声重奏 +1动' });
        this._sbStatus('【Ⅰ阶 · 回声重奏】回声槽友军脚下浮升五线谱流光，连击第二刀绽开翡翠音叉波纹！');
        return;
      }
      if (actId === 'yu_all_symphony') {
        sb.evoMode = 'w6a'; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbShowHeroCameo('hero_06', 76, 0.95);
        this._sbSpawnVfx('pfx_ace_echo_ribbon', 244, floorY, 1.82, { fx: { spanX: 120, trio: 1 } });
        [0, 1, 2].forEach((s, i) => {
          this._sbAllyStrike(s, { delay: 0.28 + i * 0.56, vfxKey: 'pfx_ace_echo_crescendo', vfxOpts: { fx: { trio: i === 2 ? 1 : 0 } }, dmg: 310 + i * 45, big: i === 2, badge: '♬交响', popTitle: i === 2 ? '♬ 全槽翡翠交响!' : '', popColor: '#68ffe0', flashGauge: i === 2 });
        });
        this._sbStatus('【ⅢA · 全槽交响】1/2/3号全体友军同时享有回声共鸣，依次奏响翡翠交响斩！');
        return;
      }
      if (actId === 'yu_trio_finale') {
        sb.evoMode = 'w6b'; sb.echoSlot = 0; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbShowHeroCameo('hero_06', 76, 0.95);
        this._sbSpawnVfx('pfx_ace_echo_ribbon', 138, floorY, 1.8, { fx: { spanX: 96, trio: 1 } });
        [0.24, 0.76, 1.28].forEach((d, i) => {
          this._sbAllyStrike(0, { delay: d, vfxKey: 'pfx_ace_echo_crescendo', vfxScale: i === 2 ? 1.9 : 1.68, vfxOpts: { fx: { trio: i === 2 ? 1 : 0 } }, dmg: 260 + i * 120, big: i === 2, badge: `♬${i + 1}/3重`, popTitle: i === 2 ? '♬ 三重回声终章!' : '', popColor: '#68ffe0', flashGauge: i === 2, procText: i === 2 ? 'ⅢB 三重终章' : '' });
        });
        this._sbStatus('【ⅢB · 三重回声】1号位连续响彻三段回声，终章炸开竖琴圣咏光柱！');
        return;
      }
      if (actId === 'yu_full_tour') {
        sb.evoMode = 'w3'; sb.echoSlot = 1; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbSpawnVfx('pfx_ace_echo_ribbon', 244, floorY, 1.72, { fx: { spanX: 96, trio: 0 } });
        this._sbAllyStrike(1, { delay: 0.25, vfxKey: 'pfx_ace_echo_crescendo', vfxOpts: { fx: { trio: 0 } }, dmg: 270, popTitle: '♪ 单槽回声', popColor: '#68ffe0' });
        this._sbAt(1.25, () => { sb.evoMode = 'w6a'; this._sbSpawnVfx('pfx_ace_echo_ribbon', 244, floorY, 1.82, { fx: { spanX: 120, trio: 1 } }); this._sbSyncHud(true); this._renderSandboxPane(); });
        [0, 1, 2].forEach((s, i) => this._sbAllyStrike(s, { delay: 1.50 + i * 0.50, vfxKey: 'pfx_ace_echo_crescendo', vfxOpts: { fx: { trio: 0 } }, dmg: 300, badge: '♬全槽' }));
        this._sbAt(3.25, () => { sb.evoMode = 'w6b'; sb.echoSlot = 0; this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(0, { delay: 3.45, vfxKey: 'pfx_ace_echo_crescendo', vfxScale: 1.92, vfxOpts: { fx: { trio: 1 } }, dmg: 540, big: true, popTitle: '♬ 三重回声终章!', popColor: '#68ffe0', cameoHero: 'hero_06', flashGauge: true });
        this._sbStatus('▶ 正在演练尤莉全套回声交互：单槽五线谱 → ⅢA全槽翡翠交响 → ⅢB三重回声终章！');
        return;
      }

      // ─── 6. 薇洛 (hero_07 · 催化) ───
      if (actId === 'wi_stack') {
        sb.poison += 18;
        this._sbAllyStrike(1, { vfxKey: 'pfx_ace_venom_bloom', vfxFoot: true, vfxScale: 1.65, vfxOpts: { fx: { root: 0, temper: 0 } }, dmg: 195, badge: '+18毒', popTitle: `🧪 剧毒 ${sb.poison}层`, popColor: '#7dff59', flashGauge: true });
        this._sbStatus('【Ⅰ阶 · 炼金施毒】友军攻击叠加剧毒层数并充能左上角炼金烧瓶。');
        return;
      }
      if (actId === 'wi_catalyze') {
        if (sb.poison < 15) sb.poison = 24;
        sb.poison *= 2;
        this._sbShowHeroCameo('hero_07', 92, 0.85);
        this._sbSpawnVfx('pfx_ace_venom_catalyze', hitX, floorY, 1.85);
        this._sbPulseMedallion(`催化翻倍 → ${sb.poison}层!`);
        this._sbShowCutIn('🧪 剧毒催化 ×2', `敌方毒层瞬间沸腾至 ${sb.poison} 层！`);
        this._sbAt(0.18, () => {
          sb.boss.flash = 0.15; sb.boss.knock = 16; sb.shake = 0.14; sb.shakeAmp = 5.2;
          this._sbPopup(hitX, floorY - 128, `🧪 毒层 ×2 → ${sb.poison}!`, '#7dff59', 25);
          this._sbSyncHud(true); this._renderSandboxPane();
        });
        this._sbStatus('【主动 · 催化】薇洛倾倒炼金母液使首领剧毒层数直接翻倍 pfx_ace_venom_catalyze！');
        return;
      }
      if (actId === 'wi_tick' || actId === 'wi_root') {
        const isRoot = actId === 'wi_root';
        if (isRoot) sb.evoMode = 'w6a';
        if (sb.poison < 20) sb.poison = 36;
        const dmg = sb.poison * 8;
        if (!isRoot) sb.poison = Math.floor(sb.poison * 0.5);
        this._sbSpawnVfx('pfx_ace_venom_bloom', hitX, floorY, 1.82, { fx: { root: isRoot ? 1 : 0, temper: 0 } });
        sb.boss.flash = 0.15; sb.boss.knock = 14; sb.bossHp = Math.max(200, sb.bossHp - dmg);
        this._sbPopup(hitX, floorY - 124, isRoot ? `🌿 毒根蚀骨 -${dmg} (不掉层!)` : `☠ 毒发 -${dmg}`, '#7dff59', 23);
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbStatus(isRoot ? '【ⅢA · 毒根】翡翠毒藤扎根首领脚下，回合末跳毒后层数100%保留！' : '【回合末 · 毒发】酸绿毒泡炸裂结算剧毒伤害。');
        return;
      }
      if (actId === 'wi_temper') {
        sb.evoMode = 'w6b';
        if (sb.poison < 30) sb.poison = 44;
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(2, { vfxKey: 'pfx_ace_venom_bloom', vfxFoot: true, vfxScale: 1.86, vfxOpts: { fx: { root: 0, temper: 1 } }, dmg: 220 + sb.poison * 4, big: true, badge: '💜淬毒', popTitle: '💜 淬毒穿刺 (+50%毒伤)!', popColor: '#d982ff', cameoHero: 'hero_07', flashGauge: true, procText: 'ⅢB 淬毒穿刺' });
        this._sbStatus('【ⅢB · 淬毒】全队普攻附带当前毒层50%额外紫晶穿刺爆发 temper:1！');
        return;
      }
      if (actId === 'wi_full_tour') {
        sb.poison = 24; sb.evoMode = 'w6a'; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(1, { delay: 0.06, vfxKey: 'pfx_ace_venom_bloom', vfxFoot: true, vfxOpts: { fx: { root: 0, temper: 0 } }, dmg: 190, popTitle: '+16剧毒', popColor: '#7dff59' });
        this._sbAt(1.05, () => { sb.poison = 80; this._sbShowHeroCameo('hero_07', 92, 0.8); this._sbSpawnVfx('pfx_ace_venom_catalyze', hitX, floorY, 1.85); this._sbPopup(hitX, floorY - 130, '🧪 催化翻倍 → 80层!', '#7dff59', 24); this._sbSyncHud(true); });
        this._sbAt(2.20, () => { this._sbSpawnVfx('pfx_ace_venom_bloom', hitX, floorY, 1.84, { fx: { root: 1, temper: 0 } }); sb.bossHp = Math.max(200, sb.bossHp - 480); this._sbPopup(hitX, floorY - 122, '🌿 毒根跳伤 -480 (80层保留!)', '#7dff59', 23); this._sbSyncHud(true); });
        this._sbAt(3.30, () => { sb.evoMode = 'w6b'; this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(2, { delay: 3.45, vfxKey: 'pfx_ace_venom_bloom', vfxFoot: true, vfxScale: 1.88, vfxOpts: { fx: { root: 1, temper: 1 } }, dmg: 580, big: true, popTitle: '💜 淬毒终极穿刺!', popColor: '#d982ff', flashGauge: true });
        this._sbStatus('▶ 正在演练薇洛全套炼金剧毒交互：施毒 → 主动催化×2 → 毒根永续跳伤 → 淬毒紫晶穿刺！');
        return;
      }

      // ─── 7. 莱拉 (hero_03 · 灵手) ───
      if (actId === 'ly_shuffle' || actId === 'ly_pick3' || actId === 'ly_encore') {
        const isEncore = actId === 'ly_encore';
        if (isEncore) sb.evoMode = 'w6b';
        else if (actId === 'ly_pick3') sb.evoMode = 'w3';
        sb.exileCount = Math.min(6, sb.exileCount + 2);
        this._sbShowHeroCameo('hero_03', 90, 0.8);
        this._sbSpawnVfx('pfx_ace_deal_shuffle', 244, floorY, 1.78, { fx: { encore: isEncore ? 1 : 0 } });
        this._sbPopup(244, floorY - 124, isEncore ? '🎭 谢幕返场 · 弃牌归库!' : actId === 'ly_pick3' ? '🃏 千术3选1 · 锁定王牌!' : '🃏 灵手换牌!', '#ff7ad9', 21);
        this._sbPulseMedallion(isEncore ? '谢幕返库' : '灵手洗切');
        this._sbSyncHud(true); this._renderSandboxPane();
        if (actId === 'ly_pick3') this._sbAllyStrike(1, { delay: 0.45, vfxKey: 'pfx_ace_deal_strike', dmg: 320, badge: '♠命牌', popColor: '#ff85e0' });
        this._sbStatus(isEncore ? '【ⅢB · 谢幕】鎏金王牌扇形回流，弃牌堆全数洗回抽牌库！' : '【主动 · 灵手】洋红秘法扑克螺旋飞旋换牌 pfx_ace_deal_shuffle。');
        return;
      }
      if (actId === 'ly_infinite') {
        sb.evoMode = 'w6a'; sb.exileCount = 6;
        this._sbShowHeroCameo('hero_03', 90, 0.95);
        this._sbSpawnVfx('pfx_ace_deal_shuffle', 180, floorY, 1.72, { fx: { encore: 0 } });
        this._sbAt(0.45, () => { this._sbSpawnVfx('pfx_ace_deal_shuffle', 300, floorY, 1.78, { fx: { encore: 1 } }); this._sbPopup(244, floorY - 126, '♾ 无限灵手 · 二连洗切!', '#ff7ad9', 22); this._sbSyncHud(true); });
        this._sbAllyStrike(2, { delay: 0.95, vfxKey: 'pfx_ace_deal_strike', vfxScale: 1.88, dmg: 520, big: true, popTitle: '♠ 王牌贯杀!', popColor: '#ff85e0', flashGauge: true });
        this._sbStatus('【ⅢA · 无限灵手】每回合无限次换牌流转，瞬间叠满飞牌高潮！');
        return;
      }
      if (actId === 'ly_climax') {
        sb.exileCount = 6; this._sbSyncHud(true);
        this._sbAllyStrike(2, { vfxKey: 'pfx_ace_deal_strike', vfxScale: 1.9, dmg: 560, big: true, badge: '♠ACE', popTitle: '♠ 秘法飞牌贯杀!', popColor: '#ff85e0', cameoHero: 'hero_03', flashGauge: true, procText: '王牌高潮绝杀' });
        this._sbStatus('【高潮 · 飞牌绝杀】高速旋转黑桃王牌切裂首领并炸开四花色星芒 pfx_ace_deal_strike！');
        return;
      }
      if (actId === 'ly_full_tour') {
        sb.evoMode = 'w6a'; sb.exileCount = 2; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAt(0.06, () => { sb.exileCount = 4; this._sbShowHeroCameo('hero_03', 90, 0.8); this._sbSpawnVfx('pfx_ace_deal_shuffle', 190, floorY, 1.75, { fx: { encore: 0 } }); this._sbPopup(190, floorY - 122, '🃏 灵手洗切 (1/2)', '#ff7ad9', 20); this._sbSyncHud(true); });
        this._sbAt(1.05, () => { sb.evoMode = 'w6b'; sb.exileCount = 6; this._sbSpawnVfx('pfx_ace_deal_shuffle', 295, floorY, 1.8, { fx: { encore: 1 } }); this._sbPopup(295, floorY - 122, '🎭 谢幕返牌 · 高潮满层!', '#ffd978', 21); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(2, { delay: 1.95, vfxKey: 'pfx_ace_deal_strike', vfxScale: 1.92, dmg: 610, big: true, badge: '♠ACE', popTitle: '♠ 秘法王牌贯杀!', popColor: '#ff85e0', flashGauge: true });
        this._sbStatus('▶ 正在演练莱拉全套秘法飞牌交互：灵手换牌 → 谢幕返库 → 满层黑桃王牌贯杀！');
        return;
      }

      // ─── 8. 塞拉 (hero_08 · 刻位) ───
      if (actId === 'se_ley_1' || actId === 'se_ley_2') {
        const dual = actId === 'se_ley_2' ? 1 : 0;
        sb.evoMode = dual ? 'w3' : 'base';
        sb.engravedSlots = dual ? 2 : 1;
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbSpawnVfx('pfx_ace_rune_leyline', dual ? 190 : 138, floorY, 1.75, { fx: { dual, formation: 0, amp: 0 } });
        this._sbAllyStrike(0, { delay: 0.25, vfxKey: 'pfx_ace_rune_strike', vfxOpts: { fx: { amp: 0 } }, dmg: 260, badge: '✦刻位1', popColor: '#c79bff', cameoHero: 'hero_08', procText: dual ? '双刻联动' : '刻位再动' });
        if (dual) this._sbAllyStrike(1, { delay: 0.80, vfxKey: 'pfx_ace_rune_strike', vfxOpts: { fx: { amp: 0 } }, dmg: 295, big: true, badge: '✦刻位2', popTitle: '✦ 双槽星刻联动!', popColor: '#c79bff', flashGauge: true });
        this._sbStatus(dual ? '【Ⅱ阶 · 双槽星刻】1号与2号机位星盘桥接同步触发再动！' : '【Ⅰ阶 · 刻位】1号位亮起靛紫六芒星阵触发专属星击。');
        return;
      }
      if (actId === 'se_amp') {
        sb.evoMode = 'w6a'; sb.engravedSlots = 2; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbSpawnVfx('pfx_ace_rune_leyline', 190, floorY, 1.8, { fx: { dual: 1, formation: 0, amp: 1 } });
        this._sbAllyStrike(0, { delay: 0.28, vfxKey: 'pfx_ace_rune_strike', vfxScale: 1.9, vfxOpts: { fx: { amp: 1 } }, dmg: 540, big: true, badge: '🌟铭刻', popTitle: '🌟 铭刻强化·崩星落雷!', popColor: '#ffe28a', cameoHero: 'hero_08', flashGauge: true, procText: 'ⅢA 铭刻强化' });
        this._sbStatus('【ⅢA · 铭刻强化】刻位槽位轰出双环黄金星盘坍缩落雷 amp:1！');
        return;
      }
      if (actId === 'se_form') {
        sb.evoMode = 'w6b'; sb.engravedSlots = 3; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbShowHeroCameo('hero_08', 78, 0.95);
        this._sbSpawnVfx('pfx_ace_rune_leyline', 244, floorY, 1.88, { fx: { dual: 1, formation: 1, amp: 1 } });
        [0, 1, 2].forEach((s, i) => {
          this._sbAllyStrike(s, { delay: 0.30 + i * 0.52, vfxKey: 'pfx_ace_rune_strike', vfxOpts: { fx: { amp: i === 2 ? 1 : 0 } }, dmg: 320 + i * 60, big: i === 2, badge: '🌌星阵', popTitle: i === 2 ? '🌌 三槽星轨满阵!' : '', popColor: '#d9b3ff', flashGauge: i === 2 });
        });
        this._sbStatus('【ⅢB · 星轨满阵】1/2/3号全机位连成完整黄道星象仪，全员星纹轰炸！');
        return;
      }
      if (actId === 'se_full_tour') {
        sb.evoMode = 'base'; sb.engravedSlots = 1; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbSpawnVfx('pfx_ace_rune_leyline', 138, floorY, 1.72, { fx: { dual: 0, formation: 0, amp: 0 } });
        this._sbAllyStrike(0, { delay: 0.25, vfxKey: 'pfx_ace_rune_strike', vfxOpts: { fx: { amp: 0 } }, dmg: 250, popTitle: '✦ 单槽星刻', popColor: '#c79bff' });
        this._sbAt(1.25, () => { sb.evoMode = 'w6a'; sb.engravedSlots = 2; this._sbSpawnVfx('pfx_ace_rune_leyline', 190, floorY, 1.8, { fx: { dual: 1, formation: 0, amp: 1 } }); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(1, { delay: 1.55, vfxKey: 'pfx_ace_rune_strike', vfxScale: 1.88, vfxOpts: { fx: { amp: 1 } }, dmg: 490, big: true, popTitle: '🌟 铭刻崩星!', popColor: '#ffe28a', cameoHero: 'hero_08' });
        this._sbAt(2.60, () => { sb.evoMode = 'w6b'; sb.engravedSlots = 3; this._sbSpawnVfx('pfx_ace_rune_leyline', 244, floorY, 1.88, { fx: { dual: 1, formation: 1, amp: 1 } }); this._sbSyncHud(true); this._renderSandboxPane(); });
        [0, 1, 2].forEach((s, i) => this._sbAllyStrike(s, { delay: 2.90 + i * 0.48, vfxKey: 'pfx_ace_rune_strike', vfxOpts: { fx: { amp: 1 } }, dmg: 360, big: i === 2, popTitle: i === 2 ? '🌌 黄道星轨满阵!' : '', popColor: '#d9b3ff', flashGauge: i === 2 }));
        this._sbStatus('▶ 正在演练塞拉全套星盘刻位交互：单槽星刻 → ⅢA铭刻崩星 → ⅢB三槽黄道星轨满阵！');
        return;
      }

      // ─── 9. 艾达 (hero_09 · 轮值) ───
      if (actId === 'ad_rot_2' || actId === 'ad_rot_3' || actId === 'ad_pair') {
        const count = actId === 'ad_rot_3' ? 3 : 2;
        const pair = actId === 'ad_pair' ? 1 : 0;
        sb.evoMode = count === 3 ? 'w6a' : pair ? 'w6b' : 'w3';
        sb.relicCount = count;
        this._sbShowHeroCameo('hero_09', 88, 0.82);
        this._sbSpawnVfx('pfx_ace_vault_rotate', 244, floorY, 1.8, { fx: { count, pair } });
        this._sbPopup(244, floorY - 124, pair ? '🏺 凑对共振 · 双宝齐鸣!' : `⚙ 轮值唤醒 ${count} 件传世宝具!`, '#ffd478', 21);
        this._sbPulseMedallion(pair ? 'ⅢB 凑对共振' : `轮值 ${count}宝`);
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(1, { delay: 0.48, vfxKey: 'pfx_ace_vault_beam', vfxScale: 1.84, dmg: count === 3 ? 460 : 340, big: count === 3 || Boolean(pair), badge: pair ? '🏺凑对' : `⚙${count}宝`, popColor: '#ffe082', flashGauge: true });
        this._sbStatus(pair ? '【ⅢB · 凑对共振】同系双宝具架起翡翠鎏金拱桥增幅全队！' : `【艾达 · 轮值】黄铜发条星盘旋转唤醒 ${count} 件遗物并发射宝具棱镜光束！`);
        return;
      }
      if (actId === 'ad_beam') {
        this._sbAllyStrike(2, { vfxKey: 'pfx_ace_vault_beam', vfxScale: 1.86, dmg: 420, big: true, badge: '🏺宝具', popTitle: '🏺 宝具棱镜射线!', popColor: '#ffe082', cameoHero: 'hero_09', flashGauge: true, procText: '宝具齐射' });
        this._sbStatus('【被动 · 宝具射线】轮值遗物聚焦青铜星晷发射多棱圣光 pfx_ace_vault_beam！');
        return;
      }
      if (actId === 'ad_full_tour') {
        sb.evoMode = 'w3'; sb.relicCount = 2; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAt(0.06, () => { this._sbShowHeroCameo('hero_09', 88, 0.8); this._sbSpawnVfx('pfx_ace_vault_rotate', 244, floorY, 1.76, { fx: { count: 2, pair: 0 } }); this._sbPopup(244, floorY - 122, '⚙ 轮值唤醒 2件宝具', '#ffd478', 20); this._sbSyncHud(true); });
        this._sbAllyStrike(0, { delay: 0.55, vfxKey: 'pfx_ace_vault_beam', dmg: 310, popColor: '#ffe082' });
        this._sbAt(1.55, () => { sb.evoMode = 'w6a'; sb.relicCount = 3; this._sbSpawnVfx('pfx_ace_vault_rotate', 244, floorY, 1.84, { fx: { count: 3, pair: 0 } }); this._sbPopup(244, floorY - 122, '⚙ 藏家 · 三宝同转!', '#ffd478', 21); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(1, { delay: 2.05, vfxKey: 'pfx_ace_vault_beam', vfxScale: 1.86, dmg: 450, big: true, popTitle: '🏺 三宝齐射!', popColor: '#ffe082' });
        this._sbAt(3.10, () => { sb.evoMode = 'w6b'; this._sbSpawnVfx('pfx_ace_vault_rotate', 244, floorY, 1.84, { fx: { count: 2, pair: 1 } }); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(2, { delay: 3.55, vfxKey: 'pfx_ace_vault_beam', vfxScale: 1.9, dmg: 530, big: true, popTitle: '🏺 凑对羁绊满贯!', popColor: '#7dffcf', flashGauge: true });
        this._sbStatus('▶ 正在演练艾达全套古董轮值交互：双宝轮值 → ⅢA藏家三宝同转 → ⅢB凑对共振齐射！');
        return;
      }

      // ─── 10. 卡米拉 (hero_10 · 深渊契约) ───
      if (actId === 'ca_seal' || actId === 'ca_atone') {
        const atone = actId === 'ca_atone' ? 1 : 0;
        sb.evoMode = atone ? 'w6b' : 'w3';
        sb.abyssPacts = atone ? Math.max(1, sb.abyssPacts - 1) : Math.min(4, sb.abyssPacts + 1);
        sb.hp = atone ? Math.min(sb.maxHp, sb.hp + 18) : Math.max(20, sb.hp - 10);
        this._sbShowHeroCameo('hero_10', 88, 0.82);
        this._sbSpawnVfx('pfx_ace_abyss_seal', 244, floorY, 1.8, { fx: { atone } });
        this._sbPopup(244, floorY - 124, atone ? '🕯 赎罪净火 +18HP!' : `⛧ 缔结血契 (${sb.abyssPacts}印)`, atone ? '#ffe8b8' : '#d668ff', 21);
        this._sbPulseMedallion(atone ? 'ⅢB 赎罪净火' : `血契 ×${sb.abyssPacts}`);
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbStatus(atone ? '【ⅢB · 赎罪】苍白圣炎焚断深渊锁链并回复小队生命！' : '【Ⅰ阶 · 深渊缔契】黑紫禁书阵裂开烙下猩红锁链契印 pfx_ace_abyss_seal。');
        return;
      }
      if (actId === 'ca_reap' || actId === 'ca_amp4') {
        const isMax = actId === 'ca_amp4';
        if (isMax) { sb.evoMode = 'w6a'; sb.abyssPacts = 4; }
        this._sbSyncHud(true); this._renderSandboxPane();
        if (isMax) this._sbSpawnVfx('pfx_ace_abyss_seal', 244, floorY, 1.78, { fx: { atone: 0 } });
        this._sbAllyStrike(2, { delay: isMax ? 0.35 : 0.05, vfxKey: 'pfx_ace_abyss_reap', vfxScale: isMax ? 1.94 : 1.78, dmg: isMax ? 680 : 370, big: true, badge: `⛧${sb.abyssPacts}契`, popTitle: isMax ? '⛧ 四印灭世冥镰!' : '⛧ 深渊冥镰收割!', popColor: '#e07aff', cameoHero: 'hero_10', flashGauge: true, procText: isMax ? 'ⅢA 深渊加注×4' : '冥镰收割' });
        this._sbStatus('【卡米拉 · 冥镰收割】新月黑曜死神巨镰横斩首领并炸裂噬魂紫电 pfx_ace_abyss_reap！');
        return;
      }
      if (actId === 'ca_full_tour') {
        sb.evoMode = 'w6a'; sb.abyssPacts = 2; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAt(0.06, () => { sb.abyssPacts = 4; sb.hp = 72; this._sbShowHeroCameo('hero_10', 88, 0.8); this._sbSpawnVfx('pfx_ace_abyss_seal', 244, floorY, 1.8, { fx: { atone: 0 } }); this._sbPopup(244, floorY - 122, '⛧ 深渊加注 · 四印满契!', '#d668ff', 21); this._sbSyncHud(true); });
        this._sbAllyStrike(1, { delay: 0.65, vfxKey: 'pfx_ace_abyss_reap', vfxScale: 1.92, dmg: 640, big: true, popTitle: '⛧ 噬魂冥镰收割!', popColor: '#e07aff' });
        this._sbAt(1.85, () => { sb.evoMode = 'w6b'; sb.abyssPacts = 1; sb.hp = 92; this._sbSpawnVfx('pfx_ace_abyss_seal', 244, floorY, 1.82, { fx: { atone: 1 } }); this._sbPopup(244, floorY - 122, '🕯 赎罪净火 · 焚锁回血!', '#ffe8b8', 21); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(2, { delay: 2.45, vfxKey: 'pfx_ace_abyss_reap', vfxScale: 1.86, dmg: 520, big: true, popTitle: '🕯 净火裁决斩!', popColor: '#ffe8b8', flashGauge: true });
        this._sbStatus('▶ 正在演练卡米拉全套深渊契约交互：四印缔契 → 噬魂冥镰收割 → 赎罪净火焚锁裁决！');
        return;
      }

      // ─── 11. 红叶 (hero_11 · 彼岸红伞) ───
      if (actId === 'm_ally_normal') {
        this._sbAllyStrike(0, { higanSlashLv: 0, dmg: 115 });
        this._sbStatus('【对照基准】1号占位友军普通挥砍（不扣血、非1血），使用常规刀光 pfx_sword_slash。');
        return;
      }
      if (actId === 'm_blood_card' || actId === 'm_blood_rune') {
        const isRune = actId === 'm_blood_rune';
        const slotIdx = isRune ? 2 : 1;
        const ally = sb.allies[slotIdx];
        if (sb.hp <= 15) sb.hp = 82;
        const useShield = sb.evoMode === 'w6b';
        const cost = Math.min(Math.max(0, sb.hp - 1), isRune ? 9 : 12);
        sb.hp -= cost;
        if (useShield) sb.shield += cost;
        ally.flash = 0.14;
        this._sbSpawnVfx('pfx_ace_higan_pact', ally.x, floorY, useShield ? 1.72 : 1.62, { fx: { shield: useShield ? 1 : 0 } });
        this._sbPopup(ally.x, floorY - 118, useShield ? `☂ 血盾 +${cost}` : `燃血 -${cost}HP · ×1.5`, useShield ? '#ffd078' : '#ff5c72', 18);
        this._sbPulseMedallion(useShield ? `燃血 · 血盾 +${cost}` : '燃血凝刃 ×1.5');
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(slotIdx, { delay: 0.34, higanSlashLv: sb.hp === 1 && sb.evoMode === 'w6a' ? 2 : 1, dmg: 285, badge: isRune ? '🩸嗜血纹' : '' });
        this._sbStatus('【Ⅰ阶 · 燃血交互】自扣血触发曼珠沙华凝血阵 pfx_ace_higan_pact 与朱金袈裟斩 pfx_ace_higan_slash！');
        return;
      }
      if (actId === 'm_low_retrig') {
        if (sb.evoMode === 'base') sb.evoMode = 'w3';
        sb.hp = 24; sb.parasolUsed = false;
        const ally = sb.allies[0];
        this._sbSpawnVfx('pfx_ace_higan_retrigger', ally.x, floorY, 1.72);
        this._sbPopup(ally.x, floorY - 122, '残血再动 +1动!', '#ffd078', 20);
        this._sbPulseMedallion('Ⅱ阶 残血再动 +1动');
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(0, { delay: 0.28, higanSlashLv: 1, dmg: 240, badge: '第1动' });
        this._sbAllyStrike(0, { delay: 0.86, higanSlashLv: 1, dmg: 265, badge: '再动+1!' });
        this._sbStatus('【Ⅱ阶 · 残血再动】HP ≤30% 激活双连环彼岸踏阵与疾风翼，连续出刀 2 次！');
        return;
      }
      if (actId === 'm_blood_shield') {
        sb.evoMode = 'w6b'; if (sb.hp <= 20) sb.hp = 76;
        const ally = sb.allies[1]; const cost = 15;
        sb.hp = Math.max(1, sb.hp - cost); sb.shield += cost;
        this._sbSpawnVfx('pfx_ace_higan_pact', ally.x, floorY, 1.78, { fx: { shield: 1 } });
        this._sbPopup(ally.x, floorY - 124, `☂ 血盾 +${cost}`, '#ffd078', 21);
        this._sbPulseMedallion(`ⅢB 血盾 +${cost}`);
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(1, { delay: 0.44, higanSlashLv: 1, dmg: 295, badge: '☂血盾' });
        this._sbStatus('【ⅢB · 血盾】头顶旋开十骨蛇目红伞护罩并转化等量护盾！');
        return;
      }
      if (actId === 'm_boss_lethal') {
        sb.evoMode = 'w6a'; sb.parasolUsed = false; if (sb.hp <= 1) sb.hp = 26; sb.shield = 0;
        sb.boss.intent = '☠ 处决重击 · 999 致命伤害!';
        this._sbSyncHud(false); this._renderSandboxPane();
        this._sbTweenX(sb.boss, 462, 0.20); sb.boss.anim = 0.58;
        this._sbAt(0.14, () => {
          this._sbShowHeroCameo('hero_11', 396, 1.15);
          this._sbSpawnVfx('pfx_ace_higan_parasol', 432, floorY, 1.82);
        });
        this._sbAt(0.23, () => {
          sb.hp = 1; sb.parasolUsed = true;
          sb.boss.flash = 0.16; this._sbTweenX(sb.boss, sb.boss.homeX, 0.18);
          sb.hitstop = 0.095; sb.shake = 0.22; sb.shakeAmp = 8.2; sb.screenFlash = 0.18; sb.flashColor = '#ffd078';
          this._sbRing(432, floorY - 58, '#ffd078', 96, 0.28);
          this._sbShowCutIn('☂ 彼岸红伞 ☂', '绝境庇护 · 锁住最后 1 血！');
          this._sbPulseMedallion('彼岸红伞 · 锁 1 血');
          this._sbPopup(418, floorY - 128, '☂ 彼岸红伞 · 锁住 1 血!', '#ffd078', 25);
          this._sbSyncHud(true); this._renderSandboxPane();
        });
        this._sbStatus('【ⅢA · 彼岸红伞】首领致命重击被红叶跃出撑伞弹反，锁住 1 血！');
        return;
      }
      if (actId === 'm_1hp_dance') {
        sb.evoMode = 'w6a'; sb.hp = 1; sb.parasolUsed = true;
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(2, { delay: 0.06, higanSlashLv: 2, dmg: 620, badge: '1血×2!' });
        this._sbStatus('【ⅢA · 刀尖起舞 ×2】1血绝境下劈出十字双斩 + 十骨蛇目伞轮 + 双冠彼岸花！');
        return;
      }
      if (actId === 'm_full_tour') {
        sb.evoMode = 'w6a'; sb.hp = 78; sb.shield = 0; sb.parasolUsed = false;
        this._sbSyncHud(false); this._renderSandboxPane();
        this._sbAt(0.08, () => { sb.hp = 66; this._sbSpawnVfx('pfx_ace_higan_pact', 244, floorY, 1.62, { fx: { shield: 0 } }); this._sbSyncHud(true); });
        this._sbAllyStrike(1, { delay: 0.40, higanSlashLv: 1, dmg: 280 });
        this._sbAt(1.35, () => { sb.hp = 24; this._sbSpawnVfx('pfx_ace_higan_retrigger', 138, floorY, 1.72); this._sbSyncHud(true); });
        this._sbAllyStrike(0, { delay: 1.65, higanSlashLv: 1, dmg: 245, badge: '第1动' });
        this._sbAllyStrike(0, { delay: 2.20, higanSlashLv: 1, dmg: 270, badge: '再动+1!' });
        this._sbAt(3.15, () => { this._sbTweenX(sb.boss, 462, 0.18); sb.boss.anim = 0.52; });
        this._sbAt(3.30, () => { this._sbShowHeroCameo('hero_11', 396, 1.1); this._sbSpawnVfx('pfx_ace_higan_parasol', 432, floorY, 1.82); });
        this._sbAt(3.40, () => { sb.hp = 1; sb.parasolUsed = true; this._sbTweenX(sb.boss, sb.boss.homeX, 0.18); this._sbShowCutIn('☂ 彼岸红伞 ☂', '锁住最后 1 血！'); this._sbSyncHud(true); });
        this._sbAllyStrike(2, { delay: 4.55, higanSlashLv: 2, dmg: 640, badge: '1血×2!' });
        this._sbAt(5.85, () => { sb.evoMode = 'w6b'; sb.hp = 52; sb.shield = 16; this._sbSpawnVfx('pfx_ace_higan_pact', 244, floorY, 1.78, { fx: { shield: 1 } }); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(1, { delay: 6.30, higanSlashLv: 1, dmg: 310, badge: '☂血盾' });
        this._sbStatus('▶ 正在演练红叶全套实战交互：燃血斩 → 残血二连 → 红伞锁1血 → 刀尖起舞×2 → 血盾护罩！');
        return;
      }

      // ─── 12. 洛蒂 (hero_12 · 星骰) ───
      if (actId === 'lo_pity') {
        sb.dicePity = Math.min(6, sb.dicePity + 1);
        this._sbAllyStrike(0, { dmg: 155, badge: `星运+${sb.dicePity * 10}%`, flashGauge: true, procText: `星运保底 +${sb.dicePity * 10}%` });
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbStatus('【Ⅰ阶 · 星运保底】未触发概率效果时自动点亮左上角霓虹星骰灯珠，累加下次触发率！');
        return;
      }
      if (actId === 'lo_roll' || actId === 'lo_chosen') {
        const chosen = actId === 'lo_chosen' ? 1 : 0;
        sb.evoMode = chosen ? 'w6a' : 'w3';
        if (!chosen) sb.dicePity = 0;
        const a = sb.allies[1];
        this._sbShowHeroCameo('hero_12', 88, 0.8);
        this._sbSpawnVfx('pfx_ace_dice_roll', a.x, floorY, 1.78, { fx: { chosen } });
        this._sbPopup(a.x, floorY - 122, chosen ? '🎲 老千天选骰 · 100%必中!' : '🎲 双骰命中 · 概率爆发!', '#68f2ff', 21);
        this._sbPulseMedallion(chosen ? 'ⅢA 天选必中' : 'Ⅱ阶 双骰命中');
        this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(1, { delay: 0.36, dmg: chosen ? 410 : 320, big: Boolean(chosen), badge: chosen ? '🎲6点!' : '🎲命中', popColor: '#68f2ff' });
        this._sbStatus(chosen ? '【ⅢA · 老千天选】黄金六点锁死朝上，所有概率词条 100% 必中！' : '【Ⅱ阶 · 星骰飞旋】品红青电六面骰弹跳定格触发幸运连击！');
        return;
      }
      if (actId === 'lo_jackpot') {
        sb.evoMode = 'w6b'; sb.dicePity = 6;
        this._sbShowHeroCameo('hero_12', 88, 0.92);
        this._sbSpawnVfx('pfx_ace_dice_roll', 350, floorY, 1.8, { fx: { chosen: 1 } });
        this._sbShowCutIn('🎰 JACKPOT 777 🎰', '星彩头奖满贯 · 暴击清场！');
        this._sbAllyStrike(2, { delay: 0.32, vfxKey: 'pfx_ace_dice_jackpot', vfxScale: 1.94, dmg: 777, big: true, badge: '🎰777!', popTitle: '🎰 头奖 777 大爆发!', popColor: '#ffd966', flashGauge: true, procText: 'ⅢB 头奖777!' });
        this._sbAt(0.55, () => { sb.dicePity = 0; this._sbSyncHud(true); });
        this._sbStatus('【ⅢB · 头奖 777】三枚金7同轴定格，漫天霓虹星币礼花轰炸首领 pfx_ace_dice_jackpot！');
        return;
      }
      if (actId === 'lo_full_tour') {
        sb.evoMode = 'w3'; sb.dicePity = 2; this._sbSyncHud(true); this._renderSandboxPane();
        this._sbAllyStrike(0, { delay: 0.06, dmg: 150, badge: '未中·攒运', procText: '星运保底 +40%' });
        this._sbAt(0.35, () => { sb.dicePity = 4; this._sbSyncHud(true); });
        this._sbAt(1.00, () => { sb.evoMode = 'w6a'; this._sbShowHeroCameo('hero_12', 88, 0.8); this._sbSpawnVfx('pfx_ace_dice_roll', 244, floorY, 1.8, { fx: { chosen: 1 } }); this._sbPopup(244, floorY - 122, '🎲 老千天选必中!', '#68f2ff', 21); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(1, { delay: 1.38, dmg: 390, big: true, badge: '🎲6点', popColor: '#68f2ff' });
        this._sbAt(2.40, () => { sb.evoMode = 'w6b'; sb.dicePity = 6; this._sbShowCutIn('🎰 JACKPOT 777 🎰', '星彩头奖满贯！'); this._sbSyncHud(true); this._renderSandboxPane(); });
        this._sbAllyStrike(2, { delay: 2.65, vfxKey: 'pfx_ace_dice_jackpot', vfxScale: 1.95, dmg: 777, big: true, badge: '🎰777!', popTitle: '🎰 JACKPOT 777!', popColor: '#ffd966', flashGauge: true });
        this._sbStatus('▶ 正在演练洛蒂全套星骰赌局交互：攒星运保底 → 老千天选骰 → 头奖 777 星彩满贯！');
      }
    }

    _updateSandbox(rawDt) {
      const sb = this._sbState();
      if (sb.hitstop > 0) { sb.hitstop -= rawDt; return; }
      const dt = rawDt * sb.speed;
      sb.t += dt;
      sb.queue.sort((a, b) => a.at - b.at);
      while (sb.queue.length && sb.queue[0].at <= sb.t) sb.queue.shift().fn();

      const stepEnt = (e) => {
        if (e.tween) {
          e.tween.t += dt;
          const u = Math.min(1, e.tween.t / e.tween.dur);
          const ease = 1 - Math.pow(1 - u, 2.2);
          e.x = e.tween.fromX + (e.tween.toX - e.tween.fromX) * ease;
          if (u >= 1) e.tween = null;
        }
        e.anim = Math.max(0, e.anim - dt);
        e.flash = Math.max(0, e.flash - dt);
        e.knock *= Math.pow(0.0015, dt);
      };
      sb.allies.forEach(stepEnt);
      stepEnt(sb.boss);

      if (sb.heroCue) {
        sb.heroCue.t += dt;
        if (sb.heroCue.t >= sb.heroCue.dur) sb.heroCue = null;
      }
      const vfx = window.MT.vfx;
      if (vfx) {
        for (let i = sb.vfx.length - 1; i >= 0; i--) {
          vfx.update(sb.vfx[i], dt);
          if (sb.vfx[i].done) sb.vfx.splice(i, 1);
        }
      }
      for (let i = sb.rings.length - 1; i >= 0; i--) {
        sb.rings[i].t += dt;
        if (sb.rings[i].t >= sb.rings[i].dur) sb.rings.splice(i, 1);
      }
      for (let i = sb.ghosts.length - 1; i >= 0; i--) {
        sb.ghosts[i].t += dt;
        if (sb.ghosts[i].t >= sb.ghosts[i].life) sb.ghosts.splice(i, 1);
      }
      for (let i = sb.texts.length - 1; i >= 0; i--) {
        sb.texts[i].t += dt;
        if (sb.texts[i].t >= sb.texts[i].life) sb.texts.splice(i, 1);
      }
      sb.shake = Math.max(0, sb.shake - dt);
      sb.screenFlash = Math.max(0, sb.screenFlash - dt);
    }

    _renderSandboxCanvas() {
      const canvas = document.getElementById('ps-sandbox-canvas');
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      const W = canvas.width;  // 820
      const H = canvas.height; // 444
      const floorY = 278;
      const sb = this._sbState();
      const t = this.time;
      const sprites = this.app && this.app.sprites;
      const { units, boss } = this._sbGetUnits();

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      if (sb.shake > 0) {
        ctx.translate(
          Math.round((Math.random() - 0.5) * 2 * sb.shakeAmp),
          Math.round((Math.random() - 0.5) * sb.shakeAmp)
        );
      }

      // 1) Backdrop: Real Mirror-Lake Nocturne Bridge OR Pure Dark VFX Inspection Backdrop
      const mapCfg = sb.backdrop === 'mirror' && window.MT.getBattleMapConfig ? window.MT.getBattleMapConfig(this.mapId) : null;
      const mapImg = (mapCfg && window.MT.getBattleMapImage) ? window.MT.getBattleMapImage(mapCfg.id) : null;
      const hasMap = Boolean(mapImg && mapImg.complete && mapImg.naturalWidth > 0 && window.MT.drawBattleMapAligned);
      if (hasMap) {
        window.MT.drawBattleMapAligned(ctx, mapCfg, mapImg, W, H, floorY);
        ctx.fillStyle = 'rgba(6, 8, 16, 0.28)';
        ctx.fillRect(0, 0, W, H);
      } else {
        const g = ctx.createLinearGradient(0, 0, 0, H);
        g.addColorStop(0, '#070811');
        g.addColorStop(0.62, '#111424');
        g.addColorStop(1, '#06070d');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
        ctx.fillStyle = '#242942';
        ctx.fillRect(0, floorY, W, 6);
        ctx.fillStyle = '#121525';
        ctx.fillRect(0, floorY + 6, W, 38);
        for (let x = 16; x < W; x += 48) {
          ctx.fillStyle = '#090b14';
          ctx.fillRect(x, floorY, 2, 22);
        }
        const wg = ctx.createLinearGradient(0, floorY + 44, 0, H);
        wg.addColorStop(0, '#090c18');
        wg.addColorStop(1, '#04050a');
        ctx.fillStyle = wg;
        ctx.fillRect(0, floorY + 44, W, H - floorY - 44);
      }

      // Determine hero-specific slot states (Lynn empty slots, Yuri echo ring, Sera rune circle)
      const isSlotEmpty = (idx) => sb.heroId === 'hero_05' && ((sb.emptySlots >= 1 && idx === 2) || (sb.emptySlots >= 2 && idx === 1));
      const isEchoSlot = (idx) => sb.heroId === 'hero_06' && (sb.evoMode === 'w6a' || sb.echoSlot === idx);
      const isRuneSlot = (idx) => sb.heroId === 'hero_08' && idx < sb.engravedSlots;

      // 2) Slot markers & Hero-specific ground sigils under the 3 friendly slots
      sb.allies.forEach((a, i) => {
        const empty = isSlotEmpty(i);
        ctx.save();
        if (empty) {
          ctx.strokeStyle = 'rgba(255, 179, 71, 0.72)';
          ctx.lineWidth = 2;
          ctx.setLineDash([4, 3]);
          ctx.beginPath(); ctx.ellipse(a.homeX, floorY + 2, 30, 8, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.setLineDash([]);
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = '#ffc45c';
          ctx.fillText('🐺 空槽补位', a.homeX, floorY - 18 + Math.sin(t * 4 + i) * 2);
        } else if (isEchoSlot(i)) {
          ctx.strokeStyle = 'rgba(104, 255, 224, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(a.homeX, floorY + 2, 31, 8, 0, 0, Math.PI * 2); ctx.stroke();
          ctx.beginPath(); ctx.ellipse(a.homeX, floorY + 2, 22, 5, 0, 0, Math.PI * 2); ctx.stroke();
        } else if (isRuneSlot(i)) {
          ctx.strokeStyle = sb.evoMode === 'w6a' ? 'rgba(255, 224, 130, 0.85)' : 'rgba(199, 155, 255, 0.85)';
          ctx.lineWidth = 2;
          ctx.beginPath(); ctx.ellipse(a.homeX, floorY + 2, 31, 8, 0, 0, Math.PI * 2); ctx.stroke();
        } else {
          ctx.strokeStyle = sb.hp === 1 && sb.heroId === 'hero_11' && sb.evoMode === 'w6a'
            ? 'rgba(255, 208, 120, 0.55)'
            : 'rgba(150, 170, 214, 0.28)';
          ctx.lineWidth = 1.5;
          ctx.beginPath(); ctx.ellipse(a.homeX, floorY + 2, 28, 7, 0, 0, Math.PI * 2); ctx.stroke();
        }
        ctx.font = '11px sans-serif';
        ctx.textAlign = 'center';
        ctx.fillStyle = empty ? 'rgba(255, 196, 92, 0.85)' : 'rgba(216, 224, 242, 0.68)';
        ctx.fillText(empty ? `${i + 1}号空缺` : `${i + 1}号友军`, a.homeX, floorY + 22);
        ctx.restore();
      });

      // Boss charging ring & target label
      ctx.save();
      if (sb.bossCharging) {
        ctx.strokeStyle = `rgba(255, 82, 104, ${(0.55 + 0.35 * Math.sin(t * 6)).toFixed(2)})`;
        ctx.lineWidth = 2.5;
        ctx.beginPath(); ctx.ellipse(sb.boss.homeX, floorY + 2, 46, 11, 0, 0, Math.PI * 2); ctx.stroke();
      }
      ctx.font = '11px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillStyle = 'rgba(255, 168, 182, 0.72)';
      ctx.fillText('敌方占位靶标', sb.boss.homeX, floorY + 24);
      ctx.restore();

      // 3) Draw friendly placeholder units, enemy Boss, and Hero bridge cameo
      if (sprites && sprites.drawUnit) {
        ctx.fillStyle = 'rgba(4, 4, 10, 0.56)';
        sb.allies.forEach((a, i) => {
          if (isSlotEmpty(i)) return;
          ctx.beginPath(); ctx.ellipse(Math.round(a.x + a.knock), floorY + 2, 22, 5, 0, 0, Math.PI * 2); ctx.fill();
        });
        ctx.beginPath(); ctx.ellipse(Math.round(sb.boss.x + sb.boss.knock), floorY + 2, 36, 7, 0, 0, Math.PI * 2); ctx.fill();

        for (const gh of sb.ghosts) {
          sprites.drawUnit(ctx, gh.unitId, 'attack', 0, gh.x, floorY, {
            scale: 1.55, loop: false, elapsedOverride: gh.el, tintColor: gh.tint, alpha: gh.a * (1 - gh.t / gh.life)
          });
        }

        sb.allies.forEach((a, i) => {
          if (isSlotEmpty(i)) return;
          const uTpl = units[i] || units[0];
          const isAtk = a.anim > 0;
          const drawX = Math.round(a.x + a.knock);
          sprites.drawUnit(ctx, uTpl.unitId, isAtk ? 'attack' : 'idle', t + i * 0.37, drawX, floorY, {
            scale: 1.48,
            flipX: false,
            loop: !isAtk,
            elapsedOverride: isAtk ? Math.max(0, 0.44 - a.anim) : null,
            flashWhite: a.flash > 0 ? Math.min(0.8, a.flash / 0.14) : 0,
            outlineColor: (sb.heroId === 'hero_11' && sb.evoMode === 'w6a' && sb.hp === 1) ? '#ffd078' : isEchoSlot(i) ? '#68ffe0' : isRuneSlot(i) ? '#d9b3ff' : '#dfe8fa'
          });
          if (a.badge) {
            ctx.save();
            ctx.font = 'bold 11px sans-serif';
            ctx.textAlign = 'center';
            ctx.fillStyle = 'rgba(20, 10, 24, 0.9)';
            ctx.fillRect(drawX - 30, floorY - 88, 60, 16);
            ctx.strokeStyle = '#ffd078';
            ctx.strokeRect(drawX - 30, floorY - 88, 60, 16);
            ctx.fillStyle = '#ffd978';
            ctx.fillText(a.badge, drawX, floorY - 76);
            ctx.restore();
          }
        });

        const bAtk = sb.boss.anim > 0;
        const bossDrawX = Math.round(sb.boss.x + sb.boss.knock);
        sprites.drawUnit(ctx, boss.unitId, bAtk ? 'attack' : 'idle', t, bossDrawX, floorY, {
          scale: 1.85,
          flipX: true,
          loop: !bAtk,
          elapsedOverride: bAtk ? Math.max(0, 0.56 - sb.boss.anim) : null,
          flashWhite: sb.boss.flash > 0 ? Math.min(0.85, sb.boss.flash / 0.15) : 0,
          outlineColor: sb.boss.flash > 0 ? '#ffffff' : sb.poison > 0 && sb.heroId === 'hero_07' ? '#7dff59' : '#ff98aa'
        });
        if (sb.poison > 0 && sb.heroId === 'hero_07') {
          ctx.save();
          ctx.font = 'bold 11px sans-serif';
          ctx.textAlign = 'center';
          ctx.fillStyle = 'rgba(10, 28, 14, 0.9)';
          ctx.fillRect(bossDrawX - 34, floorY - 116, 68, 16);
          ctx.strokeStyle = '#7dff59';
          ctx.strokeRect(bossDrawX - 34, floorY - 116, 68, 16);
          ctx.fillStyle = '#9eff78';
          ctx.fillText(`🧪剧毒 ×${sb.poison}`, bossDrawX, floorY - 104);
          ctx.restore();
        }

        // Hero Battlefield Cameo (Any of the 12 playable heroes stepping onto the bridge!)
        if (sb.heroCue) {
          const hc = sb.heroCue;
          const p = Math.max(0, Math.min(1, hc.t / hc.dur));
          const alpha = p < 0.12 ? (p / 0.12) : (p > 0.74 ? Math.max(0, (1 - p) / 0.26) : 1);
          const slide = p < 0.12 ? -28 * (1 - p / 0.12) : 0;
          ctx.save();
          ctx.globalAlpha = alpha * 0.20;
          ctx.fillStyle = '#120618';
          ctx.fillRect(0, 0, W, floorY + 12);
          ctx.restore();

          ctx.save();
          ctx.globalAlpha = alpha;
          ctx.globalCompositeOperation = 'lighter';
          const auraH = Math.round(120 * Math.sin(Math.min(1, p * 1.4) * Math.PI * 0.5));
          ctx.fillStyle = hc.auraTop;
          ctx.fillRect(Math.round(hc.x + slide - 38), Math.round(hc.y - auraH), 76, auraH);
          ctx.fillStyle = hc.auraMid;
          ctx.fillRect(Math.round(hc.x + slide - 48), Math.round(hc.y - 6), 96, 10);
          ctx.globalCompositeOperation = 'source-over';
          sprites.drawUnit(ctx, hc.unitId, 'attack', hc.t * 1.5, Math.round(hc.x + slide), hc.y, {
            scale: hc.scale,
            flipX: false,
            outlineColor: hc.outline
          });
          ctx.restore();
        }
      }

      // 4) Expanding impact shockwave rings
      for (const rg of sb.rings) {
        const u = Math.min(1, rg.t / rg.dur);
        ctx.save();
        ctx.strokeStyle = rg.color;
        ctx.globalAlpha = (1 - u) * 0.8;
        ctx.lineWidth = Math.max(1.5, 4 * (1 - u));
        ctx.beginPath();
        ctx.arc(rg.x, rg.y, 10 + rg.maxR * (1 - Math.pow(1 - u, 2.5)), 0, Math.PI * 2);
        ctx.stroke();
        ctx.restore();
      }

      // 5) Active PixelFX Dual-Buffer instances
      if (window.MT.vfx && window.MT.vfx.draw) {
        for (const inst of sb.vfx) window.MT.vfx.draw(ctx, inst);
      }

      // 6) Floating combat texts
      for (const tx of sb.texts) {
        const k = tx.t / tx.life;
        ctx.save();
        ctx.globalAlpha = 1 - Math.max(0, (k - 0.58) / 0.42);
        ctx.font = `bold ${tx.size}px sans-serif`;
        ctx.textAlign = 'center';
        ctx.lineWidth = 4;
        ctx.strokeStyle = '#1d0814';
        const y = Math.round(tx.y - k * 26);
        ctx.strokeText(tx.text, tx.x, y);
        ctx.fillStyle = tx.color;
        ctx.fillText(tx.text, tx.x, y);
        ctx.restore();
      }

      ctx.restore();

      if (sb.screenFlash > 0) {
        ctx.save();
        ctx.globalAlpha = 0.20 * (sb.screenFlash / 0.16);
        ctx.fillStyle = sb.flashColor || '#ffd078';
        ctx.fillRect(0, 0, W, H);
        ctx.restore();
      }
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
