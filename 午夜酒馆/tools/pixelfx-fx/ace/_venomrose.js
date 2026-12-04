// 王牌小队 · 薇洛（NO.05 · 暗夜蔷薇 · 催化）专属视觉母题库：
//   1. 哥特暗紫荆棘 × 炼金荧光翠毒配色（深紫黑底 #12061c → 暗夜紫蔷薇 #7d2ae8 → 荧光秘毒翠绿 #5eff82 → 惨白毒芯）
//   2. 哥特暗夜毒蔷薇（drawNightRose）：多层螺旋内卷紫黑花瓣 + 荧光翠绿毒液花心 + 尖锐荆棘萼片（绝不与樱花/彼岸花重样）
//   3. 缠绕带刺荆棘藤（drawThornyVine）与炼金毒泡（VenomBubbles）
import { clamp, lerp, TAU, WHITE, hex, mix } from "../../core/index.js";
import { bline, quadCurve } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const EMERALD_TOXIN = [
  "#06170e",
  "#0d3b22",
  "#18753e",
  "#2ec45e",
  "#68ff8a",
  "#b4ffbe",
  "#e4ffe8",
  "#ffffff",
];

export const NIGHT_BRIAR = [
  "#10051a",
  "#2d0e4a",
  "#5c1d96",
  "#9438e0",
  "#c87aff",
  "#edd4ff",
];

export const VENOM_SPARKS = ["#ffffff", "#b4ffbe", "#5eff82", "#9438e0"];

/**
 * 绘制一朵哥特螺旋叠瓣【暗夜紫黑毒蔷薇】（外圈尖刺萼片 + 双层紫黑旋涡花瓣 + 荧光翠绿毒珠花蕊）
 */
export function drawNightRose(p, cx, cy, r, rot, G_TOX, V_BR, a = 1, opts = {}) {
  if (a <= 0.03 || r < 3) return;
  const sy = opts.sy ?? 1;
  const flash = clamp(opts.flash || 0);
  const glowR = opts.glowR != null ? opts.glowR : Math.min(32, r * 1.15 + 5);

  // 1) 外圈 5 枚哥特尖刺翠紫花萼
  for (let i = 0; i < 5; i++) {
    const ang = rot + (i / 5) * TAU;
    const tipX = cx + Math.cos(ang) * (r * 1.22);
    const tipY = cy + Math.sin(ang) * (r * 1.22) * sy;
    const lX = cx + Math.cos(ang - 0.24) * (r * 0.55);
    const lY = cy + Math.sin(ang - 0.24) * (r * 0.55) * sy;
    const rX = cx + Math.cos(ang + 0.24) * (r * 0.55);
    const rY = cy + Math.sin(ang + 0.24) * (r * 0.55) * sy;
    blendPoly(p, [[lX, lY], [tipX, tipY], [rX, rY]], G_TOX[2], a * 0.86);
    bline(p, cx, cy, tipX, tipY, G_TOX[4], a * 0.78);
  }

  // 2) 外层 6 片饱满弧卷暗紫蔷薇瓣
  for (let i = 0; i < 6; i++) {
    const a0 = rot + (i / 6) * TAU;
    const a1 = a0 + 1.05;
    const aMid = (a0 + a1) * 0.5;
    const pts = [
      [cx, cy],
      [cx + Math.cos(a0) * (r * 0.85), cy + Math.sin(a0) * (r * 0.85) * sy],
      [cx + Math.cos(aMid) * (r * 1.02), cy + Math.sin(aMid) * (r * 1.02) * sy],
      [cx + Math.cos(a1) * (r * 0.78), cy + Math.sin(a1) * (r * 0.78) * sy],
    ];
    const col = flash > 0.4 ? WHITE : i % 2 === 0 ? V_BR[2] : V_BR[1];
    blendPoly(p, pts, col, a * 0.92);
    quadCurve(p, pts[1][0], pts[1][1], pts[2][0], pts[2][1], pts[3][0], pts[3][1], V_BR[4], a * 0.92);
  }

  // 3) 内层螺旋紧裹花瓣（紫罗兰镶翠毒荧光边）
  for (let i = 0; i < 4; i++) {
    const a0 = -rot * 1.3 + (i / 4) * TAU;
    const x1 = cx + Math.cos(a0) * (r * 0.52);
    const y1 = cy + Math.sin(a0) * (r * 0.52) * sy;
    const x2 = cx + Math.cos(a0 + 1.2) * (r * 0.48);
    const y2 = cy + Math.sin(a0 + 1.2) * (r * 0.48) * sy;
    quadCurve(p, x1, y1, cx + Math.cos(a0 + 0.6) * (r * 0.64), cy + Math.sin(a0 + 0.6) * (r * 0.64) * sy, x2, y2, G_TOX[4], a * 0.95);
  }

  // 4) 荧光秘毒花蕊
  p.disc(cx, cy, Math.max(1.5, r * 0.22), flash > 0.25 ? WHITE : G_TOX[4], a);
  p.blend(Math.round(cx), Math.round(cy), WHITE, a);
  if (glowR > 0) p.glow(cx, cy, glowR, G_TOX[3], (0.32 + flash * 0.35) * a);
}

/** 绘制带两侧交替毒刺的暗紫荆棘藤 */
export function drawThornyVine(p, x0, y0, cx, cy, x1, y1, uMax, G_TOX, V_BR, a = 1) {
  if (a <= 0.03 || uMax <= 0.02) return;
  const steps = 18;
  let px = x0, py = y0;
  for (let i = 1; i <= steps; i++) {
    const u = (i / steps) * clamp(uMax);
    const inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    bline(p, px, py, x, y, V_BR[0], a * 0.95);
    bline(p, px + 1, py, x + 1, y, i % 3 === 0 ? G_TOX[3] : V_BR[3], a * 0.9);
    // 每隔 3 步长出一根荧光绿尖毒刺
    if (i % 3 === 0 && i < steps) {
      const dx = x - px, dy = y - py, L = Math.hypot(dx, dy) || 1;
      const side = (i / 3) % 2 === 0 ? 1 : -1;
      const tx = x + (-dy / L) * 4.2 * side + (dx / L) * 2;
      const ty = y + (dx / L) * 4.2 * side + (dy / L) * 2;
      bline(p, x, y, tx, ty, V_BR[3], a * 0.9);
      p.blend(Math.round(tx), Math.round(ty), G_TOX[4], a);
    }
    px = x; py = y;
  }
}

/** 升腾破裂的荧光炼金毒泡模拟器 */
export class VenomBubbles {
  constructor(rng) {
    this.R = rng;
    this.list = [];
  }

  add(x, y, vx, vy, r = 3.2, life = 0.78, delay = 0) {
    this.list.push({ x, y, vx, vy, r, life, max: life, delay, ph: this.R.range(0, TAU), age: 0 });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const b = this.list[i];
      if (b.delay > 0) { b.delay -= dt; continue; }
      b.age += dt;
      b.life -= dt;
      if (b.life <= 0) { this.list.splice(i, 1); continue; }
      b.vx *= Math.exp(-1.8 * dt);
      b.vy -= 22 * dt;
      b.x += (b.vx + Math.sin(b.ph + b.age * 7) * 14) * dt;
      b.y += b.vy * dt;
    }
  }

  draw(p, G_TOX, V_BR) {
    for (const b of this.list) {
      if (b.delay > 0) continue;
      const pop = b.life < 0.09;
      const a = Math.min(1, b.age / 0.05) * Math.min(1, b.life / 0.16);
      if (pop) {
        p.ring(b.x, b.y, b.r * 1.45, 1, G_TOX[5], a * 0.9);
      } else {
        p.disc(b.x, b.y, b.r, V_BR[2], a * 0.55);
        p.ring(b.x, b.y, b.r, 1, G_TOX[4], a * 0.92);
        p.blend(Math.round(b.x - b.r * 0.35), Math.round(b.y - b.r * 0.35), WHITE, a * 0.9);
      }
    }
  }
}
