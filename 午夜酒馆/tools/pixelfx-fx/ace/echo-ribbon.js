// 王牌小队 · 尤莉被动「绯日回声 · 羽衣传响」专属特效（ace/echo-ribbon）：
// 3 号位出手后唤醒回声位（2 号或 1 号，ⅢB「三重奏」同时唤醒 1+2 号）时触发：
// 一条流光溢彩的落日珊瑚双金边羽衣绸带从右侧（3 号位）凌空舞向回声位，脚下展开八骨绯日折扇与金色同心音律涟漪！
// 原点在被唤醒的回声友军脚下 (0, 0)，丝带起点可由 spanX 控制（默认从右侧 +84 飞入 0）。
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { SUNSET_ECHO, ECHO_SPARKS, drawSilkRibbon, drawSuzuBell, drawSunFan } from "./_echo.js";

export const meta = {
  name: "Ace echo dancer ribbon",
  desc: "A flowing sunset-coral silk ribbon arcs from the rear striker to the echoing ally, unfurling an eight-ribbed sun fan underfoot and ringing golden harmonic ripples.",
  tags: ["echo", "music", "ribbon", "buff", "yuri", "one-shot", "ace"],
  size: [264, 188],
  origin: [112, 148],
  duration: 1.12,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: SUNSET_ECHO, sparks: ECHO_SPARKS, spanX: 96, trio: 0, seed: 53 },
};

const ARRIVE_T = 0.14;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const spanX = clamp(Number(o.spanX || 96), 48, 128);
  const isTrio = Number(o.trio || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, arrived = false;

  return {
    update(dt) {
      t += dt;
      if (!arrived && t >= ARRIVE_T) {
        arrived = true;
        lights.add(0, -38, isTrio ? 58 : 46, C[5], 0.88, 0.44);
        lights.add(0, -48, 20, WHITE, 0.85, 0.08);
        for (let i = 0; i < (isTrio ? 18 : 12); i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(60, 155);
          ps.spawn(P.SPARK, 0, -36, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      const q = t - ARRIVE_T;
      if (q >= 0) {
        const fade = 1 - smooth(0.48, 0.92, q);
        if (fade > 0.03) {
          const open = ease.outBack(clamp(q / 0.18));
          // 身后立起一把半透明八骨绯日舞扇背光！
          drawSunFan(p, 0, -18, (isTrio ? 48 : 38) * open, open, C, fade * 0.76, 0.88);
        }
      }
    },

    draw(p) {
      // 1) 从右侧 3 号位飞越头顶落入当前回声友军的羽衣绸带虹桥
      const flyU = ease.outCubic(clamp(t / ARRIVE_T));
      const fadeRib = 1 - smooth(0.45, 0.92, t);
      if (fadeRib > 0.03) {
        const curEndX = lerp(spanX, 0, flyU);
        const curEndY = lerp(-46, -42, flyU);
        drawSilkRibbon(
          p,
          spanX, -46,
          spanX * 0.48, -96,
          curEndX, curEndY,
          isTrio ? 6.5 : 5.2,
          t * 14,
          C, fadeRib, clamp(1 - Math.abs(t - ARRIVE_T) / 0.08)
        );
        if (isTrio) {
          // 三重奏：双绸带交织共鸣
          drawSilkRibbon(
            p,
            spanX, -34,
            spanX * 0.52, -74,
            lerp(spanX, -32, flyU), -38,
            5.0,
            -t * 12,
            C, fadeRib * 0.88, 0
          );
        }
      }

      // 2) 落地瞬间：地面同心音律声波环 + 头顶神乐金铃轻摇鸣响
      const q = t - ARRIVE_T;
      if (q >= 0) {
        const fade = 1 - smooth(0.50, 0.94, q);
        if (fade > 0.03) {
          const r1 = 44 * ease.outQuart(clamp(q / 0.36));
          const r2 = 28 * ease.outQuart(clamp(q / 0.28));
          band(p, 0, 0, r1, 0.28, 2, fade * 0.9, [C[2], C[4], C[6], WHITE]);
          band(p, 0, 0, r2, 0.28, 1.5, fade * 0.75, [C[1], C[3], C[5], C[6]]);

          const bellY = -74 - Math.sin(clamp(q / 0.3) * Math.PI) * 6;
          drawSuzuBell(p, 0, bellY, isTrio ? 6.2 : 5.2, Math.sin(q * 24) * 3, C, fade, clamp(1 - q / 0.12), 14);
          if (q < 0.22) sparkle(p, 0, bellY, 12 * (1 - q / 0.22), WHITE, C[6], 0.85);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
