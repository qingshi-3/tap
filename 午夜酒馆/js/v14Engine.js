// v14 结算引擎：流程骨架 + 时机广播。
// 具体的单位 / 秘宝效果全部来自数据表（见 v14Effects.js 顶部说明），这里不出现任何单位或秘宝 id。
// 仍写在代码里的只有「系统规则」：Boss 状态与反伤、易伤/眩晕倍率、出战位升级、铭文、主将被动与进化。
// forecast（预估）与 executeStrike（实战）走同一条路径，预估在状态副本上运行。
(function () {
  window.MT = window.MT || {};
  const FX = () => window.MT.V14_FX;
  const RNG = () => window.MT.V14_RNG;

  // ---------------------------------------------------------------------------
  // 战斗视图
  // ---------------------------------------------------------------------------
  let _battleUidSeq = 0;
  function ensureBattleUid(state) {
    if (state && !state._bUid) state._bUid = ++_battleUidSeq;
  }

  function makeBV(state, slots, hand, roster, events, isDryRun) {
    ensureBattleUid(state);
    const bv = {
      state,
      slots: slots || [null, null, null],
      hand: hand || [],
      roster: roster || null,
      events: events || [],
      isDryRun: Boolean(isDryRun),
      strike: null,
      emptySlots: null,
      totalDealt: 0,
      forecastFlags: {}
    };
    bv.api = baseApi(bv);
    return bv;
  }

  function ownerOf(bv, h) { return FX().ownerFromUnit(h, bv); }

  function pushEv(bv, e) { if (!bv.isDryRun) bv.events.push(e); }

  // ---- 敌人特性（docs/设计-敌人与Boss池.md）----
  function bossHasTrait(state, id) {
    const t = state && state.bossCfg && state.bossCfg.traits;
    return Boolean(t && t.includes(id));
  }
  // 冻结阈值：基础（冰心 11 / 普通 8）+ 每场每冻结一次 +4（Boss 越来越抗寒）
  function freezeAt(state, bv) {
    const N = window.MT.V14_DATA.TRAIT_NUM || {};
    const base = bossHasTrait(state, 'icy') ? (N.icyFreezeAt || 11) : (N.baseFreezeAt || 8);
    const at = base + (N.freezeStep || 4) * ((state && state.waveFreezeCount) || 0);
    if (!bv) return at;
    const fm = FX().queryMod(bv, '冻结阈值倍率') * (FX().queryMod(bv, '冻结阈值减半') > 0 ? 0.5 : 1); // 狼灵冰剑姬（共鸣印下平方）
    return fm < 1 ? Math.max(1, Math.ceil(at * fm)) : at;
  }
  // 厄运阈值：默认 3，修正「厄运阈值」可减（最低 1）
  function badLuckThreshold(bv) {
    const cheat = bossHasTrait(bv.state, 'cheat') ? (((window.MT.V14_DATA.TRAIT_NUM || {}).cheatExtra) || 1) : 0; // 出千
    return Math.max(1, Math.round(3 + cheat + FX().queryMod(bv, '厄运阈值')));
  }
  function healBoss(state, amount, label, events, isDryRun) {
    const n = Math.max(0, Math.min(Math.round(amount), state.bossMaxHp - state.bossHp));
    if (n <= 0 || state.bossHp <= 0) return 0;
    state.bossHp += n;
    if (!isDryRun) events.push({ type: 'boss_heal', amount: n, label });
    return n;
  }

  function withWeakness(state, dmg) {
    // 破绽（核心循环 v2 动作 19）：本回合 Boss 受到的伤害 ×1.5
    const weakMult = state.roundWeak ? ((((window.MT.V14_DATA || {}).RHYTHM) || {}).weakTakenMult || 1.5) : 1;
    return Math.max(0, Math.round(dmg * weakMult));
  }

  function chargeLimit(st) {
    return Math.max(1, st.bossBreakThreshold || st.bossCfg?.breakThreshold || 1);
  }
  function dealDamageToBoss(state, dmg, opts, events, isDryRun) {
    const amount = withWeakness(state, dmg);
    let broke = false;
    if (amount <= 0) return {damage:0, broke};
    let remaining = amount;
    if (!opts.ignoreShield && state.bossShield > 0) {
      const absorbed = Math.min(state.bossShield, remaining);
      state.bossShield -= absorbed;
      remaining -= absorbed;
    }
    const shieldDamage = amount - remaining;
    // 壁垒：每回合最多承受 bulwarkPct × 最大血量
    const capPct = state.bossCfg && state.bossCfg.bulwarkPct;
    if (capPct > 0 && remaining > 0) {
      const cap = Math.round(state.bossMaxHp * capPct);
      const left = Math.max(0, cap - (state.roundDmgTaken || 0));
      if (remaining > left) {
        remaining = left;
        if (!state.roundBulwarkHit && !isDryRun) events.push({ type: 'toast', text: `🛡 壁垒：本回合伤害已达上限 ${cap}` });
        state.roundBulwarkHit = true;
      }
      state.roundDmgTaken = (state.roundDmgTaken || 0) + remaining;
    }
    state.bossHp = Math.max(0, state.bossHp - remaining);
    // 按比例削弱类动作（蓄力斩 / 读条回复 / 蓄怒 / 破绽反击）记账：本回合打出去的伤害
    state.roundDealt = (state.roundDealt || 0) + remaining;
    const ik = state.intent && state.intent.kind;
    // v2 蓄力斩按比例削弱。达到阈值只消掉下一次蓄力斩，和旧版眩晕分开。
    if (ik === 'charge' && !opts.skipCharge) {
      const before = state.chargeDealt || 0;
      state.chargeDealt = before + remaining;
      const limit = chargeLimit(state);
      if (!state.bossCharging && before < limit && state.chargeDealt >= limit) {
        broke = {type:'boss_break', chargeOnly:true};
      }
    }
    if (ik === 'channel') state.channelDealt = (state.channelDealt || 0) + remaining;
    if (state.bossCharging && !state.bossStunned && !opts.isEndPoison) {
      state.bossBreakProgress += amount;
      if (state.bossBreakProgress >= state.bossBreakThreshold) {
        state.bossStunned = true;
        state.bossCharging = false;
        state.pendingBreak = true; // 「破招」时机由出手 / 伤害结算之后统一触发
        broke = {type:'boss_break'};
      }
    }
    // 破招仍用攻击强度。命中、预估和血条共用实际穿过壁垒的伤害，保留过量击杀数字。
    return {damage:shieldDamage + remaining, broke};
  }

  function poisonPerStackBV(bv) {
    return (window.MT.V14_DATA.BASE_POISON_PER_STACK || 10) + FX().queryMod(bv, '单层毒伤');
  }

  function baseApi(bv) {
    const st = bv.state;
    return {
      addShield(n, label, opts = null) {
        if (!(n > 0)) return;
        // 第 2 层·坚壁：只翻倍「效果给的护盾」；守值（防御层基础值）不翻倍，否则会把防御变成要么用不上、要么免疫出伤
        if (!(opts && opts.raw) && FX().queryMod(bv, '护盾翻倍') > 0) n *= 2;
        st.squadShield = (st.squadShield || 0) + n;
        if (opts && opts.aegis) {
          pushEv(bv, { type: 'hero_skill', kind: 'aegis_wall', amount: n, total: st.squadShield });
        } else {
          const gain = { type: 'shield_gain', amount: n, total: st.squadShield, label: label || '' };
          if (opts?.slotRune) Object.assign(gain, opts.slotRune);
          pushEv(bv, gain);
        }
        FX().fire(bv, '获得护盾', { stacks: n });
      },
      addPoison(n) {
        if (!(n > 0)) return;
        if (FX().queryMod(bv, '负面翻倍') > 0) n *= 2; // 第 2 层·深寒剧毒
        st.bossPoison = (st.bossPoison || 0) + n;
        FX().fire(bv, '施毒', { stacks: n });
        pushEv(bv, { type: 'poison_apply', stacks: n, total: st.bossPoison });
      },
      addFrost(n) {
        if (!(n > 0)) return;
        if (FX().queryMod(bv, '负面翻倍') > 0) n *= 2; // 第 2 层·深寒剧毒
        st.bossFrost = (st.bossFrost || 0) + n;
        FX().fire(bv, '叠冰', { stacks: n });
        pushEv(bv, { type: 'toast', text: `❄ Boss 冰霜 +${n}（共 ${st.bossFrost} 层）` });
        // 体系重做（极寒第三版）：叠冰到阈值不再自动冻结，冻结由冻结卡主动执行（freezeBoss）
      },
      // 主动冻结（冰封时间，docs/设计-流派重写-极寒.md 1.3b 节）：
      // 消耗 阈值 × costRatio 层冰霜；Boss 跳过本回合行动（出伤回合被冻结 = 这次出伤落空）；冰封持续到下一手结束。
      freezeAtNow() { return freezeAt(st, bv); },
      frostReady(costRatio = 1) { return !st.bossFrozen && (st.bossFrost || 0) >= Math.max(1, Math.ceil(freezeAt(st, bv) * (costRatio > 0 ? costRatio : 1))); },
      freezeBoss(costRatio = 1) {
        if (st.bossFrozen || !(st.bossHp > 0)) return false;
        const need = Math.max(1, Math.ceil(freezeAt(st, bv) * (costRatio > 0 ? costRatio : 1)));
        if ((st.bossFrost || 0) < need) return false;
        st.bossFrost -= need;
        st.bossFrozen = true;
        st.frozenSkip = true;
        st.waveFreezeCount = (st.waveFreezeCount || 0) + 1;
        pushEv(bv, { type: 'ach_trigger', id: 'ach_freeze_boss' });
        const brokeCharge = Boolean(st.bossCharging);
        if (brokeCharge) st.bossCharging = false;
        pushEv(bv, { type: 'freeze', brokeCharge, timeFrozen: true, nextAt: freezeAt(st, bv) });
        FX().fire(bv, '冻结', {});
        return true;
      },
      hpLoss(n) {
        if (n > 0) FX().fire(bv, '掉血', { lost: n });
      },
      damage(n, opts = {}) {
        const {damage:amt, broke} = dealDamageToBoss(st, n, opts, bv.events, bv.isDryRun);
        bv.totalDealt += amt;
        if (opts.event) pushEv(bv, {...opts.event, dmg:amt});
        else if (amt > 0 && opts.label && !opts.silent) pushEv(bv, { type: 'fx_damage', dmg: amt, label: opts.label, source: opts.source, ignoreShield: Boolean(opts.ignoreShield) });
        if (broke) pushEv(bv, broke);
        return amt;
      },
      gamble(win) {
        if (win) st.waveGambleWins = (st.waveGambleWins || 0) + 1;
        else { st.waveBadLuck = (st.waveBadLuck || 0) + 1; st.waveGambleLosses = (st.waveGambleLosses || 0) + 1; }
        FX().fire(bv, '奇运', { win: win ? 1 : 0 });
      },
      // 一次奇运判定：厄运满阈值 → 必定正面并清零（预估也按必中算）；否则按概率（预估按反面）。
      // 庄家（Boss 特性）：每回合第一次正面判为反面
      rollWin(rate) {
        let win;
        const hfx = (st.heroPassive && st.heroPassive.evoFx) || {};
        if ((st.waveBadLuck || 0) >= badLuckThreshold(bv)) {
          st.waveBadLuck = 0;
          win = true;
          const isLottieJp = Boolean(st.heroPassive && st.heroPassive.id === 'hero_12' && hfx.forcedWinPct && bv.strike?.addPct);
          pushEv(bv, { type: 'pity', slotIdx: bv.strike?.slotIdx, lottieJackpot: isLottieJp });
          FX().fire(bv, '厄运必中', {});
          // 洛蒂 Ⅱ·天降鸿运：必中的那一次，那次出手 +X%
          if (hfx.forcedWinPct && bv.strike && bv.strike.addPct) {
            bv.strike.addPct(null, hfx.forcedWinPct);
            if (isLottieJp) bv.strike._jackpot = true;
          }
        } else {
          const r2 = FX().queryMod(bv, '概率翻倍') > 0 ? Math.min(0.9, rate * 2) : rate; // 第 2 层·天命
          // 预估：默认按反面算；forecast(…, { luck: 'win' }) 时按正面算，用来给出「反面 ~ 正面」的区间
          win = bv.isDryRun ? st._fcLuck === 'win' : (st.demoRng || RNG()).chance(r2);
          // 洛蒂·星骰：本回合下一次反面重掷一次
          if (!win && st.roundRerollArmed && !bv.isDryRun) {
            st.roundRerollArmed = false;
            win = (st.demoRng || RNG()).chance(r2);
            pushEv(bv, { type: 'hero_fx', kind: 'dice_roll', reroll: true, slotIdx: bv.strike ? bv.strike.slotIdx : 1, chosen: win ? 1 : 0 });
            pushEv(bv, { type: 'toast', text: win ? '🎲 星骰重掷：反面改写为正面！' : '🎲 星骰重掷：还是反面' });
          }
        }
        if (win && bossHasTrait(st, 'house') && !st.roundHouseUsed) {
          st.roundHouseUsed = true;
          win = false;
          pushEv(bv, { type: 'house' });
        }
        return win;
      },
      badLuckThreshold() { return badLuckThreshold(bv); },
      poisonPerStack() { return poisonPerStackBV(bv); },
      // 换牌阶段也能排队（飞刀 / 首击后追打 / 手末追打），出手阶段会覆盖为直接执行版本
      queueKnives(unit, n) {
        st.pendingKnives = st.pendingKnives || [];
        st.pendingKnives.push({ hero: { ...unit, fx: { ...(unit.fx || {}) } }, shots: n });
        pushEv(bv, { type: 'toast', text: `飞刀蓄势 +${n} 把（队员出手后或手末齐射）` });
      },
      queueAfterFirst(unit, src) {
        st.pendingScavengers = st.pendingScavengers || [];
        st.pendingScavengers.push({ ...unit });
        pushEv(bv, { type: 'toast', text: `${src}：锁定【${unit.shortName}】，本手首击后追加出手！` });
      },
      queueHandEnd(unit, src) {
        st.pendingHandEnd = st.pendingHandEnd || [];
        st.pendingHandEnd.push({ ...unit });
        pushEv(bv, { type: 'toast', text: `${src}：【${unit.shortName}】本手末从场下补打！` });
      },
      // 出手阶段以外的召灵（换牌、回合开始时的退场）：剑灵排到下一手末尾补砍。出手阶段会覆盖为立即执行版本
      summon(owner, ratio) {
        const h = owner.ref;
        st.waveSummonCount = (st.waveSummonCount || 0) + 1;
        st.pendingHandEnd = st.pendingHandEnd || [];
        st.pendingHandEnd.push({ ...h, uid: `${h.uid}_spirit${st.waveSummonCount}`, shortName: '剑灵', atk: Math.round((h.atk || 0) * ratio), fx: { ...(h.fx || {}) } });
        pushEv(bv, { type: 'toast', text: `剑灵聚形：本手末补砍一刀！` });
      },
      // 献祭：手牌 / 抽牌堆里攻击最低的一名队员本波退场。可用队员（手牌+抽牌堆+弃牌堆+出战）最多剩 4 名时停止献祭
      sacrifice(owner, where) {
        const fromDraw = where === '牌堆最低攻';
        const pool = fromDraw ? st.drawPile : bv.hand;
        if (!Array.isArray(pool)) return 0;
        const ownUid = owner && owner.kind === 'unit' ? owner.ref.uid : null;
        const slottedUids = new Set((bv.slots || []).filter(Boolean).map((h) => h.uid));
        let victim = null;
        // 玩家点选的祭品（小恶魔：在出战位上点它切换），不在手里就退回攻击最低的
        const chosenUid = !fromDraw && owner && owner.kind === 'unit' ? owner.ref.sacTargetUid : null;
        if (chosenUid) victim = pool.find((h) => h && h.uid === chosenUid && !h.isCurse && !slottedUids.has(h.uid)) || null;
        if (!victim) for (const h of pool) {
          if (!h || h.isCurse || h.uid === ownUid || slottedUids.has(h.uid)) continue;
          if (!victim || (h.atk || 0) < (victim.atk || 0)) victim = h;
        }
        if (!victim) return 0;
        {
          // 动作结算期间 st.hand 仍包含已被吞噬的队员。以剩余手牌和实际出战位为准。
          const live = new Set(bv.savedBySubUids || []);
          for (const arr of [st.drawPile, st.discardPile, bv.hand, bv.slots]) {
            for (const h of arr || []) if (h && !h.isCurse) live.add(h.uid);
          }
          if (live.size <= 4) return 0;
        }
        pool.splice(pool.indexOf(victim), 1);
        if (!fromDraw && !bv.isDryRun && Array.isArray(st.hand) && st.hand !== pool) {
          const k = st.hand.findIndex((h) => h && h.uid === victim.uid);
          if (k >= 0) st.hand.splice(k, 1);
        }
        if (fromDraw && bv.isDryRun) victim = cloneUnit(victim);
        const saved = triggerExhaustInBV(bv, victim);
        if (saved && Array.isArray(st.discardPile)) st.discardPile.push(victim);
        if (!bv.isDryRun) {
          if (!saved && Array.isArray(st.exhaustPile)) st.exhaustPile.push(victim);
          (bv.sacrificedUids || (bv.sacrificedUids = [])).push(victim.uid);
        }
        pushEv(bv, { type: 'sacrifice', heroUid: victim.uid, from: fromDraw ? 'draw' : 'hand', name: victim.shortName || victim.name, saved });
        return Math.max(1, victim.atk || 0);
      }
    };
  }

  // ---------------------------------------------------------------------------
  // 预估用的状态副本
  // ---------------------------------------------------------------------------
  function cloneUnit(h) {
    if (!h) return null;
    return {
      ...h,
      fx: JSON.parse(JSON.stringify(h.fx || {})),
      unitMods: Array.isArray(h.unitMods) ? h.unitMods.slice() : []
    };
  }

  function cloneStateForDryRun(state) {
    ensureBattleUid(state);
    const c = { ...state };
    c.slotLevels = { ...(state.slotLevels || {}) };
    c.slotMods = state.slotMods ? {
      slot1: (state.slotMods.slot1 || []).slice(),
      slot2: (state.slotMods.slot2 || []).slice(),
      slot3: (state.slotMods.slot3 || []).slice(),
      hand: (state.slotMods.hand || []).slice()
    } : null;
    c.relics = (state.relics || []).map((r) => ({ ...r, state: JSON.parse(JSON.stringify(r.state || {})) }));
    c.pendingKnives = (state.pendingKnives || []).map((pk) => ({ hero: cloneUnit(pk.hero), shots: pk.shots }));
    c.pendingScavengers = (state.pendingScavengers || []).map(cloneUnit);
    c.pendingHandEnd = (state.pendingHandEnd || []).map(cloneUnit);
    c.nextSlotAtk = (state.nextSlotAtk || [0, 0, 0]).slice();
    c.curSlotAtk = (state.curSlotAtk || [0, 0, 0]).slice();
    c.roundVanguardUids = { ...(state.roundVanguardUids || {}) };
    c.phantomSpawnedUids = { ...(state.phantomSpawnedUids || {}) };
    c.pendingPhantoms = (state.pendingPhantoms || []).map(cloneUnit);
    // 预估不应改动牌组 / 手牌引用
    // 献祭需要真实的剩余张数和抽牌堆候选。只复制会参与取牌的牌堆。
    delete c.hand; delete c.slots; delete c.exhaustPile;
    c.drawPile = (state.drawPile || []).slice();
    c.discardPile = (state.discardPile || []).slice();
    return c;
  }

  // ---------------------------------------------------------------------------
  // 回合开始
  // ---------------------------------------------------------------------------
  function onRoundStart(state, roster = null) {
    const events = [];
    // 易伤默认只持续一回合；「持续」类效果（破甲斥候 5 级）让它多留一回合
    if ((state.vulnHold || 0) > 0) { state.vulnHold -= 1; } else { state.bossVuln = false; state.vulnExtra = 0; }
    state.roundTeamPct = 0; // 本回合全队百分比加成（换牌学徒）
    state.roundExitCount = 0; // 本回合退场人数（幽核巨岩魔）
    state.roundSoulDiscardUsed = false;
    // 碎盾：每回合开始清掉小队一半护盾
    if (bossHasTrait(state, 'shatter') && (state.squadShield || 0) > 0 && (state.round || 1) > 1) {
      const lost = Math.ceil(state.squadShield * (((window.MT.V14_DATA.TRAIT_NUM || {}).shatterPct) || 0.5));
      state.squadShield -= lost;
      events.push({ type: 'toast', text: `💥 碎盾：护盾被击碎 ${lost}` });
    }
    state.roundClimax = 0; // 洗牌高潮（本回合换牌触发洗牌）
    // 英雄（体系重做第二版）：每回合重置的技能状态
    state.roundExileAtk = 0; state.roundExiledCards = []; state.roundClimaxReplayed = false;
    state.roundRainUsed = false; state.roundStarUsed = false; state.roundRerollArmed = false; state.roundCatalyzed = false;
    state.roundHouseUsed = false;
    state.roundSoulwardUsed = false;
    // 通用进化【破甲先声】：每波前 N 回合 Boss 易伤（必须在重置之后设置，否则会被上一行清掉）
    const vulnFx = state.heroPassive && state.heroPassive.evoFx;
    if (vulnFx && vulnFx.startBossVuln && (state.round || 1) <= (vulnFx.bossVulnRounds || 1)) state.bossVuln = true;
    // 进化【每回合开始护盾】（壁垒反震 / 铁壁先手）
    state.roundDiscardsCount = 0;
    state.roundUsedDiscard = false;
    // 「下一手全队加攻」（盾卫 5 级）在这里兑现
    state.roundTeamAtkBonus = state.nextRoundTeamAtk || 0;
    state.nextRoundTeamAtk = 0;
    state.roundStrikesTaken = 0;
    state.roundDmgTaken = 0;
    state.roundBulwarkHit = false;
    state.roundVanguardUids = {};
    state.disarmedUid = null;
    if (Array.isArray(state.pendingPhantoms) && state.pendingPhantoms.length > 0) {
      for (const ph of state.pendingPhantoms) {
        if (Array.isArray(state.hand) && state.hand.length < 9) {
          state.hand.push(ph);
          events.push({ type: 'toast', text: `👻 残影显形：【${ph.shortName || ph.name}】加入手牌！` });
        } else if (Array.isArray(state.drawPile)) {
          state.drawPile.push(ph);
          events.push({ type: 'toast', text: `👻 残影显形：【${ph.shortName || ph.name}】置入抽牌堆顶！` });
        }
      }
      state.pendingPhantoms = [];
    }
    const D = window.MT.V14_DATA;
    const intent = state.intent;
    // 焚手：烧掉随机手牌（进弃牌堆，不触发弃牌技）
    if (intent && intent.kind === 'burn' && Array.isArray(state.hand) && state.hand.length > 0) {
      const n = Math.min(state.hand.length, (D.INTENT_NUM && D.INTENT_NUM.burnCards) || 2);
      const burned = [];
      for (let i = 0; i < n; i++) {
        const k = Math.floor(Math.random() * state.hand.length);
        burned.push(state.hand.splice(k, 1)[0]);
      }
      if (Array.isArray(state.discardPile)) state.discardPile.push(...burned);
      events.push({ type: 'hand_burn', uids: burned.map((h) => h.uid) });
      events.push({ type: 'toast', text: `🔥 焚手：烧掉了 ${burned.map((h) => `【${h.shortName || h.name}】`).join('')}` });
    }
    // 缴械：手牌里攻击最高的一张本回合不能上场
    if (intent && intent.kind === 'disarm' && Array.isArray(state.hand) && state.hand.length > 0) {
      let best = null;
      for (const h of state.hand) if (!h.isCurse && (!best || (h.atk || 0) > (best.atk || 0))) best = h;
      if (best) {
        state.disarmedUid = best.uid;
        events.push({ type: 'toast', text: `⛓ 缴械：【${best.shortName || best.name}】本回合不能上场` });
      }
    }
    // 抢夺（核心循环 v2 动作 10）：抢走手里攻击最高的牌，下次出伤 +30%，出伤后归还
    if (intent && intent.kind === 'rob' && Array.isArray(state.hand) && state.hand.length > 0 && !state.robbedCard) {
      let best = null;
      for (const h of state.hand) if (!h.isCurse && (!best || (h.atk || 0) > (best.atk || 0))) best = h;
      if (best) {
        state.hand = state.hand.filter((h) => h !== best);
        state.robbedCard = best;
        state.nextHitBonusPct = (state.nextHitBonusPct || 0) + ((D.RHYTHM && D.RHYTHM.robPct) || 0.3);
        events.push({ type: 'toast', text: `🖐 抢夺：【${best.shortName || best.name}】被 Boss 抢走，下次出伤 +${Math.round(((D.RHYTHM && D.RHYTHM.robPct) || 0.3) * 100)}%，出伤后归还` });
      }
    }
    state.pendingKnives = [];
    state.pendingScavengers = [];
    state.pendingHandEnd = [];
    state.curSlotAtk = (state.nextSlotAtk || [0, 0, 0]).slice();
    state.nextSlotAtk = [0, 0, 0];
    state.curSlotAtk.forEach((v, i) => {
      if (v > 0) events.push({ type: 'toast', text: `蓄能：本回合 ${i + 1} 号位战力 +${v}！` });
    });
    const bv = makeBV(state, state.slots, state.hand, roster, events, false);
    // 每场第一回合：开局厄运（幸运四叶骰）+ 主将开场专属仪式视效
    if (!state.badLuckInit) {
      state.badLuckInit = true;
      state.waveBadLuck = Math.max(0, Math.round(FX().queryMod(bv, '开局厄运')));
      const hp0 = state.heroPassive;
      const hfx0 = (hp0 && hp0.evoFx) || {};
      if (hp0 && hp0.id === 'hero_04') events.push({ type: 'hero_fx', kind: 'gilded_mint', debt: (state.gold || 0) < 0 ? 1 : 0 });
      else if (hp0 && hp0.id === 'hero_09' && (state.relics || []).length > 0) events.push({ type: 'hero_fx', kind: 'vault_rotate', ...vaultState(state) });
      else if (hp0 && hp0.id === 'hero_10' && (hfx0.atonement || hfx0.curseCards || hfx0.bossDmgPct || hfx0.teamDmgPctAdd || ((hp0.evoList || []).some((e) => e && e.kind === 'contract')))) {
        events.push({ type: 'hero_fx', kind: 'abyss_seal', ...pactState(hp0), atone: hfx0.atonement ? 1 : 0 });
      }
    }
    FX().fire(bv, '回合开始', {});
    return events;
  }

  // ---------------------------------------------------------------------------
  // 单次出手（正常、再动、跟打、飞刀、召灵、追打都走这里）
  // ---------------------------------------------------------------------------
  function executeSingleStrike(bv, hero, ctx) {
    const state = bv.state;
    const isDryRun = bv.isDryRun;
    if (state.bossHp <= 0 && !isDryRun) return 0;

    const isKnife = Boolean(ctx.isKnife);
    if (!isKnife && FX().unitHasMod(hero, '不攻击')) {
      const ui = hero.ui || FX().deriveUi(FX().tplOf(hero));
      pushEv(bv, { type: 'amp_cast', heroUid: hero.uid, slotIdx: ctx.slotIdx, label: ui.ampRight ? `左侧 ×${ui.ampRight}` : '辅助' });
      return 0;
    }

    bv.hitIndex = (bv.hitIndex || 0) + 1;
    // 本场连段计数（体系重做：露西娅剑舞连段、全局多段连击反馈）：计的是「出手」（落空也算），飞刀和英雄追斩不计
    if (!isKnife && !ctx.isHeroSlash) state.fightStrikes = (state.fightStrikes || 0) + 1;
    const lv1 = ((state.slotLevels && state.slotLevels.slot1) || 1) - 1;
    const lv2 = ((state.slotLevels && state.slotLevels.slot2) || 1) - 1;
    const lv3 = ((state.slotLevels && state.slotLevels.slot3) || 1) - 1;

    let extraHeroAtk = -(hero.fightAtkPenalty || 0); // 威压的本场减攻
    let heroMult = 1;
    // 塞拉·刻位：站在出战位上的队员，自身同类槽空着时享受刻在这个位置上的铭文
    const slotR = (!isKnife && !ctx.isGhost && !ctx.isHeroUnit && ctx.slotIdx >= 0 && state.slotRunes) ? state.slotRunes[ctx.slotIdx] : null;
    const slotRuneUsed = Boolean(slotR && ((!hero.weaponRune && slotR.w) || (!hero.soulSeal && slotR.s)));
    const wRune = hero.weaponRune || (slotR && slotR.w) || (hero.glassBlade ? 'w_glass' : hero.ironPlated ? 'w_iron' : null);
    const sSeal = hero.soulSeal || (slotR && slotR.s) || (hero.redSeal ? 's_double' : hero.greedBadge ? 's_bounty' : null);
    const preVuln = Boolean(state.bossVuln);

    // --- 系统规则：兵纹 / 魂印 / 出战位升级 / 蓄能 ---
    const IN = window.MT.V14_DATA.INS_NUM;
    let insPct = 0; // 铭文、通用进化的「+X%」（规则 4：先相加再乘），出手上下文建好后并入 sk.pct
    const insK = FX().queryMod(bv, '铭文增幅') > 0 ? 1.5 : 1; // 第 2 层·刻骨：铭文数值效果 ×1.5
    // 铁壁在队员迈步前结算。把刻位来源随护盾发出，避免用上一次攻击的位置。
    const runeGuard = !hero.weaponRune && slotR?.w === 'w_iron';
    const runeDual = Boolean(slotR && slotR.w && slotR.s && !hero.weaponRune && !hero.soulSeal);
    const runeFormation = Boolean(state.heroPassive?.evoFx?.fullEngravePct &&
      [0, 1, 2].every(k => state.slotRunes?.[k]?.w || state.slotRunes?.[k]?.s));
    if (wRune === 'w_iron') bv.api.addShield(Math.round(IN.ironShield * insK), '铁壁纹',
      runeGuard ? { slotRune: { slotIdx:ctx.slotIdx, runeGuard, runeDual, runeFormation, runeAmp:insK>1 } } : null);
    if (wRune === 'w_poison') bv.api.addPoison(Math.round(IN.poison * insK));
    if (wRune === 'w_frost') bv.api.addFrost(Math.round(IN.frost * insK));
    if (wRune === 'w_vuln' && preVuln) insPct += (IN.vulnPct || 0.6) * insK;
    if (wRune === 'w_lucky') {
      // 体系重做：一次判定（计入奇运、走厄运保底），正面本次 +80%；去掉产金（经济层规则）
      if (isDryRun && bv.forecastFlags) bv.forecastFlags.gamble = true;
      const win = bv.api.rollWin(0.5);
      bv.api.gamble(win);
      if (win) {
        insPct += (IN.luckyPct || 0.8) * insK;
        pushEv(bv, { type: 'toast', text: `🎲 幸运纹：【${hero.shortName || hero.name}】本次 +80%！` });
      }
    }
    let higanBloodFed = false;
    const isMomijiHero = Boolean(state.heroPassive && state.heroPassive.id === 'hero_11');
    if (wRune === 'w_blood' && !isKnife) {
      const cost = IN.bloodCost || 6;
      const before = state.squadHp || 0;
      state.squadHp = Math.max(1, before - cost);
      const lost = before - state.squadHp;
      if (lost > 0) {
        bv.api.hpLoss(lost);
        if (isMomijiHero) { higanBloodFed = true; pushEv(bv, { type: 'higan_pact', heroUid: hero && hero.uid, slotIdx: ctx.slotIdx, cost: lost, shield: false }); }
      }
      insPct += (IN.bloodPct || 0.5) * insK;
    }
    const D_MOD = window.MT.V14_DATA;
    if (!isKnife && !ctx.noSlot && ctx.slotIdx >= 0 && ctx.slotIdx <= 2) {
      const slotKey = `slot${ctx.slotIdx + 1}`;
      const fallbackLv = (state.slotLevels && state.slotLevels[slotKey]) || 1;
      const sm = D_MOD && D_MOD.aggregateSlotMods
        ? D_MOD.aggregateSlotMods(state.slotMods, slotKey, fallbackLv)
        : null;
      if (sm) {
        if (sm.atk > 0) extraHeroAtk += sm.atk;
        if (sm.mult > 0) heroMult *= +(1 + sm.mult).toFixed(2);
        if (sm.shield > 0) bv.api.addShield(sm.shield, `${ctx.slotIdx + 1}号位强化`);
        if (sm.poison > 0) bv.api.addPoison(sm.poison);
        if (sm.frost > 0) bv.api.addFrost(sm.frost);
        if (sm.knife > 0 && bv.api.queueKnives) bv.api.queueKnives(hero, sm.knife);
        if (sm.rally > 0 && ctx.slotIdx < 2) {
          state.curSlotAtk = state.curSlotAtk || [0, 0, 0];
          for (let j = ctx.slotIdx + 1; j <= 2; j++) state.curSlotAtk[j] = (state.curSlotAtk[j] || 0) + sm.rally;
        }
        if (sm.bloodPct > 0) {
          const before = state.squadHp || 0;
          state.squadHp = Math.max(1, before - (sm.bloodCost || 5));
          const lost = before - state.squadHp;
          if (lost > 0) {
            bv.api.hpLoss(lost);
            if (isMomijiHero) { higanBloodFed = true; pushEv(bv, { type: 'higan_pact', heroUid: hero && hero.uid, slotIdx: ctx.slotIdx, cost: lost, shield: false }); }
          }
          insPct += sm.bloodPct;
        }
      }
      const cur = state.curSlotAtk || [0, 0, 0];
      if (ctx.slotIdx >= 0 && cur[ctx.slotIdx] > 0) extraHeroAtk += cur[ctx.slotIdx];
      if (ctx.slotIdx === 0 && sSeal === 's_vanguard') {
        state.roundVanguardUids = state.roundVanguardUids || {};
        if (!state.roundVanguardUids[hero.uid]) {
          state.roundVanguardUids[hero.uid] = true;
          state.curSlotAtk = state.curSlotAtk || [0, 0, 0];
          state.curSlotAtk[1] = (state.curSlotAtk[1] || 0) + IN.vanguardAtk;
          state.curSlotAtk[2] = (state.curSlotAtk[2] || 0) + IN.vanguardAtk;
          pushEv(bv, { type: 'toast', text: `⚔ 先锋印：2、3 号位本回合 +${IN.vanguardAtk} 攻击！` });
        }
      }
    }
    if (!isKnife && !ctx.isHeroSlash && hero && Array.isArray(hero.unitMods) && hero.unitMods.length > 0 && D_MOD && D_MOD.aggregateHeroUnitMods) {
      const um = D_MOD.aggregateHeroUnitMods(hero);
      if (um.mult > 0) heroMult *= +(1 + um.mult).toFixed(2);
      if (um.shield > 0) bv.api.addShield(um.shield, `${hero.shortName || hero.name}·强化`);
      if (um.poison > 0) bv.api.addPoison(um.poison);
      if (um.frost > 0) bv.api.addFrost(um.frost);
      if (um.knife > 0 && bv.api.queueKnives) bv.api.queueKnives(hero, um.knife);
      if (um.bloodPct > 0) {
        const before = state.squadHp || 0;
        state.squadHp = Math.max(1, before - (um.bloodCost || 5));
        const lost = before - state.squadHp;
        if (lost > 0) {
          bv.api.hpLoss(lost);
          if (isMomijiHero) { higanBloodFed = true; pushEv(bv, { type: 'higan_pact', heroUid: hero && hero.uid, slotIdx: ctx.slotIdx, cost: lost, shield: false }); }
        }
        insPct += um.bloodPct;
      }
    }
    // 赏金印：体系重做移出（按事件产金不符合经济层规则），旧存档里的赏金印不再产金
    if (wRune === 'w_glass') heroMult *= IN.glassMult;
    const solarRune = sSeal === 's_solar' || wRune === 'w_solar'; // 曜金刃：不再乘最终伤害，改为放大本卡自身出手的加成（v14Effects solarAmp）

    // --- 主将被动与进化（主将系统仍是代码规则）---
    const hp = state.heroPassive;
    const emptySlots = bv.emptySlots || 0;
    const evoFx = hp && hp.evoFx;
    const proc = (s) => { if (!isDryRun && bv.evoProcs) bv.evoProcs.add(s); };
    if (evoFx) {
      if (evoFx.fullSquadPct && emptySlots === 0) { insPct += evoFx.fullSquadPct; proc(`三军齐发 +${Math.round(evoFx.fullSquadPct * 100)}%`); }
      if (evoFx.fewSquadPct && emptySlots > 0) { insPct += evoFx.fewSquadPct; proc(`孤军 +${Math.round(evoFx.fewSquadPct * 100)}%`); }
      // —— 体系重做第二版英雄 ——
      if (evoFx.teamDmgPctAdd) { insPct += evoFx.teamDmgPctAdd; proc(`深渊 +${Math.round(evoFx.teamDmgPctAdd * 100)}%`); }
      if (evoFx.climaxPct && state.roundClimax && (state.roundExileAtk || 0) > 0) {
        const g = Math.round(evoFx.climaxPct * state.roundExileAtk);
        extraHeroAtk += g; proc(`洗牌高潮 +${g}攻`);
      }
      if (ctx.isHeroUnit && evoFx.lynnLonePct && emptySlots > 0) { insPct += emptySlots * evoFx.lynnLonePct; proc(`孤狼 +${Math.round(emptySlots * evoFx.lynnLonePct * 100)}%`); }
      if (runeFormation) {
        insPct += evoFx.fullEngravePct; proc(`阵纹 +${Math.round(evoFx.fullEngravePct * 100)}%`);
      }
      if (evoFx.oneHpMult > 1 && (state.squadHp || 0) === 1) { heroMult *= evoFx.oneHpMult; higanBloodFed = 'dance'; proc(`刀尖起舞 ×${evoFx.oneHpMult}`); }
    }

    // --- 出手上下文 ---
    const sk = {
      hero, slotIdx: ctx.slotIdx, leftHero: ctx.leftHero || null, noSlot: Boolean(ctx.noSlot),
      isRetrigger: Boolean(ctx.isRetrigger), isKnife, isGhost: Boolean(ctx.isGhost), main: Boolean(ctx.main),
      hitIndex: bv.hitIndex, cancelled: false, phase: 'self',
      selfAdd: 0, selfMult: 1, selfPct: 0, dmg: 0, mult: 1, pct: 0, steps: [], copyFrom: null, solar: solarRune,
      // 加法倍率（规则 4）：所有「+X%」累加到 pct，结算时 ×(1 + pct)
      addPct(owner, p) {
        if (this.phase === 'self') { this.selfPct += p; return; }
        this.pct += p;
        if (owner && owner.kind === 'relic') {
          const shown = this.copyFrom || owner;
          const t = FX().tplOf(owner.ref);
          this.steps.push({
            relicUid: shown.ref.uid,
            label: `${this.copyFrom ? '复制:' : ''}+${Math.round(p * 100)}% ${t.short || t.name || ''}`,
            fx: t.vfx || null, addAtk: 0, mult: 1 + p, isMult: true, isPct: true,
            afterBase: Math.round(this.dmg), afterMult: Number((this.mult * (1 + this.pct)).toFixed(2))
          });
        }
      },
      add(owner, a, m) {
        if (this.phase === 'self') { this.selfAdd += a; this.selfMult *= m; return; }
        this.dmg += a; this.mult *= m;
        if (owner.kind === 'relic') {
          const shown = this.copyFrom || owner;
          const t = FX().tplOf(owner.ref);
          const lbl = a ? `+${a}` : `×${+m.toFixed(2)}`;
          this.steps.push({
            relicUid: shown.ref.uid,
            label: `${this.copyFrom ? '复制:' : ''}${lbl} ${t.short || t.name || ''}`,
            fx: t.vfx || null,
            addAtk: a, mult: m, isMult: m !== 1,
            afterBase: Math.round(this.dmg), afterMult: Number(this.mult.toFixed(2))
          });
        }
      }
    };
    const prevStrike = bv.strike;
    bv.strike = sk;

    // 1) 自身效果（飞刀不触发）
    if (!isKnife) FX().fireOwner(bv, '自身出手', ownerOf(bv, hero), {});
    if (sk.cancelled) {
      ctx.cancelled = true;
      bv.strike = prevStrike;
      return 0;
    }

    // 2) 基础伤害
    sk.phase = 'any';
    sk.dmg = (hero.atk || 0) + sk.selfAdd + extraHeroAtk + (state.roundTeamAtkBonus || 0) + (state.fightTeamAtkBonus || 0);
    sk.mult = heroMult * sk.selfMult;
    insPct += (state.roundTeamPct || 0) + (state.fightTeamPct || 0); // 本回合 / 本场全队 +X%（学徒）
    sk.pct = sk.selfPct + insPct;
    const initBaseAtk = Math.round(sk.dmg);
    const initBaseMult = Number(sk.mult.toFixed(2));

    // 3) 场上其他人与秘宝的加成
    FX().fire(bv, '任意出手', {}, { excludeUid: hero.uid });

    // 4) Boss 状态倍率
    let statusMultLabel = null;
    const vulnM = +(1.4 + (state.vulnExtra || 0)).toFixed(2); // 斥候升级：它挂的易伤更重
    if (state.bossStunned) { sk.mult *= 1.5; statusMultLabel = '眩晕×1.5'; }
    else if (state.bossVuln) { sk.mult *= vulnM; statusMultLabel = `易伤×${vulnM}`; }
    // 冰封时间：冻结期间不再有全局 ×1.3（进攻收益交给「攻击冻结的 Boss」类卡）

    if (state.bossVuln && FX().queryMod(bv, '负面翻倍') > 0) sk.pct = (sk.pct || 0) + 0.2; // 第 2 层·深寒剧毒：易伤额外 +20%
    if (sk.bloodOath) sk.mult *= 2; // 第 2 层·血誓：自扣血的出手收益翻倍
    if (sk.bloodHero) sk.mult *= sk.bloodHero; // 红叶·燃血凝刃：自扣血的出手收益 ×1.5
    let finalDmg = Math.max(1, Math.round(sk.dmg * sk.mult * (1 + (sk.pct || 0))));
    // 灵巧：每回合第一段攻击落空；铁皮：每段减伤
    state.roundStrikesTaken = (state.roundStrikesTaken || 0) + 1;
    const dodged = bossHasTrait(state, 'dodge') && state.roundStrikesTaken <= (((window.MT.V14_DATA.TRAIT_NUM || {}).dodgeHits) || 1);
    const armor = (state.bossCfg && state.bossCfg.armor) || 0;
    // 剑客·跟斩：最终伤害至少为本手上一段实际伤害的 X（不再乘加成）
    if (!isKnife && !dodged && (bv.prevDealt || 0) > 0 && FX().unitHasMod(hero, '跟斩')) {
      const fol = FX().unitModValue(bv, ownerOf(bv, hero), '跟斩');
      const fd = Math.round(bv.prevDealt * fol);
      if (fd > finalDmg) { finalDmg = fd; statusMultLabel = `跟斩 ${Math.round(fol * 100)}%`; }
    }
    if (dodged) { finalDmg = 0; statusMultLabel = '闪避'; }
    else if (armor > 0) {
      finalDmg = Math.max(1, finalDmg - armor);
      statusMultLabel = statusMultLabel ? `${statusMultLabel} 铁皮-${armor}` : `铁皮-${armor}`;
    }
    const bossAliveBefore = state.bossHp > 0;
    // 薇洛·催化：本手直接伤害改为挂剧毒（每 N 点 1 层，手末一次挂上）
    const catalyzed = Boolean(bv.catalyze) && !dodged;
    if (catalyzed) bv.catalyzeStacks = (bv.catalyzeStacks || 0) + finalDmg / (bv.catalyzeDiv || 15);
    const {damage:dealt, broke} = (dodged || catalyzed) ? {damage:0, broke:false} : dealDamageToBoss(state, finalDmg, { ignoreShield: false }, bv.events, isDryRun);
    bv.totalDealt += dealt;
    // 时间轴上的「上一段」（剑客·跟斩读 prev_dealt）：飞刀、追斩不更新
    if (!isKnife && !ctx.isHeroSlash) bv.prevDealt = dealt; // 这一段的伤害（被 Boss 护盾吸收的也算）

    const rotIdx = state.rotationIdx == null ? 0 : state.rotationIdx;
    const rotR1 = (hp && hp.id === 'hero_09' && state.relics) ? state.relics[rotIdx] : null;
    const rotR2 = (hp && hp.id === 'hero_09' && evoFx && evoFx.rotationPair && state.relics) ? state.relics[rotIdx + 1] : null;
    const vaultHit = Boolean(!isDryRun && !isKnife && rotR1 && sk.steps.some(st => st.relicUid === rotR1.uid || (rotR2 && st.relicUid === rotR2.uid)));
    pushEv(bv, {
      type: 'strike',
      heroUid: hero.uid,
      heroName: hero.shortName || hero.name,
      templateId: hero.tplId || hero.id,
      unitId: hero.unitId,
      slotIdx: ctx.slotIdx,
      isKnife,
      catalyzed,
      isHeroUnit: Boolean(ctx.isHeroUnit),
      isGhost: Boolean(ctx.isGhost),
      isRetrigger: Boolean(ctx.isRetrigger),
      lynnMode: ctx.isHeroUnit ? ((evoFx && (evoFx.lynnSoloTriple || evoFx.lynnPackRetrig)) ? 2 : (evoFx && (evoFx.lynnLonePct || evoFx.lynnPack)) ? 1 : 0) : 0,
      echoStrike: Boolean(ctx.isEchoSlot2 || ctx.isEchoTrio),
      echoTrio: Boolean(ctx.isEchoTrio),
      climaxStrike: Boolean(!isKnife && evoFx && evoFx.climaxPct && state.roundClimax && (state.roundExileAtk || 0) > 0),
      slotRuneTriggered: slotRuneUsed,
      runeGuard, runeDual, runeFormation,
      runeAmp: Boolean(evoFx && evoFx.mods && evoFx.mods['铭文增幅']),
      vaultStrike: vaultHit,
      ...(!isDryRun && vaultHit ? vaultState(state) : {}),
      ...(!isDryRun && hp?.id === 'hero_10' ? pactState(hp) : {}),
      abyssStrike: Boolean(!isKnife && hp?.id === 'hero_10' && evoFx?.teamDmgPctAdd > 0),
      jackpotStrike: Boolean(!isKnife && sk._jackpot),
      dmg: dealt,
      poisonGain: catalyzed ? +(finalDmg / (bv.catalyzeDiv || 15)).toFixed(1) : 0,
      baseAtk: initBaseAtk,
      baseMult: initBaseMult,
      finalBaseAtk: Math.round(sk.dmg),
      finalMult: Number((sk.mult * (1 + (sk.pct || 0))).toFixed(2)),
      statusMultLabel,
      vfx: hero.vfx,
      higanSlashLv: (isMomijiHero && !isKnife && (higanBloodFed === 'dance' || sk.bloodHero || higanBloodFed)) ? (higanBloodFed === 'dance' ? 2 : 1) : 0,
      relicSteps: sk.steps,
      hitIndex: sk.hitIndex,
      dodged
    });
    // 露西娅·剑舞连段：每段出手把实际伤害的一部分存进剑势；满 N 段追斩（飞刀、追斩本身不计）
    const bladeFx = state.heroPassive && state.heroPassive.evoFx;
    const chargeBlade = bladeFx && bladeFx.bladeDance && !isKnife && !ctx.isHeroSlash;
    if (chargeBlade) {
      state.bladePower = (state.bladePower || 0) + Math.round((dodged ? 0 : dealt) * (bladeFx.bladePct || 0.3));
      state.bladeCount = (state.bladeCount || 0) + 1;
      const lastStrike = bv.events && bv.events[bv.events.length - 1];
      if (lastStrike && lastStrike.type === 'strike') { lastStrike.bladeAfter = state.bladePower; lastStrike.bladeCountAfter = state.bladeCount; }
    }
    if (broke) pushEv(bv, broke);
    if (chargeBlade && !bladeFx.bladeHandEnd && state.bladeCount >= (bladeFx.bladeEvery || 3) && state.bossHp > 0) {
      state.bladeCount = 0;
      heroSlash(bv, ctx.slotIdx);
    }
    if (dodged) {
      bv.strike = prevStrike;
      return 0;
    }

    if (wRune === 'w_vuln' && !preVuln && !state.bossVuln) {
      state.bossVuln = true;
      pushEv(bv, { type: 'boss_vuln' });
    }
    if (!isKnife && sSeal === 's_frenzy' && !hero.isCurse) {
      const fz = window.MT.V14_DATA.INS_NUM.frenzyAtk;
      hero.atk = (hero.atk || 0) + fz;
      if (!isDryRun && !hero.isTemporary && bv.roster) {
        const rHero = bv.roster.find((x) => x.uid === hero.uid);
        if (rHero && rHero !== hero) rHero.atk = (rHero.atk || 0) + fz;
      }
      pushEv(bv, { type: 'hero_grow', heroUid: hero.uid, text: `战狂+${fz}永久攻` });
    }

    // Boss 荆棘（系统规则）
    if (state.bossThorns && !isKnife) {
      let tDmg = 4;
      const before = state.squadHp;
      if (state.squadShield > 0) {
        const blk = Math.min(state.squadShield, tDmg);
        state.squadShield -= blk;
        tDmg -= blk;
      }
      if (tDmg > 0) state.squadHp = Math.max(1, state.squadHp - tDmg);
      const lost = before - state.squadHp;
      bv.thornLost = (bv.thornLost || 0) + lost;
      bv.thornBlocked = (bv.thornBlocked || 0) + 4 - tDmg;
      pushEv(bv, { type: 'thorns_hit', dmg: 4, lost, blocked: 4-tDmg });
    }

    if (state.pendingBreak) { state.pendingBreak = false; FX().fire(bv, '破招', {}); }
    // 5) 命中后效果
    sk.phase = 'hit';
    if (!isKnife) FX().fireOwner(bv, '自身命中', ownerOf(bv, hero), { dealt });
    if (sSeal === 's_solar' && bossAliveBefore && state.bossHp <= 0) {
      state.gold = (state.gold || 0) + 2;
      pushEv(bv, { type: 'gold_gain', amount: 2, heroUid: hero.uid });
      pushEv(bv, { type: 'toast', text: `☀ 曜金斩杀：【${hero.shortName || hero.name}】击杀赏金 +2G！` });
    }
    FX().fire(bv, '任意命中', { dealt }, { excludeUid: hero.uid });

    bv.strike = prevStrike;
    return finalDmg;
  }

  // 露西娅追斩：伤害 = 剑势 × 本手连斩递增（第 1 刀 ×1，第 2 刀 ×(1+step)…），算一次完整出手（触发命中效果）
  function heroSlash(bv, slotIdx, extraMult = 1) {
    const st = bv.state;
    const fx = (st.heroPassive && st.heroPassive.evoFx) || {};
    const n = bv.slashIndex || 0;
    const esc = (1 + n * (fx.bladeEscStep || 0.5)) * extraMult;
    let dmg = Math.round((st.bladePower || 0) * esc);
    st.bladePower = 0;
    bv.slashIndex = n + 1;
    if (dmg <= 0) return 0;
    const armor = (st.bossCfg && st.bossCfg.armor) || 0;
    if (armor > 0 && !fx.bladeIgnoreArmor) dmg = Math.max(1, dmg - armor);
    const {damage:dealt, broke} = dealDamageToBoss(st, dmg, { ignoreShield: Boolean(fx.bladeIgnoreArmor) }, bv.events, bv.isDryRun);
    bv.totalDealt += dealt;
    st.fightSlashes = (st.fightSlashes || 0) + 1;
    pushEv(bv, { type: 'hero_slash', ignoreShield: Boolean(fx.bladeIgnoreArmor), idx: n + 1, dmg: dealt, esc, slotIdx: slotIdx == null ? 1 : slotIdx, firstOfFight: st.fightSlashes === 1, bladeAfter: 0, bladeCountAfter: st.bladeCount || 0 });
    if (broke) pushEv(bv, broke);
    const prev = bv.strike;
    bv.strike = { hero: { uid: '__hero_slash', atk: dmg }, slotIdx: slotIdx == null ? 1 : slotIdx, isHeroSlash: true, isKnife: false, isRetrigger: false, hitIndex: bv.hitIndex || 0, phase: 'hit', add() {}, addPct() {} };
    FX().fire(bv, '任意命中', { dealt });
    bv.strike = prev;
    return dealt;
  }

  // 「行动后」类时机需要一个只读的出手上下文（提供 striker 等变量）
  function afterCtx(bv, slotIdx, hero) {
    return { hero, slotIdx, leftHero: slotIdx > 0 ? bv.slots[slotIdx - 1] : null, hitIndex: bv.hitIndex || 0,
      isRetrigger: false, isKnife: false, isGhost: false, main: true, phase: 'after', add() {} };
  }

  // ---------------------------------------------------------------------------
  // 换牌
  // ---------------------------------------------------------------------------
  // 「被抽到时」时机（体系重做：补牌节点，docs/设计-体系框架.md 0.5.4 节）
  function onCardsDrawn(state, drawnHeroes, roster = null) {
    const events = [];
    if (!drawnHeroes || drawnHeroes.length === 0) return { events };
    const bv = makeBV(state, state.slots || [null, null, null], state.hand || [], roster, events, false);
    for (const hero of drawnHeroes) {
      if (!hero) continue;
      FX().fireOwner(bv, '被抽到', { kind: 'unit', ref: hero, slotIdx: -1, handIdx: (state.hand || []).indexOf(hero) }, {});
    }
    return { events };
  }

  function onDiscard(state, discardedHeroes, remainingHand, roster = null, dryRun = false) {
    const events = [];
    if (!discardedHeroes || discardedHeroes.length === 0) return { totalDmg: 0, events, exhaustedUids: [] };
    const bv = makeBV(state, state.slots, remainingHand, roster, events, dryRun);

    state.roundUsedDiscard = true;
    const triggersPerCard = 1 + Math.max(0, Math.round(FX().queryMod(bv, '换牌触发')));
    const cards = discardedHeroes.length;

    FX().fire(bv, '换牌动作', { cards, _firstDiscard: discardedHeroes[0] });

    for (const hero of discardedHeroes) {
      state.waveDiscardsCount = (state.waveDiscardsCount || 0) + 1;
      state.roundDiscardsCount = (state.roundDiscardsCount || 0) + 1;
      FX().fire(bv, '换牌', { cards }, { excludeUid: hero.uid });
      const heldExtra = (hero.heldRounds || 0) >= 1 ? Math.max(0, Math.round(FX().queryMod(bv, '留手弃置再触发'))) : 0; // 旧物新用
      for (let t = 0; t < triggersPerCard + heldExtra; t++) {
        if (hero.soulSeal === 's_tactic') {
          state.fightTeamAtkBonus = (state.fightTeamAtkBonus || 0) + 10;
          pushEv(bv, { type: 'toast', text: `📜 弃策印：【${hero.shortName || hero.name}】被弃，本场全队 +10 攻！` });
        }
        FX().fireOwner(bv, '被弃', { kind: 'unit', ref: hero, slotIdx: -1, handIdx: -1 }, { cards });
      }
    }
    // 【弃牌改退场】（招魂师）：每回合第一次换牌，弃掉的牌里攻击最低的一张本波退场。调用方据 exhaustedUids 把它放进退场堆
    const exhaustedUids = [];
    if (!state.roundSoulDiscardUsed && FX().queryMod(bv, '弃牌改退场') > 0) {
      state.roundSoulDiscardUsed = true;
      let victim = null;
      for (const h of discardedHeroes) if (h && !h.isCurse && (!victim || (h.atk || 0) < (victim.atk || 0))) victim = h;
      if (victim) {
        const saved = triggerExhaustInBV(bv, victim);
        if (!saved) exhaustedUids.push(victim.uid);
        pushEv(bv, { type: 'sacrifice', heroUid: victim.uid, from: 'discard', name: victim.shortName || victim.name, saved });
      }
    }
    return { totalDmg: bv.totalDealt, events, exhaustedUids };
  }

  function hasHoldBenefit(h) {
    return h.soulSeal === 's_temper' || h.soulSeal === 's_volley' || h.weaponRune === 'w_volley'
      || (h.unitMods?.length && window.MT.V14_DATA.aggregateHeroUnitMods(h).handSelfAtk > 0)
      || FX().effectsOf(h).some(e => /\bin_hand\b|\bheld\b/.test(e.cond));
  }

  // 只勾选备用牌，留住上阵队员、已指定的祭品与留手收益。超过上限交给玩家自己挑。
  function sparePicks(state, slots = state.slots) {
    const active = slots.filter(Boolean);
    if (!active.length || state.discardSealed || state.discardsLeft <= 0) return [];
    const kept = new Set(active.flatMap(h => [h.uid, h.sacTargetUid]));
    const spare = state.hand.filter(h => !kept.has(h.uid) && !hasHoldBenefit(h));
    return spare.length <= 4 ? spare : [];
  }

  // 仅预演确认换牌至补抽前的确定效果。与实战一致，弃牌按手牌顺序处理。
  function forecastDiscard(state, picked) {
    if (!picked.size || state.discardSealed || state.discardsLeft <= 0) return null;
    const slotted = new Set(state.slots.filter(Boolean).map(h => h.uid));
    const hand = state.hand.map(cloneUnit);
    const out = hand.filter(h => picked.has(h.uid) && !slotted.has(h.uid));
    if (!out.length || out.length > 4) return null;
    const copy = cloneStateForDryRun({ ...state });
    copy.hand = hand.filter(h => !out.includes(h));
    copy.slots = state.slots.map(h => h && hand.find(c => c.uid === h.uid));
    copy.discardsLeft -= 1;
    const kept = copy.hand.filter(h => !slotted.has(h.uid));
    const res = onDiscard(copy, out, kept, null, true);
    const diff = key => (copy[key] || 0) - (state[key] || 0);
    const shots = b => (b.pendingKnives || []).reduce((n, x) => n + x.shots, 0);
    const chase = b => (b.pendingScavengers || []).length + (b.pendingHandEnd || []).length;
    return {
      purified: out.filter(h => h.isCurse && !h.unpurifiable).length,
      exhausted: res.exhaustedUids.length,
      poison: diff('bossPoison'), frost: diff('bossFrost'), shield: diff('squadShield'),
      vulnerable: !!copy.bossVuln && !state.bossVuln,
      knives: shots(copy) - shots(state), followUps: chase(copy) - chase(state),
      teamPct: Math.round(100 * diff('fightTeamPct')), teamAtk: diff('fightTeamAtkBonus'),
      roundPct: Math.round(100 * diff('roundTeamPct')),
      roundAtk: diff('roundTeamAtkBonus'), refunded: diff('discardsLeft') + 1,
      growth: hand.map((h,i) => ({ name: h.shortName, atk: h.atk - state.hand[i].atk })).filter(g => g.atk > 0)
    };
  }

  // 普通换牌入堆由实战、整局模拟和 AI 抽样共用。招魂紫符只改变实际退场的队员去向。
  function placeDiscards(state, discarded, result) {
    for (const h of discarded) {
      if (!h || (h.isCurse && !h.unpurifiable)) continue;
      const pile = result.exhaustedUids.includes(h.uid) ? state.exhaustPile : state.discardPile;
      pile.push(h);
    }
  }

  // ---------------------------------------------------------------------------
  // 出手阶段：上阵 → 由右向左行动 → 主循环后 → 手末追打 → 手末
  // ---------------------------------------------------------------------------
  function simulateOrExecuteStrike(state, slots, remainingHand, isDryRun, roster = null, fcOpts = null, onSlotEnd = null) {
    const wasCharging = Boolean(state.bossCharging);
    const chargeTarget = state.intent?.kind === 'charge' && !wasCharging ? chargeLimit(state) : 0;
    const oldCharge = state.chargeDealt || 0;
    const workState = isDryRun ? cloneStateForDryRun(state) : state;
    if (isDryRun) workState._fcLuck = (fcOpts && fcOpts.luck) || 'lose';
    const workSlots = isDryRun ? slots.map(cloneUnit) : slots.slice();
    // 扰阵（核心循环 v2 动作 13）：本回合号位左右翻转后出手
    if (state.intent && state.intent.kind === 'mirror') workSlots.reverse();
    const workHand = isDryRun ? remainingHand.map(cloneUnit) : remainingHand;
    const events = [];
    const links = [];
    const devouredUids = [];
    const savedBySubUids = [];
    workState.handSeq = (workState.handSeq || 0) + 1;

    const bv = makeBV(workState, workSlots, workHand, isDryRun ? null : roster, events, isDryRun);
    bv.savedBySubUids = savedBySubUids;
    bv.evoProcs = new Set();
    bv.hitIndex = 0;
    let safetyCap = 0;

    const canContinue = () => isDryRun || workState.bossHp > 0;
    const fireRetrig = () => FX().fire(bv, '再动', {});

    // 出手阶段专用 API
    bv.api.strikeSlot = (idx, opts = {}) => {
      fireRetrig(); runSlotStrike(idx, opts);
      // 第 2 层·连环：每手第一次额外出手之后，再追加 1 次同样的额外出手（只翻一层）
      if (opts.isRetrigger && !opts.fromLayer2 && !bv.chainUsed && FX().queryMod(bv, '连环') > 0) {
        bv.chainUsed = true; fireRetrig(); runSlotStrike(idx, { ...opts, fromLayer2: true });
      }
    };
    bv.api.ghostStrike = (unit, slotIdx) => {
      fireRetrig();
      if (safetyCap++ > 48) return;
      executeSingleStrike(bv, unit, { slotIdx: slotIdx == null ? 2 : slotIdx, isRetrigger: true, isGhost: true });
    };
    bv.api.summon = (owner, ratio) => {
      pushEv(bv, { type: 'spirit_summon', slotIdx: owner.slotIdx >= 0 ? owner.slotIdx : 2 });
      workState.waveSummonCount = (workState.waveSummonCount || 0) + 1;
      workState.waveSummonTriggered = true;
      fireRetrig();
      if (safetyCap++ > 48) return;
      const h = owner.ref;
      const spirit = { ...h, uid: h.uid + '_spirit', shortName: '剑灵', atk: Math.round((h.atk || 0) * ratio), fx: { ...(h.fx || {}) } };
      executeSingleStrike(bv, spirit, { slotIdx: owner.slotIdx >= 0 ? owner.slotIdx : 2, isRetrigger: true });
    };
    bv.api.devourLeft = (owner, ratio, cap = 0, lastWords = 1) => {
      const i = owner.slotIdx;
      const victim = i > 0 ? workSlots[i - 1] : null;
      if (!victim) return 0;
      const rawGain = Math.round((victim.atk || 0) * (ratio + FX().queryMod(bv, '吞噬加成')));
      const gain = cap > 0 ? Math.min(cap, rawGain) : rawGain;
      owner.ref.atk += gain;
      workSlots[i - 1] = null;
      const saved = triggerExhaustInBV(bv, victim, lastWords);
      if (saved) savedBySubUids.push(victim.uid); else devouredUids.push(victim.uid);
      links.push(`${i + 1}号吞噬${i}号 (+${gain}永久攻)`);
      pushEv(bv, { type: 'hero_grow', heroUid: owner.ref.uid, text: `吞噬+${gain}永久攻` });
      pushEv(bv, { type: 'ach_trigger', id: 'ach_sac_eat' });
      return gain;
    };

    // 【退场 自身】：本手结束时和玻璃刃一起结算
    const exitAfterHand = new Set();
    bv.api.exitSelf = (owner) => {
      if (owner.slotIdx < 0) return false;
      exitAfterHand.add(owner.ref.uid);
      return true;
    };

    // --- 上阵 ---
    const initialSlotted = workSlots.filter(Boolean);
    for (let i = 0; i < 3; i++) {
      if (workSlots[i]) {
        const times = 1 + Math.min(1, Math.round(FX().queryMod(bv, '开打时触发'))); // 第 2 层·鸣响
        for (let t = 0; t < times; t++) FX().fireOwner(bv, '上阵', { kind: 'unit', ref: workSlots[i], slotIdx: i, handIdx: -1 }, {});
      }
    }

    // 点名斩（核心循环 v2 动作 6）：点名位上的单位本手不出手，守值 ×1.5
    bv.markIdx = (workState.intent && workState.intent.kind === 'mark' && workState.intent.markIdx >= 0) ? workState.intent.markIdx : -1;
    // 防御层（docs/设计-核心循环v2.md 第 7 节）：上场单位的守值合计加进本回合护盾。只做加减法，不参与任何伤害计算
    {
      const D0 = window.MT.V14_DATA;
      const R0 = D0.RHYTHM || {};
      let defTotal = 0;
      for (let i = 0; i < 3; i++) {
        const h = workSlots[i];
        if (!h || h.isCurse) continue;
        const dv = (D0.unitDefOf ? D0.unitDefOf(h, workState) : (h.def || 0)) + ((workState.heroPassive && workState.heroPassive.defPerUnit) || 0);
        defTotal += i === bv.markIdx ? Math.round(dv * (R0.markDefMult || 1.5)) : dv;
      }
      workState.roundDefTotal = defTotal;
      if (defTotal > 0) bv.api.addShield(defTotal, '守值', { raw: true });
    }

    const activeCount = workSlots.filter(Boolean).length;
    const emptySlots = 3 - activeCount;
    bv.emptySlots = emptySlots;
    if (!isDryRun) workState.lastEmptySlots = emptySlots; // 围攻：本回合少派的人数
    if (activeCount > 0) runHeroSkillAtHandStart(bv);
    if (activeCount === 0) {
      return {
        directDmg: 0, poisonEndDmg: calcEndPoison(bv), shieldTotal: workState.squadShield, hits: 0,
        willBreak: false, willDirectKill: false, willPoisonKill: false, links: [], devouredUids, savedBySubUids, events: []
      };
    }

    // --- 预估连携文字（从效果与铭文派生）---
    for (let i = 0; i < 3; i++) {
      const h = workSlots[i];
      if (!h) continue;
      const ui = h.ui || FX().deriveUi(FX().tplOf(h));
      if ((ui.vuln || h.weaponRune === 'w_vuln') && i === 0 && (workSlots[1] || workSlots[2])) links.push('1号挂易伤×1.4 → 后续增伤');
      if (h.soulSeal === 's_vanguard' && i === 0 && (workSlots[1] || workSlots[2])) links.push(`1号先锋印 → 2/3号+${window.MT.V14_DATA.INS_NUM.vanguardAtk}攻`);
      if (ui.ampRight && i < 2 && workSlots[i + 1]) links.push(`${i + 1}号增幅 → ${i + 2}号伤害×${ui.ampRight}`);
      if (ui.retrigLeft && i > 0 && workSlots[i - 1]) links.push(`${i + 1}号复读 → ${i}号再出手`);
      if (ui.follow && i > 0 && workSlots[i - 1]) links.push(`${i}号出手 → ${i + 1}号跟打`);
      if (ui.emptyScale && emptySlots > 0) links.push(`${i + 1}号孤狼：空 ${emptySlots} 位`);
    }
    const totalPendingKnives = (workState.pendingKnives || []).reduce((s, pk) => s + pk.shots, 0);
    if (totalPendingKnives > 0) links.push(`🗡 蓄势飞刀 ×${totalPendingKnives} → 随首击齐射`);
    if ((workState.pendingScavengers || []).length > 0) links.push(`⚡ 首击后追打 ×${workState.pendingScavengers.length}`);
    (workState.pendingHandEnd || []).forEach((g) => links.push(`👻 手末补打【${g.shortName}】`));
    const hEvoFx = workState.heroPassive?.evoFx || {};
    const echoIdx = hEvoFx.echoPick && workState.echoSlotIdx === 0 ? 0 : 1;
    if (workState.heroPassive?.slot3TriggersSlot2 && workSlots[2] && workSlots[echoIdx] && bv.markIdx !== 2 && bv.markIdx !== echoIdx) {
      links.push(`主将：3号${hEvoFx.echoAll ? '每次出手' : '首击'} → 触发${echoIdx + 1}号再动`);
    }

    // 条件辅助的效果挂在「自身行动后」。普通轮次、回声和补位号令共用此入口。
    const assisting = new Set();
    function playAssist(hero, slotIdx) {
      if (assisting.has(hero.uid)) return;
      assisting.add(hero.uid);
      const prev = bv.strike;
      const start = events.length;
      bv.strike = afterCtx(bv, slotIdx, hero);
      try {
        FX().fireOwner(bv, '自身行动后', ownerOf(bv, hero), {});
      } finally {
        bv.strike = prev;
        assisting.delete(hero.uid);
      }
      if (isDryRun) return;
      const targets = new Set();
      for (let j = start; j < events.length; j++) {
        const e = events[j];
        if (e.slotIdx === slotIdx || e.isGhost || e.isKnife) continue;
        if (e.type === 'amp_cast' || (e.type === 'strike' && e.isRetrigger)) targets.add(e.slotIdx);
      }
      events.splice(start, 0, {
        type:'amp_cast', heroUid:hero.uid, slotIdx, targets:[...targets],
        label:targets.size === 2 ? '左右再动' : targets.size ? '再动' : '无可再动队友'
      });
    }

    function runSlotStrike(slotIdx, opts = {}) {
      if (safetyCap++ > 48) return;
      const hero = workSlots[slotIdx];
      if (!hero) return;
      if (slotIdx === bv.markIdx) return; // 点名斩：被点名的单位本手不出手
      const leftHero = slotIdx > 0 ? workSlots[slotIdx - 1] : null;
      const ctx = { slotIdx, leftHero, main: true,
        isRetrigger: Boolean(opts.isRetrigger), isEchoSlot2: Boolean(opts.isEchoSlot2), isEchoTrio: Boolean(opts.isEchoTrio)
      };
      executeSingleStrike(bv, hero, ctx);
      if (ctx.cancelled) {
        playAssist(hero, slotIdx);
        return ctx;
      }
      if (FX().unitHasMod(hero, '不攻击')) return;
      const prev = bv.strike;
      bv.strike = afterCtx(bv, slotIdx, hero);
      FX().fire(bv, '任意出手后', {}, { excludeUid: hero.uid });
      bv.strike = prev;
    }

    // --- 由右向左主循环 ---
    // 每次只取已蓄的这批，飞刀本身不得递归消耗正在迭代的队列。
    const fireKnives = slotIdx => {
      const pending = workState.pendingKnives;
      if (!pending || !pending.length) return;
      workState.pendingKnives = [];
      for (const pk of pending) {
        for (let k = 0; k < pk.shots; k++) {
          if (workState.bossHp <= 0 && !isDryRun) return;
          executeSingleStrike(bv, pk.hero, { slotIdx, isKnife: true, isRetrigger: k > 0 });
        }
      }
    };
    let hero06Fired = false;
    for (let i = 0; i < 3; i++) {
      const hero = workSlots[i];
      if (!canContinue()) break;
      if (!hero) continue;
      if (i === bv.markIdx) { pushEv(bv, { type: 'toast', text: `🎯 点名斩：${i + 1} 号位【${hero.shortName || hero.name}】本手不出手，守值 ×1.5` }); continue; }
      const owner = { kind: 'unit', ref: hero, slotIdx: i, handIdx: -1 };
      const actEv = { act_slot: i + 1, extraActs: 0 };
      FX().fireOwner(bv, '出手次数', owner, actEv);
      FX().fire(bv, '出手次数', actEv, { relicsOnly: true });
      let acts = 1 + ((hero.soulSeal === 's_double' || hero.redSeal) ? 1 : 0) + Math.max(0, actEv.extraActs);
      const hfx2 = (workState.heroPassive && workState.heroPassive.evoFx) || {};
      // 红叶 Ⅱ：残血时每手第一位出手的队员再出手 1 次
      if (hfx2.bloodLowExtraAct && !bv.bloodFirstDone && (workState.squadHp || 0) <= (workState.squadMaxHp || 1) * hfx2.bloodLowExtraAct) {
        acts += 1;
        pushEv(bv, { type: 'higan_extra_act', heroUid: hero.uid, slotIdx: i, name: hero.shortName || hero.name });
      }
      bv.bloodFirstDone = true;
      // 洛蒂 Ⅲ·天命所归：运势最高（≥4）的那一名队员多出手 1 次
      if (hfx2.fortuneTopExtra && !bv.fortuneTopDone && (hero.fortune || 0) >= 4) {
        const top = [...workSlots.filter(Boolean), ...workHand].reduce((m, x) => Math.max(m, x.fortune || 0), 0);
        if ((hero.fortune || 0) >= top) {
          acts += 1;
          bv.fortuneTopDone = true;
          pushEv(bv, { type: 'hero_fx', kind: 'dice_chosen', value: hero.fortune, slotIdx: i });
        }
      }
      const isAssist = FX().unitHasMod(hero, '不攻击');

      for (let a = 0; a < acts; a++) {
        if (!canContinue()) break;
        if (a > 0) fireRetrig();
        const action = runSlotStrike(i, { isRetrigger: a > 0 });

        const prev = bv.strike;
        bv.strike = afterCtx(bv, i, hero);
        if (!action?.cancelled) FX().fireOwner(bv, '自身行动后', owner, {});
        FX().fire(bv, '任意行动后', {}, { excludeUid: hero.uid });
        bv.strike = prev;

        if (!isAssist) fireKnives(i);

        // 首击后追打
        if (!isAssist && (workState.pendingScavengers || []).length > 0) {
          const queued = workState.pendingScavengers.slice();
          workState.pendingScavengers = [];
          for (const target of queued) {
            if (workState.bossHp <= 0 && !isDryRun) break;
            fireRetrig();
            executeSingleStrike(bv, target, { slotIdx: i, isRetrigger: true });
          }
        }

        // 尤莉·回声：3 号位第一次出手后，回声位再出手 1 次（Ⅱ 可选回声位；Ⅲ 全员回响 / 三重奏）
        if (i === 2 && canContinue() && echoIdx !== bv.markIdx && (!hero06Fired || hEvoFx.echoAll) && workState.heroPassive && workState.heroPassive.slot3TriggersSlot2 && workSlots[echoIdx]) {
          hero06Fired = true;
          const other = echoIdx === 1 ? 0 : 1;
          const hasTrioAlly = Boolean(hEvoFx.echoTrio && workSlots[other] && other !== bv.markIdx);
          pushEv(bv, { type: 'hero_fx', kind: 'echo_ribbon', slotIdx: echoIdx, otherIdx: hasTrioAlly ? other : -1, trio: hasTrioAlly });
          fireRetrig();
          runSlotStrike(echoIdx, { isRetrigger: true, isEchoSlot2: true });
          if (hasTrioAlly) {
            fireRetrig();
            runSlotStrike(other, { isRetrigger: true, isEchoTrio: true });
            if (!isDryRun) bv.evoProcs.add('三重奏·Ⅲ');
          }
        }
      }
      // 本位的命中、再动、追打均已结算。演武在此读取自己的临时战局，避免从提示文案还原数值。
      if (onSlotEnd) onSlotEnd(i, events.length);
    }

    // --- 琳恩·补位：每个空出战位，由琳恩本人从场下出手 1 次（Ⅱ 孤狼 / 狼群，Ⅲ 独行 / 头狼）---
    const lynnFx = workState.heroPassive && workState.heroPassive.evoFx;
    if (lynnFx && lynnFx.lynn && emptySlots > 0 && (workState.bossHp > 0 || isDryRun)) {
      const emptyIdx = [0, 1, 2].filter((k) => !workSlots[k]);
      const wv = workState.wave || 1;
      const lynn = { uid: '__hero_lynn', id: '__hero_lynn', shortName: '琳恩', name: '琳恩', atk: (lynnFx.lynnBase || 40) + (lynnFx.lynnPerWave || 24) * (wv - 1),
        unitId: workState.heroPassive.unitId, vfx: 'pfx_ace_eclipse_pounce', fx: {}, isHeroUnit: true };
      const n = (lynnFx.lynnSoloTriple && emptySlots === 2) ? 3 : emptySlots;
      for (let k = 0; k < n; k++) {
        if (workState.bossHp <= 0 && !isDryRun) break;
        const si = emptyIdx[k % emptyIdx.length];
        fireRetrig();
        if (safetyCap++ > 48) break;
        executeSingleStrike(bv, lynn, { slotIdx: si, isHeroUnit: true, isRetrigger: true, noSlot: !lynnFx.lynnPack, isGhost: true });
        if (lynnFx.lynnPackRetrig && canContinue()) {
          const adjs = [si - 1, si + 1].filter((adj) => adj >= 0 && adj <= 2 && adj !== bv.markIdx && workSlots[adj]);
          if (adjs.length > 0) pushEv(bv, { type: 'hero_fx', kind: 'eclipse_howl', slotIdx: si, targets: adjs });
          for (const adj of adjs) bv.api.strikeSlot(adj, { isRetrigger: true });
        }
      }
    }

    // --- 主循环后 ---
    bv.strike = afterCtx(bv, 2, null);
    FX().fire(bv, '主循环后', {});
    bv.strike = null;

    // --- 露西娅 Ⅲ·一闪：整手的剑势攒到最后一次斩出 ---
    const flashFx = workState.heroPassive && workState.heroPassive.evoFx;
    if (flashFx && flashFx.bladeDance && flashFx.bladeHandEnd && (workState.bladePower || 0) > 0 && (workState.bossHp > 0 || isDryRun)) {
      workState.bladeCount = 0;
      heroSlash(bv, 1, 1 + 0.2 * (bv.hitIndex || 0));
    }

    // --- 手末补打 ---
    for (const gh of (workState.pendingHandEnd || [])) {
      if (workState.bossHp <= 0) break;
      fireRetrig();
      executeSingleStrike(bv, gh, { slotIdx: 2, isGhost: true, isRetrigger: true });
    }
    workState.pendingHandEnd = [];

    // 薇洛·催化：本手被转换的伤害化作剧毒（属伤害转化，不吃负面翻倍），且本回合末暂不结算剧毒（闷炉蓄毒）
    if (bv.catalyze) workState.roundCatalyzed = true;
    const catalyzeGain = bv.catalyzeStacks > 0 ? Math.max(1, Math.round(bv.catalyzeStacks)) : 0;
    if (catalyzeGain) {
      const n = catalyzeGain;
      workState.bossPoison = (workState.bossPoison || 0) + n;
      pushEv(bv, { type: 'poison_apply', stacks: n, total: workState.bossPoison });
      pushEv(bv, { type: 'toast', text: `☣ 催化：本手伤害化作 ${n} 层剧毒（本回合末暂不结算）！` });
      bv.catalyzeStacks = 0;
    }

    // --- 手末：手牌区升级（系统规则）+ 铭文（援护纹 / 蓄锐印 / 残影印）+ 数据效果 ---
    for (const h of workHand) {
      if (h && (h.weaponRune === 'w_volley' || h.soulSeal === 's_volley') && (workState.bossHp > 0 || isDryRun)) {
        const vDmg = Math.max(1, Math.round((h.atk || 0) * window.MT.V14_DATA.INS_NUM.volleyPct));
        bv.api.damage(vDmg, { label: `${h.shortName || h.name}·援护` });
      }
    }
    const D_HAND = window.MT.V14_DATA;
    const handFallbackLv = (workState.slotLevels && workState.slotLevels.hand) || 1;
    const hm = D_HAND && D_HAND.aggregateSlotMods
      ? D_HAND.aggregateSlotMods(workState.slotMods, 'hand', handFallbackLv)
      : { handAtk: Math.max(0, handFallbackLv - 1) * 6, handShield: 0, handPoison: 0, handKnife: 0 };
    if (hm.handAtk > 0) {
      for (const h of workHand) {
        if (!h || h.isCurse) continue;
        h.atk += hm.handAtk;
        pushEv(bv, { type: 'hand_grow', heroUid: h.uid, amount: hm.handAtk });
      }
    }
    const validHand = workHand.filter((h) => h && !h.isCurse);
    if (validHand.length > 0) {
      if (hm.handShield > 0) bv.api.addShield(hm.handShield * validHand.length, '手牌区强化');
      if (hm.handPoison > 0) bv.api.addPoison(hm.handPoison * validHand.length);
      if (hm.handKnife > 0 && bv.api.queueKnives) bv.api.queueKnives(validHand[0], hm.handKnife * validHand.length);
    }
    for (const h of workHand) {
      if (!h || h.isCurse) continue;
      if (h.soulSeal === 's_temper') {
        const ta = window.MT.V14_DATA.INS_NUM.temperAtk;
        h.atk = (h.atk || 0) + ta;
        pushEv(bv, { type: 'hand_grow', heroUid: h.uid, amount: ta });
      }
      if (Array.isArray(h.unitMods) && h.unitMods.length > 0 && D_HAND && D_HAND.aggregateHeroUnitMods) {
        const um = D_HAND.aggregateHeroUnitMods(h);
        if (um.handSelfAtk > 0) {
          h.atk = (h.atk || 0) + um.handSelfAtk;
          pushEv(bv, { type: 'hand_grow', heroUid: h.uid, amount: um.handSelfAtk });
        }
      }
    }
    FX().fire(bv, '手末', {});
    if (FX().queryMod(bv, '回合末触发') > 0) FX().fire(bv, '手末', {}); // 第 2 层·长夜

    // 手牌区暗刃、手末追打等可在最后一个队员行动后蓄刀。
    fireKnives(workSlots.findIndex(Boolean));

    // 玻璃刃退场统一在我方手末结算（早于 Boss 行动与胜负返回，确保击杀时退场时效果不丢，退场时的护盾可挡当回合 Boss 攻击）
    for (let i = 0; i < 3; i++) {
      const h = workSlots[i];
      if (!h) continue;
      const isGlass = h.weaponRune === 'w_glass' || h.glassBlade;
      if (isGlass || exitAfterHand.has(h.uid)) {
        workSlots[i] = null;
        const saved = triggerExhaustInBV(bv, h);
        if (saved) {
          savedBySubUids.push(h.uid);
        } else {
          devouredUids.push(h.uid);
          if (isGlass) pushEv(bv, { type: 'toast', text: `玻璃刃【${h.shortName || h.name}】本波力竭退场` });
          else pushEv(bv, { type: 'self_exit', heroUid: h.uid, slotIdx: i, name: h.shortName || h.name });
        }
      }
    }

    workState.phantomSpawnedUids = workState.phantomSpawnedUids || {};
    const D = window.MT.V14_DATA;
    for (const orig of initialSlotted) {
      // 残影印：每场最多 INS_NUM.phantomPerBattle 次（计数存在 phantomSpawnedUids）
      if (orig && orig.soulSeal === 's_phantom' && (Number(workState.phantomSpawnedUids[orig.uid]) || 0) < D.INS_NUM.phantomPerBattle) {
        workState.phantomSpawnedUids[orig.uid] = (Number(workState.phantomSpawnedUids[orig.uid]) || 0) + 1;
        if (!isDryRun && workState.bossHp > 0 && D && D.makePhantomInstance) {
          const ph = D.makePhantomInstance(orig);
          workState.pendingPhantoms = workState.pendingPhantoms || [];
          workState.pendingPhantoms.push(ph);
          pushEv(bv, { type: 'toast', text: `👻 残影印：下回合生成【${ph.shortName}】入手！` });
        }
      }
    }

    // 仅在本次出手与敌人行动之间保存实际场上阵容。原始部署另用于点名、弃牌和退场归堆。
    if (!isDryRun) workState.roundActingSlots = workSlots;
    const willDirectKill = workState.bossHp <= 0;
    const bossHitPv = previewBossHit(bv, slots);
    const poisonEval = estimatePostBossPoison(bv, bossHitPv);
    const poisonEndDmg = poisonEval.poisonEndDmg;
    const willPoisonKill = poisonEval.willPoisonKill;
    // 回合末毒跳在蓄力斩前入账，和读条回复、破绽反击的时点不同。
    const chargeAfter = (workState.chargeDealt || 0) + poisonEndDmg;

    return {
      directDmg: bv.totalDealt,
      catalyzed: Boolean(bv.catalyze), catalyzeGain,
      poisonEndDmg,
      shieldTotal: workState.squadShield,
      retainedShield: !willDirectKill && workState.intent?.cat !== 'hit'
        ? carryShield(bv, workState.squadShield - bossHitPv.blocked) : 0,
      defTotal: workState.roundDefTotal || 0,
      emptySlots,
      incomingDmg: bossHitPv.total,
      thornLost: bv.thornLost || 0,
      thornBlocked: bv.thornBlocked || 0,
      enemySkip: !!(workState.bossStunned || (workState.bossFrozen && workState.frozenSkip)),
      beforeHitHp: workState.squadHp,
      survivesHit: poisonEval.survivesHit,
      channelHeal: poisonEval.channelHeal || 0,
      incomingBlocked: bossHitPv.blocked,
      incomingLost: bossHitPv.lost,
      incomingHealed: poisonEval.healed || 0,
      hits: bv.hitIndex,
      willBreak: chargeTarget ? oldCharge < chargeTarget && chargeAfter >= chargeTarget
        : Boolean(wasCharging && workState.bossStunned),
      chargeLeft: chargeTarget ? Math.max(0, chargeTarget - chargeAfter) : null,
      willDirectKill,
      willPoisonKill,
      hasGamble: Boolean(bv.forecastFlags.gamble),
      links,
      devouredUids,
      sacrificedUids: bv.sacrificedUids || [],
      savedBySubUids,
      evoProcs: Array.from(bv.evoProcs),
      events
    };
  }

  // ---------------------------------------------------------------------------
  // 英雄主动技能（体系重做第二版，docs/设计-英雄重写.md）：一个按钮，出手前按
  // ---------------------------------------------------------------------------
  function heroFx(state) { return (state && state.heroPassive && state.heroPassive.evoFx) || {}; }
  // 演出读取结算当时的轮值目标、契约和换牌收益，避免播放时再查已变化的战场。
  function vaultState(state) {
    const fx = heroFx(state);
    const idx = state.rotationIdx || 0;
    const relicNames = (state.relics || []).slice(idx, idx + (fx.rotationPair ? 2 : 1)).map(r => r.shortName || r.name);
    return { count: fx.rotationK || 2, pair: relicNames.length === 2, relicNames };
  }
  function pactState(hp) {
    const fx = hp.evoFx || {};
    const pacts = (hp.evoList || []).filter(e => e?.kind === 'contract' && e.fx?.contractCost).length;
    return { pacts, abyssPct: fx.atonement ? 0 : pacts * (fx.abyssPct || 0) };
  }
  function goldRainAmount(state) {
    const fx = heroFx(state);
    return Math.max(0, Math.min(fx.rainMax || 6, (state.gold || 0) + (fx.rainDebt || 0)));
  }
  // 星骰的目标和保底由预览与按下时共用。只读手牌，点下后才掷骰。
  function starDiceTarget(state) {
    let low = null;
    for (const h of (state.hand || [])) if (h && (h.fortune || 0) > 0 && (!low || h.fortune < low.fortune)) low = h;
    return { low, minF: low ? Math.min(6, Math.max(4, low.fortune + 1)) : 0 };
  }
  function heroSkillInfo(state, forecast = null) {
    const fx = heroFx(state);
    const kind = fx.skill || (fx.echoPick ? 'echoPick' : null);
    if (!kind) return null;
    if (kind === 'shieldBash') { // 克莱尔【壁垒】（核心循环 v2）：本回合上场队员守值翻倍，纯防御
      const left = Math.max(0, (fx.bashCharges || 1) - (state.fightBashUsed || 0));
      const extra = forecast?.defTotal;
      const effect = extra == null ? '上阵守值翻倍' : extra > 0 ? `额外 +${extra} 盾` : '本手无额外盾';
      const armed = Boolean(state.skillArmed) && left > 0;
      const sub = left <= 0 ? '本场已用完' : `${effect} · 本场剩 ${left} 次${armed ? ' · 再点取消' : ''}`;
      return { kind, title: armed ? '壁垒就绪' : '壁垒', sub, enabled: left > 0, armed };
    }
    if (kind === 'goldRain') {
      const n = goldRainAmount(state);
      const dmg = Math.round(n * (fx.rainPct || 0.02) * (state.bossMaxHp || 0));
      return { kind, title: '金币雨', sub: state.roundRainUsed ? '本回合已用' : state.skillArmed ? `已就绪 · 花 ${n}G` : `花 ${n}G → ${dmg} 伤害`, enabled: !state.roundRainUsed && n > 0, armed: Boolean(state.skillArmed) && !state.roundRainUsed };
    }
    if (kind === 'catalyze') {
      return { kind, title: state.skillArmed ? '催化中 · 蓄毒' : '催化', sub: state.skillArmed ? '伤害化毒 · 本回暂停毒伤结算' : `每${fx.catalyzeDiv || 15}伤→1毒 · 本回暂停毒结算`, enabled: true, armed: Boolean(state.skillArmed) };
    }
    if (kind === 'rotation') {
      const n = state.relics?.length || 0;
      const { count, relicNames } = vaultState(state);
      if (!relicNames.length) {
        // 上一场轮值的槽位可能已在商店售出，保留原有点击切换入口。
        return { kind, title: '轮值', sub: n ? '原槽位已空 · 点击重新选定' : '尚无秘宝', enabled: n > 0, armed: false };
      }
      const title = `${relicNames.length === 2 ? '双轮值' : '轮值'} ×${count}`;
      const sub = [...relicNames, n === 1 ? '自动生效' : '点击切换'].join(' · ');
      return { kind, title, sub, enabled: true, armed: true };
    }
    if (kind === 'starDice') {
      const armed = Boolean(state.roundRerollArmed);
      if (state.roundStarUsed) {
        return { kind, title: '星骰已用', sub: armed ? '本回合有效 · 下次反面重掷' : '下回合可用', enabled: false, armed };
      }
      const { low, minF } = starDiceTarget(state);
      const range = minF === 6 ? '6' : `${minF}–6`;
      const target = low ? `${low.shortName || low.name} · ${low.fortune === 6 ? '运势已满' : `运势 ${low.fortune} → ${range}`}` : '本回合';
      return { kind, title: '星骰 · 免费', sub: `${target} · 首次反面重掷`, enabled: true, armed };
    }
    if (kind === 'echoPick') {
      const e = state.echoSlotIdx === 0 ? 0 : 1;
      return { kind, title: `回声位：${e + 1} 号`, sub: '点击在 1 号 / 2 号之间切换', enabled: true, armed: true };
    }
    return null;
  }
  // 按钮被按下：切换 / 立刻生效。返回事件
  function heroSkillClick(state) {
    const events = [];
    const info = heroSkillInfo(state);
    if (!info || !info.enabled) return events;
    if (info.kind === 'shieldBash' || info.kind === 'goldRain' || info.kind === 'catalyze') state.skillArmed = !state.skillArmed;
    else if (info.kind === 'rotation') {
      const n = (state.relics || []).length;
      state.rotationIdx = n ? (((state.rotationIdx == null ? 0 : state.rotationIdx) + 1) % n) : 0;
      events.push({ type: 'hero_fx', kind: 'vault_rotate', ...vaultState(state) });
    } else if (info.kind === 'echoPick') {
      state.echoSlotIdx = state.echoSlotIdx === 0 ? 1 : 0;
      events.push({ type: 'hero_fx', kind: 'echo_pick', slotIdx: state.echoSlotIdx });
    } else if (info.kind === 'starDice') {
      state.roundStarUsed = true;
      state.roundRerollArmed = true;
      const { low, minF } = starDiceTarget(state);
      if (low) {
        const bv = makeBV(state, state.slots || [null, null, null], state.hand || [], null, events, false);
        const prevF = low.fortune || 1;
        let f = RNG().rollInt(minF, 6);
        const fb = Math.round(FX().queryMod(bv, '运势加成')); if (fb) f = Math.max(minF, Math.min(6, f + fb));
        low.fortune = f;
        const slotIdx = (state.slots || []).findIndex(h => h?.uid === low.uid);
        events.push({ type: 'hero_fx', kind: 'dice_roll', prevValue: prevF, value: f, slotIdx,
          targetName: low.shortName || low.name, chosen: f >= 5 ? 1 : 0 });
        events.push({ type: 'fortune', heroUid: low.uid, value: f });
        events.push({ type: 'toast', text: `🎲 星骰：【${low.shortName || low.name}】运势 ${prevF} → ${f}（保底 ≥4 不降点）` });
      } else {
        events.push({ type: 'hero_fx', kind: 'dice_roll', slotIdx: 1, chosen: 0 });
      }
    }
    return events;
  }
  // 出手开始（上阵之后）结算已按下的技能
  function runHeroSkillAtHandStart(bv) {
    const st = bv.state;
    const fx = heroFx(st);
    bv.catalyze = false;
    if (!fx.skill || !st.skillArmed) return;
    if (fx.skill === 'shieldBash') { // 克莱尔【壁垒】：守值合计再加一遍（= 守值翻倍）
      const left = (fx.bashCharges || 1) - (st.fightBashUsed || 0);
      const extra = st.roundDefTotal || 0;
      if (left > 0) {
        st.fightBashUsed = (st.fightBashUsed || 0) + 1;
        if (extra > 0) bv.api.addShield(extra, '壁垒', { raw: true, aegis: true });
      }
      st.skillArmed = false;
    } else if (fx.skill === 'goldRain') {
      const n = goldRainAmount(st);
      if (n > 0 && !st.roundRainUsed) {
        st.gold = (st.gold || 0) - n;
        st.fightRainSpent = (st.fightRainSpent || 0) + n;
        st.roundRainUsed = true;
        const dmg = Math.round(n * (fx.rainPct || 0.02) * (st.bossMaxHp || 0));
        pushEv(bv, { type: 'hero_skill', kind: 'goldRain', dmg, gold: n, canBreak: Boolean(fx.rainBreak), debt: st.gold < 0 });
        bv.api.damage(dmg, { label: `金币雨 ${n}G`, source: 'goldRain', ignoreShield: true, skipCharge: !fx.rainBreak, isEndPoison: !fx.rainBreak });
      }
      st.skillArmed = false;
    } else if (fx.skill === 'catalyze') {
      bv.catalyze = true;
      bv.catalyzeDiv = fx.catalyzeDiv || 15;
      bv.catalyzeStacks = 0;
      pushEv(bv, { type: 'hero_skill', kind: 'catalyze' });
      if (!bv.isDryRun) st.skillArmed = false;
    }
  }
  // 换牌之后（主游戏和模拟器共用）：莱拉的洗牌高潮、挑牌、满堂彩
  // 莱拉 Ⅱ·挑牌（手动版）：把选中的那张新牌烧进离场区
  function resolvePickDraw(state, card, roster = null) {
    const events = [];
    if (!card || !state.hand.includes(card)) return events;
    const fx = heroFx(state);
    state.hand = state.hand.filter((h) => h !== card);
    if (!card.isCurse) {
      state.exhaustPile.push(card);
      state.roundExileAtk = (state.roundExileAtk || 0) + (card.atk || 0);
      state.roundExiledCards = [...(state.roundExiledCards || []), card];
      events.push({ type: 'toast', text: `🃏 挑牌：【${card.shortName || card.name}】烧进离场区` });
    } else if (card.unpurifiable) {
      if (Array.isArray(state.discardPile)) state.discardPile.push(card);
      events.push({ type: 'toast', text: `☠ 【${card.shortName || card.name}】不可净化，已移入弃牌堆` });
    } else {
      events.push({ type: 'toast', text: `✨ 挑牌净化：【${card.shortName || card.name}】已彻底移除` });
    }
    const replay = climaxReplay(state, roster);
    events.push(...replay);
    if (state.roundClimax && fx.climaxPct) events.push({ type: 'hero_skill', kind: 'climax', bonusAtk: Math.round((state.roundExileAtk || 0) * fx.climaxPct), encore: replay.length > 0 });
    else events.push({ type: 'hero_fx', kind: 'deal_shuffle', encore: false });
    return events;
  }
  function climaxReplay(state, roster) {
    const events = [];
    const fx = heroFx(state);
    if (fx.climaxReplay && state.roundClimax && !state.roundClimaxReplayed) {
      state.roundClimaxReplayed = true;
      const bv = makeBV(state, state.slots, state.hand, roster, events, false);
      for (const h of (state.roundExiledCards || [])) if (h && !h.isCurse) FX().fireOwner(bv, '被弃', { kind: 'unit', ref: h, slotIdx: -1, handIdx: -1 }, { cards: 1 });
      events.push({ type: 'toast', text: '🎴 满堂彩：换掉和挑牌移除的队员再次触发被弃效果！' });
    }
    return events;
  }
  // 模拟器挑牌自动选卡评分（越高越优先烧进离场区）：先烧诅咒，保护辅助/复读/增幅卡，满堂彩时优先烧带「被弃时」词条的卡，其余烧最低攻
  function autoPickBurnCard(drawn, fx) {
    let best = null;
    let bestScore = -Infinity;
    for (const h of drawn) {
      if (!h) continue;
      let score;
      if (h.isCurse) {
        score = 1e6;
      } else {
        const tpl = FX() && FX().tplOf ? FX().tplOf(h) : null;
        const ui = h.ui || (tpl && FX() && FX().deriveUi ? FX().deriveUi(tpl) : null);
        const isSupport = Boolean(
          (FX() && FX().unitHasMod && FX().unitHasMod(h, '不攻击')) ||
          (ui && (ui.ampRight || ui.retrigLeft || ui.vuln))
        );
        const hasDiscardFx = Boolean(tpl && Array.isArray(tpl.effects) && tpl.effects.some((e) => e && e.trigger === '被弃'));
        score = -(h.atk || 0) + (isSupport ? -1000 : 0) + (fx && fx.climaxReplay && hasDiscardFx ? 200 : 0);
      }
      if (!best || score > bestScore) { best = h; bestScore = score; }
    }
    return best;
  }
  // opts.manualPick：挑牌交给界面（返回 pickCandidates），模拟器不传就走自动选卡评分
  function afterSwap(state, discarded, prevHandUids, roster = null, opts = {}) {
    const events = [];
    const fx = heroFx(state);
    const nonCurseDiscarded = (discarded || []).filter((h) => h && !h.isCurse);
    state.roundExileAtk = (state.roundExileAtk || 0) + nonCurseDiscarded.reduce((n, h) => n + (h.atk || 0), 0);
    state.roundExiledCards = [...(state.roundExiledCards || []), ...nonCurseDiscarded];
    // 莱拉 Ⅱ·挑牌：多摸 1 张，从新摸到的牌里选 1 张放进离场区
    if (fx.pickDraw && Array.isArray(state.drawPile) && state.drawPile.length > 0) {
      const extra = state.drawPile.shift();
      state.hand.push(extra);
      const drawn = state.hand.filter((h) => h && !(prevHandUids && prevHandUids.has(h.uid)));
      if (opts.manualPick && drawn.length > 1) { events.pickCandidates = drawn; return events; }
      const pick = autoPickBurnCard(drawn, fx);
      if (pick) {
        state.hand = state.hand.filter((h) => h !== pick);
        if (!pick.isCurse) {
          state.exhaustPile.push(pick);
          state.roundExileAtk += (pick.atk || 0);
          state.roundExiledCards.push(pick);
          events.push({ type: 'toast', text: `🃏 挑牌：【${pick.shortName || pick.name}】烧进离场区` });
        } else if (pick.unpurifiable) {
          if (Array.isArray(state.discardPile)) state.discardPile.push(pick);
          events.push({ type: 'toast', text: `☠ 【${pick.shortName || pick.name}】不可净化，已移入弃牌堆` });
        } else {
          events.push({ type: 'toast', text: `✨ 挑牌净化：【${pick.shortName || pick.name}】已彻底移除` });
        }
      }
    }
    // 莱拉 Ⅲ·满堂彩：洗牌高潮时，本回合离场牌的「被弃时」效果再触发 1 次
    const replay = climaxReplay(state, roster);
    events.push(...replay);
    if (state.roundClimax && fx.climaxPct) events.push({ type: 'hero_skill', kind: 'climax', bonusAtk: Math.round((state.roundExileAtk || 0) * fx.climaxPct), encore: replay.length > 0 });
    else if (state.heroPassive && state.heroPassive.id === 'hero_03') events.push({ type: 'hero_fx', kind: 'deal_shuffle', encore: false });
    return events;
  }
  // 战斗开始（主游戏和模拟器共用）：契约代价、带过来的毒、刻位
  function applyHeroBattleSetup(battle, run) {
    const fx = heroFx(battle);
    battle.fightBashUsed = 0;
    battle.skillArmed = false;
    battle.echoSlotIdx = run.echoSlotIdx === 0 ? 0 : 1;
    battle.rotationIdx = run.rotationIdx || 0;
    battle.slotRunes = fx.slotEngrave ? (run.slotRunes || null) : null;
    if (run.carryPoison > 0) { battle.bossPoison = (battle.bossPoison || 0) + run.carryPoison; run.carryPoison = 0; }
    const D = window.MT.V14_DATA;
    const M = window.MT && window.MT.V14_META;
    const asc = (!run || run.isTutorial || !M || !Array.isArray(M.ASCENSIONS))
      ? null
      : (M.ASCENSIONS.find((a) => a.lv === (run.ascension || 0)) || null);
    const nHeroCurse = Math.max(0, Math.round(fx.curseCards || 0));
    for (let i = 0; i < nHeroCurse && D && D.CURSE_TPL && Array.isArray(battle.drawPile); i++) {
      battle.drawPile.splice(RNG().rollInt(0, battle.drawPile.length), 0, D.makeHeroInstance(D.CURSE_TPL));
    }
    const nAscCurse = Math.max(0, Math.round((asc && asc.curseCards) || 0));
    const ascCurseTpl = D && (D.ASC_CURSE_TPL || D.CURSE_TPL);
    for (let i = 0; i < nAscCurse && ascCurseTpl && Array.isArray(battle.drawPile); i++) {
      battle.drawPile.splice(RNG().rollInt(0, battle.drawPile.length), 0, D.makeHeroInstance(ascCurseTpl));
    }
    // 换牌流开局补给：往抽牌堆随机混入 2 张低阶优先的【影子牌】（绝不复制 SSS，不继承铭文/永久成长，离场后下次洗牌消散）
    if (!run.isTutorial && Array.isArray(run.activeThemes) && run.activeThemes.includes('discard') && Array.isArray(battle.drawPile) && D && D.makeShadowInstance) {
      const cands = (run.roster || []).filter((h) => h && !h.isCurse && !h.isTemporary);
      const picks = RNG().pickByTier(cands, 'shadowCopy', 2, { replace: true });
      for (const src of picks) {
        const shadow = D.makeShadowInstance(src);
        const pos = RNG().rollInt(0, battle.drawPile.length);
        battle.drawPile.splice(pos, 0, shadow);
      }
    }
  }
  // 战斗胜利（首领战）：薇洛 Ⅲ·蔓延
  function onHeroBattleWon(battle, run) {
    const fx = heroFx(battle);
    if (fx.poisonCarry && !battle.isOutpost && (battle.bossPoison || 0) > 0) run.carryPoison = Math.floor(battle.bossPoison * fx.poisonCarry);
    run.echoSlotIdx = battle.echoSlotIdx;
    run.rotationIdx = battle.rotationIdx;
  }

  function calcEndPoison(bv, stacksOverride = null) {
    const st = bv.state;
    const stacks = stacksOverride != null ? stacksOverride : (st.bossPoison || 0);
    if (!(stacks > 0)) return 0;
    const purity = bossHasTrait(st, 'purity') ? (((window.MT.V14_DATA.TRAIT_NUM || {}).purityMult) || 0.5) : 1;
    return Math.round(stacks * poisonPerStackBV(bv) * FX().queryMod(bv, '毒伤倍率') * purity);
  }

  // 预估毒杀判定：Boss 在回合末毒跳前先出手（除非眩晕或当回合被主动冰封跳过），仅在我方能活过 Boss 攻击且跳毒足以击杀时返回 willPoisonKill = true（纯局部推演，绝不修改 state）
  function estimatePostBossPoison(bv, hp) {
    const st = bv.state;
    if (!(st.bossHp > 0)) return { poisonEndDmg: 0, willPoisonKill: false, survivesHit:true };
    const D = window.MT.V14_DATA || {};
    const bossSkips = Boolean(st.bossStunned) || Boolean(st.bossFrozen && st.frozenSkip);
    let simSquadHp = st.squadHp || 0;
    let channelHeal = 0;
    let simBossHp = st.bossHp || 0;
    let simPoison = st.bossPoison || 0;
    const intent = st.intent;

    if (!bossSkips && intent) {
      if (intent.kind === 'cleanse' && simPoison > 0) simPoison = Math.floor(simPoison / 2);
      if (intent.kind === 'channel' && intent.channelEnd) {
        channelHeal = channelRecovery(st);
        simBossHp += channelHeal;
      }
      let incoming = hp.lost;
      if (incoming > 0) {
        simSquadHp = Math.max(0, simSquadHp - incoming);
        if (simSquadHp <= 0) {
          const lfx = st.heroPassive && st.heroPassive.evoFx;
          const hasHeroSave = Boolean(lfx && lfx.bloodLock && !st.fightBloodLockUsed);
          const hasRelicSave = (st.relics || []).some((r) => {
            if (!r || !FX().effectsOf) return false;
            const effs = FX().effectsOf(r) || [];
            if (!effs.some((e) => e && e.trigger === '致命' && e.action === '锁血')) return false;
            // 读取本场的真实触发次数。复活后的同场后续回合不能再次锁血。
            return FX().getCounter(FX().ownerFromRelic(r), '波.不灭', st) === 0;
          });
          if (hasHeroSave || hasRelicSave) simSquadHp = 1;
        }
        if (intent.kind === 'drain' && hp.total > 0 && simSquadHp > 0) {
          const IN = D.INTENT_NUM || {};
          const heal = Math.max(0, Math.min(Math.round((st.bossMaxHp || 0) * (IN.drainHealPct || 0.1) * (incoming / hp.total)), (st.bossMaxHp || 0) - simBossHp));
          simBossHp += heal;
        }
      }
    }

    const survivesHit = simSquadHp > 0;
    const healed = blockHeal(st, hp.blocked, simSquadHp);
    if (!survivesHit || !(simPoison > 0) || st.roundCatalyzed) return { poisonEndDmg: 0, willPoisonKill: false, survivesHit, channelHeal, healed };
    const ticks = 1 + (FX().queryMod(bv, '回合末触发') > 0 ? 1 : 0);
    const keep = FX().queryMod(bv, '毒保留');
    const tfx = st.heroPassive && st.heroPassive.evoFx;
    const pFloor = tfx && tfx.poisonFloor;
    let totalPoisonDmg = 0;
    let curStacks = simPoison;
    for (let pt = 0; pt < ticks; pt++) {
      if (!(curStacks > 0) || totalPoisonDmg >= simBossHp) break;
      totalPoisonDmg += withWeakness(st, calcEndPoison(bv, curStacks));
      if (keep < 1) curStacks = Math.ceil(curStacks * keep);
      if (pFloor && curStacks > 0) curStacks = Math.max(curStacks, pFloor);
    }
    if (st.bossCfg?.bulwarkPct > 0) {
      const left = Math.max(0, Math.round(st.bossMaxHp * st.bossCfg.bulwarkPct) - (st.roundDmgTaken || 0));
      totalPoisonDmg = Math.min(totalPoisonDmg, left);
    }
    return {
      survivesHit, channelHeal, healed, poisonEndDmg: totalPoisonDmg,
      willPoisonKill: survivesHit && totalPoisonDmg >= simBossHp
    };
  }

  // ---------------------------------------------------------------------------
  // 核心循环 v2：出伤计划（主结算和预估共用，docs/设计-核心循环v2.md 1.1、3.2 节）
  // 只用小队血量尺度的数：意图伤害、加成百分比、冰霜减伤。不读任何我方伤害数值。
  // ---------------------------------------------------------------------------
  function channelRecovery(st) {
    const keep = Math.max(0, 1 - (st.channelDealt || 0) / chargeLimit(st));
    const max = st.bossMaxHp;
    return Math.min(max - st.bossHp, Math.round(max * window.MT.V14_DATA.RHYTHM.channelHealPct * keep));
  }
  function bossHitPlan(st, bv, intent, opts = {}) {
    const D = window.MT.V14_DATA;
    const R = D.RHYTHM || {};
    const TNx = D.TRAIT_NUM || {};
    // 破绽的反击按本回合实际掉血量计算，不叠加普通攻击倍率。
    if (intent?.kind === 'weak') {
      const frac = Math.min(1, (st.roundDealt || 0) / chargeLimit(st));
      const total = Math.round((intent.counterBase || 0) * (R.weakCounterPct || .6) * frac);
      return total > 0 ? { total, segs:[total], share:1, label:'破绽反击' } : null;
    }
    if (!intent || intent.cat !== 'hit' || !(intent.dmg > 0)) return null;
    let dmg = intent.dmg;
    if ((st.nextHitBonusPct || 0) > 0) dmg *= 1 + st.nextHitBonusPct; // 抢夺 / 围堵
    if ((st.bossShieldGained || 0) > 0 && (st.bossShield || 0) > 0) { // 魔盾没打破的部分
      dmg *= 1 + Math.min(1, st.bossShield / st.bossShieldGained) * (R.shieldBonusPct || 0.5);
    }
    if (intent.kind === 'sweep') dmg *= 1 + (R.sweepPerCard || 0.1) * (opts.handCount || 0);
    if (intent.kind === 'mark' && opts.markOccupied) dmg *= (R.markDmgMult || 0.5);
    if ((st.bossFrost || 0) > 0) {
      const extraFr = FX().queryMod(bv, '冰霜减伤');
      const mult = st.bossFrozen ? 0.5 : Math.max(extraFr > 0 ? 0.4 : 0.55, 1 - st.bossFrost * (0.05 + extraFr));
      dmg *= mult;
    }
    const cfx = st.heroPassive && st.heroPassive.evoFx;
    if (cfx && cfx.bossDmgPct) dmg *= 1 + cfx.bossDmgPct; // 卡米拉的契约代价
    if (bossHasTrait(st, 'siege') && (opts.emptySlots || 0) > 0) dmg *= 1 + (TNx.siegePct || 0.25) * opts.emptySlots; // 围攻（特性）
    if (bossHasTrait(st, 'execute') && (opts.squadHp || 0) <= (st.squadMaxHp || 1) * (TNx.executeBelow || 0.3)) dmg *= (TNx.executeMult || 2); // 处决
    dmg = Math.max(1, Math.round(dmg));
    if (intent.kind === 'multi') {
      const n = R.multiSegs || 4;
      const seg = Math.max(1, Math.round(dmg * (R.multiTotal || 1.2) / n));
      return { total: seg * n, segs: Array(n).fill(seg), share: R.multiShieldShare || 0.5 };
    }
    return { total: dmg, segs: [dmg], share: 1 };
  }
  // 护盾对出伤：普通出伤按顺序消耗护盾；连斩每段按护盾的一半重新生效（不消耗）
  function applyPlanToShield(plan, shield, breach) {
    let sh = Math.max(0, shield || 0);
    let blocked = 0;
    let lost = 0;
    for (const seg of plan.segs) {
      const blockable = breach ? Math.ceil(seg / 2) : seg;
      const cap = plan.share < 1 ? Math.floor(shield * plan.share) : sh;
      const b = Math.max(0, Math.min(cap, blockable));
      if (plan.share >= 1) sh -= b;
      blocked += b;
      lost += seg - b;
    }
    return { blocked, lost, shieldLeft: sh };
  }
  function carryShield(bv, shield) {
    if (!(shield > 0)) return 0;
    const keep = FX().queryMod(bv, '护盾保留');
    return keep > 0 ? Math.floor(shield * Math.min(1, keep)) : 0;
  }
  function blockHeal(state, blocked, hp) {
    const pct = state.heroPassive?.evoFx?.blockHealPct;
    return hp > 0 && pct && blocked > 0
      ? Math.max(0, Math.min((state.squadMaxHp || 100) - hp, Math.round(blocked * pct))) : 0;
  }
  function resolveSquadHit(state, bv, plan, intent, events) {
    const D = window.MT.V14_DATA;
    const IN = D.INTENT_NUM || {};
    const sh0 = state.squadShield || 0;
    // 残血破绽：小队血量 ≤25% 时，护盾只能挡下一半伤害
    const breach = sh0 > 0 && state.squadHp <= (state.squadMaxHp || 100) * (((D.TRAIT_NUM || {}).breachHpPct) || 0.25);
    const r = applyPlanToShield(plan, sh0, breach);
    state.squadShield = r.shieldLeft;
    const blocked = r.blocked;
    let incoming = r.lost;
    const rawIncoming = plan.total;
    if (breach && blocked > 0) {
      events.push({ type: 'breach', blocked });
      if (incoming > 0) events.push({ type: 'toast', text: `💔 残血破绽：护盾只能挡一半，挡下 ${blocked}，仍受 ${incoming}` });
    }
    let higanLocked = false;
    if (incoming > 0) {
      state.squadHp = Math.max(0, state.squadHp - incoming);
      bv.api.hpLoss(incoming);
      if (state.squadHp <= 0) {
        bv.lethal = { saved: false };
        FX().fire(bv, '致命', {});
        const lfx = state.heroPassive && state.heroPassive.evoFx;
        if (state.squadHp <= 0 && lfx && lfx.bloodLock && !state.fightBloodLockUsed) {
          state.fightBloodLockUsed = true; state.squadHp = 1; bv.lethal.saved = true; higanLocked = true;
        }
      }
    }
    // 克莱尔 Ⅲ·回春：护盾挡下的伤害按比例回血
    const healed = blockHeal(state, blocked, state.squadHp);
    state.squadHp += healed;
    events.push({
      type: 'boss_attack', rawDmg: rawIncoming, blocked, healed, hpLost: incoming,
      hpAfter: state.squadHp, shieldAfter: state.squadShield, saved: Boolean(bv.lethal?.saved),
      segs: plan.segs.length, label: plan.label || (intent && intent.skillName) || '', higanLock: higanLocked
    });
    if (higanLocked) events.push({ type: 'toast', text: '☂ 红叶：锁住最后 1 血！' });
    FX().fire(bv, '受击', { dmg: rawIncoming, blocked, lost: incoming });
    // 吸血斩：按未被护盾挡住的比例回血
    if (intent && intent.kind === 'drain' && !plan.label && incoming > 0) {
      healBoss(state, state.bossMaxHp * (IN.drainHealPct || 0.1) * (incoming / rawIncoming), '吸血', events, false);
    }
    // 偷金
    if (bossHasTrait(state, 'thief') && (state.gold || 0) > 0) {
      const steal = Math.min(state.gold, Math.max(1, Math.floor(state.gold * (((D.TRAIT_NUM || {}).thiefPct) || 0.1))));
      state.gold -= steal;
      events.push({ type: 'toast', text: `💰 偷金：被偷走 ${steal}G` });
    }
    return incoming;
  }
  // 预览：本回合 Boss 出伤预计多少、护盾挡多少、掉多少血（出手预估用；在出手结算之后的工作状态上算）
  function previewBossHit(bv, deployed) {
    const st = bv.state;
    const intent = st.intent;
    const bossSkips = Boolean(st.bossStunned) || Boolean(st.bossFrozen && st.frozenSkip) || !(st.bossHp > 0);
    if (bossSkips || !intent || (intent.cat !== 'hit' && intent.kind !== 'weak')) return { total: 0, blocked: 0, lost: 0 };
    const handCount = (bv.hand || []).filter((h) => h && !h.isCurse).length;
    const markOccupied = intent.kind === 'mark' && intent.markIdx >= 0 && Boolean(deployed[intent.markIdx]);
    // 上一手留下的冻结在敌人行动前解除。
    const acting = st.bossFrozen && !st.frozenSkip ? { ...st, bossFrozen:false } : st;
    const plan = bossHitPlan(acting, bv, intent, { handCount, markOccupied, emptySlots: bv.emptySlots || 0, squadHp: st.squadHp });
    if (!plan) return { total: 0, blocked: 0, lost: 0 };
    const sh = st.squadShield || 0;
    const breach = sh > 0 && st.squadHp <= (st.squadMaxHp || 100) * ((((window.MT.V14_DATA || {}).TRAIT_NUM) || {}).breachHpPct || 0.25);
    const r = applyPlanToShield(plan, sh, breach);
    return { total: plan.total, blocked: r.blocked, lost: r.lost };
  }

  // ---------------------------------------------------------------------------
  // Boss 行动与回合末
  // ---------------------------------------------------------------------------
  function onBossActAndRoundEnd(state, slots, remainingHand, intent, roster) {
    const events = [];
    const acting = state.roundActingSlots || slots;
    delete state.roundActingSlots;
    const bv = makeBV(state, acting, remainingHand, roster, events, false);
    // 「在手里留过几回合」（厚积者）
    for (const h of remainingHand || []) if (h) h.heldRounds = (h.heldRounds || 0) + 1;
    // 威压：回合末每张留在手里的牌，本场攻击 −X
    if (bossHasTrait(state, 'oppress') && state.bossHp > 0) {
      const pen = (window.MT.V14_DATA.TRAIT_NUM || {}).oppressAtk || 8;
      let n = 0;
      for (const h of remainingHand || []) if (h && !h.isCurse) { h.fightAtkPenalty = (h.fightAtkPenalty || 0) + pen; n++; }
      if (n > 0) events.push({ type: 'toast', text: `👁 威压：手里的 ${n} 张牌本场攻击 −${pen}` });
    }

    // 冰封时间：冻结那一回合 Boss 跳过行动；冰封持续到玩家下一手结束，Boss 下一次行动前解冻
    if (state.bossFrozen && !state.frozenSkip) {
      state.bossFrozen = false;
      events.push({ type: 'shatter', nextAt: freezeAt(state) });
    }
    const frozenSkip = state.bossHp > 0 && Boolean(state.bossFrozen) && Boolean(state.frozenSkip);
    state.frozenSkip = false;
    if (frozenSkip && intent) events.push({ type: 'frozen_skip', skillName: intent.skillName || '行动' });
    const D = window.MT.V14_DATA;
    const R = D.RHYTHM || {};
    const IN = D.INTENT_NUM || {};
    const ik = intent && intent.kind;
    const isHit = Boolean(intent && intent.cat === 'hit');
    const thr = Math.max(1, state.bossBreakThreshold || (state.bossCfg && state.bossCfg.breakThreshold) || 1);
    if (state.bossHp > 0 && !state.bossStunned && !frozenSkip && intent) {
      // —— 出题 / 自身动作：回合末效果（docs/设计-核心循环v2.md 3.3–3.5 节）——
      if (ik === 'shield' && intent.shieldGain) {
        state.bossShield += intent.shieldGain;
        state.bossShieldGained = (state.bossShieldGained || 0) + intent.shieldGain;
        events.push({ type: 'boss_shield', amount: intent.shieldGain });
      }
      if (ik === 'curse' && Array.isArray(state.drawPile) && D.CURSE_TPL) {
        const n = IN.curseCards || 2;
        for (let i = 0; i < n; i++) {
          const c = D.makeHeroInstance(D.CURSE_TPL);
          state.drawPile.splice(Math.floor(Math.random() * (state.drawPile.length + 1)), 0, c);
        }
        events.push({ type: 'toast', text: `☠ 诅咒：${n} 张诅咒牌混进了抽牌堆` });
      }
      if (ik === 'oppress') {
        const pen = (D.TRAIT_NUM || {}).oppressAtk || 8;
        let n = 0;
        for (const h of remainingHand || []) if (h && !h.isCurse) { h.fightAtkPenalty = (h.fightAtkPenalty || 0) + pen; n++; }
        if (n > 0) events.push({ type: 'toast', text: `👁 威压：手里的 ${n} 张牌本场攻击 −${pen}` });
      }
      if (ik === 'siege') {
        const e = state.lastEmptySlots || 0;
        if (e > 0) {
          state.nextHitBonusPct = (state.nextHitBonusPct || 0) + (R.siegePct || 0.25) * e;
          events.push({ type: 'toast', text: `🧱 围堵：空了 ${e} 个位置，下次出伤 +${Math.round((R.siegePct || 0.25) * e * 100)}%` });
        }
      }
      if (ik === 'rage') {
        const before = state.bossRagePct || 0;
        const keep = Math.max(0, 1 - (state.roundDealt || 0) / thr);
        state.bossRagePct = Math.round((before + (R.rageStep || 0.2)) * keep * 100) / 100;
        events.push({ type: 'toast', text: `😡 蓄怒：之后的出伤 +${Math.round(state.bossRagePct * 100)}%${keep < 1 ? `（本回合伤害消掉了 ${Math.round((1 - keep) * 100)}%）` : ''}` });
      }
      if (ik === 'channel' && intent.channelEnd) {
        const keep = Math.max(0, 1 - (state.channelDealt || 0) / thr);
        const healed = healBoss(state, channelRecovery(state), '读条回复', events, false);
        events.push({ type: 'toast', text: `✚ 读条回复：回复 ${healed}${keep < 1 ? `（被打断 ${Math.round((1 - keep) * 100)}%）` : ''}` });
        state.channelDealt = 0;
      }
      // —— 出伤 ——
      if (isHit || ik === 'weak') {
        const handCount = (remainingHand || []).filter((h) => h && !h.isCurse).length;
        const markOccupied = intent.kind === 'mark' && intent.markIdx >= 0 && Boolean((slots || [])[intent.markIdx]);
        const plan = bossHitPlan(state, bv, intent, { handCount, markOccupied, emptySlots: state.lastEmptySlots || 0, squadHp: state.squadHp });
        if (plan) resolveSquadHit(state, bv, plan, intent, events);
        if (isHit) state.hitsLanded = (state.hitsLanded || 0) + 1;
      }
    }
    // 出伤回合结束（无论这次出伤是否落空）：清掉一次性加成，归还被抢的牌
    if (isHit) {
      state.nextHitBonusPct = 0;
      state.bossShieldGained = 0;
      if (state.robbedCard) {
        const c = state.robbedCard;
        state.robbedCard = null;
        if (Array.isArray(state.hand)) state.hand.push(c);
        events.push({ type: 'toast', text: `🖐 【${c.shortName || c.name}】回到了手里` });
      }
    }

    // 回合末护盾（核心循环 v2 7.2 节）：护盾最多保留到 Boss 出伤——出伤回合结束后一律清空；
    // 「护盾保留」类效果（克莱尔、盾山）只在出题 / 自身回合生效，不能跨过出伤囤积
    if (state.squadShield > 0 && isHit) {
      state.squadShield = 0;
    } else if (state.squadShield > 0) {
      const beforeShield = state.squadShield;
      state.squadShield = carryShield(bv, beforeShield);
      if (state.squadShield > 0 && state.heroPassive && state.heroPassive.id === 'hero_02') {
        events.push({ type: 'hero_fx', kind: 'aegis_ward', beforeShield, shield: state.squadShield, keepAll: state.squadShield === beforeShield });
      }
    }

    // 回合末剧毒（第 2 层·长夜：回合末效果触发 2 次，毒结算也算；薇洛催化回合闷炉蓄毒暂不结算）
    const poisonTicks = state.roundCatalyzed ? 0 : (1 + (FX().queryMod(bv, '回合末触发') > 0 ? 1 : 0));
    if (state.roundCatalyzed && state.bossHp > 0 && state.bossPoison > 0) {
      events.push({ type: 'toast', text: '☣ 催化蓄毒：本回合末剧毒暂不结算，留待爆发！' });
    }
    state.roundCatalyzed = false;
    for (let pt = 0; pt < poisonTicks; pt++)
    if (state.bossHp > 0 && state.squadHp > 0 && state.bossPoison > 0) {
      const pDmg = calcEndPoison(bv);
      const hpBefore = state.bossHp;
      const tfx = state.heroPassive && state.heroPassive.evoFx;
      const {damage:dmg, broke} = dealDamageToBoss(state, pDmg, { ignoreShield: true, isEndPoison: true }, events, false);
      const actual = hpBefore - state.bossHp;
      const tick = {
        type: 'poison_tick', dmg, stacks: state.bossPoison,
        isWillow: Boolean(state.heroPassive && state.heroPassive.id === 'hero_07'),
        temperAtk: tfx?.poisonTemper && actual > 0 ? Math.max(1, Math.round(actual * tfx.poisonTemper)) : 0
      };
      events.push(tick);
      if (broke) events.push(broke);
      FX().fire(bv, '毒结算', { tick: actual });
      if (tick.temperAtk) state.fightTeamAtkBonus = (state.fightTeamAtkBonus || 0) + tick.temperAtk; // 薇洛 Ⅲ·淬炼
      if (state.bossHp <= 0 && roster) FX().fire(bv, '毒杀', {});
      const keep = FX().queryMod(bv, '毒保留');
      if (keep < 1) state.bossPoison = Math.ceil(state.bossPoison * keep);
      const pFloor = tfx && tfx.poisonFloor;
      if (pFloor && state.bossPoison > 0 && state.bossPoison < pFloor) {
        state.bossPoison = pFloor;
        tick.rootStacks = pFloor;
      }
      tick.poisonAfter = state.bossPoison;
    }

    // 回合末冰霜：按保留率衰减（冻结只消耗阈值层数，多出来的冰霜留着；解冻在 Boss 下一次行动前）
    if ((state.bossFrost || 0) > 0) {
      const keep = bossHasTrait(state, 'thaw') ? 0.5 : FX().queryMod(bv, '冰保留'); // 融冰：回合末冰霜减半（常规默认保留 80%）
      state.bossFrost = keep > 0 ? Math.floor(state.bossFrost * Math.min(1, keep)) : 0;
    }

    // 再生
    if (state.bossHp > 0 && state.squadHp > 0 && bossHasTrait(state, 'regen')) {
      healBoss(state, state.bossMaxHp * (((window.MT.V14_DATA.TRAIT_NUM || {}).regenPct) || 0.06), '再生', events, false);
    }

    return events;
  }

  // ---------------------------------------------------------------------------
  // 退场 / 商店 / 过波
  // ---------------------------------------------------------------------------
  function triggerExhaustInBV(bv, victim, lastWords = 1) {
    const st = bv.state;
    // 镇魂（Boss 特性）：每回合第一次退场不计入献祭数，退场时效果照常触发
    // 新版镇魂：每回合第一次退场既不计数，也不触发退场时效果
    if (bossHasTrait(st, 'soulward') && !st.roundSoulwardUsed) {
      st.roundSoulwardUsed = true;
      pushEv(bv, { type: 'soulward' });
      return false;
    } else {
      st.waveExhaustCount = (st.waveExhaustCount || 0) + 1;
      st.roundExitCount = (st.roundExitCount || 0) + 1;
    }
    lastWords = Math.max(1, lastWords) + Math.max(0, Math.round(FX().queryMod(bv, '退场时触发'))); // 第 2 层·安魂 / 蓝角冥魔后（共鸣印下 +2；不再写死最多 +1）
    const ev = { saved: false, victim_atk: victim.atk || 0 };
    // 退场印：退场时全队本场 +20 攻（随退场时效果一起触发、一起翻倍）
    if (victim.soulSeal === 's_exit') {
      const add = (window.MT.V14_DATA.INS_NUM.exitAtk || 20) * Math.max(1, lastWords);
      st.fightTeamAtkBonus = (st.fightTeamAtkBonus || 0) + add;
      pushEv(bv, { type: 'toast', text: `🕯 退场印：全队本场 +${add} 攻` });
    }
    for (let k = 0; k < Math.max(1, lastWords); k++) {
      FX().fireOwner(bv, '自身退场', { kind: 'unit', ref: victim, slotIdx: -1, handIdx: -1 }, ev);
    }
    FX().fire(bv, '退场', ev, { excludeUid: victim.uid });
    return ev.saved;
  }

  function triggerExhaustHooks(state, victim, roster, events, isDryRun) {
    const bv = makeBV(state, state.slots, state.hand, roster, events || [], isDryRun);
    return triggerExhaustInBV(bv, victim);
  }

  function onShopSpend(relics, roster, amount) {
    if (amount <= 0) return [];
    const events = [];
    const bv = makeBV({ relics, gold: 0 }, [], [], roster, events, false);
    FX().fire(bv, '商店花费', { spend: amount });
    const notes = [];
    for (const e of events) {
      if (e.type === 'relic_grow') notes.push(e.text);
      if (e.type === 'hero_grow' || e.type === 'hand_grow') {
        const h = (roster || []).find((x) => x.uid === e.heroUid);
        notes.push(`${h ? h.shortName : ''} 永久+${e.amount || String(e.text || '').replace(/\D/g, '')}攻`);
      }
    }
    return notes;
  }

  // 过波：返回秘宝 / 单位带来的额外金币（由主流程计入过波收入）
  function onWaveClear(relics, battleState, roster) {
    const st = { ...(battleState || {}), relics, gold: 0 };
    const bv = makeBV(st, [], [], roster || [], [], false);
    FX().fire(bv, '过波', {});
    // 维奥拉·金币雨（2026-12-07）：本场花掉的金币，胜利后返还一半（雨是投资，不是纯消耗）
    const rainBack = Math.floor(((battleState && battleState.fightRainSpent) || 0) / 2);
    return (st.gold || 0) + rainBack;
  }

  // 只看秘宝的修正（开波时读换牌次数等）
  function relicMod(relics, key) {
    return FX().queryMod({ state: { relics }, slots: [], hand: [] }, key);
  }

  function getPoisonPerStack(relics) {
    return (window.MT.V14_DATA.BASE_POISON_PER_STACK || 10) + relicMod(relics || [], '单层毒伤');
  }

  function countThemeSources(roster, heroPassive, sourceKey) {
    let n = 0;
    if (sourceKey === 'poison' && heroPassive && heroPassive.startBossPoison > 0) n += 1;
    if (sourceKey === 'shield' && heroPassive && heroPassive.startShield > 0) n += 1;
    for (const h of roster || []) {
      const ui = h.ui || FX().deriveUi(FX().tplOf(h));
      const wRune = h.weaponRune || (h.ironPlated ? 'w_iron' : null);
      const sSeal = h.soulSeal || null;
      if (
        ui.sources[sourceKey] ||
        (sourceKey === 'shield' && wRune === 'w_iron') ||
        (sourceKey === 'poison' && wRune === 'w_poison') ||
        (sourceKey === 'frost' && wRune === 'w_frost') ||
        (sourceKey === 'dice' && wRune === 'w_lucky') ||
        (sourceKey === 'discard' && sSeal === 's_tactic') ||
        (sourceKey === 'hand' && (wRune === 'w_volley' || sSeal === 's_volley' || sSeal === 's_temper'))
      ) n += 1;
    }
    return n;
  }

  // 界面用：当前厄运阈值（含命运之轮等修正）
  // 冻结阈值（含「冻结阈值减半」等修正），给 UI 显示用
  function freezeAtOf(state) {
    return freezeAt(state, makeBV(state, state.slots, state.hand, null, [], true));
  }
  function badLuckThresholdOf(state) {
    return badLuckThreshold(makeBV(state, state.slots, state.hand, null, [], true));
  }

  window.MT.V14_ENGINE = {
    freezeAt,
    badLuckThresholdOf,
    freezeAtOf,
    bossHasTrait,
    freezeAt,
    getPoisonPerStack,
    relicMod,
    onRoundStart,
    onDiscard,
    forecastDiscard,
    sparePicks,
    hasHoldBenefit,
    placeDiscards,
    onCardsDrawn,
    // opts.luck：'lose'（默认，判定全按反面）/ 'win'（全按正面）
    forecast: (state, slots, remainingHand, opts = null) => simulateOrExecuteStrike(state, slots, remainingHand, true, null, opts),
    executeStrike: (state, slots, remainingHand, roster, onSlotEnd = null) => simulateOrExecuteStrike(state, slots, remainingHand, false, roster, null, onSlotEnd),
    onBossActAndRoundEnd,
    triggerExhaustHooks,
    onShopSpend,
    onWaveClear,
    countThemeSources,
    heroSkillInfo,
    heroSkillClick,
    afterSwap,
    resolvePickDraw,
    applyHeroBattleSetup,
    onHeroBattleWon
  };
})();
