// 王牌小队 · 碎冰：冰壳上裂纹一闪而过，整块炸开，碎冰片四散翻滚、落地弹跳后化掉，冷雾和细雪慢慢散去。
// 原点在目标脚下，和 ace/frozen-loop 的冰壳同一位置。
import { Particles, Bits, Lights, P, B, Rng, fit, flare, bolt, clamp, seg, smooth, TAU, WHITE } from "../../core/index.js";
import { drawShell, floorFrost, shellPts, SHELL_H, SHELL_W } from "./_lib.js";

export const meta = {
  name: "Ace ice break",
  desc: "Cracks race across the ice shell, it bursts: shards tumble out, bounce on the floor and melt, cold mist and snow settle away.",
  tags: ["ice", "shatter", "break", "one-shot", "ace"],
  size: [264, 208],
  origin: [132, 184],
  duration: 1.3,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: ["#0c1430", "#162c5c", "#1f4f94", "#2f7fcc", "#58b4ec", "#9bdcff", "#d8f4ff", "#ffffff"], seed: 9 },
};

const CRACK = 0.12, MID_Y = -52;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ground = () => 0;
  const ps = new Particles({ rng: R, ground, sparks: [WHITE, C[6], C[5], C[4]] });
  const bits = new Bits({ ground });
  const lights = new Lights();
  // 裂纹：从中间往四周劈开
  const cracks = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 6) * TAU + R.range(-0.3, 0.3), L = R.range(28, 46);
    cracks.push(bolt(R, 0, MID_Y, Math.cos(a) * L * 0.8, MID_Y + Math.sin(a) * L, { jag: 0.3, depth: 3 }));
  }
  // 大冰片：冰壳按晶面切成三角块（中心→相邻两个顶点），碎开时各自飞出、旋转、下落
  const P0 = shellPts(), pieces = [];
  for (let i = 0; i < P0.length; i++) {
    const a = P0[i], b = P0[(i + 1) % P0.length], c = [R.range(-6, 6), MID_Y + R.range(-8, 8)];
    const cx = (a[0] + b[0] + c[0]) / 3, cy = (a[1] + b[1] + c[1]) / 3, dx = cx, dy = cy - MID_Y, L = Math.hypot(dx, dy) || 1, sp = R.range(60, 130);
    pieces.push({ v: [a, b, c].map(([x, y]) => [(x - cx) * 0.72, (y - cy) * 0.72]), x: cx, y: cy, vx: (dx / L) * sp, vy: (dy / L) * sp - R.range(30, 90), a: 0, va: R.range(-7, 7) });
  }
  let t = 0, burst = false;
  return {
    update(dt) {
      t += dt;
      if (!burst && t >= CRACK) {
        burst = true;
        lights.add(0, MID_Y, 80, C[5], 0.9, 0.4);
        lights.add(0, MID_Y, 30, WHITE, 1, 0.12);
        const pts = shellPts();
        // 冰片：从冰壳表面各处飞出，大小不一，翻滚、落地、弹一下
        for (let i = 0; i < 30; i++) {
          const [ax, ay] = pts[i % pts.length], [bx, by] = pts[(i + 1) % pts.length], u = R.next();
          const x = (ax + (bx - ax) * u) * R.range(0.3, 1), y = (ay + (by - ay) * u) * R.range(0.4, 1) - 4;
          const dx = x, dy = y - MID_Y, L = Math.hypot(dx, dy) || 1, sp = R.range(70, 190);
          bits.add({ kind: B.SHARD, x, y, vx: (dx / L) * sp, vy: (dy / L) * sp - R.range(40, 120), a: R.range(0, TAU), va: R.range(-14, 14),
            kind: R.next() < 0.45 ? B.CHUNK : B.SHARD, s: R.range(2.5, 6), c: R.next() < 0.3 ? WHITE : C[R.int(5, 7)], ramp: C.slice(2, 8), g: 1, drag: 0.4, bounce: 0.35, life: R.range(0.7, 1.15) });
        }
        for (let i = 0; i < 26; i++) {
          const a = R.range(0, TAU), sp = R.range(120, 260);
          ps.spawn(P.SPARK, Math.cos(a) * 10, MID_Y + Math.sin(a) * 20, Math.cos(a) * sp, Math.sin(a) * sp - 60, R.range(0.2, 0.45), C[6]);
        }
        for (let i = 0; i < 18; i++) ps.spawn(P.FLAKE, R.range(-50, 50), R.range(-110, -20), R.range(-20, 20), R.range(-10, 20), R.range(0.6, 1.1), i % 2 ? WHITE : C[6], R.range(1, 2));
      }
      if (burst) for (const q of pieces) {
        q.vy += 520 * dt; q.vx *= 1 - 0.8 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.a += q.va * dt;
        // 落地：弹一下、减速
        if (q.y > -3 && q.vy > 0) { q.y = -3; q.vy *= -0.3; q.vx *= 0.6; q.va *= 0.5; }
      }
      ps.update(dt);
      bits.update(dt);
      lights.update(dt);
    },
    draw(p) {
      // 碎之前：冰壳还在，裂纹从中间快速爬出去
      if (t < CRACK) {
        const k = seg(t, 0, CRACK);
        drawShell(p, C, { a: 1, fill: 0.14, white: k > 0.75 ? (k - 0.75) * 3 : 0 });
        for (const path of cracks) {
          const n = Math.max(2, Math.ceil(path.length * k));
          p.polyline(path.slice(0, n), WHITE, 1);
          p.glowLine(path[0][0], path[0][1], path[n - 1][0], path[n - 1][1], 4, C[6], 0.35);
        }
      } else if (t < CRACK + 0.1) {
        flare(p, 0, MID_Y, 34 * (1 - (t - CRACK) / 0.1), 0.9, C.slice(3, 8));
      }
      // 大冰片：亮边 + 半透明冰面，0.45 秒内化掉
      if (t >= CRACK && t < CRACK + 0.4) {
        const k = 1 - seg(t, CRACK + 0.12, CRACK + 0.4);
        for (const q of pieces) {
          const ca = Math.cos(q.a), sa = Math.sin(q.a);
          const v = q.v.map(([x, y]) => [q.x + x * ca - y * sa, q.y + x * sa + y * ca]);
          // 冰面：真正的半透明（不用抖动网点）
          const xs = v.map((q) => q[0]), ys = v.map((q) => q[1]);
          const side = (ax, ay, bx, by, x, y) => (bx - ax) * (y - ay) - (by - ay) * (x - ax);
          for (let y = Math.floor(Math.min(...ys)); y <= Math.ceil(Math.max(...ys)); y++)
            for (let x = Math.floor(Math.min(...xs)); x <= Math.ceil(Math.max(...xs)); x++) {
              const s0 = side(v[0][0], v[0][1], v[1][0], v[1][1], x, y), s1 = side(v[1][0], v[1][1], v[2][0], v[2][1], x, y), s2 = side(v[2][0], v[2][1], v[0][0], v[0][1], x, y);
              if ((s0 >= 0 && s1 >= 0 && s2 >= 0) || (s0 <= 0 && s1 <= 0 && s2 <= 0)) p.blend(x, y, C[5], 0.22 * k);
            }
          for (let j = 0; j < 3; j++) p.line(v[j][0], v[j][1], v[(j + 1) % 3][0], v[(j + 1) % 3][1], j === 0 ? WHITE : C[6], k);
          p.light(q.x, q.y, C[5], 0.25 * k);
        }
      }
      floorFrost(p, C, 44 * (1 - smooth(0.5, 1.2, t)), 1 - smooth(0.6, 1.25, t), 7);
      bits.draw(p);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
