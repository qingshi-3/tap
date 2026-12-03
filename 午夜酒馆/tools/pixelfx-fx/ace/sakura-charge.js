// 王牌小队 · 露西娅「剑势」充能：队员每打出一段伤害，斩中处飘起几片绯红樱花，绕一圈后拖着光尾飞向左上（流进剑势槽）。
// ready = 1（下一段就会触发追斩）时花瓣更多，并在原点上方聚成一朵转动的小樱花纹，闪一下。原点在斩中点。
import { Lights, Rng, fit, clamp, seg, smooth, ease, WHITE, TAU } from "../../core/index.js";
import { drawPetal, blossom, CRIMSON, SAKURA } from "./_sakura.js";

export const meta = {
  name: "Ace sakura charge",
  desc: "A few crimson sakura petals peel off the hit, circle once and streak away up-left trailing light; when ready, more petals gather into a spinning sakura sigil that flashes.",
  tags: ["buff", "charge", "sakura", "crimson", "one-shot", "ace"],
  size: [160, 132],
  origin: [100, 100],
  duration: 1.0,
  loop: false,
  fps: 30,
  bg: "dark",
  options: { palette: CRIMSON, petals: SAKURA, ready: 0, seed: 4 },
};

export function create(o) {
  const C = fit(o.palette, 8), S = fit(o.petals, 5), R = new Rng(o.seed);
  const ready = o.ready ? 1 : 0, N = ready ? 9 : 5;
  const lights = new Lights();
  // 每片花瓣：起飞时间、绕圈半径、相位、终点
  const ps = [];
  for (let i = 0; i < N; i++) {
    ps.push({
      t0: R.range(0, 0.12), a0: (i / N) * TAU + R.range(-0.3, 0.3), r: R.range(8, 16), spin: R.range(5, 8),
      ex: R.range(-92, -76), ey: R.range(-78, -64), size: R.range(0.5, 1.1), fl: R.range(0, TAU), vf: R.range(8, 14), tone: R.int(0, 2),
      hist: [],
    });
  }
  const FLY = ready ? 0.52 : 0.4; // 绕圈结束、开始飞走
  let t = 0, flashed = false;
  const pos = (q, tt) => {
    const u = tt - q.t0;
    if (u < 0) return null;
    // 先从原点旋出、升起，再沿弧线飞向左上
    const k = clamp(u / (FLY - q.t0)), a = q.a0 + q.spin * u, rr = q.r * ease.outCubic(k);
    const cx = 0, cy = -8 - 18 * ease.outCubic(k);
    const bx = cx + Math.cos(a) * rr, by = cy + Math.sin(a) * rr * 0.55;
    if (tt < FLY) return [bx, by];
    const f = ease.inCubic(clamp((tt - FLY) / 0.3));
    const mx = bx + (q.ex - bx) * f, my = by + (q.ey - by) * f - Math.sin(f * Math.PI) * 14;
    return [mx, my];
  };
  return {
    update(dt) {
      t += dt;
      if (!flashed && t >= 0.02) { flashed = true; lights.add(0, 0, 24, C[4], 0.5, 0.25); }
      lights.update(dt);
    },
    draw(p) {
      p.glow(0, -2, 18, C[4], 0.3 * (1 - smooth(0, 0.3, t)));
      // ready：聚成小樱花纹
      if (ready) {
        const u = t - 0.18, k = seg(u, 0, 0.12) * (1 - smooth(0.35, 0.6, u));
        if (k > 0) {
          const r = 12 * ease.outBack(seg(u, 0, 0.18));
          blossom(p, 0, -26, r, u * 3, u < 0.22 && u > 0.15 ? WHITE : C[6], k, S[2], 0.25 * k);
          p.glow(0, -26, 22, S[2], 0.35 * k);
        }
      }
      for (const q of ps) {
        const P0 = pos(q, t);
        if (!P0) continue;
        const end = t > FLY + 0.3, a = Math.min(1, (t - q.t0) / 0.06) * (end ? 0 : 1);
        if (!a) continue;
        // 光尾：前几帧位置的点
        if (t > FLY - 0.05) {
          for (let i = 1; i <= 6; i++) {
            const pp = pos(q, t - i * 0.016);
            if (!pp) break;
            p.blend(pp[0], pp[1], i < 2 ? C[6] : i < 4 ? C[5] : C[4], (1 - i / 7) * 0.9);
          }
        }
        const pal = q.tone === 0 ? S : q.tone === 1 ? [S[0], S[2], S[3], S[4], S[4]] : [S[0], C[3], C[4], S[2], S[3]];
        drawPetal(p, P0[0], P0[1], 4 + q.size * 2.4, 1.6 + q.size, q.fl + t * 3, q.fl + q.vf * t, pal, a);
        p.glow(P0[0], P0[1], 5, C[4], 0.3 * a);
      }
      lights.draw(p);
    },
  };
}
