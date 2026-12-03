// 王牌小队 · 露西娅（绯红之刃）专用：樱花花瓣、樱花纹、绯红刀光的公共部分。
// 花瓣的翻转（转着飞、翻面时变窄、翻到背面换暗色）借鉴自 pixelfx 的 nature/_lib.js drawLeaf。
import { clamp, TAU, hex } from "../../core/index.js";

/** 绯红刀光色阶（暗 → 亮） */
export const CRIMSON = ["#1e0510", "#4a0a1e", "#8a1430", "#c8243f", "#ff4d6a", "#ff9db0", "#ffe4ea", "#ffffff"];
/** 樱花花瓣：描边、暗面、主色、亮面、高光 */
export const SAKURA = ["#6e1430", "#c83a64", "#ff86aa", "#ffc8d8", "#fff2f6"];
/** 火花：头 → 尾 */
export const EMBER = ["#fff6ea", "#ffd2b0", "#ff6a7e", "#c8243f"];

/**
 * 一片樱花花瓣：一头圆、一头带缺口的小椭圆，len 长、wid 宽（像素），ang 朝向，fl 翻转相位
 * （cos(fl) 越接近 0 越侧、负值是背面）。pal = SAKURA 那样 5 色。
 */
export function drawPetal(p, x, y, len, wid, ang, fl, pal, alpha = 1) {
  if (alpha <= 0.02) return;
  const ca = Math.cos(ang), sa = Math.sin(ang), sq = Math.cos(fl), w = Math.max(0.5, Math.abs(sq) * wid), under = sq < 0;
  const R = Math.ceil(len / 2 + 2), X = Math.round(x), Y = Math.round(y);
  const inside = (i, j) => {
    const u = (i + 0.5) * ca + (j + 0.5) * sa + len / 2, v = -(i + 0.5) * sa + (j + 0.5) * ca;
    if (u < 0 || u > len) return 0;
    // 根部尖、尾部圆，尾端中间有一个小缺口
    const k = u / len, half = w * Math.pow(Math.sin(Math.PI * Math.min(1, k * 0.82 + 0.06)), 0.7) * (0.55 + 0.45 * k);
    if (k > 0.86 && Math.abs(v) < w * 0.28) return 0;
    return Math.abs(v) <= half ? (k > 0.55 ? 2 : 1) : 0;
  };
  for (let j = -R; j <= R; j++)
    for (let i = -R; i <= R; i++) {
      const s = inside(i, j);
      if (!s) {
        if (alpha > 0.5 && (inside(i - 1, j) || inside(i + 1, j) || inside(i, j - 1) || inside(i, j + 1))) p.blend(X + i, Y + j, pal[0], 0.55 * alpha);
        continue;
      }
      const c = under ? (s === 2 ? pal[1] : pal[0]) : s === 2 ? pal[3] : pal[2];
      p.blend(X + i, Y + j, c, alpha);
    }
  if (!under && sq > 0.8 && alpha > 0.4) p.blend(X + Math.round(ca * len * 0.15), Y + Math.round(sa * len * 0.15), pal[4], alpha);
}

/**
 * 花瓣群：确定性的小模拟。爆开时快、带阻力，之后像纸片一样左右摆着往下飘，翻转，最后淡掉。
 * add(x, y, vx, vy, life, size, delay)
 */
export class Petals {
  constructor(rng, { gravity = 60, drag = 3.2, sway = 22, floor = Infinity } = {}) {
    this.R = rng;
    this.list = [];
    this.g = gravity;
    this.drag = drag;
    this.sway = sway;
    this.floor = floor;
  }
  add(x, y, vx, vy, life, size = 1, delay = 0) {
    const R = this.R;
    this.list.push({
      x, y, vx, vy, life, max: life, size, delay,
      ang: R.range(0, TAU), va: R.range(-9, 9), fl: R.range(0, TAU), vf: R.range(6, 13) * (R.chance(0.5) ? 1 : -1),
      ph: R.range(0, TAU), tone: R.int(0, 2), age: 0,
    });
  }
  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i];
      if (q.delay > 0) { q.delay -= dt; continue; }
      q.age += dt;
      q.life -= dt;
      if (q.life <= 0) { this.list.splice(i, 1); continue; }
      const d = Math.exp(-this.drag * dt);
      q.vx *= d;
      q.vy = q.vy * d + this.g * dt;
      // 慢下来之后左右摆
      const slow = clamp(1 - Math.hypot(q.vx, q.vy) / 120);
      q.x += (q.vx + Math.sin(q.ph + q.age * 5) * this.sway * slow) * dt;
      q.y += q.vy * dt;
      if (q.y > this.floor) { q.y = this.floor; q.vy = 0; q.vx *= 0.5; q.vf *= 0.9; }
      q.ang += q.va * dt * (0.3 + 0.7 * (1 - slow));
      q.fl += q.vf * dt;
    }
  }
  draw(p, pal) {
    for (const q of this.list) {
      if (q.delay > 0) continue;
      const a = Math.min(1, q.age / 0.04) * Math.min(1, q.life / Math.min(0.45, q.max * 0.5));
      // 三种深浅：主色、偏亮、偏绯红
      const P = q.tone === 0 ? pal : q.tone === 1 ? [pal[0], pal[2], pal[3], pal[4], pal[4]] : [pal[0], pal[0], pal[1], pal[2], pal[3]];
      drawPetal(p, q.x, q.y, 4 + q.size * 2.6, 1.6 + q.size * 1.0, q.ang, q.fl, P, a);
    }
  }
}

/**
 * 樱花纹：五片花瓣的描边轮廓，r 外径，rot 旋转，k 透明度。用 1px 线描，亮的描边 + 内部一圈淡光。
 */
export function blossom(p, x, y, r, rot, c, k, fillC = null, fillK = 0) {
  if (k <= 0.02 || r < 1) return;
  const pts = [];
  const N = Math.max(60, Math.round(r * 14));
  for (let i = 0; i <= N; i++) {
    const g = (i / N) * TAU;
    // 五瓣玫瑰线，花瓣尖端带缺口
    const ph = (g * 5) / 2, lobe = Math.abs(Math.sin(ph)), notch = 1 - 0.18 * Math.pow(Math.max(0, Math.cos(ph * 2)), 24) * (lobe > 0.9 ? 1 : 0);
    const rr = r * (0.42 + 0.58 * Math.pow(lobe, 0.6)) * notch;
    pts.push([x + Math.cos(g + rot) * rr, y + Math.sin(g + rot) * rr]);
  }
  if (fillC != null && fillK > 0) {
    const B = Math.ceil(r + 1);
    for (let py = Math.floor(y - B); py <= y + B; py++)
      for (let px = Math.floor(x - B); px <= x + B; px++) {
        const dx = px + 0.5 - x, dy = py + 0.5 - y, d = Math.hypot(dx, dy), g = Math.atan2(dy, dx) - rot;
        const lobe = Math.abs(Math.sin((g * 5) / 2)), rr = r * (0.42 + 0.58 * Math.pow(lobe, 0.6));
        if (d > rr - 1) continue;
        p.blend(px, py, fillC, fillK * (0.25 + 0.75 * Math.pow(d / rr, 2)));
      }
  }
  // 描边用真半透明，淡出时不出点阵
  const seen = new Set();
  for (const [qx, qy] of pts) {
    const X = Math.round(qx), Y = Math.round(qy), key = X * 4096 + Y;
    if (seen.has(key)) continue;
    seen.add(key);
    p.blend(X, Y, c, k);
  }
  // 花心五点
  for (let i = 0; i < 5; i++) {
    const g = rot + (i / 5) * TAU + TAU / 10;
    p.blend(x + Math.cos(g) * r * 0.2, y + Math.sin(g) * r * 0.2, c, k);
  }
}

export const H = (s) => hex(s);

/** 1px 线，真半透明（p.line 的半透明是抖动点阵，速度线淡出时会变成虚线）。c、a 可以是 (u) => 。 */
export function bline(p, x0, y0, x1, y1, c, a) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  for (let i = 0; i <= n; i++) {
    const u = i / n, k = typeof a === "function" ? a(u) : a;
    if (k > 0.02) p.blend(Math.round(x0 + (x1 - x0) * u), Math.round(y0 + (y1 - y0) * u), typeof c === "function" ? c(u) : c, Math.min(1, k));
  }
}
