// 王牌小队 · 剑灵：地上裂开一圈紫色灵阵，一把半透明的灵剑剑柄朝上缓缓升起，转平剑尖，拖着残影向右突刺而出。
// 原点在出战位脚下，朝右。
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { blendPoly, strokePoly, xform } from "./_lib.js";

export const meta = {
  name: "Ace spirit rise",
  desc: "A violet summoning ring splits the floor, a translucent spirit sword rises hilt-first, swings level and lunges forward trailing afterimages.",
  tags: ["shadow", "summon", "sword", "spirit", "one-shot", "ace"],
  size: [248, 120],
  origin: [56, 104],
  duration: 1.0,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff", "#ffffff"], seed: 2 },
};

const RISE0 = 0.06, RISE1 = 0.34, TURN = 0.44, DASH = 0.6, HOLD_Y = -34;

// 剑：竖直、剑尖朝下，原点在剑的中心。长 44。
const BLADE = [[-2.5, -10], [2.5, -10], [2.5, 16], [0, 22], [-2.5, 16]];
const GUARD = [[-8, -12], [8, -12], [8, -10], [-8, -10]];
const GRIP = [[-1.5, -20], [1.5, -20], [1.5, -12], [-1.5, -12]];
const POMMEL = [[-3, -23], [3, -23], [3, -20], [-3, -20]];

function swordAt(t) {
  // 返回剑心位置和角度：升起时剑尖朝下，转平后剑尖朝右，突刺
  if (t < TURN) return { x: 0, y: HOLD_Y + 40 * (1 - ease.outCubic(seg(t, RISE0, RISE1))), a: 0 };
  if (t < DASH) { const u = ease.outBack(seg(t, TURN, DASH - 0.04)); return { x: -6 * u, y: HOLD_Y, a: -Math.PI / 2 * u }; }
  const u = ease.inQuad(seg(t, DASH, 0.78));
  return { x: -6 + u * 170, y: HOLD_Y + u * 4, a: -Math.PI / 2 };
}

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[4]] });
  const lights = new Lights();
  let t = 0, dashed = false, mot = 0;
  return {
    update(dt) {
      t += dt;
      if (t > RISE0 && t < RISE1) {
        const want = Math.floor((t - RISE0) * 60);
        for (; mot < want; mot++) ps.spawn(P.MOTE, R.range(-12, 12), -1, R.range(-4, 4), R.range(-90, -50), R.range(0.2, 0.35), C[6]);
      }
      if (!dashed && t >= DASH) {
        dashed = true;
        lights.add(10, HOLD_Y, 40, C[5], 0.7, 0.25);
        for (let i = 0; i < 12; i++) ps.spawn(P.SPARK, 0, HOLD_Y + R.range(-4, 4), R.range(-120, -40), R.range(-60, 60), R.range(0.15, 0.3), C[6]);
      }
      ps.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      const k = seg(t, 0, 0.12) * (1 - smooth(0.55, 0.8, t));
      band(p, 0, 0, 18 * ease.outBack(seg(t, 0, 0.14)), 0.22, 2, k, C.slice(2, 8), (g) => Math.sin(g) < 0);
    },
    draw(p) {
      const k = seg(t, 0, 0.12) * (1 - smooth(0.55, 0.8, t));
      const r = 18 * ease.outBack(seg(t, 0, 0.14));
      band(p, 0, 0, r, 0.22, 2, k, C.slice(2, 8), (g) => Math.sin(g) >= 0, t < 0.1);
      p.glow(0, -2, 26, C[4], 0.3 * k);
      // 残影：突刺时前几帧的位置
      const drawSword = (s, a, ghost) => {
        const parts = [BLADE, GUARD, GRIP, POMMEL].map((pp) => xform(pp, 0, 0, s.a, 1, 1, s.x, s.y));
        for (const pp of parts) {
          // 地面以下的部分不画（剑从地里升起）
          const vis = pp.filter((q) => q[1] <= 0).length;
          if (!vis) continue;
          blendPoly(p, pp.map(([x, y]) => [x, Math.min(y, 0)]), ghost ? C[5] : C[6], (ghost ? 0.25 : 0.45) * a);
          strokePoly(p, pp.map(([x, y]) => [x, Math.min(y, 0)]), ghost ? C[5] : C[6], a, WHITE);
        }
        p.glow(s.x, s.y, 14, C[5], 0.35 * a);
      };
      if (t >= RISE0 && t < 0.8) {
        const fade = 1 - smooth(0.72, 0.8, t);
        if (t > DASH) for (let i = 4; i >= 1; i--) drawSword(swordAt(t - i * 0.025), fade * (1 - i / 5) * 0.8, true);
        drawSword(swordAt(t), fade, false);
        if (t > TURN - 0.02 && t < DASH) { const s = swordAt(t); sparkle(p, s.x + 22, s.y, 3, C[6], C[5], 0.5); }
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
