// 王牌小队 · 献祭：脚下亮起紫色祭阵，紫焰从脚下舔上身体，一团魂火从胸口挣脱、拖着尾巴升空离开。
// 原点在被献祭队员的脚下；队员本身的淡出由游戏端处理。
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, seg, smooth, ease, TAU, WHITE, mix, rand, cycle } from "../../core/index.js";

export const meta = {
  name: "Ace sacrifice",
  desc: "A violet ritual circle flares under the unit, soul fire licks up its body, and a wisp of soul tears free from the chest and streaks upward, trailing light.",
  tags: ["shadow", "soul", "sacrifice", "death", "one-shot", "ace"],
  size: [128, 192],
  origin: [64, 176],
  duration: 1.3,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: ["#140a26", "#2b1252", "#481c88", "#6b2cc0", "#9a48ec", "#c684ff", "#ecc8ff", "#ffffff"], seed: 4 },
};

const RING = 0.12, BURN0 = 0.06, BURN1 = 0.6, SOUL0 = 0.3, SOUL1 = 0.9, CHEST = -24;

// 魂火位置：从胸口出发，先慢后快往上，左右轻轻摆
const soulPos = (t) => {
  const u = seg(t, SOUL0, SOUL1), e = ease.inQuad(u);
  return [Math.sin(u * TAU * 1.2) * 5 * (1 - u * 0.5), CHEST - e * 130];
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[4]] });
  const lights = new Lights();
  let t = 0, emitted = 0, tore = false, gone = false;
  return {
    update(dt) {
      t += dt;
      // 紫焰：持续从身体下半部冒出的余烬和流光
      if (t > BURN0 && t < BURN1) {
        const want = Math.floor((t - BURN0) * 90);
        for (; emitted < want; emitted++) {
          const x = R.range(-11, 11), y = R.range(-30, 0);
          ps.spawn(P.EMBER, x, y, R.range(-10, 10), R.range(-70, -35), R.range(0.35, 0.7), emitted % 3 ? C[5] : C[6], 1);
          if (emitted % 2 === 0) ps.spawn(P.MOTE, x * 0.8, y, R.range(-6, 6), R.range(-120, -70), R.range(0.18, 0.3), C[6], 1);
        }
      }
      if (!tore && t >= SOUL0) {
        tore = true;
        lights.add(0, CHEST, 46, C[5], 0.7, 0.35);
        for (let i = 0; i < 14; i++) {
          const a = R.range(0, TAU), sp = R.range(60, 140);
          ps.spawn(P.SPARK, 0, CHEST, Math.cos(a) * sp, Math.sin(a) * sp - 30, R.range(0.2, 0.4), C[6]);
        }
      }
      if (!gone && t >= SOUL1 - 0.04) {
        gone = true;
        const [x, y] = soulPos(SOUL1 - 0.04);
        for (let i = 0; i < 10; i++) ps.spawn(P.STAR, x + R.range(-6, 6), y + R.range(-6, 6), R.range(-20, 20), R.range(-20, 10), R.range(0.25, 0.4), C[6], 1);
      }
      ps.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      const k = seg(t, 0, RING) * (1 - smooth(0.7, 1.1, t));
      band(p, 0, 0, 26, 0.2, 2, k * 0.9, C.slice(2, 8), (g) => Math.sin(g) < 0);
    },
    draw(p) {
      const ringK = seg(t, 0, RING) * (1 - smooth(0.7, 1.1, t));
      // 祭阵：近半圈 + 绕圈转动的符文刻痕 + 地面紫光
      band(p, 0, 0, 26, 0.2, 2, ringK * 0.9, C.slice(2, 8), (g) => Math.sin(g) >= 0, t < RING + 0.06);
      for (let i = 0; i < 10; i++) {
        const g = (i / 10) * TAU + t * 1.6, x = Math.cos(g) * 20, y = Math.sin(g) * 20 * 0.2;
        p.dot(x, y, i % 2 ? C[6] : C[5], ringK);
        p.dot(x, y - 1, C[4], ringK * 0.7);
      }
      p.glow(0, -2, 34, C[4], 0.25 * ringK);
      // 紫焰舌：几条半透明的火舌从脚下往上舔，越往上越细越淡
      const burn = seg(t, BURN0, BURN0 + 0.12) * (1 - smooth(BURN1 - 0.15, BURN1 + 0.1, t));
      if (burn > 0) {
        for (let j = 0; j < 5; j++) {
          const bx = -10 + j * 5, hgt = 22 + rand(j, 3) * 18, sw = Math.sin(t * 14 + j * 1.7);
          for (let s = 0; s < 8; s++) {
            const u = s / 7, x = bx + sw * u * 3, y = -u * hgt;
            p.disc(x, y, (1 - u) * 4 + 1, u < 0.3 ? C[6] : u < 0.7 ? C[5] : C[4], burn * 0.22 * (1 - u * 0.6));
          }
        }
        p.glow(0, -16, 26, C[5], 0.3 * burn);
      }
      // 魂火：亮核 + 拖尾
      if (t >= SOUL0 - 0.06 && t < SOUL1) {
        const pre = t < SOUL0 ? seg(t, SOUL0 - 0.06, SOUL0) : 1;
        // 拖尾：密集采样连成一道，越往后越细越淡
        const N = 28;
        for (let i = N; i >= 0; i--) {
          const [x, y] = soulPos(t - i * 0.009);
          const u = i / N, r = (1 - u) * 3.6 * pre + 0.4;
          p.disc(x, y, r, u < 0.15 ? WHITE : u < 0.45 ? C[6] : C[5], (1 - u) * 0.7 * pre);
          if (i % 6 === 0) p.light(x, y, C[5], 0.3 * (1 - u));
        }
        const [x, y] = soulPos(t);
        p.glow(x, y, 16, C[5], 0.5 * pre);
        sparkle(p, x, y, 2 + Math.round(pre * 2), C[6], C[5], 0.4);
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
