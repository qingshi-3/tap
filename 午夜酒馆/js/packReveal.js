/* PackReveal — booster opening with the "flip each card yourself" rhythm.
 *
 *   sealed pack ──tap──▶ charge → split the wax seal
 *        ──▶ burst (flash, shake, particles) ──▶ cards fly out face-down
 *        ──▶ each back glows in its rarity colour; hovering makes it hum
 *        ──▶ tap a card: flip. S = gold burst, SSS = everything else dims,
 *            the card charges, flips, slams a stamp, screen shakes hard
 *        ──▶ when all are face-up, pick one.
 *
 * Owns its own overlay (#pr-root) and particle canvas on the 1280×720 stage.
 * Callers pass ready-made front HTML; the module never touches game state.
 */
(function () {
  window.MT = window.MT || {};
  const visualFrame = window.MT.perf?.requestVisualFrame || (fn => requestAnimationFrame(fn));
  const cancelVisual = window.MT.perf?.cancelVisualFrame || (id => cancelAnimationFrame(id));
  const targetsRoster = kind => kind === 'ins' || kind === 'upgrade';

  const W = 1280;
  const H = 720;
  // the battle hand card (156×208) shown at 1.5×
  const CARD_W = 234;
  const CARD_H = 312;
  const CARD_TOP = 198;
  const PACK_CX = W / 2;
  const PACK_CY = 372;

  const TIER = {
    C:   { rank: 0, col: '#c4ccde', rgb: [196, 204, 222] },
    B:   { rank: 1, col: '#79d2ff', rgb: [121, 210, 255] },
    A:   { rank: 2, col: '#c99cff', rgb: [201, 156, 255] },
    S:   { rank: 3, col: '#ffd36b', rgb: [255, 211, 107] },
    SSS: { rank: 4, col: '#ff6b8b', rgb: [255, 107, 139] }
  };
  const tierOf = (t) => TIER[t] || TIER.B;

  const CARD_BACKS = [
    {
      id: 'obsidian_crown',
      name: '黑曜王冠',
      tag: '王冠',
      desc: '哑光黑曜石，细金嵌线与红宝石浮雕王冠',
      src: './assets/ui/card_back_obsidian_seal.png?v=1'
    },
    {
      id: 'star_prism',
      name: '星辉幻彩',
      tag: '星芒',
      desc: '紫夜放射光 + 金色双层星芒 + 青晶核心与彩色星屑',
      src: './assets/ui/card_back_star.png?v=1'
    },
    {
      id: 'blaze_phoenix',
      name: '炽焰凤凰',
      tag: '凤羽',
      desc: '熔红日轮 + 余烬飞火 + 展翼烈焰凤凰与五尾火舌',
      src: './assets/ui/card_back_phoenix.png?v=1'
    },
    {
      id: 'jade_clover',
      name: '翡翠幸运',
      tag: '四叶草',
      desc: '翡翠菱格花色底纹 + 金币四叶草 + 翻滚骰子',
      src: './assets/ui/card_back_clover.png?v=1'
    }
  ];
  function getCardBackId() {
    try {
      const saved = localStorage.getItem('mt_card_back');
      if (saved && CARD_BACKS.some((b) => b.id === saved)) return saved;
    } catch (_) {}
    return CARD_BACKS[0].id;
  }
  function setCardBackId(id) {
    const valid = CARD_BACKS.some((b) => b.id === id) ? id : CARD_BACKS[0].id;
    try { localStorage.setItem('mt_card_back', valid); } catch (_) {}
    return valid;
  }
  function getCardBackObj(id) {
    const key = id || getCardBackId();
    return CARD_BACKS.find((b) => b.id === key) || CARD_BACKS[0];
  }
  window.MT.CARD_BACKS = CARD_BACKS;
  window.MT.getCardBackId = getCardBackId;
  window.MT.setCardBackId = setCardBackId;
  window.MT.getCardBackObj = getCardBackObj;

  // 预览和实战使用同一套材质。红宝石的位置取自王冠原画。
  window.MT.cardBackHtml = (back) => `
    <img class="pr-back-art" src="${back.src}" alt="${back.name}" draggable="false" />
    ${back.id === 'obsidian_crown' ? '<i class="pr-ruby" aria-hidden="true"></i>' : ''}
    <i class="pr-back-sheen" aria-hidden="true"></i>
    <i class="pr-back-rim" aria-hidden="true"></i>`;

  class PackReveal {
    constructor(stage, audio, sprites) {
      this.stage = stage;
      this.audio = audio || null;
      this.sprites = sprites || null;
      this.root = null;
      this.cv = null;
      this.ctx = null;
      this.parts = [];
      this.rings = [];
      this.raf = 0;
      this.last = 0;
      this.opts = null;
      this.phase = 'idle';
      this.flipped = [];
      this._timers = new Set();
      this.busy = false;
      this.reduced = Boolean(window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches);
    }

    // 放弃或重抽时，上一包仍可能在发牌、蓄力或批量翻牌。
    _later(fn, ms) {
      const timer = setTimeout(() => {
        this._timers.delete(timer);
        fn();
      }, ms);
      this._timers.add(timer);
      return timer;
    }

    _clearTimers() {
      this._cancelWarm?.();
      this._timers.forEach((timer) => clearTimeout(timer));
      this._timers.clear();
      this._pendingFlips = 0;
    }

    // 只预热目标页前两行。解码完成后另等一个空闲时段再测轮廓，
    // 重抽或选牌时让已发出的图片请求留在共享缓存，停止后续工作。
    _warmTargets({kind, targetIds}) {
      const mt = window.MT;
      if (!targetsRoster(kind) || !targetIds?.length || !mt.FrostArt?.load) return;
      const ids = [...new Set(targetIds.slice(0, 8).filter(Boolean))];
      let timer, idleHandle, cancelled = false, retries = 10;
      this._cancelWarm = () => {
        cancelled = true;
        clearTimeout(timer);
        if (idleHandle != null) window.cancelIdleCallback?.(idleHandle);
        this._cancelWarm = null;
      };
      const schedule = dc => {
        if (cancelled) return;
        const run = deadline => {
          if (cancelled || this._blocked() || this.busy) return;
          if (mt.perf?.busy || (deadline && deadline.timeRemaining() < 3)) {
            if (retries-- > 0) timer = setTimeout(() => schedule(dc), 100);
            return;
          }
          if (dc) mt.AceArt?.warm?.(dc);
          if (ids.length) mt.FrostArt.load(ids.shift()).then(schedule, () => schedule());
          else this._cancelWarm = null;
        };
        if (window.requestIdleCallback) idleHandle = window.requestIdleCallback(run);
        else timer = setTimeout(run, 60);
      };
      schedule();
    }

    // ─── public ────────────────────────────────────────────────────────
    open(opts) {
      this._ensureRoot();
      this._clearTimers();
      this.opts = opts;
      this.recruit = (opts.kind || 'hero') === 'hero' && !this.reduced;
      this.flipped = opts.cards.map(() => false);
      this.busy = false;
      this.parts = [];
      this.rings = [];
      this.flares = [];
      this.revealCount = 0;
      this.autoFlipping = false;
      const root = this.root;
      this.$('.pr-hint').textContent = '';
      this.$('.pr-pack').className = 'pr-pack';
      this.$('.pr-shake').classList.remove('go');
      this.$('.pr-flash').classList.remove('go');
      if (this.onOpen) this.onOpen();
      root.className = `pr-root kind-${opts.kind || 'hero'}`;
      root.classList.remove('hidden');
      const best = opts.cards.reduce((m, c) => (tierOf(c.tier).rank > tierOf(m).rank ? c.tier : m), 'C');
      this.best = best;
      root.style.setProperty('--best', tierOf(best).col);

      this.$('.pr-title b').textContent = opts.title || '';
      this.$('.pr-title span').textContent = opts.subtitle || '';
      this._renderCards();
      this._renderFoot();
      this._unsubscribeFx ??= window.MT.perf?.onVisualChange?.(() => {
        if (this._blocked()) this._pauseFx();
        else this._loop();
      });

      if (opts.skipSeal) {
        this.$('.pr-pack').classList.add('gone');
        this._burst(true);
      } else {
        this._showPack();
      }
      this._loop();
      this._warmTargets(opts);
    }

    hide() {
      this._cancelWarm?.();
      if (this.root) this.root.classList.add('hidden');
      this._pauseFx();
    }

    show() {
      if (!this.root || !this.opts) return;
      this.root.classList.remove('hidden');
      this.root.classList.remove('picking-out', 'fast-target');
      this.root.querySelectorAll('.pr-card').forEach((c) => c.classList.remove('chosen', 'dropped'));
      this.busy = false;
      window.MT.FrostArt?.wake?.();
      this._loop();
    }

    close() {
      this._clearTimers();
      this.parts = [];
      this.rings = [];
      this.flares = [];
      if (!this.root) return;
      this.root.classList.add('hidden');
      this.opts = null;
      this.phase = 'idle';
      this._unsubscribeFx?.();
      this._unsubscribeFx = null;
      this._pauseFx();
      if (this.onClose) this.onClose();
      if (this.ctx && this._dirty) this.ctx.clearRect(0, 0, W, H);
      this._dirty = false;
    }

    // ─── DOM ───────────────────────────────────────────────────────────
    $(sel) { return this.root.querySelector(sel); }

    _ensureRoot() {
      if (this.root) return;
      const root = document.createElement('div');
      root.id = 'pr-root';
      root.className = 'pr-root hidden';
      root.innerHTML = `
        <div class="pr-dim"></div>
        <div class="pr-shake">
          <div class="pr-rays" aria-hidden="true"></div>
          <div class="pr-title"><b></b><span></span></div>
          <button type="button" class="pr-pack" aria-label="开包">
            <span class="pr-pack-leak" aria-hidden="true"></span>
            <span class="pr-pack-foil">
              <i class="pr-foil-half upper"></i><i class="pr-foil-half lower"></i>
              <i class="pr-pack-crack" aria-hidden="true"></i>
              <i class="pr-pack-sheen"></i>
            </span>
          </button>
          <div class="pr-cards"></div>
          <canvas class="pr-fx" width="${W}" height="${H}" aria-hidden="true"></canvas>
          <div class="pr-hint"></div>
          <div class="pr-foot"></div>
        </div>
        <div class="pr-flash" aria-hidden="true"></div>
      `;
      this.stage.appendChild(root);
      this.root = root;
      root.addEventListener('pointerdown', () => window.MT.tips?.clear?.(), true);
      this.cv = root.querySelector('.pr-fx');
      this.ctx = this.cv.getContext('2d');
      root.querySelector('.pr-pack').onclick = () => this._tearPack();
    }

    _renderCards() {
      const { cards } = this.opts;
      const n = cards.length;
      const gap = n >= 7 ? 14 : n === 6 ? 18 : n === 5 ? 20 : n === 4 ? 26 : 44;
      const total = n * CARD_W + (n - 1) * gap;
      const x0 = (W - total) / 2;
      const wrap = this.$('.pr-cards');
      const wrapScale = total > W - 64 ? Math.min(1, (W - 64) / total) : 1;
      wrap.style.transform = wrapScale < 1 ? `scale(${wrapScale.toFixed(3)})` : '';
      wrap.style.transformOrigin = '640px 354px';
      const back = getCardBackObj();
      wrap.innerHTML = cards.map((c, i) => {
        const x = Math.round(x0 + i * (CARD_W + gap));
        const dx = PACK_CX - (x + CARD_W / 2);
        const dy = (PACK_CY - 26 - CARD_TOP - CARD_H / 2) / wrapScale;
        const rot = (i - (n - 1) / 2) * 9;
        return `
          <div class="pr-card tier-${c.tier} pr-in" data-i="${i}"
               style="left:${x}px;top:${CARD_TOP}px;--arc:${-76 + 12 * Math.abs(rot / 9)}px;--delay:${-i * 1.06}s;--dx:${dx}px;--dy:${dy}px;--r0:${rot}deg;--tc:${tierOf(c.tier).col}">
            <div class="pr-card-glow" aria-hidden="true"></div>
            <div class="pr-card-rays" aria-hidden="true"></div>
            <div class="pr-inner">
              <div class="pr-back">${window.MT.cardBackHtml(back)}</div>
              <div class="pr-front">${c.frontHtml}</div>
            </div>
            <div class="pr-stamp" aria-hidden="true">${c.label || c.tier}</div>
          </div>
        `;
      }).join('');
      wrap.querySelectorAll('.pr-card').forEach((el) => {
        const i = Number(el.dataset.i);
        const c = cards[i];
        if (el.querySelector('.vignette-pack')) el.classList.add('pr-portrait');
        this._bindCardInput(el, i, c.tier, wrapScale);
      });
      this.cardScale = wrapScale;
      this.rareLeft = cards.filter(c => tierOf(c.tier).rank >= 3).length;
      this.cardEls = [...wrap.querySelectorAll('.pr-card')];
      this.cardX = this.cardEls.map((el) => parseFloat(el.style.left));
      // Keep all portraits aligned. Read intrinsic (unscaled) copy height so
      // inline trigger labels and inscriptions work in six-card packs too.
      wrap.style.removeProperty('--pr-copy-h');
      const flows = wrap.querySelectorAll('.pr-portrait .v14-perk-flow');
      const copyHeight = Array.from(flows).reduce((h, f) => Math.max(h, f.offsetHeight), 0);
      if (copyHeight > 66) wrap.style.setProperty('--pr-copy-h', (copyHeight + 2) + 'px');
      const descriptions = [...wrap.querySelectorAll('.pr-card:not(.pr-portrait) .pr-hero-card .v14-card-perk')];
      descriptions.filter((el) => el.scrollHeight > el.clientHeight + 1)
        .forEach((el) => el.closest('.pr-hero-card').classList.add('pr-long'));
      window.MT.FrostArt?.mount(wrap);
    }

    _center(i) {
      return { x: W / 2 + (this.cardX[i] + CARD_W / 2 - W / 2) * this.cardScale,
        y: CARD_TOP + CARD_H / 2 };
    }

    // 按住已翻开的卡牌时直接放大原卡。拖动、取消和放大后松手都不选牌。
    _bindCardInput(el, i, tier, wrapScale) {
      let down = null;
      let timer = null;
      let canPick = false;
      let pressAt = 0;
      const release = (ev, commit) => {
        if (!down || down.pointerId !== ev.pointerId) return;
        down = null;
        clearTimeout(timer);
        this._timers.delete(timer);
        if (el.classList.contains('reading')) {
          // 立即回位，避免还在缩回的牌盖住下一次点按。
          el.style.transition = 'none';
          this.root.classList.remove('pr-reading');
          el.classList.remove('reading');
          void el.offsetWidth;
          el.style.transition = '';
        }
        if (!commit) canPick = false;
        if (el.classList.contains('pressing')) {
          el.classList.remove('pressing');
          if (commit) {
            if (!this.flipped[i] && !this.autoFlipping && performance.now() - pressAt >= 320 && !this.reduced) {
              const p = this._center(i);
              this._flare(p.x, p.y - 10 * wrapScale, [255, 218, 159], 220, 144 * wrapScale, 'cut');
              this._tone(156, .13, 'sine', .115, 0, 68);
            }
            this._flip(i);
          }
        }
      };
      el.oncontextmenu = (ev) => ev.preventDefault();
      el.onpointerenter = (ev) => {
        if (ev.pointerType === 'mouse' && !this.autoFlipping && !this.flipped[i] && this.phase === 'dealt') this._hoverHum(tier);
      };
      el.onpointerdown = (ev) => {
        canPick = false;
        if (!ev.isPrimary || ev.button !== 0 || this.busy) return;
        if (this.phase === 'pick') {
          canPick = true;
          timer = this._later(() => {
            canPick = false;
            if (!down || this.phase !== 'pick' || this.busy) return;
            // 6/7 张牌的整行会缩小，抵消外层缩放后各包采用相同的阅读尺寸。
            el.style.setProperty('--read-x', (W / 2 - this.cardX[i] - CARD_W / 2) + 'px');
            const portrait = el.classList.contains('pr-portrait');
            const dy = portrait ? -71 : this.opts.kind === 'hero' ? -40 : 0;
            el.style.setProperty('--read-y', (dy / wrapScale) + 'px');
            el.style.setProperty('--read-scale', String((portrait ? 1.34 : 1.44) / wrapScale));
            this.root.classList.add('pr-reading');
            el.classList.add('reading');
          }, 360);
        } else if (this.phase === 'dealt' && !this.autoFlipping && !this.flipped[i]) {
          pressAt = performance.now();
          el.classList.add('pressing');
          if (ev.pointerType !== 'mouse') this._hoverHum(tier);
        } else return;
        down = ev;
        if (el.setPointerCapture) { try { el.setPointerCapture(ev.pointerId); } catch (_) { /* ignore */ } }
      };
      el.onpointermove = (ev) => {
        if (down && Math.hypot(ev.clientX - down.clientX, ev.clientY - down.clientY) > 14) release(ev, false);
      };
      el.onpointerup = (ev) => release(ev, true);
      el.onpointercancel = el.onlostpointercapture = (ev) => release(ev, false);
      el.onclick = (ev) => {
        if ((canPick || ev.detail === 0) && this.phase === 'pick' && !this.busy) this._pick(i);
        canPick = false;
      };
    }

    _renderFoot() {
      const foot = this.$('.pr-foot');
      const o = this.opts;
      foot.innerHTML = `
        <button type="button" class="pr-btn" data-act="all" disabled>全部翻开</button>
        ${o.onAbandon ? `<button type="button" class="pr-btn ghost" data-act="abandon">${o.abandonLabel || '放弃本包'}</button>` : ''}
      `;
      foot.querySelector('[data-act="all"]').onclick = () => this._flipAll();
      const ab = foot.querySelector('[data-act="abandon"]');
      if (ab) ab.onclick = () => { if (!this.busy && o.onAbandon) o.onAbandon(); };
    }

    _setHint(text) {
      const h = this.$('.pr-hint');
      h.textContent = text;
      h.classList.remove('pop');
      if (!text) return;
      void h.offsetWidth;
      h.classList.add('pop');
    }

    // ─── phases ────────────────────────────────────────────────────────
    _showPack() {
      this.phase = 'sealed';
      const pack = this.$('.pr-pack');
      pack.classList.remove('gone', 'charging', 'hitstop', 'torn');
      this.root.classList.remove('pack-focus');
      pack.classList.add('drop');
      this._later(() => pack.classList.remove('drop'), 700);
      this._setHint('点一下撕开卡包');
      this.root.classList.add('is-sealed');
    }

    _tearPack() {
      if (this.phase !== 'sealed') return;
      this.phase = 'charging';
      const pack = this.$('.pr-pack');
      const bestRank = tierOf(this.best).rank;
      const bestCol = tierOf(this.best).rgb;

      if (this.reduced) {
        pack.classList.add('torn');
        this._burst(false);
        return;
      }

      const chargeMs = this.recruit ? (bestRank >= 3 ? 310 : 245)
        : bestRank >= 4 ? 540 : bestRank >= 3 ? 450 : 340;
      const hitstopMs = this.recruit ? 75 : bestRank >= 3 ? 135 : 90;
      this.root.classList.add('pack-focus');
      pack.style.setProperty('--charge', chargeMs + 'ms');
      pack.classList.remove('drop');
      pack.classList.add('charging');
      this._setHint('');
      this._sfxCharge(chargeMs, bestRank);
      this._flare(PACK_CX, PACK_CY - 26, bestCol, chargeMs, this.recruit ? 390 : 215, 'draw');

      // Beat 2: sudden dead-stop HITSTOP freeze at peak tension (the tactile 顿挫感)
      this._later(() => {
        if (this.phase !== 'charging') return;
        pack.classList.remove('charging');
        pack.classList.add('hitstop');
        this._sfxCrackTick(bestRank);
        this._flare(PACK_CX, PACK_CY - 26, [255, 222, 157], hitstopMs, 218, 'cut');
      }, chargeMs);

      // Beat 3: explosive tear release
      this._later(() => {
        if (this.phase !== 'charging') return;
        this.root.classList.remove('pack-focus');
        pack.classList.remove('hitstop');
        pack.classList.add('torn');
        this._burst(false);
      }, chargeMs + hitstopMs);
    }

    _burst(fromReroll) {
      this.phase = 'burst';
      this.root.classList.remove('is-sealed', 'pack-focus');
      this.root.classList.add('is-open');
      const bestRank = tierOf(this.best).rank;
      const bestCol = tierOf(this.best).rgb;
      const y = PACK_CY - 26;
      const peak = bestRank >= 3;
      const tear = this.recruit && !fromReroll;
      if (tear) {
        this.root.classList.add('pr-release');
        this._flare(PACK_CX, y, [255, 205, 107], 620, 680, 'foil');
        this._tone(153, .26, 'sine', .15, 0, 49);
        this._tone(1318, .35, 'sine', .046, .06, 1321);
      }
      this._flash(tear ? .29 : peak ? .21 : .12);
      this._shake(peak ? 8 : 5, 280);
      this._sfxTear(peak);
      if (!this.reduced) this._noise(.23, .075, 550, .08, {kind:'pink', filterType:'bandpass', endFreq:3200, Q:1.6});
      this._flare(PACK_CX, y, [255, 211, 131], 475, 465, 'burst');
      this._spray(PACK_CX, y, peak ? 88 : 53, [[255, 219, 152], bestCol, [255, 255, 235]], 1150);
      this._later(() => this.$('.pr-pack').classList.add('gone'), 480);

      // 从裂口划弧扇出。触桌那一帧播放落牌声，尾段只做回弹。
      const cards = this.cardEls;
      const start = this.reduced ? 0 : fromReroll ? 24 : tear ? 52 : 105;
      const step = this.reduced ? 0 : tear ? 46 : 68;
      const flight = this.reduced ? 0 : tear ? 380 : 480;
      this.$('.pr-cards').style.setProperty('--flight', flight + 'ms');
      cards.forEach((el, i) => {
        const launch = start + i * step;
        this._later(() => {
          el.classList.remove('pr-in');
          el.classList.add('landing');
        }, launch);
        if (!this.reduced) this._later(() => {
          const p = this._center(i);
          this._sfxLand(i);
          this._flare(p.x, p.y + CARD_H * this.cardScale / 2, [249, 208, 138], 240, 112 * this.cardScale, 'land');
        }, launch + flight * .76);
      });
      this._later(() => {
        if (this.phase !== 'burst' || !cards[0]?.isConnected) return;
        cards.forEach(el => el.classList.remove('landing'));
        this.phase = 'dealt';
        this._loop();
        this.root.classList.add('is-dealt');
        this.$('[data-act="all"]').disabled = false;
        this._setHint(this.reduced ? '轻点卡牌翻开  ·  也可点下方「全部翻开」' : '轻点翻开  ·  按住蓄力，松手揭晓');
      }, start + (cards.length - 1) * step + flight + 24);
    }

    _flipAll() {
      if (this.phase !== 'dealt' || this.autoFlipping) return;
      this.autoFlipping = true;
      this.$('[data-act="all"]').disabled = true;
      this._setHint('');
      const order = this.flipped.map((f, i) => f ? -1 : i).filter(i => i >= 0);
      const rank = i => tierOf(this.opts.cards[i].tier).rank;
      order.sort((a, b) => rank(a) - rank(b));
      let delay = 0;
      order.forEach((i, k) => {
        if (k) {
          const afterRare = rank(order[k-1]) >= 3;
          if (this.reduced) delay += 45;
          else if (this.recruit) delay += afterRare ? 515 : rank(i) >= 3 ? 245 : 134;
          else delay += afterRare ? 640 : rank(i) >= 3 ? 335 : 155;
        }
        this._later(() => this._flip(i, true), delay);
      });
    }

    _flip(i, auto = false) {
      if (this.phase !== 'dealt' || (!auto && this.autoFlipping) || !this.opts?.cards[i] || this.flipped[i]) return;
      this._pendingFlips++;
      const el = this.cardEls[i];
      const tier = this.opts.cards[i].tier;
      const { rank, rgb } = tierOf(tier);
      this.flipped[i] = true;
      if (rank >= 3) this.rareLeft--;
      const p = this._center(i);
      const windup = this.reduced ? 0 : this.recruit && auto && rank >= 3 ? 222
        : rank === 4 ? 325 : rank === 3 ? 185 : 0;
      if (windup) {
        el.classList.add('focus');
        this.root.classList.add('focus');
        p.y -= 14 * this.cardScale;
        this._flare(p.x, p.y, rgb, windup, 194 * this.cardScale, 'draw');
        this._tone(196, windup / 1000, 'sine', .085, 0, 588, {attack: windup / 1250});
      }
      this._later(() => {
        el.classList.add('flipped');
        // Start the face as the turn begins, before it passes edge-on.
        const sp = el.querySelector('.pr-front [data-unit]');
        if (sp && this.sprites?.createDomSprite) {
          sp.appendChild(this.sprites.createDomSprite(sp.dataset.unit, 'idle', 68));
        }
        window.MT.FrostArt?.wake?.();
        this._sfxFlip();
        // 翻到窄边时切换声光，取 prTurn 的 41% 处。
        this._later(() => this._revealFx(el, tier, p, this.revealCount++), this.reduced ? 0 : 156);
        this._later(() => {
          el.classList.remove('focus');
          if (!this.$('.pr-card.focus')) this.root.classList.remove('focus');
          this._afterFlip();
        }, this.reduced ? 40 : windup ? 525 : 385);
      }, windup);
    }

    _revealFx(el, tier, p, i) {
      const t = tierOf(tier);
      const scene = el.querySelector('canvas[data-frost-id]');
      const energy = scene && t.rank >= 3 ? [255, 186, 92] : t.rgb;
      if (scene) {
        p.y -= 21 * this.cardScale;
        if (!this.reduced && t.rank >= 3) {
          window.MT.FrostArt.replay(scene).catch(() => {}); // 缺帧时仍保留待机卡面
        }
      }
      el.classList.add('revealed');
      if (this.audio && this.audio.playCardReveal) this.audio.playCardReveal(tier, i);
      const power = this.cardScale;
      if (this.recruit) {
        const rare = t.rank >= 3;
        this._flare(p.x, p.y, rare ? [255, 208, 111] : energy,
          rare ? 490 : 315, (rare ? 320 : 153) * power, 'foil');
      }
      if (t.rank >= 3) {
        const legend = t.rank === 4;
        this._shake(legend ? 7 : 4, 260);
        const gold = [255, 205, 117];
        this._flare(p.x, p.y, legend ? gold : energy, 525, (legend ? 326 : 266) * power, 'burst');
        this._spray(p.x, p.y, legend ? 94 : 56, [energy, gold, [255, 251, 221]], 990 * power);
        this._later(() => this._ring(p.x, p.y, gold, 435 * power), 70);
        el.classList.add('stamped');
      } else {
        if (t.rank === 2) this._ring(p.x, p.y, energy, 325 * power);
        this._flare(p.x, p.y, energy, 215, 122 * power, 'cut');
        this._spray(p.x, p.y, t.rank === 2 ? 38 : 15, [energy, [255, 227, 181]], 580 * power);
      }
    }

    _afterFlip() {
      if (--this._pendingFlips === 0 && this.flipped.every(Boolean) && this.phase === 'dealt') {
        this.phase = 'pick';
        this.root.classList.add('is-pick');
        this._setHint((this.opts.pickHint || '选择 1 张') + ' · 长按放大，松手返回');
        const allBtn = this.$('[data-act="all"]');
        if (allBtn) allBtn.disabled = true;
        const reroll = this.opts.reroll;
        if (reroll?.onClick && reroll.left !== 0) {
          const button = document.createElement('button');
          button.type = 'button';
          button.className = 'pr-btn ad';
          button.dataset.act = 'reroll';
          button.textContent = reroll.label || '看广告重抽本包';
          button.onclick = () => { if (!this.busy && this.phase === 'pick') reroll.onClick(); };
          allBtn.after(button);
        }
      }
    }

    _pick(i) {
      const o = this.opts;
      if (!o || !o.onPick) return;
      this._cancelWarm?.();
      this.busy = true;
      const cards = [...this.root.querySelectorAll('.pr-card')];
      cards.forEach((c, k) => c.classList.add(k === i ? 'chosen' : 'dropped'));
      // 仅有独立确认步骤的目标页提速，避免秘卷切换后原位置连点直接生效。
      const fastTarget = o.kind === 'upgrade' || o.cards[i].fastTarget;
      this.root.classList.toggle('fast-target', !!fastTarget);
      this.root.classList.add('picking-out');
      const t = tierOf(o.cards[i].tier);
      const p = this._center(i);
      this._spray(p.x, p.y, 60, [t.rgb, [255, 236, 190]], 420);
      // Recruitment gets its resolving chime only after the roster changes.
      if (o.kind === 'hero') this._tone(440, .054, 'triangle', .042, 0, 540);
      else this._sfxPick();
      this._later(() => {
        const keep = o.onPick(i);
        if (keep === false) this.show();
      }, this.reduced ? 60 : fastTarget ? 160 : 520);
    }

    // ─── FX: CSS hooks ─────────────────────────────────────────────────
    _flash(strength) {
      if (this.reduced) return;
      const f = this.root.querySelector('.pr-flash');
      f.style.setProperty('--fa', String(strength));
      f.classList.remove('go');
      void f.offsetWidth;
      f.classList.add('go');
    }

    _shake(px, ms) {
      if (this.reduced) return;
      const s = this.root.querySelector('.pr-shake');
      s.style.setProperty('--sk', `${px}px`);
      s.style.setProperty('--skd', `${ms}ms`);
      s.classList.remove('go');
      void s.offsetWidth;
      s.classList.add('go');
    }

    // ─── FX: canvas particles ──────────────────────────────────────────
    _spray(x, y, n, palette, power) {
      if (this.reduced) return;
      for (let k = 0; k < n; k++) {
        const a = Math.random() * Math.PI * 2;
        const sp = power * (0.25 + Math.random() * 0.75);
        const col = palette[k % palette.length];
        this.parts.push({
          x, y,
          vx: Math.cos(a) * sp,
          vy: Math.sin(a) * sp - power * 0.25,
          s: Math.random() < 0.25 ? 4 : Math.random() < 0.5 ? 3 : 2,
          life: .36 + Math.random() * .58,
          max: .94,
          col,
          star: Math.random() < 0.12
        });
      }
      this._loop();
    }

    _ring(x, y, rgb, power) {
      if (this.reduced) return;
      this.rings.push({ x, y, r: 10, v: power * 1.4, life: 0.55, max: 0.55, rgb });
      this._loop();
    }

    // 用同一条时间轴控制吸入、封蜡开裂、放射碎光和落牌反光。
    _flare(x, y, rgb, ms, radius, kind) {
      if (this.reduced) return;
      this.flares.push({x, y, rgb, start: performance.now(), ms, radius, kind});
      this._loop();
    }

    _drawFlares(g, now) {
      for (let i = this.flares.length - 1; i >= 0; i--) {
        const f = this.flares[i];
        const u = Math.max(0, (now - f.start) / f.ms);
        if (u >= 1) { this.flares.splice(i, 1); continue; }
        const pull = f.kind === 'draw', burst = f.kind === 'burst', land = f.kind === 'land';
        const a = pull ? u * u : (1 - u) ** 2;
        const radius = f.radius;
        g.save();
        g.translate(f.x, f.y);
        if (f.kind === 'foil') {
          // 封蜡和翻面共用一道斜扫光，星点沿卡边散开，中心让给卡图。
          g.rotate(-.075);
          const reach = radius * (1 - (1 - u) ** 5);
          g.globalAlpha = Math.sin(Math.min(1, u * 1.7) * Math.PI) * .86;
          const band = g.createLinearGradient(-reach, 0, reach, 0);
          band.addColorStop(0, 'transparent');
          band.addColorStop(.5, 'rgb(' + f.rgb + ')');
          band.addColorStop(1, 'transparent');
          g.fillStyle = band;
          g.fillRect(-reach, -4, reach * 2, 8);
          g.fillStyle = '#fff6cd';
          g.fillRect(-reach * .72, -1, reach * 1.44, 2);
          const count = window.MT.perf?.low ? 6 : radius > 400 ? 36 : 12;
          for (let j = 0; j < count; j++) {
            const q = (j * .618 + .13) % 1;
            const age = Math.max(0, (u - q * .28) / (1 - q * .28));
            const angle = j * 2 * Math.PI / count;
            const r = radius * (.46 + .59 * q) * (1 - (1 - age) ** 3);
            const x = Math.cos(angle) * r, y = Math.sin(angle) * r * .74;
            const shine = Math.sin(Math.PI * age);
            const s = (4 + q * 11) * shine;
            g.globalAlpha = shine;
            g.fillStyle = j % 2 ? '#fffbe5' : 'rgb(' + f.rgb + ')';
            g.beginPath();
            g.moveTo(x - s, y);
            g.quadraticCurveTo(x, y, x, y - s);
            g.quadraticCurveTo(x, y, x + s, y);
            g.quadraticCurveTo(x, y, x, y + s);
            g.quadraticCurveTo(x, y, x - s, y);
            g.fill();
          }
          g.restore();
          continue;
        }
        const size = radius * (pull ? .38 : burst ? .3 + u * .65 : .24);
        const glow = g.createRadialGradient(0, 0, 0, 0, 0, size);
        glow.addColorStop(0, '#fff8dd');
        glow.addColorStop(.36, 'rgba(' + f.rgb + ',.49)');
        glow.addColorStop(1, 'rgba(' + f.rgb + ',0)');
        g.globalAlpha = a;
        g.fillStyle = glow;
        g.fillRect(-size, -size, size * 2, size * 2);
        const width = radius * (pull ? .36 * a : 1 - (1 - u) ** 6);
        g.fillStyle = '#fff9dd';
        g.fillRect(-width, -1, width * 2, 2);
        g.fillRect(-width * .48, -2, width * .96, 4);
        if (!land) g.fillRect(-1, -width * .34, 2, width * .68);
        if (burst || pull) {
          // 极坐标射线，固定每束的长度和角度，避免低帧率时跳闪。
          const count = pull ? 22 : 36;
          for (let j = 0; j < count; j++) {
            const q = (j * .618 + .26) % 1;
            const angle = (j + q * .72) * Math.PI * 2 / count;
            const travel = pull ? 1 - u ** 2 : 1 - (1 - u) ** 4;
            const r = radius * (.62 + .38 * q) * travel;
            const length = radius * (.09 + .31 * q) * Math.sin(Math.PI * u);
            g.globalAlpha = pull ? Math.sin(Math.PI * u) : a;
            g.fillStyle = j % 4 ? 'rgb(' + f.rgb + ')' : '#fffdea';
            g.save();
            g.rotate(angle);
            g.beginPath();
            g.moveTo(r, 0);
            g.lineTo(r + length * .22, -1 - q * 2);
            g.lineTo(r + length, 0);
            g.lineTo(r + length * .22, 1 + q * 2);
            g.fill();
            g.restore();
          }
        }
        g.restore();
      }
    }

    _blocked() {
      return !this.root || this.root.classList.contains('hidden') || window.MT.perf?.visualBlocked?.(this.root);
    }

    _pauseFx() {
      if (this.raf) cancelVisual(this.raf);
      this.raf = 0;
    }

    _needsFx() {
      return this._dirty || this.parts.length || this.rings.length || this.flares.length ||
        (this.phase === 'dealt' && this.rareLeft > 0 && !this.reduced);
    }

    _loop() {
      if (this.raf || this._blocked() || !this._needsFx()) return;
      this.last = performance.now();
      const tick = (now) => {
        this.raf = 0;
        if (this._blocked()) return;
        // 首次回调可能仍使用开包这一帧的起始时间，早于上面的 performance.now()。
        const dt = Math.max(0, Math.min(0.05, (now - this.last) / 1000));
        this.last = now;
        this._step(dt, now / 1000);
        if (this._needsFx()) this.raf = visualFrame(tick, this.root);
      };
      this.raf = visualFrame(tick, this.root);
    }

    _step(dt, t) {
      const g = this.ctx;
      // ambient motes rising behind face-down rare cards only (once face-up, the card settles)
      if (!this.reduced && this.phase === 'dealt' && this.rareLeft && this.opts && this.cardX) {
        this.opts.cards.forEach((c, i) => {
          if (this.flipped[i]) return;
          const rank = tierOf(c.tier).rank;
          if (rank < 3) return;
          const rate = rank >= 4 ? 8 : 4;
          if (Math.random() < rate * dt) {
            const p = this._center(i);
            const x = p.x + (Math.random() - .5) * CARD_W * this.cardScale;
            this.parts.push({ x, y: p.y + (CARD_H / 2 - Math.random() * 12) * this.cardScale, vx: (Math.random() - 0.5) * 12, vy: -30 - Math.random() * 40, s: 2, life: 1.1, max: 1.1, col: tierOf(c.tier).rgb, star: false, float: true });
          }
        });
      }
      const drag = Math.pow(.934, dt * 60);
      if (!this.parts.length && !this.rings.length && !this.flares.length) {
        if (this._dirty) { g.clearRect(0, 0, W, H); this._dirty = false; }
        return;
      }
      this._dirty = true;
      g.clearRect(0, 0, W, H);
      g.globalCompositeOperation = 'lighter';
      this._drawFlares(g, t * 1000);
      for (let k = this.parts.length - 1; k >= 0; k--) {
        const p = this.parts[k];
        p.life -= dt;
        if (p.life <= 0) { this.parts.splice(k, 1); continue; }
        if (!p.float) {
          p.vx *= drag;
          p.vy = p.vy * drag + 260 * dt;
        }
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        const a = Math.min(1, p.life / (p.max * 0.5));
        const [r, gg, b] = p.col;
        g.fillStyle = `rgba(${r},${gg},${b},${a.toFixed(3)})`;
        const x = Math.round(p.x);
        const y = Math.round(p.y);
        if (p.star) {
          g.fillRect(x - 4, y, 9, 1);
          g.fillRect(x, y - 4, 1, 9);
          g.fillRect(x - 1, y - 1, 3, 3);
        } else {
          g.fillRect(x, y, p.s, p.s);
        }
      }
      for (let k = this.rings.length - 1; k >= 0; k--) {
        const R = this.rings[k];
        R.life -= dt;
        if (R.life <= 0) { this.rings.splice(k, 1); continue; }
        R.r += R.v * dt;
        R.v *= Math.pow(.94, dt * 60);
        const a = R.life / R.max;
        g.strokeStyle = `rgba(${R.rgb[0]},${R.rgb[1]},${R.rgb[2]},${(a * 0.9).toFixed(3)})`;
        g.lineWidth = 2 + a * 6;
        g.beginPath();
        g.ellipse(R.x, R.y, R.r, R.r * 0.92, 0, 0, Math.PI * 2);
        g.stroke();
      }
      g.globalCompositeOperation = 'source-over';
    }

    // ─── SFX (built on the game's tone/noise synth, all optional) ──────
    _tone(...a) { if (this.audio && this.audio.tone) this.audio.tone(...a); }
    _noise(...a) { if (this.audio && this.audio.noise) this.audio.noise(...a); }

    _hoverHum(tier) {
      const r = tierOf(tier).rank;
      if (r <= 1) { this._tone(660, 0.06, 'sine', 0.03, 0, 700); return; }
      const f = r >= 4 ? 196 : r === 3 ? 262 : 330;
      this._tone(f, 0.5, 'sine', r >= 4 ? 0.09 : 0.06, 0, f * 1.01);
      this._tone(f * 1.5, 0.45, 'triangle', r >= 4 ? 0.05 : 0.03, 0.02, f * 1.52);
      if (r >= 4) this._noise(0.4, 0.03, 1800, 0, { kind: 'pink', filterType: 'bandpass', endFreq: 3200, Q: 3 });
    }
    _sfxCharge(ms, rank) {
      const length = ms / 1000;
      const rise = {attack: length * .8};
      this._tone(98, length, 'sine', .13, 0, rank >= 3 ? 392 : 294, rise);
      this._tone(147, length, 'triangle', .048, 0, rank >= 3 ? 588 : 441, rise);
      this._noise(length, .065, 580, 0, { kind: 'pink', filterType: 'bandpass', endFreq: 4300, Q: 1.6 });
    }
    _sfxCrackTick(rank) {
      // Crisp metallic snap right as the hitstop freezes — accents the 顿挫 beat!
      this._tone(rank >= 3 ? 1180 : 880, 0.07, 'triangle', 0.11, 0, rank >= 3 ? 1560 : 1120);
      this._noise(0.05, 0.08, 3400, 0, { kind: 'white', filterType: 'bandpass', Q: 2.2 });
    }
    _sfxTear(big) {
      if (this.audio && this.audio.playPackTear) this.audio.playPackTear(big);
    }
    _sfxLand(i) {
      this._tone(155 + i * 11, .085, 'sine', .12, 0, 74);
      this._noise(0.05, 0.05, 900, 0, { kind: 'pink' });
    }
    _sfxFlip() {
      this._noise(0.09, 0.07, 2600, 0, { kind: 'white', filterType: 'bandpass', endFreq: 900, Q: 1.4 });
    }
    _sfxPick() {
      if (this.audio && this.audio.playSynergy) this.audio.playSynergy();
    }
  }

  window.MT.PackReveal = PackReveal;
})();
