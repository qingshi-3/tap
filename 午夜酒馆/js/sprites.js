// Duelyst pre-sliced horizontal strip loader (zero fetch, 100% file:// compatible)
// Computes exact frameW = img.width / frames (100x112 for idle/selected/still, 160x112 for attack/hit)
// and uses exact transform: translateX(0 -> -100%) with steps(N, end) — ZERO sliding/drift anywhere!
(function () {
  window.MT = window.MT || {};
  const visualFrame = window.MT.perf?.requestVisualFrame || (fn => requestAnimationFrame(fn));
  // Global unified animation pacing config (single source of truth for Canvas + DOM cards/posters)
  window.MT.ANIM_CONFIG = Object.assign({ idleRate: 0.80 }, window.MT.ANIM_CONFIG || {});

  // Several scene preloads populate the map directly. Apply the same policy
  // to those writes as to drawUnit, including unusually large attack sheets.
  const pixels = img => (img.naturalWidth || img.width || 0) * (img.naturalHeight || img.height || 0);
  class SheetCache extends Map {
    constructor(library) {
      super();
      this.library = library;
      this.area = 0;
    }
    get(key) {
      const image = super.get(key);
      if (image) {
        super.delete(key);
        super.set(key, image);
      }
      return image;
    }
    delete(key) {
      const prev = super.get(key);
      if (prev) this.area -= pixels(prev);
      return super.delete(key);
    }
    clear() {
      super.clear();
      this.area = 0;
    }
    set(key, image) {
      this.delete(key);
      super.set(key, image);
      this.area += pixels(image);
      this.trim(key);
      return this;
    }
    trim(newest) {
      const low = window.MT.perf?.low;
      const count = low ? 24 : 48;
      const area = (low ? 8 : 16) * 1024 * 1024 / 4;
      if (this.size <= count && this.area <= area) return;
      // A visible scene may temporarily exceed either budget. The next
      // transition or completed load trims it after those actors leave.
      const keep = this.library._activeSheets();
      for (const key of this.keys()) {
        if (this.size <= count && this.area <= area) break;
        if (key !== newest && !keep.has(key)) this.delete(key);
      }
    }
  }

  class SpriteLibrary {
    constructor() {
      this.manifest = null;
      this.images = new Map();
      this.kit = null;
      this.duelystImages = new SheetCache(this);
      this._pendingSheets = new Map();
      this.domCanvases = [];
      window.MT.perf?.onVisualChange?.(() => this.startDomCanvasTicker());
      // A hidden or static preview needs no animation loop. Wake it on layout
      // changes (including display:none -> visible), without polling the DOM.
      this._domSizes = typeof ResizeObserver === 'function' ? new ResizeObserver(rows => {
        for (const row of rows) {
          const item = this.domCanvases.find(e => e.canvas === row.target);
          if (item) {
            if (item.hidden && row.contentRect.width && row.contentRect.height) item.failed = false;
            item.hidden = !row.contentRect.width || !row.contentRect.height;
            if (item.hidden) item.lastImg = null;
          }
        }
        this.startDomCanvasTicker();
      }) : null;
      this.ready = false;
      this._outlineCache = new Map();
      this._silCanvas = null;
      this._silCtx = null;
      this._flashCanvas = null;
      this._flashCtx = null;
    }

    _activeSheets() {
      const app = window.MT.app;
      const keep = new Set();
      const pin = (unit, attack = true) => {
        if (!unit?.unitId) return;
        keep.add(unit.unitId + ':idle');
        if (attack) keep.add(unit.unitId + ':attack');
      };
      pin(app?.run?.hero);
      // The starter picker warms both sheets before a battle stage exists.
      const run = app?.run;
      if (run?.wave === 1 && run.stage === 'outpost' && run.journey && !run.journey.starter) {
        pin(window.MT.V14_DATA?.getStageEncounter?.(1, 'outpost', run.encounterSeq));
      }
      const stage = app?.battleStage;
      if (stage?.running || app?.run?.phase === 'battle') {
        pin(stage?.boss);
        pin(stage?.ghostUnit);
        pin(app?.battle?.bossCfg);
        for (const h of stage?.slotUnits || []) pin(h);
        for (const h of stage?.afterimages || []) pin(h);
        for (const h of app?.battle?.hand || []) pin(h);
      }
      const shop = app?.tavernShopStage;
      if (shop?.running) {
        pin(shop.campBoss);
        pin(shop.bossMeta);
        for (const h of shop.campSquad || []) pin(h, false);
        for (const h of shop.roster || []) pin(h, false);
      }
      for (const h of app?.titleRain?.warband || []) pin(h);
      for (const group of [app?._livePortraitEntries, app?._modalPortraitEntries]) {
        for (const h of group || []) if (h.canvas.isConnected) pin(h);
      }
      for (const item of this.domCanvases) {
        if (item.canvas.isConnected && !item.hidden) keep.add(item.key);
      }
      return keep;
    }

    _getOutlinedCell(cacheKey, img, sx, sy, sw, sh, outlineColor) {
      let cached = this._outlineCache.get(cacheKey);
      if (cached) {
        this._outlineCache.delete(cacheKey);
        this._outlineCache.set(cacheKey, cached);
        return cached;
      }
      const limit = window.MT.perf?.low ? 256 : 480;
      while (this._outlineCache.size >= limit) {
        const firstKey = this._outlineCache.keys().next().value;
        this._outlineCache.delete(firstKey);
      }
      if (!this._silCanvas) {
        this._silCanvas = document.createElement('canvas');
        this._silCtx = this._silCanvas.getContext('2d');
      }
      const silC = this._silCanvas;
      const silCtx = this._silCtx;
      if (silC.width < sw || silC.height < sh) {
        silC.width = Math.max(silC.width, sw);
        silC.height = Math.max(silC.height, sh);
      }
      silCtx.clearRect(0, 0, sw, sh);
      silCtx.globalCompositeOperation = 'source-over';
      silCtx.imageSmoothingEnabled = false;
      silCtx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      silCtx.globalCompositeOperation = 'source-in';
      silCtx.fillStyle = outlineColor;
      silCtx.fillRect(0, 0, sw, sh);
      silCtx.globalCompositeOperation = 'source-over';

      const out = document.createElement('canvas');
      out.width = sw + 2;
      out.height = sh + 2;
      const octx = out.getContext('2d');
      octx.imageSmoothingEnabled = false;
      // Crisp 1-native-pixel silhouette rim (left, right, top) — zero ctx.filter overhead!
      octx.drawImage(silC, 0, 0, sw, sh, 0, 1, sw, sh);
      octx.drawImage(silC, 0, 0, sw, sh, 2, 1, sw, sh);
      octx.drawImage(silC, 0, 0, sw, sh, 1, 0, sw, sh);
      octx.drawImage(img, sx, sy, sw, sh, 1, 1, sw, sh);
      this._outlineCache.set(cacheKey, out);
      return out;
    }

    _getWhiteFlashCell(img, sx, sy, sw, sh) {
      if (!this._flashCanvas) {
        this._flashCanvas = document.createElement('canvas');
        this._flashCtx = this._flashCanvas.getContext('2d');
      }
      const fc = this._flashCanvas;
      const fctx = this._flashCtx;
      if (fc.width < sw || fc.height < sh) {
        fc.width = Math.max(fc.width, sw);
        fc.height = Math.max(fc.height, sh);
      }
      fctx.clearRect(0, 0, sw, sh);
      fctx.globalCompositeOperation = 'source-over';
      fctx.imageSmoothingEnabled = false;
      fctx.drawImage(img, sx, sy, sw, sh, 0, 0, sw, sh);
      fctx.globalCompositeOperation = 'source-in';
      fctx.fillStyle = '#ffffff';
      fctx.fillRect(0, 0, sw, sh);
      fctx.globalCompositeOperation = 'source-over';
      return fc;
    }

    initKit() {
      if (!this.kit && globalThis.DuelystH5 && globalThis.DuelystH5Manifest) {
        this.kit = globalThis.DuelystH5.create({
          baseURL: './assets/duelyst/',
          manifest: globalThis.DuelystH5Manifest
        });
      }
      return this.kit;
    }

    async load(onProgress) {
      this.manifest = window.MT.UNIT_MANIFEST;
      const criticalTasks = [];
      const deferredTasks = [];

      // 1. Legacy UNIT_MANIFEST horizontal strips (idle first, combat actions deferred)
      if (this.manifest && this.manifest.units) {
        for (const [id, info] of Object.entries(this.manifest.units)) {
          const keys = [
            ['idle', info.image, true],
            ['selected', info.selectedImage, false],
            ['still', info.still, false],
            ['attack', info.attack && info.attack.image, false],
            ['hit', info.hit && info.hit.image, false]
          ];
          for (const [anim, file, isCritical] of keys) {
            if (!file) continue;
            const task = () => this.loadImage(`${id}:${anim}`, `./assets/units/${file}`).catch(() => {});
            (isCritical ? criticalTasks : deferredTasks).push(task);
          }
        }
      }

      // Duelyst clips are requested by the scene that uses them. Boot only
      // needs the manifest and the guests picked by TitleRainFX.
      this.initKit();

      const total = criticalTasks.length;
      let done = 0;
      if (onProgress) onProgress(0, total);

      await Promise.all(criticalTasks.map((fn) => fn().finally(() => {
        done++;
        if (onProgress) onProgress(done, total);
      })));

      this.ready = true;

      // Legacy strips only. Duelyst combat warms the actual units on deployment.
      if (deferredTasks.length > 0) {
        setTimeout(() => {
          let idx = 0;
          const runBatch = () => {
            // Delay only speculative work. Critical sprites have already loaded.
            if (window.MT.perf?.visualBlocked?.()) {
              visualFrame(runBatch);
              return;
            }
            const slice = deferredTasks.slice(idx, idx + 4);
            if (!slice.length) return;
            idx += 4;
            Promise.all(slice.map((fn) => fn())).then(() => {
              if (idx < deferredTasks.length) setTimeout(runBatch, 60);
            });
          };
          runBatch();
        }, 350);
      }

      return this;
    }

    // Animated callers retry on their next frame. Static scenes can subscribe
    // to a cache miss without keeping an animation loop alive.
    getDuelystClip(unitId, anim = 'idle', onLoad) {
      const kit = this.initKit();
      if (!kit) return null;
      const action = anim === 'attack' ? 'attack' : 'idle';
      const clip = kit.unit(unitId, action) || kit.unit(unitId, 'idle');
      if (!clip) return null;
      const usedAction = kit.unit(unitId, action) ? action : 'idle';
      const key = `${unitId}:${usedAction}`;
      const img = this.duelystImages.get(key);
      if (!img) {
        let pending = this._pendingSheets.get(key);
        if (!pending) {
          pending = new Set();
          this._pendingSheets.set(key, pending);
          kit.image(clip).then(loaded => {
            this._pendingSheets.delete(key);
            this.duelystImages.set(key, loaded);
            if (pending.size) {
              const ready = this.getDuelystClip(unitId, anim);
              for (const fn of pending) fn(ready);
            }
          }, () => this._pendingSheets.delete(key));
        }
        if (onLoad) pending.add(onLoad);
        return null;
      }
      const idleClip = kit.unit(unitId, 'idle') || clip;
      return { kit, clip, idleClip, img, action: usedAction };
    }

    getAttackDurationSec(unitId) {
      const kit = this.initKit();
      const clip = kit && kit.unit(unitId, 'attack');
      if (clip) {
        // Play full 20-43 frame Duelyst attack animations at snappy combat tempo (~0.48s - 0.72s)
        const rawSec = kit.duration(clip) / 1000;
        return Math.max(0.46, Math.min(0.72, rawSec * 0.38));
      }
      return 0.44;
    }

    getAttackSpeedMult(unitId, targetDurSec) {
      const kit = this.initKit();
      const clip = kit && kit.unit(unitId, 'attack');
      if (clip && targetDurSec > 0) {
        const rawSec = kit.duration(clip) / 1000;
        return rawSec / targetDurSec;
      }
      return 1;
    }

    startDomCanvasTicker() {
      this.duelystImages.trim();
      if (this._domTickStarted || !this.domCanvases.length) return;
      this._domTickStarted = true;
      const gateKey = {};
      const tick = (now) => {
        if (window.MT.perf && !window.MT.perf.gate(gateKey, 'fx')) { visualFrame(tick); return; }
        const isLow = Boolean(window.MT.perf && window.MT.perf.low);
        let animate = false;
        for (let i = this.domCanvases.length - 1; i >= 0; i--) {
          const item = this.domCanvases[i];
          if (!item.canvas.isConnected) {
            this._domSizes?.unobserve(item.canvas);
            this.domCanvases.splice(i, 1);
            continue;
          }
          // In low-power mobile mode, paint the crisp first frame once and stop re-uploading textures for hand cards
          if (item.hidden == null && this._domSizes) item.hidden = item.canvas.offsetParent === null;
          if (item.hidden || window.MT.perf?.visualBlocked?.(item.canvas) || (isLow && item.staticDone)) continue;
          if (!this.duelystImages.has(item.key)) {
            if (!item.loading && !item.failed) this._loadDomSheet(item);
            continue;
          }
          const dc = this.getDuelystClip(item.unitId, item.anim);
          if (!dc) continue;
          const { kit, clip, img } = dc;
          const idleRate = (item.anim === 'idle' && window.MT.ANIM_CONFIG) ? window.MT.ANIM_CONFIG.idleRate : 1;
          const cell = kit.frame(clip, isLow ? 0 : (now - item.t0) * idleRate, { loop: true });
          if (!cell) continue;
          item.staticDone = isLow;
          if (!isLow) animate = true;
          // idle clips run at ~12fps: only redraw when the frame actually changes
          if (item.lastImg === img && item.lastSx === cell.sx && item.lastSy === cell.sy) continue;
          item.lastImg = isLow ? null : img;
          item.lastSx = cell.sx;
          item.lastSy = cell.sy;
          const ctx = item.ctx;
          const cw = item.canvas.width;
          const ch = item.canvas.height;
          ctx.clearRect(0, 0, cw, ch);
          ctx.imageSmoothingEnabled = false;
          // Imported enemy strips include transparent space for the attack arc.
          // Use one shared idle bound for all frames, so previews never drift.
          const box = clip.visibleBox;
          const iw = box?.w || cell.width, ih = box?.h || cell.height;
          const fitScale = Math.min((cw - 6) / iw, (ch - 6) / ih);
          const dw = Math.round(iw * fitScale);
          const dh = Math.round(ih * fitScale);
          ctx.drawImage(img, cell.sx + (box?.x || 0), cell.sy + (box?.y || 0), iw, ih, Math.round((cw - dw) / 2), Math.round(ch - dh - 2), dw, dh);
        }
        if (animate) visualFrame(tick);
        else this._domTickStarted = false;
      };
      visualFrame(tick);
    }

    loadImage(key, src) {
      return new Promise((resolve) => {
        const img = new Image();
        img.onload = () => {
          this.images.set(key, img);
          resolve();
        };
        img.onerror = () => resolve();
        img.src = src;
      });
    }

    getUnitMeta(unitId) {
      return this.manifest && this.manifest.units ? this.manifest.units[unitId] : null;
    }

    getFrameInfo(unitId, anim = 'idle') {
      const meta = this.getUnitMeta(unitId);
      if (!meta) return null;
      let img = this.images.get(`${unitId}:${anim}`);
      let frames = meta.frames || 1;
      let fps = 12;

      if (anim === 'attack' && meta.attack) {
        frames = meta.attack.frames;
        fps = 16;
      } else if (anim === 'hit' && meta.hit) {
        frames = meta.hit.frames;
        fps = 10;
      } else if (anim === 'still') {
        frames = 1;
      } else if (anim === 'selected') {
        frames = meta.frames || 1;
        fps = 13;
      } else {
        frames = meta.frames || 1;
        fps = Math.max(8, Math.round((frames / (meta.durationMs || 1000)) * 1000));
      }

      if (!img) {
        img = this.images.get(`${unitId}:idle`);
        frames = meta.frames || 1;
      }
      if (!img) return null;

      // Always derive exact per-frame width & height from the loaded PNG strip
      // (idle/selected/still = 100x112, attack/hit = 160x112)
      const frameW = Math.round(img.width / frames);
      const frameH = img.height;
      return { img, frames, frameW, frameH, fps };
    }

    // 站姿统一用全套待机帧的可见范围。原生裁切图集直接用帧高。
    _idleScale(clip, scale) {
      return scale * 1.18 * (clip.visibleBox ? Math.min(1, 80 / clip.visibleBox.h) : 1);
    }

    idleHeight(unitId, scale) {
      const clip = this.initKit()?.unit(unitId, 'idle');
      if (!clip) return (this.getFrameInfo(unitId, 'idle')?.frameH || 80) * scale * .89;
      // 脚底锚点内收 2 像素，头顶描边外扩 1 像素。
      return ((clip.visibleBox?.h || clip.height) - 1) * this._idleScale(clip, scale);
    }

    drawUnit(ctx, unitId, anim, timeSec, x, y, opts = {}) {
      // 1. Check Duelyst H5 Kit unit first (honors exact frame timing & original canvas-center anchorX/anchorY!)
      const dc = this.getDuelystClip(unitId, anim);
      if (dc) {
        const { kit, clip, idleClip, img, action } = dc;
        const {
          scale = 1.4,
          flipX = false,
          alpha = 1,
          outlineColor = null,
          loop = true,
          elapsedOverride = null,
          speedMult = 1,
          squashX = 1,
          squashY = 1,
          flashWhite = 0,
          tintColor = null
        } = opts;
        const rawSec = elapsedOverride !== null ? elapsedOverride : timeSec;
        const idleRate = (anim === 'idle' && elapsedOverride === null && window.MT.ANIM_CONFIG) ? window.MT.ANIM_CONFIG.idleRate : 1;
        const tMs = Math.max(0, rawSec * 1000 * speedMult * idleRate);
        const totalMs = kit.duration(clip) || 1;
        const safeMs = (!loop && tMs >= totalMs) ? Math.max(0, totalMs - 1) : tMs;
        const cell = kit.frame(clip, safeMs, { loop });
        if (!cell) return;

        // Normalize Duelyst kit unit scale relative to legacy ~80px tall units
        const bounds = idleClip.visibleBox;
        const kitScale = this._idleScale(idleClip, scale);
        // Invariant foot-to-center offset derived from idle clip so idle <-> attack never jumps vertically!
        const idleBottom = bounds ? bounds.y + bounds.h : idleClip.height;
        const idleFootFromAnchorY = (idleBottom - idleClip.anchorY) - 2;

        ctx.save();
        ctx.imageSmoothingEnabled = false;
        ctx.globalAlpha = alpha;
        ctx.translate(Math.round(x), Math.round(y));
        ctx.scale(squashX, squashY);
        ctx.translate(0, Math.round(-idleFootFromAnchorY * kitScale));
        ctx.scale(flipX ? -kitScale : kitScale, kitScale);

        if (tintColor) {
          const sil = this._getOutlinedCell(`tint:${unitId}:${action}:${cell.index}:${tintColor}`, img, cell.sx, cell.sy, cell.width, cell.height, tintColor);
          ctx.drawImage(sil, -clip.anchorX - 1, -clip.anchorY - 1);
        } else if (outlineColor) {
          const outlined = this._getOutlinedCell(`d:${unitId}:${action}:${cell.index}:${outlineColor}`, img, cell.sx, cell.sy, cell.width, cell.height, outlineColor);
          ctx.drawImage(outlined, -clip.anchorX - 1, -clip.anchorY - 1);
        } else {
          ctx.drawImage(img, cell.sx, cell.sy, cell.width, cell.height, -clip.anchorX, -clip.anchorY, cell.width, cell.height);
        }

        if (flashWhite > 0.02) {
          const fc = this._getWhiteFlashCell(img, cell.sx, cell.sy, cell.width, cell.height);
          ctx.globalAlpha = Math.min(1, alpha * flashWhite);
          ctx.drawImage(fc, 0, 0, cell.width, cell.height, -clip.anchorX, -clip.anchorY, cell.width, cell.height);
        }
        ctx.restore();
        return;
      }

      // 2. Legacy UNIT_MANIFEST horizontal strip fallback
      const info = this.getFrameInfo(unitId, anim);
      if (!info) return;
      const {
        scale = 1.4,
        flipX = false,
        alpha = 1,
        outlineColor = null,
        loop = true,
        elapsedOverride = null,
        squashX = 1,
        squashY = 1,
        flashWhite = 0
      } = opts;

      const t = elapsedOverride !== null ? elapsedOverride : timeSec;
      let frameIdx = Math.floor(t * info.fps);
      if (loop) {
        frameIdx = ((frameIdx % info.frames) + info.frames) % info.frames;
      } else {
        frameIdx = Math.min(info.frames - 1, Math.max(0, frameIdx));
      }

      const sx = frameIdx * info.frameW;
      const dw = Math.round(info.frameW * scale * squashX);
      const dh = Math.round(info.frameH * scale * squashY);

      ctx.save();
      ctx.imageSmoothingEnabled = false;
      ctx.globalAlpha = alpha;
      ctx.translate(Math.round(x), Math.round(y));
      if (flipX) ctx.scale(-1, 1);

      const footOffset = Math.round(dh * 0.11);
      if (outlineColor) {
        const outlined = this._getOutlinedCell(`l:${unitId}:${anim}:${frameIdx}:${outlineColor}`, info.img, sx, 0, info.frameW, info.frameH, outlineColor);
        const padX = Math.round(scale * squashX);
        const padY = Math.round(scale * squashY);
        ctx.drawImage(
          outlined,
          0, 0, outlined.width, outlined.height,
          -Math.round(dw / 2) - padX, -dh + footOffset - padY, dw + padX * 2, dh + padY * 2
        );
      } else {
        ctx.drawImage(
          info.img,
          sx, 0, info.frameW, info.frameH,
          -Math.round(dw / 2), -dh + footOffset, dw, dh
        );
      }

      if (flashWhite > 0.02) {
        const fc = this._getWhiteFlashCell(info.img, sx, 0, info.frameW, info.frameH);
        ctx.globalAlpha = Math.min(1, alpha * flashWhite);
        ctx.drawImage(fc, 0, 0, info.frameW, info.frameH, -Math.round(dw / 2), -dh + footOffset, dw, dh);
      }
      ctx.restore();
    }

    _loadDomSheet(item, attempt = 0) {
      const { unitId, anim, key, canvas } = item;
      item.loading = true;
      const clip = this.kit.unit(unitId, anim === 'attack' ? 'attack' : 'idle') || this.kit.unit(unitId, 'idle');
      this.kit.image(clip).then(img => {
        item.loading = false;
        this.duelystImages.set(key, img);
        this.startDomCanvasTicker();
      }, () => {
        if (attempt < 2 && canvas.isConnected) {
          setTimeout(() => {
            if (canvas.isConnected) this._loadDomSheet(item, attempt + 1);
            else { item.loading = false; this.startDomCanvasTicker(); }
          }, 500 * (attempt + 1));
        } else {
          // Only a fresh appearance may restart the bounded retry sequence.
          item.loading = false;
          item.failed = true;
          this.startDomCanvasTicker();
        }
      });
    }

    createDomSprite(unitId, anim = 'idle', size = 72) {
      // 1. Duelyst H5 Kit animated DOM canvas preview
      const kit = this.initKit();
      if (kit && kit.unit(unitId, 'idle')) {
        const wrap = document.createElement('div');
        wrap.className = 'duelyst-dom-sprite duelyst-kit-dom';
        const cw = Math.round(size * 1.15);
        const ch = Math.round(size * 1.12);
        wrap.style.width = `${cw}px`;
        wrap.style.height = `${ch}px`;
        const canvas = document.createElement('canvas');
        canvas.width = cw;
        canvas.height = ch;
        canvas.style.width = `${cw}px`;
        canvas.style.height = `${ch}px`;
        canvas.style.imageRendering = 'pixelated';
        wrap.appendChild(canvas);
        const action = anim === 'attack' && kit.unit(unitId, 'attack') ? 'attack' : 'idle';
        const key = unitId + ':' + action;
        const item = { canvas, ctx: canvas.getContext('2d'), unitId, anim, key, t0: performance.now() };
        this.domCanvases.push(item);
        this._domSizes?.observe(canvas);
        // Late sprites after a slow preload should wake exactly once on decode.
        if (!this.duelystImages.has(key)) this._loadDomSheet(item);
        else this.startDomCanvasTicker();
        return wrap;
      }

      // 2. Legacy UNIT_MANIFEST CSS strip preview
      const info = this.getFrameInfo(unitId, anim);
      const wrap = document.createElement('div');
      wrap.className = 'duelyst-dom-sprite';
      const h = Math.round(size * 1.12);
      const frameDisplayW = info ? Math.round(h * (info.frameW / info.frameH)) : size;
      wrap.style.width = `${frameDisplayW}px`;
      wrap.style.height = `${h}px`;
      if (!info) return wrap;

      const strip = document.createElement('div');
      strip.className = 'duelyst-dom-strip';
      strip.style.width = `${info.frames * frameDisplayW}px`;
      strip.style.height = `${h}px`;
      strip.style.backgroundImage = `url("${info.img.src}")`;
      strip.style.backgroundSize = '100% 100%';
      if (info.frames > 1) {
        const dur = (info.frames / info.fps).toFixed(2);
        strip.style.animation = `duelyst-strip-play ${dur}s steps(${info.frames}, end) infinite`;
      }
      wrap.appendChild(strip);
      return wrap;
    }
  }

  window.MT.sprites = new SpriteLibrary();
})();
