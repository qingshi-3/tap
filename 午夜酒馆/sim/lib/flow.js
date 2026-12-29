'use strict';
// 一局游戏的无头流程：开局 → 8 章 ×（前哨战 → 首领战），每场后进商店（16 战 16 店）。
// 数值结算全部调用游戏本体的 V14_ENGINE；Boss 意图 / 抽牌 / 商店货架直接执行从 v14Main.js 摘出的原方法。
// 下面「镜像」的部分对应 v14Main.js 中混有 UI 的同名方法，只保留会影响数值的语句。
// 若游戏改了这些方法，loadGame.checkDrift() 会报出是哪一个，届时同步这里即可。

class SimRun {
  constructor(G, cfg = {}) {
    this.G = G;
    this.D = G.D;
    this.E = G.E;
    this.cfg = cfg;
    const m = G.mainMethods;
    // 原样借用游戏方法（this 指向本对象）
    this.prepareBossIntent = m.prepareBossIntent;
    this.drawToHandSize = m.drawToHandSize;
    this.getRemainingHand = m.getRemainingHand;
    this.rollShopOffers = m.rollShopOffers;
    this._rollSingleGoodsOffer = m._rollSingleGoodsOffer;
    this.getPackCost = m.getPackCost;
    this.log = [];
  }

  hasContract(id) {
    return Boolean(this.run && Array.isArray(this.run.contracts) && this.run.contracts.includes(id));
  }

  getAscension(lv) {
    return this.G.META.battleAscension(lv, this.run?.wave || 1);
  }

  getHero(id) {
    return this.G.HEROES.find((h) => h.id === id) || this.G.HEROES[0];
  }

  // ---- 镜像 v14Main.refreshEffectiveHero（主将 + 已选进化）----
  refreshEffectiveHero() {
    const M = this.G.META;
    const baseHero = this.getHero(this.run.hero.id);
    const evos = Array.isArray(this.run.heroEvolutions) ? this.run.heroEvolutions : [];
    const eff = M.buildEffectiveHero(baseHero, evos);
    this.run.hero = eff;
    this.run.heroEvolutions = eff.evoList;
    this.run.maxRelicSlots = 5 + (eff.extraRelicSlots || 0) + (this.hasContract('c_relic_cabinet') ? 1 : 0);
    this.run.squadMaxHp = Math.max(40, this.D.SQUAD_MAX_HP + (eff.maxHpBonus || 0));
    if (typeof this.run.squadHp === 'number') this.run.squadHp = Math.min(this.run.squadHp, this.run.squadMaxHp); // 镜像 v14Main：降上限时压低当前血量
    return eff;
  }

  // ---- 镜像 v14Main.startNewRun ----
  startNewRun() {
    const { D } = this;
    const cfg = this.cfg;
    const hero = this.G.META.buildEffectiveHero(this.getHero(cfg.heroId || 'hero_01'), []);
    const baseH = this.getHero(cfg.heroId || 'hero_01');
    const coreTh = baseH.coreTheme || baseH.boundTheme || null;
    const themes = coreTh && !cfg.themes.includes(coreTh) ? [coreTh, ...cfg.themes].slice(0, 3) : cfg.themes;
    const activeRelicPool = D.getActiveRelics(themes);
    const startRelics = [];
    const asc = this.getAscension(cfg.ascension || 0);
    this.run = {
      hero,
      heroEvolutions: [],
      ascension: asc.lv,
      activeThemes: themes,
      wave: 1,
      chapter: 1,
      stage: 'outpost',
      lastClearedStage: null,
      earlyRecruitAvailable: true,
      maxWaves: 8,
      chaptersCleared: 0,
      phase: 'battle',
      gold: hero.startGold || 6,
      roster: D.createStarterRoster(themes),
      relics: startRelics,
      maxRelicSlots: 5 + (hero.extraRelicSlots || 0),
      slotLevels: { slot1: 1, slot2: 1, slot3: 1, hand: 1 },
      slotMods: { slot1: [], slot2: [], slot3: [], hand: [] },
      slotRunes: null,
      contracts: [],
      activeContractId: null,
      pendingSkipTags: [],
      nextSkipTagId: null,
      totalKills: 0,
      peakHit: 0,
      adReviveLeft: cfg.ads ? 1 : 0,
      adRerollLeft: cfg.ads ? 1 : 0,
      encounterSeq: D.rollEncounterSeq ? D.rollEncounterSeq(8, this.G.random, { forceBoss: cfg.forceBoss, noAffix: cfg.noAffix, themes, newBossRules: cfg.newBossRules }) : null
    };
    // —— 模拟器专用：强制带卡 / 带秘宝（A/B 测试用）——
    for (const id of cfg.forceCards || []) {
      if (!D.ALL_HERO_MAP[id]) throw new Error('未知卡牌 ' + id);
      this.run.roster.push(D.makeHeroInstance(id));
    }
    for (const id of cfg.forceRelics || []) {
      const tpl = D.RELICS.find((r) => r.id === id);
      if (!tpl) throw new Error('未知秘宝 ' + id);
      this.run.relics.push(D.makeRelicInstance(tpl));
    }
    // 卡米拉：开局签一份契约（AI 取第一个）
    if (hero.evoFx && hero.evoFx.contracts && !this.cfg.noEvo) {
      const pack = this.G.META.pickHeroEvolutionOptions(hero.id, 2, [], this.run);
      if (pack.options[0]) {
        this.run.heroEvolutions.push(pack.options[0]);
        this.refreshEffectiveHero();
        this.G.META.applyEvolutionGrants(this.run, pack.options[0], D);
      }
    }
  }

  // ---- 镜像 v14Main.startWaveBattle（战斗状态初始化）----
  startWaveBattle(wave, stage = null) {
    const { D } = this;
    const stg = stage || this.run.stage || 'boss';
    this.run.wave = wave;
    this.run.chapter = wave;
    this.run.stage = stg;
    this.run.phase = 'battle';
    const rawBoss = D.getStageEncounter(wave, stg, this.run.encounterSeq);
    const asc = this.getAscension(this.run.ascension || 0);
    const bossCfg = {
      ...rawBoss,
      armor: Math.round((rawBoss.armor || 0) * asc.hpMult),
      maxHp: Math.round(rawBoss.maxHp * asc.hpMult),
      breakThreshold: Math.round(rawBoss.breakThreshold * asc.hpMult),
      shieldGain: Math.round(rawBoss.shieldGain * asc.hpMult),
      heavyDmg: Math.round(rawBoss.heavyDmg * asc.dmgMult),
      ultDmg: Math.round(rawBoss.ultDmg * asc.dmgMult)
    };
    const hero = this.refreshEffectiveHero();
    const evoFx = hero.evoFx || {};
    const extraDiscards = Math.round(this.E.relicMod(this.run.relics, '换牌次数')) + (hero.extraDiscards || 0) + (asc.discardDelta || 0);
    for (const h of this.run.roster) if (h) { h.heldRounds = 0; h.fightAtkPenalty = 0; h.battleChoice = 0; h.sacTargetUid = null; } // 本场在手回合数、威压减攻清零
    const drawPile = this.G.shuffle(this.run.roster);
    const maxHp = Math.max(40, D.SQUAD_MAX_HP + (hero.maxHpBonus || 0));
    if (typeof this.run.squadHp !== 'number' || this.run.squadHp <= 0) this.run.squadHp = maxHp;
    this.run.squadHp = Math.min(maxHp, this.run.squadHp);
    this.run.squadMaxHp = maxHp;
    const baseHandLimit = Math.max(4, D.HAND_SIZE + (asc.handDelta || 0) + (evoFx.handLimitBonus || 0));
    this.battle = {
      wave,
      chapter: wave,
      stage: stg,
      isOutpost: stg === 'outpost',
      round: 1,
      maxRounds: bossCfg.maxRounds || D.MAX_ROUNDS,
      baseMaxRounds: bossCfg.maxRounds || D.MAX_ROUNDS,
      handLimit: baseHandLimit,
      bossCfg,
      heroPassive: hero,
      gold: this.run.gold,
      squadHp: this.run.squadHp,
      squadMaxHp: maxHp,
      squadShield: hero.startShield || 0,
      bossHp: bossCfg.maxHp,
      bossMaxHp: bossCfg.maxHp,
      bossShield: 0,
      bossPoison: hero.startBossPoison || 0,
      bossFrost: 0,
      bossFrozen: false,
      waveFrostNovaUsed: false,
      waveExhaustCount: 0,
      waveSummonTriggered: false,
      waveSubstituteUsed: false,
      waveImmortalUsed: false,
      waveImmortalBuff: false,
      waveGambleWins: 0,
      waveJackpotActive: false,
      waveFreeDiscardUsed: false,
      waveFirstDiscardHealUsed: false,
      waveSoloDoubleUsed: false,
      wavePoisonDetonateUsed: false,
      bossVuln: Boolean(evoFx.startBossVuln),
      bossStunned: false,
      bossCharging: false,
      bossThorns: false,
      bossBreakProgress: 0,
      bossBreakThreshold: bossCfg.breakThreshold,
      pendingUltNextTurn: false,
      slot3Locked: false,
      intent: null,
      // 核心循环 v2（镜像 v14Main）
      hitCount: 0,
      hitsLanded: 0,
      nextHitBonusPct: 0,
      bossRagePct: 0,
      bossShieldGained: 0,
      chargeDealt: 0,
      channelDealt: 0,
      roundDealt: 0,
      robbedCard: null,
      slotLevels: this.run.slotLevels,
      slotMods: this.run.slotMods || { slot1: [], slot2: [], slot3: [], hand: [] },
      relics: this.run.relics,
      discardsLeft: Math.max(1, D.BASE_DISCARDS + extraDiscards),
      maxDiscards: Math.max(1, D.BASE_DISCARDS + extraDiscards),
      waveDiscardsCount: 0,
      roundDiscardsCount: 0,
      roundUsedDiscard: false,
      roundTeamAtkBonus: 0,
      roundSlot1MultBonus: 0,
      nextRoundSlot3Bonus: 0,
      currentSlot3Bonus: 0,
      ghostQueuedHero: null,
      pendingKnives: [],
      pendingScavengers: [],
      drawPile,
      discardPile: [],
      exhaustPile: [],
      hand: [],
      slots: [null, null, null]
    };
    if (this.E.applyHeroBattleSetup) this.E.applyHeroBattleSetup(this.battle, this.run);
    this.waveStat = {
      wave, stage: stg, boss: bossCfg.id, traits: bossCfg.traits || [], bossHp: bossCfg.maxHp, hpStart: this.run.squadHp, rounds: 0,
      hpLost: 0, shieldBlocked: 0, berserkRounds: 0, ultTaken: 0, breaks: 0, discards: 0, peakHit: 0, dmgDealt: 0
    };
    this.beginRound();
  }

  // ---- 镜像 v14Main.beginRound ----
  beginRound() {
    const b = this.battle;
    b.slots = [null, null, null];
    this.prepareBossIntent();
    this.drawToHandSize();
    const extraDraw = (b.round >= 2 && b.heroPassive && b.heroPassive.evoFx && b.heroPassive.evoFx.extraDrawPerPlay) || 0;
    if (extraDraw > 0) {
      const origLimit = b.handLimit;
      b.handLimit = origLimit + extraDraw;
      this.drawToHandSize();
      b.handLimit = origLimit;
    }
    this.E.onRoundStart(b, this.run.roster);
  }

  // ---- 镜像 v14Main.handleDiscardButton（普通换牌分支）----
  // 返回 'win' 表示换牌技能直接打死了 Boss
  discard(uids) {
    const b = this.battle;
    if (b.discardsLeft <= 0 || b.discardSealed || !uids.length) return 'continue';
    const picked = new Set(uids);
    const discarded = b.hand.filter((h) => picked.has(h.uid));
    const prevHandUidsSim = new Set(b.hand.map((h) => h.uid));
    b.hand = b.hand.filter((h) => !picked.has(h.uid));
    b.slots = b.slots.map((s) => (s && picked.has(s.uid) ? null : s));
    const slottedUidSet = new Set(b.slots.filter(Boolean).map((s) => s.uid));
    const remainingHand = b.hand.filter((h) => !slottedUidSet.has(h.uid));
    const evoFx = (b.heroPassive && b.heroPassive.evoFx) || {};
    b.discardsLeft -= 1;
    const hpBefore = b.bossHp;
    const discRes = this.E.onDiscard(b, discarded, remainingHand, this.run.roster);
    // 核心循环 v2（镜像 v14Main 换牌）：换掉的非诅咒牌进弃牌堆（诅咒直接净化移除）；抽牌堆空了照常洗牌
    const rs0 = b.reshuffleCount || 0;
    this.E.placeDiscards(b, discarded, discRes);
    this.drawToHandSize();
    if (b.extraDrawPending > 0) {
      const lim0 = b.handLimit;
      b.handLimit = Math.max(lim0, b.hand.length) + b.extraDrawPending;
      b.extraDrawPending = 0;
      this.drawToHandSize();
      b.handLimit = lim0;
    }
    if ((b.reshuffleCount || 0) > rs0) b.roundClimax = 1; // 洗牌高潮：本回合换牌触发了洗牌
    if (this.E.afterSwap) this.E.afterSwap(b, discarded, prevHandUidsSim, this.run.roster);
    this.run.gold = b.gold;
    this.waveStat.discards += 1;
    this.waveStat.dmgDealt += Math.max(0, hpBefore - b.bossHp);
    if (b.bossHp <= 0) return this.finishBattle(true);
    return 'continue';
  }

  // ---- 镜像 v14Main.handleStrikeButton ----
  strike(slots) {
    const { D, E } = this;
    const b = this.battle;
    b.slots = slots.slice(0, 3);
    while (b.slots.length < 3) b.slots.push(null);
    if (b.slots.filter(Boolean).length === 0) throw new Error('AI 没有派出任何侠客');
    const slotted = b.slots.slice();
    const remainingHand = this.getRemainingHand();
    const ws = this.waveStat;
    ws.rounds = b.round;
    if (b.intent && b.intent.cat === 'hit') ws.hitRounds = (ws.hitRounds || 0) + 1;
    const hpBefore = b.bossHp;

    const strikeRes = E.executeStrike(b, slotted, remainingHand, this.run.roster);
    this.run.gold = b.gold;
    if (strikeRes.directDmg > this.run.peakHit) this.run.peakHit = strikeRes.directDmg;
    if (strikeRes.directDmg > ws.peakHit) ws.peakHit = strikeRes.directDmg;
    if (strikeRes.willBreak) ws.breaks += 1;

    if (b.bossHp <= 0) { ws.dmgDealt += hpBefore; return this.finishBattle(true); }

    const hpPre = b.squadHp;
    const bossEvents = E.onBossActAndRoundEnd(b, slotted, remainingHand, b.intent, this.run.roster);
    this.run.gold = b.gold;
    for (const ev of bossEvents) {
      if (ev.type === 'boss_attack') ws.shieldBlocked += ev.blocked || 0;
    }
    ws.hpLost += Math.max(0, hpPre - b.squadHp);
    ws.dmgDealt += Math.max(0, hpBefore - Math.max(0, b.bossHp));

    if (b.bossHp <= 0) return this.finishBattle(true);
    if (b.squadHp <= 0 || b.round >= D.HARD_ROUND_CAP) {
      ws.capHit = b.squadHp > 0;
      return this.finishBattle(false);
    }

    const devouredSet = new Set(strikeRes.devouredUids || []);
    const slottedUids = new Set(slotted.filter(Boolean).map((h) => h.uid));
    for (const h of slotted) {
      if (!h) continue;
      if (devouredSet.has(h.uid)) b.exhaustPile.push(h);
      else b.discardPile.push(h);
    }
    b.hand = b.hand.filter((h) => !slottedUids.has(h.uid));
    b.round += 1;
    this.beginRound();
    return 'continue';
  }

  // ---- 镜像 v14Main.finishBattle（只保留数值部分）----
  finishBattle(won) {
    const { D, E } = this;
    const b = this.battle;
    const ws = this.waveStat;
    this.run.gold = b.gold;
    ws.won = won;
    ws.rounds = b.round;
    ws.hpEnd = b.squadHp;
    this.waveStats.push(ws);
    if (won) {
      const isOutpost = Boolean(b.isOutpost);
      this.run.totalKills += 1;
      if (!isOutpost) { this.run.chaptersCleared = (this.run.chaptersCleared || 0) + 1; if (D.levelUpBaseCards) D.levelUpBaseCards(this.run.roster); }
      const fxWaveGold = E.onWaveClear(this.run.relics, b, this.run.roster);
      const baseReward = Math.max(1, b.bossCfg.reward + (this.run.hero.rewardDelta || 0));
      const { amount: interest } = D.interestOf(this.run.gold, this.run.hero, this.hasContract('c_compound_ledger'));
      const roundBonus = D.speedBonusOf ? D.speedBonusOf(b) : 0; // 速胜金（镜像 v14Main）
      const totalEarn = baseReward + interest + roundBonus + fxWaveGold;
      this.run.gold += totalEarn;
      // 前哨战不回血；首领战回 30%（+进化加成）
      if (isOutpost) {
        this.run.squadHp = Math.min(b.squadMaxHp, Math.max(1, b.squadHp));
      } else {
        const restPct = D.WAVE_CLEAR_HEAL_PCT + ((this.run.hero.evoFx && this.run.hero.evoFx.extraRestHealPct) || 0);
        const restHeal = Math.round(b.squadMaxHp * restPct);
        this.run.squadHp = Math.min(b.squadMaxHp, Math.max(1, b.squadHp) + restHeal);
      }
      this.run.squadMaxHp = b.squadMaxHp;
      ws.goldEarned = totalEarn;
      if (!isOutpost && b.wave === this.run.maxWaves) return 'cleared';
      this.run.savedShop = null;
      this.run.phase = 'shop';
      if (isOutpost) {
        this.run.lastClearedStage = 'outpost';
        this.run.stage = 'boss';
        this.run.nextSkipTagId = null;
      } else {
        if (this.E.onHeroBattleWon) this.E.onHeroBattleWon(b, this.run);
        this.run.lastClearedStage = 'boss';
        this.run.wave += 1;
        this.run.chapter = this.run.wave;
        this.run.stage = 'outpost';
        this.run.nextSkipTagId = null;
        this.run.nextSkipTagId = D.resolveSkipTag(this.run).id;
      }
      return 'win';
    }
    if (this.run.wave >= 3 && this.run.adReviveLeft > 0) {
      this.run.adReviveLeft -= 1;
      this.revivesUsed = (this.revivesUsed || 0) + 1;
      this.run.squadHp = Math.max(1, Math.round(b.squadMaxHp * D.REVIVE_HP_PCT));
      return 'revive';
    }
    return 'lose';
  }

  // ---- 镜像 v14Main.openShop / 商店操作 ----
  openShop() {
    const { D } = this;
    this.run.phase = 'shop';
    const asc = this.getAscension(this.run.ascension || 0);
    const effHero = this.refreshEffectiveHero();
    const freeFirst = Boolean(effHero.evoFx && effHero.evoFx.freeFirstReroll);
    const baseReroll = Math.max(1, (asc.rerollCost || 3) - (this.hasContract('c_regular_discount') ? 1 : 0));
    const tags = Array.isArray(this.run.pendingSkipTags) ? [...this.run.pendingSkipTags] : [];
    this.run.pendingSkipTags = [];
    let tagFreeRerolls = 0;
    let tagHalfRelic = false;
    let tagBigPack = false;
    for (const tid of tags) {
      if (tid === 'tag_reroll') tagFreeRerolls += 2;
      else if (tid === 'tag_half_relic') tagHalfRelic = true;
      else if (tid === 'tag_big_pack') tagBigPack = true;
    }
    const isCh1PostOutpost = (this.run.wave === 1 && this.run.lastClearedStage === 'outpost');
    const rolledPackIds = D.rollShopPackIds(this.run.wave, isCh1PostOutpost);
    const extraPackChoices = this.hasContract('c_thick_pack') ? 1 : 0;
    const packOffers = rolledPackIds.map((packId, idx) => ({ idx, packId, sold: false, free: false, contents: this._rollPackContents(packId, extraPackChoices) }));
    if (tagBigPack && packOffers.length > 0) {
      const bigId = this.G.random() < 0.5 ? 'pack_hero_deluxe' : 'pack_inscription_big';
      packOffers[0] = { idx: 0, packId: bigId, sold: false, free: true, contents: this._rollPackContents(bigId, extraPackChoices) };
    }
    // 塞拉·刻纹（镜像 v14Main.openShop）：首领战胜利后的商店，一个卡包位换成免费的兵纹 / 魂印 3 选 1
    const engraveFx = this.run.hero && this.run.hero.evoFx;
    if (engraveFx && engraveFx.bossEngravePack && this.run.lastClearedStage === 'boss' && packOffers.length > 0) {
      const pi = packOffers[0].free && packOffers.length > 1 ? 1 : 0;
      const scrollIds = D.INSCRIPTIONS.filter((x) => x.slot === 'scroll').map((x) => x.id);
      const pickIds = D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, 3 + extraPackChoices, false, scrollIds, this.run);
      packOffers[pi] = { idx: pi, packId: 'pack_inscription', sold: false, free: true, contents: { type: 'inscription', pickIds } };
    }
    const isBossShop = (this.run.lastClearedStage === 'boss');
    let contractOffer = null;
    if (isBossShop && !this.run.endless && Array.isArray(D.CONTRACTS)) {
      const owned = new Set(this.run.contracts || []);
      let cid = this.run.activeContractId;
      if (!cid || owned.has(cid) || !D.CONTRACTS.some((c) => c.id === cid)) {
        const avail = D.CONTRACTS.filter((c) => !owned.has(c.id));
        cid = avail.length > 0 ? avail[Math.floor(this.G.random() * avail.length)].id : null;
        this.run.activeContractId = cid;
      }
      if (cid) {
        const tpl = D.CONTRACTS.find((c) => c.id === cid);
        if (tpl) contractOffer = { tpl, sold: false };
      }
    }
    if (this.run.stage === 'outpost') {
      this.run.nextSkipTagId = D.resolveSkipTag(this.run).id;
    }
    this.shop = {
      rerollCost: baseReroll,
      baseRerollCost: baseReroll,
      freeRerollLeft: (freeFirst ? 1 : 0) + tagFreeRerolls,
      goodsOffers: [],
      relicOffers: [],
      packOffers,
      packSold: {},
      contractOffer,
      isBossShop
    };
    this.G.sandbox.MT.ShopServices.deliver(D, this.run, this.shop);
    this.rollShopOffers(false, tagHalfRelic);
  }

  // ---- 镜像 v14Main._rollPackContents ----
  _rollPackContents(packId, extraChoices = 0) {
    const { D } = this;
    const pack = (D.PACKS || []).find((p) => p.id === packId);
    if (!pack) return null;
    const pickCount = (pack.count || 2) + extraChoices;
    if (pack.kind === 'hero') {
      const heroPool = D.getActiveShopHeroes(this.run.activeThemes).filter((h) => !(this.cfg.banCards || []).includes(h.id));
      const picks = D.rollRecruits(heroPool, pickCount, this.run);
      const inscripRate = this.run.hero.bonusHeroInscripRate || 0.24;
      const instances = picks.map((tpl) => {
        const inst = D.makeHeroInstance(tpl);
        if (this.G.random() < inscripRate && D.rollRandomEquipInscription) {
          const eq = D.rollRandomEquipInscription(false);
          if (eq) D.equipInscriptionOnHero(inst, eq);
        }
        return inst;
      });
      return { type: 'hero', instances };
    }
    if (pack.kind === 'upgrade') {
      const upPool = (D.UNIT_UPGRADES && D.UNIT_UPGRADES.length) ? D.UNIT_UPGRADES : D.SLOT_UPGRADES;
      const picks = this.G.shuffle(upPool).slice(0, Math.min(upPool.length, pickCount));
      return { type: 'upgrade', pickIds: picks.map((u) => u.id) };
    }
    const isBig = pack.size === 'big' || packId === 'pack_inscription_big';
    const insBonus = (this.run.hero && this.run.hero.evoFx && this.run.hero.evoFx.bonusInscripOption) || 0;
    const pickIds = D.rollInscriptionPackIds
      ? D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, pickCount + insBonus, isBig, [], this.run)
      : this.G.shuffle(D.INSCRIPTIONS).slice(0, Math.min(D.INSCRIPTIONS.length, pickCount)).map((x) => x.id);
    return { type: 'inscription', pickIds };
  }

  spendGold(amount) {
    this.run.gold -= amount;
    this.E.onShopSpend(this.run.relics, this.run.roster, amount);
  }

  // 刷新价每次 +1（免费刷新不涨）
  rerollShop() {
    const isFree = this.shop.freeRerollLeft > 0;
    const curCost = this.shop.rerollCost;
    if (!isFree && this.run.gold < curCost) return false;
    if (isFree) this.shop.freeRerollLeft -= 1;
    else { this.spendGold(curCost); this.shop.rerollCost = curCost + 1; }
    this.rollShopOffers(true, false);
    return true;
  }

  adRerollShop() {
    if (this.run.phase !== 'shop' || this.run.isTutorial || !this.run.adRerollLeft) return false;
    this.run.adRerollLeft = 0;
    this.rollShopOffers(true, false);
    return true;
  }

  relicCost(tpl) {
    const hero = this.run.hero;
    const disc = (hero && hero.firstRelicDiscount) || 0;
    const bossOnly = Boolean(hero && hero.firstRelicBossShopOnly);
    if (!disc || (this.shop && this.shop.firstRelicBought) || (bossOnly && !(this.shop && this.shop.isBossShop))) return tpl.cost || 0;
    return Math.max(1, (tpl.cost || 0) - disc);
  }

  getGoodsOfferCost(offer) {
    if (!offer) return 0;
    if (offer.kind === 'slot') {
      const lv = (this.run.slotLevels && this.run.slotLevels[offer.slotId]) || 1;
      return this.D.getSlotUpgradeCost(offer.slotId, lv) + (offer.premium ? this.G.sandbox.MT.ShopServices.surcharge : 0);
    }
    const base = this.relicCost(offer.tpl);
    return offer.halfPrice ? Math.max(1, Math.floor(base / 2)) : base;
  }

  // ---- 镜像 v14Main.buyGoodsOffer（秘宝或站位强化）----
  markPurchased(offer) {
    offer.sold = true;
    if (offer.locked) {
      offer.locked = false;
      this.G.sandbox.MT.ShopServices.reserve(this.run, this.shop);
    }
  }

  buyGoodsOffer(idx) {
    const offer = (this.shop.goodsOffers || [])[idx];
    if (!offer || offer.sold) return false;
    const cost = this.getGoodsOfferCost(offer);
    if (this.run.gold < cost) return false;
    if (offer.kind === 'slot') {
      this.spendGold(cost);
      this.run.slotLevels[offer.slotId] = (this.run.slotLevels[offer.slotId] || 1) + 1;
      this.run.slotMods = this.run.slotMods || { slot1: [], slot2: [], slot3: [], hand: [] };
      this.run.slotMods[offer.slotId] = Array.isArray(this.run.slotMods[offer.slotId]) ? this.run.slotMods[offer.slotId] : [];
      const mod = (offer.modId && this.D.getSlotModById && this.D.getSlotModById(offer.modId))
        || (this.D.rollSlotMod ? this.D.rollSlotMod(offer.slotId) : null);
      if (mod) this.run.slotMods[offer.slotId].push(mod.id);
      this.markPurchased(offer);
      return true;
    }
    if (this.run.relics.length >= this.run.maxRelicSlots) return false;
    this.spendGold(cost);
    this.run.relics.push(this.D.makeRelicInstance(offer.tpl));
    this.markPurchased(offer);
    this.shop.firstRelicBought = true;
    return true;
  }
  buyRelicOffer(idx) { return this.buyGoodsOffer(idx); }

  sellRelic(uid) {
    const i = this.run.relics.findIndex((r) => r.uid === uid);
    if (i < 0) return false;
    const r = this.run.relics[i];
    this.run.gold += Math.max(2, Math.floor(r.cost / 2));
    this.run.relics.splice(i, 1);
    return true;
  }

  // ---- 镜像 v14Main.buyContract ----
  buyContract() {
    const { D } = this;
    const offer = this.shop && this.shop.contractOffer;
    if (!offer || offer.sold) return false;
    const c = offer.tpl;
    if (this.run.gold < c.cost) return false;
    this.spendGold(c.cost);
    this.run.contracts.push(c.id);
    this.run.activeContractId = null;
    this.markPurchased(offer);
    if (c.id === 'c_relic_cabinet') {
      this.refreshEffectiveHero();
    } else if (c.id === 'c_regular_discount') {
      this.shop.baseRerollCost = Math.max(1, (this.shop.baseRerollCost || 3) - 1);
      this.shop.rerollCost = Math.max(1, (this.shop.rerollCost || 3) - 1);
    } else if (c.id === 'c_thick_pack') {
      for (const po of (this.shop.packOffers || [])) {
        if (po.sold || !po.contents) continue;
        if (po.contents.type === 'hero') {
          const usedIds = new Set(po.contents.instances.map((h) => h.tplId || h.id));
          const extra = D.pickRecruits(D.getActiveShopHeroes(this.run.activeThemes), 1, this.run, usedIds);
          if (extra[0]) po.contents.instances.push(D.makeHeroInstance(extra[0]));
        } else if (po.contents.type === 'upgrade' && Array.isArray(po.contents.pickIds)) {
          const avail = D.UNIT_UPGRADES.filter((x) => !po.contents.pickIds.includes(x.id));
          if (avail.length > 0) po.contents.pickIds.push(avail[Math.floor(this.G.random() * avail.length)].id);
        } else if (po.contents.type === 'inscription' && Array.isArray(po.contents.pickIds)) {
          const extraIds = D.rollInscriptionPackIds
            ? D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, 1, false, po.contents.pickIds, this.run)
            : [];
          if (extraIds[0]) po.contents.pickIds.push(extraIds[0]);
        }
      }
    } else if (c.id === 'c_extra_shelf') {
      const usedRelicIds = new Set([...this.run.relics.map((r) => r.id), ...(this.shop.goodsOffers || []).filter((o) => o.kind === 'relic').map((o) => o.tpl.id)]);
      const usedSlotIds = new Set((this.shop.goodsOffers || []).filter((o) => o.kind === 'slot').map((o) => o.slotId));
      const extra = this._rollSingleGoodsOffer(usedRelicIds, usedSlotIds);
      if (extra) this.shop.goodsOffers.push(extra);
    }
    return true;
  }

  // ---- 镜像 v14Main.skipOutpost ----
  skipOutpost() {
    const { D } = this;
    if (this.run.stage !== 'outpost') return false;
    const tag = D.resolveSkipTag(this.run);
    this.run.nextSkipTagId = null;
    const stayedInShop = Boolean(tag && tag.id === 'tag_cash');
    if (tag) {
      if (tag.id === 'tag_cash') this.run.gold += 8;
      else this.run.pendingSkipTags.push(tag.id);
    }
    this.run.stage = 'boss';
    (this.skipLog = this.skipLog || []).push({ wave: this.run.wave, tag: tag && tag.id });
    return stayedInShop ? 'stay_shop' : true;
  }

  // 镜像 v14Main.openPack：用开店时预先抽好的内容。返回 { type, instances | picks }
  openPack(slotIdx) {
    const { D } = this;
    const offer = (this.shop.packOffers || [])[slotIdx];
    if (!offer || offer.sold) return null;
    const pack = D.PACKS.find((p) => p.id === offer.packId);
    const cost = this.getPackCost(pack, offer);
    if (this.run.gold < cost) return null;
    if (cost > 0) this.spendGold(cost);
    this.markPurchased(offer);
    const rolled = offer.contents || this._rollPackContents(offer.packId, this.hasContract('c_thick_pack') ? 1 : 0);
    // 将原实付留在商店里。重抽、更换候选和序列化恢复都不依赖队员对象引用。
    this.shop.pendingRecruitCost = rolled.type === 'hero' ? cost : null;
    if (rolled.type === 'hero') return { type: 'hero', instances: rolled.instances };
    if (rolled.type === 'upgrade') {
      const picks = (rolled.pickIds || []).map((id) => (D.getUnitUpgradeById && D.getUnitUpgradeById(id)) || D.SLOT_UPGRADES.find((u) => u.id === id)).filter(Boolean);
      return { type: 'upgrade', picks };
    }
    const rawIds = rolled.pickIds || [];
    const validIds = [];
    for (const id of rawIds) {
      const ins = D.getInscription ? D.getInscription(id) : D.INSCRIPTIONS.find((x) => x.id === id);
      if (ins && (!D.isInscriptionUsable || D.isInscriptionUsable(ins, this.run.roster, this.run.activeThemes, this.run)) && !validIds.includes(ins.id)) {
        validIds.push(ins.id);
      }
    }
    if (validIds.length < rawIds.length && D.rollInscriptionPackIds) {
      const replaceFirst = pack.size === 'big' && rawIds[0] !== validIds[0];
      const refill = D.rollInscriptionPackIds(this.run.roster, this.run.activeThemes, rawIds.length - validIds.length, replaceFirst, validIds, this.run);
      if (replaceFirst && refill.length) validIds.unshift(refill.shift());
      validIds.push(...refill);
    }
    return { type: 'inscription', picks: validIds.map((id) => (D.getInscription ? D.getInscription(id) : D.INSCRIPTIONS.find((x) => x.id === id))).filter(Boolean) };
  }

  applyUpgradePick(u, targetHero = null) {
    if (!u) return false;
    if (this.D.getUnitUpgradeById && this.D.getUnitUpgradeById(u.id)) {
      let target = targetHero;
      if (!target || !this.run.roster.includes(target)) {
        target = this.run.roster.slice().sort((a, b) => (b.atk || 0) - (a.atk || 0))[0];
      }
      return target ? this.D.applyUnitUpgradeToHero(target, u.id) : false;
    }
    this.run.slotLevels[u.id] = (this.run.slotLevels[u.id] || 1) + 1;
    return true;
  }

  pickPackHero(inst) {
    if (!inst || !this.shop || this.shop.pendingRecruitCost === null) return 0;
    // 旧局已开的招募包没有实付记录，仍可入队，不追发返金。
    const paidCost = this.shop.pendingRecruitCost ?? 0;
    this.shop.pendingRecruitCost = null;
    return this.D.recruitPackHero(this.run, inst, paidCost);
  }

  applyInscription(ins, target, extra = null) {
    const { D } = this;
    const roster = this.run.roster;
    if (!ins || !D.isInscriptionUsable(ins, roster, this.run.activeThemes, this.run)) return false;
    if (ins.slot === 'weapon' || ins.slot === 'soul') {
      // 镜像 v14Main 塞拉·刻位：target = { engraveSlot: 0..2 } 时刻到出战位上
      if (target && target.engraveSlot !== undefined) {
        const cap = (this.run.hero && this.run.hero.evoFx && this.run.hero.evoFx.slotEngrave) || 0;
        if (!cap) return false;
        const runes = this.run.slotRunes || [{}, {}, {}];
        const si = target.engraveSlot;
        runes[si] = cap <= 1 ? {} : { ...(runes[si] || {}) };
        runes[si][ins.slot === 'weapon' ? 'w' : 's'] = ins.id;
        this.run.slotRunes = runes;
        return true;
      }
      if (!target || !roster.includes(target)) return false;
      D.equipInscriptionOnHero(target, ins);
      return true;
    }
    if (ins.id === 'sc_banish' || ins.id === 'm_banish') {
      const idx = roster.indexOf(target);
      if (idx < 0 || roster.length <= (D.MIN_DECK || 8)) return false;
      roster.splice(idx, 1);
      return true;
    }
    if (ins.id === 'sc_fuse') {
      if (!target || !roster.includes(target)) return false;
      return Boolean(D.fuseHeroes(roster, target));
    }
    if (ins.id === 'sc_mirror' || ins.id === 'm_clone') {
      if (!target || !roster.includes(target)) return false;
      const mc = D.cloneHeroInstance(target);
      mc.atk = (mc.atk || 0) + D.INS_NUM.mirrorBonusAtk;
      roster.push(mc);
      return true;
    }
    if (ins.id === 'sc_promote') {
      if (!target || !roster.includes(target) || !D.canPromoteHero(target)) return false;
      return Boolean(D.promoteHeroInstance(target));
    }
    if (ins.id === 'sc_drill') {
      const list = Array.isArray(target) ? target : [target, extra].filter(Boolean);
      const uniq = Array.from(new Set(list)).filter((h) => roster.includes(h)).slice(0, 2);
      if (!uniq.length) return false;
      for (const h of uniq) h.atk = (h.atk || 0) + D.INS_NUM.drillAtk;
      return true;
    }
    if (ins.id === 'sc_dismiss') {
      const maxRem = Math.max(0, Math.min(2, roster.length - (D.MIN_DECK || 8)));
      const list = Array.isArray(target) ? target : [target, extra].filter(Boolean);
      const uniq = Array.from(new Set(list)).filter((h) => roster.includes(h)).slice(0, maxRem);
      if (!uniq.length) return false;
      for (const h of uniq) {
        const idx = roster.indexOf(h);
        if (idx >= 0) roster.splice(idx, 1);
      }
      this.run.gold += uniq.length * 4;
      return true;
    }
    if (ins.id === 'sc_convert') {
      const th = extra || (this.run.activeThemes && this.run.activeThemes[0]);
      if (!target || !roster.includes(target) || !th || !D.canConvertHeroToTheme(target, th)) return false;
      return Boolean(D.convertHeroInstance(target, th));
    }
    if (ins.id === 'sc_inherit') {
      const src = target;
      const dst = extra;
      if (!src || !dst || src === dst || roster.length <= (D.MIN_DECK || 8)) return false;
      const sIdx = roster.indexOf(src);
      if (sIdx < 0 || !roster.includes(dst)) return false;
      dst.atk = (dst.atk || 0) + Math.ceil((src.atk || 0) * D.INS_NUM.inheritPct);
      roster.splice(sIdx, 1);
      return true;
    }
    if (ins.id === 'sc_rubbing') {
      const src = target;
      const dst = extra;
      if (!D.canRubFromTo(src, dst)) return false;
      if (src.weaponRune && !dst.weaponRune) D.equipWeaponRune(dst, src.weaponRune);
      if (src.soulSeal && !dst.soulSeal) D.equipSoulSeal(dst, src.soulSeal);
      return true;
    }
    return false;
  }

  // ---- 镜像 v14Main.openHeroEvolutionModal（第 2 / 5 波后进化，只保留数值部分）----
  // cfg.forceEvo = { 2: Ⅱ阶选项, 3: Ⅲ阶选项 }，选项可以是进化 id、'none'（跳过）、'exclusive'、'general'。
  // 强制的通用进化 id 即使这次没被抽到也照样生效（扫描用）；没强制时交给 AI 在两个选项里挑。
  heroEvolutionStep(stage, ai) {
    const M = this.G.META;
    const pickedIds = (this.run.heroEvolutions || []).map((e) => e.id);
    const pack = M.pickHeroEvolutionOptions(this.run.hero.id, stage, pickedIds, this.run);
    const forced = this.cfg.forceEvo && this.cfg.forceEvo[stage];
    let chosen;
    if (forced === 'none') chosen = null;
    else if (forced === 'exclusive') chosen = pack.options.find((o) => o.kind === 'exclusive');
    else if (forced === 'general') chosen = pack.options.find((o) => o.kind === 'general');
    else if (forced) {
      chosen = pack.options.find((o) => o.id === forced) || M.GENERAL_EVOLUTIONS.find((g) => g.id === forced) || (M.LAYER2_EVOLUTIONS || []).find((g) => g.id === forced);
      if (!chosen) {
        const flat = (x) => (Array.isArray(x) ? x : x ? [x] : []);
        for (const h of Object.values(M.HERO_EVOLUTIONS)) {
          for (const o of [...flat(h.w3), ...flat(h.w6), ...Object.values(h.w6ByBranch || {})]) if (o.id === forced) chosen = o;
        }
      }
      if (!chosen) throw new Error('未知进化 ' + forced);
    } else chosen = ai.chooseEvolution ? ai.chooseEvolution(this, pack.options, stage) : pack.options[0];
    (this.evoLog = this.evoLog || []).push({ stage, offered: pack.options.map((o) => o.id), chosen: chosen ? chosen.id : null });
    if (!chosen) return;
    if (chosen.id === 'contract_decline') return;
    this.run.heroEvolutions = [...(this.run.heroEvolutions || []), chosen];
    const f = chosen.fx || {};
    if (f.immediateAllSlotsUp) {
      const sl = this.run.slotLevels;
      sl.slot1 += f.immediateAllSlotsUp; sl.slot2 += f.immediateAllSlotsUp; sl.slot3 += f.immediateAllSlotsUp; sl.hand += f.immediateAllSlotsUp;
    }
    this.refreshEffectiveHero();
    if (M.applyEvolutionGrants) M.applyEvolutionGrants(this.run, chosen, this.D);
  }

  // ---- 整局 ----
  // 公共随机数：每场战斗 / 进化 / 商店开始前，按（种子, 章, 前哨或首领, 阶段）重新播种。
  // A/B 两边哪怕某一场多打了一回合、多抽了几次随机数，下一场也会回到同一条随机序列，
  // 成对差值的噪声比「整局一条随机流」小很多。cfg.noPhaseSeed 可关掉。
  phaseSeed(phase) {
    if (this.cfg._seed === undefined || this.cfg.noPhaseSeed) return;
    const key = (this.run.wave * 2 + (this.run.stage === 'boss' ? 1 : 0)) * 8 + phase;
    let h = ((this.cfg._seed >>> 0) ^ 0x9E3779B9) >>> 0;
    h = Math.imul(h ^ Math.imul(key + 1, 2654435761), 0x85EBCA6B) >>> 0;
    h = Math.imul(h ^ (h >>> 13), 0xC2B2AE35) >>> 0;
    this.G.reseed((h ^ (h >>> 16)) >>> 0);
  }

  play(ai) {
    this.waveStats = [];
    this.startNewRun();
    let result = 'lose';
    const MAX_STEPS = 400;
    for (;;) {
      this.phaseSeed(1);
      this.startWaveBattle(this.run.wave, this.run.stage);
      let st = 'continue';
      let steps = 0;
      while (st === 'continue') {
        if (++steps > MAX_STEPS) throw new Error('单波步数超限，疑似死循环');
        const act = ai.chooseBattleAction(this);
        if (act.type === 'discard') st = this.discard(act.uids);
        else {
          if (act.skillOpt) {
            if (act.skillOpt.skillArmed !== undefined) this.battle.skillArmed = Boolean(act.skillOpt.skillArmed);
            if (act.skillOpt.rotationIdx !== undefined) this.battle.rotationIdx = act.skillOpt.rotationIdx;
            if (act.skillOpt.echoSlotIdx !== undefined) this.battle.echoSlotIdx = act.skillOpt.echoSlotIdx;
          }
          st = this.strike(act.slots);
        }
      }
      if (st === 'revive') continue; // 复活：同一波重打，保留构筑
      if (st === 'lose') { result = 'lose'; break; }
      if (st === 'cleared') { result = 'win'; break; }
      if (this.cfg.stopAfterWave && this.run.chaptersCleared >= this.cfg.stopAfterWave) { result = 'partial'; break; }
      // 镜像 v14Main：首领战打完、第 HERO_EVO_AFTER_WAVE 章后先进化，再进商店（前哨后不进化）
      const afterBoss = this.run.lastClearedStage === 'boss';
      const clearedWave = this.run.wave - 1;
      const M2 = this.G.META;
      const evoAt = M2.HERO_EVO_AFTER_WAVE || { 2: 3, 3: 6 };
      const evoStage = !afterBoss ? 0 : M2.heroEvoStageAfter ? M2.heroEvoStageAfter(this.run.hero.id, clearedWave) : clearedWave === evoAt[2] ? 2 : clearedWave === evoAt[3] ? 3 : 0;
      this.phaseSeed(2);
      if (evoStage && !this.cfg.noEvo) this.heroEvolutionStep(evoStage, ai);
      this.phaseSeed(3);
      this.openShop();
      ai.doShop(this);
      // 模拟器专用：第 N 次商店（cfg.forceInscriptionsAt，默认 1）买完后强制刻/施放指定铭文（scan inscriptions 用；AI 挑目标）
      this._shopCount = (this._shopCount || 0) + 1;
      if (this.cfg.forceInscriptions && this.cfg.forceInscriptions.length && !this._forcedInsDone && this._shopCount >= (this.cfg.forceInscriptionsAt || 1)) {
        this._forcedInsDone = true;
        for (const id of this.cfg.forceInscriptions) {
          const ins = this.D.getInscription(id);
          if (!ins) throw new Error("未知铭文 " + id);
          const mv = ai.bestInscriptionMove(this, [ins]);
          if (mv) this.applyInscription(mv.ins, mv.t, mv.extra);
        }
      }
      // 商店里可以选择跳过下一场前哨（若领到现金 +8G 留店，则允许在当前商店继续消费）
      if (this.run.stage === 'outpost' && ai.wantSkipOutpost && ai.wantSkipOutpost(this)) {
        const skipRes = this.skipOutpost();
        if (skipRes === 'stay_shop') ai.doShop(this);
      }
    }
    return this.summary(result);
  }

  summary(result) {
    const run = this.run;
    return {
      won: result === 'win',
      partial: result === 'partial',
      wavesCleared: run.chaptersCleared || 0,
      fightsWon: run.totalKills,
      skips: (this.skipLog || []).length,
      contracts: (run.contracts || []).slice(),
      seq: run.encounterSeq ? { boss: run.encounterSeq.boss, bossAffix: run.encounterSeq.bossAffix } : null,
      deathWave: result === 'lose' ? run.wave : null,
      revivesUsed: this.revivesUsed || 0,
      peakHit: run.peakHit,
      gold: run.gold,
      hero: run.hero.id,
      themes: run.activeThemes,
      roster: run.roster.map((h) => h.tplId),
      relics: run.relics.map((r) => r.id),
      slotLevels: { ...run.slotLevels },
      waves: this.waveStats,
      picks: this.pickLog || [],
      evos: this.evoLog || []
    };
  }
}

module.exports = { SimRun };
