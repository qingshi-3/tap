// v14 统一概率与抽样模块（逻辑层专用）
// 约定：
// - 所有影响数值、商店、卡包、铭文、战斗判定与随机目标/复制的随机逻辑统一走 window.MT.V14_RNG。
// - 纯视觉动画（粒子、火花、抖动）继续直接用 Math.random()，不消耗逻辑随机流。
// - 底层默认读取 Math.random，天然兼容 sim/lib/loadGame.js 的种子劫持，也支持显式传入 rnd。
(function () {
  window.MT = window.MT || {};

  // 集中品阶/场景权重档案表（支持模拟器 overrides 热覆盖）
  const PROFILES = {
    shopUnit:            { C: 0,  B: 40, A: 30, S: 12, SSS: 12 }, // 单位三档：普通 40 / 稀有 30 / 传说 12（docs/设计-单位重做.md R5）
    shopUnitCoreMult:    0.6,                                       // 通用卡权重系数（R5）
    shopRelic:           { C: 0,  B: 36, A: 32, S: 22, SSS: 10 },
    inscriptionNormal:   { B: 36, A: 40, S: 18, SSS: 6 },
    inscriptionBigFirst: { S: 75, SSS: 25 },
    equipWeaponRune:     { B: 40, A: 42, S: 15, SSS: 3 },
    shadowCopy:          { C: 40, B: 35, A: 18, S: 6,  SSS: 0 }
  };

  function defaultKeyOf(x) {
    return x && typeof x === 'object' && x.id != null ? x.id : x;
  }

  function toExcludeSet(exclude) {
    if (!exclude) return null;
    if (exclude instanceof Set) return exclude;
    if (Array.isArray(exclude)) return new Set(exclude);
    return null;
  }

  function filterPool(pool, opts) {
    if (!Array.isArray(pool) || pool.length === 0) return [];
    const filter = opts && opts.filter;
    const ex = toExcludeSet(opts && opts.exclude);
    const keyOf = (opts && opts.keyOf) || defaultKeyOf;
    if (!filter && !ex) return pool.slice();
    const out = [];
    for (let i = 0; i < pool.length; i++) {
      const item = pool[i];
      if (ex && ex.has(keyOf(item))) continue;
      if (filter && !filter(item)) continue;
      out.push(item);
    }
    return out;
  }

  // 单次布尔概率判定；预估（dryRun）默认返回 false
  function chance(p, opts = {}) {
    if (opts && opts.dryRun) return false;
    const rate = Number(p);
    if (!(rate > 0)) return false;
    if (rate >= 1) return true;
    const rnd = (opts && opts.rnd) || Math.random;
    return rnd() < rate;
  }

  // 整数区间掷骰 [min, max]；advantage=true 时掷两次取高
  function rollInt(min, max, opts = {}) {
    const lo = Math.ceil(Number(min) || 0);
    const hi = Math.floor(Number(max) || 0);
    if (hi <= lo) return lo;
    const rnd = (opts && opts.rnd) || Math.random;
    const span = hi - lo + 1;
    const first = lo + Math.floor(rnd() * span);
    if (opts && opts.advantage) {
      const second = lo + Math.floor(rnd() * span);
      return first >= second ? first : second;
    }
    return first;
  }

  // 标准 Fisher-Yates 洗牌（返回新数组，不改原数组）
  function shuffle(list, rnd = Math.random) {
    if (!Array.isArray(list) || list.length <= 1) return Array.isArray(list) ? list.slice() : [];
    const a = list.slice();
    const r = typeof rnd === 'function' ? rnd : Math.random;
    for (let i = a.length - 1; i > 0; i--) {
      const j = Math.floor(r() * (i + 1));
      const tmp = a[i];
      a[i] = a[j];
      a[j] = tmp;
    }
    return a;
  }

  // 等权单抽
  function pickOne(pool, opts = {}) {
    const avail = filterPool(pool, opts);
    if (!avail.length) return null;
    const rnd = (opts && opts.rnd) || Math.random;
    return avail[Math.floor(rnd() * avail.length)];
  }

  // 统一加权抽样（默认不放回；weight <= 0 的候选不会被抽中）
  function pickWeighted(pool, weightFn, count = 1, opts = {}) {
    const n = Math.max(0, Math.floor(Number(count) || 0));
    if (n === 0) return [];
    const avail = filterPool(pool, opts);
    if (!avail.length) return [];

    const rnd = (opts && opts.rnd) || Math.random;
    const replace = Boolean(opts && opts.replace);
    const keyOf = (opts && opts.keyOf) || defaultKeyOf;
    const getW = typeof weightFn === 'function'
      ? weightFn
      : (typeof weightFn === 'string' ? (x) => (x ? x[weightFn] : 0) : () => 1);

    const candidates = [];
    for (let i = 0; i < avail.length; i++) {
      const item = avail[i];
      const w = Number(getW(item));
      if (w > 0) candidates.push({ item, w, key: keyOf(item) });
    }
    if (!candidates.length) return [];

    const picked = [];
    const used = replace ? null : new Set();

    while (picked.length < n) {
      let totalW = 0;
      for (let i = 0; i < candidates.length; i++) {
        if (!used || !used.has(candidates[i].key)) totalW += candidates[i].w;
      }
      if (!(totalW > 0)) break;

      let r = rnd() * totalW;
      let chosen = null;
      for (let i = 0; i < candidates.length; i++) {
        const c = candidates[i];
        if (used && used.has(c.key)) continue;
        r -= c.w;
        if (r <= 0) {
          chosen = c;
          break;
        }
        chosen = c;
      }
      if (!chosen) break;
      picked.push(chosen.item);
      if (used) used.add(chosen.key);
    }
    return picked;
  }

  // 按品阶权重档案（C/B/A/S/SSS）抽牌
  function pickByTier(pool, profileOrMap, count = 1, opts = {}) {
    const map = typeof profileOrMap === 'string' ? PROFILES[profileOrMap] : profileOrMap;
    if (!map || typeof map !== 'object') return [];
    const defW = opts && opts.defaultWeight != null ? Number(opts.defaultWeight) : 0;
    return pickWeighted(
      pool,
      (item) => {
        const tier = item && item.tier;
        return map[tier] != null ? map[tier] : defW;
      },
      count,
      opts
    );
  }

  window.MT.V14_RNG = {
    PROFILES,
    chance,
    rollInt,
    shuffle,
    pickOne,
    pickWeighted,
    pickByTier
  };
})();
