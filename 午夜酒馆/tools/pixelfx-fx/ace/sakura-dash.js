// 王牌小队 · 露西娅追斩前的冲刺：一阵绯红樱花风从左卷到右——几道 1px 速度线、贴地掠过的风痕，
// 沿路掀起的花瓣往后飘散。len 是冲刺距离（像素）。原点在起点脚下，朝右。
import { Rng, fit, clamp, seg, smooth, ease, WHITE } from "../../core/index.js";
import { Petals, bline, CRIMSON, SAKURA } from "./_sakura.js";

export const meta = {
  name: "Ace sakura dash",
  desc: "A crimson gust of speed lines rushes left to right along the floor, kicking up sakura petals that scatter backwards and drift down.",
  tags: ["move", "dash", "wind", "sakura", "crimson", "one-shot", "ace"],
  size: [308, 96],
  origin: [32, 80],
  duration: 1.1,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: CRIMSON, petals: SAKURA, len: 220, seed: 6 },
};

const RUN = 0.16; // 冲过去用的时间

export function create(o) {
  const C = fit(o.palette, 8), S = fit(o.petals, 5), R = new Rng(o.seed), L = clamp(o.len || 220, 60, 270);
  const petals = new Petals(R, { gravity: 40, drag: 2.6, sway: 14, floor: 2 });
  const lines = [];
  for (let i = 0; i < 9; i++) lines.push({ y: -R.range(4, 44), d: R.range(0, 0.06), len: R.range(30, 80), c: R.int(3, 6) });
  let t = 0, last = 0;
  const head = (tt) => L * ease.outCubic(seg(tt, 0, RUN));
  return {
    update(dt) {
      t += dt;
      // 冲刺头经过的地方掀起花瓣
      const h = head(t);
      while (last < h - 6) {
        last += 11;
        for (let k = 0; k < 1; k++)
          petals.add(last + R.range(-4, 4), -R.range(6, 40), -R.range(40, 140), -R.range(-10, 50), R.range(0.5, 0.9), R.range(0.25, 0.85));
      }
      petals.update(dt);
    },
    draw(p) {
      const h = head(t), fade = 1 - smooth(RUN, RUN + 0.3, t);
      if (fade > 0) {
        for (const ln of lines) {
          const hh = L * ease.outCubic(seg(t - ln.d, 0, RUN)), tl = Math.max(0, hh - ln.len * (1.4 - fade));
          if (hh <= 0) continue;
          bline(p, tl, ln.y, hh, ln.y, (u) => (u > 0.9 ? WHITE : C[ln.c]), (u) => fade * (0.2 + 0.8 * u));
        }
        // 贴地风痕
        bline(p, Math.max(0, h - 120), 0, h, 0, C[4], (u) => fade * u * 0.8);
        bline(p, Math.max(0, h - 70), -1, h, -1, C[6], (u) => fade * u * 0.6);
        p.glow(h, -22, 26, C[4], 0.4 * fade);
        p.glowLine(Math.max(0, h - 100), -22, h, -22, 10, C[3], 0.2 * fade);
      }
      petals.draw(p, S);
    },
  };
}
