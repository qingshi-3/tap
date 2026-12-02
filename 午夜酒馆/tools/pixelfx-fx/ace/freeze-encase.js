// 王牌小队 · 冻结：寒气向目标收拢，脚下冰晶炸开，一层多面冰壳从下往上把目标封住，闪白后静住。
// 原点在目标脚下。冻住期间由 ace/frozen-loop 接手。
import { Particles, Lights, P, Rng, fit, crystal, band, flare, sparkle, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { drawShell, floorFrost, SHELL_H } from "./_lib.js";

export const meta = {
  name: "Ace freeze encase",
  desc: "Cold streaks converge on the target, ice crystals burst from the floor and a faceted shell climbs up and seals it; a white flash, a flare, then it holds.",
  tags: ["ice", "freeze", "status", "one-shot", "ace"],
  size: [160, 160],
  origin: [80, 144],
  duration: 1.0,
  loop: false,
  fps: 30,
  bg: "ground",
  actor: 2,
  options: { palette: ["#0c1430", "#162c5c", "#1f4f94", "#2f7fcc", "#58b4ec", "#9bdcff", "#d8f4ff", "#ffffff"], seed: 3 },
};

const GATHER = 0.2, SEAL = 0.36, FADE0 = 0.72;
const CORE_Y = -52;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: [WHITE, C[6], C[5], C[4]] });
  const lights = new Lights();
  // 收拢的寒气：从外圈射向身体中心
  for (let i = 0; i < 26; i++) {
    const a = R.range(0, TAU), d = R.range(52, 70), sp = R.range(150, 230);
    const x = Math.cos(a) * d, y = CORE_Y + Math.sin(a) * d * 0.8;
    ps.spawn(P.STREAK, x, y, -Math.cos(a) * sp, -Math.sin(a) * sp * 0.8, R.range(0.16, 0.22), i % 3 ? C[6] : WHITE, 1, R.range(0, 0.06));
  }
  // 脚下冰晶：前后两排，前排高亮，后排暗
  const crystals = [];
  for (let i = 0; i < 9; i++) {
    const back = i % 2 === 1, x = -40 + i * 10 + R.range(-3, 3);
    crystals.push({ x, back, h: (back ? 14 : 20) + R.range(0, 16) * (1 - Math.abs(x) / 48), w: R.range(6, 10), lean: x * 0.12 + R.range(-2, 2), d: R.range(0, 0.06) });
  }
  let t = 0, burst = false;
  return {
    update(dt) {
      t += dt;
      if (!burst && t >= SEAL) {
        burst = true;
        lights.add(0, CORE_Y, 70, C[5], 0.8, 0.45);
        lights.add(0, CORE_Y, 26, WHITE, 0.9, 0.18);
        for (let i = 0; i < 28; i++) {
          const a = R.range(0, TAU), sp = R.range(90, 220);
          ps.spawn(P.SPARK, Math.cos(a) * 20, CORE_Y + Math.sin(a) * 34, Math.cos(a) * sp, Math.sin(a) * sp - 40, R.range(0.25, 0.5), C[6]);
        }
        for (let i = 0; i < 14; i++) ps.spawn(P.FLAKE, R.range(-36, 36), R.range(-100, -10), R.range(-14, 14), R.range(-30, 4), R.range(0.5, 0.65), i % 2 ? WHITE : C[6], R.range(1, 2));
        for (let i = 0; i < 6; i++) ps.spawn(P.VAPOUR, R.range(-30, 30), -3, R.range(-18, 18), R.range(-14, -4), R.range(0.5, 0.65), C[6], R.range(5, 8));
      }
      ps.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      // 后排冰晶
      const grow = ease.outBack(seg(t, GATHER, SEAL));
      const fade = 1 - smooth(FADE0, 0.98, t);
      for (const c of crystals) if (c.back) crystal(p, c.x, 0, c.h * clamp(grow - c.d * 4) * 0.85, c.w, c.lean, C.slice(0, 7), { a: fade * 0.85 });
    },
    draw(p) {
      const fade = 1 - smooth(FADE0, 0.98, t);
      // 收拢阶段：身体中心的寒光越来越亮
      if (t < SEAL) {
        const g = seg(t, 0, SEAL);
        p.glow(0, CORE_Y, 18 + g * 30, C[5], 0.15 + g * 0.35);
        if (t > GATHER) sparkle(p, 0, CORE_Y, 2 + g * 5, C[6], C[5], 0.5);
      }
      // 地面霜
      floorFrost(p, C, 46 * clamp(seg(t, GATHER - 0.04, SEAL) * 1.2), fade, 7);
      if (t > GATHER) band(p, 0, 0, 30 + seg(t, GATHER, SEAL + 0.2) * 22, 0.18, 2, fade * (1 - seg(t, SEAL, SEAL + 0.4)) * 0.8, C.slice(2, 8), (g) => Math.sin(g) > 0);
      // 冰壳：从下往上长出来，封顶时闪白
      const reveal = ease.outCubic(seg(t, GATHER, SEAL));
      const white = t >= SEAL && t < SEAL + 0.07 ? 1 - (t - SEAL) / 0.07 : 0;
      drawShell(p, C, { a: fade, reveal, white, glint: t > SEAL + 0.08 && t < FADE0 ? seg(t, SEAL + 0.08, FADE0) : -1, fill: 0.16 });
      // 前排冰晶
      const grow = ease.outBack(seg(t, GATHER, SEAL));
      for (const c of crystals) if (!c.back) crystal(p, c.x, 1, c.h * clamp(grow - c.d * 4), c.w, c.lean, C.slice(0, 8), { a: fade, white: white > 0.5, glint: t > SEAL ? seg(t, SEAL, SEAL + 0.4) : -1 });
      if (t >= SEAL && t < SEAL + 0.16) flare(p, 0, CORE_Y, 26 * (1 - (t - SEAL) / 0.16), 0.8, C.slice(3, 8));
      ps.draw(p);
      lights.draw(p);
    },
  };
}
