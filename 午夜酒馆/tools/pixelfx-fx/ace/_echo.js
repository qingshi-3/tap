// 王牌小队 · 尤莉（NO.10 · 绯日舞者 · 回声）专属视觉母题库：
//   1. 落日珊瑚橙 × 晚霞玫金配色（暮紫底 #240818 → 霞粉 #ff5286 → 绯日珊瑚橙 #ff8c42 → 鸣铃暖金 #ffe078）
//   2. 飘舞羽衣丝带（drawSilkRibbon）：双金边流线宽绸带，随相位正弦翻卷（区别于刀弧与花瓣）
//   3. 神乐鸣铃与折扇（drawSuzuBell / drawSunFan）：金色神乐铃与八骨绯日舞扇 + 音律共鸣同心声波
import { clamp, lerp, TAU, WHITE, hex, mix } from "../../core/index.js";
import { bline, quadCurve } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const SUNSET_ECHO = [
  "#1e0714",
  "#4f1128",
  "#9e244a",
  "#eb4672",
  "#ff7b47",
  "#ffb35c",
  "#ffe58f",
  "#ffffff",
];

export const ECHO_SPARKS = ["#ffffff", "#ffe58f", "#ff8c42", "#eb4672"];
export const BELL_GOLD = ["#2b1806", "#6b3f10", "#b8741e", "#f0b43a", "#ffe484", "#fff9e0"].map(hex);

/** 绘制一条流光翻卷的舞者双金边羽衣绸带 */
export function drawSilkRibbon(p, x0, y0, cx, cy, x1, y1, halfW, phase, C, a = 1, flash = 0) {
  if (a <= 0.03) return;
  const N = 22;
  const top = [], bot = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, inv = 1 - u;
    const flutter = Math.sin(u * 7.5 - phase) * (halfW * 0.55);
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1 + flutter;
    const tx = 2 * inv * (cx - x0) + 2 * u * (x1 - cx);
    const ty = 2 * inv * (cy - y0) + 2 * u * (y1 - cy);
    const L = Math.hypot(tx, ty) || 1;
    const nx = -ty / L, ny = tx / L;
    // 绸带翻折处呈现立体宽窄变化
    const twist = 0.35 + 0.65 * Math.abs(Math.cos(u * 4.2 - phase * 0.7));
    const w = halfW * Math.sin(Math.min(1, u * 1.08) * Math.PI) * twist;
    top.push([x + nx * w, y + ny * w]);
    bot.push([x - nx * w, y - ny * w]);
  }
  const poly = top.concat(bot.slice().reverse());
  blendPoly(
    p,
    poly,
    (x, y) => {
      const c = ((Math.round(x) + Math.round(y)) & 2) ? C[4] : C[3];
      return flash > 0 ? mix(c, WHITE, flash * 0.8) : c;
    },
    a * 0.88
  );
  // 双侧金丝滚边
  for (let i = 0; i < N; i++) {
    bline(p, top[i][0], top[i][1], top[i + 1][0], top[i + 1][1], flash > 0.3 ? WHITE : C[6], a * 0.92);
    bline(p, bot[i][0], bot[i][1], bot[i + 1][0], bot[i + 1][1], C[5], a * 0.75);
  }
  p.glowLine(x0, y0, x1, y1, halfW + 4, C[4], 0.28 * a);
}

/** 绘制一枚金色神乐鸣铃（带铃口横缝与绯红垂穗） */
export function drawSuzuBell(p, cx, cy, r, sway, C, a = 1, flash = 0, glowR = 8) {
  if (a <= 0.03 || r < 2) return;
  const ir = Math.ceil(r);
  for (let dy = -ir; dy <= ir; dy++) {
    for (let dx = -ir; dx <= ir; dx++) {
      const d = Math.hypot(dx, dy);
      if (d > r + 0.4) continue;
      let col = d > r - 0.8 ? BELL_GOLD[1] : (dx + dy < -r * 0.25) ? BELL_GOLD[5] : (dx + dy < r * 0.3) ? BELL_GOLD[3] : BELL_GOLD[2];
      // 铃腹一字响口黑缝
      if (Math.abs(dy - 1) <= 0.6 && Math.abs(dx) <= r * 0.65) col = BELL_GOLD[0];
      if (flash > 0) col = mix(col, WHITE, flash * 0.8);
      p.blend(Math.round(cx + dx), Math.round(cy + dy), col, a);
    }
  }
  // 铃下绯红舞穗
  quadCurve(p, cx, cy + r, cx + sway * 0.6, cy + r + 4, cx + sway, cy + r + 8, C[3], a * 0.92);
  if (glowR > 0) p.glow(cx, cy, glowR, C[5], (0.3 + flash * 0.35) * a);
}

/** 绘制地面透视或正面的八骨绯日舞扇半圆花纹 */
export function drawSunFan(p, cx, cy, r, open, C, a = 1, sy = 1) {
  if (a <= 0.03 || r < 4) return;
  const span = Math.PI * 0.82 * clamp(open, 0.1, 1.08);
  const ribs = 7;
  for (let i = 0; i < ribs; i++) {
    const a0 = -Math.PI * 0.5 - span * 0.5 + (i / ribs) * span;
    const a1 = -Math.PI * 0.5 - span * 0.5 + ((i + 1) / ribs) * span;
    const pts = [
      [cx, cy],
      [cx + Math.cos(a0) * r, cy + Math.sin(a0) * r * sy],
      [cx + Math.cos(a1) * r, cy + Math.sin(a1) * r * sy],
    ];
    blendPoly(p, pts, i % 2 === 0 ? C[4] : C[3], a * 0.82);
    bline(p, cx, cy, pts[1][0], pts[1][1], C[6], a * 0.9);
  }
}
