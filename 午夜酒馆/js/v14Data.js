// v14.0 Midnight Tavern: Live-Gear Heroes x 7-Phase Event Bus x 51-Card Pool
// Naming: [Theme] [Tier C/B/A/S/SSS] · [Core Function] — zero cringe idioms, instant clarity!
// Incorporates all GPT v14 Logic Fixes + Deep Single-Card Permanent Scaling.
(function () {
  window.MT = window.MT || {};

  const THEMES = {
    core:    { id: 'core',    name: '通用', short: '通用', color: '#ffd966', bg: '#3c2f16', desc: '全流派可用的战力、再动、易伤、空位与金币加成' },
    discard: { id: 'discard', name: '换牌', short: '换牌', color: '#6be5ff', bg: '#153447', desc: '通过换牌弃牌触发飞刀、加攻与追打' },
    poison:  { id: 'poison',  name: '剧毒', short: '剧毒', color: '#7ef28a', bg: '#163b22', desc: '叠加剧毒，回合末无视护盾造成毒伤，也能提前引爆' },
    frost:   { id: 'frost',   name: '极寒', short: '极寒', color: '#9cf4ff', bg: '#11344a', desc: '冰霜降低敌人伤害。冰冻持续到我方下一手结束，只跳过当回合尚未执行的敌方行动。' },
    hand:    { id: 'hand',    name: '留手', short: '留手', color: '#f0b85b', bg: '#3d2c12', desc: '留在手牌里即可全队增伤、成长与场下追打' },
    summon:  { id: 'summon',  name: '献祭', short: '献祭', color: '#e288ff', bg: '#361547', desc: '吞噬队友继承战力，利用退场效果召唤剑灵、强化全队' },
    blood:   { id: 'blood',   name: '燃血', short: '燃血', color: '#ff5c72', bg: '#4a1220', desc: '扣血换高倍率伤害、残血再动与锁血反杀' },
    dice:    { id: 'dice',    name: '奇运', short: '奇运', color: '#ffe066', bg: '#453512', desc: '抛币、掷骰和掷运势都能积攒厄运，厄运满后下次判定必中' }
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
  const RNG = window.MT.V14_RNG;

  // 防御层（docs/设计-核心循环v2.md 第 7 节）：每个单位印一个守值，100 以内的小数。
  // 没有单独填写时按攻击和稀有度给默认值：攻低的辅助卡守值高，攻高的输出卡守值低。
  const DEF_TIER_BONUS = { C: 0, B: 0, A: 1, S: 2, SSS: 2 };
  // 公式参数在 RHYTHM（defBase / defSlope / defMin / defMax），运行时读取，方便模拟器调参
  function defaultDef(u) {
    if (u.isCurse || u.kind === 'curse') return 0;
    const R = RHYTHM;
    const atk = Number(u.atk) || 0;
    const v = Math.round(R.defBase + (45 - atk) * R.defSlope + (DEF_TIER_BONUS[u.tier] || 0));
    return Math.max(R.defMin, Math.min(R.defMax, v));
  }
  function finishUnitTpl(u) {
    const t = { ...u };
    if (!(typeof t.def === 'number' && t.def >= 0)) delete t.def; // 没填守值：用公式（unitDefOf 运行时计算）
    t.ui = FXR ? FXR.deriveUi(t) : {};
    return t;
  }

  const STARTER_TEMPLATES = {};
  const TOKEN_TEMPLATES = {};
  const SHOP_HEROES = [];
  for (const u of CONTENT.units) {
    if (u.enabled === false) continue;
    const t = finishUnitTpl(u);
    if (u.kind === 'starter') STARTER_TEMPLATES[t.id] = t;
    else if (u.kind === 'token') TOKEN_TEMPLATES[t.id] = t; // 衍生卡（临时祭品、影子牌等）：不进商店
    else SHOP_HEROES.push(t);
  }

  const ALL_HERO_MAP = {};
  Object.values(STARTER_TEMPLATES).forEach((h) => { ALL_HERO_MAP[h.id] = h; });
  Object.values(TOKEN_TEMPLATES).forEach((h) => { ALL_HERO_MAP[h.id] = h; });
  SHOP_HEROES.forEach((h) => { ALL_HERO_MAP[h.id] = h; });

  const RELICS = CONTENT.relics.filter((r) => r.enabled !== false).map((r) => {
    const init = r.init || {};
    return { ...r, initState: () => ({ ...init }) };
  });

  if (FXR) {
    FXR.register(Object.values(ALL_HERO_MAP));
    FXR.register(RELICS);
  }

  // === v25.0 铭文系统：8 兵纹（进攻词缀）+ 8 魂印（机制灵魂）+ 8 秘卷（牌组手术） ===
  const INSCRIPTION_SLOTS = {
    weapon: { id: 'weapon', name: '兵纹', short: '兵纹', color: '#79d2ff', bg: '#142a3e', hint: '刻入【兵纹槽】（每名队员限 1 枚，新刻覆盖旧兵纹）' },
    soul:   { id: 'soul',   name: '魂印', short: '魂印', color: '#ff7b8b', bg: '#381622', hint: '刻入【魂印槽】（每名队员限 1 枚，新刻覆盖旧魂印）' },
    scroll: { id: 'scroll', name: '秘卷', short: '秘卷', color: '#ffd966', bg: '#362812', hint: '即刻生效的牌组秘术，不占队员铭文槽' }
  };

  const INSCRIPTION_TIER_WEIGHTS = (RNG && RNG.PROFILES && RNG.PROFILES.inscriptionNormal) || { B: 36, A: 40, S: 18, SSS: 6 };
  const INSCRIPTION_BIG_FIRST_WEIGHTS = (RNG && RNG.PROFILES && RNG.PROFILES.inscriptionBigFirst) || { S: 75, SSS: 25 };

  const INSCRIPTIONS = [
    // ── 一、兵纹槽（8 种：改变出手数值与附加属性）──
    { id: 'w_hone',   slot: 'weapon', tier: 'B',   short: '磨锋纹', chip: '磨锋+40攻', name: '兵纹 B · 磨锋纹',   color: '#ffd966', shade: '#b87d14', needsHero: true,
      desc: '刻入兵纹槽：仅刻在队员身上生效。携带期间攻击 +40，覆盖后移除加成。' },
    { id: 'w_iron',   slot: 'weapon', tier: 'A',   short: '铁壁纹', chip: '铁壁+36盾', name: '兵纹 A · 铁壁纹',   color: '#78b7ff', shade: '#2c68b8', needsHero: true,
      desc: '刻入兵纹槽：每次出手额外获得 +36 护盾。' },
    { id: 'w_vuln',   slot: 'weapon', tier: 'A',   short: '破绽纹', chip: '破绽易伤',  name: '兵纹 A · 破绽纹',   color: '#ff85c0', shade: '#ad2b6b', needsHero: true,
      desc: '刻入兵纹槽：命中时 Boss 没有易伤就挂上易伤；Boss 已经易伤时，本次 +60%。' },
    { id: 'w_lucky',  slot: 'weapon', tier: 'A',   short: '幸运纹', chip: '幸运+80%',  name: '兵纹 A · 幸运纹',   color: '#ffe066', shade: '#c48a12', needsHero: true,
      desc: '刻入兵纹槽：每次出手判定一次（计入奇运）：正面本次 +80%。' },
    { id: 'w_poison', slot: 'weapon', tier: 'A',   short: '淬毒纹', chip: '淬毒+7毒',  name: '兵纹 A · 淬毒纹',   color: '#7ef28a', shade: '#1f8f3c', needsHero: true,
      desc: '刻入兵纹槽：每次出手给敌人挂 +7 层【剧毒】。' },
    { id: 'w_frost',  slot: 'weapon', tier: 'A',   short: '凝霜纹', chip: '凝霜+3冰',  name: '兵纹 A · 凝霜纹',   color: '#9cf4ff', shade: '#2998b8', needsHero: true,
      desc: '刻入兵纹槽：每次出手给敌人叠 +3 层【冰霜】。' },
    { id: 'w_glass',  slot: 'weapon', tier: 'S',   short: '玻璃刃', chip: '玻璃刃×2.5',  name: '兵纹 S · 玻璃刃',   color: '#7be8ff', shade: '#2c92c9', needsHero: true,
      desc: '刻入兵纹槽：伤害 ×2.5。刻在队员身上时，手末退场，下次洗牌归队。刻在阵位上只增伤。' },
    { legacy: true, id: 'w_volley', slot: 'weapon', tier: 'S',   short: '援护纹', chip: '留手援护',  name: '兵纹 S · 援护纹',   color: '#ffb84d', shade: '#b85c14', needsHero: true,
      desc: '（旧版，已移到魂印「援护印」）回合末若留在手牌区，自动从场下对敌造成 120% 攻击力的直伤。' },

    { id: 'w_blood',  slot: 'weapon', tier: 'A',   short: '血刃纹', chip: '扣血+50%',  name: '兵纹 A · 血刃纹',   color: '#ff6b7a', shade: '#9e1f30', needsHero: true,
      desc: '刻入兵纹槽：出手时小队扣 6 血，至少留 1 血，本次伤害 +50%。只触发「掉血」，不触发「自扣血」。' },
    { id: 'w_solar',  slot: 'weapon', tier: 'SSS', short: '曜金刃', chip: '出手强化',  name: '兵纹 SSS · 曜金刃', color: '#ffe066', shade: '#c97a10', needsHero: true,
      desc: '刻入兵纹槽：自身出手或命中时，技能提供的加攻、增伤、额外伤害和毒爆数值翻倍。伤害倍率只翻倍超出 1 的部分。' },

    // ── 二、魂印槽（8 种：改变行动机制、经济与跨回合成长）──
    { id: 's_vanguard', slot: 'soul', tier: 'B',   short: '先锋印', chip: '先锋号令',  name: '魂印 B · 先锋印',   color: '#79d2ff', shade: '#256ba8', needsHero: true,
      desc: '刻入魂印槽：在 1 号位首次出手时，给 2 号位、3 号位本回合临时 +25 攻击。' },
    { legacy: true, id: 's_bounty',   slot: 'soul', tier: 'A',   short: '赏金印', chip: '赏金+1G',   name: '魂印 A · 赏金印',   color: '#ffd966', shade: '#b87a14', needsHero: true,
      desc: '（已移出：按事件产金不符合经济层规则）出手时额外获得 +1G。' },
    { id: 's_tactic',   slot: 'soul', tier: 'A',   short: '弃策印', chip: '弃置本场+10',  name: '魂印 A · 弃策印',   color: '#6be5ff', shade: '#1f7ba6', needsHero: true,
      desc: '刻入魂印槽：仅刻在队员身上生效。换掉该队员时，本场全队 +10 攻。' },
    { id: 's_temper',   slot: 'soul', tier: 'A',   short: '蓄锐印', chip: '留手+12攻',  name: '魂印 A · 蓄锐印',   color: '#7ef28a', shade: '#23853b', needsHero: true,
      desc: '刻入魂印槽：仅刻在队员身上生效。手末仍在手中时，自身永久 +12 攻，每回合限 1 次。' },
    { id: 's_frenzy',   slot: 'soul', tier: 'S',   short: '战狂印', chip: '命中+8攻',  name: '魂印 S · 战狂印',   color: '#ff785a', shade: '#ad2b18', needsHero: true,
      desc: '刻入魂印槽：每次出手命中后，自身永久 +8 攻击（多段/再动独立叠加）。' },
    { id: 's_double',   slot: 'soul', tier: 'S',   short: '双连印', chip: '双连印',    name: '魂印 S · 双连印',   color: '#ff5c72', shade: '#a81c35', needsHero: true,
      desc: '刻入魂印槽：仅刻在队员身上生效。每次上阵多行动 1 次。' },
    { legacy: true, id: 's_solar',    slot: 'soul', tier: 'SSS', short: '曜金印', chip: '曜金×2',  name: '魂印 SSS · 曜金印', color: '#ffe066', shade: '#c97a10', needsHero: true,
      desc: '（旧版，已移到兵纹「曜金刃」）伤害 ×2.0。' },
    { id: 's_phantom',  slot: 'soul', tier: 'SSS', short: '残影印', chip: '三次残影',  name: '魂印 SSS · 残影印', color: '#d58cff', shade: '#6f28ab', needsHero: true,
      desc: '刻入魂印槽：仅刻在队员身上生效。每场前 3 次上阵后，下回合各获得 1 张临时【残影】，复制攻击和兵纹，无魂印。' },

    { id: 's_volley',   slot: 'soul', tier: 'S',   short: '援护印', chip: '留手援护',  name: '魂印 S · 援护印',   color: '#ffb84d', shade: '#b85c14', needsHero: true,
      desc: '刻入魂印槽：仅刻在队员身上生效。留在手中时，手末造成攻击力 120% 的独立直伤，每回合 1 次，不计为出手。' },
    { id: 's_exit',     slot: 'soul', tier: 'A',   short: '退场印', chip: '退场全队+20',  name: '魂印 A · 退场印',   color: '#e288ff', shade: '#7a2fa8', needsHero: true,
      desc: '刻入魂印槽：仅刻在队员身上生效。该队员退场时，全队本场 +20 攻。' },
    { id: 's_resonance', slot: 'soul', tier: 'S',  short: '共鸣印', chip: '被动×2',   name: '魂印 S · 共鸣印',   color: '#9fe7c8', shade: '#2f8f6b', needsHero: true,
      desc: '刻入魂印槽：可强化的被动效果生效 2 次，每回合次数上限也翻倍。刻在阵位上时，可与队员自身的其他魂印同时生效。' },

    // ── 三、秘卷（8 种：一次性即时牌组手术，不占槽位）──
    { id: 'sc_banish',  slot: 'scroll', tier: 'B',   short: '驱逐卷', chip: '驱逐1人',   name: '秘卷 B · 驱逐卷',   color: '#ffb84d', shade: '#9e5414', needsHero: true, minRoster: 8,
      desc: '一次性秘卷：永久移除 1 名队员（牌组至少保留 8 人）。' },
    { id: 'sc_drill',   slot: 'scroll', tier: 'B',   short: '操练卷', chip: '操练+20攻', name: '秘卷 B · 操练卷',   color: '#79d2ff', shade: '#24669e', needsHero: true,
      desc: '一次性秘卷：任选 1~2 名不同队员，使其各自永久 +20 攻击。' },
    { id: 'sc_convert', slot: 'scroll', tier: 'A',   short: '转职卷', chip: '定向转职',  name: '秘卷 A · 转职卷',   color: '#c98bff', shade: '#692ca3', needsHero: true,
      desc: '一次性秘卷：指定本局 1 个激活流派，将 1 名其他流派队员转职为该流派同品阶随机队员（C 阶转为 B 阶，保留永久攻击成长与双槽铭文）。' },
    { id: 'sc_rubbing', slot: 'scroll', tier: 'A',   short: '拓印卷', chip: '拓印词条',  name: '秘卷 A · 拓印卷',   color: '#6be5ff', shade: '#1e789c', needsHero: true,
      desc: '一次性秘卷：将 1 名队员已有的兵纹/魂印拓印到另 1 名队员对应的空槽中。' },
    { id: 'sc_fuse',    slot: 'scroll', tier: 'A',   short: '熔铸卷', chip: '同名合成',  name: '秘卷 A · 熔铸卷',   color: '#ff9a5c', shade: '#a3441a', needsHero: true, minRoster: 9,
      desc: '一次性秘卷：合并两名同名队员，攻击相加，品阶升一档，传说仍为传说。只补齐所选队员的空槽，同槽冲突时另一枚铭文消失。至少保留 8 人。' },
    { legacy: true, id: 'sc_dismiss', slot: 'scroll', tier: 'S',   short: '遣散卷', chip: '遣散换金',  name: '秘卷 S · 遣散卷',   color: '#ffd966', shade: '#a86b12', needsHero: true, minRoster: 8,
      desc: '（已移出：删卡和驱逐卷重复，产金归经济层）移除最多 2 名队员（至少保留 8 人），每移除 1 人 +4G。' },
    { id: 'sc_inherit', slot: 'scroll', tier: 'S',   short: '传功卷', chip: '传功继承',  name: '秘卷 S · 传功卷',   color: '#7ef28a', shade: '#1f7d35', needsHero: true, minRoster: 8,
      desc: '一次性秘卷：销毁 1 名队员，将其当前攻击力全部永久加给另 1 名队员。' },
    { id: 'sc_mirror',  slot: 'scroll', tier: 'S',   short: '镜像卷', chip: '镜像克隆',  name: '秘卷 S · 镜像卷', color: '#ff7ce6', shade: '#a3248a', needsHero: true,
      desc: '一次性秘卷：复制 1 名队员加入牌组。保留流派，攻击为当前攻击（含磨锋纹加成）+20。复制体无铭文，初始队员从 1 级开始。' },
    { id: 'sc_promote', slot: 'scroll', tier: 'SSS', short: '晋升卷', chip: '随机晋升',  name: '秘卷 SSS · 晋升卷', color: '#ff6b8b', shade: '#a81e42', needsHero: true,
      desc: '一次性秘卷：随机更换 1 名队员，优先同流派。基础升至稀有，普通或稀有升至传说，部分传说可换成其他传说。保留永久攻击成长与双槽铭文。' }
  ];

  // 铭文数值（docs/设计-铭文重写.md）；引擎、战斗界面、商店界面、模拟器都读这里
  const INS_NUM = {
    honeAtk: 40,          // 磨锋纹 基础攻击（原 25）
    ironShield: 36,       // 铁壁纹 每次出手护盾（原 24）
    vulnMult: 1.6,        // （旧）破绽纹倍率，体系重做后改为 vulnPct
    vulnPct: 0.6,         // 破绽纹 敌已易伤时本次 +60%（规则 4：小乘法改加法）
    luckyPct: 0.8,        // 幸运纹 判定正面本次 +80%
    bloodCost: 6,         // 血刃纹 扣血
    bloodPct: 0.5,        // 血刃纹 本次 +50%
    exitAtk: 20,          // 退场印 全队本场加攻
    poison: 7,            // 淬毒纹 每次出手挂毒（原 4）
    frost: 3,             // 凝霜纹 每次出手叠冰（原 2）
    glassMult: 2.5,       // 玻璃刃 伤害倍率（原 2.0）
    volleyPct: 1.2,       // 援护纹 场下直伤 = 攻击 ×（原 0.8）
    vanguardAtk: 25,      // 先锋印 2/3 号位本回合加攻（原 16）
    temperAtk: 12,        // 蓄锐印 留手永久加攻（原 8）
    frenzyAtk: 8,         // 战狂印 每次命中永久加攻（原 5）
    solarMult: 2.0,       // 曜金印 伤害倍率（原 1.8）
    phantomPerBattle: 3,  // 残影印 每场最多生成残影次数（原 1：仅首次上阵）
    drillAtk: 20,         // 操练卷 每人永久加攻（原 15）
    inheritPct: 1.0,      // 传功卷 传出攻击比例（原 0.6）
    mirrorBonusAtk: 20    // 镜像卷 克隆体额外永久加攻（原 0；档位 SSS→S）
  };

  const INSCRIPTION_MAP = {};
  INSCRIPTIONS.forEach((ins) => { INSCRIPTION_MAP[ins.id] = ins; });
  // Legacy ID aliases so old logs or tests never crash if referenced
  const LEGACY_INSCRIPTION_ALIAS = {
    m_red_seal: 's_double',
    m_glass: 'w_glass',
    m_greed: 's_bounty',
    m_iron: 'w_iron',
    m_clone: 'sc_mirror',
    m_banish: 'sc_banish'
  };
  function getInscription(id) {
    if (!id) return null;
    return INSCRIPTION_MAP[id] || INSCRIPTION_MAP[LEGACY_INSCRIPTION_ALIAS[id]] || null;
  }

  // === 4 Slot Upgrades (Rare left-shelf goods; each appearance rolls a random stackable slot mod) ===
  // 桥面坐标按出手顺序索引，1 号位在靠近 Boss 的右端。手牌、秘宝栏沿用各自的顺序。
  const SLOT_X = Object.freeze([585, 405, 225]);
  const SLOT_UPGRADES = [
    { id: 'slot1', name: '1号位', cost: 5, color: '#78b7ff', short: '站位随机强化',
      desc: '为 1 号位永久叠加 1 条随机站位强化词条（每回合稳定生效）。' },
    { id: 'slot2', name: '2号位', cost: 5, color: '#ffd966', short: '站位随机强化',
      desc: '为 2 号位永久叠加 1 条随机站位强化词条（每回合稳定生效）。' },
    { id: 'slot3', name: '3号位', cost: 5, color: '#ff7b6b', short: '站位随机强化',
      desc: '为 3 号位永久叠加 1 条随机站位强化词条（每回合稳定生效）。' },
    { id: 'hand',  name: '手牌区', cost: 5, color: '#7ef28a', short: '手牌区随机强化',
      desc: '为手牌区永久叠加 1 条随机留手强化词条（每回合末稳定生效）。' }
  ];

  // Random effect pool for combat slots (slot1/2/3) & hand zone (hand)
  const SLOT_MODS = [
    // Combat slot mods
    { id: 'sm_atk',    scope: 'combat', theme: 'attack', name: '猛攻', color: '#ffb84d', short: '出手 +24 攻',
      desc: '该站位每次出手额外 +24 攻击。', fx: { atk: 24 } },
    { id: 'sm_mult',   scope: 'combat', theme: 'attack', name: '破军', color: '#ff8a4c', short: '出手 +0.22× 伤',
      desc: '该站位每次出手伤害倍率 +0.22×。', fx: { mult: 0.22 } },
    { id: 'sm_shield', scope: 'combat', theme: 'shield', name: '铁壁', color: '#78b7ff', short: '出手 +20 盾',
      desc: '该站位每次出手获得 +20 护盾。', fx: { shield: 20 } },
    { id: 'sm_poison', scope: 'combat', theme: 'poison', name: '淬毒', color: '#7ef28a', short: '出手 +4 毒',
      desc: '该站位每次出手对敌人叠加 +4 层【剧毒】。', fx: { poison: 4 } },
    { id: 'sm_frost',  scope: 'combat', theme: 'frost',  name: '凝霜', color: '#9cf4ff', short: '出手 +3 冰',
      desc: '该站位每次出手对敌人叠加 +3 层【冰霜】。', fx: { frost: 3 } },
    { id: 'sm_knife',  scope: 'combat', theme: 'attack', name: '飞刀', color: '#ffb84d', short: '出手 +2 飞刀',
      desc: '该站位每次出手额外射出 +2 枚飞刀。', fx: { knife: 2 } },
    { id: 'sm_rally',  scope: 'combat', theme: 'attack', slots: ['slot1', 'slot2'], name: '号令', color: '#ffd966', short: '后续位 +16 攻',
      desc: '该站位出手时，使后方出战位本回合临时 +16 攻击。', fx: { rally: 16 } },
    { id: 'sm_blood',  scope: 'combat', theme: 'blood',  slots: ['slot3'], name: '血怒', color: '#ff5c72', short: '扣5血 +45% 伤',
      desc: '该阵位出手时小队扣 5 血，至少留 1 血，本次伤害 +45%。只触发「掉血」，不触发「自扣血」。', fx: { bloodCost: 5, bloodPct: 0.45 } },
    // Hand zone mods
    { id: 'hm_atk',    scope: 'hand',   theme: 'attack', name: '磨锋', color: '#ffb84d', short: '留手 +6 攻',
      desc: '回合末留在手牌区的队员永久 +6 攻击。', fx: { handAtk: 6 } },
    { id: 'hm_shield', scope: 'hand',   theme: 'shield', name: '备甲', color: '#78b7ff', short: '每留 +8 盾',
      desc: '回合末每留在手牌区 1 张牌，获得 +8 护盾。', fx: { handShield: 8 } },
    { id: 'hm_poison', scope: 'hand',   theme: 'poison', name: '蓄毒', color: '#7ef28a', short: '每留 +3 毒',
      desc: '回合末每留在手牌区 1 张牌，对敌人叠加 +3 层【剧毒】。', fx: { handPoison: 3 } },
    { id: 'hm_knife',  scope: 'hand',   theme: 'attack', name: '暗刃', color: '#ffb84d', short: '每留 +1 飞刀',
      desc: '回合末每留在手牌区 1 张牌，射出 +1 枚飞刀。', fx: { handKnife: 1 } }
  ];
  const SLOT_MOD_MAP = Object.fromEntries(SLOT_MODS.map((m) => [m.id, m]));

  // Rich pool of permanent stackable Unit Card Upgrades (80% share — exclusively inside 强化包)
  const UNIT_UPGRADES = [
    { id: 'uu_atk',    tier: 'B', name: '百炼锋刃', color: '#ffd966', glyph: '⚔', short: '永久 +38 攻',
      desc: '选定 1 名队员：基础攻击永久 +38（可无限叠加，不占铭文槽）。', fx: { atk: 38 } },
    { id: 'uu_shield', tier: 'A', name: '重甲淬炼', color: '#78b7ff', glyph: '🛡', short: '出手 +32 盾',
      desc: '选定 1 名队员：每次出手额外获得 +32 护盾（可叠加）。', fx: { shield: 32 } },
    { id: 'uu_mult',   tier: 'A', name: '破甲重击', color: '#ff7b6b', glyph: '💥', short: '出手 +0.35× 伤',
      desc: '选定 1 名队员：每次出手伤害倍率 +0.35×（可叠加）。', fx: { mult: 0.35 } },
    { id: 'uu_poison', tier: 'A', name: '剧毒涂装', color: '#7ef28a', glyph: '☠', short: '出手 +7 毒',
      desc: '选定 1 名队员：每次出手对敌人叠加 +7 层【剧毒】（可叠加）。', fx: { poison: 7 } },
    { id: 'uu_frost',  tier: 'A', name: '寒霜附魔', color: '#9cf4ff', glyph: '❄', short: '出手 +4 冰',
      desc: '选定 1 名队员：每次出手对敌人叠加 +4 层【冰霜】（可叠加）。', fx: { frost: 4 } },
    { id: 'uu_knife',  tier: 'A', name: '袖箭暗器', color: '#ffb84d', glyph: '🗡', short: '出手 +3 飞刀',
      desc: '选定 1 名队员：每次出手额外射出 +3 枚飞刀（可叠加）。', fx: { knife: 3 } },
    { id: 'uu_blood',  tier: 'S', name: '血祭狂怒', color: '#ff5c72', glyph: '🩸', short: '扣5血 +65% 伤',
      desc: '选定 1 名队员：每次出手小队扣 5 HP，本次伤害 +65%（可叠加）。', fx: { bloodCost: 5, bloodPct: 0.65 } },
    { id: 'uu_hand',   tier: 'A', name: '潜龙蓄势', color: '#6be5ff', glyph: '✦', short: '留手自身 +14 攻',
      desc: '选定 1 名队员：回合末留在手牌时，自身基础攻击永久 +14（可叠加）。', fx: { handSelfAtk: 14 } }
  ];
  const UNIT_UPGRADE_MAP = Object.fromEntries(UNIT_UPGRADES.map((u) => [u.id, u]));

  function rollSlotMod(slotId) {
    const isHand = slotId === 'hand';
    const pool = SLOT_MODS.filter((m) => (isHand ? m.scope === 'hand' : m.scope === 'combat' && (!m.slots || m.slots.includes(slotId))));
    return RNG.pickOne(pool) || SLOT_MODS[0];
  }

  function getSlotModById(modId) {
    return SLOT_MOD_MAP[modId] || null;
  }

  function getUnitUpgradeById(id) {
    return UNIT_UPGRADE_MAP[id] || null;
  }

  function aggregateSlotMods(slotMods, slotKey, fallbackLv = 1) {
    const out = { atk: 0, mult: 0, shield: 0, poison: 0, frost: 0, knife: 0, rally: 0, bloodCost: 0, bloodPct: 0, handAtk: 0, handShield: 0, handPoison: 0, handKnife: 0 };
    const list = slotMods && Array.isArray(slotMods[slotKey]) ? slotMods[slotKey] : null;
    if (list && list.length > 0) {
      for (const id of list) {
        const m = SLOT_MOD_MAP[id];
        if (!m || !m.fx) continue;
        for (const [k, v] of Object.entries(m.fx)) out[k] = (out[k] || 0) + v;
      }
      return out;
    }
    // Backward compatibility for legacy saves with only slotLevels
    const upg = Math.max(0, (fallbackLv || 1) - 1);
    if (upg > 0) {
      if (slotKey === 'slot1') { out.atk += upg * 15; out.shield += upg * 12; }
      else if (slotKey === 'slot2') { out.atk += upg * 28; }
      else if (slotKey === 'slot3') { out.mult += upg * 0.25; }
      else if (slotKey === 'hand') { out.handAtk += upg * 6; }
    }
    return out;
  }

  function formatSlotModsSummary(slotMods, slotKey, fallbackLv = 1) {
    const a = aggregateSlotMods(slotMods, slotKey, fallbackLv);
    const parts = [];
    if (a.atk > 0) parts.push(`+${a.atk}攻`);
    if (a.mult > 0) parts.push(`+${Number(a.mult.toFixed(2))}×伤`);
    if (a.shield > 0) parts.push(`+${a.shield}盾`);
    if (a.poison > 0) parts.push(`+${a.poison}毒`);
    if (a.frost > 0) parts.push(`+${a.frost}冰`);
    if (a.knife > 0) parts.push(`+${a.knife}飞刀`);
    if (a.rally > 0) parts.push(`后续+${a.rally}攻`);
    if (a.bloodPct > 0) parts.push(`扣${a.bloodCost}血+${Math.round(a.bloodPct * 100)}%`);
    if (a.handAtk > 0) parts.push(`留手+${a.handAtk}攻`);
    if (a.handShield > 0) parts.push(`每留+${a.handShield}盾`);
    if (a.handPoison > 0) parts.push(`每留+${a.handPoison}毒`);
    if (a.handKnife > 0) parts.push(`每留+${a.handKnife}飞刀`);
    return parts.join(' · ');
  }

  function applyUnitUpgradeToHero(hero, modId) {
    const m = UNIT_UPGRADE_MAP[modId];
    if (!hero || !m) return false;
    hero.unitMods = Array.isArray(hero.unitMods) ? hero.unitMods : [];
    hero.unitMods.push(modId);
    if (m.fx && m.fx.atk) {
      hero.atk = (hero.atk || 0) + m.fx.atk;
    }
    return true;
  }

  function aggregateHeroUnitMods(hero) {
    const out = { shield: 0, mult: 0, poison: 0, frost: 0, knife: 0, bloodCost: 0, bloodPct: 0, handSelfAtk: 0, atkCount: 0 };
    const list = hero && Array.isArray(hero.unitMods) ? hero.unitMods : [];
    for (const id of list) {
      const m = UNIT_UPGRADE_MAP[id];
      if (!m || !m.fx) continue;
      if (m.fx.atk) out.atkCount += 1;
      for (const [k, v] of Object.entries(m.fx)) {
        if (k !== 'atk') out[k] = (out[k] || 0) + v;
      }
    }
    return out;
  }

  function formatHeroUnitMods(hero) {
    const list = hero && Array.isArray(hero.unitMods) ? hero.unitMods : [];
    if (!list.length) return '';
    const a = aggregateHeroUnitMods(hero);
    const parts = [];
    if (a.atkCount > 0) parts.push(`强化+${a.atkCount * 38}攻`);
    if (a.shield > 0) parts.push(`+${a.shield}盾`);
    if (a.mult > 0) parts.push(`+${Number(a.mult.toFixed(2))}×伤`);
    if (a.poison > 0) parts.push(`+${a.poison}毒`);
    if (a.frost > 0) parts.push(`+${a.frost}冰`);
    if (a.knife > 0) parts.push(`+${a.knife}飞刀`);
    if (a.bloodPct > 0) parts.push(`扣${a.bloodCost}血+${Math.round(a.bloodPct * 100)}%`);
    if (a.handSelfAtk > 0) parts.push(`留手+${a.handSelfAtk}攻`);
    return parts.join(' · ');
  }

  function getSlotUpgradeCost(slotId, currentLv = 1) {
    const u = SLOT_UPGRADES.find((x) => x.id === slotId);
    const base = u ? u.cost : 5;
    return base + Math.max(0, (currentLv || 1) - 1);
  }

  // === 5 Shop Booster Packs (random 2 per shop, chapter-weighted) ===
  const PACKS = [
    {
      id: 'pack_hero', kind: 'hero', size: 'normal', name: '普通招募包', subtitle: '4选1 招募队员', cost: 4, count: 4,
      icon: 'icon-c73309688fafee8ff6bcb5cd', accent: '#6be5ff', glow: '#369cff', burstVfx: 'fx_f6_winterswake',
      desc: '4 选 1 招募队员加入牌组（概率自带随机兵纹或魂印）。'
    },
    {
      id: 'pack_hero_deluxe', kind: 'hero', size: 'big', name: '精选招募包', subtitle: '6选1 招募队员', cost: 6, count: 6,
      icon: 'icon-c73309688fafee8ff6bcb5cd', accent: '#ffd966', glow: '#ff9c36', burstVfx: 'fx_f6_winterswake',
      desc: '6 选 1 招募队员加入牌组（更多选项，更易凑齐核心）。'
    },
    {
      id: 'pack_inscription', kind: 'inscription', size: 'normal', name: '普通铭文匣', subtitle: '3选1 强化铭文', cost: 4, count: 3,
      icon: 'icon-0d75e9fcb8c79b6b313ec227', accent: '#df7dff', glow: '#a93dff', burstVfx: 'fx_f4_shadownova',
      desc: '3 选 1 铭文强化小队：为队员刻录【兵纹】、【魂印】或施展【秘卷】。'
    },
    {
      id: 'pack_inscription_big', kind: 'inscription', size: 'big', name: '大铭文匣', subtitle: '4选1 保底高阶', cost: 6, count: 4,
      icon: 'icon-0d75e9fcb8c79b6b313ec227', accent: '#ff9ee8', glow: '#c84dff', burstVfx: 'fx_f4_shadownova',
      desc: '4 选 1 铭文强化小队（首格保底 S / SSS 阶）：涵盖全系兵纹、魂印与秘卷。'
    },
    {
      id: 'pack_upgrade', kind: 'upgrade', size: 'normal', name: '强化包', subtitle: '3选1 队员强化', cost: 4, count: 3,
      icon: 'icon-466a5b65794d8ccb2a0b2c48', accent: '#7ef28a', glow: '#38c76a', burstVfx: 'fx_f6_winterswake',
      desc: '从随机 3 个队员强化中 3 选 1，选定 1 名队员永久强化（可叠加，不占铭文槽）。'
    }
  ];

  function interestOf(gold, hero, ledger) {
    const cap = (hero.maxInterest || 5) + (ledger ? 2 : 0);
    return { cap, amount: Math.min(cap, Math.floor(gold / 5)) };
  }

  // 首领结算时 wave 已递增，商店归刚结束的章节。
  function shopChapter(run) {
    return run.wave - (run.lastClearedStage === 'boss' ? 1 : 0);
  }

  function earlyRecruitRefund(run, paidCost, tier) {
    // 旧局没有资格标记，继续原规则。
    if (run?.earlyRecruitAvailable !== true || run.isTutorial || run.endless ||
        !(paidCost >= 4) || tier !== 'B') return 0;
    const chapter = shopChapter(run);
    return chapter === 1 || chapter === 2 ? 2 : 0;
  }

  function recruitPackHero(run, unit, paidCost) {
    const refund = earlyRecruitRefund(run, paidCost, unit.tier);
    run.roster.push(unit);
    if (refund) {
      run.earlyRecruitAvailable = false;
      run.gold += refund;
    }
    return refund;
  }

  // 前期招募为主，后期增加铭文。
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
    const pickOnePack = (excludeKinds = null) => {
      const filtered = excludeKinds
        ? entries.filter((e) => {
          const pk = PACKS.find((p) => p.id === e.id);
          return pk && !excludeKinds.has(pk.kind);
        })
        : entries;
      const pool = filtered.length > 0 ? filtered : entries;
      const hit = RNG.pickWeighted(pool, 'w', 1)[0];
      return (hit || pool[0]).id;
    };
    const res = [];
    const seenKinds = new Set();
    const pushId = (id) => {
      res.push(id);
      const pk = PACKS.find((p) => p.id === id);
      if (pk) seenKinds.add(pk.kind);
    };
    if (guaranteeRecruit) {
      pushId(RNG.chance(0.8) ? 'pack_hero' : 'pack_hero_deluxe');
    } else {
      pushId(pickOnePack());
    }
    // 2nd pack favors a different kind (e.g. upgrade or inscription), 3rd pack rolls freely with mild variety
    pushId(pickOnePack(seenKinds));
    pushId(RNG.chance(0.65) ? pickOnePack(seenKinds) : pickOnePack());
    return res;
  }

  // === 5 Tavern Contracts (Balatro Vouchers — Boss-shop only, max 1 purchase per run) ===
  const CONTRACTS = [
    { id: 'c_extra_shelf',      name: '扩充货架',   cost: 9,  color: '#ffd966', icon: './assets/icons/contract_extra_shelf.png',
      short: '商品格 +1',     desc: '每家商店的货架商品格永久 +1（3 格 → 4 格），本局立即生效。' },
    { id: 'c_regular_discount', name: '熟客折扣',   cost: 8,  color: '#6be5ff', icon: './assets/icons/contract_regular_discount.png',
      short: '刷新基础价 -1G', desc: '商店刷新基础价格永久 -1G（最低 1G），本局立即生效。' },
    { id: 'c_compound_ledger',  name: '复利账本',   cost: 9,  color: '#7ef28a', icon: './assets/icons/contract_compound_ledger.png',
      short: '利息上限 +2G',   desc: '每场战斗结算的金币利息上限永久 +2G（如 5G → 7G）。' },
    { id: 'c_thick_pack',       name: '加厚包装',   cost: 8,  color: '#df7dff', icon: './assets/icons/contract_thick_pack.png',
      short: '卡包选项 +1',    desc: '本局开启任意卡包时，可选牌数永久 +1。' },
    { id: 'c_relic_cabinet',    name: '秘宝陈列柜', cost: 10, color: '#ff8a6b', icon: './assets/icons/contract_relic_cabinet.png',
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
    return RNG.pickOne(SKIP_TAGS);
  }

  // 末章首领后直接结算，连旧存档里预抽的下店券也改为当场可花的金币。
  function resolveSkipTag(run) {
    const id = run.wave >= (run.maxWaves || 8) ? 'tag_cash' : run.nextSkipTagId;
    return SKIP_TAGS.find(t => t.id === id) || rollSkipTag();
  }

  // ===========================================================================
  // 敌人与 Boss 池（docs/设计-敌人与Boss池.md）
  // band：1 = 第 1–3 章，2 = 第 4–6 章，3 = 第 7–8 章。每局开局按段抽好整局顺序（run.encounterSeq）。
  // unitId 是想用的单位；素材还没导入时用 stand 顶替，导入后自动切换（resolveUnit）。
  // ===========================================================================

  // 特性：Boss 自带、前哨敌人、词缀共用
  const ENEMY_TRAITS = {
    armor:    { id: 'armor',    name: '铁皮', color: '#c9d3e6', desc: '敌人受到的每段攻击伤害 −{armor}，最低 1 点。' },
    dodge:    { id: 'dodge',    name: '灵巧', color: '#9cf4ff', desc: '每回合闪避我方第一段攻击。' },
    purity:   { id: 'purity',   name: '净体', color: '#7ef28a', theme: 'poison', desc: '敌人受到的回合末毒伤 −30%。' },
    icy:      { id: 'icy',      name: '冰心', color: '#9cf4ff', theme: 'frost', desc: '首次冰冻的基础门槛为 11 层冰霜，每冰冻一次再增加 4 层。' },
    regen:    { id: 'regen',    name: '再生', color: '#7ef28a', desc: '回合末结算毒伤后，敌人回复 4% 最大生命。' },
    bulwark:  { id: 'bulwark',  name: '壁垒', color: '#78b7ff', desc: '敌人每回合最多损失 {capPct}% 最大生命。' },
    enrage:   { id: 'enrage',   name: '激怒', color: '#ff667d', desc: '回合开始时生命低于 50%，本轮攻击伤害 +40%。' },
    thick:    { id: 'thick',    name: '厚皮', color: '#f0b85b', desc: '敌人最大生命 +25%，攻击伤害 −25%。' },
    fragile:  { id: 'fragile',  name: '易碎', color: '#ff9a2e', desc: '敌人最大生命 −30%，攻击伤害 +30%。' },
    thief:    { id: 'thief',    name: '偷金', color: '#ffd966', desc: '敌人每次攻击或反击偷走我方现有金币的 10%，有金币时至少偷走 1 金。' },
    house:    { id: 'house',    name: '庄家', color: '#ffe066', theme: 'dice', desc: '每回合首次抛币或幸运纹判定为正面时，改判为反面，厄运必中也会被改判。掷骰和运势除外。' },
    soulward: { id: 'soulward', name: '镇魂', color: '#e288ff', theme: 'summon', desc: '每回合首名退场队员不计入退场次数，也不触发退场效果。' },
    // —— 体系重做新增（docs/设计-敌人重写.md 第 3 节）——
    oppress:  { id: 'oppress',  name: '威压', color: '#b89cff', desc: '每回合末，留在手中的队员本场攻击 −{oppressAtk}，可叠加。' },
    siege:    { id: 'siege',    name: '围攻', color: '#ff8a5c', desc: '敌人发动常规攻击时，我方每空 1 个阵位，伤害 +25%。' },
    timid:    { id: 'timid',    name: '畏战', color: '#c9d3e6', desc: '敌人仅在偶数回合攻击，伤害为重击的 1.8 倍。' },
    execute:  { id: 'execute',  name: '处决', color: '#ff4d6a', desc: '常规攻击命中前，若小队生命 ≤30%，该次攻击伤害翻倍。' },
    austerity:{ id: 'austerity',name: '紧缩', color: '#d9b56e', desc: '本场基础赏金减半，向上取整。' },
    shatter:  { id: 'shatter',  name: '碎盾', color: '#78b7ff', theme: 'shield', desc: '从第 2 回合起，每回合开始移除我方一半护盾，移除量向上取整。' },
    noheal:   { id: 'noheal',   name: '禁疗', color: '#ff667d', theme: 'blood', desc: '我方常规治疗量减半，格挡回春照常生效。' },
    thaw:     { id: 'thaw',     name: '融冰', color: '#9cf4ff', theme: 'frost', desc: '回合末敌人保留一半冰霜，向下取整。' },
    cheat:    { id: 'cheat',    name: '出千', color: '#ffe066', theme: 'dice', desc: '厄运必中门槛增加 1 层。' },
    cloudy:   { id: 'cloudy',   name: '阴天', color: '#a8b8ff', theme: 'dice', desc: '我方掷出的运势 −1，最低 1 点。厄运必中时仍为 6 点。' }
  };
  // 通用特性（主问题只用这些；流派特性没带对应流派时用来顶替）
  const UNIVERSAL_TRAITS = Object.keys(ENEMY_TRAITS).filter((k) => !ENEMY_TRAITS[k].theme);
  const TRAIT_NUM = {
    armorPctOfChapterHp: 0.008, // 铁皮：每段减伤 = 本章 Boss 基础血量 × 0.8%（前哨、Boss 同值）
    dodgeHits: 1,
    purityMult: 0.7,
    icyFreezeAt: 11,   // 2026-12-02 平衡第一批：13 → 11
    freezeStep: 4,       // 每场每冻结一次，下次冻结阈值 +4（2026-12-02：+5 → +4）
    breachHpPct: 0.25,   // 残血破绽：小队血量 ≤25% 时护盾只挡一半
    baseFreezeAt: 8,   // 2026-12-02 平衡第一批：10 → 8（极寒单卡普遍欠模）
    regenPct: 0.04,
    bulwarkPctBoss: 0.30,
    bulwarkPctOutpost: 0.55, // 2026-12-05 试玩：0.45 → 0.55（前哨最少 2 回合而非 3 回合）
    enrageBelow: 0.5,
    enrageMult: 1.4,
    thickHp: 1.25, thickDmg: 0.75,
    fragileHp: 0.7, fragileDmg: 1.3,
    thiefPct: 0.10,
    oppressAtk: 8,       // 威压：回合末每张手牌本场 −8 攻
    siegePct: 0.25,      // 围攻：每少派 1 人 Boss 伤害 +25%
    timidMult: 1.8,      // 畏战：出手伤害 ×1.8
    executeBelow: 0.3, executeMult: 2,
    shatterPct: 0.5,
    nohealMult: 0.5,
    cheatExtra: 1
  };
  // 词缀：第 4–6 章 Boss +1，第 7–8 章 +2；第 5 章起前哨 +1（不和自带重复，厚皮/易碎互斥）
  const AFFIX_RULES = {
    bossByChapter: { 4: 1, 5: 1, 6: 1, 7: 2, 8: 2 },
    outpostFromChapter: 5,
    pool: ['armor', 'dodge', 'purity', 'icy', 'regen', 'bulwark', 'enrage', 'thick', 'fragile', 'thief',
      'oppress', 'siege', 'execute', 'austerity', 'noheal', 'thaw', 'cheat', 'cloudy'], // 核心循环 v2：畏战（和节奏循环重复）、碎盾（惩罚防御）移出
    // 互斥：同一个敌人不叠两个考验同一种玩法的特性
    exclusive: [['thick', 'fragile'], ['armor', 'dodge'], ['house', 'cheat'], ['icy', 'thaw'], ['execute', 'enrage'], ['oppress', 'siege'], ['timid', 'bulwark'],
      ['bulwark', 'thief'], ['bulwark', 'austerity']] // 2026-12-05 试玩：壁垒拖回合时不再叠偷金 / 紧缩
  };
  // 流派特性只在本局带了对应流派时出现（docs/设计-敌人重写.md 1.1 节第 6 条）
  function traitAllowed(id, themes) {
    const t = ENEMY_TRAITS[id];
    return !t || !t.theme || !themes || themes.includes(t.theme);
  }

  // 招式：倍率相对本场 heavyDmg
  // ---------------------------------------------------------------------------
  // 核心循环 v2（docs/设计-核心循环v2.md 第 1、3 节）：Boss 按循环出招——
  // 出题回合不攻击，出伤回合打一次有分量的伤害；第 k 次出伤 = 重击基数 × hitMult × growth^(k-1)。
  // 没有狂暴：循环本身就是时钟。速胜 = 在第 speedHits 次出伤前击杀。
  // ---------------------------------------------------------------------------
  const RHYTHM = {
    hitMult: 2.0,          // Boss 出伤相对重击基数（2026-12-05 校准：2.2 → 2.0）
    earlyHitScale: { 1: 0.7, 2: 0.7, 3: 0.85 }, // 第 1–2 章出伤 ×0.7、第 3 章 ×0.85（Boss 和前哨都算）：新手读错节奏会疼但不至于死（2026-12-06：新手 AI 原来只有 51% 打过第 2 章、第 3 章本章通过 48%）
    outpostHitMult: 1.6,   // 前哨出伤相对重击基数（2026-12-05 校准，配合前哨重击基数上调）
    growth: 1.6,           // 每多一次出伤 ×1.6（2026-12-05 校准：1.5 时防御 + 回血的弱构筑会拖到 16 回合安全上限）
    speedHits: 2,          // Boss：在第 2 次出伤前击杀算速胜
    outpostSpeedHits: 1,   // 前哨：在第 1 次出伤前击杀算速胜
    speedGoldPerHit: 2,    // 每提前一次出伤击杀 +2G
    chargeMult: 1.5,       // 蓄力斩：满蓄力时 = 本次出伤 ×1.5
    multiSegs: 4,          // 连斩段数
    multiTotal: 1.2,       // 连斩总伤 = 本次出伤 ×1.2
    multiShieldShare: 0.5, // 连斩每段，护盾按一半重新生效
    sweepPerCard: 0.10,    // 横扫：每张留在手里的牌 +10%
    markDefMult: 1.5,      // 点名斩：点名位单位守值 ×1.5
    markDmgMult: 0.5,      // 点名斩：点名位有人时小队只受一半
    robPct: 0.30,          // 抢夺：下次出伤 +30%
    siegePct: 0.25,        // 围堵：每空一位，下次出伤 +25%
    shieldBonusPct: 0.5,   // 魔盾：出伤时没打破的部分（占获得量的比例）× 0.5 加到伤害上
    rageStep: 0.20,        // 蓄怒：每次 +20% 后续出伤
    weakTakenMult: 1.5,    // 破绽：本回合 Boss 受到伤害 ×1.5
    weakCounterPct: 0.6,   // 破绽：反击 = 下次出伤 × 0.6 × min(1, 本回合伤害 / 破招线)
    channelHealPct: 0.12,  // 读条回复：最多回 12% 最大血量（2026-12-05 校准：20% 对输出弱的构筑是回血墙）
    defWaveGrowth: 2,      // 守值的波数基础成长：每章所有单位守 +2（第 1 章 +0）
    defBase: 2, defSlope: 0.2, defMin: 1, defMax: 12 // 默认守值 = defBase + (45 − 攻) × defSlope + 稀有度加成（2026-12-05 校准：原 4 / 0.25 太高，第 1 章出伤基本全挡）
  };

  // 20 个 Boss 动作（docs/设计-核心循环v2.md 3.2–3.5 节）。cat：hit 出伤 / hand 出题·手牌 / slot 出题·场位 / self 自身
  // 营地显示未计招式和临场修正的首击基数，实战沿用同一条成长曲线。
  function enemyHitBase(cfg, chapter, hitNo = 1, enraged = false, ragePct = 0) {
    const scale = RHYTHM.earlyHitScale?.[chapter] || 1;
    const em = enraged ? (TRAIT_NUM.enrageMult || 1.4) : 1;
    return Math.round((cfg.heavyDmg || 0) * em * (cfg.hitMult || RHYTHM.hitMult || 2) * scale
      * Math.pow(RHYTHM.growth || 1.5, Math.max(0, hitNo - 1)) * (1 + ragePct));
  }

  function thornsText(amount) {
    return '我方每次出手受到 ' + amount + ' 点反伤，飞刀和剑势追斩除外。即使击杀或冰冻敌人也会触发。护盾可全额格挡，小队至少保留 1 点生命。';
  }

  const BOSS_ACTIONS = {
    heavy:     { cat: 'hit',  name: '重击',     icon: '⚔',  color: '#ff667d', desc: '回合末攻击小队 1 次，护盾可抵挡。' },
    multi:     { cat: 'hit',  name: '连斩',     icon: '⚔⚔', color: '#ff8a6b', desc: '连斩 4 段，总伤害为重击的 1.2 倍。每段均可用同一份护盾的 50% 抵挡。' },
    chargehit: { cat: 'hit',  name: '蓄力斩',   icon: '💥', color: '#ff477e', desc: '满蓄力时造成重击的 1.5 倍伤害。蓄力耗尽时伤害为 0。' },
    drain:     { cat: 'hit',  name: '吸血斩',   icon: '🩸', color: '#ff4d6d', desc: '按未格挡的伤害比例回血，最多回复最大生命的 10%。' },
    sweep:     { cat: 'hit',  name: '横扫',     icon: '🌀', color: '#ffb36b', desc: '我方手中每留 1 张队员牌，横扫伤害 +10%。诅咒牌除外。' },
    mark:      { cat: 'hit',  name: '点名斩',   icon: '🎯', color: '#ff6b9a', desc: '点名位有人时，该队员停手，守值按 1.5 倍计入护盾。来袭伤害先减半，再由护盾抵挡。点名位空缺时伤害照常。' },
    burn:      { cat: 'hand', name: '焚手',     icon: '🔥', color: '#ff9a2e', desc: '回合开始随机弃掉至多 2 张手牌，不触发弃牌技能。' },
    disarm:    { cat: 'hand', name: '缴械',     icon: '⛓',  color: '#c9d3e6', desc: '回合开始缴械手中攻击最高的队员，该队员当轮无法上阵。' },
    curse:     { cat: 'hand', name: '诅咒',     icon: '☠',  color: '#b07cff', desc: '回合末将 2 张 0 攻诅咒牌混入抽牌堆。换掉即可净化。' },
    rob:       { cat: 'hand', name: '抢夺',     icon: '🖐', color: '#e0b04a', desc: '回合开始扣住手中攻击最高的队员。下次常规攻击伤害 +30%，该回合结束归还。' },
    oppress:   { cat: 'hand', name: '威压',     icon: '👁',  color: '#b89cff', desc: '回合末，留在手中的队员本场攻击 −8，可叠加。' },
    lock3:     { cat: 'slot', name: '封位',     icon: '❄',  color: '#8ef0ff', desc: '本回合开始时封锁 3 号位，我方最多派出 2 人。' },
    mirror:    { cat: 'slot', name: '扰阵',     icon: '🔀', color: '#9fb4ff', desc: '我方 1、3 号位互换后，按新阵位依次出手。' },
    seal:      { cat: 'slot', name: '禁换',     icon: '🚫', color: '#c9a0ff', desc: '回合开始时封锁换牌，持续到回合结束。' },
    siege:     { cat: 'slot', name: '围堵',     icon: '🧱', color: '#ff8a5c', desc: '回合末，我方每空 1 个阵位，敌人下次常规攻击伤害 +25%。' },
    shield:    { cat: 'self', name: '魔盾',     icon: '🛡',  color: '#6be5ff', desc: '回合末敌人获得魔盾。下次常规攻击时，剩余魔盾比例越高，伤害越高，最多 +50%。' },
    thorns:    { cat: 'self', name: '反刺',     icon: '🌵', color: '#a8ff78', desc: thornsText(4) },
    rage:      { cat: 'self', name: '蓄怒',     icon: '😡', color: '#ff3b5c', desc: '回合末敌人获得 20% 攻击加成。敌人本轮损失的生命越多，消去的怒气越多，已有怒气也会消减。' },
    weak:      { cat: 'self', name: '破绽反击',     icon: '💢', color: '#ffd24a', desc: '敌人受到的伤害提高 50%。回合末按本轮损失的生命反击，再结算毒伤。护盾可抵挡，直接击杀或本轮触发冰冻可免反击。' },
    channel:   { cat: 'self', name: '读条回复', icon: '✚',  color: '#7ef2b0', desc: '连续读条 2 回合，结束时敌人最多回复 12% 最大生命。读条期间损失的生命越多，回复越少。' },
    charge:    { cat: 'self', name: '蓄力',     icon: '⚡', color: '#ff9a2e', desc: '下回合发动蓄力斩。本回合触发冰冻仍会保留蓄力。敌人本回合损失的生命越多，斩击越弱，回合末毒伤也计入。' },
    prep:      { cat: 'self', name: '蓄势',     icon: '…',  color: '#c4ccde', desc: '敌人停手一回合。' }
  };
  const HIT_ACTIONS = Object.keys(BOSS_ACTIONS).filter((k) => BOSS_ACTIONS[k].cat === 'hit');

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
    short: '0 攻 · 换牌净化', desc: 'Boss 塞进来的废牌：0 攻，只能占位；用【换牌】弃掉可直接净化移除，不会洗回牌堆（本场战斗结束后亦自动消失）。',
    isBridge: false, unitId: 'neutral_fog', vfx: 'pfx_shadow_tendrils', placeholder: false,
    effects: [], note: '', isCurse: true
  });
  ALL_HERO_MAP[CURSE_TPL.id] = CURSE_TPL;

  // 进阶厄咒：高进阶开局塞入的不可净化占位卡（换牌弃掉会进弃牌堆，洗牌时回到牌堆；本场战斗结束后消失）
  const ASC_CURSE_TPL = finishUnitTpl({
    id: 'curse_ascension', kind: 'curse', enabled: true, theme: 'core', tier: 'C',
    shortName: '厄咒', name: '进阶厄咒', atk: 0, cost: 0, tag: '厄咒',
    short: '0 攻 · 不可净化', desc: '进阶带来的 0 攻占位牌。换掉后进弃牌堆，洗牌时会回来，本场结束后消失。',
    isBridge: false, unitId: 'neutral_fog', vfx: 'pfx_shadow_tendrils', placeholder: false,
    effects: [], note: '', isCurse: true, unpurifiable: true
  });
  ALL_HERO_MAP[ASC_CURSE_TPL.id] = ASC_CURSE_TPL;

  const OUTPOST_POOL = [
    // —— 第 1–3 章 ——
    { id: 'o_spellblade', band: 1, unitId: 'f1_ranged',                     name: '巡逻弓手', title: '前哨斥候', traits: ['fragile'] },
    { id: 'o_sparrow',    band: 1, unitId: 'f2_sparrowhawk',                name: '绯衣术士', title: '前哨斥候', traits: ['dodge'] },
    { id: 'o_allomancer', band: 1, unitId: 'neutral_mercarchonspellbinder', name: '金翼缚法者', title: '前哨卫兵', traits: ['purity'] },
    { id: 'o_lanternfox', band: 1, unitId: 'f2_lanternfox',                 name: '灯尾狐',   title: '前哨伏兵', traits: ['dodge'] },
    { id: 'o_towershield',band: 1, unitId: 'f1_tank',          stand: 'f1_peacekeeper2', name: '塔盾卫',   title: '前哨卫兵', traits: ['armor'] },
    { id: 'o_snowfiend',  band: 1, unitId: 'f6_snowman',       stand: 'f6_frostdrake', name: '雪魇',   title: '前哨伏兵', traits: ['icy'] },
    { id: 'o_hornflame',  band: 1, unitId: 'neutral_xho',      stand: 'f2_demononi',   name: '赤角刀魔',   title: '前哨斥候', traits: ['fragile'] },
    { id: 'o_seamgolem',  band: 1, unitId: 'neutral_golemstormmetal', stand: 'f5_grandmasterkraigon', name: '焰爪龙王', title: '前哨卫兵', traits: ['thick'] },
    { id: 'o_pyromancer', band: 1, unitId: 'f3_pyromancer',                 name: '焰术士',   title: '前哨斥候', traits: ['enrage'] },
    { id: 'o_siren',      band: 1, unitId: 'f4_siren',                      name: '碎石魅妖', title: '前哨伏兵', traits: ['thief'] },
    // —— 第 4–6 章 ——
    { id: 'o_reaper',     band: 2, unitId: 'neutral_mercgambitgirl',        name: '红巾游侠', title: '前哨伏兵', traits: ['thief'] },
    { id: 'o_rancour',    band: 2, unitId: 'f5_primordialgazer',            name: '原初凝视者', title: '前哨精锐', traits: ['regen'] },
    { id: 'o_seraphim',   band: 2, unitId: 'f6_frostdrake',                 name: '晶棘霜龙', title: '前哨精锐', traits: ['icy'] },
    { id: 'o_lizardvet',  band: 2, unitId: 'f5_silitharveteran', stand: 'f5_primordialgazer', name: '碧甲巨灵', title: '前哨精锐', traits: ['armor'] },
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
    { id: 'o_blighter',   band: 3, unitId: 'neutral_deathblighter', stand: 'neutral_bonereaper', name: '霜骨刺客', title: '前哨统领', traits: ['purity'] },
    { id: 'o_wyvern',     band: 3, unitId: 'f6_whitewyvern',  stand: 'f6_frostdrake', name: '白霜飞龙', title: '终末前哨', traits: ['dodge'] },
    { id: 'o_rook',       band: 3, unitId: 'neutral_rook',    stand: 'neutral_mechaz0rsuper', name: '炮台机甲', title: '终末前哨', traits: ['bulwark'] },
    { id: 'o_widow',      band: 3, unitId: 'neutral_whitewidow', stand: 'neutral_mercgambitgirl', name: '红巾飞翎', title: '前哨统领', traits: ['thief'] },
    { id: 'o_purgatos',   band: 3, unitId: 'neutral_purgatos', stand: 'neutral_chaoselemental', name: '绯冰使', title: '终末前哨', traits: ['icy'] },
    { id: 'o_kolossus',   band: 3, unitId: 'f5_kolossus',                   name: '青焰甲兽', title: '前哨统领', traits: ['thick'] }
  ];
  // 前哨：急躁型循环（蓄势、出伤）
  OUTPOST_POOL.forEach((o) => { o.cycle = ['prep', 'heavy']; o.pattern = o.cycle; o.vfx = o.vfx || 'pfx_heavy_cleave'; });

  const BOSS_POOL = [
    // —— 第 1–3 章 ——
    { id: 'b_antiswarm',  band: 1, unitId: 'boss_antiswarm',       name: '噬群巨魔',   title: '先锋',     vfx: 'pfx_acid_splash',     traits: ['siege'], cycle: ['burn', 'siege', 'heavy'], pattern: ['burn', 'siege', 'heavy'] },
    { id: 'b_decepticle', band: 1, unitId: 'boss_decepticleprime', name: '幻影构装',   title: '机械卫兵', vfx: 'pfx_zap_hit',         traits: ['house'], cycle: ['shield', 'mirror', 'heavy'], pattern: ['shield', 'mirror', 'heavy'] },
    { id: 'b_solfist',    band: 1, unitId: 'boss_solfist',         name: '烈阳铁拳',   title: '熔火守门', vfx: 'pfx_flame_pillar',    traits: ['thick'], cycle: ['thorns', 'rage', 'heavy'], pattern: ['thorns', 'rage', 'heavy'] },
    { id: 'b_wolfpunch',  band: 1, unitId: 'boss_wolfpunch',  stand: 'f1_3rdgeneral', name: '碎甲盾卫', title: '破阵者', vfx: 'pfx_heavy_cleave', dmgMult: 0.6, cycle: ['disarm', 'seal', 'multi'], pattern: ['disarm', 'seal', 'multi'] },
    { id: 'b_protector',  band: 1, unitId: 'boss_protector',  stand: 'f3_nimbus',     name: '金冠祭司', title: '回音守卫', vfx: 'pfx_zap_hit', traits: ['armor'], hpMult: 0.9, cycle: ['shield', 'lock3', 'heavy'], pattern: ['shield', 'lock3', 'heavy'] },
    { id: 'b_skurge',     band: 1, unitId: 'boss_skurge',     stand: 'f2_grandmasterzendo', name: '朱刃游侠', title: '影步刺客', vfx: 'pfx_blood_claws', traits: ['dodge'], cycle: ['mirror', 'disarm', 'mark'], pattern: ['mirror', 'disarm', 'mark'] },
    { id: 'b_umbra',      band: 1, unitId: 'boss_umbra',      stand: 'f3_grandmasternoshrak', name: '雷枪领主', title: '苍雷统帅', vfx: 'pfx_acid_splash', traits: ['purity'], cycle: ['curse', 'weak', 'drain'], pattern: ['curse', 'weak', 'drain'] },
    { id: 'b_kane',       band: 1, unitId: 'boss_kane',       stand: 'f6_grandmasterembla', name: '霜刃骑士', title: '寒霜先锋', vfx: 'pfx_ice_spikes', traits: ['icy'], cycle: ['lock3', 'charge', 'chargehit'], pattern: ['lock3', 'charge', 'chargehit'] },
    // —— 第 4–6 章 ——
    { id: 'b_vampire',    band: 2, unitId: 'boss_vampire',         name: '猩红伯爵',   title: '血月领主', vfx: 'pfx_blood_claws',     traits: ['execute'], cycle: ['channel', 'channel', 'drain'], pattern: ['channel', 'channel', 'drain'] },
    { id: 'b_boreal',     band: 2, unitId: 'boss_borealjuggernaut',name: '极北冰巨兽', title: '永冬霸主', vfx: 'pfx_ice_spikes',      traits: ['thick', 'thaw'], cycle: ['shield', 'charge', 'chargehit'], pattern: ['shield', 'charge', 'chargehit'] },
    { id: 'b_cindera',    band: 2, unitId: 'boss_cindera',         name: '灰烬女皇',   title: '焚城妖姬', vfx: 'pfx_heavy_cleave',    hpMult: 1.1, cycle: ['thorns', 'burn', 'sweep'], pattern: ['thorns', 'burn', 'sweep'] },
    { id: 'b_malyk',      band: 2, unitId: 'boss_malyk',      stand: 'f4_3rdgeneral', name: '绯鞭女王', title: '血焰刑官', vfx: 'pfx_shadow_tendrils', traits: ['soulward'], hpMult: 0.85, cycle: ['curse', 'oppress', 'heavy'], pattern: ['curse', 'oppress', 'heavy'] },
    { id: 'b_sandpanther',band: 2, unitId: 'boss_sandpanther', stand: 'f3_sister',     name: '砂金炮骑', title: '荒丘猎首', vfx: 'pfx_flame_pillar', traits: ['enrage'], hpMult: 0.9, cycle: ['burn', 'weak', 'multi'], pattern: ['burn', 'weak', 'multi'] },
    { id: 'b_taskmaster', band: 2, unitId: 'boss_taskmaster', stand: 'f5_rancour',    name: '青焰蛇主', title: '幽焰领主', vfx: 'pfx_blood_claws', cycle: ['seal', 'mirror', 'sweep'], pattern: ['seal', 'mirror', 'sweep'] },
    { id: 'b_wraith',     band: 2, unitId: 'boss_wraith',     stand: 'f5_sister',     name: '白发拳霸', title: '裂地拳王', vfx: 'pfx_shadow_tendrils', traits: ['regen', 'noheal'], hpMult: 0.82, cycle: ['rob', 'curse', 'drain'], pattern: ['rob', 'curse', 'drain'] },
    { id: 'b_emp',        band: 2, unitId: 'boss_emp',        stand: 'f3_allomancer', name: '潮汐法王', title: '碧海祭司', vfx: 'pfx_zap_hit', traits: ['armor'], hpMult: 0.8, cycle: ['disarm', 'thorns', 'mark'], pattern: ['disarm', 'thorns', 'mark'] },
    // —— 第 7–8 章 ——
    { id: 'b_chaosknight',band: 3, unitId: 'boss_chaosknight',     name: '混沌黑骑',   title: '裂隙统帅', vfx: 'pfx_shadow_tendrils', traits: ['siege', 'cheat'], cycle: ['shield', 'siege', 'rage', 'heavy'], pattern: ['shield', 'siege', 'rage', 'heavy'] },
    { id: 'b_skyfall',    band: 3, unitId: 'boss_skyfalltyrant',   name: '天陨暴君',   title: '终末之影', vfx: 'pfx_dark_explosion',  traits: ['oppress'], cycle: ['oppress', 'mirror', 'charge', 'chargehit'], pattern: ['oppress', 'mirror', 'charge', 'chargehit'] },
    { id: 'b_invader',    band: 3, unitId: 'boss_invader',         name: '裂空侵略者', title: '星门先驱', vfx: 'pfx_zap_hit',  traits: ['bulwark'], hpMult: 0.85, cycle: ['lock3', 'rage', 'multi'], pattern: ['lock3', 'rage', 'multi'] },
    { id: 'b_shinkage',   band: 3, unitId: 'boss_shinkagezendo',   name: '影流剑圣',   title: '无明之刃', vfx: 'pfx_heavy_cleave', traits: ['dodge'], dmgMult: 0.8, cycle: ['disarm', 'mirror', 'mark'], pattern: ['disarm', 'mirror', 'mark'] },
    { id: 'b_wujin',      band: 3, unitId: 'boss_wujin',           name: '赤甲武尊',   title: '不动明王', vfx: 'pfx_flame_pillar', traits: ['armor'], hpMult: 0.8, dmgMult: 0.9, cycle: ['rage', 'charge', 'chargehit'], pattern: ['rage', 'charge', 'chargehit'] },
    { id: 'b_manaman',    band: 3, unitId: 'boss_manaman',         name: '金角秘法师', title: '万法归一', vfx: 'pfx_zap_hit',  traits: ['purity'], hpMult: 0.9, cycle: ['curse', 'channel', 'channel', 'sweep'], pattern: ['curse', 'channel', 'channel', 'sweep'] },
    { id: 'b_gol',        band: 3, unitId: 'boss_gol',        stand: 'f6_3rdgeneral', name: '寒锋判官', title: '冰狱审判', vfx: 'pfx_ice_spikes', traits: ['icy'], hpMult: 0.9, cycle: ['lock3', 'rob', 'weak', 'mark'], pattern: ['lock3', 'rob', 'weak', 'mark'] },
    { id: 'b_unhallowed', band: 3, unitId: 'boss_unhallowed', stand: 'f6_ghostseraphim', name: '霜翼剑使', title: '极夜冰锋', vfx: 'pfx_dark_explosion', traits: ['regen', 'soulward'], hpMult: 0.9, cycle: ['burn', 'channel', 'channel', 'drain'], pattern: ['burn', 'channel', 'channel', 'drain'] }
  ];

  // 旧版固定顺序（教程关和没有 encounterSeq 的旧存档用）
  const LEGACY_BOSS_SEQ = ['b_antiswarm', 'b_decepticle', 'b_solfist', 'b_vampire', 'b_boreal', 'b_cindera', 'b_chaosknight', 'b_skyfall'];
  const LEGACY_OUTPOST_SEQ = ['o_spellblade', 'o_sparrow', 'o_allomancer', 'o_reaper', 'o_rancour', 'o_seraphim', 'o_solus', 'o_crusader'];

  const BOSS_MAP = {}; BOSS_POOL.forEach((b) => { BOSS_MAP[b.id] = b; });
  const OUTPOST_MAP = {}; OUTPOST_POOL.forEach((o) => { OUTPOST_MAP[o.id] = o; });

  // 新局单独使用这些动作和美术。旧局及教程仍读取原模板。
  const EXPEDITION_CYCLES = [
    ['prep', 'heavy', '蓄势一回合，随后重击'],
    ['siege', 'heavy', '围堵时 2 号位有人，下次重击伤害 +25%'],
    ['charge', 'chargehit', '蓄力时掉血越多，下一刀越弱'],
    ['mirror', 'heavy', '扰阵时 1、3 号位交换，随后重击'],
    ['prep', 'mark', '点名位有人时，点名斩伤害减半'],
    ['disarm', 'heavy', '缴械最高攻手牌，次回合重击'],
    ['burn', 'heavy', '随机烧掉至多 2 张手牌，次回合重击'],
    ['seal', 'heavy', '首回合禁换，重击回合恢复'],
    ['prep', 'multi', '次回合连斩 4 段，每段都可用护盾抵挡'],
    ['lock3', 'heavy', '先封 3 号位，次回合重击']
  ];
  const EXPEDITION_OUTPOSTS = [
    ['o_spellblade', 0, 'f1_backlinearcher'],
    ['o_sparrow', 4, 'f2_flareslinger'],
    ['o_allomancer', 1],
    ['o_lanternfox', 3, 'f2_twilightfox'],
    ['o_towershield', 0, 'neutral_primusshieldmaster'],
    ['o_snowfiend', 0],
    ['o_hornflame', 2, 'neutral_merctwinbladewarmonger'],
    ['o_seamgolem', 1, 'neutral_monsterflamewing'],
    ['o_pyromancer', 2, 'neutral_merccaster1'],
    ['o_siren', 4, 'f4_bloodbaronette'],
    ['o_reaper', 4, 'f5_molokihuntress', '碧矛猎手'],
    ['o_rancour', 7],
    ['o_seraphim', 9],
    ['o_lizardvet', 1],
    ['o_locust', 5, 'neutral_monstershreddingmantis'],
    ['o_ogremonk', 8, 'f2_pandabear02'],
    ['o_voidfiend', 3, 'f4_horror'],
    ['o_rhyno', 2, 'f6_elklodon', '霜角鹿'],
    ['o_mechcannon', 8, 'neutral_mechaz0rchassis', '铁拳机兵'],
    ['o_anubis', 7, 'f3_aymarahealer', '月冠祭司'],
    ['o_solus', 6, 'f4_skullcaster'],
    ['o_crusader', 8, 'f1_windbladecommander', '双刃统领'],
    ['o_bonereaper', 9],
    ['o_chaoselem', 3, 'neutral_ashmephyt'],
    ['o_blighter', 5],
    ['o_wyvern', 8],
    ['o_rook', 2],
    ['o_widow', 4, null, '白发蛛后'],
    ['o_purgatos', 7],
    ['o_kolossus', 1, 'f5_unstableleviathan']
  ].map(([id, index, art, name]) => {
    const tpl = OUTPOST_MAP[id];
    const [a, b, routeHint] = EXPEDITION_CYCLES[index];
    const cycle = [a, b];
    return { ...tpl, unitId: art || tpl.unitId, name: name || tpl.name, cycle, pattern: cycle, routeHint };
  });
  const EXPEDITION_POST_MAP = Object.fromEntries(EXPEDITION_OUTPOSTS.map(t => [t.id, t]));

  const ELITE_POOL = [
    ['neutral_mercpirate', '夺金海盗', '销赃', '藏金 重击', '暂扣至多 3 金，3 回合内击杀可夺回',
      '开场暂扣至多 3 金。前 3 回合击杀海盗可夺回金币，否则海盗没收金币，第 4 回合起攻击伤害 +30%。'],
    ['neutral_mirrormancer', '照影师', '照镜', '照影 镜斩', '奇数回合记录伤害，偶数回合压制最高伤阵位',
      '奇数回合标记攻击总伤害最高的阵位，偶数回合该阵位的攻击伤害减半。飞刀除外。'],
    ['neutral_moltengolem', '熔甲巨人', '熔甲', '铸甲 重击', '每层甲减伤 20%，命中破 1 层，催化除外',
      '奇数回合补满 3 层甲。每层减少 20% 攻击伤害。每次命中后击碎 1 层，催化转毒的攻击除外。'],
    ['neutral_timekeeper', '守钟人', '钟震', '鸣钟 鸣钟 钟震', '每 3 回合发动一次 1.5 倍重击',
      '连续鸣钟 2 回合，第 3 回合发动钟震，随后重复。'],
    ['boss_valiant', '金盾禁卫', '霸体', '架盾 重击', '前两回合免冻，依次压制 1、3 号位',
      '前两回合免冻，仍可叠霜。第 1 回合 1 号位攻击伤害减半，第 2 回合改为 3 号位。第 3 回合起解除。'],
    ['boss_serpenti', '蜕鳞巨蛇', '蜕皮', '盘身 重击', '每 3 回合结算毒伤后，余毒减半',
      '每隔 3 回合在回合末蜕皮。毒伤结算后余毒减半，向上取整，保留毒层下限。'],
    ['f2_spellthief', '窃咒者', '偷学', '窥探 追击', '每 2 回合内，从第 2 次换牌起强化追击',
      '奇数回合开始重置换牌计数。每 2 回合内，从第 2 次换牌起，每次使追击伤害 +20%，最多 +60%。'],
    ['f4_arcanedevourer', '噬法魔', '吞牌', '吞牌 重击', '暂扣最高攻队员，单轮打掉 15% 生命可取回',
      '奇数回合吞下手中攻击最高的队员。噬法魔单轮损失 15% 最大生命时立即归还，最迟偶数回合末归还。手牌已满则放回抽牌堆顶。'],
    ['boss_kron', '破城锤', '震盾', '举锤 震盾', '重击前震散 40% 护盾，当回合触发冰冻可避开',
      '偶数回合先震盾再重击。当轮触发冰冻可同时打断震盾和重击。'],
    ['boss_shadowlord', '追影剑主', '追猎', '寻敌 追影斩', '锁定队员上阵时，追影斩伤害 +50%',
      '偶数回合开始锁定手中攻击最高的队员。该队员上阵时强化追影斩，换走可避开。'],
    ['boss_legion', '幽火军团', '魂灯', '点灯 齐射', '奇数回合灭中灯，偶数回合可分别灭两侧灯',
      '奇数回合点亮 3 盏灯，2 号位命中 2 次灭中灯。偶数回合，1、3 号位各命中 1 次灭对应侧灯。飞刀和催化转毒的攻击不计入。'],
    ['f4_deathknell', '丧钟祭司', '还魂', '招魂 吸血斩', '首次倒下回复 25% 最大生命，保留毒与霜',
      '首次倒下回复 25% 最大生命，保留剧毒与冰霜，剩余连段继续结算。行动前还魂才会跳过本轮行动。下回合招魂。']
  ].map(([unitId, name, title, actions, eliteHint, eliteDetail], elite) => {
    const cycle = elite === 3 ? ['prep', 'prep', 'heavy'] : ['prep', elite === 11 ? 'drain' : 'heavy'];
    const band = 1 + Math.floor(elite / 4);
    return {
      id: 'elite_' + elite, elite, band, unitId, name, title, cycle, pattern: cycle,
      hpMult: elite === 11 ? 1.08 : [1.15, 1.25, 1.35][band - 1],
      eliteActions: actions.split(' '), eliteHint, eliteDetail, routeHint: eliteHint,
      traits: [], vfx: 'pfx_heavy_cleave'
    };
  });

  // 只有创建新出征时抽取一次。只读预览和读档都从已落盘的索引恢复。
  function initExpedition(seq, themes = seq.themes, rnd = Math.random) {
    if (seq.expedition === 1) return seq;
    seq.expedition = 1;
    seq.bossRules = 1;
    seq.elites = [null];
    seq.routeChoices = [];
    const opening = RNG.pickOne(['o_spellblade', 'o_towershield', 'o_snowfiend'], { rnd });
    const other = seq.outpost.indexOf(opening);
    if (other > 0) seq.outpost[other] = seq.outpost[0];
    seq.outpost[0] = opening;
    const bags = {};
    for (let i = 0; i < seq.outpost.length; i++) {
      const post = EXPEDITION_POST_MAP[seq.outpost[i]];
      const boss = BOSS_MAP[seq.boss[i]];
      if (i) {
        const band = post.band;
        if (!bags[band]) bags[band] = shuffled(ELITE_POOL.filter(t => t.band === band), rnd);
        seq.elites.push(bags[band].pop().elite);
      }
      const allowed = id => !conflictsWithCycle(post, id);
      let base = filterBaseTraits(post.traits, themes, true, rnd).filter(allowed);
      if (!base.length) base = [RNG.pickOne(UNIVERSAL_TRAITS.filter(t => AFFIX_RULES.pool.includes(t) && allowed(t)), { rnd })];
      seq.outpostTraits[i] = base;
      seq.outpostAffix[i] = rollAffixes(seq.outpostAffix[i].length, base, rnd, themes, allowed);
      // 不能一面要求中路空场、一面用围攻惩罚空位。
      if (boss.cycle.includes('siege')) {
        seq.bossTraits[i] = seq.bossTraits[i].filter(t => t !== 'siege');
        seq.bossAffix[i] = seq.bossAffix[i].filter(t => t !== 'siege');
      }
    }
    return seq;
  }

  function conflictsWithCycle(tpl, trait) {
    return (trait === 'siege' && tpl.cycle.includes('siege')) ||
      (tpl.cycle.includes('lock3') && (trait === 'siege' || trait === 'bulwark')) ||
      (tpl.cycle.includes('seal') && trait === 'oppress');
  }

  function getRouteEncounter(chapter, seq, choice) {
    return getStageEncounter(chapter, 'outpost', seq, choice);
  }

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
    return RNG.shuffle(arr, rnd);
  }

  function rollAffixes(n, existing, rnd, themes = null, allowed = null) {
    const out = [];
    const taken = new Set(existing);
    const blocked = (id) => taken.has(id) || !traitAllowed(id, themes) || AFFIX_RULES.exclusive.some((grp) => grp.includes(id) && grp.some((x) => x !== id && taken.has(x)));
    for (const id of shuffled(AFFIX_RULES.pool, rnd)) {
      if (out.length >= n) break;
      if (blocked(id) || (allowed && !allowed(id))) continue;
      out.push(id);
      taken.add(id);
    }
    return out;
  }

  // 自带特性按本局流派过滤：Boss 的流派特性没带就去掉（主问题本来就是通用的）；
  // 前哨只有一个特性，流派特性没带就换成一个通用特性
  function filterBaseTraits(traits, themes, isOutpost, rnd) {
    const out = [];
    for (const id of traits || []) {
      if (traitAllowed(id, themes)) { out.push(id); continue; }
      if (!isOutpost) continue;
      const cand = shuffled(UNIVERSAL_TRAITS.filter((u) => !out.includes(u) && !(traits || []).includes(u) && AFFIX_RULES.pool.includes(u)), rnd);
      if (cand[0]) out.push(cand[0]);
    }
    return out;
  }

  // 开局抽好整局：每章 Boss、前哨敌人和词缀。同一段不重复。opts.themes = 本局流派（流派特性过滤、净化替换）
  function rollEncounterSeq(chapters = 8, rnd = Math.random, opts = {}) {
    const themes = Array.isArray(opts.themes) && opts.themes.length ? opts.themes : null;
    const bossTraits = [];
    const outpostTraits = [];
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
      const bT = filterBaseTraits((BOSS_MAP[bId] && BOSS_MAP[bId].traits) || [], themes, false, rnd);
      const oT = filterBaseTraits((OUTPOST_MAP[oId] && OUTPOST_MAP[oId].traits) || [], themes, true, rnd);
      bossTraits.push(bT);
      outpostTraits.push(oT);
      const nB = opts.noAffix ? 0 : (AFFIX_RULES.bossByChapter[Math.min(ch, 8)] || 0);
      bossAffix.push(rollAffixes(nB, bT, rnd, themes));
      const nO = (!opts.noAffix && ch >= AFFIX_RULES.outpostFromChapter) ? 1 : 0;
      outpostAffix.push(rollAffixes(nO, oT, rnd, themes));
    }
    // 净化只影响毒和冰：两个都没带时，净化回合改成魔盾（docs/设计-敌人重写.md 3.1 节）
    const noCleanse = Boolean(themes) && !themes.includes('poison') && !themes.includes('frost');
    return { v: 2, ...(opts.newBossRules === true ? { bossRules: 1 } : {}), boss, outpost, bossAffix, outpostAffix, bossTraits, outpostTraits, themes, noCleanse, bossRerolls: 0 };
  }

  // 广告换 Boss：同段重抽一个本局还没出现过且形象不同的，词缀一并重抽
  function rerollSeqBoss(seq, chapter, rnd = Math.random) {
    if (!seq || !seq.boss) return null;
    const i = chapter - 1;
    const band = bandOfChapter(Math.min(chapter, 8));
    const curId = seq.boss[i];
    const curArt = curId && BOSS_MAP[curId] ? resolveUnit(BOSS_MAP[curId]) : null;
    const used = new Set(seq.boss);
    let cands = BOSS_POOL.filter((b) => b.band === band && !used.has(b.id));
    if (!cands.length) return null;
    const diffArt = curArt ? cands.filter((b) => resolveUnit(b) !== curArt) : [];
    if (diffArt.length) cands = diffArt;
    const pick = RNG.pickOne(cands, { rnd });
    seq.boss[i] = pick.id;
    const nB = (seq.bossAffix[i] || []).length;
    const allow = t => !(seq.expedition === 1 && t === 'siege' && pick.cycle.includes('siege'));
    const bT = filterBaseTraits(pick.traits || [], seq.themes || null, false, rnd).filter(allow);
    if (seq.bossTraits) seq.bossTraits[i] = bT;
    seq.bossAffix[i] = rollAffixes(nB, bT, rnd, seq.themes || null, allow);
    seq.bossRerolls = (seq.bossRerolls || 0) + 1;
    return pick;
  }

  const PRESSURE_TEXT = '每回合末，留手队员获得 1 层威压。每层使出手攻击降低 15%，本场最多 3 层。';
  function traitText(id, enc) {
    if (id === 'oppress' && enc?.expedition) return PRESSURE_TEXT;
    const t = ENEMY_TRAITS[id];
    if (!t) return id;
    return t.desc.replace('{oppressAtk}', enc?.oppressAtk || TRAIT_NUM.oppressAtk).replace('{armor}', enc && enc.armor ? enc.armor : '?').replace('{capPct}', enc && enc.bulwarkPct ? Math.round(enc.bulwarkPct * 100) : '?');
  }

  // 8 Chapters × (Outpost -> Boss) = 16 Fights & 16 Shops
  // 2026-11-29 随机敌人池上线后按 16 战结构重调第 4–8 章首领血量（node sim/cli.js run，老手 AI、标准难度、零广告）：
  // 通关率 42.7% → 28.2%（新种子复测），第 4–8 章本章通过 74 / 79 / 82 / 74 / 80%。
  // 同日加强第 4–8 章前哨（原来几乎不掉血，等于白给一家店）：前哨胜率 89–94%、每场掉 9–13 血，
  // 老手通关 31.5%（种子 7001）。第 1–3 章前哨保持原值，新手 AI 打过第 3 章仍约 60%。
  // 2026-12-01 削平第 4 章断崖（第 2 档首领从这一章开始，原来血量是第 3 章的 3 倍）：
  // 第 3 章伤害小加，第 4 章首领和前哨同降，第 5 章首领和前哨小降。种子 7、各 300 局、零广告：
  // 新手 AI 本章通过 W3/W4/W5 72/18/66% → 66/43/48%，平均过章 2.82 → 3.03；
  // 老手 AI 通关 25.0% → 25.3%，W4 本章通过 80% → 93%。给第 2、3 章加血会让新手第 3 章跌到 40% 左右，所以没加。
  // 2026-12-05 核心循环 v2 校准：第 1–4 章 Boss / 前哨血量上调（让第一次出伤落地，Boss 战约 5–6 回合）、前哨重击基数上调、第 5–6 章下调
  // 2026-12-06 难度曲线（参考杀戮尖塔）：标准难度整体血量 ×0.67、伤害 ×0.7，让老手 AI 通关约 40%；进阶 5 回到约 11%
  // 第 4、5 章前哨及第 5 章首领缩短约一成，保留出招、伤害与赏金。
  const WAVE_CONFIG = [
    { wave: 1, hp: 670,  heavyDmg: 15, ultDmg: 22, baseReward: 5,  outpost: { hp: 375,   heavyDmg: 13, baseReward: 3, maxRounds: 3 } },
    { wave: 2, hp: 1072,  heavyDmg: 18, ultDmg: 27, baseReward: 5,  outpost: { hp: 636,   heavyDmg: 15, baseReward: 3, maxRounds: 3 } },
    { wave: 3, hp: 1541,  heavyDmg: 21, ultDmg: 30, baseReward: 6,  outpost: { hp: 1072,  heavyDmg: 17, baseReward: 4, maxRounds: 3 } },
    { wave: 4, hp: 2345,  heavyDmg: 24, ultDmg: 34, baseReward: 6,  outpost: { hp: 1690,  heavyDmg: 18, baseReward: 4, maxRounds: 3 } },
    { wave: 5, hp: 3920,  heavyDmg: 32, ultDmg: 42, baseReward: 7,  outpost: { hp: 2410,  heavyDmg: 22, baseReward: 4, maxRounds: 3 } },
    { wave: 6, hp: 9380, heavyDmg: 35, ultDmg: 44, baseReward: 7,  outpost: { hp: 6700, heavyDmg: 28, baseReward: 5, maxRounds: 3 } },
    { wave: 7, hp: 20100, heavyDmg: 38, ultDmg: 46, baseReward: 8,  outpost: { hp: 13400, heavyDmg: 31, baseReward: 5, maxRounds: 3 } },
    { wave: 8, hp: 36180, heavyDmg: 43, ultDmg: 52, baseReward: 10, outpost: { hp: 26800, heavyDmg: 34, baseReward: 6, maxRounds: 3 } }
  ];

  // seq 为空（教程 / 旧存档）时走旧版固定顺序
  function getStageEncounter(chapter, stage = 'boss', seq = null, choice = null) {
    const idx = Math.min(WAVE_CONFIG.length - 1, Math.max(0, chapter - 1));
    const cfg = WAVE_CONFIG[idx];
    const extraScale = chapter > 8 ? Math.pow(1.62, chapter - 8) : 1;
    const isOutpost = stage === 'outpost';
    const si = chapter - 1;
    const expedition = seq?.expedition === 1 && chapter >= 1 && chapter <= 8;
    const route = choice ?? seq?.routeChoices?.[si];
    const eliteIndex = seq?.elites?.[si];
    const elite = expedition && isOutpost && chapter > 1 && route === 'elite' && Number.isInteger(eliteIndex)
      && ELITE_POOL[eliteIndex]?.band === bandOfChapter(chapter) ? ELITE_POOL[eliteIndex] : null;
    let tpl;
    let affixes = [];
    if (elite) {
      tpl = elite;
    } else if (isOutpost) {
      const id = seq && seq.outpost && seq.outpost[si];
      tpl = (id && (expedition ? EXPEDITION_POST_MAP : OUTPOST_MAP)[id]) || OUTPOST_MAP[LEGACY_OUTPOST_SEQ[idx]];
      if (id && seq.outpostAffix) affixes = seq.outpostAffix[si] || [];
    } else {
      const id = seq && seq.boss && seq.boss[si];
      tpl = (id && BOSS_MAP[id]) || BOSS_MAP[LEGACY_BOSS_SEQ[idx]];
      if (id && seq.bossAffix) affixes = seq.bossAffix[si] || [];
    }
    const seqTraits = seq && (isOutpost ? seq.outpostTraits : seq.bossTraits);
    const baseTraits = elite ? [] : (seqTraits && seqTraits[si]) || tpl.traits || [];
    const traits = baseTraits.concat(affixes.filter((a) => !baseTraits.includes(a)));
    const cycle = (tpl.cycle || tpl.pattern || ['prep', 'heavy']).slice();
    const pattern = cycle;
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
      maxRounds: isOutpost ? (cfg.outpost.maxRounds || 3) : 4, // 旧字段：只用于界面兜底，速胜改看 speedHits
      speedHits: isOutpost ? RHYTHM.outpostSpeedHits : RHYTHM.speedHits,
      hitMult: isOutpost ? RHYTHM.outpostHitMult : RHYTHM.hitMult,
      cycle,
      maxHp,
      heavyDmg: heavy,
      ultDmg: ult,
      breakThreshold: Math.round(maxHp * (isOutpost ? 0.35 : 0.28)),
      shieldGain: isOutpost ? 0 : Math.round(maxHp * 0.20),
      reward: Math.max(1, Math.ceil(((isOutpost ? cfg.outpost.baseReward : cfg.baseReward) + (chapter > 8 ? (isOutpost ? 1 : 2) : 0)) * (has('austerity') ? 0.5 : 1))),
      pattern,
      traits,
      baseTraits,
      affixes,
      armor: has('armor') ? Math.max(2, Math.round(cfg.hp * extraScale * TRAIT_NUM.armorPctOfChapterHp)) : 0,
      bulwarkPct: has('bulwark') ? (isOutpost ? TRAIT_NUM.bulwarkPctOutpost : TRAIT_NUM.bulwarkPctBoss) : 0
    };
    // A saved encounter sequence owns its rule version. Never mutate shared templates.
    if (expedition) enc.expedition = true;
    if (!isOutpost && seq?.bossRules === 1 && chapter <= 8) reviseStoryBoss(enc);
    if (expedition) {
      if (elite) {
        enc.speedHits = 0;
        if (elite.elite === 3) enc.hitMult *= 1.5;
        if (elite.elite === 4) enc.frostGuardRounds = 2;
      } else if (isOutpost) {
        if (cycle.includes('siege')) enc.middleTrap = true;
        if (cycle.includes('multi')) {
          enc.hitMult /= RHYTHM.multiTotal;
          if (chapter >= 4) enc.multiShare = 0.35;
        }
        if (cycle.includes('chargehit')) enc.hitMult *= 1.2 / RHYTHM.chargeMult;
      }
    }
    enc.trait = describeEncounter(enc);
    return enc;
  }

  function reviseStoryBoss(enc) {
    const ch = enc.chapter;
    enc.rework = true;
    const actions = enc.cycle;
    // Only pre-expedition saves with bossRules=1 use a flat attack penalty.
    if (!enc.expedition) enc.oppressAtk = ch >= 7 ? 12 : ch >= 4 ? 10 : 8;
    if (actions.includes('oppress')) {
      // Queen folds pressure into curse. The tyrant already has passive pressure.
      enc.pressureOnCurse = enc.id === 'b_malyk' && !enc.traits.includes('oppress');
      actions.splice(actions.indexOf('oppress'), 1);
    }
    if (actions.includes('channel')) {
      actions.splice(actions.indexOf('channel'), 1);
      enc.channelPct = 0.06;
    }
    if (actions.includes('siege')) enc.middleTrap = true;
    if (actions.includes('multi') && ch >= 4) enc.multiShare = 0.35;
    if (actions.includes('thorns')) enc.thornDamage = 4 + Math.floor((ch - 1) / 2);
    if (enc.id === 'b_cindera') enc.purgeOnBurn = true;
    if (enc.id === 'b_sandpanther') enc.frostGuardRounds = 2;
    enc.pattern = actions;
  }

  function bossRuleHint(cfg, kind, round) {
    if (!cfg) return '';
    if (cfg.eliteHint) return cfg.eliteHint;
    if (cfg.frostGuardRounds && (!round || round <= cfg.frostGuardRounds)) return kind === 'weak' ? '免冻 · 回合末反击' : '前两回合免冻，可叠霜';
    if (cfg.purgeOnBurn && (!kind || kind === 'burn')) return '焚手回合末余毒减半';
    if (cfg.middleTrap && (!kind || kind === 'siege')) return '围堵 · 中路有人则下一击 +25%';
    if (cfg.pressureOnCurse && (!kind || kind === 'curse')) return cfg.expedition ? '留手威压 · 每层减攻 15%' : '诅咒附威压 · 留手减攻 ' + cfg.oppressAtk;
    if (cfg.channelPct && (!kind || kind === 'channel')) return '读条 1 回合 · 最多回复 ' + Math.round(cfg.channelPct * 100) + '%';
    if (cfg.multiShare && (!kind || kind === 'multi')) return '连斩每段可用 ' + Math.round(cfg.multiShare * 100) + '% 护盾';
    if (cfg.thornDamage && (!kind || kind === 'thorns')) return '每次出手反伤 ' + cfg.thornDamage;
    return '';
  }

  // 动作与常驻规则分开描述。还魂后循环会换位，按动作类型匹配招式。
  const ELITE_ACTION_TEXT = [
    { prep: '海盗停手一回合，下一招为重击。', heavy: '攻击小队 1 次。第 4 回合起伤害 +30%。' },
    { prep: '记录各阵位的攻击总伤害，标记伤害最高的阵位。', heavy: '受标记阵位的攻击伤害减半，随后照影师斩击小队。' },
    { prep: '补满 3 层熔甲，共减伤 60%。每次命中击碎 1 层，催化转毒的攻击除外。', heavy: '巨人保留余下的熔甲，重击小队 1 次。催化转毒的攻击不破甲。' },
    { prep: '鸣钟蓄势，连续鸣钟 2 次后发动钟震。', heavy: '钟震造成重击的 1.5 倍伤害。' },
    { prep: '禁卫架盾，下一招为重击。', heavy: '回合末重击小队 1 次。' },
    { prep: '巨蛇盘身，下一招为重击。', heavy: '回合末重击小队 1 次。' },
    { prep: '开始记录我方换牌次数，持续至追击结束。', heavy: '每多换 1 次牌，追击伤害 +20%。首次换牌除外，最多 +60%。' },
    { prep: '吞下手中攻击最高的队员，暂时移出手牌。', heavy: '重击小队 1 次，回合末归还仍被扣住的队员。' },
    { prep: '举锤蓄势，下一招为震盾。', heavy: '先移除我方当前护盾的 40%，再重击小队。' },
    { prep: '剑主寻敌，下一回合开始时选定目标。', heavy: '锁定手中攻击最高的队员。该队员上阵时，追影斩伤害 +50%。' },
    { prep: '重新点亮 3 盏魂灯。2 号位命中 2 次可灭中灯。飞刀和催化转毒的攻击不计入。', heavy: '1、3 号位各命中 1 次可灭对应侧灯，飞刀和催化转毒的攻击不计入。每盏余灯使齐射伤害 +25%。' },
    { prep: '祭司招魂，下一招为吸血斩。', drain: BOSS_ACTIONS.drain.desc }
  ];

  function bossActionText(cfg, kind) {
    const fallback = BOSS_ACTIONS[kind]?.desc || '';
    if (cfg.elite != null) return ELITE_ACTION_TEXT[cfg.elite]?.[kind] || fallback;
    if (kind === 'rob') {
      const cycle = cfg.cycle || cfg.pattern || [];
      const nextHit = cycle.slice(cycle.indexOf('rob') + 1).concat(cycle).find(k => HIT_ACTIONS.includes(k));
      const name = BOSS_ACTIONS[nextHit]?.name || '常规攻击';
      return '回合开始扣住手中攻击最高的队员。下次' + name + '伤害 +30%，该回合结束归还。' + (cycle.includes('weak') ? '期间的反击照常结算。' : '');
    }
    if (kind === 'oppress') {
      if (cfg.expedition) return '回合末，留手队员获得 1 层威压。每层使出手攻击降低 15%，本场最多 3 层。';
      const loss = cfg.oppressAtk || TRAIT_NUM.oppressAtk;
      return '回合末，留手队员本场攻击 −' + loss + '。' + (cfg.traits?.includes('oppress') ? '与威压特性同时生效时，合计 −' + (2 * loss) + '。' : '');
    }
    if (kind === 'curse' && cfg.pressureOnCurse) return fallback + (cfg.expedition
      ? '留手队员获得 1 层威压，每层使出手攻击降低 15%，本场最多 3 层。'
      : '留手队员本场攻击 −' + cfg.oppressAtk + '。');
    if (kind === 'multi' && (cfg.multiShare || (cfg.expedition && cfg.isOutpost))) {
      const share = Math.round((cfg.multiShare || RHYTHM.multiShieldShare) * 100);
      const total = cfg.expedition && cfg.isOutpost ? '总伤害相当于一次重击' : '总伤害为重击的 1.2 倍';
      return '连斩 4 段，' + total + '。每段均可用同一份护盾的 ' + share + '% 抵挡。';
    }
    if (cfg.expedition && cfg.isOutpost && kind === 'chargehit') return '满蓄力时造成重击的 1.2 倍伤害。蓄力耗尽时伤害为 0。';
    if (kind === 'siege' && cfg.middleTrap) return '回合末，若我方 2 号位有人，敌人下次常规攻击伤害 +25%。';
    if (kind === 'channel' && cfg.channelPct) return '读条 1 回合，回合末敌人最多回复 ' + Math.round(cfg.channelPct * 100) + '% 最大生命。本轮损失的生命越多，回复越少。';
    if (kind === 'shield' && cfg.shieldGain) return fallback.replace('获得魔盾', '获得 ' + cfg.shieldGain + ' 点魔盾');
    if (kind === 'thorns' && cfg.thornDamage) return thornsText(cfg.thornDamage);
    if (kind === 'burn' && cfg.purgeOnBurn) return fallback + '回合末结算毒伤后余毒减半，向上取整。当轮触发冰冻可打断清毒。';
    return fallback;
  }

  const INTENT_LABELS = Object.fromEntries(Object.entries(BOSS_ACTIONS).map(([k, a]) => [k, a.name]));

  // 名字下方那行短说明：特性 + 招式里的特殊招
  function describeEncounter(enc) {
    if (enc.eliteHint) return enc.title;
    const parts = (enc.traits || []).map((t) => (ENEMY_TRAITS[t] ? ENEMY_TRAITS[t].name : t));
    const special = [];
    for (const k of enc.cycle || enc.pattern || []) {
      if (k === 'heavy' || k === 'prep' || k === 'chargehit') continue;
      const lbl = INTENT_LABELS[k] || k;
      if (!special.includes(lbl)) special.push(lbl);
    }
    const all = parts.concat(special);
    return all.length ? all.join(' · ') : (enc.isOutpost ? '常规突袭' : '高伤重击');
  }

  function getWaveBoss(wave, stage = 'boss', seq = null) {
    return getStageEncounter(wave, stage, seq);
  }

  // 单位守值：印出来的数 + 每章基础成长（docs/设计-核心循环v2.md 7.4 节）
  function defBonusOf(state) {
    const ch = (state && (state.chapter || state.wave)) || 1;
    return Math.max(0, (ch - 1) * RHYTHM.defWaveGrowth);
  }
  function unitDefOf(h, state) {
    if (!h || h.isCurse) return 0;
    const tpl = ALL_HERO_MAP[h.tplId || h.id];
    // 只认模板上填写的守值（实例上可能存着旧公式算的数，忽略）；没填就按公式算
    const base = tpl && typeof tpl.def === 'number' ? tpl.def : defaultDef(tpl || h);
    return Math.max(0, Math.round(base + (h.defBonus || 0) + defBonusOf(state)));
  }
  // 速胜金：每提前一次出伤击杀 +2G
  function speedBonusOf(b) {
    if (!b) return 0;
    const cfg = b.bossCfg || {};
    if (cfg.expedition && Number.isInteger(cfg.elite)) return 0;
    const need = cfg.speedHits || (b.isOutpost ? RHYTHM.outpostSpeedHits : RHYTHM.speedHits);
    return Math.max(0, need - (b.hitsLanded || 0)) * RHYTHM.speedGoldPerHit;
  }

  let _uidSeq = 1;

  function syncHeroInscriptionFlags(h) {
    if (!h) return h;
    h.redSeal = h.soulSeal === 's_double';
    h.glassBlade = h.weaponRune === 'w_glass';
    h.greedBadge = h.soulSeal === 's_bounty';
    h.ironPlated = h.weaponRune === 'w_iron';
    return h;
  }

  function normalizeHeroInscriptions(h) {
    if (!h) return h;
    if (h.soulSeal === undefined) {
      h.soulSeal = h.redSeal ? 's_double' : h.greedBadge ? 's_bounty' : null;
    }
    if (h.weaponRune === undefined) {
      h.weaponRune = h.glassBlade ? 'w_glass' : h.ironPlated ? 'w_iron' : null;
    }
    if (h.customTheme && THEMES[h.customTheme]) {
      h.theme = h.customTheme;
    }
    return syncHeroInscriptionFlags(h);
  }

  function equipWeaponRune(h, runeId) {
    if (!h) return null;
    normalizeHeroInscriptions(h);
    const prev = h.weaponRune || null;
    if (prev === 'w_hone' && runeId !== 'w_hone') {
      h.atk = Math.max(0, (h.atk || 0) - INS_NUM.honeAtk);
    }
    if (prev !== 'w_hone' && runeId === 'w_hone') {
      h.atk = (h.atk || 0) + INS_NUM.honeAtk;
    }
    h.weaponRune = runeId || null;
    syncHeroInscriptionFlags(h);
    return prev;
  }

  function equipSoulSeal(h, sealId) {
    if (!h) return null;
    normalizeHeroInscriptions(h);
    const prev = h.soulSeal || null;
    h.soulSeal = sealId || null;
    syncHeroInscriptionFlags(h);
    return prev;
  }

  function equipInscriptionOnHero(h, insOrId) {
    const ins = typeof insOrId === 'string' ? getInscription(insOrId) : insOrId;
    if (!h || !ins) return null;
    if (ins.slot === 'weapon') return equipWeaponRune(h, ins.id);
    if (ins.slot === 'soul') return equipSoulSeal(h, ins.id);
    return null;
  }

  function getHeroInscriptions(h) {
    if (!h) return [];
    normalizeHeroInscriptions(h);
    const out = [];
    if (h.weaponRune && INSCRIPTION_MAP[h.weaponRune]) out.push(INSCRIPTION_MAP[h.weaponRune]);
    if (h.soulSeal && INSCRIPTION_MAP[h.soulSeal]) out.push(INSCRIPTION_MAP[h.soulSeal]);
    return out;
  }

  // 单位实例：模板字段 + uid + 当前攻击 + 计数器 fx + 双槽铭文。效果本身不拷贝，始终按 tplId 查模板（存档更小、改表即生效）
  function makeHeroInstance(tplIdOrObj, overrides = {}) {
    const tpl = typeof tplIdOrObj === 'string' ? ALL_HERO_MAP[tplIdOrObj] : tplIdOrObj;
    const baseAtk = tpl.atk || 0;
    const { effects, note, ...rest } = tpl;
    const weaponRune = overrides.weaponRune !== undefined
      ? overrides.weaponRune
      : overrides.glassBlade ? 'w_glass' : overrides.ironPlated ? 'w_iron' : null;
    const soulSeal = overrides.soulSeal !== undefined
      ? overrides.soulSeal
      : overrides.redSeal ? 's_double' : overrides.greedBadge ? 's_bounty' : null;
    const customTheme = overrides.customTheme || null;
    const inst = {
      ...rest,
      ...(tpl.kind === 'starter' ? { baseLv: 1 } : {}),
      uid: 'u14_' + (_uidSeq++) + '_' + Math.random().toString(36).slice(2, 6),
      tplId: tpl.id,
      baseAtk,
      atk: baseAtk + (overrides.bonusAtk || 0),
      fx: overrides.fx ? JSON.parse(JSON.stringify(overrides.fx)) : {},
      weaponRune,
      soulSeal,
      customTheme
    };
    if (customTheme && THEMES[customTheme]) inst.theme = customTheme;
    return syncHeroInscriptionFlags(inst);
  }

  // 镜像卷：复制单位、永久成长和流派，不复制兵纹 / 魂印（docs/设计-铭文与传说.md 3.5；想要铭文用拓印卷）
  function cloneHeroInstance(src) {
    normalizeHeroInscriptions(src);
    const inst = makeHeroInstance(src.tplId, {
      bonusAtk: (src.atk || 0) - (src.baseAtk || 0),
      fx: src.fx,
      weaponRune: null,
      soulSeal: null,
      customTheme: src.customTheme || null
    });
    // 新入队的永久复制只保留当前幕的底级。受训资格属于原卡。
    if (src.journeyBaseLv) {
      inst.baseLv = inst.journeyBaseLv = src.journeyBaseLv;
      window.MT.JourneyCamp?.refresh(inst);
    }
    return inst;
  }

  // 战斗中的影子、残影和临时手牌复制共用原卡的有效技能。
  function inheritJourneySkill(src, inst) {
    if (!src.journeyBaseLv && !src.journeyTrained && !src.journeyGoldOnce) return;
    if (src.journeyBaseLv) inst.journeyBaseLv = src.journeyBaseLv;
    if (src.journeyTrained) inst.journeyTrained = true;
    if (src.journeyGoldOnce) inst.journeyGoldOnce = true;
    window.MT.JourneyCamp?.refresh(inst);
  }

  function makePhantomInstance(src) {
    normalizeHeroInscriptions(src);
    const inst = makeHeroInstance(src.tplId || src.id, {
      bonusAtk: (src.atk || 0) - (src.baseAtk || 0),
      fx: {},
      weaponRune: src.weaponRune || null,
      soulSeal: null,
      customTheme: src.customTheme || null
    });
    inst.isTemporary = true;
    inst.isPhantom = true;
    inheritJourneySkill(src, inst);
    const baseShort = String(src.shortName || src.name || '').replace(/·残影$/, '');
    inst.shortName = `${baseShort}·残影`;
    inst.name = `${String(src.name || baseShort).replace(/·残影$/, '')}·残影`;
    return inst;
  }

  // 影子牌（换牌流开局抽牌堆补给等）：本场临时、基础攻击、不继承铭文/永久成长、离场后下次洗牌消散
  function makeShadowInstance(src) {
    normalizeHeroInscriptions(src);
    const inst = makeHeroInstance(src.tplId || src.id, {
      bonusAtk: 0,
      fx: {},
      weaponRune: null,
      soulSeal: null,
      customTheme: src.customTheme || null
    });
    if (src.kind === 'starter' && src.baseLv) inst.baseLv = src.baseLv;
    inst.isTemporary = true;
    inst.isShadow = true;
    inheritJourneySkill(src, inst);
    const baseShort = String(src.shortName || src.name || '').replace(/·影$/, '');
    inst.shortName = `${baseShort}·影`;
    inst.name = `${String(src.name || baseShort).replace(/·影$/, '')}·影`;
    return inst;
  }

  // 单位是否已成长（攻击变高或有永久计数），给界面打「已成长」标
  function heroHasGrown(h) {
    if (!h) return false;
    if ((h.atk || 0) > (h.baseAtk || 0)) return true;
    return Object.keys(h.fx || {}).some((k) => !k.startsWith('@') && !k.includes('#') && Number(h.fx[k]) > 0);
  }

  // 刷新存档里的模板字段（改表后旧存档也能看到新文案/新派生信息，同时保留转职流派与双槽铭文）
  function refreshHeroFromTpl(h) {
    const tpl = ALL_HERO_MAP[h.tplId || h.id];
    if (!tpl) return false;
    const savedCustomTheme = h.customTheme || null;
    const { effects, note, atk, ...rest } = tpl;
    Object.assign(h, rest, { tplId: tpl.id, baseAtk: atk || 0 });
    if (savedCustomTheme && THEMES[savedCustomTheme]) {
      h.customTheme = savedCustomTheme;
      h.theme = savedCustomTheme;
    }
    if (!h.fx) h.fx = {};
    normalizeHeroInscriptions(h);
    if (h.journeyBaseLv || h.journeyTrained || h.journeyGoldOnce) window.MT.JourneyCamp?.refresh(h);
    return true;
  }

  // 晋升卷跳两阶（2026-12-02 平衡第二批；原 C→B、B→A、A→S，实测随机换掉好卡后是负收益）
  const PROMOTE_NEXT_TIER = { C: 'A', B: 'S', A: 'SSS', S: 'SSS' };
  // 单位只显示三档（docs/设计-单位重做.md R1）：S 和 SSS 都是「传说」，样式统一用 SSS 那一套
  const UNIT_TIER_VIEW = {
    C: { label: '基础', cls: 'C' }, B: { label: '普通', cls: 'B' }, A: { label: '稀有', cls: 'A' },
    S: { label: '传说', cls: 'SSS' }, SSS: { label: '传说', cls: 'SSS' }
  };
  function unitTierLabel(t) { return (UNIT_TIER_VIEW[t] && UNIT_TIER_VIEW[t].label) || t || ''; }
  function unitTierCls(t) { return (UNIT_TIER_VIEW[t] && UNIT_TIER_VIEW[t].cls) || t || 'B'; }
  const isLegendTier = (t) => t === 'S' || t === 'SSS';

  // ---- 卡面金色数字（docs/设计-铭文与传说.md 3.4）----
  // 描述模板 descTpl 里的占位符：{行号:数}（加法数字）、{行号:×数}（倍率）、{行号:#数}（每回合次数）；行号从 1 开始，对应 effects。
  // 返回带标记的纯文本：被放大的数字包在 … 里，渲染层在 richText 之后换成金色。
  const GOLD_OPEN = '', GOLD_CLOSE = '';
  function fmtNum(x) { return String(+Number(x).toFixed(2)); }
  function unitInsAmp(h, previewIns) {
    const w = previewIns && previewIns.startsWith('w_') ? previewIns : (h && h.weaponRune);
    const so = previewIns && previewIns.startsWith('s_') ? previewIns : (h && h.soulSeal);
    return { solar: w === 'w_solar' || so === 's_solar', res: so === 's_resonance' && !(h && h.isTemporary) };
  }
  function skillTemplate(h) {
    if (!h) return null;
    return (h.journeyTrained && window.MT.JourneyCamp?.trainedTemplate(h)) || ALL_HERO_MAP[h.tplId || h.id] || h;
  }
  function unitEffects(h) { return skillTemplate(h)?.effects || []; }
  function unitDescTpl(h) {
    if (h?.journeyBaseLv) return h.descTpl || h.desc;
    const t = skillTemplate(h);
    const text = t?.descTpl || h?.desc || t?.desc || '';
    return h?.journeyGoldOnce ? text + '金币每战限领一次。' : text;
  }
  // 这张卡能不能吃到某条放大铭文（刻印预览里的「用不上」）
  function unitInsUsable(h, insId) {
    const FX = window.MT.V14_FX; if (!FX) return true;
    const effs = unitEffects(h);
    if (insId === 'w_solar') return effs.some((e) => FX.solarRow(e));
    if (insId === 's_resonance') return effs.some((e) => FX.inResonanceScope(e));
    return true;
  }
  function unitDescMarked(h, previewIns) {
    const tpl = unitDescTpl(h);
    const FX = window.MT.V14_FX;
    const effs = unitEffects(h);
    const amp = unitInsAmp(h, previewIns);
    return tpl.replace(/\{(\d+):([×#]?)(-?[\d.]+)\}/g, (m, row, kind, numStr) => {
      const base = Number(numStr);
      const e = effs[Number(row) - 1];
      if (!FX || !e) return kind === '×' ? fmtNum(base) : fmtNum(base);
      let out = null;
      if (amp.solar && FX.solarRow(e)) {
        if (kind === '×') out = fmtNum(base > 1 ? 1 + (base - 1) * 2 : base);
        else if (kind === '') out = fmtNum(base > 0 ? base * 2 : base);
      } else if (amp.res && FX.inResonanceScope(e)) {
        if (kind === '×') out = fmtNum(Math.pow(base, 2));
        else if (kind === '#') out = fmtNum(base * 2);
        else if (e.action === '倍率') return `${fmtNum(base)}${GOLD_OPEN}（生效2次）${GOLD_CLOSE}`;
        else out = fmtNum(base * 2);
      }
      return out == null ? fmtNum(base) : `${GOLD_OPEN}${out}${GOLD_CLOSE}`;
    });
  }

  function getPromoteCandidates(h) {
    if (!h) return [];
    const nextTier = PROMOTE_NEXT_TIER[h.tier];
    if (!nextTier) return [];
    const th = h.customTheme || h.theme || 'core';
    // 晋升到传说：S、SSS 都算（三档后有的流派没有 S 档）
    const fits = (t) => (isLegendTier(nextTier) ? isLegendTier(t.tier) && t.tier !== h.tier : t.tier === nextTier);
    const sameTheme = SHOP_HEROES.filter((t) => fits(t) && t.theme === th && t.id !== h.tplId);
    return sameTheme.length > 0 ? sameTheme : SHOP_HEROES.filter((t) => fits(t) && t.id !== h.tplId);
  }

  // 熔铸卷（docs/设计-铭文重写.md 第 7 节）：两张同名队员合成一张，攻击相加、铭文合并、升一档
  const FUSE_NEXT_TIER = { C: 'B', B: 'A', A: 'S', S: 'SSS', SSS: 'SSS' };
  function getFusePartner(roster, h) {
    if (!h || !Array.isArray(roster)) return null;
    const key = h.tplId || h.id;
    return roster.find((x) => x && x !== h && (x.tplId || x.id) === key && !x.isTemporary) || null;
  }
  function fuseHeroes(roster, h) {
    const partner = getFusePartner(roster, h);
    if (!partner) return null;
    h.atk = (h.atk || 0) + (partner.atk || 0);
    if (!h.weaponRune && partner.weaponRune) h.weaponRune = partner.weaponRune;
    if (!h.soulSeal && partner.soulSeal) h.soulSeal = partner.soulSeal;
    if (partner.baseLv && (!h.baseLv || partner.baseLv > h.baseLv)) h.baseLv = partner.baseLv;
    if (partner.journeyTrained) inheritJourneySkill(partner, h);
    h.tier = FUSE_NEXT_TIER[h.tier] || h.tier;
    h.fused = (h.fused || 0) + 1 + (partner.fused || 0);
    const i = roster.indexOf(partner);
    if (i >= 0) roster.splice(i, 1);
    return partner;
  }

  function canPromoteHero(h) {
    return getPromoteCandidates(h).length > 0;
  }

  function promoteHeroInstance(h) {
    const cands = getPromoteCandidates(h);
    if (!cands.length) return null;
    normalizeHeroInscriptions(h);
    const chosen = cands[Math.floor(Math.random() * cands.length)];
    const savedWeapon = h.weaponRune || null;
    const savedSoul = h.soulSeal || null;
    const savedCustomTheme = h.customTheme || null;
    const honeBonus = savedWeapon === 'w_hone' ? INS_NUM.honeAtk : 0;
    const grown = Math.max(0, (h.atk || 0) - (h.baseAtk || 0) - honeBonus);
    const { effects, note, atk, ...rest } = chosen;
    Object.assign(h, rest, {
      tplId: chosen.id,
      baseAtk: atk || 0,
      atk: (atk || 0) + grown + honeBonus,
      fx: {},
      weaponRune: savedWeapon,
      soulSeal: savedSoul,
      customTheme: savedCustomTheme
    });
    if (savedCustomTheme && THEMES[savedCustomTheme]) h.theme = savedCustomTheme;
    syncHeroInscriptionFlags(h);
    if (h.journeyBaseLv || h.journeyTrained) window.MT.JourneyCamp?.refresh(h);
    return chosen;
  }

  function getConvertCandidates(h, targetTheme) {
    if (!h || !targetTheme || !THEMES[targetTheme] || h.theme === targetTheme) return [];
    const destTier = h.tier === 'C' ? 'B' : h.tier;
    return SHOP_HEROES.filter((t) => t.theme === targetTheme && t.tier === destTier && t.id !== h.tplId);
  }

  function canConvertHeroToTheme(h, targetTheme) {
    return getConvertCandidates(h, targetTheme).length > 0;
  }

  function convertHeroInstance(h, targetTheme) {
    const cands = getConvertCandidates(h, targetTheme);
    if (!cands.length) return null;
    normalizeHeroInscriptions(h);
    const chosen = cands[Math.floor(Math.random() * cands.length)];
    const savedWeapon = h.weaponRune || null;
    const savedSoul = h.soulSeal || null;
    const honeBonus = savedWeapon === 'w_hone' ? INS_NUM.honeAtk : 0;
    const grown = Math.max(0, (h.atk || 0) - (h.baseAtk || 0) - honeBonus);
    const { effects, note, atk, ...rest } = chosen;
    Object.assign(h, rest, {
      tplId: chosen.id,
      baseAtk: atk || 0,
      atk: (atk || 0) + grown + honeBonus,
      fx: {},
      weaponRune: savedWeapon,
      soulSeal: savedSoul,
      customTheme: null
    });
    syncHeroInscriptionFlags(h);
    if (h.journeyBaseLv || h.journeyTrained) window.MT.JourneyCamp?.refresh(h);
    return chosen;
  }

  function canRubFromTo(src, dst) {
    if (!src || !dst || src === dst || src.uid === dst.uid) return false;
    normalizeHeroInscriptions(src);
    normalizeHeroInscriptions(dst);
    return (Boolean(src.weaponRune) && !dst.weaponRune) || (Boolean(src.soulSeal) && !dst.soulSeal);
  }

  function getRubbingTargets(roster, srcHero) {
    return (roster || []).filter((dst) => canRubFromTo(srcHero, dst));
  }

  function getRubbingSources(roster) {
    return (roster || []).filter((src) => getRubbingTargets(roster, src).length > 0);
  }

  const MIN_DECK = 8; // 牌组下限（删卡类秘卷不能删到 8 张以下）

  // 返回空串表示可选。抽包、开包复核与目标页使用同一套条件。
  function inscriptionBlockReason(h, ins) {
    const weapon = ins.slot === 'weapon';
    if ((weapon || ['s_vanguard', 's_bounty', 's_frenzy', 's_double', 's_solar'].includes(ins.id))
        && window.MT.V14_FX?.unitHasMod(h, '不攻击')) return '辅助不攻击';
    if ((weapon ? h.weaponRune : h.soulSeal) === ins.id) return weapon ? '已刻此兵纹' : '已刻此魂印';
    return unitInsUsable(h, ins.id) ? '' : '无可放大的效果';
  }

  function isInscriptionUsable(insOrId, roster = [], activeThemes = [], run = null) {
    const ins = typeof insOrId === 'string' ? getInscription(insOrId) : insOrId;
    if (!ins || !Array.isArray(roster) || roster.length === 0) return false;
    if (ins.slot === 'weapon' || ins.slot === 'soul') {
      if (roster.some(h => !inscriptionBlockReason(h, ins))) return true;
      // 塞拉也可直接刻到站位，已刻同一铭文的站位除外。
      const key = ins.slot === 'weapon' ? 'w' : 's';
      return !!run?.hero?.evoFx?.slotEngrave && [0, 1, 2].some(i => run.slotRunes?.[i]?.[key] !== ins.id);
    }
    // 牌组下限 8 张（docs/设计-铭文重写.md 4.1 节）：牌组接近手牌上限时每手都是同样的牌
    if (ins.id === 'sc_banish' || ins.id === 'sc_dismiss' || ins.id === 'sc_inherit') {
      return roster.length >= MIN_DECK + 1;
    }
    if (ins.id === 'sc_convert') {
      const ths = Array.isArray(activeThemes) && activeThemes.length > 0 ? activeThemes : ['discard', 'poison', 'frost'];
      return roster.some((h) => ths.some((th) => canConvertHeroToTheme(h, th)));
    }
    if (ins.id === 'sc_rubbing') {
      return getRubbingSources(roster).length > 0;
    }
    if (ins.id === 'sc_promote') {
      return roster.some((h) => canPromoteHero(h));
    }
    if (ins.id === 'sc_fuse') {
      return roster.length >= MIN_DECK + 1 && roster.some((h) => getFusePartner(roster, h));
    }
    return true;
  }

  // 铭文出现规则（体系重做，docs/设计-铭文重写.md 第 8 节）：
  // - 每个选项先按类别抽（兵纹 40 / 魂印 35 / 秘卷 25），再在类别里按档位抽
  // - 每个铭文匣最多 1 张秘卷；删牌类（驱逐、传功、遣散）权重低，牌组 ≤ 9 张时不出
  const INSCRIPTION_SLOT_WEIGHTS = { weapon: 40, soul: 35, scroll: 25 };
  const REMOVAL_SCROLLS = ['sc_banish', 'sc_inherit', 'sc_dismiss'];
  function rollInscriptionPackIds(roster = [], activeThemes = [], count = 2, isBig = false, excludeIds = [], run = null, previous = null) {
    const used = new Set(excludeIds || []);
    const deckSize = Array.isArray(roster) ? roster.length : 0;
    let legal = INSCRIPTIONS.filter((ins) => !ins.legacy && !used.has(ins.id) && isInscriptionUsable(ins, roster, activeThemes, run)
      && !(REMOVAL_SCROLLS.includes(ins.id) && deckSize <= MIN_DECK + 1));
    // 重抽时先用新候选。旧包的秘卷不占新包的秘卷名额，大包仍保留首张高阶规则。
    if (previous?.size) {
      const fresh = legal.filter(ins => !previous.has(ins.id));
      const high = ins => ins.tier === 'S' || ins.tier === 'SSS';
      const room = fresh.filter(ins => ins.slot !== 'scroll').length + Number(fresh.some(ins => ins.slot === 'scroll'));
      if (room >= count && (!isBig || fresh.some(high) || !legal.some(high))) legal = fresh;
    }
    const picked = [];
    let scrolls = (excludeIds || []).filter((id) => { const x = getInscription(id); return x && x.slot === 'scroll'; }).length;
    const weightOf = (x, weightMap) => (weightMap[x.tier] || 10) * (REMOVAL_SCROLLS.includes(x.id) ? 0.4 : 1);
    const pickOneIns = (pool, weightMap) => RNG.pickWeighted(
      pool,
      (x) => weightOf(x, weightMap),
      1,
      { exclude: used, filter: (x) => !(x.slot === 'scroll' && scrolls >= 1) }
    )[0] || null;
    const take = (item) => { used.add(item.id); picked.push(item.id); if (item.slot === 'scroll') scrolls += 1; };
    if (isBig && count > 0) {
      const highPool = legal.filter((x) => x.tier === 'S' || x.tier === 'SSS');
      const first = pickOneIns(highPool.length ? highPool : legal, INSCRIPTION_BIG_FIRST_WEIGHTS);
      if (first) take(first);
    }
    while (picked.length < count) {
      const slots = Object.keys(INSCRIPTION_SLOT_WEIGHTS).filter((sl) => legal.some((x) => x.slot === sl && !used.has(x.id)) && !(sl === 'scroll' && scrolls >= 1));
      if (!slots.length) break;
      const slot = RNG.pickWeighted(slots, (sl) => INSCRIPTION_SLOT_WEIGHTS[sl], 1)[0] || slots[0];
      const next = pickOneIns(legal.filter((x) => x.slot === slot), INSCRIPTION_TIER_WEIGHTS);
      if (!next) break;
      take(next);
    }
    return picked;
  }

  // 招募自带铭文只带兵纹（魂印决定「这张卡加入哪个玩法」，由玩家自己选；docs/设计-铭文重写.md 8.3）
  function rollRandomEquipInscription(allowFragile = false) {
    const pool = INSCRIPTIONS.filter((x) => x.slot === 'weapon' && !x.legacy && (allowFragile || x.id !== 'w_glass'));
    return RNG.pickByTier(pool, 'equipWeaponRune', 1, { defaultWeight: 10 })[0] || pool[0];
  }

  function grantRandomInscriptions(roster, count = 1) {
    const list = (roster || []).slice();
    list.forEach(normalizeHeroInscriptions);
    list.sort((a, b) => ((a.weaponRune ? 1 : 0) + (a.soulSeal ? 1 : 0)) - ((b.weaponRune ? 1 : 0) + (b.soulSeal ? 1 : 0)));
    let applied = 0;
    for (const h of list) {
      if (applied >= count) break;
      const openSlots = [];
      if (!h.weaponRune) openSlots.push('weapon');
      if (!h.soulSeal) openSlots.push('soul');
      if (!openSlots.length) continue;
      const targetSlot = openSlots[Math.floor(Math.random() * openSlots.length)];
      const pool = INSCRIPTIONS.filter((x) => x.slot === targetSlot && x.id !== 'w_glass' && x.tier !== 'SSS');
      if (!pool.length) continue;
      const pick = pool[Math.floor(Math.random() * pool.length)];
      equipInscriptionOnHero(h, pick);
      applied += 1;
    }
    return applied;
  }

  // === 24 枚正交像素铭文专属图标（三套器型剪影：兵纹盾板 / 魂印八角印 / 秘卷竹简，与秘宝 0 重合）===
  const INS_FRAMES = {
    weapon: [
      '..############..',
      '.#ffffffffffff#.',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '#fbbbbbbbbbbbbd#',
      '.#dbbbbbbbbbbd#.',
      '..#dbbbbbbbbd#..',
      '...##dddddd##...',
      '.....######.....',
      '................'
    ],
    soul: [
      '....########....',
      '..##ffffffff##..',
      '.#ffbbbbbbbbff#.',
      '.#fbbbbbbbbbbf#.',
      '#ffbbbbbbbbbbff#',
      '#ffbbbbbbbbbbff#',
      '#ffbbbbbbbbbbff#',
      '#ffbbbbbbbbbbff#',
      '#ffbbbbbbbbbbff#',
      '#ffbbbbbbbbbbff#',
      '#ffbbbbbbbbbbff#',
      '#ffbbbbbbbbbbff#',
      '.#fbbbbbbbbbbf#.',
      '.#ddbbbbbbbbdd#.',
      '..##dddddddd##..',
      '....########....'
    ],
    scroll: [
      '................',
      '################',
      '#hhrrrrrrrrrrhh#',
      '################',
      '..#fbbbbbbbbf#..',
      '..#fbbbbbbbbf#..',
      '..#fbbbbbbbbf#..',
      '..#fbbbbbbbbf#..',
      '..#fbbbbbbbbf#..',
      '..#fbbbbbbbbf#..',
      '..#fbbbbbbbbf#..',
      '..#fbbbbbbbbf#..',
      '################',
      '#hhrrrrrrrrrrhh#',
      '################',
      '................'
    ]
  };

  const INS_GLYPHS_8 = {
    w_blood:  ['.....221', '....211.', '...211..', '..2113..', '.311.1..', '33..213.', '3...113.', '.....3..'],
    w_solar:  ['.2.22.2.', '2.2112.2', '.212213.', '21222213', '21222213', '.312213.', '3.3113.3', '.3.33.3.'],
    s_volley: ['..22..22', '.211..11', '211.211.', '..3.11..', '...31...', '..3..3..', '.3....3.', '........'],
    s_exit:   ['...22...', '..2112..', '.212212.', '.211113.', '..2113..', '...11...', '..2..3..', '.3....3.'],
    // 兵纹 8 枚
    w_hone:   ['......22', '.....212', '....211.', '...211..', '..311...', '.331....', '33..1111', '3...3333'],
    w_iron:   ['.221111.', '21122113', '21222213', '11122113', '11122113', '.112213.', '..1113..', '...13...'],
    w_vuln:   ['1..22..1', '.1.22.1.', '..1..1..', '22.22.22', '22.22.22', '..1..1..', '.1.33.1.', '1..33..1'],
    w_lucky:  ['.222221.', '21111113', '21221213', '21111113', '21122113', '21211213', '11111113', '.333333.'],
    w_poison: ['...21...', '...21...', '..2113..', '.212113.', '21211113', '21111113', '.111113.', '..3113..'],
    w_frost:  ['...22...', '1..22..1', '.121121.', '22122122', '22122122', '.121121.', '1..33..1', '...33...'],
    w_glass:  ['......22', '.....221', '....221.', '...211..', '..211.2.', '.321..1.', '33....3.', '3.......'],
    w_volley: ['..22..22', '.211..11', '211.211.', '..3.11..', '...31...', '..3..3..', '.3....3.', '........'],
    // 魂印 8 枚
    s_vanguard: ['...22...', '..2112..', '.212212.', '211..113', '..2112..', '.212213.', '211..113', '3......3'],
    s_bounty:   ['..2211..', '.211113.', '211..113', '21....13', '21....13', '111..113', '.111113.', '..3333..'],
    s_tactic:   ['.2222...', '21112.2.', '21113212', '21113111', '.3333.2.', '..22221.', '..31113.', '........'],
    s_temper:   ['...22...', '..2112..', '..2113..', '.212213.', '.112213.', '22111122', '11111113', '.333333.'],
    s_frenzy:   ['.2....2.', '212..212', '21122113', '11211213', '11122113', '.111113.', '..1331..', '..3..3..'],
    s_double:   ['..22....', '.2112...', '2122122.', '.2112112', '.3112212', '..332113', '.....33.', '........'],
    s_solar:    ['.2.22.2.', '2.2112.2', '.212213.', '21222213', '21222213', '.312213.', '3.3113.3', '.3.33.3.'],
    s_resonance: ['..2222..', '.2....2.', '2..11..2', '2.1..1.3', '2.1..1.3', '2..11..3', '.2....3.', '..3333..'],
    s_phantom:  ['.222....', '2111222.', '21212113', '21111213', '.1111113', '.2.21113', '....1.1.', '........'],
    // 秘卷 8 枚
    sc_banish:  ['2......1', '.2....1.', '..2..1..', '...21...', '...12...', '..1..3..', '.1....3.', '1......3'],
    sc_drill:   ['2......2', '12....21', '.12..21.', '..1221..', '..2112..', '.31..13.', '33....33', '........'],
    sc_convert: ['..2211..', '.21..13.', '21....13', '21.22.13', '13.22.12', '13....12', '.31..12.', '..3322..'],
    sc_rubbing: ['222.....', '212.111.', '222.121.', '....111.', '.222....', '.212.333', '.222.313', '.....333'],
    sc_dismiss: ['..2222..', '.211113.', '21122113', '11122113', '.311113.', '...22...', '..2112..', '...22...'],
    sc_inherit: ['...22...', '..2112..', '..2222..', '...11...', '..1221..', '.112213.', '.111113.', '..3333..'],
    sc_mirror:  ['221..122', '211..113', '212..213', '211..113', '211..113', '212..213', '111..113', '331..133'],
    sc_promote: ['...22...', '..2112..', '.212212.', '211..113', '...22...', '..2112..', '.211113.', '111..113'],
    sc_fuse:    ['2......2', '12....21', '.12..21.', '..1221..', '...22...', '..2112..', '.211113.', '..3333..']
  };

  const INS_PNG_IDS = new Set([
    'w_hone', 'w_iron', 'w_vuln', 'w_lucky', 'w_poison', 'w_frost', 'w_glass', 'w_blood', 'w_solar',
    's_vanguard', 's_tactic', 's_temper', 's_frenzy', 's_double', 's_phantom', 's_volley', 's_exit', 's_bounty',
    'sc_banish', 'sc_drill', 'sc_convert', 'sc_rubbing', 'sc_fuse', 'sc_inherit', 'sc_mirror', 'sc_promote', 'sc_dismiss'
  ]);
  const _insSvgBodyCache = {};
  function renderInscriptionSvg(insOrId, cls = '') {
    const ins = typeof insOrId === 'string' ? getInscription(insOrId) : insOrId;
    if (!ins) return '';
    if (INS_PNG_IDS.has(ins.id)) {
      return `<img class="ins-px-svg ${cls}" src="./assets/icons/ins_${ins.id}.png?v=1" alt="" draggable="false" style="object-fit:contain;image-rendering:pixelated;" />`;
    }
    if (!_insSvgBodyCache[ins.id]) {
      const slot = ins.slot || 'soul';
      const frame = INS_FRAMES[slot] || INS_FRAMES.soul;
      const glyph = INS_GLYPHS_8[ins.id] || INS_GLYPHS_8.s_double;
      const pal = slot === 'weapon'
        ? { '#': '#090b12', f: '#556892', b: '#1b2234', d: '#101522', '1': ins.color, '2': '#fffdf5', '3': ins.shade || '#2c5480' }
        : slot === 'scroll'
        ? { '#': '#0a0705', h: '#ffe89e', r: '#c98a2e', f: ins.color, b: '#221a2e', '1': ins.color, '2': '#fffdf5', '3': ins.shade || '#6e3a8c' }
        : { '#': '#0b0610', f: ins.color, b: '#221124', d: ins.shade || '#6b1d3a', '1': ins.color, '2': '#fffdf5', '3': ins.shade || '#6b1d3a' };
      const rects = [];
      for (let y = 0; y < 16; y++) {
        const fRow = frame[y] || '................';
        let x = 0;
        while (x < 16) {
          let ch = fRow[x] || '.';
          if (y >= 4 && y < 12 && x >= 4 && x < 12) {
            const gch = (glyph[y - 4] && glyph[y - 4][x - 4]) || '.';
            if (gch !== '.') ch = gch;
          }
          const fill = pal[ch];
          if (!fill) { x += 1; continue; }
          let w = 1;
          while (x + w < 16) {
            let nch = fRow[x + w] || '.';
            if (y >= 4 && y < 12 && (x + w) >= 4 && (x + w) < 12) {
              const ng = (glyph[y - 4] && glyph[y - 4][x + w - 4]) || '.';
              if (ng !== '.') nch = ng;
            }
            if (pal[nch] !== fill) break;
            w += 1;
          }
          rects.push(`<rect x="${x}" y="${y}" width="${w}" height="1" fill="${fill}"/>`);
          x += w;
        }
      }
      _insSvgBodyCache[ins.id] = rects.join('');
    }
    const c = `v14-ins-px-svg ins-slot-${ins.slot || 'soul'} ${cls}`.trim();
    return `<svg class="${c}" viewBox="0 0 16 16" shape-rendering="crispEdges" aria-hidden="true">${_insSvgBodyCache[ins.id]}</svg>`;
  }

  function makeRelicInstance(tpl) {
    const { effects, note, ...rest } = tpl;
    return {
      ...rest,
      uid: 'r14_' + (_uidSeq++) + '_' + Math.random().toString(36).slice(2, 6),
      state: tpl.initState ? tpl.initState() : {}
    };
  }

  // 初始牌组（体系重做 · 基础卡，docs/设计-基础卡.md）：5 张通用基础卡 + 本局 3 个流派各 1 张学徒
  const BASE_CARD_IDS = ['st_blade', 'st_blade', 'st_guard', 'st_scout', 'st_drummer']; // 基础卡第二版：剑客 ×2（docs/设计-基础卡.md）
  function createStarterRoster(activeThemes = []) {
    const ids = BASE_CARD_IDS.slice();
    for (const th of (activeThemes || []).slice(0, 3)) {
      const id = 'st_app_' + th;
      if (ALL_HERO_MAP[id]) ids.push(id);
    }
    while (ids.length < MIN_DECK) ids.push('st_blade');
    return ids.map((id) => makeHeroInstance(id));
  }

  // 每打赢一个首领，所有基础卡升 1 级（最多 8 级）；返回升级了的卡
  const BASE_MAX_LV = 8;
  function levelUpBaseCards(roster = []) {
    const up = [];
    for (const h of roster || []) {
      if (!h || h.kind !== 'starter') continue;
      const lv = h.baseLv || 1;
      if (lv >= BASE_MAX_LV) continue;
      h.baseLv = lv + 1;
      up.push(h);
    }
    return up;
  }

  // 单位（招募包）按三档权重 × 通用系数抽（docs/设计-单位重做.md R5）；秘宝等其他池仍按 TIERS 权重
  function unitPickWeight(x) {
    const P = (RNG && RNG.PROFILES) || {};
    const w = (P.shopUnit && P.shopUnit[x.tier]) || 0;
    return w * (x.theme === 'core' ? (P.shopUnitCoreMult == null ? 1 : P.shopUnitCoreMult) : 1);
  }
  function weightedPick(pool, count, excludeIds = new Set()) {
    // 每件秘宝独立调节货架权重，保留原品阶、价格和招募权重。
    return RNG.pickWeighted(pool, x => x.kind === 'shop' ? unitPickWeight(x)
      : (TIERS[x.tier]?.weight || 20) * (x.shopMult ?? 1), count, { exclude: excludeIds });
  }

  // 只看本局开放的流派，不按持有队员或主将追投。通用的紫翼机甲卫也需要两派同时开放。
  const recruitPairs = {
    u_poi_plaguerat: ['discard', 'poison'],
    u_frz_warden: ['discard', 'frost'],
    u_poi_apothecary: ['hand', 'poison'],
    u_frz_wisp: ['hand', 'frost'],
    u_sac_fodder: ['summon', 'discard'],
    u_hnd_bard: ['summon', 'hand'],
    u_dic_luckycat: ['hand', 'dice']
  };
  function pickRecruits(pool, count, run, excludeIds = new Set()) {
    if (run.isTutorial || run.endless || run.explore || run.kings) return weightedPick(pool, count, excludeIds);
    const active = new Set(run.activeThemes);
    const boosted = h => recruitPairs[h.id]?.every(t => active.has(t));
    const weight = h => unitPickWeight(h) * (boosted(h) ? 1.3 : 1);
    // 按原权重决定每个名额的品阶，然后只在同品阶内重新分配权重。各档独立不放回。
    const picks = weightedPick(pool, count, excludeIds);
    for (const tier of new Set(picks.map(h => h.tier))) {
      const sameTier = pool.filter(h => h.tier === tier && !excludeIds.has(h.id));
      if (!sameTier.some(boosted)) continue;
      const indices = [];
      picks.forEach((h, i) => { if (h.tier === tier) indices.push(i); });
      const drawn = RNG.pickWeighted(sameTier, weight, indices.length);
      indices.forEach((idx, i) => { picks[idx] = drawn[i]; });
    }
    return picks;
  }
  function rollEliteRecruits(run) {
    const pool = getActiveShopHeroes(run.activeThemes);
    return pickRecruits(pool.filter(h => h.tier === 'B'), 2, run)
      .concat(pickRecruits(pool.filter(h => h.tier === 'A'), 1, run));
  }

  // 第一章前哨后的招募包，每条路线先给一张能直接启动的牌。
  // 按效果筛选，保留同池稀有度权重。余位仍可出通用、收益牌和跨派牌。
  const openingTrigger = {
    discard: e => e.trigger === '被弃',
    poison: e => e.action === '挂毒' && !e.cond,
    frost: e => e.action === '叠冰',
    hand: e => /\bin_hand\b/.test(e.cond) && e.action !== '修正',
    summon: e => ['献祭', '吞噬', '退场', '生成'].includes(e.action) || e.trigger === '退场',
    blood: e => ['扣血', '回血'].includes(e.action),
    dice: e => ['抛币', '掷骰', '掷运势'].includes(e.action)
  };
  function rollRecruits(pool, count, run) {
    if (run.isTutorial || run.wave !== 1 || run.lastClearedStage !== 'outpost') return pickRecruits(pool, count, run);
    // 先正常抽余位，如果已经抽到了某派的启动牌，就把该派保留位还给全池。
    const themes = [...new Set(run.activeThemes)].filter(k => openingTrigger[k]);
    const picks = pickRecruits(pool, Math.max(0, count - themes.length), run);
    // 三派初始学徒分别能触发被弃、挂毒、叠冰等机制。保留能立即配合学徒的高阶收益牌。
    const fits = (h, theme) => h.effects.some(openingTrigger[theme])
      || (['S','SSS'].includes(h.tier) && !!run.roster?.some(c => c.tplId === 'st_app_' + theme)
        && ['poison','frost','summon','hand'].includes(theme));
    const covered = theme => picks.some(h => h.theme === theme && fits(h, theme));
    for (const theme of themes) {
      if (picks.length >= count || covered(theme)) continue;
      const members = pool.filter(h => h.theme === theme && !picks.includes(h));
      const starters = members.filter(h => fits(h, theme));
      const [card] = pickRecruits(starters.length ? starters : members, 1, run);
      if (card) picks.push(card);
    }
    return picks.concat(pickRecruits(pool, count - picks.length, run, new Set(picks.map(h => h.id))));
  }

  function getActiveShopHeroes(activeThemes = ['discard', 'poison', 'frost']) {
    const allowed = new Set(['core', ...activeThemes]);
    return SHOP_HEROES.filter((h) => allowed.has(h.theme));
  }

  // 秘宝池（体系重做）：
  // - 双流派秘宝：theme 写成「a+b」，两个流派都选了才出现（docs/设计-体系框架.md 6.4 节）
  // - 第 2 层秘宝：requiresCat 写类别，传入 run 时只给「拥有至少 2 件该类别东西」的人（docs/设计-第二层与通用进化.md 2.2 节）
  function relicThemeAllowed(theme, allowed) {
    if (!theme) return false;
    if (theme.includes('+')) return theme.split('+').every((t) => allowed.has(t.trim()));
    return allowed.has(theme);
  }
  // 大部分配合需要两个来源。取回与回血有一个就能用，厄运必中则需要频繁判定。
  const MIN_SOURCES = { '回血来源': 1, '退场来源': 1, '连续判定': 3 };
  function getActiveRelics(activeThemes = ['discard', 'poison', 'frost'], run = null) {
    const allowed = new Set(['core', ...activeThemes]);
    const counts = new Map();
    return RELICS.filter(r => {
      if (!relicThemeAllowed(r.theme, allowed)) return false;
      const cat = r.requiresCat;
      if (!run || !cat) return true;
      if (!counts.has(cat)) counts.set(cat, countCategory(cat, run.roster || [], run.relics || []));
      return counts.get(cat) >= (MIN_SOURCES[cat] || 2);
    });
  }

  // 同一件来源即使包含多次触发，也只计一次。
  const EXIT_ACTIONS = ['退场', '献祭', '吞噬'];
  const ROLL_ACTIONS = ['抛币', '掷骰', '连抛', '掷运势'];
  const CATEGORY_ACTIONS = {
    '施毒组合': ['挂毒'], '叠冰组合': ['叠冰'], '回血来源': ['回血'],
    '退场组合': EXIT_ACTIONS, '退场来源': EXIT_ACTIONS,
    'Boss负面': ['挂毒', '叠冰', '易伤', '冻结'],
    '护盾': ['护盾'],
    '自扣血': ['扣血'],
    '判定': ROLL_ACTIONS, '连续判定': ROLL_ACTIONS,
    '额外出手': ['再动', '额外出手', '首击后追打', '手末追打', '召灵']
  };
  function countCategory(cat, roster = [], relics = []) {
    const FXM = window.MT && window.MT.V14_FX;
    if (cat === '铭文') return (roster || []).reduce((n, h) => n + (h && h.weaponRune ? 1 : 0) + (h && h.soulSeal ? 1 : 0), 0);
    if (!FXM || !FXM.effectsOf) return 0;
    const acts = CATEGORY_ACTIONS[cat] || [];
    let n = 0;
    for (const x of [...(roster || []), ...(relics || [])]) {
      const effs = FXM.effectsOf(x) || [];
      if (effs.some((e) => (cat === '在手组合' && /\bin_hand\b/.test(e.cond)) || (FXM.TRIGGERS[e.trigger] && FXM.TRIGGERS[e.trigger].cat === cat) || acts.includes(e.action))) n += 1;
    }
    return n;
  }

  // 双流派秘宝的 theme 写成「a+b」：界面显示两个流派名，颜色取第一个
  function themeOf(id) {
    if (id && String(id).includes('+')) {
      const parts = String(id).split('+').map((t) => THEMES[t.trim()]).filter(Boolean);
      if (parts.length) return { ...parts[0], id, name: parts.map((t) => t.name).join('+'), short: parts.map((t) => t.short).join('+'), color2: parts[1] ? parts[1].color : parts[0].color };
    }
    return THEMES[id] || THEMES.core;
  }

  window.MT.V14_DATA = {
    THEMES,
    themeOf,
    TIERS,
    ACTIVE_THEMES: ['discard', 'poison', 'frost'],
    STARTER_TEMPLATES,
    TOKEN_TEMPLATES,
    SHOP_HEROES,
    ALL_HERO_MAP,
    RELICS,
    INSCRIPTION_SLOTS,
    INSCRIPTION_TIER_WEIGHTS,
    INSCRIPTION_BIG_FIRST_WEIGHTS,
    INSCRIPTIONS,
    INSCRIPTION_MAP,
    INS_NUM,
    PROMOTE_NEXT_TIER,
    UNIT_TIER_VIEW,
    unitTierLabel,
    unitDescMarked, unitInsUsable, GOLD_OPEN, GOLD_CLOSE,
    unitTierCls,
    SLOT_X,
    SLOT_UPGRADES,
    SLOT_MODS,
    SLOT_MOD_MAP,
    UNIT_UPGRADES,
    UNIT_UPGRADE_MAP,
    rollSlotMod,
    getSlotModById,
    getUnitUpgradeById,
    aggregateSlotMods,
    formatSlotModsSummary,
    applyUnitUpgradeToHero,
    aggregateHeroUnitMods,
    formatHeroUnitMods,
    PACKS,
    CONTRACTS,
    SKIP_TAGS,
    OUTPOST_POOL,
    EXPEDITION_OUTPOSTS,
    ELITE_POOL,
    BOSS_POOL,
    BOSS_MAP,
    OUTPOST_MAP,
    ENEMY_TRAITS,
    TRAIT_NUM,
    AFFIX_RULES,
    UNIVERSAL_TRAITS,
    traitAllowed,
    INTENT_NUM,
    INTENT_LABELS,
    CURSE_TPL,
    ASC_CURSE_TPL,
    WAVE_CONFIG,
    SQUAD_MAX_HP: 100,
    MAX_ROUNDS: 4,            // 旧字段（界面兜底）；核心循环 v2 起速胜看 RHYTHM.speedHits，没有狂暴
    HARD_ROUND_CAP: 16,       // 安全上限，仅防卡死；出伤逐次 ×1.5，正常打不到这里
    RHYTHM,
    enemyHitBase,
    BOSS_ACTIONS,
    bossRuleHint, bossActionText,
    HIT_ACTIONS,
    defaultDef,
    unitDefOf,
    defBonusOf,
    speedBonusOf,
    WAVE_CLEAR_HEAL_PCT: 0.30,// 血条跨波继承：Boss 战过关回复最大血量 30%（前哨战不回血）
    REVIVE_HP_PCT: 0.50,      // 广告复活时血量回到 50%
    BASE_DISCARDS: 5,         // 核心循环 v2：按场计算的换牌池（每场 5 次，各回合自己分配）
    MIN_DECK,
    HAND_SIZE: 6,
    BASE_POISON_PER_STACK: 10,
    getInscription,
    syncHeroInscriptionFlags,
    normalizeHeroInscriptions,
    equipWeaponRune,
    equipSoulSeal,
    equipInscriptionOnHero,
    getHeroInscriptions,
    makePhantomInstance,
    makeShadowInstance,
    inheritJourneySkill,
    getPromoteCandidates,
    canPromoteHero,
    getFusePartner,
    fuseHeroes,
    promoteHeroInstance,
    getConvertCandidates,
    canConvertHeroToTheme,
    convertHeroInstance,
    canRubFromTo,
    getRubbingTargets,
    getRubbingSources,
    inscriptionBlockReason,
    isInscriptionUsable,
    rollInscriptionPackIds,
    rollRandomEquipInscription,
    grantRandomInscriptions,
    renderInscriptionSvg,
    getSlotUpgradeCost,
    getPackWeightsForChapter,
    rollShopPackIds,
    rollSkipTag,
    resolveSkipTag,
    getStageEncounter,
    initExpedition,
    getRouteEncounter,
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
    levelUpBaseCards,
    BASE_MAX_LV,
    heroHasGrown,
    refreshHeroFromTpl,
    weightedPick,
    pickRecruits,
    rollRecruits,
    rollEliteRecruits,
    interestOf,
    shopChapter, earlyRecruitRefund, recruitPackHero,
    getActiveShopHeroes,
    getActiveRelics,
    countCategory
  };
})();
