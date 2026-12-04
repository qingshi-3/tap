// 王牌小队 · 艾达「星穹司库 · 轮值」共享调色板与浑天仪星盘图元库（_vault.js）
// 视觉母题：黄铜星盘游标刻度环（Astrolabe Brass）× 天青星镜（Celeste Lens）× 镶框圣物星钻。
import { ramp, hex, mix, WHITE, TAU } from "../../core/index.js";
import { bline } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const CELESTE_CYAN = ramp(["#061726", "#0e314d", "#1b5d8a", "#2ea0d6", "#6be5ff", "#b8f4ff", "#eaffff", "#ffffff"]);
export const ASTRO_BRASS = ramp(["#1f1405", "#4a300c", "#8a5a19", "#c98b27", "#f5c249", "#ffe68a", "#fff9d6"]);

export const VAULT_SPARKS = [
  hex("#ffffff"),
  hex("#ffe68a"),
  hex("#6be5ff"),
  hex("#f5c249"),
  hex("#2ea0d6"),
];

// 绘制黄铜镶座中的切面圣物星钻（tier = 0 天青棱镜, 1 黄金王冠钻, 2 双辉秘钻）
export function drawRelicGem(p, cx, cy, r, tier, B, C, alpha = 1, flash = 0) {
  if (alpha <= 0.03 || r < 2) return;
  const rx = r * 0.78, ry = r;
  // 外层黄铜八角托架
  const bezel = [
    [cx, cy - ry - 1.5],
    [cx + rx + 1.5, cy],
    [cx, cy + ry + 1.5],
    [cx - rx - 1.5, cy],
  ];
  blendPoly(p, bezel, flash > 0 ? WHITE : B[4], alpha * 0.88);
  // 内层切面星钻
  const gemCol = tier === 1 ? B[5] : tier === 2 ? C[6] : C[4];
  const gemDark = tier === 1 ? B[3] : C[2];
  blendPoly(p, [[cx, cy - ry + 0.5], [cx + rx - 0.5, cy], [cx, cy]], mix(gemCol, WHITE, 0.35 + flash * 0.6), alpha * 0.96);
  blendPoly(p, [[cx, cy - ry + 0.5], [cx, cy], [cx - rx + 0.5, cy]], gemCol, alpha * 0.94);
  blendPoly(p, [[cx - rx + 0.5, cy], [cx + rx - 0.5, cy], [cx, cy + ry - 0.5]], gemDark, alpha * 0.92);
  p.blend(Math.round(cx), Math.round(cy - ry * 0.35), WHITE, alpha);
}

// 绘制带游标刻度与十字准星的黄铜浑天星盘环
export function drawAstrolabeRing(p, cx, cy, r, rot, B, C, alpha = 1, opts = {}) {
  if (alpha <= 0.02 || r < 3) return;
  const sy = opts.sy ?? 1;
  const flash = opts.flash || 0;
  const glowR = opts.glowR ?? r * 0.75;
  const steps = Math.max(28, Math.round(r * 2.6));

  for (let i = 0; i < steps; i++) {
    const a = rot + (i / steps) * TAU;
    const ca = Math.cos(a), sa = Math.sin(a);
    const x = Math.round(cx + ca * r), y = Math.round(cy + sa * r * sy);
    const isMajor = i % (Math.max(4, Math.round(steps / 8))) === 0;
    const col = flash > 0 ? mix(B[4], WHITE, flash * 0.85) : isMajor ? B[5] : B[3];
    p.blend(x, y, col, alpha * 0.92);
    if (isMajor && r >= 12) {
      const ix = Math.round(cx + ca * (r - 3)), iy = Math.round(cy + sa * (r - 3) * sy);
      bline(p, ix, iy, x, y, C[4], alpha * 0.82);
    }
  }

  // 内层天青光学副环
  const rIn = r * 0.72;
  const inSteps = Math.max(20, Math.round(rIn * 2.2));
  for (let i = 0; i < inSteps; i += 2) {
    const a = -rot * 1.3 + (i / inSteps) * TAU;
    p.blend(
      Math.round(cx + Math.cos(a) * rIn),
      Math.round(cy + Math.sin(a) * rIn * sy),
      C[4],
      alpha * 0.78
    );
  }

  // 四向游标指针
  for (let k = 0; k < 4; k++) {
    const a = rot + (k / 4) * TAU;
    const x0 = cx + Math.cos(a) * r * 0.45, y0 = cy + Math.sin(a) * r * 0.45 * sy;
    const x1 = cx + Math.cos(a) * r * 1.08, y1 = cy + Math.sin(a) * r * 1.08 * sy;
    bline(p, x0, y0, x1, y1, k % 2 === 0 ? B[5] : C[5], alpha * 0.72);
  }

  if (glowR > 0) p.glow(cx, cy, glowR, C[4], alpha * 0.30);
}
