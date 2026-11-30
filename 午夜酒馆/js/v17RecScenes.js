/* 宣传片录制场景（纯数据 + 纯逻辑，不碰 DOM）。
 *
 * 浏览器里由 js/v17RecMode.js 读取并演出（入口 index.html?rec=<场景名>），
 * Node 里由 sim/trailer.js 读取并用同一套结算代码核算伤害。两边共用 prepareRun / applyBattle，
 * 所以片子里出现的数字就是游戏规则算出来的数字。
 *
 * 场景是「摆好的局面」，不是某一局的实录：牌、秘宝、Boss 剩余血量都是直接设定的。
 * 摆局时守一条线：数字量级不超过模拟器里正常对局能打到的水平（见 docs/宣传片-30秒分镜.md 第 3 节）。
 *
 * 字段：
 *   shots      对应分镜里的镜头号（只是注释用）
 *   hero       主将 id
 *   chapter    第几章（1–8）；stage 'boss' | 'outpost'
 *   map/weather 固定战场地图和天气（地图 id 见 v14Battle.js 的 BATTLE_MAPS；不填就随机）。
 *              不用 mirror_lake：「镜湖」是旧名字留下的场景，不进宣传片。
 *   boss       强制敌人 id（首领用 BOSS_POOL，前哨用 OUTPOST_POOL）；词缀一律清空
 *   bossHpPct  Boss 剩余血量比例（0–1），用来摆「最后一击」
 *   squadHpPct 小队剩余血量比例
 *   gold       金币
 *   relics     秘宝 id，按秘宝栏从左到右（「复制右侧」看的是这个顺序）
 *   hand       手牌：卡 id，或 { id, atk: 额外永久攻击 }，表示后期已经养大的牌
 *   deploy     依次放进 1、2、3 号位的手牌下标（可以少于 3 个）
 *   burst      是否开主将 01 的「整备一击」
 *   shop       商店场景：{ offerRelic: 要摆上货架第 1 格并买下的秘宝 id }
 */
(function () {
  window.MT = window.MT || {};

  const SCENES = {
    // 镜头 1、2、10：第 8 章首领战，同一手牌。开头用它的中段，高潮用它的结尾。
    climax: {
      shots: '1 2 10',
      title: '第 8 章 · 最后一击',
      hero: 'hero_01',
      chapter: 8,
      stage: 'boss',
      map: 'storm_belfry',
      weather: 'arcane_storm',
      boss: 'b_skyfall',
      bossHpPct: 0.36,
      squadHpPct: 0.64,
      gold: 9,
      relics: ['r_gold_chip', 'r_first_encore', 'r_hnd_steel', 'r_retrig_scale', 'r_loop_ring'],
      hand: [
        { id: 'st_scout', atk: 220 },
        { id: 'c_shadow_follow', atk: 320 },
        { id: 'u_core_twinblade', atk: 300 },
        { id: 't_hnd_steel', atk: 200 },
        { id: 'c_veteran', atk: 340 },
        { id: 'u_hnd_hiddenking', atk: 260 }
      ],
      deploy: [0, 1, 2],
      burst: true
    },

    // 镜头 4、5、6：第 1 章前哨战，数字故意很小，用来讲规则。
    rules: {
      shots: '4 5 6',
      title: '第 1 章 · 规则演示',
      hero: 'hero_01',
      chapter: 1,
      stage: 'outpost',
      map: 'astral_ruins',
      weather: 'fireflies',
      boss: 'o_towershield',
      gold: 6,
      relics: ['r_gold_chip', 'r_vuln_mult'],
      hand: ['st_scout', 'st_blade', 'u_core_pikeman', 'st_guard', 'st_blade', 'st_drummer'],
      deploy: [0, 2, 1]
    },

    // 镜头 8 的「之前」：第 6 章留手流，派 2 人、留 4 张。「复制右侧」在最右边，暂时没东西可复制。
    before: {
      shots: '8（对比小窗）',
      title: '第 6 章 · 买秘宝之前',
      hero: 'hero_01',
      chapter: 6,
      stage: 'boss',
      map: 'crimson_shrine',
      weather: 'drizzle',
      boss: 'b_vampire',
      squadHpPct: 0.85,
      gold: 14,
      relics: ['r_wave_scale', 'r_copy_right'],
      hand: ['t_hnd_lord', 'u_core_pikeman', 'u_hnd_ambusher', 'u_hnd_hiddenking', 't_hnd_steel', 'u_hnd_bard'],
      deploy: [0, 1]
    },

    // 镜头 7：商店里买下「满手×2.4」。新秘宝排在最右，正好在「复制右侧」右边，被复制一次，等于 ×2.4×2.4。
    shop: {
      shots: '7',
      title: '第 5 章首领后 · 商店',
      hero: 'hero_01',
      chapter: 5,
      stage: 'boss',
      map: 'crimson_shrine',
      weather: 'drizzle',
      boss: 'b_cindera',
      gold: 14,
      relics: ['r_wave_scale', 'r_copy_right'],
      hand: [],
      shop: { offerRelic: 'r_hnd_mult' }
    },

    // 镜头 8 的「之后」：同一手牌、同一个 Boss，只多了一件「满手×2.4」。
    after: {
      shots: '8',
      title: '第 6 章 · 买秘宝之后',
      hero: 'hero_01',
      chapter: 6,
      stage: 'boss',
      map: 'crimson_shrine',
      weather: 'drizzle',
      boss: 'b_vampire',
      squadHpPct: 0.85,
      gold: 7,
      relics: ['r_wave_scale', 'r_copy_right', 'r_hnd_mult'],
      hand: ['t_hnd_lord', 'u_core_pikeman', 'u_hnd_ambusher', 'u_hnd_hiddenking', 't_hnd_steel', 'u_hnd_bard'],
      deploy: [0, 1]
    },

    // 镜头 9 ①：极寒，1、2 号位叠到 10 层冻结，触发「极冬新星」和雪崩术士的冻结真伤。
    frost: {
      shots: '9①',
      title: '流派 · 极寒',
      hero: 'hero_02',
      chapter: 6,
      stage: 'boss',
      map: 'frost_pine',
      weather: 'snow',
      boss: 'b_boreal',
      gold: 8,
      relics: ['r_frz_nova', 'r_frz_mult', 'r_frz_scale'],
      hand: [
        { id: 't_frz_shard', atk: 40 },
        { id: 'u_frz_queen', atk: 60 },
        { id: 'u_frz_avalanche', atk: 100 },
        { id: 'u_frz_iceguard', atk: 20 },
        { id: 'u_frz_lancer', atk: 60 },
        'u_frz_wisp'
      ],
      deploy: [0, 1, 2]
    },

    // 镜头 9 ②：剧毒，毒层数字往上跳。
    poison: {
      shots: '9②',
      title: '流派 · 剧毒',
      hero: 'hero_07',
      chapter: 6,
      stage: 'boss',
      map: 'emerald_grove',
      weather: 'mist',
      boss: 'b_cindera',
      gold: 8,
      relics: ['r_poi_mult', 'r_poi_spread', 'r_poi_keep'],
      hand: [
        { id: 't_poi_fang', atk: 30 },
        { id: 't_poi_brew', atk: 40 },
        { id: 't_poi_lord', atk: 80 },
        'u_poi_dart',
        'u_poi_apothecary',
        'st_guard'
      ],
      deploy: [0, 1, 2]
    },

    // 镜头 9 ③：燃血，残血时伤害翻倍（「背水」）。
    blood: {
      shots: '9③',
      title: '流派 · 燃血',
      hero: 'hero_05',
      chapter: 6,
      stage: 'boss',
      map: 'ember_citadel',
      weather: 'blood_embers',
      boss: 'b_vampire',
      squadHpPct: 0.18,
      gold: 8,
      relics: ['r_bld_mult', 'r_bld_bridge', 'r_bld_immortal'],
      hand: [
        { id: 't_bld_slash', atk: 60 },
        { id: 'u_bld_count', atk: 80 },
        { id: 't_bld_lord', atk: 120 },
        'u_bld_medic',
        'u_bld_berserker',
        'st_blade'
      ],
      deploy: [0, 1, 2]
    },

    // 镜头 9 ④：奇运，抛硬币翻倍。幸运四叶骰让正面率 75%，录几条挑好看的。
    dice: {
      shots: '9④',
      title: '流派 · 奇运',
      hero: 'hero_03',
      chapter: 6,
      stage: 'boss',
      map: 'abyss_sanctum',
      weather: 'meteor_shower',
      boss: 'b_manaman',
      gold: 12,
      relics: ['r_dic_mult', 'r_dic_lucky', 'r_dic_jackpot'],
      hand: [
        { id: 't_dic_coin', atk: 60 },
        { id: 'u_dic_jester', atk: 70 },
        { id: 't_dic_lord', atk: 110 },
        'u_dic_luckycat',
        'u_dic_cardsharp',
        'st_blade'
      ],
      deploy: [0, 1, 2]
    }
  };

  function relicTpl(D, id) {
    const tpl = D.RELICS.find((r) => r.id === id);
    if (!tpl) throw new Error('录制场景：未知秘宝 ' + id);
    return tpl;
  }

  function cardInstance(D, c) {
    const spec = typeof c === 'string' ? { id: c } : c;
    if (!D.ALL_HERO_MAP[spec.id]) throw new Error('录制场景：未知卡牌 ' + spec.id);
    return D.makeHeroInstance(spec.id, { bonusAtk: spec.atk || 0 });
  }

  // 开战前：改 run（秘宝、金币、强制敌人）。之后照常调 startWaveBattle(chapter, stage)。
  function prepareRun(run, scene, D) {
    run.relics = (scene.relics || []).map((id) => D.makeRelicInstance(relicTpl(D, id)));
    run.maxRelicSlots = Math.max(run.maxRelicSlots || 5, run.relics.length);
    if (typeof scene.gold === 'number') run.gold = scene.gold;
    run.ascension = 0;
    run.wave = scene.chapter;
    run.chapter = scene.chapter;
    run.stage = scene.stage;
    const n = 8;
    const seq = run.encounterSeq || {};
    for (const k of ['boss', 'outpost', 'bossAffix', 'outpostAffix']) {
      if (!Array.isArray(seq[k])) seq[k] = [];
      while (seq[k].length < n) seq[k].push(k.endsWith('Affix') ? [] : null);
    }
    const i = scene.chapter - 1;
    if (scene.boss) {
      if (scene.stage === 'outpost') seq.outpost[i] = scene.boss;
      else seq.boss[i] = scene.boss;
    }
    seq.bossAffix[i] = [];
    seq.outpostAffix[i] = [];
    run.encounterSeq = seq;
    run.squadHp = undefined; // 让 startWaveBattle 按满血初始化，applyBattle 再按比例改
  }

  // 开战后（beginRound 已经抽过牌）：换成场景的手牌，摆 Boss 血量和小队血量。
  function applyBattle(b, run, scene, D) {
    b.hand = (scene.hand || []).map((c) => cardInstance(D, c));
    b.slots = [null, null, null];
    b.slot3Locked = false;
    b.disarmedUid = null;
    if (typeof scene.bossHpPct === 'number') b.bossHp = Math.max(1, Math.round(b.bossMaxHp * scene.bossHpPct));
    if (typeof scene.squadHpPct === 'number') {
      b.squadHp = Math.max(1, Math.round(b.squadMaxHp * scene.squadHpPct));
      run.squadHp = b.squadHp;
    }
    if (typeof scene.gold === 'number') b.gold = scene.gold;
    return b.hand;
  }

  // 按 deploy 放进出战位（Node 核算用；浏览器里逐张演出）
  function deployAll(b, scene) {
    (scene.deploy || []).forEach((handIdx, slot) => {
      if (b.hand[handIdx]) b.slots[slot] = b.hand[handIdx];
    });
  }

  window.MT.REC = { SCENES, prepareRun, applyBattle, deployAll };
})();
