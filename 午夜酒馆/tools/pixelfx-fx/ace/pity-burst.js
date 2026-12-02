// 王牌小队 · 必中：一颗金边骰子旋转着落定在 6 点，闪白，金色光芒和火花炸开，骰子轻轻浮着，最后升起淡去。
// 原点在骰子中心（放在出手队员头顶或厄运标签上）。
import { Particles, Lights, P, Rng, fit, flare, sparkle, clamp, seg, smooth, ease, TAU, WHITE, mix } from "../../core/index.js";
import { blendPoly, strokePoly } from "./_lib.js";

export const meta = {
  name: "Ace pity burst",
  desc: "A gold-rimmed die spins in and lands on six, a white flash, golden rays and sparks burst out, it bobs, then rises and fades.",
  tags: ["ui", "luck", "dice", "crit", "gold", "one-shot", "ace"],
  size: [144, 144],
  origin: [72, 72],
  duration: 1.15,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#1e1206", "#4a2c08", "#86520c", "#c48412", "#f0b424", "#ffe066", "#fff6c4", "#ffffff"], seed: 6 },
};

const LAND = 0.24, OUT0 = 0.62;
const PIPS6 = [[-5, -6], [-5, 0], [-5, 6], [4, -6], [4, 0], [4, 6]];

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [WHITE, C[6], C[5], C[4]] });
  const lights = new Lights();
  let t = 0, landed = false, popped = false;
  return {
    update(dt) {
      t += dt;
      if (!landed && t >= LAND) {
        landed = true;
        lights.add(0, 0, 44, C[5], 0.9, 0.35);
        lights.add(0, 0, 18, WHITE, 1, 0.1);
        for (let i = 0; i < 22; i++) {
          const a = R.range(0, TAU), sp = R.range(80, 190);
          ps.spawn(P.SPARK, Math.cos(a) * 6, Math.sin(a) * 6, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.2, 0.4), C[6]);
        }
        for (let i = 0; i < 8; i++) {
          const a = R.range(0, TAU), d = R.range(14, 26);
          ps.spawn(P.STAR, Math.cos(a) * d, Math.sin(a) * d, Math.cos(a) * 10, Math.sin(a) * 10, R.range(0.35, 0.55), C[6], 1, R.range(0, 0.15));
        }
      }
      // 消失：缩到一半时啵地化成几颗星
      if (!popped && smooth(OUT0, 0.86, t) >= 0.8) {
        popped = true;
        const yy = -0.8 * 18;
        for (let i = 0; i < 6; i++) { const a = (i / 6) * TAU; ps.spawn(P.STAR, Math.cos(a) * 3, yy + Math.sin(a) * 3, Math.cos(a) * 40, Math.sin(a) * 40, R.range(0.15, 0.25), C[6]); }
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      // 光环：落定时一圈往外扩的金环
      if (t >= LAND && t < LAND + 0.3) {
        const u = seg(t, LAND, LAND + 0.3);
        p.ring(0, 0, 8 + u * 30, 1.5, C[6], 1 - u);
        p.glowRing(0, 0, 8 + u * 30, 3, C[5], 0.3 * (1 - u));
      }
      if (t >= LAND && t < LAND + 0.14) flare(p, 0, 0, 30 * (1 - (t - LAND) / 0.14), 0.9, C.slice(3, 8));
      // 骰子：转进来（横向压扁模拟翻转），落定后轻轻浮动，最后上升淡出
      const inU = seg(t, 0, LAND);
      const spin = (1 - ease.outCubic(inU)) * TAU * 2.25;
      const sx = Math.max(0.12, Math.abs(Math.cos(spin)));
      const sc = t < LAND ? 0.5 + 0.5 * ease.outBack(inU) : 1;
      const out = smooth(OUT0, 0.86, t);
      const y = t < LAND ? -24 * (1 - ease.outCubic(inU)) : Math.sin((t - LAND) * 9) * 1.5 - out * 18;
      const a = out < 0.8 ? 1 : 0;
      const shrink = 1 - out * 0.7;
      const H = 13 * sc * shrink, W = 13 * sc * sx * shrink;
      // 立体：右下一块暗色侧面
      const side = [[-W + 3, y + H], [W, y + H - 3], [W + 3, y + H], [W + 1, y + H + 3], [-W + 3, y + H + 3]];
      blendPoly(p, side, C[3], a);
      const face = [[-W, y - H + 2], [-W + 2, y - H], [W - 2, y - H], [W, y - H + 2], [W, y + H - 2], [W - 2, y + H], [-W + 2, y + H], [-W, y + H - 2]];
      const white = t >= LAND && t < LAND + 0.06;
      blendPoly(p, face, (x, yy) => (white ? WHITE : yy < y - 2 ? C[7] : C[6]), 0.95 * a);
      strokePoly(p, face, C[3], a, C[5]);
      // 下沿一道暗边，有立体感
      p.line(-W + 2, y + H + 1, W - 2, y + H + 1, C[2], a);
      if (sx > 0.45 && !white) for (const [px, py] of PIPS6) {
        const X = px * sc * sx * shrink, Y = y + py * sc * shrink;
        // 点数：2x2 深色凹点，左上一个亮点
        p.dot(X, Y, C[1], a); p.dot(X + 1, Y, C[1], a * sx); p.dot(X, Y + 1, C[1], a); p.dot(X + 1, Y + 1, C[2], a * sx);
        p.dot(X - 1, Y - 1, WHITE, a * 0.6);
      }
      p.glow(0, y, 20, C[5], 0.35 * a);
      if (t > LAND + 0.1 && t < OUT0 + 0.1) sparkle(p, W - 1, y - H + 1, 2 + Math.round(Math.sin((t - LAND) * 12) * 1.5 + 1.5), C[6], C[5], 0.4 * a);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
