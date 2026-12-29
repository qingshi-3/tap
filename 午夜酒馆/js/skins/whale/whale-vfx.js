/**
 * Authentic Dual-Buffer PixelFX Ocean & Charging Whale VFX Engine
 * Built directly on the local `pixelfx` library (`color` hard-step pixel ramp + `light` additive bloom glow!)
 * for Lucia Skin · Big Fat Whale-Girl V2
 *
 * Combines real local pixelfx modules:
 * - `water/wave-crash` (curling barrel wave with glowing white lip, internal streamlines, foaming crash & lace)
 * - `water/splash`     (sculpted pixel water crown, glinting droplets, rebound jet & concentric ripples)
 * - `water/whirlpool`  (swirling deep-sea foam spiral vortex with lit far rim)
 * - `water/geyser`     (churning white-cyan water column blasting skyward)
 * - `impacts/crit-hit` (recolored WATER/ICE white-hot starburst + fracturing pixel ring + flying arcs)
 * Plus bespoke dual-buffer PixelFX shaders:
 * - Pixel-art quantized whales rasterized straight into `frame.color` + luminous specular rune bloom into `frame.light`!
 * - Pressurized glassy pixel-art slipstream ribbon (`noise2` streamlines + `WHITE` specular edge + `p.glowLine`)!
 * - Full-stage charging giant whale barrel bow-wave (`WATER` 8-step ramp + `billow` foam + `Drops` + `Ripples` + `sparkle`)!
 */
import {
  createFrame, clearFrame, createFx, composite, painterFor,
  Particles, Lights, P, Rng, fit, sparkle, clamp, smooth, ease, noise, noise2, TAU, WHITE, hex, rgb,
} from './pixelfx/core/index.js';
import { WATER, Drops, Ripples, Mist, billow } from './pixelfx/fx/water/_lib.js';
import * as waveCrashFx from './pixelfx/fx/water/wave-crash.js';
import * as splashFx    from './pixelfx/fx/water/splash.js';
import * as whirlpoolFx from './pixelfx/fx/water/whirlpool.js';
import * as geyserFx    from './pixelfx/fx/water/geyser.js';
import * as critHitFx   from './pixelfx/fx/impacts/crit-hit.js';

const lerp = (a, b, t) => a + (b - a) * t;

const C_WATER = fit(WATER, 8);
const CRIT_ICE_PAL = ['#0c2758', '#1b66b8', '#38bdf8', '#8ce8ff', '#dcf9ff', '#ffffff'];
const AQUA_STARS = [hex('#ffffff'), hex('#e6ffff'), hex('#86d3f5'), hex('#45a9e3'), hex('#fde68a')];
const EAT_STARS  = [hex('#ffffff'), hex('#fff4c4'), hex('#fde047'), hex('#9ef4ff'), hex('#fbcfe8')];

/** Convert an HTMLImageElement whale sprite into a crisp downsampled pixel-art RGBA buffer once */
function buildPixelSpriteCache(img, targetW) {
  if (!img || !img.complete || img.naturalWidth === 0) return null;
  const aspect = img.naturalHeight / img.naturalWidth;
  const w = Math.max(12, Math.round(targetW));
  const h = Math.max(10, Math.round(targetW * aspect));
  const cv = document.createElement('canvas');
  cv.width = w;
  cv.height = h;
  const c = cv.getContext('2d');
  c.imageSmoothingEnabled = true;
  c.imageSmoothingQuality = 'high';
  c.drawImage(img, 0, 0, w, h);
  const raw = c.getImageData(0, 0, w, h).data;

  // Hard-threshold alpha & snap subtle color posterization for razor-sharp pixel-art look + tag specular highlight pixels!
  const rgba = new Uint8ClampedArray(w * h * 4);
  const hiMask = new Uint8Array(w * h); // 1 = bright cyan/white rune or specular highlight -> writes to frame.light!
  for (let i = 0; i < w * h; i++) {
    const a = raw[i * 4 + 3];
    if (a < 115) continue;
    // Crisp slight pixel-art color quantization (16-level steps keeps rich shading while feeling authentic pixel art!)
    const r = Math.min(255, Math.round(raw[i * 4]     / 14) * 14);
    const g = Math.min(255, Math.round(raw[i * 4 + 1] / 14) * 14);
    const b = Math.min(255, Math.round(raw[i * 4 + 2] / 14) * 14);
    rgba[i * 4]     = r;
    rgba[i * 4 + 1] = g;
    rgba[i * 4 + 2] = b;
    rgba[i * 4 + 3] = 255;

    // Identify glowing runes, bright belly highlights & specular cyan edges for additive `light` bloom!
    const lum = r * 0.299 + g * 0.587 + b * 0.114;
    const isGlowingRune = (b >= 180 && g >= 165 && (b - r) >= 25) || lum >= 210;
    if (isGlowingRune) hiMask[i] = lum >= 225 ? 2 : 1;
  }

  // Add crisp 1px deep-sapphire pixel outline around opaque silhouette for ultra-refined pixel-art pop!
  const out = new Uint8ClampedArray(rgba);
  for (let y = 0; y < h; y++) {
    for (let x = 0; x < w; x++) {
      const idx = y * w + x;
      if (rgba[idx * 4 + 3] > 0) continue;
      let adj = false;
      if (x > 0 && rgba[(idx - 1) * 4 + 3] > 0) adj = true;
      else if (x < w - 1 && rgba[(idx + 1) * 4 + 3] > 0) adj = true;
      else if (y > 0 && rgba[(idx - w) * 4 + 3] > 0) adj = true;
      else if (y < h - 1 && rgba[(idx + w) * 4 + 3] > 0) adj = true;
      if (adj) {
        out[idx * 4]     = 10;
        out[idx * 4 + 1] = 22;
        out[idx * 4 + 2] = 48;
        out[idx * 4 + 3] = 235;
      }
    }
  }
  // Pack into pixelfx native 0x00BBGGRR Uint32 array for zero-overhead crisp pixel blitting!
  const packed = new Uint32Array(w * h);
  const alphaMask = new Uint8Array(w * h);
  for (let i = 0; i < w * h; i++) {
    const a = out[i * 4 + 3];
    if (a > 0) {
      packed[i] = rgb(out[i * 4], out[i * 4 + 1], out[i * 4 + 2]);
      alphaMask[i] = a;
    }
  }
  return { w, h, packed, alphaMask, hiMask };
}

/** Add luminous RGB light directly into pixelfx's packed Uint32 `frame.light` buffer */
function addLightPixel(lightBuf, idx, dr, dg, db) {
  const cur = lightBuf[idx];
  const r = Math.min(255, (cur & 255) + dr);
  const g = Math.min(255, ((cur >>> 8) & 255) + dg);
  const b = Math.min(255, ((cur >>> 16) & 255) + db);
  lightBuf[idx] = r | (g << 8) | (b << 16);
}

/**
 * Rasterize a cached pixel-art whale sprite directly into pixelfx dual-buffer (`frame.color` + `frame.light`)!
 * Uses native pixelfx Uint32 packed color & additive light buffers for razor-sharp pixel art + luminous glow!
 */
function blitPixelWhale(frame, p, spr, cx, cy, rot = 0, scale = 1, opts = {}) {
  if (!spr) return;
  const { alpha = 1, ghost = false, whiteFlash = 0, glowStrength = 0.35 } = opts;
  if (alpha <= 0.03) return;

  const { w, h, packed, alphaMask, hiMask } = spr;
  const cos = Math.cos(-rot), sin = Math.sin(-rot);
  const invS = 1 / Math.max(0.1, scale);
  const hw = w * 0.5, hh = h * 0.5;
  const rad = Math.hypot(hw, hh) * scale + 2;

  const x0 = Math.max(0, Math.floor(cx - rad));
  const x1 = Math.min(frame.w - 1, Math.ceil(cx + rad));
  const y0 = Math.max(0, Math.floor(cy - rad));
  const y1 = Math.min(frame.h - 1, Math.ceil(cy + rad));

  const lightBuf = frame.light;
  const fw = frame.w;

  for (let py = y0; py <= y1; py++) {
    const dy = (py + 0.5 - cy) * invS;
    for (let px = x0; px <= x1; px++) {
      const dx = (px + 0.5 - cx) * invS;
      const sx = Math.floor(dx * cos - dy * sin + hw);
      const sy = Math.floor(dx * sin + dy * cos + hh);
      if (sx < 0 || sx >= w || sy < 0 || sy >= h) continue;
      const si = sy * w + sx;
      const sa = alphaMask[si];
      if (sa === 0) continue;

      const idx = py * fw + px;

      if (ghost) {
        // Shimmering cyan-aqua pixel spirit afterimage directly in additive `frame.light`!
        const gA = alpha * 0.58;
        addLightPixel(lightBuf, idx, Math.round(48 * gA), Math.round(185 * gA), Math.round(255 * gA));
        continue;
      }

      let col = packed[si];
      if (whiteFlash > 0.02) {
        const r = Math.round(lerp(col & 255, 255, whiteFlash));
        const g = Math.round(lerp((col >>> 8) & 255, 255, whiteFlash));
        const b = Math.round(lerp((col >>> 16) & 255, 255, whiteFlash));
        col = rgb(r, g, b);
      }

      const oa = (sa / 255) * alpha;
      if (oa >= 0.96) p.px(px, py, col);
      else p.blend(px, py, col, oa);

      // Luminous pixel specular highlight & rune glow (`高光`) directly into additive `frame.light`!
      const hi = hiMask[si];
      if (hi > 0) {
        const k = (hi === 2 ? 0.55 : 0.30) * glowStrength * alpha;
        const r = col & 255, g = (col >>> 8) & 255, b = (col >>> 16) & 255;
        addLightPixel(lightBuf, idx, Math.round(r * k * 0.85), Math.round(g * k * 1.1), Math.round(b * k * 1.35));
      }
    }
  }

  // Soft radiant cyan-aqua rim halo around the glowing pixel whale
  if (!ghost && glowStrength > 0.05) {
    p.glow(cx, cy, Math.max(w, h) * scale * 0.50, C_WATER[4], 0.28 * glowStrength * alpha);
  }
}

/** Crisp 4-point pixelfx jewel starlight with soft additive glow (matching tavern hero-vfx!) */
function drawCrispStar(p, x, y, r, col, alpha) {
  if (alpha <= 0.03 || r < 1) return;
  const cx = Math.round(x), cy = Math.round(y);
  const ir = Math.max(1, Math.round(r));
  for (let d = 1; d <= ir; d++) {
    const k = alpha * (1 - d / (ir + 1.2));
    const c = d <= Math.ceil(ir * 0.35) ? WHITE : col;
    p.blend(cx - d, cy, c, k);
    p.blend(cx + d, cy, c, k);
    p.blend(cx, cy - d, c, k);
    p.blend(cx, cy + d, c, k);
  }
  if (ir >= 5) {
    const diag = Math.floor(ir * 0.34);
    for (let d = 1; d <= diag; d++) {
      const k = alpha * 0.55 * (1 - d / (diag + 1));
      p.blend(cx - d, cy - d, col, k);
      p.blend(cx + d, cy - d, col, k);
      p.blend(cx - d, cy + d, col, k);
      p.blend(cx + d, cy + d, col, k);
    }
  }
  p.blend(cx, cy, WHITE, Math.min(1, alpha * 1.1));
  if (ir >= 3) p.glow(cx, cy, ir * 1.35, col, 0.20 * alpha);
}

/**
 * Pressurized pixel-art glassy water slipstream ribbon trailing behind charging/leaping whales!
 * Built with real pixelfx aesthetics: hard 8-step WATER ramp, noise2 internal current streamlines,
 * razor-sharp WHITE top specular highlight, darker sapphire underside, and p.glowLine bloom!
 */
function drawPixelWaterRibbon(p, pts, baseHalfW, alpha, time, seed = 7) {
  if (!pts || pts.length < 3 || alpha <= 0.03) return;
  const n = pts.length;
  const cells = new Map();

  for (let i = 1; i < n; i++) {
    const a = pts[i - 1], b = pts[i];
    const dx = b.x - a.x, dy = b.y - a.y;
    const segLen = Math.hypot(dx, dy);
    if (segLen < 0.3) continue;
    const steps = Math.max(1, Math.ceil(segLen * 1.4));
    const nx = -dy / segLen, ny = dx / segLen;

    for (let s = 0; s <= steps; s++) {
      const f = (i - 1 + s / steps) / (n - 1); // 0 = tail tip, 1 = whale body
      const px = lerp(a.x, b.x, s / steps);
      const py = lerp(a.y, b.y, s / steps);
      const env = Math.sin(Math.pow(f, 0.65) * Math.PI * 0.90);
      const w = baseHalfW * env;
      if (w < 0.6) continue;

      const qSteps = Math.max(2, Math.ceil(w * 2.4));
      for (let qi = 0; qi <= qSteps; qi++) {
        const q = qi / qSteps; // 0 = upper lit rim, 1 = lower shadowed belly
        const off = (q - 0.5) * 2 * w;
        const X = Math.floor(px + nx * off);
        const Y = Math.floor(py + ny * off);
        const key = (Y + 1024) * 2048 + X + 1024;

        // Hard-step pixelfx WATER ramp + internal flowing current streamlines!
        const streak = noise2(X * 0.14 - time * 14, Y * 0.45, seed);
        let ci;
        if (q < 0.16 && f > 0.18) ci = 7; // Crisp WHITE upper specular edge!
        else if (q < 0.32 || (streak > 0.46 && q < 0.72)) ci = 6;
        else if (q < 0.52 || streak > 0.18) ci = 5;
        else if (q < 0.72) ci = 4;
        else if (q < 0.88) ci = 3;
        else ci = 1; // Deep sapphire lower edge!

        const cur = cells.get(key);
        if (!cur || ci > cur.ci) {
          cells.set(key, { x: X, y: Y, ci, f, a: alpha * (0.42 + 0.58 * env) });
        }
      }
    }
  }

  for (const c of cells.values()) {
    if (c.a >= 0.82) p.px(c.x, c.y, C_WATER[c.ci]);
    else if (c.f > 0.36) p.blend(c.x, c.y, C_WATER[c.ci], c.a);
    else p.dot(c.x, c.y, C_WATER[c.ci], c.a);
  }

  // Luminous cyan additive glow along the core of the stream
  for (let i = Math.max(1, Math.floor(n * 0.25)); i < n; i += 2) {
    const a = pts[i - 1], b = pts[i];
    const f = i / (n - 1);
    p.glowLine(a.x, a.y, b.x, b.y, Math.max(4, baseHalfW * 1.1), C_WATER[5], 0.14 * f * alpha);
  }
}

/**
 * Bespoke pixelfx Barrel Bow-Wave surging right ahead of the charging Big Whale!
 * Uses real column-by-column pixel barrel shading (noise2 streamlines, glowing WHITE crest curl,
 * deep barrel shadow with cyan light caught underneath, and tip sparkle glint)!
 */
function drawPixelChargingBowWave(p, x, groundY, alpha, time, seed = 11) {
  if (alpha <= 0.03) return;
  const crestX = x + 22;
  const maxH = 34;

  for (let dx = -44; dx <= 28; dx++) {
    const X = Math.floor(crestX + dx);
    const h = maxH * Math.exp(-((dx / (dx < 0 ? 28 : 11)) ** 2));
    if (h < 1.2) continue;
    const face = dx > 0;
    const near = Math.exp(-((dx / 7) ** 2));
    for (let Y = Math.floor(groundY - h); Y <= Math.floor(groundY); Y++) {
      const depth = Y - (groundY - h);
      const u = depth / Math.max(1, h);
      let c;
      if (depth < 1.3) c = near > 0.35 ? WHITE : C_WATER[6];
      else if (depth < 2.6 && near > 0.3) c = noise2(X * 0.5, Y * 0.5 + time * 10, seed) > -0.1 ? WHITE : C_WATER[6];
      else {
        const up = noise2((X * 0.85 - Y * 0.35) * 0.7, Y * 0.14 + time * 8, seed + 1);
        const win = near * (1 - u) * 1.65;
        const ci = up > 0.52 && u < 0.8 ? 6 : win > 0.78 ? 5 : win > 0.42 || up > 0.25 ? 4 : face ? 3 : u < 0.55 ? 2 : 1;
        c = C_WATER[ci];
      }
      p.dot(X, Y, c, alpha * 1.35);
    }
  }

  // Forward-curling white specular lip throwing off the bow wave!
  for (let s = 0; s <= 1; s += 0.04) {
    const lx = crestX + 2 + s * 16;
    const ly = (groundY - maxH) - 3.5 * s * (1 - s) + s * s * 16;
    const thick = (5.5 - 3.5 * s);
    for (let q = 0; q <= 1; q += 0.25) {
      const c = q < 0.25 ? WHITE : q < 0.55 ? C_WATER[6] : C_WATER[4];
      p.px(lx + (q - 0.5) * 1.5, ly + q * thick, c);
    }
  }
  p.glow(crestX + 10, groundY - maxH + 8, 18, C_WATER[5], 0.30 * alpha);
  sparkle(p, crestX + 17, groundY - maxH + 14, 5.5 * alpha, C_WATER[6], C_WATER[5], 0.45 * alpha);
}

export class WhaleVfxEngine {
  constructor(stageW = 1160, stageH = 290, whaleSprites = {}) {
    this.stageW = stageW;
    this.stageH = stageH;
    // Crisp 2x pixel-art dual buffer (580x145 upscaled with imageSmoothingEnabled=false to 1160x290!)
    this.pxW = Math.round(stageW / 2);
    this.pxH = Math.round(stageH / 2);
    this.frame = createFrame(this.pxW, this.pxH, 0, 0);
    this.off = document.createElement('canvas');
    this.off.width = this.pxW;
    this.off.height = this.pxH;
    this.offCtx = this.off.getContext('2d');
    this.imgData = this.offCtx.createImageData(this.pxW, this.pxH);

    this.rng = new Rng(42);
    this.ps = new Particles({ rng: this.rng, ground: () => this.pxH - 19, sparks: ['#ffffff', '#cdf1ff', '#86d3f5', '#fde68a'] });
    this.lights = new Lights();
    this.rings = new Ripples({ sy: 0.22 });
    this.mist = new Mist();
    this.drops = new Drops({
      sy: 0.22,
      g: 760,
      onLand: (d) => {
        this.rings.add(d.x, d.z, 0.8, 2.5 + d.s * 2.2, 0.32 + d.s * 0.1, { n: 1, k: 0.95, hot: 0.06 });
      },
    });

    this.whaleSprites = {};
    this.pixelWhales = {};
    this.setWhaleSprites(whaleSprites);

    this.whales = [];
    this.fxInstances = []; // Real local pixelfx effect instances (wave-crash, splash, whirlpool, geyser, crit-hit)
    this.wakes = [];
    this.puffs = [];
    this.streaks = [];
    this.sparkles = [];
    this.dimAlpha = 0;
    this.impactFrame = 0;
    this.time = 0;
  }

  setWhaleSprites(sprites) {
    this.whaleSprites = sprites || {};
    // Cache crisp pixel-art whales sized cleanly for the 580x145 pixelfx dual buffer!
    if (this.whaleSprites.whale_small) this.pixelWhales.small = buildPixelSpriteCache(this.whaleSprites.whale_small, 54);
    if (this.whaleSprites.whale_big)   this.pixelWhales.big   = buildPixelSpriteCache(this.whaleSprites.whale_big,   114);
    if (this.whaleSprites.whale_mega)  this.pixelWhales.mega  = buildPixelSpriteCache(this.whaleSprites.whale_mega,  112);
  }

  clear() {
    this.whales.length = 0;
    this.fxInstances.length = 0;
    this.wakes.length = 0;
    this.puffs.length = 0;
    this.streaks.length = 0;
    this.sparkles.length = 0;
    this.ps = new Particles({ rng: this.rng, ground: () => this.pxH - 19, sparks: ['#ffffff', '#cdf1ff', '#86d3f5', '#fde68a'] });
    this.lights = new Lights();
    this.rings = new Ripples({ sy: 0.22 });
    this.mist = new Mist();
    this.drops = new Drops({
      sy: 0.22, g: 760,
      onLand: (d) => this.rings.add(d.x, d.z, 0.8, 2.5 + d.s * 2.2, 0.32 + d.s * 0.1, { n: 1, k: 0.95, hot: 0.06 }),
    });
    this.dimAlpha = 0;
    this.impactFrame = 0;
  }

  /** Spawn a real local pixelfx effect instance positioned in pixel-buffer coords with optional pre-warm & layer */
  spawnPixelFx(mod, opts = {}, prewarmSec = 0, maxLife = null) {
    const inst = createFx(mod, opts);
    if (prewarmSec > 0) {
      const steps = Math.ceil(prewarmSec / (1 / 60));
      const dtStep = prewarmSec / steps;
      for (let i = 0; i < steps; i++) inst.update(dtStep);
    }
    this.fxInstances.push({ inst, age: 0, maxLife, stopping: false });
    return inst;
  }

  spawnStars(stageX, stageY, count, palette = AQUA_STARS, opts = {}) {
    const px = stageX / 2, py = stageY / 2;
    const sx = (opts.spreadX ?? 44) / 2, sy = (opts.spreadY ?? 40) / 2;
    const spdMax = opts.speed ?? 48;
    for (let i = 0; i < count; i++) {
      const a = Math.random() * TAU;
      const spd = (0.22 + Math.random() * 0.78) * spdMax;
      this.sparkles.push({
        x: px + (Math.random() - 0.5) * sx * 2,
        y: py + (Math.random() - 0.5) * sy * 2,
        vx: (opts.vx ?? 0) + Math.cos(a) * spd,
        vy: (opts.vy ?? -14) + Math.sin(a) * spd * 0.72,
        maxR: Math.random() < (opts.bigChance ?? 0.58) ? (6.0 + Math.random() * 6.0) : (2.8 + Math.random() * 3.2),
        phase: Math.random() * TAU,
        freq: 8 + Math.random() * 11,
        t: 0,
        dur: (opts.dur ?? 0.82) * (0.65 + Math.random() * 0.70),
        col: palette[Math.floor(Math.random() * palette.length)],
      });
    }
  }

  spawnFoamPuffs(px, py, count, opts = {}) {
    for (let i = 0; i < count; i++) {
      this.puffs.push({
        x: px + this.rng.range(-(opts.sx ?? 12), opts.sx ?? 12),
        y: py - this.rng.range(1, opts.sy ?? 10),
        vx: this.rng.range(opts.vxMin ?? -45, opts.vxMax ?? 65),
        vy: -this.rng.range(opts.vyMin ?? 25, opts.vyMax ?? 105),
        r0: this.rng.range(1.2, 2.4),
        r1: this.rng.range(2.6, opts.maxR ?? 5.2),
        life: this.rng.range(0.38, 0.85),
        max: 0.75,
        delay: this.rng.range(0, 0.08),
      });
      this.puffs[this.puffs.length - 1].max = this.puffs[this.puffs.length - 1].life;
    }
  }

  spawnAmbientGlint(x, y) {
    this.spawnStars(x, y, 1, AQUA_STARS, { spreadX: 28, spreadY: 22, speed: 12, vy: -8, dur: 0.70, bigChance: 0.72 });
  }

  triggerEatSparkles(heroX, heroY) {
    this.spawnStars(heroX + 8, heroY - 62, 12, EAT_STARS, {
      spreadX: 46, spreadY: 36, speed: 34, vy: -18, dur: 0.88, bigChance: 0.65,
    });
  }

  /** VFX 1 (×1.0): 小鲸破浪跃击 — Crisp PixelFX Dolphin Torpedo Leap + Water Splash & Ice Crit! */
  triggerSmallWhale(heroX, heroY, bossX, groundY) {
    this.dimAlpha = Math.max(this.dimAlpha, 0.18);
    const sx = (heroX + 54) / 2, sy = (heroY - 28) / 2;
    const ex = (bossX - 4) / 2,  ey = (groundY - 46) / 2;
    const gy = groundY / 2;

    this.whales.push({
      kind: 'small',
      x0: sx, y0: sy,
      x1: ex, y1: ey,
      arcH: 48,
      t: 0, flyDur: 0.35, fadeDur: 0.24,
      hit: false,
      groundY: gy,
      trail: [{ x: sx, y: sy }],
      ghosts: [],
    });

    // Real pixelfx water/splash crown launching beside Lucia!
    this.spawnPixelFx(splashFx, { x: sx, y: gy, stone: false, seed: 3, light: 1.15 }, 0.16);
    this.lights.add(sx, sy, 34, C_WATER[5], 0.55, 0.24);
    this.spawnStars(heroX + 54, heroY - 34, 12, AQUA_STARS, { spreadX: 36, spreadY: 30, speed: 42, dur: 0.70 });
  }

  /**
   * VFX 2 (×1.5): 大鲸破浪横冲拍落 — FULL-STAGE SURGING PIXEL WHALE CHARGE!!
   * Launches from a swirling pixelfx whirlpool + splash in front of Lucia, charges across the ENTIRE
   * 580px pixel stage riding a live barrel bow-wave, glowing slipstream, cyan pixel afterimages &
   * traveling lake splashes, then crashes into the Boss with real `water/wave-crash` + `impacts/crit-hit`!
   */
  triggerBigWhale(heroX, heroY, bossX, groundY) {
    this.dimAlpha = Math.max(this.dimAlpha, 0.38);
    const sx = (heroX + 106) / 2;
    const ex = (bossX + 8) / 2;
    const gy = groundY / 2;

    this.whales.push({
      kind: 'big',
      x0: sx, y0: gy - 26,
      x1: ex, y1: gy - 24,
      chargeDur: 0.44,
      slamDur: 0.14,
      fadeDur: 0.32,
      t: 0,
      hit: false,
      groundY: gy,
      trail: [{ x: sx, y: gy - 26 }],
      ghosts: [],
      nextSplashX: sx + 74,
    });

    // Swirling pixelfx launch vortex + sculpted splash crown cleanly ahead of Lucia!
    this.spawnPixelFx(whirlpoolFx, { x: sx, y: gy - 4, seed: 5, light: 1.2 }, 0.25, 0.65);
    this.spawnPixelFx(splashFx, { x: sx + 8, y: gy, stone: false, seed: 8, light: 1.2 }, 0.16);
    this.lights.add(sx, gy - 16, 48, C_WATER[5], 0.65, 0.32);
    this.spawnStars((sx) * 2, groundY - 46, 16, AQUA_STARS, { spreadX: 54, spreadY: 46, speed: 52, dur: 0.85 });
  }

  /**
   * VFX 3 (×2.0 Finisher): 巨鲸苍海星潮 · 凌空砸落像素海啸!!
   * Swirling sky `water/whirlpool` portal + colossal glowing rune-etched pixel Leviathan plunging
   * diagonally + TWIN mirrored `water/wave-crash` barrel waves + central `water/geyser` + `impacts/crit-hit`!
   */
  triggerMegaWhale(heroX, heroY, bossX, groundY) {
    this.dimAlpha = Math.max(this.dimAlpha, 0.56);
    const bx = (bossX + 2) / 2;
    const gy = groundY / 2;
    const skyX = bx - 42, skyY = 22;

    // Real pixelfx water/whirlpool spinning in the upper sky as deep-sea summoning vortex!
    this.spawnPixelFx(whirlpoolFx, { x: skyX, y: skyY, seed: 11, light: 1.35 }, 0.20, 1.05);
    this.lights.add(skyX, skyY, 72, C_WATER[5], 0.72, 0.85);
    this.spawnStars(skyX * 2, skyY * 2 + 8, 22, AQUA_STARS, { spreadX: 120, spreadY: 36, speed: 46, dur: 0.95, bigChance: 0.72 });

    // Forward-sweeping splash announce beside Lucia
    this.spawnPixelFx(splashFx, { x: (heroX + 86) / 2, y: gy, stone: false, seed: 14, light: 1.1 }, 0.16);

    this.whales.push({
      kind: 'mega',
      x0: bx - 118, y0: -26,
      x1: bx + 2,   y1: gy - 33,
      delay: 0.16,
      t: 0, diveDur: 0.30, holdDur: 0.22, fadeDur: 0.38,
      hit: false,
      groundY: gy,
      trail: [],
      ghosts: [],
    });
  }

  _smallPos(w) {
    const u = clamp(w.t / w.flyDur);
    const fadeU = w.t > w.flyDur ? clamp((w.t - w.flyDur) / w.fadeDur) : 0;
    const x = lerp(w.x0, w.x1, u) + fadeU * 14;
    const y = lerp(w.y0, w.y1, u) - Math.sin(u * Math.PI) * w.arcH - fadeU * 6;
    const slope = (w.y1 - w.y0) - Math.cos(u * Math.PI) * Math.PI * w.arcH;
    const rot = clamp(Math.atan2(slope, Math.max(40, w.x1 - w.x0)) * 0.72, -0.68, 0.62);
    return { x, y, rot, u, fadeU };
  }

  _bigPos(w) {
    const totalFly = w.chargeDur + w.slamDur;
    if (w.t <= w.chargeDur) {
      const u = clamp(w.t / w.chargeDur);
      const prog = u * (0.72 + 0.28 * u);
      const x = lerp(w.x0, w.x1 - 36, prog);
      const surge = Math.sin(u * Math.PI * 1.15) * 20 + Math.pow(u, 2.2) * 26;
      const y = w.y0 - surge;
      const rot = lerp(-0.12, -0.22, Math.sin(u * Math.PI)) + (u > 0.72 ? (u - 0.72) * 1.3 : 0);
      return { x, y, rot, phase: 'charge', u, fadeU: 0 };
    }
    const s = clamp((w.t - w.chargeDur) / w.slamDur);
    const e = s * s;
    const x = lerp(w.x1 - 36, w.x1, e);
    const y = lerp(w.y0 - 36, w.y1, e);
    const rot = lerp(0.16, 0.48, e);
    const fadeU = w.t > totalFly ? clamp((w.t - totalFly) / w.fadeDur) : 0;
    return { x: x + fadeU * 14, y: y + fadeU * 3, rot, phase: 'slam', u: s, fadeU };
  }

  _megaPos(w) {
    const diveU = clamp(w.t / w.diveDur);
    const v = diveU * (0.45 + 0.55 * diveU);
    const postT = Math.max(0, w.t - w.diveDur);
    const fadeU = postT > w.holdDur ? clamp((postT - w.holdDur) / w.fadeDur) : 0;
    const x = lerp(w.x0, w.x1, v);
    const y = lerp(w.y0, w.y1, v);
    const rot = lerp(0.28, 0.08, v);
    return { x, y, rot, diveU, postT, fadeU };
  }

  update(dt, onImpact = null) {
    this.time += dt;
    this.impactFrame = Math.max(0, this.impactFrame - dt);
    this.dimAlpha = Math.max(0, this.dimAlpha - dt * 0.50);

    // Update real local pixelfx effect instances
    for (let i = this.fxInstances.length - 1; i >= 0; i--) {
      const f = this.fxInstances[i];
      f.age += dt;
      if (f.maxLife && !f.stopping && f.age >= f.maxLife) {
        f.stopping = true;
        f.inst.stop();
      }
      f.inst.update(dt);
      if (f.inst.done()) this.fxInstances.splice(i, 1);
    }

    // Update active whales & trigger impacts
    for (let i = this.whales.length - 1; i >= 0; i--) {
      const w = this.whales[i];
      if (w.delay && w.delay > 0) { w.delay -= dt; continue; }
      w.t += dt;

      if (w.kind === 'small') {
        const pos = this._smallPos(w);
        if (w.t <= w.flyDur) {
          w.trail.push({ x: pos.x - 6, y: pos.y + 2 });
          if (w.trail.length > 18) w.trail.shift();
          if (this.rng.chance(0.65)) {
            this.drops.add({ x: pos.x - 6, z: this.rng.range(-4, 4), h: Math.max(2, w.groundY - pos.y), vx: -this.rng.range(45, 95), vz: this.rng.range(-10, 10), vh: this.rng.range(-10, 45), s: this.rng.chance(0.35) ? 2 : 1 });
          }
          if (w.trail.length % 3 === 0) {
            w.ghosts.push({ x: pos.x, y: pos.y, rot: pos.rot, alpha: 0.45 });
            if (w.ghosts.length > 3) w.ghosts.shift();
          }
        }
        for (const g of w.ghosts) g.alpha = Math.max(0, g.alpha - dt * 2.5);

        if (!w.hit && w.t >= w.flyDur) {
          w.hit = true;
          this.wakes.push({ pts: [...w.trail], halfW: 9, t: 0, dur: 0.34 });
          // Real pixelfx water/splash + recolored WATER crit-hit starburst!
          this.spawnPixelFx(splashFx, { x: w.x1, y: w.groundY, stone: false, seed: 19, light: 1.25 }, 0.16);
          this.spawnPixelFx(critHitFx, { x: w.x1, y: w.y1, palette: CRIT_ICE_PAL, seed: 4, light: 1.15 }, 0.01);
          this.spawnFoamPuffs(w.x1, w.groundY, 16, { sx: 14, maxR: 4.2 });
          this.lights.add(w.x1, w.y1, 46, C_WATER[5], 0.72, 0.26);
          this.spawnStars(w.x1 * 2, w.y1 * 2, 18, AQUA_STARS, { spreadX: 74, spreadY: 64, speed: 68, dur: 0.85, bigChance: 0.65 });
          this.impactFrame = 0.055;
          onImpact?.(1);
        }
        if (w.t >= w.flyDur + w.fadeDur) this.whales.splice(i, 1);

      } else if (w.kind === 'big') {
        const totalFly = w.chargeDur + w.slamDur;
        const pos = this._bigPos(w);

        if (w.t <= totalFly) {
          w.trail.push({ x: pos.x - 14, y: pos.y + 6 });
          if (w.trail.length > 26) w.trail.shift();

          // Horizontal high-speed pixel highlight streaks rushing past charging giant whale!
          this.streaks.push({
            x: pos.x + this.rng.range(-20, 18),
            y: pos.y + this.rng.range(-24, 24),
            dx: -1, dy: -0.06,
            len: this.rng.range(24, 54),
            t: 0, dur: 0.16,
            col: this.rng.chance(0.45) ? WHITE : C_WATER[6],
          });

          // Continuous glinting droplets & churning foam puffs off the bow wave!
          if (this.rng.chance(0.85)) {
            this.drops.add({ x: pos.x + 18, z: this.rng.range(-6, 6), h: Math.max(4, w.groundY - pos.y), vx: -this.rng.range(60, 130), vz: this.rng.range(-14, 14), vh: this.rng.range(60, 175), s: this.rng.chance(0.25) ? 3 : 2 });
          }
          if (this.rng.chance(0.65)) {
            this.spawnFoamPuffs(pos.x + 12, w.groundY - 2, 2, { sx: 10, sy: 6, vxMin: -55, vxMax: 30, vyMin: 20, vyMax: 65, maxR: 4.0 });
          }

          // Spawn real pixelfx water/splash crowns along the entire lake as the giant whale charges past!
          if (pos.x >= w.nextSplashX && pos.x < w.x1 - 45) {
            w.nextSplashX += 76;
            this.spawnPixelFx(splashFx, { x: pos.x - 4, y: w.groundY, stone: false, seed: Math.floor(pos.x) % 97, light: 1.1 }, 0.16);
            this.rings.add(pos.x, 0, 4, 26, 0.55, { n: 2, gap: 3, k: 1.0, hot: 0.1 });
          }

          if (w.trail.length % 2 === 0) {
            w.ghosts.push({ x: pos.x, y: pos.y, rot: pos.rot, alpha: 0.50 });
            if (w.ghosts.length > 4) w.ghosts.shift();
          }
        }
        for (const g of w.ghosts) g.alpha = Math.max(0, g.alpha - dt * 2.2);

        if (!w.hit && w.t >= totalFly) {
          w.hit = true;
          this.wakes.push({ pts: [...w.trail], halfW: 16, t: 0, dur: 0.44 });
          // Real pixelfx curling barrel wave-crash + splash + WATER crit-hit!
          this.spawnPixelFx(waveCrashFx, { x: w.x1 - 12, y: w.groundY, seed: 6, light: 1.25 }, 0.90);
          this.spawnPixelFx(waveCrashFx, { x: w.x1 + 14, y: w.groundY, flip: true, seed: 9, light: 1.2 }, 0.96);
          this.spawnPixelFx(splashFx,    { x: w.x1, y: w.groundY, stone: false, seed: 12, light: 1.25 }, 0.16);
          this.spawnPixelFx(critHitFx,   { x: w.x1, y: w.y1 - 4, palette: CRIT_ICE_PAL, seed: 7, light: 1.3 }, 0.01);
          this.spawnFoamPuffs(w.x1, w.groundY, 26, { sx: 24, sy: 14, vxMin: -85, vxMax: 85, vyMin: 40, vyMax: 135, maxR: 5.5 });
          this.lights.add(w.x1, w.y1, 64, C_WATER[5], 0.85, 0.35);
          this.spawnStars(w.x1 * 2, w.y1 * 2 - 12, 28, AQUA_STARS, { spreadX: 112, spreadY: 88, speed: 82, dur: 1.02, bigChance: 0.68 });
          this.impactFrame = 0.08;
          onImpact?.(2);
        }
        if (w.t >= totalFly + w.fadeDur) this.whales.splice(i, 1);

      } else if (w.kind === 'mega') {
        const pos = this._megaPos(w);
        if (w.t <= w.diveDur) {
          w.trail.push({ x: pos.x - 10, y: pos.y - 8 });
          if (w.trail.length > 20) w.trail.shift();

          this.streaks.push({
            x: pos.x + this.rng.range(-48, 48),
            y: pos.y - 10 + this.rng.range(-24, 24),
            dx: -0.62, dy: -0.78,
            len: this.rng.range(28, 56),
            t: 0, dur: 0.16,
            col: this.rng.chance(0.48) ? WHITE : C_WATER[6],
          });
          if (w.trail.length % 2 === 0) {
            w.ghosts.push({ x: pos.x, y: pos.y, rot: pos.rot, alpha: 0.48 });
            if (w.ghosts.length > 4) w.ghosts.shift();
          }
        }
        for (const g of w.ghosts) g.alpha = Math.max(0, g.alpha - dt * 2.0);

        if (!w.hit && w.t >= w.diveDur) {
          w.hit = true;
          this.wakes.push({ pts: [...w.trail], halfW: 21, t: 0, dur: 0.54 });

          // GRAND PIXELFX FINISHER DETONATION!!
          // 1. Twin mirrored real `water/wave-crash` curling barrel waves (pre-warmed right before CRASH!)
          this.spawnPixelFx(waveCrashFx, { x: w.x1 - 14, y: w.groundY, flip: true,  seed: 6,  light: 1.35 }, 0.86);
          this.spawnPixelFx(waveCrashFx, { x: w.x1 + 14, y: w.groundY, flip: false, seed: 13, light: 1.35 }, 0.86);
          // 2. Secondary outer mirrored barrel waves crashing wide!
          this.spawnPixelFx(waveCrashFx, { x: w.x1 - 52, y: w.groundY, flip: true,  seed: 21, light: 1.2 },  0.96);
          this.spawnPixelFx(waveCrashFx, { x: w.x1 + 42, y: w.groundY, flip: false, seed: 25, light: 1.2 },  0.96);
          // 3. Central towering `water/geyser` blasting skyward + twin `water/splash` crowns!
          this.spawnPixelFx(geyserFx,    { x: w.x1,      y: w.groundY, seed: 3, light: 1.3 },  1.34, 1.35);
          this.spawnPixelFx(splashFx,    { x: w.x1 - 24, y: w.groundY, stone: false, seed: 17, light: 1.25 }, 0.16);
          this.spawnPixelFx(splashFx,    { x: w.x1 + 24, y: w.groundY, stone: false, seed: 29, light: 1.25 }, 0.16);
          // 4. White-hot `impacts/crit-hit` WATER/ICE starburst + fracturing shockwave ring!
          this.spawnPixelFx(critHitFx,   { x: w.x1, y: w.groundY - 22, palette: CRIT_ICE_PAL, seed: 2, light: 1.45 }, 0.01);

          // 5. Massive pixel foam billows, high-arc droplets, mist & 4-point jewel starlights!
          this.spawnFoamPuffs(w.x1, w.groundY, 38, { sx: 42, sy: 18, vxMin: -130, vxMax: 130, vyMin: 50, vyMax: 165, maxR: 6.2 });
          for (let d = 0; d < 42; d++) {
            const a = this.rng.range(-0.92, -0.08) * Math.PI;
            const v = this.rng.range(45, 165);
            this.drops.add({ x: w.x1 + this.rng.range(-26, 26), z: this.rng.range(-10, 10), h: this.rng.range(3, 14), vx: Math.cos(a) * v, vz: this.rng.range(-16, 16), vh: this.rng.range(130, 320), s: this.rng.chance(0.25) ? 3 : 2 });
          }
          for (let m = 0; m < 14; m++) {
            this.mist.add(w.x1 + this.rng.range(-40, 40), w.groundY - this.rng.range(6, 24), this.rng.range(-55, 55), -this.rng.range(8, 28), 4, this.rng.range(12, 20), this.rng.range(0.9, 1.5), this.rng.chance(0.5) ? WHITE : C_WATER[6], 0.28);
          }
          this.rings.add(w.x1, 0, 8, 86, 0.95, { n: 3, gap: 4, k: 1.25, hot: 0.14 });
          this.lights.add(w.x1, w.groundY - 24, 96, C_WATER[5], 0.95, 0.48);
          this.lights.add(w.x1, w.groundY - 8, 42, WHITE, 0.85, 0.14);
          this.spawnStars(w.x1 * 2, (w.groundY - 28) * 2, 42, AQUA_STARS, { spreadX: 190, spreadY: 120, speed: 95, vy: -28, dur: 1.32, bigChance: 0.72 });
          this.impactFrame = 0.10;
          onImpact?.(3);
        }
        if (w.t >= w.diveDur + w.holdDur + w.fadeDur) this.whales.splice(i, 1);
      }
    }

    // Update auxiliary pixelfx simulations
    for (let i = this.wakes.length - 1; i >= 0; i--) { this.wakes[i].t += dt; if (this.wakes[i].t >= this.wakes[i].dur) this.wakes.splice(i, 1); }
    for (let i = this.streaks.length - 1; i >= 0; i--) { this.streaks[i].t += dt; if (this.streaks[i].t >= this.streaks[i].dur) this.streaks.splice(i, 1); }
    for (let i = this.puffs.length - 1; i >= 0; i--) {
      const f = this.puffs[i];
      if (f.delay > 0) { f.delay -= dt; continue; }
      if ((f.life -= dt) <= 0) { this.puffs.splice(i, 1); continue; }
      f.vx -= f.vx * 2.6 * dt;
      f.vy += (170 - f.vy * 2.5) * dt;
      f.x += f.vx * dt;
      f.y = Math.min(f.y + f.vy * dt, this.pxH - 20);
    }
    for (let i = this.sparkles.length - 1; i >= 0; i--) {
      const s = this.sparkles[i];
      s.t += dt; s.x += s.vx * dt; s.y += s.vy * dt;
      s.vx *= Math.pow(0.24, dt); s.vy *= Math.pow(0.40, dt);
      if (s.t >= s.dur) this.sparkles.splice(i, 1);
    }

    this.drops.update(dt);
    this.rings.update(dt);
    this.mist.update(dt);
    this.ps.update(dt);
    this.lights.update(dt);
  }

  drawBackDim(ctx) {
    if (this.dimAlpha <= 0.01) return;
    ctx.save();
    ctx.fillStyle = `rgba(5, 14, 34, ${(this.dimAlpha * 0.56).toFixed(3)})`;
    ctx.fillRect(0, 0, this.stageW, this.stageH);
    ctx.restore();
  }

  drawFront(ctx) {
    // Render EVERYTHING into the unified 580x145 dual-buffer (`frame.color` + `frame.light`)!
    clearFrame(this.frame);
    const p = painterFor(this.frame);

    // 1. Subtle diagonal pixel underwater caustic god-rays in additive `light` buffer during big/mega attacks!
    if (this.dimAlpha > 0.14) {
      const k = clamp((this.dimAlpha - 0.14) / 0.42) * 0.14;
      for (let i = 0; i < 4; i++) {
        const rx = 120 + i * 112 + Math.sin(this.time * 1.6 + i) * 8;
        p.glowLine(rx, 0, rx + 36, this.pxH, 16, C_WATER[4], k);
      }
    }

    // 2. Real local pixelfx BACK layers (sea base, back ripples, back drops, swirling sky whirlpool!)
    for (const f of this.fxInstances) f.inst.draw(this.frame, 'back');
    p.reset(); // CRITICAL: restore world-space (0,0) after fxInstances used p.place()!
    const gyPx = Math.round((this.stageH - 38) / 2); // Exact lake groundY in pixel-buffer coords (126)!
    p.place(0, gyPx);
    this.rings.draw(p, C_WATER, -1);
    this.drops.draw(p, C_WATER, 'back');
    p.reset();

    // 3. Lingering pressurized pixel water wake ribbons
    for (const wk of this.wakes) {
      const fade = 1 - clamp(wk.t / wk.dur);
      drawPixelWaterRibbon(p, wk.pts, wk.halfW, fade * 0.90, this.time, 7);
    }

    // 4. Pixel-Art Whales + Live Glassy Water Slipstreams + Cyan Spirit Afterimages + Barrel Bow-Wave!
    for (const w of this.whales) {
      if (w.delay && w.delay > 0) continue;
      const spr = this.pixelWhales[w.kind];
      if (!spr) continue;

      let x = 0, y = 0, rot = 0, scale = 1, alpha = 1, whiteFlash = 0, wakeHalfW = 9;
      let showBow = false;

      if (w.kind === 'small') {
        const pos = this._smallPos(w);
        x = pos.x; y = pos.y; rot = pos.rot; alpha = 1 - pos.fadeU;
        if (pos.fadeU > 0 && pos.fadeU < 0.25) whiteFlash = 1 - pos.fadeU / 0.25;
        wakeHalfW = 8.5;
      } else if (w.kind === 'big') {
        const pos = this._bigPos(w);
        x = pos.x; y = pos.y; rot = pos.rot; alpha = 1 - pos.fadeU;
        if (pos.fadeU > 0 && pos.fadeU < 0.25) whiteFlash = 1 - pos.fadeU / 0.25;
        wakeHalfW = 15.5;
        showBow = pos.phase === 'charge';
      } else if (w.kind === 'mega') {
        const pos = this._megaPos(w);
        x = pos.x; y = pos.y; rot = pos.rot; alpha = 1 - pos.fadeU;
        if (pos.postT > 0 && pos.postT < 0.08) whiteFlash = 1 - pos.postT / 0.08;
        wakeHalfW = 19.0;
      }

      if (alpha <= 0.03) continue;

      // A) Live pressurized pixel water slipstream trailing behind active whale
      if (!w.hit && w.trail.length >= 3) {
        drawPixelWaterRibbon(p, w.trail, wakeHalfW, alpha * 0.95, this.time, w.kind === 'mega' ? 19 : 7);
      }

      // B) Translucent cyan pixel spirit afterimages (残影 in light buffer!)
      for (const g of w.ghosts) {
        if (g.alpha > 0.04) {
          blitPixelWhale(this.frame, p, spr, g.x, g.y, g.rot, scale, { alpha: g.alpha * alpha, ghost: true });
        }
      }

      // C) Crisp pixel-art whale with refined luminous specular/rune highlight bloom into `frame.light`!
      blitPixelWhale(this.frame, p, spr, x, y, rot, scale, {
        alpha,
        whiteFlash,
        glowStrength: w.kind === 'mega' ? 0.36 : w.kind === 'big' ? 0.32 : 0.26,
      });

      // D) Live pixel barrel bow-wave surging right ahead of the charging Big Whale!
      if (showBow) {
        drawPixelChargingBowWave(p, x, w.groundY, alpha, this.time, 11);
      }
    }

    // 5. Real local pixelfx FRONT layers (curling barrel wave-crash, splash crowns, geyser blast, crit-hit starburst!)
    for (const f of this.fxInstances) f.inst.draw(this.frame, 'front');
    p.reset(); // CRITICAL: restore world-space (0,0) after fxInstances used p.place()!

    // 6. High-speed glowing pixel streaks
    for (const st of this.streaks) {
      const fade = 1 - clamp(st.t / st.dur);
      const x1 = st.x + st.dx * st.len, y1 = st.y + st.dy * st.len;
      p.line(st.x, st.y, x1, y1, st.col, fade * 0.85);
      p.glowLine(st.x, st.y, x1, y1, 3, C_WATER[5], 0.18 * fade);
    }

    // 7. Churning top-left-lit pixelfx foam billows, front ripples, stretched drops, mist & lights!
    for (const f of this.puffs) {
      if (f.delay > 0) continue;
      const g = 1 - f.life / f.max;
      const r = (f.r0 + (f.r1 - f.r0) * ease.outCubic(g)) * (1 - smooth(0.68, 1, g));
      if (r > 0.65) billow(p, f.x, f.y, r, C_WATER);
    }
    p.place(0, gyPx);
    this.rings.draw(p, C_WATER, 1);
    this.drops.draw(p, C_WATER, 'front');
    p.reset();
    this.ps.draw(p);
    this.mist.draw(p, C_WATER[5]);
    this.lights.draw(p);

    // 8. Crisp 4-point pixel jewel diamond starlights (高光星芒!)
    for (const s of this.sparkles) {
      const u = clamp(s.t / s.dur);
      const env = Math.sin(u * Math.PI);
      const tw = 0.50 + 0.50 * Math.abs(Math.sin(s.phase + s.t * s.freq));
      drawCrispStar(p, s.x, s.y, s.maxR * (0.35 + 0.65 * env) * tw, s.col, env * 0.98);
    }

    // Composite dual-buffer (`color` over transparent + additive `light` glow!) and upscale crisp 2x!
    composite(this.frame, this.imgData.data);
    this.offCtx.putImageData(this.imgData, 0, 0);
    ctx.save();
    ctx.imageSmoothingEnabled = false;
    ctx.drawImage(this.off, 0, 0, this.stageW, this.stageH);
    ctx.restore();

    // Crisp brief white-cyan hero impact flash
    if (this.impactFrame > 0) {
      const a = clamp(this.impactFrame / 0.10) * 0.16;
      ctx.save();
      ctx.fillStyle = `rgba(215, 250, 255, ${a.toFixed(3)})`;
      ctx.fillRect(0, 0, this.stageW, this.stageH);
      ctx.restore();
    }
  }
}
