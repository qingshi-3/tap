// 王牌小队 · 残血破绽：一面六角护盾亮起，一道血红裂纹从上劈到下，护盾裂成两半向两边歪倒、碎落，红色火花溅出。
// 原点在护盾中心（小队前方）。
import { Particles, Bits, Lights, P, B, Rng, fit, bolt, clamp, seg, smooth, ease, TAU, WHITE, mix, hex, ngon } from "../../core/index.js";
import { blendPoly, strokePoly, xform } from "./_lib.js";

export const meta = {
  name: "Ace shield crack",
  desc: "A hexagonal shield flares up, a blood-red crack splits it top to bottom, the halves tilt apart and crumble, red sparks spray.",
  tags: ["shield", "break", "crack", "blood", "status", "one-shot", "ace"],
  size: [128, 128],
  origin: [64, 60],
  duration: 0.75,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: ["#0c1430", "#162c5c", "#1f4f94", "#2f7fcc", "#58b4ec", "#9bdcff", "#d8f4ff", "#ffffff"],
    blood: ["#14040a", "#3a0a14", "#6a101c", "#a01824", "#d42a30", "#ff5a50", "#ff9a8a"], seed: 8 },
};

const CRACK0 = 0.1, SPLIT = 0.2;

export function create(o) {
  const C = fit(o.palette, 8), Rd = fit(o.blood, 7), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 40, sparks: [WHITE, Rd[6], Rd[5], Rd[4]] });
  const bits = new Bits({ ground: () => 40 });
  const lights = new Lights();
  const hexPts = ngon(0, 0, 26, 6, Math.PI / 6);
  // 裂纹路径：从顶点劈到底点
  const crack = bolt(R, 0, -26, 0, 26, { jag: 0.38, depth: 4 });
  const left = [...crack.map(([x, y]) => [x, y]), [-22.5, 13], [-22.5, -13]];
  const right = [...crack.map(([x, y]) => [x, y]), [22.5, 13], [22.5, -13]].reverse();
  let t = 0, split = false;
  return {
    update(dt) {
      t += dt;
      if (!split && t >= SPLIT) {
        split = true;
        lights.add(0, 0, 50, Rd[5], 0.8, 0.3);
        for (let i = 0; i < 20; i++) {
          const yy = R.range(-24, 24), side = R.sign();
          ps.spawn(P.SPARK, 0, yy, side * R.range(60, 170), R.range(-90, 30), R.range(0.2, 0.4), Rd[6]);
        }
        for (let i = 0; i < 14; i++) bits.add({ kind: B.SHARD, x: R.range(-4, 4), y: R.range(-20, 20), vx: R.sign() * R.range(30, 110), vy: R.range(-80, 0),
          a: R.range(0, TAU), va: R.range(-12, 12), s: R.range(1.5, 3.5), c: R.next() < 0.5 ? C[6] : Rd[5], g: 1, bounce: 0.3, life: R.range(0.35, 0.55) });
      }
      ps.update(dt);
      bits.update(dt);
      lights.update(dt);
    },
    draw(p) {
      const appear = ease.outBack(seg(t, 0, 0.08));
      if (t < SPLIT) {
        const pts = xform(hexPts, 0, 0, 0, appear, appear);
        const redK = seg(t, CRACK0, SPLIT);
        blendPoly(p, pts, (x, y) => (y < -6 ? C[5] : C[4]), 0.3);
        // 内圈斜面：一圈小一号的六边形，上半亮、下半暗
        const inner = xform(hexPts, 0, 0, 0, appear * 0.78, appear * 0.78);
        strokePoly(p, inner, mix(C[3], Rd[3], redK), 0.9, mix(C[6], Rd[6], redK));
        blendPoly(p, inner.filter((q, i) => i < 4), C[6], 0.12);
        strokePoly(p, pts, mix(C[6], Rd[5], redK), 1, WHITE);
        // 盾面中心的十字铆钉
        p.dot(0, 0, mix(C[7], Rd[6], redK), 1); p.dot(-1, 0, C[5], 1); p.dot(1, 0, C[5], 1); p.dot(0, -1, C[6], 1); p.dot(0, 1, C[4], 1);
        p.glow(0, 0, 30, mix(C[4], Rd[4], redK), 0.3);
        if (t >= CRACK0) {
          const n = Math.max(2, Math.ceil(crack.length * seg(t, CRACK0, SPLIT - 0.03)));
          p.polyline(crack.slice(0, n), WHITE, 1);
          for (let i = 0; i < n; i++) p.dot(crack[i][0] + 1, crack[i][1], Rd[5], 1);
          p.glowLine(crack[0][0], crack[0][1], crack[n - 1][0], crack[n - 1][1], 5, Rd[5], 0.5);
        }
      } else if (t < SPLIT + 0.45) {
        const u = seg(t, SPLIT, SPLIT + 0.45), e = ease.outCubic(u), k = 1 - smooth(0.35, 1, u);
        for (const [half, s] of [[left, -1], [right, 1]]) {
          const pts = xform(half, 0, 26, s * e * 0.5, 1, 1, s * e * 12, e * e * 18);
          blendPoly(p, pts, Rd[4], 0.25 * k);
          strokePoly(p, pts, Rd[5], k, Rd[6]);
        }
        p.glow(0, 0, 34, Rd[4], 0.35 * (1 - u));
      }
      bits.draw(p);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
