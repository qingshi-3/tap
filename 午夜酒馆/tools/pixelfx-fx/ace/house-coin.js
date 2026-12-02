// 王牌小队 · 庄家：一枚金币被弹起、翻转着上升又落下，落定时翻成暗紫色的一面，一缕暗烟和紫色火花冒出。
// 原点在金币落点（Boss 头顶附近）。
import { Particles, Lights, P, Rng, fit, sparkle, clamp, seg, smooth, ease, TAU, WHITE, mix } from "../../core/index.js";
import { blendPoly } from "./_lib.js";

export const meta = {
  name: "Ace house coin",
  desc: "A gold coin flips up and tumbles down, landing dark side up: the gold drains to violet, a wisp of dark smoke and violet sparks rise.",
  tags: ["luck", "coin", "curse", "gold", "one-shot", "ace"],
  size: [96, 112],
  origin: [48, 84],
  duration: 1.2,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#1e1206", "#4a2c08", "#86520c", "#c48412", "#f0b424", "#ffe066", "#fff6c4", "#ffffff"],
    dark: ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff"], seed: 7 },
};

const LAND = 0.42;

export function create(o) {
  const G = fit(o.palette, 8), V = fit(o.dark, 7), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, sparks: [WHITE, V[6], V[5], V[4]] });
  const lights = new Lights();
  let t = 0, landed = false;
  return {
    update(dt) {
      t += dt;
      if (!landed && t >= LAND) {
        landed = true;
        lights.add(0, -8, 34, V[5], 0.7, 0.3);
        for (let i = 0; i < 12; i++) ps.spawn(P.SPARK, R.range(-6, 6), -8, R.range(-70, 70), R.range(-120, -40), R.range(0.2, 0.4), V[6]);
        for (let i = 0; i < 3; i++) ps.spawn(P.SMOKE, R.range(-4, 4), -10, R.range(-6, 6), R.range(-30, -16), R.range(0.5, 0.7), V[2], R.range(3, 5));
      }
      ps.update(dt);
      lights.update(dt);
    },
    draw(p) {
      const u = seg(t, 0, LAND);
      // 抛物线：先上后下；翻转 3.5 圈，落定时停在暗面
      const y = t < LAND ? -8 - 46 * Math.sin(u * Math.PI) : -8 + Math.sin((t - LAND) * 30) * 2 * (1 - seg(t, LAND, LAND + 0.15));
      const spin = t < LAND ? u * TAU * 3.5 : TAU * 3.5;
      const cs = Math.cos(spin), rx = Math.max(1, Math.abs(cs) * 9), ry = 9;
      const darkSide = cs < 0 || t >= LAND;
      const drain = seg(t, LAND, LAND + 0.18);
      const a = 1 - smooth(0.68, 0.84, t);
      const pts = [];
      for (let i = 0; i < 20; i++) { const g = (i / 20) * TAU; pts.push([Math.cos(g) * rx, y + Math.sin(g) * ry]); }
      const base = darkSide && t >= LAND ? (x, yy) => mix(yy < y ? G[6] : G[5], yy < y ? V[4] : V[3], drain) : darkSide ? (x, yy) => (yy < y ? V[4] : V[3]) : (x, yy) => (yy < y ? G[6] : G[5]);
      blendPoly(p, pts, base, a);
      // 边缘：金边，落定后也慢慢变紫
      for (let i = 0; i < 20; i++) {
        const [x0, y0] = pts[i], [x1, y1] = pts[(i + 1) % 20];
        p.line(x0, y0, x1, y1, i < 10 ? mix(G[3], V[2], darkSide ? Math.max(drain, t < LAND ? 1 : 0) : 0) : mix(G[7], V[5], darkSide ? Math.max(drain, t < LAND ? 1 : 0) : 0), a);
      }
      // 面上的图案：金面一颗星，暗面一道裂痕
      if (rx > 4) {
        if (!darkSide) { p.dot(0, y - 3, G[7], a); p.dot(-1, y, G[7], a); p.dot(1, y, G[7], a); p.dot(0, y, WHITE, a); p.dot(0, y + 3, G[7], a); p.dot(-3, y, G[7], a); p.dot(3, y, G[7], a); }
        else { p.line(-rx * 0.5, y - 4, 0, y, V[0], a); p.line(0, y, rx * 0.3, y + 5, V[0], a); p.line(0, y, rx * 0.5, y - 2, V[1], a); }
      }
      p.glow(0, y, 18, darkSide ? V[4] : G[5], 0.35 * a);
      if (!darkSide && t < LAND) sparkle(p, rx * 0.6, y - 5, 2, G[6], G[5], 0.4);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
