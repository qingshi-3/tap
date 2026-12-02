// 王牌小队 · 冻住（循环）：冰壳静静封住目标，高光沿冰面慢慢扫过，棱角上闪星，细雪飘落，脚下一圈冷光和霜。
// 接在 ace/freeze-encase 之后播，碎冰时换成 ace/ice-break。原点在目标脚下。
import { fit, cycle, sparkle, clamp, TAU, WHITE, rand } from "../../core/index.js";
import { drawShell, floorFrost, shellPts, SHELL_H } from "./_lib.js";

export const meta = {
  name: "Ace frozen loop",
  desc: "The target sits sealed in a faceted ice shell: a slow glint sweeps up the ice, stars twinkle on its corners, fine snow drifts down, cold light and frost pool at its feet.",
  tags: ["ice", "frozen", "status", "loop", "ace"],
  size: [144, 152],
  origin: [72, 136],
  duration: 2,
  loop: true,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: ["#0c1430", "#162c5c", "#1f4f94", "#2f7fcc", "#58b4ec", "#9bdcff", "#d8f4ff", "#ffffff"], seed: 5 },
};

export function draw(p, t, o) {
  const C = fit(o.palette, 8), ph = t / meta.duration;
  // 冷光地池
  p.glow(0, -6, 52, C[4], 0.14);
  floorFrost(p, C, 44, 0.9, 7);
  // 冰壳：一次循环扫一遍高光（前 60% 扫，后 40% 歇着）
  const g = ph < 0.6 ? ph / 0.6 : -1;
  drawShell(p, C, { a: 1, fill: 0.14, glint: g, shimmer: ph });
  // 棱角上轮流闪星
  const pts = shellPts();
  for (let i = 0; i < pts.length; i++) {
    const q = (ph * 2 + i * 0.37) % 1;
    if (q < 0.18 && pts[i][1] < -10) {
      const k = Math.sin((q / 0.18) * Math.PI);
      sparkle(p, pts[i][0], pts[i][1], Math.round(1 + k * 3), C[6], C[5], 0.4 * k);
    }
  }
  // 细雪：无缝循环的飘落
  cycle(t, meta.duration, 16, 11, meta.duration, (age, L, r) => {
    const u = age / L, r1 = r.next(), r2 = r.next(), r3 = r.next(), r4 = r.next();
    const x = -46 + r1 * 92 + Math.sin((u + r2) * TAU) * 3;
    const y = -132 + u * 136;
    const a = clamp(Math.min(u, 1 - u) * 6);
    p.dot(x, y, r3 < 0.4 ? WHITE : C[6], a);
    if (r4 < 0.3) p.light(x, y, C[5], 0.2 * a);
  });
  // 寒雾：底部两团半透明冷雾，左右轻轻漂
  for (let k = 0; k < 3; k++) {
    const s = Math.sin((ph + k / 3) * TAU);
    p.disc(-26 + k * 26 + s * 4, -4, 9 + k % 2 * 3, C[6], 0.08);
  }
}
