'use strict';
// 正确性冒烟（fuzz）：随机策略 + 规则检查。
// 目的不是测强度，而是让对局走到启发式 AI 永远不会走的路径（乱站位、乱弃牌、铭文刻给随机的人、乱买乱卖），
// 每一步检查状态有没有坏掉：报错、死循环、无穷 / 非数值、负数、超上限、卡牌重复、数值爆炸、单次出手过慢。
// 用法见 sim/README.md「fuzz」一节，流程见 docs/设计-测试流程.md。
const { SimRun } = require('./flow');
const { HeuristicAI, arrangements } = require('./ai');

const BATTLE_NUM = ['bossHp', 'bossMaxHp', 'squadHp', 'squadMaxHp', 'squadShield', 'gold', 'bossPoison', 'bossFrost', 'round', 'discardsLeft', 'handLimit'];
const NON_NEG = ['squadShield', 'bossPoison', 'bossFrost', 'discardsLeft', 'squadHp'];
const ATK_EXPLODE = 1e7;      // 单卡攻击超过这个数：数值爆炸
const ROSTER_BLOAT = 60;      // 牌组超过这个张数：牌组膨胀
const HAND_BLOAT = 6;         // 手牌比上限多出这么多：手牌膨胀
const LIMIT_RE = /^每(手|回合|波|局)\s*(\d+)?\s*次?$/; // 和 js/v14Effects.js 的限次写法一致

function now() { return Number(process.hrtime.bigint() / 1000000n); }

// ===== 带规则检查的一局 =====
class CheckedRun extends SimRun {
  constructor(G, cfg) {
    super(G, cfg);
    this.violations = [];
    this.vioCount = {};
    this.lastAct = null;
    this.slowest = { ms: 0, act: null };
    this.slowMs = cfg.slowMs || 300;
  }

  vio(type, detail) {
    this.vioCount[type] = (this.vioCount[type] || 0) + 1;
    if (this.vioCount[type] <= 2 && this.violations.length < 12) {
      this.violations.push({
        type, detail,
        wave: this.run && this.run.wave, stage: this.run && this.run.stage,
        round: this.battle && this.battle.round, act: this.lastAct
      });
    }
  }

  checkNum(obj, key, where) {
    const v = obj[key];
    if (v === undefined || v === null) return;
    if (typeof v !== 'number' || !Number.isFinite(v)) this.vio('非数值或无穷', `${where}.${key} = ${v}`);
  }

  checkCards(list, where) {
    for (const h of list || []) {
      if (!h) continue;
      const a = h.atk;
      if (a !== undefined && (typeof a !== 'number' || !Number.isFinite(a))) this.vio('非数值或无穷', `${where} ${h.tplId}.atk = ${a}`);
      else if (a < 0) this.vio('负数', `${where} ${h.tplId}.atk = ${a}`);
      else if (a > ATK_EXPLODE) this.vio('数值爆炸', `${where} ${h.tplId}.atk = ${a}`);
    }
  }

  checkBattle() {
    const b = this.battle;
    if (!b) return;
    for (const k of BATTLE_NUM) this.checkNum(b, k, 'battle');
    for (const k of NON_NEG) if (typeof b[k] === 'number' && b[k] < 0) this.vio('负数', `battle.${k} = ${b[k]}`);
    if (typeof b.gold === 'number' && b.gold < 0 && !(b.heroPassive && b.heroPassive.baseFx && b.heroPassive.baseFx.skill === 'goldRain')) {
      this.vio('负数', `battle.gold = ${b.gold}`); // 维奥拉金币雨允许欠债
    }
    if (b.squadHp > b.squadMaxHp) this.vio('超上限', `squadHp ${b.squadHp} > squadMaxHp ${b.squadMaxHp}`);
    if (b.bossMaxHp > 0 && b.bossHp > b.bossMaxHp) this.vio('超上限', `bossHp ${b.bossHp} > bossMaxHp ${b.bossMaxHp}`);
    // 卡牌守恒：同一张卡（uid）不能同时在两个牌区
    const seen = new Map();
    for (const zone of ['hand', 'drawPile', 'discardPile', 'exhaustPile']) {
      for (const h of b[zone] || []) {
        if (!h || h.uid === undefined) continue;
        if (seen.has(h.uid)) this.vio('卡牌重复', `${h.tplId}(uid ${h.uid}) 同时在 ${seen.get(h.uid)} 和 ${zone}`);
        else seen.set(h.uid, zone);
      }
      this.checkCards(b[zone], zone);
    }
    if (b.handLimit && (b.hand || []).length > b.handLimit + HAND_BLOAT) this.vio('手牌膨胀', `手牌 ${b.hand.length} 张，上限 ${b.handLimit}`);
    // 单位重做 B 批的新机制
    const FX = this.G.FX;
    for (const zone of ['hand', 'drawPile', 'discardPile', 'exhaustPile']) {
      for (const h of b[zone] || []) {
        if (!h || !h.fx) continue;
        FX.effectsOf(h).forEach((e, i) => {
          const m = e.limit && LIMIT_RE.exec(String(e.limit).trim());
          if (!m) return;
          // 共鸣印（魂印或刻位）让这一行配额翻倍（v14Effects runOwner：limMax = max × (1 + 共鸣)）；
          // 卡可能在共鸣刻位上用完配额后回手，所以本场有共鸣刻位也按翻倍算
          const res = h.soulSeal === 's_resonance' || (b.slotRunes || []).some((r) => r && r.s === 's_resonance') ? 1 : 0;
          const max = (m[2] ? Number(m[2]) : 1) * (1 + res);
          const used = FX.getCounter({ kind: 'unit', ref: h }, (m[1] === '局' ? '' : m[1] + '.') + '#' + i, b);
          if (used > max) this.vio('限次超出', `${h.tplId} 第 ${i + 1} 条效果「${e.limit}」用了 ${used} 次`);
        });
      }
    }
    if (this.E.freezeAtOf) {
      const fa = this.E.freezeAtOf(b);
      if (!Number.isFinite(fa) || fa < 1) this.vio('非数值或无穷', `冻结阈值 = ${fa}`);
    }
  }

  checkRun() {
    const r = this.run;
    if (!r) return;
    for (const k of ['gold', 'squadHp', 'squadMaxHp', 'peakHit']) this.checkNum(r, k, 'run');
    if (r.squadHp > r.squadMaxHp) this.vio('超上限', `run.squadHp ${r.squadHp} > ${r.squadMaxHp}`);
    if ((r.roster || []).length > ROSTER_BLOAT) this.vio('牌组膨胀', `牌组 ${r.roster.length} 张`);
    if ((r.roster || []).length < (this.D.MIN_DECK || 8)) this.vio('牌组过少', `牌组 ${r.roster.length} 张，下限 ${this.D.MIN_DECK || 8}`);
    this.checkCards(r.roster, 'roster');
  }

  timed(label, fn) {
    const t0 = now();
    const res = fn();
    const ms = now() - t0;
    if (ms > this.slowest.ms) this.slowest = { ms, act: this.lastAct };
    if (ms > this.slowMs) this.vio('单步过慢', `${label} 用了 ${ms}ms（疑似触发链失控）`);
    return res;
  }

  discard(uids) {
    const b = this.battle;
    this.lastAct = { type: 'discard', cards: b.hand.filter((h) => uids.includes(h.uid)).map((h) => h.tplId) };
    const res = this.timed('换牌', () => super.discard(uids));
    this.checkBattle();
    return res;
  }

  strike(slots) {
    this.lastAct = { type: 'strike', cards: slots.map((h) => (h ? h.tplId : null)) };
    const res = this.timed('出手', () => super.strike(slots));
    this.checkBattle();
    return res;
  }

  finishBattle(won) {
    const res = super.finishBattle(won);
    this.checkRun();
    return res;
  }

  openShop() {
    super.openShop();
    this.checkRun();
  }
}

// ===== 随机策略 =====
// 继承启发式只为复用工具方法（秘卷目标兜底等）；所有决策都用随机数。
class RandomAI extends HeuristicAI {
  constructor(rnd, params = {}) {
    super(params);
    this.rnd = rnd;
  }

  r() { return this.rnd(); }
  pick(arr) { return arr.length ? arr[Math.floor(this.r() * arr.length)] : null; }
  shuffled(arr) {
    const a = arr.slice();
    for (let i = a.length - 1; i > 0; i--) { const j = Math.floor(this.r() * (i + 1)); [a[i], a[j]] = [a[j], a[i]]; }
    return a;
  }

  randomSkillOpt(sim, b) {
    const info = sim.E.heroSkillInfo ? sim.E.heroSkillInfo(b) : null;
    if (!info || !info.enabled) return null;
    if (info.kind === 'starDice') { if (this.r() < 0.5) sim.E.heroSkillClick(b); return null; }
    if (info.kind === 'shieldBash' || info.kind === 'goldRain' || info.kind === 'catalyze') return { skillArmed: this.r() < 0.35 };
    if (info.kind === 'echoPick') return { echoSlotIdx: this.r() < 0.5 ? 0 : 1 };
    if (info.kind === 'rotation' && (b.relics || []).length) return { rotationIdx: Math.floor(this.r() * b.relics.length) };
    return null;
  }

  chooseBattleAction(sim) {
    const b = sim.battle;
    if (b.discardsLeft > 0 && !b.discardSealed && (b.drawPile || []).length > 0 && b.hand.length && this.r() < 0.35) {
      const k = 1 + Math.floor(this.r() * Math.min(4, b.hand.length));
      return { type: 'discard', uids: this.shuffled(b.hand).slice(0, k).map((h) => h.uid) };
    }
    const playable = b.disarmedUid ? b.hand.filter((h) => h.uid !== b.disarmedUid) : b.hand;
    const cands = arrangements(playable, b.slot3Locked ? 2 : 3, true);
    const slots = this.pick(cands) || [null, null, null]; // 没有能上场的牌：交给 strike 报错（真实的卡死）
    return { type: 'strike', slots, skillOpt: this.randomSkillOpt(sim, b) };
  }

  chooseEvolution(sim, options) { return this.pick(options); }
  wantSkipOutpost() { return this.r() < 0.3; }

  randomInscription(sim, picks) {
    const ins = this.pick(picks);
    if (!ins) return;
    const roster = sim.run.roster;
    const t = this.pick(roster);
    const extra = ins.id === 'sc_convert' ? this.pick(sim.run.activeThemes || []) : this.pick(roster.filter((h) => h !== t));
    let ok = sim.applyInscription(ins, ins.id === 'sc_drill' || ins.id === 'sc_dismiss' ? [t, extra] : t, extra);
    if (!ok) {
      // 随机目标不合法（例如秘卷要求特定的卡）：退回启发式挑一个合法目标，保证这条铭文的效果也被走到
      const mv = this.bestInscriptionMove(sim, [ins]);
      if (mv) ok = sim.applyInscription(mv.ins, mv.t, mv.extra);
    }
    if (ok) sim.pickLog.push({ wave: sim.run.wave, type: 'insc', id: ins.id });
  }

  doShop(sim) {
    sim.pickLog = sim.pickLog || [];
    for (let guard = 0; guard < 30; guard++) {
      if (this.r() < 0.2) break;
      const gold = sim.run.gold;
      const acts = [];
      (sim.shop.goodsOffers || []).forEach((o, i) => { if (!o.sold && sim.getGoodsOfferCost(o) <= gold) acts.push({ kind: 'goods', i }); });
      (sim.shop.packOffers || []).forEach((po, i) => {
        if (po.sold) return;
        const pk = sim.D.PACKS.find((x) => x.id === po.packId);
        if ((po.free ? 0 : sim.getPackCost(pk)) <= gold) acts.push({ kind: 'pack', i });
      });
      const co = sim.shop.contractOffer;
      if (co && !co.sold && co.tpl.cost <= gold) acts.push({ kind: 'contract' });
      const rerollCost = sim.shop.freeRerollLeft > 0 ? 0 : sim.shop.rerollCost;
      if (rerollCost <= gold) acts.push({ kind: 'reroll' });
      if ((sim.run.relics || []).length) acts.push({ kind: 'sell' });
      const a = this.pick(acts);
      if (!a) break;
      if (a.kind === 'goods') {
        if (sim.buyGoodsOffer(a.i)) sim.pickLog.push({ wave: sim.run.wave, type: 'goods' });
      } else if (a.kind === 'contract') {
        sim.buyContract();
      } else if (a.kind === 'reroll') {
        sim.rerollShop();
      } else if (a.kind === 'sell') {
        if (this.r() < 0.3) sim.sellRelic(this.pick(sim.run.relics).uid);
      } else if (a.kind === 'pack') {
        const content = sim.openPack(a.i);
        if (!content) continue;
        if (content.type === 'hero') {
          const h = this.pick(content.instances);
          sim.pickPackHero(h);
          if (h) sim.pickLog.push({ wave: sim.run.wave, type: 'hero', id: h.tplId, offered: content.instances.map((x) => x.tplId) });
        } else if (content.type === 'upgrade') {
          sim.applyUpgradePick(this.pick(content.picks), this.pick(sim.run.roster));
        } else {
          this.randomInscription(sim, content.picks);
        }
      }
    }
  }
}

// 乱构筑：战斗用启发式好好打（能活到后期），构筑全随机（乱拿卡、铭文刻给随机的人、乱买乱卖、随机进化）。
// 纯随机策略通常第 1 章就死，走不到商店和后期；这个策略专门覆盖「随机构筑在后期会不会坏掉」。
class ChaosAI extends RandomAI {
  chooseBattleAction(sim) { return HeuristicAI.prototype.chooseBattleAction.call(this, sim); }
}

// ===== 跑一局 =====
const FAST = { topK: 3, discardSamples: 1 };
const MIX = ['random', 'chaos', 'heuristic'];

function policyOf(cfg, seed) {
  if (cfg.policy === 'mix') return MIX[seed % MIX.length];
  return cfg.policy || 'random';
}

function runFuzzOne(G, cfg, seed) {
  G.reseed(seed);
  const runCfg = { ...cfg, _seed: seed };
  if (cfg.themes === 'random') {
    const all = Object.keys(G.D.THEMES).filter((t) => t !== 'core');
    runCfg.themes = G.shuffle(all).slice(0, 3);
  }
  if (cfg.heroId === 'random') {
    const heroes = (G.HEROES || []).filter((h) => !h.previewOnly && !h.locked);
    runCfg.heroId = heroes[Math.floor(G.random() * heroes.length)].id;
  }
  // 主将核心流派一定在本局里（镜像 previewRunThemes 第 1 步）
  const hero = (G.HEROES || []).find((h) => h.id === runCfg.heroId);
  if (hero && hero.coreTheme && Array.isArray(runCfg.themes) && !runCfg.themes.includes(hero.coreTheme)) {
    runCfg.themes = [hero.coreTheme, ...runCfg.themes.slice(0, 2)];
  }
  const policy = policyOf(cfg, seed);
  const ai = policy === 'random' ? new RandomAI(G.random)
    : policy === 'chaos' ? new ChaosAI(G.random, { ...FAST, ...(cfg.aiParams || {}) })
    : new HeuristicAI({ ...FAST, ...(cfg.aiParams || {}), level: policy === 'novice' ? 'novice' : 'expert' });
  const sim = new CheckedRun(G, runCfg);
  const base = { seed, policy, hero: runCfg.heroId, themes: runCfg.themes };
  const t0 = now();
  try {
    const r = sim.play(ai);
    return {
      ...base, ms: now() - t0, won: r.won, wavesCleared: r.wavesCleared, peakHit: r.peakHit,
      roster: r.roster, relics: r.relics,
      violations: sim.violations, vioCount: sim.vioCount, slowest: sim.slowest
    };
  } catch (e) {
    return {
      ...base, ms: now() - t0, error: String((e && e.stack) || e),
      wave: sim.run && sim.run.wave, stage: sim.run && sim.run.stage, round: sim.battle && sim.battle.round,
      lastAct: sim.lastAct, roster: sim.run ? sim.run.roster.map((h) => h.tplId) : [],
      violations: sim.violations, vioCount: sim.vioCount, slowest: sim.slowest
    };
  }
}

module.exports = { runFuzzOne, CheckedRun, RandomAI, ChaosAI };
