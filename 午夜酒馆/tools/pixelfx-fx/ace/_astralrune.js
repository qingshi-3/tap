// 王牌小队 · 塞拉「星纹织者 · 刻位」共享调色板与神圣几何铭文图元库（_astralrune.js）
// 视觉母题：紫晶星辉（Amethyst Starlight）× 绯玫铭纹（Rose Rune）× 双三角六芒几何法阵与远古像素符文。
import { ramp, hex, mix, WHITE, TAU } from "../../core/index.js";
import { bline } from "./_higan.js";

export const ASTRAL_VIOLET = ramp(["#110722", "#261147", "#4d238a", "#8344d4", "#b874ff", "#deb3ff", "#f6eaff", "#ffffff"]);
export const ROSE_RUNE = ramp(["#29091d", "#5e153d", "#a12868", "#df4b93", "#ff7eb6", "#ffc2dc", "#fff2f8"]);

export const RUNE_SPARKS = [
  hex("#ffffff"),
  hex("#f0d6ff"),
  hex("#c97dff"),
  hex("#ff7eb6"),
  hex("#8a4fff"),
];

// 绘制像素级星纹符文字母（idx = 0..4 对应 1~5 号槽位专属铭文）
export function drawRuneGlyph(p, cx, cy, scale, idx, col, coreCol, alpha = 1) {
  if (alpha <= 0.03) return;
  const s = Math.max(2, Math.round(scale));
  const x = Math.round(cx), y = Math.round(cy);
  const g = idx % 5;
  // 中轴立柱
  bline(p, x, y - s, x, y + s, coreCol, alpha);
  if (g === 0) {
    // ᚠ 破军铭文
    bline(p, x, y - 1, x + s, y - s, col, alpha);
    bline(p, x, y + 2, x + s - 1, y - 2, col, alpha);
    bline(p, x - s + 1, y - 2, x, y - s, col, alpha * 0.85);
  } else if (g === 1) {
    // ᛉ 星辉三叉铭文
    bline(p, x - s, y - s + 1, x, y, col, alpha);
    bline(p, x + s, y - s + 1, x, y, col, alpha);
    bline(p, x - s + 1, y + s, x + s - 1, y + s, col, alpha * 0.8);
  } else if (g === 2) {
    // ᛟ 奥术菱印铭文
    bline(p, x, y - s, x + s, y - 1, col, alpha);
    bline(p, x + s, y - 1, x, y + 2, col, alpha);
    bline(p, x, y + 2, x - s, y - 1, col, alpha);
    bline(p, x - s, y - 1, x, y - s, col, alpha);
  } else if (g === 3) {
    // ᛞ 双翼沙漏铭文
    bline(p, x - s, y - s + 1, x + s, y + s - 1, col, alpha);
    bline(p, x + s, y - s + 1, x - s, y + s - 1, col, alpha);
  } else {
    // ᛏ 天穹矛印铭文
    bline(p, x - s, y - 2, x, y - s, col, alpha);
    bline(p, x + s, y - 2, x, y - s, col, alpha);
    bline(p, x - s + 1, y + 2, x + s - 1, y + 2, col, alpha * 0.9);
  }
  p.blend(x, y - 1, WHITE, alpha * 0.95);
}

// 绘制双正三角交错六芒星纹法阵（支持透视压缩 sy 与神装 amp 外环）
export function drawHexRune(p, cx, cy, r, rot, V, R, alpha = 1, opts = {}) {
  if (alpha <= 0.02 || r < 2) return;
  const sy = opts.sy ?? 1;
  const flash = opts.flash || 0;
  const amp = Boolean(opts.amp);
  const glowR = opts.glowR ?? r * 0.85;

  const triA = [], triB = [];
  for (let i = 0; i < 3; i++) {
    const a1 = rot + (i / 3) * TAU - Math.PI * 0.5;
    const a2 = rot + ((i + 0.5) / 3) * TAU - Math.PI * 0.5;
    triA.push([cx + Math.cos(a1) * r, cy + Math.sin(a1) * r * sy]);
    triB.push([cx + Math.cos(a2) * r, cy + Math.sin(a2) * r * sy]);
  }

  const colA = flash > 0 ? mix(V[5], WHITE, flash * 0.85) : V[5];
  const colB = flash > 0 ? mix(R[4], WHITE, flash * 0.85) : amp ? R[5] : V[4];

  for (let i = 0; i < 3; i++) {
    const [x0, y0] = triA[i], [x1, y1] = triA[(i + 1) % 3];
    bline(p, x0, y0, x1, y1, colA, alpha * 0.95);
    const [u0, v0] = triB[i], [u1, v1] = triB[(i + 1) % 3];
    bline(p, u0, v0, u1, v1, colB, alpha * 0.92);
  }

  // 外圈星轨与六顶点铭文星珠
  const steps = Math.max(24, Math.round(r * 2.2));
  for (let i = 0; i < steps; i++) {
    if (i % 3 === 1) continue;
    const a = rot * 0.5 + (i / steps) * TAU;
    const px = Math.round(cx + Math.cos(a) * r * 1.06);
    const py = Math.round(cy + Math.sin(a) * r * 1.06 * sy);
    p.blend(px, py, amp ? R[4] : V[3], alpha * 0.72);
  }

  for (const pt of [...triA, ...triB]) {
    const vx = Math.round(pt[0]), vy = Math.round(pt[1]);
    p.blend(vx, vy, WHITE, alpha);
    p.blend(vx - 1, vy, R[4], alpha * 0.65);
    p.blend(vx + 1, vy, V[5], alpha * 0.65);
  }

  if (amp && r >= 10) {
    const rOut = r * 1.24;
    for (let i = 0; i < steps; i += 2) {
      const a = -rot + (i / steps) * TAU;
      p.blend(
        Math.round(cx + Math.cos(a) * rOut),
        Math.round(cy + Math.sin(a) * rOut * sy),
        R[4],
        alpha * 0.78
      );
    }
  }

  if (glowR > 0) {
    p.glow(cx, cy, glowR, amp ? R[4] : V[4], alpha * 0.34);
  }
}
