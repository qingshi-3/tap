// PixelFX transitions: transparent 320×180 frames baked by tools/transition-demo.
// The same timeline and drawing functions drive the offline preview and the game.
(function () {
  'use strict';
  const MT = window.MT = window.MT || {};
  const clips = {
    iris:   { sheet: 'iris',         ms: 600, count: 20, mid: 10 },
    sortie: { sheet: 'slash-wipe',   ms: 550, count: 20, mid: 8 },
    shop:   { sheet: 'diamond-wipe', ms: 450, count: 16, mid: 7 },
    battle: { sheet: 'slash-wipe',   ms: 400, count: 20, mid: 8 },
    boss:   { sheet: 'slash-wipe',   ms: 900, count: 20, mid: 8 }
  };
  const clamp = n => Math.min(1, Math.max(0, n));

  function frameIndex(kind, t) {
    const { count } = clips[kind];
    // Hold the first opaque slash frame for the chapter card.
    const u = kind !== 'boss' ? t : t < .24 ? t / .24 * .4 : t < .65 ? .4 : .4 + (t - .65) / .35 * .6;
    return Math.min(count - 1, Math.floor(u * count));
  }

  // Some idle strips have large crests, raised weapons or particles above the face.
  // Offset the portrait in logical pixels, without sampling the canvas at runtime.
  const headroom = {
    b_manaman: -86, b_protector: 34, b_skyfall: -86, b_decepticle: -56, b_wolfpunch: -42,
    b_antiswarm: -44, b_taskmaster: -44, b_boreal: -22, b_shinkage: -20,
    b_vampire: 36, b_gol: 38, b_unhallowed: 34, b_umbra: 24, b_invader: 24
  };

  function drawBoss(c, t, boss) {
    const entry = 1 - (1 - clamp((t - .18) / .16)) ** 3;
    const fade = 1 - clamp((t - .65) / .09);
    if (!entry || !fade) return;
    c.save();
    c.scale(c.canvas.width / 1280, c.canvas.height / 720);
    c.globalAlpha = entry * fade;
    const spread = 136 * entry * fade;
    c.beginPath();
    c.moveTo(0, 420 - spread); c.lineTo(1280, 300 - spread);
    c.lineTo(1280, 300 + spread); c.lineTo(0, 420 + spread); c.clip();
    const bg = c.createLinearGradient(0, 400, 1280, 280);
    ['#100e19','#381522','#711f2b','#a34029','#170f1b'].forEach((s,i) => bg.addColorStop(i/4,s));
    c.fillStyle = bg; c.fillRect(0, 0, 1280, 720);
    for (let j = 0; j < 42; j++) {
      c.fillStyle = j % 3 ? '#ffd98a27' : '#240f2280';
      const x = (j * 277 + Math.floor(t * 150) * 4) % 1640 - 360;
      const y = 225 + j * 63 % 260 - x * .094;
      c.fillRect(x, Math.floor(y/4)*4, 16 + j*43 % 290, j%7 === 0 ? 6 : 2);
    }
    const cell = boss.frame?.(t);
    if (cell) {
      // Fit each enemy's own idle strip; keep wide silhouettes clear of the name.
      const k = Math.min(548 / cell.width, 482 / cell.height);
      const w = Math.round(cell.width*k), h = Math.round(cell.height*k);
      c.save();
      c.translate(Math.round(1155 - entry*185 - t*60 + w/2), Math.round(Math.max(165, 345 - h/2) + (headroom[boss.id] || 0)));
      c.scale(-1,1);
      c.drawImage(boss.img, cell.sx, cell.sy, cell.width, cell.height, 0, 0, w, h);
      c.restore();
    }
    c.fillStyle = '#150b16'; c.globalAlpha *= .24;
    c.fillRect(0,0,1280,720); c.globalAlpha = entry*fade;
    for (const side of [-1,1]) {
      c.beginPath(); c.moveTo(0,420 + side*(spread-3)); c.lineTo(1280,300 + side*(spread-3));
      c.lineWidth = 4; c.strokeStyle = '#f1b96e'; c.stroke();
    }
    const left = (cell ? 282 : 470) - (1-entry)*160 + Math.round(t*24);
    c.font = '36px FusionPixel, monospace'; c.fillStyle = '#ffce83';
    c.fillText(boss.chapter, left+3, 333);
    c.font = '84px FusionPixel, monospace'; c.fillStyle = '#200e1a';
    c.fillText(boss.name, left+5, 435, 365);
    c.fillStyle = '#fff3d5'; c.fillText(boss.name, left, 428, 365);
    c.restore();
  }

  function draw(c, image, i, t, boss) {
    c.drawImage(image, i%4*320, Math.floor(i/4)*180, 320,180, 0,0,c.canvas.width,c.canvas.height);
    if (boss) drawBoss(c, t, boss);
  }

  class SceneTransition {
    constructor(canvas) {
      this.canvas = canvas;
      this.motion = window.matchMedia?.('(prefers-reduced-motion: reduce)');
      this.active = false;
    }

    // Keep just the next scene's atlas. No fetch, decoding or clock on the critical click path.
    warm(kind) {
      const sheet = clips[kind].sheet;
      if (this.motion?.matches || this.next?.sheet === sheet) return;
      const img = new Image();
      const slot = this.next = { sheet, img, ready: false };
      img.decoding = 'async';
      img.onload = () => {
        if (img.naturalWidth !== 1280 || img.naturalHeight !== clips[kind].count / 4 * 180) return;
        if (img.decode) img.decode().then(() => { slot.ready = true; }).catch(() => {});
        else slot.ready = true;
      };
      img.src = './assets/vfx/transitions/' + sheet + '.webp';
    }

    play(kind, enter, encounter) {
      if (this.active) return;
      const { sheet, ms, mid } = clips[kind];
      const canvas = this.canvas, slot = this.next;
      // No atlas needs to be held for the duration of a fight.
      this.next = null;
      if (this.motion?.matches || document.hidden || MT.perf?.visualBlocked?.() || !slot?.ready || slot.sheet !== sheet) return enter();
      const c = canvas.getContext('2d');
      if (!c) return enter();
      const low = MT.perf?.low;
      const scale = encounter && !low ? 2 : 1;
      if (canvas.width !== 320*scale) { canvas.width = 320*scale; canvas.height = 180*scale; }
      c.imageSmoothingEnabled = false;
      let boss;
      if (encounter) {
        const chapter = '一二三四五六七八'[encounter.wave-1] || encounter.wave;
        boss = {
          id: encounter.id, name: encounter.name, chapter: encounter.kingNumber ? '十王连战 · '+encounter.kingNumber+'/10' : '第' + chapter + '章 · 首领'
        };
        const attach = unit => {
          boss.img = unit.img;
          boss.frame = t => unit.kit.frame(unit.clip, low ? 0 : t*900, { loop: true });
        };
        const unit = MT.sprites.getDuelystClip(encounter.unitId, 'idle', attach);
        if (unit) attach(unit);
        document.getElementById('transition-chapter').textContent = boss.chapter;
        document.getElementById('transition-boss-name').textContent = boss.name;
      }
      this.active = true;
      MT.perf?.beginTransition?.();
      canvas.dataset.kind = kind;
      if (!boss) {
        document.getElementById('transition-chapter').textContent = '';
        document.getElementById('transition-boss-name').textContent = '';
      }
      canvas.classList.add('playing');
      let raf, timeout, swapped = false, previous = -1, lastPaint = -Infinity;
      let start = performance.now(), coveredAt = null, done = false;
      const commit = () => {
        if (swapped) return;
        swapped = true;
        enter();
      };
      const finish = () => {
        if (done) return;
        done = true;
        MT.perf?.endTransition?.();
        cancelAnimationFrame(raf);
        clearTimeout(timeout);
        document.removeEventListener('visibilitychange', visibility);
        window.removeEventListener('pagehide', finish);
        window.removeEventListener('keydown', block, true);
        window.removeEventListener('click', block, true);
        canvas.classList.remove('playing');
        c.clearRect(0,0,canvas.width,canvas.height);
        this.active = false;
        commit();
      };
      const visibility = () => { if (document.hidden) finish(); };
      const block = e => { e.preventDefault(); e.stopImmediatePropagation(); };
      const tick = now => {
        if (done) return;
        if (MT.perf?.visualBlocked?.()) return finish();
        // Present an opaque frame before building the next scene. On a slow first
        // layout, spend the missed time under cover instead of skipping the reveal.
        if (coveredAt !== null) {
          if (!swapped) {
            try { commit(); } catch (err) { finish(); throw err; }
            if (!done) raf = requestAnimationFrame(tick);
            return;
          }
          start += Math.min(120, Math.max(0, now - coveredAt - 32));
          coveredAt = null;
        }
        const t = clamp((now - start) / ms);
        if (t >= 1 || this.motion?.matches) return finish();
        let i = frameIndex(kind,t);
        // Force the opaque frame even when a slow WebView missed the intended swap.
        const cut = !swapped && i >= mid;
        if (cut) i = mid;
        // The atlas already limits cadence. A second 39 ms gate used to drop
        // more than half of the mobile wipe. Throttle only the live boss portrait.
        if (cut || i !== previous || (boss && i === mid && now - lastPaint >= 31)) {
          previous = i; lastPaint = now;
          try {
            c.clearRect(0,0,canvas.width,canvas.height);
            draw(c,slot.img,i,t,boss);
          } catch (err) {
            console.warn('转场绘制失败，直接切换场景', err);
            return finish();
          }
          if (cut) coveredAt = now;
        }
        raf = requestAnimationFrame(tick);
      };
      window.addEventListener('keydown', block, true);
      window.addEventListener('click', block, true);
      document.addEventListener('visibilitychange', visibility);
      window.addEventListener('pagehide', finish);
      timeout = setTimeout(finish, ms + 180);
      raf = requestAnimationFrame(tick);
    }
  }
  MT.SceneTransition = SceneTransition;
  MT.sceneFx = { clips, frameIndex, draw };
})();
