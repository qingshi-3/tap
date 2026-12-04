// 王牌小队 · 琳恩（NO.04 · 孤狼日蚀 · 补位）专属视觉母题库：
//   1. 黑日全食 × 荒野熔珀配色（漆黑蚀核 #050308 + 炽烈日冕橙金 #ff7a2e → #ffd866 → 白炽钻石环）
//   2. 全日蚀钻石环图元（drawSolarEclipse）：纯黑月轮遮蔽太阳、外围喷发不对称日珥火舌、单侧闪耀刺目白金「贝利珠钻石环」
//   3. 孤狼黑漆烈阳爪刃（drawEclipseFang）：黑核镶熔金双层弯弧狼牙斩（彻底取代旧版紫色传送门 + 普通突刺）
import { clamp, lerp, TAU, WHITE, hex, mix } from "../../core/index.js";
import { bline, quadCurve } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const SOLAR_FLARE = [
  "#070308",
  "#260908",
  "#63190c",
  "#b83814",
  "#f26c22",
  "#ffa83b",
  "#ffe484",
  "#ffffff",
];

export const ECLIPSE_SPARKS = ["#ffffff", "#ffe484", "#ff7a28", "#6e1c0a"];
export const VOID_CORE = hex("#050308");

/**
 * 绘制标志性的【全日蚀与钻石环（Baily's Beads / Diamond Ring）】：
 *   中心为纯粹吞光的黑日蚀核，外沿燃烧日冕光焰，并在 diamondAng 处绽放刺目十字钻石闪光！
 */
export function drawSolarEclipse(p, cx, cy, r, rot, C, a = 1, opts = {}) {
  if (a <= 0.03 || r < 2.5) return;
  const flash = clamp(opts.flash || 0);
  const diamondAng = opts.diamondAng ?? -0.65;
  const sy = opts.sy ?? 1;

  const glowR = opts.glowR != null ? opts.glowR : (r * 1.35 + 4);
  if (glowR > 0) p.glow(cx, cy, glowR, C[4], (0.36 + flash * 0.32) * a);
  const flares = 8;
  for (let i = 0; i < flares; i++) {
    const ang = rot + (i / flares) * TAU;
    const len = r * (i % 2 === 0 ? 1.46 : 1.26);
    const x0 = cx + Math.cos(ang) * (r * 0.92);
    const y0 = cy + Math.sin(ang) * (r * 0.92) * sy;
    const qx = cx + Math.cos(ang + 0.22) * (len * 0.85);
    const qy = cy + Math.sin(ang + 0.22) * (len * 0.85) * sy;
    const x1 = cx + Math.cos(ang + 0.08) * len;
    const y1 = cy + Math.sin(ang + 0.08) * len * sy;
    quadCurve(p, x0, y0, qx, qy, x1, y1, i % 2 === 0 ? C[6] : C[4], a * 0.88);
  }

  // 2) 金橙日冕亮环 + 内部纯黑吞光月核
  const ir = Math.ceil(r + 2);
  for (let dy = -ir; dy <= ir; dy++) {
    const ny = dy / Math.max(0.35, sy);
    for (let dx = -ir; dx <= ir; dx++) {
      const d = Math.hypot(dx, ny);
      if (d > r + 1.6) continue;
      if (d < r * 0.80) {
        p.blend(Math.round(cx + dx), Math.round(cy + dy), VOID_CORE, a * 0.96);
      } else {
        const rimT = clamp((d - r * 0.80) / (r * 0.34));
        let col = rimT < 0.35 ? WHITE : rimT < 0.7 ? C[6] : C[4];
        if (flash > 0.3) col = mix(col, WHITE, flash * 0.8);
        p.blend(Math.round(cx + dx), Math.round(cy + dy), col, a * (1 - rimT * 0.35));
      }
    }
  }

  // 3) 日蚀边缘标志性的「钻石环」十字耀斑
  const dx = cx + Math.cos(diamondAng) * (r * 0.92);
  const dy = cy + Math.sin(diamondAng) * (r * 0.92) * sy;
  const arm = Math.max(3, r * 0.52);
  bline(p, dx - arm, dy, dx + arm, dy, WHITE, a);
  bline(p, dx, dy - arm * 0.85, dx, dy + arm * 0.85, WHITE, a);
  p.glow(dx, dy, Math.max(5, r * 0.55), C[6], 0.65 * a);
}

/**
 * 绘制孤狼黑核熔金弯弧爪斩（中轴纯黑蚀影 + 外沿白炽日冕刃口）
 */
export function drawEclipseFang(p, x0, y0, cx, cy, x1, y1, halfW, C, a = 1, hot = 0) {
  if (a <= 0.03) return;
  const N = 18;
  const topPts = [];
  const botPts = [];
  for (let i = 0; i <= N; i++) {
    const u = i / N, inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = inv * inv * y0 + 2 * inv * u * cy + u * u * y1;
    const tx = 2 * inv * (cx - x0) + 2 * u * (x1 - cx);
    const ty = 2 * inv * (cy - y0) + 2 * u * (y1 - cy);
    const L = Math.hypot(tx, ty) || 1;
    const nx = -ty / L, ny = tx / L;
    const w = halfW * Math.sin(u * Math.PI);
    topPts.push([x + nx * w, y + ny * w]);
    botPts.push([x - nx * w * 0.55, y - ny * w * 0.55]);
  }
  const poly = topPts.concat(botPts.reverse());
  blendPoly(p, poly, hot > 0.45 ? WHITE : C[5], a * 0.92);
  // 内部刻一道深黑蚀影弧，形成强烈的黑日蚀刃反差
  quadCurve(p, x0, y0, cx, cy, x1, y1, VOID_CORE, a * 0.92);
  quadCurve(p, topPts[1][0], topPts[1][1], topPts[9][0], topPts[9][1], topPts[17][0], topPts[17][1], WHITE, a * 0.95);
  p.glowLine(x0, y0, x1, y1, halfW * 1.4 + 4, C[4], 0.36 * a);
}
