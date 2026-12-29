// v16.6 Effect Preview Studio — Live Showcase for all 8 Pixel Maps, 8 Dynamic Weathers,
// 5 Celestial Eclipse Card Tiers (C -> SSS) + Seals, and MIT pixelfx Combat VFX!
(function () {
  window.MT = window.MT || {};
  const visualFrame = window.MT.perf?.requestVisualFrame || (fn => requestAnimationFrame(fn));
  const cancelVisual = window.MT.perf?.cancelVisualFrame || (id => cancelAnimationFrame(id));

  const WEATHER_CATALOG = [
    { id: 'drizzle',       label: '夜雨',       group: 'everyday', desc: '像素斜雨 + 桥面水花' },
    { id: 'snow',          label: '飞雪',       group: 'everyday', desc: '多层像素飘雪' },
    { id: 'fireflies',     label: '萤火',       group: 'everyday', desc: '暖光萤火虫浮游' },
    { id: 'mist',          label: '幽雾',       group: 'everyday', desc: '低空漂移浓雾' },
    { id: 'sakura_petals', label: '落樱',       group: 'everyday', desc: '粉樱旋落 + 桥面轻跃' },
    { id: 'sandstorm',     label: '沙尘暴',     group: 'everyday', desc: '鎏金风沙 + 琥珀沙霾' },
    { id: 'aurora_veil',   label: '极光幕',     group: 'everyday', desc: '翠青极光幕 + 冰晶尘' },
    { id: 'blood_embers',  label: '血蚀余烬暴', group: 'fantasy',  desc: '血月压迫 + 疾风火星' },
    { id: 'arcane_storm',  label: '奥术紫电暴', group: 'fantasy',  desc: '暴雨 + 像素分叉落雷' },
    { id: 'meteor_shower', label: '星陨流星雨', group: 'fantasy',  desc: '斜掠金青像素流星' },
    { id: 'void_rift',     label: '虚空裂隙尘', group: 'fantasy',  desc: '反重力浮升虚空碎片' },
    { id: 'solar_eclipse', label: '日蚀金辉',   group: 'fantasy',  desc: '黑日日冕 + 圣金降羽' },
    { id: 'soul_tide',     label: '幽冥魂潮',   group: 'fantasy',  desc: '碧绿鬼灯 + 游曳魂流' },
    { id: 'prism_shatter', label: '棱镜碎空',   group: 'fantasy',  desc: '晶棱折射 + 虹彩星雨' }
  ];

  const VFX_SHOWCASE = [
    { id: 'pfx_sword_slash',      label: '剑刃斩击', cat: '近战' },
    { id: 'pfx_double_slash',     label: '黄金双连', cat: '近战' },
    { id: 'pfx_heavy_cleave',     label: '烈焰重劈', cat: '近战' },
    { id: 'pfx_blood_claws',      label: '血爪撕裂', cat: '近战' },
    { id: 'pfx_scythe_reap',      label: '死神镰割', cat: '近战' },
    { id: 'pfx_shield_block',     label: '首领魔盾', cat: '防御' },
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

  const ALLY_MODES = { attack:'出手', gain:'加盾', block:'全挡', break:'破盾' };
  const ATTACK_GROUPS = { ally:'我方', outpost:'前哨', boss:'首领' };

  // 只描述样例和演出分段。进化、站位、倍率和伤害均使用隔离的局内结算。
  function demo(arg, label, sub, level = 1, route = 'A', primary = false) {
    return { kind: 'live_scene', arg: { scene:arg, level, route }, label, sub, primary, wide: primary };
  }

  function showcaseHero(hero, level, route) {
    const M = window.MT.V14_META;
    const set = M.HERO_EVOLUTIONS[hero.id];
    const picks = [];
    if (set.contracts) {
      const costs = M.CONTRACT_COSTS.slice(0, level === 3 ? 4 : 1);
      costs.forEach(c => picks.push({ kind:'contract', fx:{ ...c.fx, contractCost:c.id } }));
      if (level === 3) picks.push(M.pickHeroEvolutionOptions(hero.id, 3).options.find(e => e.route === route));
    } else {
      if (level >= 2) picks.push(Array.isArray(set.w3) ? set.w3.find(e => e.route === route) : set.w3);
      if (level === 3) picks.push(set.w6ByBranch?.[picks[0].id] || set.w6.find(e => e.route === route));
    }
    return M.buildEffectiveHero(hero, picks);
  }

  // 私有 uid、计数器与牌堆，不修改正在玩的那局或消耗它的实例序号。
  function sampleUnit(id, i) {
    const tpl = window.MT.V14_DATA.ALL_HERO_MAP[id];
    return { ...tpl, tplId:id, uid:'ps_' + i, fx:{}, baseAtk:tpl.atk, baseLv:1 };
  }

  function sampleRelic(id, i) {
    const tpl = window.MT.V14_DATA.RELICS.find(r => r.id === id);
    return { ...tpl, state:tpl.initState(), uid:'ps_relic_'+i };
  }

  function sampleBattle(hero = null) {
    return {
      heroPassive:hero, bossCfg:{ traits:[] }, bossHp:10000, bossMaxHp:10000, bossShield:0,
      intent:{ kind:'prep', cat:'prep', dmg:0 }, wave:1, round:1, squadMaxHp:100,
      squadHp:100, squadShield:0, gold:8, bossPoison:hero?.startBossPoison || 0,
      drawPile:[], discardPile:[], exhaustPile:[], relics:[], slots:[null,null,null], hand:[]
    };
  }

  function makeScene(baseHero, { scene, level, route }) {
    const E = window.MT.V14_ENGINE;
    const hero = showcaseHero(baseHero, level, route);
    const st = sampleBattle(hero);
    const events = [];
    const place = (...ids) => {
      st.slots = [0,1,2].map(i => ids[i] ? sampleUnit(ids[i], i) : null);
      st.hand = st.slots.filter(Boolean);
    };
    place('st_blade');
    const fx = hero.evoFx;
    let open = false, cast = false, attack = true, settle = false, nextRound = 0;
    switch (hero.id) {
      case 'hero_01':
        if (scene === 'chain') {
          // 三枚双连印。1 号有先驱翼矛，2 号自带再动，3 号享受本场一次退场。
          place('st_blade', 'u_core_twinblade', 't_sac_lord');
          st.slots.forEach(u => { u.soulSeal = 's_double'; });
          st.waveExhaustCount = 1;
          st.relics = [sampleRelic('r_first_encore', 0)];
        } else place('st_blade', 'st_app_hand', 'st_guard');
        break;
      case 'hero_03': {
        st.roundClimax = scene !== 'deal' && scene !== 'pick';
        const uid = new Set(st.hand.map(c => c.uid));
        const removed = [sampleUnit('st_blade','discard')];
        if (fx.climaxReplay) removed.push(sampleUnit('st_app_discard','discard2'));
        if (scene === 'pick') st.drawPile = [sampleUnit('st_guard','extra')];
        events.push(...E.afterSwap(st, removed, uid));
        attack = scene === 'chain' || scene === 'strike' || scene === 'encore';
        if (scene === 'strike') events.length = 0;
        break;
      }
      case 'hero_04':
        st.chapter = st.wave = 8;
        st.gold = { small:3, loan:2, debt:-4 }[scene] ?? 8;
        open = scene === 'chain' || scene === 'mint' || scene === 'debt';
        cast = attack = scene !== 'mint' && scene !== 'debt';
        if (scene === 'break') {
          st.intent = { kind:'charge', cat:'self', skillName:'蓄力', dmg:0 };
          st.chargeDealt = 0;
          st.bossBreakThreshold = 2800;
        }
        break;
      case 'hero_05':
        if (scene === 'pack' || scene === 'howl') place('st_blade', null, 'st_guard');
        if (scene === 'pack') st.curSlotAtk = [0, 20, 0];
        if (scene === 'single') place('st_blade', 'st_guard');
        break;
      case 'hero_06':
        place('st_blade', 'st_app_hand', 'st_guard');
        st.echoSlotIdx = 1;
        if (scene === 'pick') events.push(...E.heroSkillClick(st));
        if (scene === 'repeat') st.slots[2].soulSeal = 's_double';
        break;
      case 'hero_07':
        cast = attack = scene === 'cast' || scene === 'chain';
        if (attack) st.slots[0].atk = 180;
        else st.bossPoison = scene === 'root' ? 12 : 40;
        settle = !attack || scene === 'chain';
        break;
      case 'hero_08':
        st.slotRunes = [{ w:'w_iron', s:scene === 'dual' ? 's_frenzy' : null }, null, null];
        if (scene === 'formation') {
          place('st_blade', 'st_app_hand', 'st_guard');
          st.slotRunes = [{w:'w_iron'}, {w:'w_poison'}, {s:'s_frenzy'}];
        }
        break;
      case 'hero_09':
        st.relics = ['r_wave_scale', 'r_gold_chip'].map(sampleRelic);
        st.rotationIdx = 0;
        if (scene === 'change') events.push(...E.heroSkillClick(st));
        else open = scene !== 'beam';
        break;
      case 'hero_10':
        open = scene !== 'reap';
        attack = scene !== 'atone' && scene !== 'seal';
        break;
      case 'hero_11':
        if (scene === 'lock' || scene === 'chain') {
          st.squadHp = 20;
          st.intent = { kind:'heavy', cat:'hit', skillName:'重击', dmg:35 };
          settle = true;
          attack = scene === 'chain';
        } else if (scene === 'low') st.squadHp = 29;
        else if (scene === 'dance') { st.squadHp = 1; st.fightBloodLockUsed = true; }
        else place('st_app_blood');
        break;
      case 'hero_12':
        if (scene === 'reroll') {
          // 锁定一次“反面 → 正面”的分支，无需改动全局随机数发生器。
          place(null, 't_dic_coin');
          events.push({ type:'hero_fx', kind:'dice_roll', reroll:true, slotIdx:1, chosen:1 });
          attack = false;
        } else if (scene === 'roll' || scene === 'chosen') {
          place(null, 'st_app_dice');
          st.slots[1].fortune = 5;
          events.push(...E.heroSkillClick(st));
          attack = scene === 'chosen';
        } else {
          place('t_dic_coin');
          st.waveBadLuck = E.badLuckThresholdOf(st);
        }
        break;
    }

    if (open) events.push(...E.onRoundStart(st));
    if (cast) E.heroSkillClick(st);
    // HUD 保存事件前快照，后续按与实战相同的回调顺序刷新。
    const initial = { ...st, slots:st.slots.map(h => h && { ...h }) };
    const strike = () => E.executeStrike(st, st.slots, [], st.hand).events;
    const end = () => E.onBossActAndRoundEnd(st, st.slots, [], st.intent, st.hand);
    if (settle && hero.id === 'hero_11') {
      events.push(...end());
      if (attack) nextRound = events.length;
      st.intent = { kind:'prep', cat:'prep', dmg:0 };
    }
    if (attack) {
      let hand = strike();
      if (hero.id === 'hero_04') hand = hand.filter(e => e.kind === 'goldRain' || e.type === 'fx_damage' || e.type === 'boss_break');
      if (hero.id === 'hero_05' && scene !== 'chain') hand = hand.slice(hand.findIndex(e => e.isHeroUnit));
      if (hero.id === 'hero_06' && scene !== 'chain') hand = hand.filter(e => e.type === 'hero_fx' || e.slotIdx === 2 || e.echoStrike);
      events.push(...hand);
    }
    if (settle && hero.id === 'hero_07') {
      events.push(...end());
      if (scene === 'chain') {
        st.round++;
        nextRound = events.length;
        events.push(...end());
      }
    }
    return { hero, level, initial, events, final:st, nextRound };
  }

  const HERO_SKILL_FX = {
    hero_01: {
      unitId: 'f1_spellbladeadept',
      live: true, // 直接跑局内 V14BattleStage + 局内同款 HUD，演出代码与战斗完全同一套
      items: [
        { kind: 'live_combo',  label: '剑舞连段 · 一手 9 段', sub: '从右至左各打 3 次，依次触发一斩、二斩、三斩', wide: true, primary: true },
        { kind: 'live_slash',  arg: 1, label: '一斩',       sub: '拔刀突进，斩出一道剑气' },
        { kind: 'live_slash',  arg: 2, label: '二斩 (×1.5)', sub: '180 剑势，追斩 270 伤害' },
        { kind: 'live_slash',  arg: 3, label: '三斩 (×2.0)', sub: '180 剑势，追斩 360 伤害' },
        { kind: 'live_step',   label: '+1 段出手',  sub: '满 3 段自动追斩' },
        { kind: 'live_charge', arg: 0, label: '剑势充能',   sub: '飞樱汇入剑势槽' },
        { kind: 'live_charge', arg: 1, label: '充能 · 就绪', sub: '第 2 段后金樱待发' },
        { kind: 'live_reset',  label: '重置状态',   sub: '清空剑势与追斩计数' },
        demo('wind', 'Ⅲ · 疾风', '每 2 段追斩一次', 3),
        demo('flash', 'Ⅲ · 一闪', '一手结束时合为一斩', 3, 'B')
      ]
    },
    hero_02: {
      unitId: 'f1_3rdgeneral',
      live: true,
      items: [
        { kind: 'live_aegis', arg: 'block', label: '壁垒 · 完整格挡', sub: '示例守值 24 翻倍至 48，接下首领 48 点重击', wide: true, primary: true },
        { kind: 'live_aegis', arg: 'cast', label: '壁垒 · 起盾', sub: '查看冰墙升起与守值翻倍' },
        { kind: 'live_aegis', arg: 'break', label: '护盾击穿', sub: '重击 60，挡 48，失去 12 血' },
        { kind: 'live_aegis', arg: 'keep', label: 'Ⅰ · 霜晶留盾', sub: '首领未攻击，收拢冰墙，24 盾留 12' },
        { kind: 'live_aegis', arg: 'mountain', label: 'Ⅲ · 盾山', sub: '首领未攻击，按地筑山，24 盾全留' },
        { kind: 'live_aegis', arg: 'heal', label: 'Ⅲ · 回春', sub: '挡下 48，回复 12 血' },
        { kind: 'live_aegis', arg: 'reset', label: '重置舞台', sub: '中止演出，恢复就绪状态' }
      ]
    },
    hero_03: { live:true, items:[
      demo('chain', '灵手 · 洗牌后出手', '换掉 40 攻，补抽触发洗牌，本回合每击 +10 攻', 1, 'A', true),
      demo('deal', '普通换牌', '补抽时未洗牌，暂不加攻'),
      demo('pick', 'Ⅱ · 挑牌', '换掉 40 攻，再挑出 30 攻', 2),
      demo('strike', '洗牌高潮 · 出手', '看加攻后的单次命中'),
      demo('encore', 'Ⅲ · 满堂彩', '被弃效果再次触发', 3, 'B')
    ] },
    hero_04: { live:true, items:[
      demo('chain', '金币雨 · 8G 齐发', '第八章，每 1G 造成 500 伤害', 1, 'A', true),
      demo('mint', '开场 · 国库', '持有 8G'),
      demo('small', '金币雨 · 3G', '花光 3G，造成 1500 伤害'),
      demo('break', 'Ⅱ · 金雨破阵', '8G 打出 4000 伤害，清空 2800 蓄力', 2),
      demo('debt', 'Ⅲ · 负债开场', '还欠 4G', 3, 'B'),
      demo('loan', 'Ⅲ · 借贷', '持有 2G，透支 10G', 3, 'B')
    ] },
    hero_05: { live:true, items:[
      demo('chain', '补位 · 只派 1 名队员', '队员出手后，琳恩从 2、3 号空位各出手一次', 1, 'A', true),
      demo('single', '一个空位', '补上 3 号位'),
      demo('lone', 'Ⅱ · 孤狼', '每个空位增伤 50%', 2),
      demo('pack', 'Ⅱ · 狼群', '补 2 号位，享受该位 +20 攻', 2, 'B'),
      demo('solo', 'Ⅲ · 独行', '空两位，琳恩连续出手三次', 3),
      demo('howl', 'Ⅲ · 头狼', '补 2 号位，两侧队友再动', 3, 'B')
    ] },
    hero_06: { live:true, items:[
      demo('chain', '回声 · 全队轮动', '从右至左出手，3 号首次出手后 2 号再动', 1, 'A', true),
      demo('plain', '单次回声', '3 号带动 2 号'),
      demo('pick', 'Ⅱ · 定音', '回声目标切到 1 号', 2),
      demo('repeat', 'Ⅲ · 全员回响', '3 号连击，两次触发回声', 3),
      demo('trio', 'Ⅲ · 三重奏', '3 号带动 2 号和 1 号', 3, 'B')
    ] },
    hero_07: { live:true, items:[
      demo('chain', '催化蓄毒 · 跨回合结算', '8 层起，180 伤害转 12 层。本回合暂缓，下回合结算 20 层', 1, 'A', true),
      demo('cast', '催化', '每 15 点直伤转 1 层剧毒'),
      demo('tick', '剧毒结算', '40 层造成 400 伤害'),
      demo('root', 'Ⅱ · 毒根', '12 层结算后保留 10 层', 2),
      demo('temper', 'Ⅲ · 淬炼', '400 毒伤，全队本场 +12 攻', 3, 'B')
    ] },
    hero_08: { live:true, items:[
      demo('formation', 'Ⅲ · 阵纹', '三个位都刻有铭文，全队 +40%，逐一展示生效位置', 3, 'B', true),
      demo('single', '兵纹 · 铁壁', '1 号位额外 +36 盾'),
      demo('dual', '兵纹与魂印', '铁壁纹与战狂印同时生效'),
      demo('amp', 'Ⅲ · 神装', '铁壁纹增幅至 54 盾', 3)
    ] },
    hero_09: { live:true, items:[
      demo('chain', '轮值 · 选择一件秘宝', '斩首圣杯本回合效果翻倍，随后队员出手', 1, 'A', true),
      demo('change', '更换轮值', '改为酒馆金筹翻倍'),
      demo('beam', '轮值命中', '只看秘宝随攻击生效'),
      demo('appraise', 'Ⅱ · 鉴宝', '斩首圣杯效果三倍', 2),
      demo('pair', 'Ⅲ · 双轮值', '圣杯和右侧金筹同时三倍', 3, 'B')
    ] },
    hero_10: { live:true, items:[
      demo('chain', '深渊 · 四份契约', '每份代价增加 15% 伤害，这次全队 +60%', 3, 'A', true),
      demo('seal', '契约生效', '振翅甩链，缔结一份契约'),
      demo('reap', '深渊 · 出手', '深渊加成随攻击撕开裂隙', 3),
      demo('atone', '赎罪', '断链解除四份代价，获得 24G', 3, 'B')
    ] },
    hero_11: { live:true, items:[
      demo('chain', 'Ⅲ · 锁血反击', '保住最后 1 血，下回合伤害翻倍，首名队员再动', 3, 'A', true),
      demo('pact', '燃血凝刃', '自扣血后本次伤害 ×1.5'),
      demo('low', 'Ⅱ · 残血再动', '29 血，首名队员再动', 2),
      demo('shield', 'Ⅲ · 血盾', '自扣 6 血，另得 6 盾', 3, 'B'),
      demo('dance', 'Ⅲ · 刀尖起舞', '1 血，全队伤害 ×2', 3),
      demo('lock', 'Ⅲ · 彼岸红伞', '掷伞挡下首次致命伤，保留 1 血', 3)
    ] },
    hero_12: { live:true, items:[
      demo('chosen', 'Ⅲ · 天命所归', '星骰将运势从 5 提至 6，最高运势队员再动', 3, 'B', true),
      demo('roll', '星骰重掷', '最低运势升至 6，反面重掷待命'),
      demo('reroll', '星骰 · 反面重掷', '示例为重掷后获得正面'),
      demo('pity', '厄运保底', '满 3 层，下一次抛币必胜'),
      demo('jackpot', 'Ⅱ · 天降鸿运', '必中那次出手 +100%', 2),
      demo('gamble', 'Ⅲ · 豪赌', '厄运满 2 层就必中', 3)
    ] }
  };

  for (const cfg of Object.values(HERO_SKILL_FX)) {
    if (!cfg.items.some(it => it.kind === 'live_reset' || it.arg === 'reset')) {
      cfg.items.push({ kind:'live_reset', label:'重置舞台', sub:'中止演出，恢复就绪状态' });
    }
  }

  class PreviewStudio {
    constructor(app) {
      this.app = app;
      this.modal = document.getElementById('preview-studio-modal');
      this.isOpen = false;
      this.tab = 'scene';
      this.liveSpeed = 1;
      this.attack = { group:'ally', query:'' };

      this.mapId = 'mirror_lake';
      this.weather = 'arcane_storm';
      let savedTheme = '';
      try {
        savedTheme = (typeof localStorage !== 'undefined' && localStorage.getItem('mt_card_theme')) || '';
      } catch (_) {}
      savedTheme = savedTheme || document.documentElement.dataset.cardTheme || 'eclipse_tarot';
      this.cardTheme = ['clean_slab', 'clean_band', 'clean_tarot'].includes(savedTheme) ? 'eclipse_tarot' : savedTheme;
      document.documentElement.dataset.cardTheme = this.cardTheme;
      this.seals = { weapon: null, soul: null };
      this.sampleOffset = 0;
      this.frostOffset = null;

      this.rafId = 0;
      this.lastTs = 0;
      this.time = 0;
      this.activeVfx = [];
      this.bossFlash = 0;
      this.bossKnock = 0;
      this.heroAnimTimer = 0;
      this.lastVfxLabel = '点右侧特效试放，点上方卡牌查看该单位的实战动作。';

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

    openLink(params) {
      const target = params.get('preview');
      if (target === 'frost' || target === 'pack') {
        // A local link can replay a cross-theme pack, without starting a run.
        const ids = (params.get('cards') || '').split(',').slice(0, 7);
        const samples = ids.map(id => window.MT.V14_DATA.SHOP_HEROES.find(h => h.id === id));
        const custom = target === 'pack' && ids.length >= 3 && samples.every(Boolean);
        this.frostOffset = custom ? null : 0;
        this.open('cards');
        if (custom) this._openSamplePack(samples);
        else if (target === 'pack') document.getElementById('ps-btn-frost-pack')?.click();
      } else if (target === 'attacks' || target === 'attack') {
        const group = params.get('group'), id = params.get('unit');
        const mode = params.get('guard');
        this.attack = { mode:Object.keys(ALLY_MODES).includes(mode) ? mode : 'attack', group:Object.keys(ATTACK_GROUPS).includes(group) ? group : 'ally', id, play:Boolean(id), query:'' };
        this.open('attacks');
      } else if (target === 'scene') {
        const m = params.get('map'), w = params.get('weather');
        if (m) this.mapId = m;
        if (w) this.weather = w;
        this.open('scene');
      } else if (target === 'claire' || Object.keys(HERO_SKILL_FX).includes(target)) {
        this.skillHeroId = target === 'claire' ? 'hero_02' : target;
        this.open('skill');
      }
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
      if (tabSkill) {
        tabSkill.onclick = () => this.switchTab('skill');
        const tabAttacks = document.createElement('button');
        tabAttacks.type = 'button';
        tabAttacks.id = 'ps-tab-attacks';
        tabAttacks.className = 'ps-tab';
        tabAttacks.textContent = '单位攻击';
        tabAttacks.onclick = () => this.switchTab('attacks');
        tabSkill.after(tabAttacks);
      }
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
    }

    close() {
      if (!this.modal) return;
      if (this.app.packReveal?.opts?.previewOnly) {
        this.app.packReveal.opts.onAbandon();
        return;
      }
      this.isOpen = false;
      this.modal.classList.add('hidden');
      this._stopLoop();
      this.activeVfx = [];
      this._liveStop();
    }

    switchTab(tab) {
      const valid = ['skill', 'attacks', 'scene', 'cards', 'hero', 'cardback'];
      this.tab = valid.includes(tab) ? tab : 'skill';
      for (const k of valid) {
        const tEl = document.getElementById(`ps-tab-${k}`);
        const pEl = document.getElementById(`ps-pane-${k}`);
        if (tEl) {
          tEl.classList.toggle('active', this.tab === k);
          tEl.setAttribute('aria-pressed', String(this.tab === k));
        }
        if (pEl) pEl.classList.toggle('hidden', (this.tab === 'attacks' ? 'skill' : this.tab) !== k);
      }
      // 实战舞台拥有自己的帧循环，旧工坊画布只在可见时运行。
      this._liveStop();
      if (this.tab === 'scene' || this.tab === 'cards') this._startLoop();
      else this._stopLoop();

      this.activeVfx = [];
      if (this.tab === 'scene') {
        this._renderSceneControls();
      } else if (this.tab === 'cards') {
        this._renderCardsPane();
      } else if (this.tab === 'skill' || this.tab === 'attacks') {
        this._renderLiveControls();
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
                  <div class="ps-cb-back">${window.MT.cardBackHtml(b)}</div>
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
      if (D.ALL_HERO_MAP) return Object.values(D.ALL_HERO_MAP).filter(h => !h.isCurse && h.kind !== 'curse');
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
      const mapLabel = document.getElementById('ps-map-label');
      if (mapLabel) mapLabel.textContent = `像素地图池（${maps.length} 张）`;
      const mapGrid = document.getElementById('ps-map-grid');
      if (mapGrid) {
        mapGrid.innerHTML = maps.map((m, idx) => `
          <button type="button" class="ps-chip ${m.id === this.mapId ? 'active' : ''}" data-map="${m.id}">
            <span class="ps-chip-num">${String(idx + 1).padStart(2, '0')}</span>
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
        // 返回首页后 app.run 仍可能指向刚退出的队伍。
        const canApply = () => Boolean(this.app?.run && document.querySelector(
          '#battle-view:not(.hidden), #tavern-view:not(.hidden) #market-main-stage:not(.hidden)'
        ));
        const hasRun = canApply();
        applyBtn.disabled = !hasRun;
        applyBtn.textContent = hasRun ? '应用到当前波' : '开局后可应用';
        applyBtn.onclick = () => {
          if (!canApply()) return;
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
      const frost = this.frostOffset !== null;
      const order = ['u_frz_iceguard','u_frz_chisel','t_frz_shatter','t_frz_lord'];
      const rank = h => order.includes(h.id) ? order.indexOf(h.id) : order.length;
      const pool = all.filter(h => window.MT.FrostArt?.isFrost(h.id)).sort((a,b) => rank(a) - rank(b));
      const samples = frost
        ? pool.slice(this.frostOffset, this.frostOffset + 4)
        : ['C','B','A','S','SSS'].flatMap(tier => {
            const choices = all.filter(h => h.tier === tier);
            return choices.length ? [choices[this.sampleOffset % choices.length]] : [];
          });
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
        const sealDefs = ['w_iron', 'w_glass', 's_double', 's_frenzy'].map(id => D.getInscription(id));
        const themeBtns = Object.entries(THEME_CATALOG).map(([id, cfg]) => `
          <button type="button" class="ps-theme-btn ${this.cardTheme === id ? 'active' : ''}" data-card-theme-pick="${id}">${cfg.label}</button>
        `).join('');
        const appliedTheme = document.documentElement.dataset.cardTheme || 'eclipse_tarot';
        const isApplied = appliedTheme === this.cardTheme;
        sealsWrap.innerHTML =
          `<div class="ps-theme-strip">${themeBtns}<button type="button" class="ps-theme-apply ${isApplied ? 'applied' : ''}" id="ps-btn-apply-card-theme">${isApplied ? '已应用全局 ✓' : '应用到全局'}</button></div>` +
          `<div class="ps-seal-strip">` +
          sealDefs.map((s) => `
            <button type="button" class="ps-seal-btn ${this.seals[s.slot] === s.id ? 'active' : ''}" aria-pressed="${this.seals[s.slot] === s.id}" data-seal="${s.id}">${s.short}</button>
          `).join('') +
          (pool.length ? `<button type="button" class="ps-seal-btn" id="ps-btn-frost" aria-pressed="${frost}">${frost ? '返回全卡池' : '极寒样板'}</button>` : '') +
          (samples.length && this.app.packReveal && !this.app.packReveal.opts ? '<button type="button" class="ps-seal-btn ps-cycle-btn" id="ps-btn-frost-pack">试开这包</button>' : '') +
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
            const {slot} = D.getInscription(k);
            this.seals[slot] = this.seals[slot] === k ? null : k;
            if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
            this._renderCardsPane();
          };
        });
        const frostBtn = document.getElementById('ps-btn-frost');
        if (frostBtn) frostBtn.onclick = () => {
          this.frostOffset = frost ? null : 0;
          this._renderCardsPane();
        };
        const tryPack = document.getElementById('ps-btn-frost-pack');
        if (tryPack) tryPack.onclick = () => this._openSamplePack(samples);
        const cyc = document.getElementById('ps-btn-cycle-cards');
        if (cyc) {
          cyc.onclick = () => {
            if (frost) this.frostOffset = this.frostOffset + 4 < pool.length ? this.frostOffset + 4 : 0;
            else this.sampleOffset += 1;
            if (this.app && this.app.audio && this.app.audio.playPickup) this.app.audio.playPickup();
            this._renderCardsPane();
          };
        }
      }

      // Tier Cards Showcase (tagged with data-card-theme so live CSS + Canvas update immediately!)
      const row = document.getElementById('ps-cards-row');
      if (row) row.dataset.cardTheme = this.cardTheme;
      if (row && this.app && this.app._unitCardInner) {
        const cardsHtml = samples.map(base => {
          const tier = frost ? D.unitTierCls(base.tier) : base.tier;
          const theme = (D.THEMES && D.THEMES[base.theme]) || { bg: 'rgba(255,217,102,0.18)' };
          const h = { ...base, uid: `preview_${tier}`, baseAtk: base.atk };
          for (const id of Object.values(this.seals)) if (id) D.equipInscriptionOnHero(h, id);
          return `
            <div class="ps-card-col">
              <div class="ps-tier-label tier-${tier}">${frost ? D.unitTierLabel(base.tier) + " · " + (base.tag || "极寒") : tierTitles[base.tier]}</div>
              <button type="button" class="v14-card v14-card-tier-${tier} ps-preview-card" data-ps-template="${base.id}" style="--card-glow:${theme.bg}">
                ${this.app._unitCardInner(h, '', { packMode: true, artLook: 'pack' })}
              </button>
            </div>
          `;
        }).join('');
        row.innerHTML = cardsHtml;
        window.MT.FrostArt?.mount(row);
        row.querySelectorAll('.v14-card-sprite').forEach((sp) => {
          if (this.app.sprites && this.app.sprites.createDomSprite) {
            sp.appendChild(this.app.sprites.createDomSprite(sp.dataset.unit, 'idle', 65));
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
            this.attack = { group:'ally', id:cardEl.dataset.psTemplate, play:true, query:'' };
            this.switchTab('attacks');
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

    // Replay the actual pack renderer without entering the shop or choosing a recruit.
    _openSamplePack(samples) {
      const reveal = this.app.packReveal;
      if (!reveal || reveal.opts) return;
      const D = window.MT.V14_DATA;
      const cards = samples.map(base => ({
        tier:D.unitTierCls(base.tier),
        label:D.unitTierLabel(base.tier),
        frontHtml:this.app._prHeroFront({ ...base, tplId:base.id, baseAtk:base.atk,
          weaponRune:this.seals.weapon, soulSeal:this.seals.soul })
      }));
      const finish = () => {
        reveal.close();
        this.modal.classList.remove('hidden');
        this._startLoop();
        document.getElementById('ps-btn-frost-pack')?.focus({preventScroll:true});
      };
      this._stopLoop();
      this.modal.classList.add('hidden');
      reveal.open({
        kind:'hero', previewOnly:true, title:this.frostOffset === null ? '典藏卡面预览' : '极寒招募包', cards,
        subtitle:'试开  ·  不消耗金币，不加入队伍',
        pickHint:'点选后返回预览', abandonLabel:'返回预览',
        onPick:finish, onAbandon:finish
      });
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
          this.rafId = visualFrame(tick);
          return;
        }
        const dt = Math.min(0.1, Math.max(0.001, (now - this.lastTs) / 1000));
        this.lastTs = now;
        this.time += dt;
        this._update(dt);
        if (this.tab === 'scene') this._renderSceneCanvas();
        else if (this.tab === 'cards') this._renderVfxCanvas();
        this.rafId = visualFrame(tick);
      };
      this.rafId = visualFrame(tick);
    }

    _stopLoop() {
      if (this.rafId) {
        cancelVisual(this.rafId);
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

    // 主将与单位共享一个战斗视窗；两页仅提供不同的局面与事件。
    _renderLiveControls() {
      const attack = this.tab === 'attacks';
      document.getElementById('ps-live-wrap').classList.remove('hidden');
      const column = this.modal.querySelector('.ps-skill-ctrl-col');
      // 将主将、重置、倍速固定在可见区，仅中间的动作列表允许滚动。
      column.style.height = attack ? '' : '560px';
      column.style.gap = attack ? '' : '6px';
      column.style.overflowY = attack ? '' : 'hidden';
      const speedWrap = document.getElementById('ps-skill-speed');
      const speedTitle = speedWrap.previousElementSibling;
      for (const node of column.children) {
        if (node === speedWrap || node === speedTitle) continue;
        node.classList.toggle('hidden', attack !== (node.id === 'ps-attack-controls'));
      }
      speedWrap.innerHTML = [0.25, 0.5, 1, 2].map(v => `
        <button type="button" class="ps-chip" data-ps-skill-speed="${v}">${v}×</button>`).join('');
      const setSpeed = value => {
        this.liveSpeed = value;
        this._live?.stage.setSpeed(value);
        for (const btn of speedWrap.children) {
          const active = Number(btn.dataset.psSkillSpeed) === value;
          btn.classList.toggle('active', active);
          btn.setAttribute('aria-pressed', active);
        }
      };
      for (const btn of speedWrap.children) btn.onclick = () => setSpeed(Number(btn.dataset.psSkillSpeed));
      setSpeed(this.liveSpeed);
      if (attack) this._renderAttacks();
      else this._renderSkillPane();
      column.scrollTop = 0;
    }

    _renderSkillPane() {
      const heroes = window.MT.V14_META.HEROES_META.filter(h => HERO_SKILL_FX[h.id]);
      const hero = heroes.find(h => h.id === this.skillHeroId) || heroes[0];
      this.skillHeroId = hero.id;
      const heroWrap = document.getElementById('ps-skill-heroes');
      const btnWrap = document.getElementById('ps-skill-btns');
      heroWrap.innerHTML = heroes.map(h => `
        <button type="button" class="ps-chip ${h === hero ? 'active' : ''}" aria-pressed="${h === hero}" data-ps-skill-hero="${h.id}">
          <span class="ps-chip-num">${h.code}</span><span class="ps-chip-name">${h.name}</span>
        </button>`).join('');
      for (const btn of heroWrap.children) btn.onclick = () => {
        this.skillHeroId = btn.dataset.psSkillHero;
        this._liveStop();
        this._renderSkillPane();
      };
      const items = HERO_SKILL_FX[hero.id].items;
      const title = btnWrap.previousElementSibling;
      title.style.cssText = 'display:flex;align-items:center;gap:8px;margin:0';
      title.innerHTML = '技能演示<button type="button" class="ps-chip" style="padding:3px 6px;color:#ffe098"></button>';
      const more = title.querySelector('button');
      btnWrap.style.cssText = 'flex:1 1 auto;min-height:0;overflow-y:auto;overscroll-behavior:contain;scrollbar-width:thin;scrollbar-color:#b89046 #161d30;align-content:start;gap:5px';
      btnWrap.replaceChildren();
      items.forEach((it,i) => {
        const btn = document.createElement('button');
        btn.type = 'button';
        btn.dataset.psSkillI = i;
        if (it.kind === 'live_reset' || it.arg === 'reset') {
          btn.className = 'ps-chip';
          btn.style.cssText = 'margin-left:auto;padding:4px 8px';
          btn.textContent = '↺ ' + it.label;
          title.appendChild(btn);
        } else {
          btn.className = 'ps-act-btn' + (it.primary ? ' primary' : '') + (it.wide ? ' wide' : '');
          btn.style.cssText = 'padding:5px 7px;line-height:1.3';
          btn.innerHTML = `▶ ${it.label}<small>${it.sub}</small>`;
          btn.querySelector('small').style.color = it.primary ? '#fff2cc' : '#b7c6de';
          btnWrap.appendChild(btn);
        }
        btn.onclick = () => {
          this._skillStatus(`${it.label}　${it.sub}`);
          this[`_skillPlay_${it.kind}`](it.arg);
        };
      });
      btnWrap.scrollTop = 0;
      const scrollHint = () => {
        const limit = btnWrap.scrollHeight - btnWrap.clientHeight;
        more.style.display = limit > 1 ? '' : 'none';
        more.textContent = btnWrap.scrollTop < limit - 1 ? '↓ 更多动作' : '↑ 返回顶部';
      };
      more.onclick = () => {
        const bottom = btnWrap.scrollHeight - btnWrap.clientHeight;
        btnWrap.scrollTop = btnWrap.scrollTop < bottom - 1 ? bottom : 0;
      };
      btnWrap.onscroll = scrollHint;
      scrollHint();
      this._liveEnsure();
      this._skillStatus(`${hero.name} · ${hero.skillName}　点右侧动作播放。可随时切换速度或重置舞台。`);
    }

    _skillStatus(text) {
      document.getElementById('ps-skill-status').textContent = text;
    }

    _renderAttacks() {
      const D = window.MT.V14_DATA;
      const a = this.attack;
      const group = a.group;
      const lists = {
        ally: this._getAllHeroes(),
        outpost: D.OUTPOST_POOL, boss: D.BOSS_POOL
      };
      let box = document.getElementById('ps-attack-controls');
      if (!box) {
        box = document.createElement('div');
        box.id = 'ps-attack-controls';
        document.getElementById('ps-skill-speed').previousElementSibling.before(box);
      }
      box.innerHTML = `
        <label class="ps-sec-label" for="ps-attack-search">单位攻击</label>
        <div class="ps-skill-heroes">${Object.keys(lists).map(key => `
          <button type="button" class="ps-chip ${key === group ? 'active' : ''}" aria-pressed="${key === group}" data-ps-attack-group="${key}">
            <span class="ps-chip-name">${ATTACK_GROUPS[key]}</span><span class="ps-chip-num">${lists[key].length}</span>
          </button>`).join('')}</div>
        ${group === 'ally' ? `<div class="ps-skill-heroes" style="grid-template-columns:repeat(4,minmax(0,1fr))">${Object.entries(ALLY_MODES).map(([mode,label]) =>
          `<button type="button" class="ps-chip" style="justify-content:center" data-ps-guard="${mode}">${label}</button>`).join('')}</div>` : ''}
        <input type="search" id="ps-attack-search" placeholder="搜索名称、流派或 ID" autocomplete="off">
        <div id="ps-attack-results" class="ps-skill-btns"></div>
        <div class="ps-attack-page">
          <button type="button" class="ps-act-btn" data-ps-page="-1">上一页</button>
          <span aria-live="polite" id="ps-attack-count"></span>
          <button type="button" class="ps-act-btn" data-ps-page="1">下一页</button>
        </div>
        <div class="ps-skill-btns">
          <button type="button" class="ps-act-btn primary" id="ps-attack-replay">▶ 再播一次</button>
          <button type="button" class="ps-act-btn" id="ps-attack-next">▶ 下一个</button>
        </div>`;
      box.querySelectorAll('[data-ps-attack-group]').forEach(btn => {
        btn.onclick = () => {
          this.attack = { group:btn.dataset.psAttackGroup, query:'' };
          this._renderAttacks();
        };
      });
      const input = box.querySelector('#ps-attack-search');
      input.value = a.query;
      const results = box.querySelector('#ps-attack-results');
      const replay = box.querySelector('#ps-attack-replay');
      const next = box.querySelector('#ps-attack-next');
      const pageSize = 12;
      const show = (index, play) => {
        const query = a.query.trim().toLowerCase();
        const pool = lists[group].filter(h => [h.id, h.unitId, h.name, h.shortName, h.title, h.theme, D.THEMES[h.theme]?.name, h.tier, h.tag]
          .some(text => text && String(text).toLowerCase().includes(query)));
        if (index == null) index = Math.max(0, pool.findIndex(h => h.id === a.id));
        const current = pool[index];
        const page = Math.floor(index / pageSize);
        const start = page * pageSize;
        box.querySelector('#ps-attack-count').textContent = pool.length
          ? `${page+1}/${Math.ceil(pool.length/pageSize)} 页 · ${pool.length} 个` : '暂无匹配';
        box.querySelectorAll('[data-ps-page]').forEach(btn => {
          const offset = start + Number(btn.dataset.psPage) * pageSize;
          btn.disabled = offset < 0 || offset >= pool.length;
          btn.onclick = () => show(offset, false);
        });
        box.querySelectorAll('[data-ps-guard]').forEach(btn => {
          const mode = btn.dataset.psGuard;
          const selected = (a.mode || 'attack') === mode;
          btn.disabled = !current;
          btn.classList.toggle('active', selected);
          btn.setAttribute('aria-pressed', selected);
          btn.onclick = () => { a.mode = mode; show(index, true); };
        });
        replay.disabled = !current;
        replay.textContent = play ? '▶ 再播一次' : '▶ 播放';
        next.disabled = pool.length <= 1;
        replay.onclick = () => show(index, true);
        next.onclick = () => show((index+1)%pool.length, true);
        results.replaceChildren();
        if (!current) {
          this._skillStatus('没有匹配项，换个关键词试试。');
          return;
        }
        a.id = current.id;
        pool.slice(start, start + pageSize).forEach((h, i) => {
          const btn = document.createElement('button');
          btn.type = 'button';
          btn.dataset.psAttackId = h.id;
          btn.className = 'ps-chip' + (h === current ? ' active' : '');
          btn.setAttribute('aria-pressed', h === current);
          const tag = document.createElement('span');
          tag.className = 'ps-chip-num';
          tag.textContent = group === 'ally' ? h.tier : String(start + i + 1).padStart(2, '0');
          btn.append(tag, h.shortName || h.name);
          btn.onclick = () => show(start+i, true);
          results.appendChild(btn);
        });
        this._showAttack(current, group, play);
      };
      input.oninput = () => { a.query = input.value; show(0, false); };
      input.onkeydown = ev => {
        if (ev.key === 'Enter' && !ev.isComposing) { ev.preventDefault(); replay.click(); }
      };
      show(null, Boolean(a.play));
      a.play = false;
    }

    _showAttack(tpl, group, play) {
      const D = window.MT.V14_DATA;
      const ally = group === 'ally';
      const boss = ally ? this._getSampleSquad().boss : D.getStageEncounter(1, group, { [group]:[tpl.id] });
      const mode = this.attack.mode || 'attack';
      if (ally && mode !== 'attack') {
        const gain = mode === 'gain', lost = mode === 'break' ? 8 : 0;
        const intent = gain ? null : {kind:'heavy', cat:'hit', dmg:14+lost, skillName:'重击'};
        const initial = { slots:[sampleUnit(tpl.id,0),null,null], intent, squadShield:gain ? 0 : 14 };
        const live = this._liveEnsure({boss, initial, label:'蓝盾'});
        const info = gain ? '获得 14 点蓝盾' : lost ? '22 点来袭，挡下 14 点，损失 8 点生命' : '14 点蓝盾完整挡下 14 点伤害';
        this._skillStatus(`${tpl.shortName || tpl.name} · ${ALLY_MODES[mode]}　${info}`);
        if (live && play) this._livePlay(() => [gain
          ? {type:'shield_gain', amount:14, total:14, slotIdx:0}
          : {type:'boss_attack', rawDmg:intent.dmg, blocked:14, shieldAfter:0, hpLost:lost, healed:0}]);
        return;
      }
      const support = ally && tpl.ui?.noAttack;
      const slots = [sampleUnit('st_guard',0), sampleUnit('st_app_hand',1), sampleUnit('st_blade',2)];
      if (ally) {
        slots[1] = sampleUnit(tpl.id, 1);
        if (!support) slots[0] = slots[2] = null;
      }
      const label = support ? '辅助' : ally ? '普通攻击' : '重击';
      const dmg = ally ? tpl.atk : boss.heavyDmg;
      const intent = ally ? null : { kind:'heavy', cat:'hit', dmg, skillName:label };
      const current = ally ? slots[1] : boss;
      const headline = `${ATTACK_GROUPS[group]} · ${tpl.shortName || tpl.name}`;
      const action = ally ? tpl.shortName || tpl.name : '演示小队';
      const form = window.MT.AttackMotion.profile(current.unitId,current.vfx,!ally,tpl.id);
      const motion = support ? tpl.short : (form.ranged ? '远程 · ' : '近战 · ') + form.label;
      const live = this._liveEnsure({ boss, initial:{ slots, intent }, label:action });
      this._skillStatus(`${headline}　${motion}　${play ? '点击同一单位可重播。' : '点击名称或播放按钮试放。'}`);
      if (!live || !play) return;
      this._livePlay(() => {
        const ref = { templateId:tpl.id, unitId:current.unitId, vfx:current.vfx };
        if (!ally) return [{ ...ref, type:'boss_attack', rawDmg:dmg, hpLost:dmg, blocked:0, healed:0 }];
        if (!support) return [{ ...ref, type:'strike', heroUid:current.uid, heroName:current.shortName,
          slotIdx:1, dmg, baseAtk:dmg, baseMult:1 }];
        // 辅助单位展示实际作用的队友与结算顺序，跳过无关的普通出手。
        const st = { ...sampleBattle(), slots, hand:slots.filter(Boolean) };
        const { events } = window.MT.V14_ENGINE.executeStrike(st,slots,[],st.hand);
        return events.filter(e => e.type === 'amp_cast' ||
          (e.type === 'strike' && (e.isRetrigger || (tpl.ui.ampRight && e.slotIdx === 2))));
      });
    }

    _liveEnsure(scene = null) {
      const M = window.MT.V14_META;
      const attacking = this.tab === 'attacks';
      if (this._live && !scene && !this._live.fixture && this._live.heroId === this.skillHeroId) return this._live;
      this._liveStop();
      const wrap = document.getElementById('ps-live-wrap');
      const scaler = wrap?.querySelector('.ps-live-scaler');
      if (!scaler || !window.MT.V14BattleStage) return null;
      const hero = attacking ? null : (scene?.hero || M.HEROES_META.find(h => h.id === this.skillHeroId));
      const boss = scene?.boss || this._getSampleSquad().boss;
      const slots = ['st_scout','st_blade','st_guard'].map((id,i) => sampleUnit(id,i));
      const st = { ...sampleBattle(hero && !scene ? M.buildEffectiveHero(hero) : hero), slots,
        intent:null, bladePower:0, bladeCount:0, ...scene?.initial };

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
      scaler.replaceChildren(bv);
      const stage = new window.MT.V14BattleStage(cv, { hudRoot:bv, overlayCanvas:ov, preview:true });
      stage.start(boss, 'default', hero, { mapId:this.mapId, weather:this.weather });
      stage.syncSlots(st.slots, { slot3Locked:false });
      const live = {
        heroId:hero?.id, hero, stage, bv, st, fixture:Boolean(scene),
        gauge:{ stage, el:bv.querySelector('#bt-blade-gauge'), note:bv.querySelector('#bt-hero-note') },
        sim:{ power:0, count:0, slashIndex:0, turn:0 },
        bossMaxHp:st.bossMaxHp, bossHp:st.bossHp, chain:Promise.resolve()
      };
      this._live = live;
      stage.onChargeSkinChange = () => {
        if (this._live === live) this.app._syncHeroGauge(st,false,live.gauge);
      };
      this._liveFillHud(bv, hero || { name:scene.label }, boss, scene?.level || 1);
      this._liveSquadHud(live);
      this._liveBossHud(bv, 1, live.bossHp, live.bossMaxHp);
      stage.syncBossState(st, st.intent);
      stage.setSpeed(this.liveSpeed);
      this._liveLayout();
      if (!this._liveRO && window.ResizeObserver) {
        this._liveRO = new ResizeObserver(() => this._liveLayout());
        this._liveRO.observe(wrap);
      }
      return live;
    }

    _liveLayout() {
      const wrap = document.getElementById('ps-live-wrap');
      const scaler = wrap?.querySelector('.ps-live-scaler');
      if (!scaler || !wrap.clientWidth) return;
      scaler.style.transform = `scale(${wrap.clientWidth / 1280})`;
    }

    _liveFillHud(bv, hero, boss, level) {
      const q = id => bv.querySelector('#' + id);
      bv.style.setProperty('--bt-acc', hero.accent || '#ffd966');
      bv.style.setProperty('--bt-acc2', hero.accent2 || '#ff6e96');
      const avatar = q('bt-hero-avatar');
      if (hero.id) {
        avatar.src = hero.portraitChar || hero.portrait;
        avatar.style.objectPosition = hero.avatarPos || '50% 22%';
      } else q('bt-hero-medallion').style.display = 'none';
      const badge = q('bt-hero-tier-badge');
      badge.textContent = ['Ⅰ','Ⅱ','Ⅲ'][level-1];
      badge.classList.toggle('is-evolved', level === 2);
      badge.classList.toggle('is-max', level === 3);
      q('bt-title').innerHTML = '<span class="v15-hud-tag squad-hero-lbl"></span>';
      q('bt-title').firstChild.textContent = hero.name;
      q('bt-squad-hp-text').removeAttribute('style');
      bv.querySelector('.bt-tools-box').style.visibility = 'hidden';
      q('bt-wave-text').textContent = hero.id ? '技能预览' : '单位攻击';
      q('bt-round-text').textContent = hero.skillName || ATTACK_GROUPS[this.attack.group];
      q('bt-wave-pips').replaceChildren();
      for (const id of ['bt-hero-proc-toast','bt-hero-tip']) q(id)?.classList.add('hidden');
      q('bt-boss-name').textContent = boss.name;
    }

    _liveBossHud(bv, pct, hp, max) {
      bv.querySelector('#bt-boss-hp-text').textContent = `${hp} / ${max}`;
      const w = `${Math.max(0,Math.min(100,pct*100))}%`;
      bv.querySelector('#bt-boss-hp-bar').innerHTML = `<div class="boss-hp-track"><div class="boss-hp-lag" style="width:${w}"></div><div class="boss-hp-fill" style="width:${w}"></div></div>`;
    }

    _liveSquadHud(live) {
      if (live !== this._live) return;
      const { squadHp, squadMaxHp, squadShield, gold } = live.st;
      const q = id => live.bv.querySelector('#' + id);
      q('bt-squad-hp-text').textContent = `${squadHp}/${squadMaxHp}` + (squadShield ? ` (+${squadShield}盾)` : '');
      for (const id of ['bt-squad-hp-fill','bt-squad-hp-lag']) q(id).style.width = 100*squadHp/squadMaxHp + '%';
      q('bt-squad-shield-fill').style.width = Math.min(100,100*squadShield/squadMaxHp) + '%';
      if (live.heroId === 'hero_04') q('bt-title').firstChild.textContent = `${live.hero.name} · ${gold}G`;
      this.app._syncHeroGauge(live.st, false, live.gauge);
    }

    _liveStop() {
      const live = this._live;
      if (!live) return;
      this._live = null;
      live.stage.stop();
      live.gauge._bladeGaugeUi?.stop();
      live.bv.remove();
    }

    _liveSetGauge(power, count, slashed) {
      const live = this._live;
      if (!live || live.heroId !== 'hero_01') return;
      live.st.bladePower = power;
      live.st.bladeCount = count;
      this.app._syncHeroGauge(live.st, slashed, live.gauge);
    }

    _liveEvery() {
      return this._live.st.heroPassive.evoFx.bladeEvery || 3;
    }

    // 所有回调只指向本次预览，上一段异步演出不得写入新舞台。
    _liveHooks() {
      const live = this._live, st = live.st;
      return {
        onBladeCharge: ev => {
          if (this._live !== live || ev.bladeAfter === undefined) return;
          this.app.playBladeChargeForStrike(ev, live.stage, this._liveEvery(), (p,c,sl) => {
            if (this._live === live) this._liveSetGauge(p,c,sl);
          });
        },
        onBossDamage: dmg => {
          live.bossHp -= Math.max(0, Number(dmg) || 0);
          if (live.bossHp <= 0) live.bossHp = live.bossMaxHp;
          st.bossHp = live.bossHp;
          this._liveBossHud(live.bv, live.bossHp/live.bossMaxHp, live.bossHp, live.bossMaxHp);
        },
        onBossStatus: delta => {
          if (delta.poison != null) st.bossPoison = delta.poison;
          if (delta.addPoison) st.bossPoison = (st.bossPoison || 0) + delta.addPoison;
          if (delta.vuln) st.bossVuln = true;
          if (delta.stunned) st.bossStunned = true;
          live.stage.syncBossState(st, st.intent);
        },
        onHeroSkill: ev => {
          if (ev.kind === 'goldRain') st.gold -= ev.gold;
          this._liveSquadHud(live);
        },
        onBloodCost: cost => {
          st.squadHp = Math.max(1, st.squadHp - cost);
          this._liveSquadHud(live);
        },
        onShieldGain: amount => {
          st.squadShield = Math.max(0, st.squadShield + amount);
          if (live.heroId === 'hero_02') { st.skillArmed = false; st.fightBashUsed = 1; }
          this._liveSquadHud(live);
        },
        onSquadDamage: ev => {
          st.squadShield = 0;
          st.squadHp = Math.max(ev.higanLock ? 1 : 0, st.squadHp - ev.hpLost) + (ev.healed || 0);
          if (ev.higanLock) { st.fightBloodLockUsed = true; st.intent = null; live.stage.syncBossState(st,null); }
          this._liveSquadHud(live);
        },
        onRetain: ev => {
          st.squadShield = ev.shield;
          this._liveSquadHud(live);
        },
        onBladeConsume: ev => {
          if (this._live === live) this._liveSetGauge(0, ev.bladeCountAfter || 0, true);
        },
        onHeroSlash: ev => {
          if (this._live === live) this._liveSetGauge(0, ev.bladeCountAfter || 0, true);
        },
        onHeroGaugeFlash: () => {
          if (this._live === live) this.app._syncHeroGauge(st,true,live.gauge);
        },
        onSyncHud: () => this._liveSquadHud(live)
      };
    }

    // 首次点播时图集可能还在后台预热，等待这一小组图集，避免首次攻击只看到待机帧。
    async _readyForPlay(live) {
      const sprites = window.MT.sprites;
      const kit = sprites?.initKit?.();
      const ids = new Set([live.stage.boss, ...live.stage.slotUnits].filter(Boolean).map(u => u.unitId));
      const pending = [];
      if (live.stage.choreo?.ready) pending.push(live.stage.choreo.ready);
      if (live.stage.aegis?.ready) pending.push(live.stage.aegis.ready);
      for (const id of kit ? ids : []) for (const anim of ['idle','attack']) {
        if (sprites.getDuelystClip(id,anim)) continue;
        const clip = kit.unit(id,anim);
        if (clip) pending.push(kit.image(clip).catch(() => {}));
      }
      if (pending.length) await Promise.race([Promise.all(pending), new Promise(resolve => setTimeout(resolve,1800))]);
    }

    _livePlay(buildEvents, tally = false, nextRound = 0) {
      const live = this._live;
      if (!live) return;
      live.chain = live.chain.then(async () => {
        if (this._live !== live) return;
        await this._readyForPlay(live);
        if (this._live !== live) return;
        const hooks = this._liveHooks();
        if (tally) live.stage.beginScoringTally(live.bossHp, hooks);
        try {
          const events = buildEvents();
          if (nextRound) {
            await live.stage.playEvents(events.slice(0,nextRound), hooks);
            if (this._live !== live) return;
            live.bv.querySelector('#bt-wave-text').textContent = '下一回合';
            live.st.squadShield = 0;
            this._liveSquadHud(live);
            await live.stage.waitSec(.62);
            if (this._live !== live) return;
          }
          await live.stage.playEvents(events.slice(nextRound), hooks);
        } finally {
          if (tally && this._live === live) live.stage.endScoringTally();
        }
      }).catch(err => {
        if (this._live !== live) return;
        console.error('预览播放失败', err);
        this._skillStatus('播放中断，请重置舞台');
      });
      return live.chain;
    }

    _skillPlay_live_scene(arg, tally = false) {
      const hero = window.MT.V14_META.HEROES_META.find(h => h.id === this.skillHeroId);
      const scene = makeScene(hero, arg);
      const live = this._liveEnsure(scene);
      if (!live) return;
      this._livePlay(() => scene.events, tally, scene.nextRound).then(() => {
        if (this._live !== live) return;
        if (hero.id === 'hero_07') {
          live.st.bossPoison = scene.final.bossPoison;
          live.st.squadShield = scene.final.squadShield;
          live.stage.syncBossState(live.st,live.st.intent);
        }
        this._liveSquadHud(live);
      });
    }


    // 按引擎同样的规则生成一段出手（v14Engine：每段把实际伤害的 bladePct 存进剑势，满 bladeEvery 段追斩，同一手第 n 刀 ×(1+n·step)）
    _liveStrikeEvents(slotIdx) {
      const live = this._live, sim = live.sim;
      const fx = live.st.heroPassive.evoFx;
      const u = live.st.slots[slotIdx];
      const dmg = u.atk;
      sim.power += Math.round(dmg * (fx.bladePct || 0.3));
      sim.count += 1;
      const evs = [{ type: 'strike', slotIdx, dmg, baseAtk: dmg, baseMult: 1, heroName:u.shortName,
        heroUid:u.uid, templateId:u.tplId, unitId:u.unitId, vfx:u.vfx, bladeAfter: sim.power, bladeCountAfter: sim.count }];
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
      this._skillPlay_live_scene({ scene:'chain', level:1, route:'A' }, true);
    }

    _skillPlay_live_slash(lv = 1) {
      this._liveStop();
      if (!this._liveEnsure()) return;
      this._livePlay(() => {
        const sim = this._live.sim;
        sim.slashIndex = Math.max(0, Math.min(2, (lv || 1) - 1));
        sim.power = 180;
        this._liveSetGauge(sim.power, this._liveEvery(), false);
        return [this._liveSlashEvent(1)];
      });
    }

    _skillPlay_live_charge(ready = 0) {
      this._liveStop();
      const live = this._liveEnsure();
      if (!live) return;
      const every = this._liveEvery();
      const cnt = ready ? every - 1 : 1;
      live.sim.count = cnt;
      live.sim.power = 12 * cnt;
      live.stage.spawnBladeCharge(Boolean(ready), () => {
        if (this._live === live) this._liveSetGauge(live.sim.power, cnt, false);
      }, cnt, every);
    }

    _skillPlay_live_reset() {
      this._liveStop();
      this._liveEnsure();
    }

    // 只提供结算样例，所有时序、角色、音效和绘制走实战舞台。
    _skillPlay_live_aegis(scene) {
      this._liveStop();
      const live = this._liveEnsure();
      if (!live) return;
      const heal = scene === 'heal', mountain = scene === 'mountain';
      const retain = mountain || scene === 'keep';
      const st = live.st, fx = st.heroPassive.evoFx;
      st.squadHp = heal ? 74 : 100;
      st.squadShield = 24;
      st.skillArmed = !retain && scene !== 'reset';
      fx.bashCharges = heal ? 3 : mountain ? 2 : 1;
      if (mountain || heal) live.bv.querySelector('#bt-hero-tier-badge').textContent = 'Ⅲ';
      if (mountain) fx.mods = { ...fx.mods, '护盾保留': 1 };
      this._liveSquadHud(live);
      if (scene === 'reset') return;
      this._livePlay(() => {
        if (retain) return [{ type: 'hero_fx', kind: 'aegis_ward', beforeShield: st.squadShield, shield: mountain ? 24 : 12, keepAll: mountain }];
        const events = [{ type: 'hero_skill', kind: 'aegis_wall', amount: 24, total: 48 }];
        const lost = scene === 'break' ? 12 : 0;
        if (scene !== 'cast') events.push({ type: 'boss_attack', rawDmg: 48 + lost, blocked: 48, hpLost: lost, healed: heal ? 12 : 0 });
        return events;
      });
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
