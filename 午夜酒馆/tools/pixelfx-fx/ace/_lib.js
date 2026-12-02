// 王牌小队自制效果的公共部分：冰壳造型（冻结包裹 / 冻住循环 / 碎冰共用）。
// 原点在目标脚下 (0, 0)，身体框约宽 72、高 104。
import { clamp, WHITE, mix, rand } from "../../core/index.js";

export const SHELL_H = 104;
export const SHELL_W = 76;

// 冰壳轮廓：一块竖长的多面晶体，底部宽、肩部最宽、顶部收成两道尖棱。点按顺时针。
export function shellPts(h = SHELL_H, w = SHELL_W) {
  const hw = w / 2;
  return [
    [-hw * 0.78, 0], [-hw, -h * 0.22], [-hw * 0.92, -h * 0.62], [-hw * 0.62, -h * 0.86], [-hw * 0.18, -h * 1.0],
    [hw * 0.06, -h * 0.9], [hw * 0.34, -h * 1.04], [hw * 0.8, -h * 0.74], [hw, -h * 0.4], [hw * 0.84, 0],
  ];
}

// 晶面内部的折线（让冰壳看起来是多面体，而不是一张平面）
export function facetLines(h = SHELL_H, w = SHELL_W) {
  const hw = w / 2;
  return [
    [[-hw, -h * 0.22], [-hw * 0.22, -h * 0.48], [hw * 0.34, -h * 1.04]],
    [[-hw * 0.62, -h * 0.86], [-hw * 0.22, -h * 0.48], [hw * 0.18, -h * 0.12], [hw * 0.84, 0]],
    [[-hw * 0.22, -h * 0.48], [hw, -h * 0.4]],
    [[-hw * 0.78, 0], [-hw * 0.4, -h * 0.2], [hw * 0.18, -h * 0.12]],
  ];
}

function inside(pts, x, y) {
  let c = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const [xi, yi] = pts[i], [xj, yj] = pts[j];
    if (yi > y !== yj > y && x < ((xj - xi) * (y - yi)) / (yj - yi) + xi) c = !c;
  }
  return c;
}

/**
 * 画冰壳。C 是 8 级冰色（暗→亮）。
 * a：整体不透明度；reveal：0..1 从下往上长出来的进度；white：0..1 闪白；glint：0..1 一道从下往上扫的高光（-1 不画）；
 * fill：内部半透明冰体的浓度；shimmer：t 相位（循环里让冰体微微流动）。
 */
export function drawShell(p, C, { a = 1, reveal = 1, white = 0, glint = -1, fill = 0.16, shimmer = 0, h = SHELL_H, w = SHELL_W } = {}) {
  if (a <= 0 || reveal <= 0) return;
  const pts = shellPts(h, w);
  const topY = -h * 1.06, cut = -h * 1.06 * clamp(reveal);
  // 内部：半透明冰体，上亮下暗，左亮右暗（光从左上来）
  p.shade(-w / 2 - 1, topY - 1, w / 2 + 1, 1, (x, y, out) => {
    if (y < cut || !inside(pts, x, y)) return;
    const u = -y / h, sx = (x + w / 2) / w;
    // 菲涅尔：中间通透、靠边浓，让被冻住的目标透出来
    const edge = Math.pow(Math.abs(sx - 0.5) * 2, 2.2), rim = Math.max(edge, Math.pow(clamp((u - 0.75) / 0.3), 2));
    const band = Math.sin((x * 0.35 - y * 0.6) * 0.5 + shimmer * Math.PI * 2) * 0.5 + 0.5;
    const c = white > 0 ? mix(C[5], WHITE, white) : sx < 0.45 ? C[6] : C[4];
    p.blend(x, y, c, clamp(a * (fill * (0.25 + 1.5 * rim) + band * fill * 0.18 * (0.4 + rim) + white * 0.6)));
    out.l = C[4];
    out.k = a * (0.04 + 0.08 * u + white * 0.4);
    return 0;
  });
  // 晶面折线
  for (const line of facetLines(h, w)) {
    for (let i = 0; i < line.length - 1; i++) {
      const [x0, y0] = line[i], [x1, y1] = line[i + 1];
      p.line(x0, y0, x1, y1, (u) => (white > 0.3 ? WHITE : C[5]), (u) => {
        const y = y0 + (y1 - y0) * u;
        return y < cut ? 0 : a * 0.5;
      });
    }
  }
  // 外轮廓：1px 亮边 + 外侧一圈暗边；左上边最亮
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    const nx = -(y1 - y0), ny = x1 - x0, L = Math.hypot(nx, ny) || 1, lit = (-nx / L - ny / L) > 0.3;
    p.line(x0, y0, x1, y1, (u) => {
      const y = y0 + (y1 - y0) * u;
      if (glint >= 0 && Math.abs(-y / h - glint) < 0.07) return WHITE;
      return white > 0.3 ? WHITE : lit ? C[7] : C[6];
    }, (u) => ((y0 + (y1 - y0) * u) < cut ? 0 : a));
    p.line(x0 + Math.sign(x0 || 1), y0, x1 + Math.sign(x1 || 1), y1, C[1], (u) => ((y0 + (y1 - y0) * u) < cut ? 0 : a * 0.8));
  }
  // 高光：只在冰壳内部、沿一条斜线扫过
  if (glint >= 0 && glint <= 1) {
    const gy = -glint * h * 0.98;
    for (let x = -w / 2; x <= w / 2; x++) {
      const y = gy - x * 0.18;
      if (y < cut || !inside(pts, x, y)) continue;
      p.blend(x, y, WHITE, 0.55 * a);
      p.blend(x, y + 1, mix(C[6], WHITE, 0.5), 0.3 * a);
    }
    p.glow(0, gy, 14, C[6], 0.18 * a);
  }
  // 结冰前沿：往上长的时候，顶端是一条参差、闪亮的霜线
  if (reveal < 0.97) {
    let xa = Infinity, xb = -Infinity;
    for (let x = -Math.ceil(w / 2); x <= Math.ceil(w / 2); x++) {
      const y = cut + rand(x, 21) * 3;
      if (!inside(pts, x, y)) continue;
      xa = Math.min(xa, x); xb = Math.max(xb, x);
      p.dot(x, y, rand(x, 5) < 0.4 ? WHITE : C[6], a);
      if (rand(x, 9) < 0.25) p.dot(x, y - 1, WHITE, a);
    }
    if (xb > xa) p.glowLine(xa, cut + 1, xb, cut + 1, 5, C[5], 0.3 * a);
  }
}

// 地面霜：脚下一条白色冰壳加零星冰簇，宽度 reach，alpha k
export function floorFrost(p, C, reach, k, seed = 1) {
  if (k <= 0) return;
  for (let x = -Math.ceil(reach); x <= Math.ceil(reach); x++) {
    const q = Math.abs(x) / reach, kk = k * clamp((1 - q) * 1.6);
    if (kk <= 0) continue;
    const h = rand(x, seed);
    p.dot(x, 0, h < 0.3 ? WHITE : C[6], kk);
    if (h < 0.35) p.dot(x, -1, C[5], kk);
    if (h < 0.12) p.dot(x, -2, WHITE, kk);
    for (let j = 1; j <= 3; j++) p.dot(x, j, j === 1 ? C[5] : C[3], kk * (1 - j / 4));
  }
  p.glow(0, -2, reach * 0.9, C[4], 0.12 * k);
}

// 真正半透明的多边形填充（不用抖动网点）。c 可以是 (x, y) => 颜色。
export function blendPoly(p, pts, c, a) {
  if (a <= 0) return;
  const xs = pts.map((q) => q[0]), ys = pts.map((q) => q[1]);
  for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
    for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++)
      if (inside(pts, x + 0.5, y + 0.5)) p.blend(x, y, typeof c === "function" ? c(x, y) : c, a);
}

// 多边形描边：1px 亮边，first 号边用 hi 色（光从左上来）
export function strokePoly(p, pts, c, a = 1, hi = c) {
  for (let i = 0; i < pts.length; i++) {
    const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % pts.length];
    p.line(x0, y0, x1, y1, (x1 - x0) + (y0 - y1) > 0 ? hi : c, a);
  }
}

// 绕 (cx, cy) 旋转、平移一组点
export function xform(pts, cx, cy, ang = 0, sx = 1, sy = 1, tx = 0, ty = 0) {
  const ca = Math.cos(ang), sa = Math.sin(ang);
  return pts.map(([x, y]) => {
    const dx = (x - cx) * sx, dy = (y - cy) * sy;
    return [cx + tx + dx * ca - dy * sa, cy + ty + dx * sa + dy * ca];
  });
}
