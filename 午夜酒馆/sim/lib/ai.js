'use strict';
// 启发式代打 AI（不调用大模型）。
// 战斗：枚举 1~3 人的所有上阵排列 → 用游戏自己的 E.forecast 粗筛 → 前 K 名在状态副本上完整跑一遍
//       「出手 + Boss 行动 + 回合末结算」→ 选「本波结束时预期剩余血量」最高的方案。
//       换牌：对若干弃牌方案抽样模拟（不偷看牌堆顺序），收益够大才换。
// 商店：按 档位 × 流派契合度 / 价格 打分贪心购买，参数都在 DEFAULT_PARAMS 里可调。

const DEFAULT_PARAMS = {
  rainGoldHp: 12,          // 维奥拉金币雨：每花 1G 在评分里折算成多少小队血（金币在商店里的价值）
  level: 'expert',         // expert = 全量推演 + 换牌抽样；novice = 只挑本手伤害最高、不换牌（新手下限）
  topK: 6,                 // 粗筛后进入完整模拟的方案数
  discardSamples: 2,       // 每个换牌方案抽样次数
  discardMinGain: 4,       // 换牌至少要多换回这么多「预期血量」
  discardReserveValue: 3,  // 留一次换牌给后面回合的价值
  // 商店
  tierValue: { C: 1, B: 3, A: 5, S: 7.5, SSS: 10 },
  themeSynergy: 0.35,      // 每张同流派卡 / 秘宝让流派物品价值 +35%
  heroPackValue: 6.5,      // 招募包基础价值（随牌组变大递减）
  inscPackValue: 6,
  slotValue: { slot1: 4.5, slot2: 4.5, slot3: 5, hand: 2.5 },
  slotDecay: 0.8,          // 同一个位置每多升 1 级价值 ×0.8
  minValuePerGold: 0.75,   // 性价比低于这个就不买
  rerollIfBestBelow: 1.1,  // 货架最好的东西性价比低于此值才考虑刷新
  maxRerolls: 2,
  goldReserveFromWave: 3,  // 从第几波开始为利息留钱
  goldReserve: 10,         // 留多少金币吃利息（每 5G 1 利息）
  // 契约（首领后的店才有，一局每种只能买一次）
  contractValue: { c_extra_shelf: 9, c_relic_cabinet: 9, c_compound_ledger: 7, c_thick_pack: 5, c_regular_discount: 4 },
  bigPackBonus: 1.35,      // 大包 / 精选包相对普通包的价值倍率
  skipOutposts: false,     // 是否会跳过前哨战换标签（默认不跳，保守）
  // 主将进化：value = 按 EVO_VALUE 表挑点数高的；exclusive / general = 永远选专属 / 通用；random = 随机
  evoPolicy: 'value'
};

// 进化选项的实测点数（1 点 = 全队伤害 +10%），来自 `node sim/cli.js scan evos`。
// 只用来让 AI 在 3 个选项里挑；没测过的选项按 1 点算。
// 2026-11-29 · 16 战 8 章版 · 种子 7（未改项 600 局，改动项 1000 局复测）。
// Ⅱ阶用点数，Ⅲ阶用「到达后点数」。全部 36 项（20 专属 + 16 通用）已补齐。
const EVO_VALUE = {
  // 专属进化（20 项）
  evo_h01_w3: { 2: 1.2 },
  evo_h01_w6: { 3: 0.8 },
  evo_h02_w3: { 2: 0.9 },
  evo_h02_w6: { 3: 2.8 },
  evo_h03_w3: { 2: 1.4 },
  evo_h03_w6: { 3: 2.0 },
  evo_h05_w3: { 2: 1.7 },
  evo_h05_w6: { 3: 2.3 },
  evo_h07_w3: { 2: 1.2 },
  evo_h07_w6: { 3: 1.4 },
  evo_h08_w3: { 2: 1.4 },
  evo_h08_w6: { 3: 1.5 },
  evo_h09_w3: { 2: 1.1 },
  evo_h09_w6: { 3: 1.3 },
  evo_h10_w3: { 2: 1.8 },
  evo_h10_w6: { 3: 1.9 },
  evo_h04_w3: { 2: 1.9 },
  evo_h04_w6: { 3: 1.2 },
  evo_h06_w3: { 2: 1.1 },
  evo_h06_w6: { 3: 1.6 },
  // 通用进化（8 个 × 2 阶 = 16 项）
  gen_full_squad_mult: { 2: 1.4, 3: 0.3 },
  gen_all_slots_lv1:   { 2: 2.1, 3: 0.2 },
  gen_start_shield:    { 2: 1.5, 3: -0.1 },
  gen_extra_discard:   { 2: 1.8, 3: 1.2 },
  gen_hand_plus1:      { 2: 1.4, 3: 0.4 },
  gen_wave_bounty:     { 2: 1.5, 3: -0.9 },
  gen_max_hp_heal:     { 2: 1.6, 3: 0.8 },
  gen_boss_vuln_open:  { 2: 1.8, 3: 0.4 }
};

function deepClone(obj, memo = new Map()) {
  if (obj === null || typeof obj !== 'object') return obj;
  if (memo.has(obj)) return memo.get(obj);
  if (Array.isArray(obj)) {
    const arr = new Array(obj.length);
    memo.set(obj, arr);
    for (let i = 0; i < obj.length; i++) arr[i] = deepClone(obj[i], memo);
    return arr;
  }
  if (obj instanceof Set) {
    const s = new Set();
    memo.set(obj, s);
    for (const v of obj) s.add(deepClone(v, memo));
    return s;
  }
  const out = {};
  memo.set(obj, out);
  for (const k of Object.keys(obj)) {
    const v = obj[k];
    // heroPassive / bossCfg / intent 只读，共享引用即可
    if (k === 'heroPassive' || k === 'bossCfg') out[k] = v;
    else out[k] = deepClone(v, memo);
  }
  return out;
}

// partial=false 时只枚举满 3 人（或封 3 号位时满 2 人）的排列；只有空位有收益时才需要枚举空位
function arrangements(hand, maxSlot, partial = true) {
  const res = [];
  const n = hand.length;
  for (let a = 0; a < n; a++) {
    if (partial || n < 2) res.push([hand[a], null, null]);
    for (let c = 0; c < n; c++) {
      if (c === a) continue;
      if (partial || maxSlot < 3 || n < 3) res.push([hand[a], hand[c], null]);
      if (maxSlot >= 3) {
        if (partial || n < 3) { res.push([hand[a], null, hand[c]]); res.push([null, hand[a], hand[c]]); }
        for (let d = 0; d < n; d++) {
          if (d === a || d === c) continue;
          res.push([hand[a], hand[c], hand[d]]);
        }
      }
    }
  }
  if (partial || n < 2) {
    if (maxSlot >= 3) for (let a = 0; a < n; a++) { res.push([null, hand[a], null]); res.push([null, null, hand[a]]); }
    else for (let a = 0; a < n; a++) res.push([null, hand[a], null]);
  }
  // 同名同数值的牌（比如 3 张初始剑客）互换位置结果完全一样，去重
  const seen = new Set();
  return res.filter((slots) => {
    const key = slots.map((h) => (h ? cardSig(h) : '-')).join('|');
    if (seen.has(key)) return false;
    seen.add(key);
    return true;
  });
}

function cardSig(h) {
  const s = [h.tplId, h.atk, h.fortune || 0, h.battleChoice || 0, JSON.stringify(h.fx || {}), h.weaponRune || '', h.soulSeal || '', h.theme || ''].join(',');
  return s;
}

class HeuristicAI {
  constructor(params = {}) {
    this.p = { ...DEFAULT_PARAMS, ...params };
    this.dmgMemo = 0;
    this.shieldMemo = 0;
  }

  // ===== 战斗 =====
  // 预估未来每回合 Boss 打进来的伤害（扣掉平均护盾）
  futureLoss(sim, b, roundFrom, bossLeft, dmgNow) {
    const D = sim.D;
    const est = Math.max(1, dmgNow, this.dmgMemo * 0.85);
    let rounds = bossLeft / est;
    const heavy = b.bossCfg.heavyDmg;
    // 核心循环 v2：按 Boss 循环估计之后哪几回合出伤，第 k 次出伤 = 重击 × hitMult × growth^(k-1)
    const R = D.RHYTHM || {};
    const cyc = (b.bossCfg.cycle && b.bossCfg.cycle.length) ? b.bossCfg.cycle : ['prep', 'heavy'];
    const isHitKind = (k) => (D.HIT_ACTIONS || ['heavy']).includes(k);
    let k = b.hitCount || 0;
    let loss = 0;
    let r = roundFrom;
    while (rounds > 0) {
      const frac = Math.min(1, rounds);
      const kind = cyc[(r - 1) % cyc.length];
      let raw = 0;
      if (isHitKind(kind)) {
        k += 1;
        raw = heavy * (b.bossCfg.hitMult || R.hitMult || 2) * ((R.earlyHitScale && R.earlyHitScale[b.chapter || b.wave]) || 1) * Math.pow(R.growth || 1.5, k - 1) * (1 + (b.bossRagePct || 0)) * (kind === 'chargehit' ? 1.2 : 1);
      }
      loss += Math.max(0, raw - this.shieldMemo) * frac;
      rounds -= 1;
      r += 1;
      if (r > D.HARD_ROUND_CAP) { loss += 400 + 400 * rounds; break; } // 到安全上限还打不完 = 判负，剩得越多越差
    }
    return loss;
  }

  // 用 E.forecast 粗估方案价值：本波结束时预期剩余血量
  quickScore(sim, b, slots, rem) {
    const fc = sim.E.forecast(b, slots, rem);
    if (!fc.hasGamble) return this._quickFrom(sim, b, slots, fc);
    // 奇运：预估默认按反面算，会系统性低估判定卡。正反面各算一遍，按约 45% 正面加权（厄运必中已在预估里按命中算）
    const fcW = sim.E.forecast(b, slots, rem, { luck: 'win' });
    const lo = this._quickFrom(sim, b, slots, fc);
    const hi = this._quickFrom(sim, b, slots, fcW);
    const W = 0.45;
    return { score: lo.score + W * (hi.score - lo.score), fc, kill: lo.kill };
  }

  _quickFrom(sim, b, slots, fc) {
    const bossTotal = b.bossHp + b.bossShield;
    if (fc.willDirectKill) return { score: b.squadHp + 0.01 * fc.directDmg, fc, kill: true };
    const hpLoss = Math.max(0, fc.incomingLost || 0); // 核心循环 v2：引擎直接给出本回合出伤预计掉血
    const hpAfter = b.squadHp - hpLoss;
    if (hpAfter <= 0 && !b.relics.some((r) => sim.G.FX.effectsOf(r).some((e) => e.action === '锁血'))) return { score: -1000 + fc.directDmg / bossTotal, fc };
    const dealt = fc.directDmg + fc.poisonEndDmg;
    if (fc.willPoisonKill) return { score: hpAfter, fc, kill: true };
    let left = Math.max(0, bossTotal - dealt);
    let score = hpAfter - this.futureLoss(sim, b, b.round + 1, left, dealt);
    if (b.bossCharging && !fc.willBreak) score -= Math.max(0, b.bossCfg.ultDmg - this.shieldMemo);
    // 若场上含主动冻结卡且当前冰霜接近或达到阈值，给粗筛小幅加分确保进入 fullScore 实算
    if (!b.bossFrozen && b.bossFrost >= 4 && slots.some((h) => h && sim.G.FX.effectsOf(h).some((e) => e.action === '冻结'))) {
      score += 12;
    }
    return { score, fc };
  }

  // 在副本上完整执行一回合（出手 + Boss 行动 + 回合末），支持测试主将主动技能状态
  fullScore(sim, slotsIdx, skillOpt = null) {
    const b0 = sim.battle;
    const box = deepClone({ b: b0, roster: sim.run.roster });
    const b = box.b;
    const goldBefore = b.gold || 0;
    if (skillOpt) {
      if (skillOpt.skillArmed !== undefined) b.skillArmed = Boolean(skillOpt.skillArmed);
      if (skillOpt.rotationIdx !== undefined) b.rotationIdx = skillOpt.rotationIdx;
      if (skillOpt.echoSlotIdx !== undefined) b.echoSlotIdx = skillOpt.echoSlotIdx;
    }
    const slots = slotsIdx.map((i) => (i < 0 ? null : b.hand[i]));
    const used = new Set(slots.filter(Boolean));
    const rem = b.hand.filter((h) => !used.has(h));
    const bossBefore = b.bossHp + b.bossShield;
    const res = sim.E.executeStrike(b, slots, rem, box.roster);
    const goldSpent = Math.max(0, goldBefore - (b.gold || 0));
    const goldPen = (skillOpt && skillOpt.skillArmed && goldSpent > 0) ? goldSpent * this.p.rainGoldHp : 0;
    if (b.bossHp <= 0) return { score: b.squadHp + 0.01 * res.directDmg - goldPen * 0.3, dmg: res.directDmg, kill: true, shield: b.squadShield };
    const shieldBeforeBoss = b.squadShield;
    const willUlt = b.bossCharging && !b.bossStunned && !b.bossFrozen;
    sim.E.onBossActAndRoundEnd(b, slots, rem, b.intent, box.roster);
    if (b.bossHp <= 0) return { score: b.squadHp - goldPen * 0.3, dmg: bossBefore - b.bossShield, kill: true, shield: shieldBeforeBoss };
    if (b.squadHp <= 0) return { score: -1000 + res.directDmg / bossBefore, dmg: res.directDmg, shield: shieldBeforeBoss };
    const left = b.bossHp + b.bossShield;
    const dealt = Math.max(0, bossBefore - left);
    let score = b.squadHp - this.futureLoss(sim, b, b.round + 1, left, dealt) - goldPen;
    if (willUlt) score -= Math.max(0, b.bossCfg.ultDmg - this.shieldMemo);
    return { score, dmg: dealt, shield: shieldBeforeBoss };
  }

  bestPlay(sim, b, useFull = true) {
    const maxSlot = b.slot3Locked ? 2 : 3;
    // 只有空位有收益时才枚举派不满 3 人：手牌里的卡、秘宝的条件或数值里出现 empty（空位）就算
    const usesEmpty = (o) => sim.G.FX.effectsOf(o).some((e) => /empty/.test(e.cond + e.value));
    const partial = b.hand.some((h) => (h.ui && (h.ui.emptyScale || h.ui.devour)) || usesEmpty(h)) || (b.heroPassive && b.heroPassive.emptySlotExtraMult) || (b.heroPassive && b.heroPassive.evoFx && b.heroPassive.evoFx.lynn) || b.relics.some(usesEmpty);
    const playable = b.disarmedUid ? b.hand.filter((h) => h.uid !== b.disarmedUid) : b.hand; // 缴械的牌不能上场
    const cands = arrangements(playable, maxSlot, partial);
    const scored = [];
    for (const slots of cands) {
      const used = new Set(slots.filter(Boolean));
      const rem = b.hand.filter((h) => !used.has(h));
      const q = this.quickScore(sim, b, slots, rem);
      scored.push({ slots, q });
    }
    if (!scored.length) return { slots: [null, null, null], score: -1e9, kill: false, dmg: 0, skillOpt: null }; // 手里没有能上场的牌
    scored.sort((x, y) => y.q.score - x.q.score);
    if (!useFull) return { slots: scored[0].slots, score: scored[0].q.score, kill: scored[0].q.kill, dmg: scored[0].q.fc.directDmg, skillOpt: null };
    this._lastQuickBest = scored[0].q.score;
    const topCands = scored.slice(0, this.p.topK);
    // 构造需要对比的主将主动技能变体（阶段 8：盾击 / 金币雨 / 催化 / 轮值 / 回声位）
    const info = sim.E.heroSkillInfo ? sim.E.heroSkillInfo(b) : null;
    const skillOpts = [null];
    if (info && info.enabled) {
      if (info.kind === 'shieldBash' || info.kind === 'goldRain' || info.kind === 'catalyze') {
        skillOpts.push({ skillArmed: true });
      } else if (info.kind === 'echoPick') {
        skillOpts.length = 0;
        skillOpts.push({ echoSlotIdx: 0 }, { echoSlotIdx: 1 });
      } else if (info.kind === 'rotation' && (b.relics || []).length > 1) {
        skillOpts.length = 0;
        for (let ri = 0; ri < b.relics.length; ri++) skillOpts.push({ rotationIdx: ri });
      }
    }
    let best = null;
    for (let ci = 0; ci < topCands.length; ci++) {
      const c = topCands[ci];
      const idx = c.slots.map((h) => (h ? b.hand.indexOf(h) : -1));
      // 完整枚举技能变体只在前 2 个最优阵型上跑，控制模拟耗时
      const optsHere = ci < 2 ? skillOpts : [skillOpts[0]];
      for (const sOpt of optsHere) {
        const f = this.fullScore(sim, idx, sOpt);
        if (!best || f.score > best.score) best = { slots: c.slots, skillOpt: sOpt, ...f };
      }
    }
    return best;
  }

  cardWorth(h) {
    const sBonus = h.soulSeal === 's_double' || h.soulSeal === 's_solar' || h.soulSeal === 's_phantom' || h.soulSeal === 's_resonance' || h.weaponRune === 'w_solar' ? 42 : (h.soulSeal ? 18 : 0);
    const wBonus = h.weaponRune === 'w_glass' || h.weaponRune === 'w_volley' || h.soulSeal === 's_volley' ? 28 : (h.weaponRune ? 16 : 0);
    const fBonus = (h.fortune || 0) >= 5 ? 16 : ((h.fortune || 0) > 0 && h.fortune <= 2 ? -12 : 0);
    return (h.atk || 0) + ((h.ui && h.ui.shield) || 0) * 0.8 + (this.p.tierValue[h.tier] || 1) * 6 + sBonus + wBonus + fBonus;
  }

  // 换牌排序用：祭品（有「自身退场」遗言的卡）当消耗品看，更愿意弃它（配招魂师 = 献祭它）
  discardWorth(sim, h) {
    const fodder = this._fodderCache || (this._fodderCache = new Map());
    if (!fodder.has(h.tplId)) fodder.set(h.tplId, sim.G.FX.effectsOf(h).some((e) => e.trigger === '自身退场'));
    return this.cardWorth(h) - (fodder.get(h.tplId) ? 30 : 0);
  }

  // 抽样评估一个换牌方案（在副本上执行游戏的 onDiscard + 抽牌，牌堆顺序重新洗，不偷看）
  sampleDiscard(sim, uids) {
    let total = 0;
    const n = this.p.discardSamples;
    for (let s = 0; s < n; s++) {
      const box = deepClone({ b: sim.battle, roster: sim.run.roster });
      const b = box.b;
      b.drawPile = sim.G.shuffle(b.drawPile);
      const picked = new Set(uids);
      const discarded = b.hand.filter((h) => picked.has(h.uid));
      b.hand = b.hand.filter((h) => !picked.has(h.uid));
      const remaining = b.hand.slice();
      b.discardsLeft -= 1;
      const before = new Set([...remaining, ...discarded].map(h => h.uid));
      const discRes = sim.E.onDiscard(b, discarded, remaining, box.roster);
      const rs0 = b.reshuffleCount || 0;
      sim.E.placeDiscards(b, discarded, discRes);
      const draw = () => sim.drawToHandSize.call({ battle: b, run: box });
      draw();
      if (b.extraDrawPending > 0) {
        const limit = b.handLimit;
        b.handLimit = Math.max(limit, b.hand.length) + b.extraDrawPending;
        b.extraDrawPending = 0;
        draw();
        b.handLimit = limit;
      }
      if ((b.reshuffleCount || 0) > rs0) b.roundClimax = 1;
      sim.E.afterSwap(b, discarded, before, box.roster);
      if (b.bossHp <= 0) { total += b.squadHp; continue; }
      total += this.bestPlay(sim, b, false).score;
    }
    return total / n;
  }

  // 新手档：只看本手伤害最高，不换牌（下限参考）
  chooseGreedy(sim) {
    const b = sim.battle;
    const playable = b.disarmedUid ? b.hand.filter((h) => h.uid !== b.disarmedUid) : b.hand;
    const cands = arrangements(playable, b.slot3Locked ? 2 : 3, true);
    let best = null;
    for (const slots of cands) {
      const used = new Set(slots.filter(Boolean));
      const fc = sim.E.forecast(b, slots, b.hand.filter((h) => !used.has(h)));
      const v = fc.directDmg + fc.poisonEndDmg + fc.shieldTotal * 0.01;
      if (!best || v > best.v) best = { v, slots };
    }
    return { type: 'strike', slots: best.slots, skillOpt: null };
  }

  chooseBattleAction(sim) {
    const b = sim.battle;
    if (this.p.level === 'novice') {
      const play = this.chooseGreedy(sim);
      // 可选对照组：每场首次排阵时按一次实战的预选换牌，补抽后仍按最高伤害出牌。
      if (this.p.openingSwap && this.lastOpening !== b) {
        this.lastOpening = b;
        const spare = sim.E.sparePicks(b, play.slots);
        if (spare.length) {
          b.slots = play.slots.slice();
          return { type: 'discard', uids: spare.map(h => h.uid) };
        }
      }
      return play;
    }
    // 洛蒂·星骰：每回合免费重掷最低运势 + 下次反面重掷，直接触发
    if (sim.E.heroSkillInfo && sim.E.heroSkillClick) {
      const skInfo = sim.E.heroSkillInfo(b);
      if (skInfo && skInfo.kind === 'starDice' && skInfo.enabled) {
        sim.E.heroSkillClick(b);
      }
    }
    const best = this.bestPlay(sim, b, true);
    const quickNow = this._lastQuickBest;
    // 现在这手已经预计「不掉血打完本波」就不换牌
    if (b.discardsLeft > 0 && !b.discardSealed && (b.drawPile || []).length > 0 && !best.kill && quickNow < b.squadHp - 2) {
      const usedSet = new Set(best.slots.filter(Boolean));
      const spare = b.hand.filter((h) => !usedSet.has(h)).sort((x, y) => this.discardWorth(sim, x) - this.discardWorth(sim, y));
      const options = [];
      const allSpare = spare.slice(0, 4);
      if (allSpare.length) options.push(allSpare);
      if (spare.length >= 2) options.push(spare.slice(0, 2));
      // 也考虑把最弱的出战牌换掉（手里全是烂牌时）
      const weakAll = b.hand.slice().sort((x, y) => this.discardWorth(sim, x) - this.discardWorth(sim, y)).slice(0, 4);
      options.push(weakAll);
      let bestOpt = null;
      for (const opt of options) {
        const v = this.sampleDiscard(sim, opt.map((h) => h.uid));
        if (!bestOpt || v > bestOpt.v) bestOpt = { v, opt };
      }
      const reserve = b.discardsLeft > 1 ? 0 : this.p.discardReserveValue;
      if (bestOpt && bestOpt.v - quickNow >= this.p.discardMinGain + reserve) {
        return { type: 'discard', uids: bestOpt.opt.map((h) => h.uid) };
      }
    }
    const play = best;
    // 更新经验值：本局「每回合能打多少」「平均能叠多少盾」（用未增幅的数，避免高估常态）
    this.dmgMemo = this.dmgMemo ? this.dmgMemo * 0.6 + best.dmg * 0.4 : best.dmg;
    this.shieldMemo = this.shieldMemo ? this.shieldMemo * 0.7 + (best.shield || 0) * 0.3 : (best.shield || 0);
    return { type: 'strike', slots: play.slots, skillOpt: play.skillOpt || null };
  }

  // ===== 商店 =====
  themeCount(sim, theme) {
    if (!theme || theme === 'core') return 0;
    return sim.run.roster.filter((h) => h.theme === theme).length + sim.run.relics.filter((r) => r.theme === theme).length;
  }

  relicValue(sim, tpl) {
    const p = this.p;
    let v = p.tierValue[tpl.tier] || 3;
    if (tpl.theme && tpl.theme !== 'core') v *= 0.55 + p.themeSynergy * this.themeCount(sim, tpl.theme);
    if (sim.cfg.focusRelic === tpl.id) v *= 3;
    if (p.focusTheme) v *= this.focusMult(tpl.theme);
    return v;
  }

  heroValue(sim, h) {
    const p = this.p;
    let v = (p.tierValue[h.tier] || 3) + (h.atk || 0) / 30;
    if (h.theme && h.theme !== 'core') v *= 0.7 + p.themeSynergy * this.themeCount(sim, h.theme);
    if (h.soulSeal === 's_double' || h.soulSeal === 's_solar' || h.soulSeal === 's_phantom' || h.soulSeal === 's_resonance') v += 3.2;
    else if (h.soulSeal) v += 1.4;
    if (h.weaponRune === 'w_volley' || h.weaponRune === 'w_iron' || h.weaponRune === 'w_vuln') v += 1.6;
    else if (h.weaponRune) v += 1.1;
    if (sim.cfg.focusCard === h.tplId) v *= 3;
    if (p.focusTheme) v *= this.focusMult(h.theme);
    return v;
  }

  // 专精 AI（p.focusTheme）：只认本流派（含带本流派的双流派秘宝），通用卡打折，别的流派几乎不拿。
  // 用来压出一个流派的天花板，见 docs/设计-测试流程.md 第 2 节。
  focusMult(theme) {
    const f = this.p.focusTheme;
    if (!theme || theme === 'core') return 0.8;
    return String(theme).split('+').includes(f) ? 2.5 : 0.15;
  }

  slotUpValue(sim, id) {
    const lv = sim.run.slotLevels[id] || 1;
    return (this.p.slotValue[id] || 3) * Math.pow(this.p.slotDecay, lv - 1);
  }

  reserveFor(sim) {
    return sim.run.wave >= this.p.goldReserveFromWave ? this.p.goldReserve : 0;
  }

  bestInscriptionMove(sim, picks) {
    const { D } = sim;
    const roster = sim.run.roster;
    const byWorth = roster.slice().sort((x, y) => this.cardWorth(y) - this.cardWorth(x));
    const byWeak = roster.slice().sort((x, y) => this.cardWorth(x) - this.cardWorth(y));
    const attackers = byWorth.filter((h) => (h.atk || 0) > 0);
    const moves = [];
    for (const ins of picks) {
      if (ins.slot === 'weapon') {
        const openAtk = attackers.find((h) => !h.weaponRune);
        if (ins.id === 'w_glass') {
          const cand = attackers.filter((h) => !h.weaponRune && h.soulSeal !== 's_double' && h.atk >= 50)[1] || attackers.find((h) => !h.weaponRune && h.atk >= 50);
          if (cand) moves.push({ ins, t: cand, v: 4.2 });
        } else if (ins.id === 'w_volley') {
          const cand = openAtk || attackers[0];
          if (cand) moves.push({ ins, t: cand, v: cand.weaponRune ? 4.8 : 6.5 });
        } else if (ins.id === 'w_vuln') {
          const cand = attackers.find((h) => !h.weaponRune && !(h.ui && h.ui.vuln)) || openAtk;
          if (cand) moves.push({ ins, t: cand, v: 5.4 });
        } else if (ins.id === 'w_iron') {
          const cand = byWorth.find((h) => !h.weaponRune) || byWorth[0];
          if (cand) moves.push({ ins, t: cand, v: cand.weaponRune ? 3.0 : 5.0 });
        } else if (ins.id === 'w_poison' || ins.id === 'w_frost' || ins.id === 'w_lucky') {
          const thKey = ins.id === 'w_poison' ? 'poison' : ins.id === 'w_frost' ? 'frost' : 'dice';
          const syn = sim.run.activeThemes.includes(thKey) ? 1.4 : 0;
          const cand = openAtk || byWorth.find((h) => !h.weaponRune);
          if (cand) moves.push({ ins, t: cand, v: 4.5 + syn });
        } else if (ins.id === 'w_solar') {
          // 曜金刃：只放大本卡自身出手的加成（docs/设计-铭文与传说.md 3.1），挑吃得到的卡，传说优先
          const D = sim.D;
          const ok = attackers.filter((h) => h.weaponRune !== 'w_solar' && D.unitInsUsable(h, 'w_solar'));
          const cand = ok.find((h) => !h.weaponRune && (h.tier === 'S' || h.tier === 'SSS')) || ok.find((h) => !h.weaponRune) || ok[0];
          if (cand) moves.push({ ins, t: cand, v: (cand.tier === 'S' || cand.tier === 'SSS' ? 9.5 : 6.5) - (cand.weaponRune ? 2.3 : 0) });
        } else if (ins.id === 'w_blood') {
          const cand = openAtk || byWorth.find((h) => !h.weaponRune);
          if (cand) moves.push({ ins, t: cand, v: 4.2 + (sim.run.activeThemes.includes('blood') ? 1.4 : 0) });
        } else if (ins.id === 'w_hone') {
          const cand = openAtk || attackers[0];
          if (cand) moves.push({ ins, t: cand, v: cand.weaponRune ? 1.5 : 3.8 });
        }
      } else if (ins.slot === 'soul') {
        const openAtk = attackers.find((h) => !h.soulSeal);
        if (ins.id === 's_double') {
          const cand = attackers.find((h) => !h.soulSeal && h.weaponRune !== 'w_glass') || attackers[0];
          if (cand && cand.soulSeal !== 's_double') moves.push({ ins, t: cand, v: cand.soulSeal ? 7.0 : 9.2 });
        } else if (ins.id === 's_solar') {
          const cand = openAtk || attackers[0];
          if (cand && cand.soulSeal !== 's_solar') moves.push({ ins, t: cand, v: cand.soulSeal ? 7.2 : 9.5 });
        } else if (ins.id === 's_resonance') {
          // 共鸣印：被动效果生效 2 次（3.3），挑有被动行的卡，传说优先；不要求能攻击
          const D = sim.D;
          const ok = byWorth.filter((h) => h.soulSeal !== 's_resonance' && D.unitInsUsable(h, 's_resonance'));
          const cand = ok.find((h) => !h.soulSeal && (h.tier === 'S' || h.tier === 'SSS')) || ok.find((h) => !h.soulSeal) || ok[0];
          if (cand) moves.push({ ins, t: cand, v: (cand.tier === 'S' || cand.tier === 'SSS' ? 8.5 : 5.5) - (cand.soulSeal ? 2.0 : 0) });
        } else if (ins.id === 's_phantom') {
          const cand = openAtk || byWorth.find((h) => !h.soulSeal) || byWorth[0];
          if (cand && cand.soulSeal !== 's_phantom') moves.push({ ins, t: cand, v: cand.soulSeal ? 6.8 : 9.0 });
        } else if (ins.id === 's_frenzy') {
          const cand = openAtk || attackers[0];
          if (cand) moves.push({ ins, t: cand, v: cand.soulSeal ? 4.5 : 7.0 });
        } else if (ins.id === 's_bounty') {
          const cand = byWorth.find((h) => !h.soulSeal);
          if (cand) moves.push({ ins, t: cand, v: sim.run.wave <= 4 ? 4.8 : 2.6 });
        } else if (ins.id === 's_tactic') {
          const cand = byWeak.find((h) => !h.soulSeal);
          if (cand) moves.push({ ins, t: cand, v: sim.run.activeThemes.includes('discard') ? 5.2 : 3.8 });
        } else if (ins.id === 's_volley') {
          const cand = byWorth.find((h) => !h.soulSeal) || attackers[0];
          if (cand) moves.push({ ins, t: cand, v: cand.soulSeal ? 4.8 : 6.5 });
        } else if (ins.id === 's_exit') {
          const cand = byWeak.find((h) => !h.soulSeal);
          if (cand) moves.push({ ins, t: cand, v: sim.run.activeThemes.includes('summon') ? 5.4 : 2.4 });
        } else if (ins.id === 's_temper') {
          const cand = openAtk || byWorth.find((h) => !h.soulSeal);
          if (cand) moves.push({ ins, t: cand, v: 4.6 });
        } else if (ins.id === 's_vanguard') {
          const cand = byWorth.find((h) => !h.soulSeal && (h.ui && (h.ui.vuln || h.ui.shield))) || openAtk;
          if (cand) moves.push({ ins, t: cand, v: 3.9 });
        }
      } else {
        if (ins.id === 'sc_mirror') {
          const t = byWorth[0];
          if (t) moves.push({ ins, t, v: 8.5 + (this.p.tierValue[t.tier] || 0) * 0.35 });
        } else if (ins.id === 'sc_fuse') {
          const t = byWorth.find((h) => D.getFusePartner(roster, h));
          if (t && roster.length >= D.MIN_DECK + 1) moves.push({ ins, t, v: 7.2 });
        } else if (ins.id === 'sc_promote') {
          const t = byWorth.find((h) => D.canPromoteHero(h));
          if (t) moves.push({ ins, t, v: t.tier === 'A' ? 9.4 : t.tier === 'B' ? 7.6 : 6.2 });
        } else if (ins.id === 'sc_inherit' && roster.length >= 5) {
          const src = byWeak[0];
          const dst = attackers.find((h) => h !== src) || byWorth.find((h) => h !== src);
          if (src && dst) moves.push({ ins, t: src, extra: dst, v: 6.8 + (src.isStarter ? 1.5 : 0) });
        } else if (ins.id === 'sc_dismiss' && roster.length >= 5) {
          const maxRem = Math.min(2, roster.length - 4);
          const picksRem = byWeak.filter((h) => h.isStarter || h.tier === 'C').slice(0, maxRem);
          const finalRem = picksRem.length ? picksRem : [byWeak[0]];
          moves.push({ ins, t: finalRem, v: 5.5 + finalRem.length * 1.8 });
        } else if (ins.id === 'sc_banish' && roster.length >= 5) {
          const worst = byWeak[0];
          if (worst) moves.push({ ins, t: worst, v: worst.isStarter ? 5.0 : 2.2 });
        } else if (ins.id === 'sc_drill') {
          const top2 = attackers.slice(0, 2);
          if (top2.length) moves.push({ ins, t: top2, v: 2.2 * top2.length });
        } else if (ins.id === 'sc_rubbing') {
          const srcs = D.getRubbingSources(roster).sort((a, b) => this.cardWorth(b) - this.cardWorth(a));
          const src = srcs[0];
          if (src) {
            const dst = D.getRubbingTargets(roster, src).sort((a, b) => this.cardWorth(b) - this.cardWorth(a))[0];
            if (dst) moves.push({ ins, t: src, extra: dst, v: 6.4 });
          }
        } else if (ins.id === 'sc_convert') {
          const bestTh = (sim.run.activeThemes || []).slice().sort((a, b) => this.themeCount(sim, b) - this.themeCount(sim, a))[0];
          const cand = byWeak.find((h) => bestTh && D.canConvertHeroToTheme(h, bestTh));
          if (bestTh && cand) moves.push({ ins, t: cand, extra: bestTh, v: cand.tier === 'C' ? 6.2 : 4.5 });
        }
      }
    }
    moves.sort((a, b) => b.v - a.v);
    return moves[0] || null;
  }

  chooseEvolution(sim, options, stage) {
    const pol = this.p.evoPolicy;
    if (pol === 'exclusive') return options.find((o) => o.kind === 'exclusive') || options[0];
    if (pol === 'general') return options.find((o) => o.kind === 'general') || options[0];
    if (pol === 'random') return options[Math.floor(sim.G.random() * options.length)];
    const val = (o) => {
      const v = EVO_VALUE[o.id];
      if (typeof v === 'number') return v;
      if (v && typeof v === 'object') return v[stage] ?? 1;
      return 1;
    };
    return options.slice().sort((x, y) => val(y) - val(x))[0];
  }

  packValue(sim, packId) {
    const p = this.p;
    const pk = sim.D.PACKS.find((x) => x.id === packId);
    if (!pk) return 0;
    let v;
    if (pk.kind === 'hero') {
      v = p.heroPackValue * Math.pow(0.93, Math.max(0, sim.run.roster.length - 8));
      if (sim.cfg.focusCard) v *= 1.3;
    } else if (pk.kind === 'upgrade') {
      v = Math.max(...sim.D.SLOT_UPGRADES.map((u) => this.slotUpValue(sim, u.id)));
    } else v = p.inscPackValue;
    if (pk.size === 'big') v *= p.bigPackBonus;
    return v;
  }

  contractValueOf(sim, c) {
    let v = (this.p.contractValue[c.id] || 4);
    if (c.id === 'c_compound_ledger') v *= Math.max(0.3, (9 - sim.run.wave) / 7);
    if (c.id === 'c_relic_cabinet' && sim.run.relics.length < sim.run.maxRelicSlots - 1) v *= 0.6;
    return v;
  }

  wantSkipOutpost(sim) {
    return Boolean(this.p.skipOutposts) && sim.run.squadHp >= sim.run.squadMaxHp * 0.8;
  }

  doShop(sim) {
    const p = this.p;
    sim.pickLog = sim.pickLog || [];
    let rerolls = 0;
    // 货架与卡包共享一次重抽。模拟策略将它留给第三章起的首次货架刷新。
    if (sim.run.adRerollLeft > 0 && sim.run.wave >= 3) sim.adRerollShop();
    for (let guard = 0; guard < 40; guard++) {
      const gold = sim.run.gold;
      const spendable = gold - this.reserveFor(sim);
      const acts = [];
      (sim.shop.goodsOffers || []).forEach((o, i) => {
        if (o.sold) return;
        const cost = sim.getGoodsOfferCost(o);
        if (o.kind === 'slot') acts.push({ kind: 'slot', i, cost, v: this.slotUpValue(sim, o.slotId), id: o.slotId });
        else acts.push({ kind: 'relic', i, cost, v: this.relicValue(sim, o.tpl), id: o.tpl.id });
      });
      (sim.shop.packOffers || []).forEach((po, i) => {
        if (po.sold) return;
        const pk = sim.D.PACKS.find((x) => x.id === po.packId);
        acts.push({ kind: 'pack', i, cost: po.free ? 0 : sim.getPackCost(pk), v: this.packValue(sim, po.packId), id: po.packId });
      });
      const co = sim.shop.contractOffer;
      if (co && !co.sold) acts.push({ kind: 'contract', cost: co.tpl.cost, v: this.contractValueOf(sim, co.tpl), id: co.tpl.id });
      const ratio = (a) => (a.cost <= 0 ? 99 : a.v / a.cost);
      const afford = acts.filter((a) => a.cost <= spendable && ratio(a) >= p.minValuePerGold);
      // 秘宝栏满：如果新秘宝明显更好，就卖掉最差的
      const full = sim.run.relics.length >= sim.run.maxRelicSlots;
      let pick = null;
      for (const a of afford.sort((x, y) => ratio(y) - ratio(x))) {
        if (a.kind === 'relic' && full) {
          const worst = sim.run.relics.slice().sort((x, y) => this.relicValue(sim, x) - this.relicValue(sim, y))[0];
          if (worst && a.v > this.relicValue(sim, worst) * 1.5) { sim.sellRelic(worst.uid); pick = a; break; }
          continue;
        }
        pick = a; break;
      }
      if (!pick) {
        const bestGoods = acts.filter((a) => a.kind === 'relic' || a.kind === 'slot').sort((x, y) => ratio(y) - ratio(x))[0];
        const rerollCost = sim.shop.freeRerollLeft > 0 ? 0 : sim.shop.rerollCost;
        const canReroll = rerolls < p.maxRerolls && spendable >= rerollCost + 5 && !full;
        if (canReroll && (!bestGoods || ratio(bestGoods) < p.rerollIfBestBelow)) {
          sim.rerollShop(); rerolls++; continue;
        }
        break;
      }
      if (pick.kind === 'relic' || pick.kind === 'slot') {
        if (sim.buyGoodsOffer(pick.i)) sim.pickLog.push({ wave: sim.run.wave, type: pick.kind, id: pick.id });
        else break;
      } else if (pick.kind === 'contract') {
        if (sim.buyContract()) sim.pickLog.push({ wave: sim.run.wave, type: 'contract', id: pick.id });
        else break;
      } else if (pick.kind === 'pack') {
        const content = sim.openPack(pick.i);
        if (!content) break;
        if (content.type === 'hero') {
          const ranked = content.instances.slice().sort((x, y) => this.heroValue(sim, y) - this.heroValue(sim, x));
          sim.pickPackHero(ranked[0]);
          sim.pickLog.push({ wave: sim.run.wave, type: 'hero', id: ranked[0].tplId, offered: content.instances.map((h) => h.tplId) });
        } else if (content.type === 'upgrade') {
          const best = content.picks.slice().sort((x, y) => this.slotUpValue(sim, y.id) - this.slotUpValue(sim, x.id))[0];
          sim.applyUpgradePick(best);
        } else {
          const mv = this.bestInscriptionMove(sim, content.picks);
          // 塞拉·刻位：兵纹 / 魂印优先刻到还空着的出战位上（谁站这里谁享受，比只装一张卡吃得多）
          const engrave = (sim.run.hero && sim.run.hero.evoFx && sim.run.hero.evoFx.slotEngrave) || 0;
          if (mv && engrave && (mv.ins.slot === 'weapon' || mv.ins.slot === 'soul')) {
            const runes = sim.run.slotRunes || [{}, {}, {}];
            const key = mv.ins.slot === 'weapon' ? 'w' : 's';
            const si = [0, 1, 2].find((k) => { const r = runes[k] || {}; return engrave <= 1 ? !(r.w || r.s) : !r[key]; });
            if (si !== undefined) mv.t = { engraveSlot: si };
          }
          if (mv) {
            const firstT = Array.isArray(mv.t) ? mv.t[0] : mv.t;
            sim.applyInscription(mv.ins, mv.t, mv.extra);
            sim.pickLog.push({ wave: sim.run.wave, type: 'insc', id: mv.ins.id, target: firstT && firstT.tplId });
          }
        }
      }
    }
  }
}

module.exports = { HeuristicAI, DEFAULT_PARAMS, EVO_VALUE, deepClone, arrangements, cardSig };
