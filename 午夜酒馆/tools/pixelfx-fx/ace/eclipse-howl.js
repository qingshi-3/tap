// 王牌小队 · 琳恩 ⅢB「头狼 · 群狼号令」专属特效（ace/eclipse-howl）：
// 琳恩补位出手后唤醒相邻队友再出手 1 次时触发：
// 队友脚下炸开全日蚀烈焰震波环，胸前浮现黑核熔金双狼牙战印并发出向前的金色咆哮声浪弧！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, seg, smooth, ease, WHITE } from "../../core/index.js";
import { SOLAR_FLARE, ECLIPSE_SPARKS, drawSolarEclipse, drawEclipseFang } from "./_eclipse.js";
import { quadCurve } from "./_higan.js";

export const meta = {
  name: "Ace alpha wolf eclipse howl",
  desc: "A foreshortened solar-eclipse ring erupts underfoot while twin blazing amber wolf-fang crests and forward acoustic flare waves rally an adjacent ally.",
  tags: ["eclipse", "wolf", "buff", "retrigger", "lynn", "one-shot", "ace"],
  size: [216, 184],
  origin: [108, 146],
  duration: 1.02,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: SOLAR_FLARE, sparks: ECLIPSE_SPARKS, seed: 43 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, fired = false;

  return {
    update(dt) {
      t += dt;
      if (!fired) {
        fired = true;
        lights.add(0, -46, 42, C[5], 0.88, 0.42);
        lights.add(16, -50, 20, WHITE, 0.85, 0.08);
        for (let i = 0; i < 14; i++) {
          const a = R.range(-0.9, 0.6), sp = R.range(70, 165);
          ps.spawn(P.SPARK, 6, -46, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.52, 0.96, t);
      if (fade > 0.03) {
        const open = ease.outBack(seg(t, 0, 0.18));
        drawSolarEclipse(p, 0, 0, 36 * open, t * 1.8, C, fade * 0.9, { sy: 0.28, flash: clamp(1 - t / 0.08), glowR: 18 });

        drawEclipseFang(p, -22, -68, -4, -46, 16, -24, 5.2, C, fade, clamp(1 - t / 0.10));
        drawEclipseFang(p, -22, -24, -4, -46, 16, -68, 5.2, C, fade, clamp(1 - t / 0.10));

        const waveU = ease.outCubic(clamp(t / 0.36));
        for (let k = 0; k < 3; k++) {
          const wx = 14 + k * 11 + waveU * 22;
          const wh = 16 + k * 7;
          quadCurve(p, wx - 6, -46 - wh, wx + 8, -46, wx - 6, -46 + wh, k === 2 ? WHITE : C[5], fade * (0.9 - k * 0.2));
        }
        if (t < 0.22) sparkle(p, -2, -46, 13 * (1 - t / 0.22), WHITE, C[5], 0.85);
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
