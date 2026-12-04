// 王牌小队 · 卡米拉「深渊王冠 · 深渊契约」共享调色板与王冠/罪链图元库（_abyss.js）
// 视觉母题：黑曜深渊铁链（Void Obsidian Chain）× 绯洋红罪契瞳火（Abyss Magenta）× 破契赎罪圣金（Atonement Gold）。
import { ramp, hex, mix, lerp, WHITE } from "../../core/index.js";
import { bline } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const ABYSS_MAGENTA = ramp(["#160414", "#360a2a", "#6e1449", "#b3206d", "#ff478a", "#ff96bf", "#ffe6f0", "#ffffff"]);
export const VOID_OBSIDIAN = ramp(["#09060f", "#181128", "#30234d", "#553e85", "#8c68cc", "#c9abff"]);
export const ATONE_GOLD = ramp(["#2b1c06", "#66430f", "#b57b1b", "#f2b838", "#ffe680", "#fffbe0", "#ffffff"]);

export const ABYSS_SPARKS = [
  hex("#ffffff"),
  hex("#ff478a"),
  hex("#c97dff"),
  hex("#ffe680"),
  hex("#8c68cc"),
];

// 绘制五尖刺哥特深渊王冠（atone=1 时净化为圣金晨曦王冠）
export function drawAbyssCrown(p, cx, cy, hw, hh, M, V, G, alpha = 1, atone = false, flash = 0) {
  if (alpha <= 0.03 || hw < 2) return;
  const bodyCol = atone ? G[3] : V[3];
  const rimCol = atone ? G[5] : M[4];
  const spireCol = flash > 0 ? WHITE : atone ? G[4] : M[5];

  // 王冠底座箍环
  const yBase = cy + hh * 0.45;
  const yBand = cy + hh * 0.08;
  blendPoly(
    p,
    [[cx - hw * 0.85, yBand], [cx + hw * 0.85, yBand], [cx + hw * 0.72, yBase], [cx - hw * 0.72, yBase]],
    bodyCol,
    alpha * 0.94
  );
  bline(p, cx - hw * 0.72, yBase, cx + hw * 0.72, yBase, rimCol, alpha);

  // 五座哥特荆棘尖峰（中峰最高，侧峰外倾）
  const peaks = [
    [-0.95, -0.55, -0.82, -0.58],
    [-0.48, -0.82, -0.45, -0.22],
    [0.00, -1.05, -0.18, 0.18],
    [0.48, -0.82, 0.22, 0.45],
    [0.95, -0.55, 0.58, 0.82],
  ];
  for (let i = 0; i < peaks.length; i++) {
    const [px, py, lx, rx] = peaks[i];
    const tipX = cx + hw * px, tipY = cy + hh * py;
    blendPoly(
      p,
      [[cx + hw * lx, yBand], [tipX, tipY], [cx + hw * rx, yBand]],
      i === 2 ? spireCol : bodyCol,
      alpha * 0.95
    );
    bline(p, cx + hw * lx, yBand, tipX, tipY, spireCol, alpha * 0.9);
    bline(p, cx + hw * rx, yBand, tipX, tipY, rimCol, alpha * 0.85);
    p.blend(Math.round(tipX), Math.round(tipY), WHITE, alpha);
  }

  // 王冠额心深渊竖瞳宝石 / 赎罪圣钻
  const gx = Math.round(cx), gy = Math.round(cy + hh * 0.12);
  const gemCol = atone ? G[5] : M[4];
  p.blend(gx, gy, WHITE, alpha);
  p.blend(gx - 1, gy, gemCol, alpha * 0.9);
  p.blend(gx + 1, gy, gemCol, alpha * 0.9);
  p.blend(gx, gy - 1, gemCol, alpha * 0.9);
  p.blend(gx, gy + 1, gemCol, alpha * 0.9);
}

// 绘制交错锁环的深渊罪契锁链（shatterU = 0..1 控制ⅢB赎罪崩断飞散）
export function drawAbyssChain(p, x0, y0, x1, y1, links, V, M, G, alpha = 1, shatterU = 0) {
  if (alpha <= 0.03) return;
  const dx = x1 - x0, dy = y1 - y0;
  const len = Math.hypot(dx, dy) || 1;
  const nx = -dy / len, ny = dx / len;
  const n = Math.max(3, links | 0);

  for (let i = 0; i < n; i++) {
    const u0 = i / n, u1 = (i + 0.85) / n;
    let cx = lerp(x0, x1, (u0 + u1) * 0.5);
    let cy = lerp(y0, y1, (u0 + u1) * 0.5);
    if (shatterU > 0) {
      const dir = i % 2 === 0 ? 1 : -1;
      cx += nx * dir * shatterU * (14 + (i % 3) * 6);
      cy += ny * dir * shatterU * 12 - shatterU * 8;
    }
    const lx0 = lerp(x0, x1, u0) + (cx - lerp(x0, x1, (u0 + u1) * 0.5));
    const ly0 = lerp(y0, y1, u0) + (cy - lerp(y0, y1, (u0 + u1) * 0.5));
    const lx1 = lerp(x0, x1, u1) + (cx - lerp(x0, x1, (u0 + u1) * 0.5));
    const ly1 = lerp(y0, y1, u1) + (cy - lerp(y0, y1, (u0 + u1) * 0.5));
    const w = i % 2 === 0 ? 2.4 : 1.0;
    const col = shatterU > 0.15 ? G[4] : i % 2 === 0 ? V[4] : M[4];
    bline(p, lx0 + nx * w, ly0 + ny * w, lx1 + nx * w, ly1 + ny * w, col, alpha * 0.9);
    bline(p, lx0 - nx * w, ly0 - ny * w, lx1 - nx * w, ly1 - ny * w, shatterU > 0.15 ? G[5] : V[3], alpha * 0.85);
    if (i % 2 === 0) p.blend(Math.round(cx), Math.round(cy), shatterU > 0.15 ? WHITE : M[5], alpha * 0.75);
  }
}
