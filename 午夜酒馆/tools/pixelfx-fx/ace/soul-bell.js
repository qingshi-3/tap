// 王牌小队 · 镇魂：一口紫铜小钟在空中摆动敲响，三圈紫色声波一圈圈荡开，几点魂光被声波压回地面。
// 原点在钟的位置（Boss 头顶）。
import { Particles, Lights, P, Rng, fit, sparkle, clamp, seg, smooth, ease, TAU, WHITE, mix } from "../../core/index.js";
import { blendPoly, strokePoly, xform } from "./_lib.js";

export const meta = {
  name: "Ace soul bell",
  desc: "A small violet bronze bell swings and tolls, three violet sound rings ripple outward, and stray soul motes are pressed back down.",
  tags: ["holy", "shadow", "bell", "seal", "status", "one-shot", "ace"],
  size: [128, 112],
  origin: [64, 48],
  duration: 1.2,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff", "#ffffff"],
    metal: ["#1e1206", "#4a2c08", "#86520c", "#c48412", "#f0b424", "#ffe066", "#fff6c4"], seed: 5 },
};

const TOLLS = [0.12, 0.32, 0.52];
// 钟：挂点在 (0, -10)，钟口在 y = 8
const BELL = [[-2, -10], [2, -10], [3, -8], [5, -5], [6, 2], [8, 6], [8, 8], [-8, 8], [-8, 6], [-6, 2], [-5, -5], [-3, -8]];

export function create(o) {
  const C = fit(o.palette, 8), M = fit(o.metal, 7), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] });
  const lights = new Lights();
  let t = 0, toll = 0;
  return {
    update(dt) {
      t += dt;
      while (toll < TOLLS.length && t >= TOLLS[toll]) {
        lights.add(0, 6, 30, C[5], 0.6, 0.2);
        for (let i = 0; i < 6; i++) { const a = R.range(0, TAU); ps.spawn(P.STAR, Math.cos(a) * 10, 6 + Math.sin(a) * 6, Math.cos(a) * 30, Math.sin(a) * 20 + 30, R.range(0.25, 0.45), C[6]); }
        toll++;
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      const a = seg(t, 0, 0.06) * (1 - smooth(0.7, 0.88, t));
      // 声波：每敲一下荡开一圈压扁的环
      for (const t0 of TOLLS) {
        if (t < t0 || t > t0 + 0.38) continue;
        const u = seg(t, t0, t0 + 0.38), r = 8 + ease.outCubic(u) * 50;
        for (let i = 0, n = Math.ceil(r * 5); i < n; i++) {
          const g = (i / n) * TAU, x = Math.cos(g) * r, y = 8 + Math.sin(g) * r * 0.45;
          p.dot(x, y, u < 0.3 ? WHITE : C[6], (1 - u) * (Math.sin(g) > 0 ? 1 : 0.6));
          if (i % 6 === 0) p.light(x, y, C[5], 0.35 * (1 - u));
        }
      }
      // 钟：阻尼摆动，每次敲击时角度最大
      const sw = Math.sin(t * 22) * 0.45 * Math.exp(-t * 2.2);
      const bell = xform(BELL, 0, -10, sw);
      blendPoly(p, bell, (x, y) => (x < 0 ? M[5] : M[4]), a);
      strokePoly(p, bell, M[2], a, M[6]);
      // 钟口一道亮边 + 挂绳
      p.line(bell[7][0], bell[7][1], bell[6][0], bell[6][1], C[6], a);
      p.line(0, -10, 0, -18, M[3], a);
      // 钟身一道紫色符纹
      const mid = xform([[-5, 0], [5, 0]], 0, -10, sw);
      p.line(mid[0][0], mid[0][1], mid[1][0], mid[1][1], C[5], a);
      p.glow(0, 0, 18, C[5], 0.3 * a);
      if (a > 0.3) sparkle(p, bell[4][0] - 2, bell[4][1] - 2, 2, M[6], M[5], 0.3 * a);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
