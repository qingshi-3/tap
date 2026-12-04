// 王牌小队 · 克莱尔（NO.02 · 霜晶壁垒 · 盾击）专属视觉母题库：
//   1. 冰川蓝宝 × 圣殿白金配色（深海蓝黑底 #071126 → 钴蓝 #1d57b8 → 霜晶青 #5cdbff → 极光白 + 圣殿金镶边）
//   2. 棱面六角塔盾（drawAegisShield）：中轴脊棱分明、左右双折光冰晶切面、十字金铆盾心，支持倾斜冲撞与裂纹
//   3. 折射冰棱碎片物理（PrismShards）：多边形旋转冰晶破片 + 镜面闪光（区别于极寒冻结外壳，专属于盾击崩裂与护壁折射）
import { clamp, lerp, TAU, WHITE, hex, mix } from "../../core/index.js";
import { bline } from "./_higan.js";
import { blendPoly, strokePoly, xform } from "./_lib.js";

export const AEGIS_ICE = [
  "#061024",
  "#0f2854",
  "#1c52a6",
  "#2f89e0",
  "#5cdbff",
  "#a8f2ff",
  "#e4fcff",
  "#ffffff",
];

export const AEGIS_GOLD = [
  "#241608",
  "#5c3a12",
  "#a46d1e",
  "#e2a83b",
  "#ffe082",
  "#fff9e2",
];

export const AEGIS_SPARKS = ["#ffffff", "#aef4ff", "#48b8ff", "#1c4ea6"];
export const NAVY_RIM = hex("#050c1c");

/**
 * 绘制克莱尔标志性的【六角霜晶圣殿塔盾】：
 *   - (cx, cy) 为盾心，w/h 为半宽/半高，tilt 为冲撞前倾压扁系数 (-0.4..0.4)
 *   - 具备左上高光切面、右下深海折射切面、黄金外框包角与中心十字星徽
 */
export function drawAegisShield(p, cx, cy, hw, hh, C, G, a = 1, opts = {}) {
  if (a <= 0.02 || hw < 2 || hh < 3) return;
  const flash = clamp(opts.flash || 0);
  const goldRim = opts.goldRim ?? 1;
  const crack = clamp(opts.crack || 0);
  const skew = opts.skew || 0; // 冲锋时向右前倾的视觉张力

  // 塔盾六边形顶点（上肩宽阔、下尖收束如鸢盾/圣堂塔盾）
  const pts = [
    [cx + skew * 0.4, cy - hh],
    [cx + hw + skew, cy - hh * 0.56],
    [cx + hw * 0.88 + skew * 0.8, cy + hh * 0.28],
    [cx - skew * 0.3, cy + hh],
    [cx - hw * 0.88 + skew * 0.2, cy + hh * 0.28],
    [cx - hw + skew * 0.3, cy - hh * 0.56],
  ];

  // 左半受光冰晶切面 vs 右半深邃蓝宝切面
  const leftFacet = [pts[0], [cx + skew * 0.2, cy + hh * 0.04], pts[3], pts[4], pts[5]];
  const rightFacet = [pts[0], pts[1], pts[2], pts[3], [cx + skew * 0.2, cy + hh * 0.04]];

  blendPoly(
    p,
    leftFacet,
    (x, y) => {
      const v = clamp((y - (cy - hh)) / (hh * 2));
      const base = v < 0.35 ? C[6] : v < 0.72 ? C[4] : C[3];
      return flash > 0 ? mix(base, WHITE, flash * 0.85) : base;
    },
    a * 0.88
  );

  blendPoly(
    p,
    rightFacet,
    (x, y) => {
      const v = clamp((y - (cy - hh)) / (hh * 2));
      const base = v < 0.3 ? C[5] : v < 0.68 ? C[3] : C[2];
      return flash > 0 ? mix(base, WHITE, flash * 0.85) : base;
    },
    a * 0.88
  );

  // 中央脊棱高光线 + 横向十字圣徽金梁
  bline(p, pts[0][0], pts[0][1] + 1, pts[3][0], pts[3][1] - 1, flash > 0.3 ? WHITE : C[7], a * 0.92);
  bline(
    p,
    lerp(pts[5][0], pts[4][0], 0.35) + 2,
    cy - hh * 0.14,
    lerp(pts[1][0], pts[2][0], 0.35) - 2,
    cy - hh * 0.14,
    flash > 0.3 ? WHITE : G[4],
    a * 0.9
  );

  // 外圈深蓝黑描边 + 圣殿金镶边
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i];
    const [x1, y1] = pts[(i + 1) % pts.length];
    bline(p, x0, y0, x1, y1, NAVY_RIM, a * 0.95);
    const ix0 = lerp(x0, cx, 0.11), iy0 = lerp(y0, cy, 0.11);
    const ix1 = lerp(x1, cx, 0.11), iy1 = lerp(y1, cy, 0.11);
    const rimCol = flash > 0.4 ? WHITE : goldRim ? (i === 0 || i === 5 ? G[4] : G[3]) : C[6];
    bline(p, ix0, iy0, ix1, iy1, rimCol, a * 0.92);
  }

  // 盾心四角星金钻
  const bossCol = flash > 0.25 ? WHITE : G[5];
  p.disc(cx + skew * 0.2, cy - hh * 0.14, Math.max(1.6, hw * 0.16), G[3], a);
  p.blend(Math.round(cx + skew * 0.2), Math.round(cy - hh * 0.14), bossCol, a);

  // 碎盾裂纹（盾击撞击瞬间亮起白青裂痕）
  if (crack > 0.05) {
    const cCol = crack > 0.5 ? WHITE : C[6];
    bline(p, cx, cy - hh * 0.14, cx - hw * 0.65, cy - hh * 0.48, cCol, a * crack);
    bline(p, cx, cy - hh * 0.14, cx + hw * 0.72, cy + hh * 0.22, cCol, a * crack);
    bline(p, cx, cy - hh * 0.14, cx - hw * 0.45, cy + hh * 0.55, cCol, a * crack);
  }

  const glowR = opts.glowR != null ? opts.glowR : Math.min(28, Math.max(hw, hh) * 1.05 + 4);
  if (glowR > 0) p.glow(cx, cy, glowR, goldRim > 1 ? G[4] : C[4], (0.28 + flash * 0.35) * a);
}

/** 旋转飞溅的多面霜晶棱片模拟器 */
export class PrismShards {
  constructor(rng, { gravity = 175, drag = 1.6, floor = 4 } = {}) {
    this.R = rng;
    this.g = gravity;
    this.drag = drag;
    this.floor = floor;
    this.list = [];
  }

  spawn(x, y, vx, vy, size = 5, life = 0.65, gold = false) {
    const R = this.R;
    this.list.push({
      x, y, vx, vy, size, life, max: life, gold,
      ang: R.range(0, TAU),
      va: R.range(-12, 12),
      aspect: R.range(0.42, 0.72),
    });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const s = this.list[i];
      s.life -= dt;
      if (s.life <= 0) { this.list.splice(i, 1); continue; }
      const d = Math.exp(-this.drag * dt);
      s.vx *= d;
      s.vy = s.vy * d + this.g * dt;
      s.x += s.vx * dt;
      s.y += s.vy * dt;
      s.ang += s.va * dt;
      if (s.y >= this.floor) {
        s.y = this.floor;
        s.vy = -Math.abs(s.vy) * 0.32;
        s.vx *= 0.65;
        s.va *= 0.5;
      }
    }
  }

  draw(p, C, G) {
    for (const s of this.list) {
      const a = Math.min(1, s.life / Math.min(0.24, s.max * 0.45));
      if (a <= 0.03) continue;
      const r = s.size;
      const base = [
        [0, -r],
        [r * s.aspect, 0],
        [0, r * 0.85],
        [-r * s.aspect, -r * 0.12],
      ];
      const poly = xform(base, 0, 0, s.ang, 1, 1, s.x, s.y);
      const glinting = Math.sin(s.ang * 2) > 0.65;
      const fillCol = glinting ? WHITE : s.gold ? G[4] : C[5];
      const edgeCol = s.gold ? G[3] : C[3];
      blendPoly(p, poly, fillCol, a * 0.86);
      strokePoly(p, poly, edgeCol, a * 0.9, WHITE);
      if (glinting && r >= 4) p.light(Math.round(s.x), Math.round(s.y), s.gold ? G[4] : C[4], 0.35 * a);
    }
  }
}
