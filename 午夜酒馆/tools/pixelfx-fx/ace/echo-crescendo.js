// 王牌小队 · 尤莉「回声共鸣斩」受击端专属特效（ace/echo-crescendo）：
// 回声位（及 ⅢB 三重奏联动位）追击命中 Boss 时：
// 两道落日珊瑚与霞粉双金边羽衣绸带呈 8 字旋舞切过 Boss，伴随多层金色音律声波震环炸裂！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { SUNSET_ECHO, ECHO_SPARKS, drawSilkRibbon, drawSunFan } from "./_echo.js";

export const meta = {
  name: "Ace echo crescendo hit",
  desc: "Figure-eight sunset-coral silk ribbons slice across the target amidst expanding golden acoustic resonance rings.",
  tags: ["echo", "slash", "music", "yuri", "one-shot", "ace"],
  size: [248, 192],
  origin: [124, 102],
  duration: 1.18,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: SUNSET_ECHO, sparks: ECHO_SPARKS, trio: 0, seed: 59 },
};

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const isTrio = Number(o.trio || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 78, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, boom = false;

  return {
    update(dt) {
      t += dt;
      if (!boom && t >= 0.08) {
        boom = true;
        lights.add(0, 0, isTrio ? 64 : 52, C[5], 0.9, 0.44);
        lights.add(0, 0, 22, WHITE, 0.9, 0.09);
        for (let i = 0; i < (isTrio ? 20 : 14); i++) {
          const a = R.range(0, TAU), sp = R.range(75, 195);
          ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      const fade = 1 - smooth(0.45, 0.92, t);
      if (fade > 0.03 && isTrio) {
        const open = ease.outBack(clamp(t / 0.18));
        drawSunFan(p, 0, 12, 48 * open, open, C, fade * 0.72, 0.9);
      }
    },

    draw(p) {
      const fade = 1 - smooth(0.48, 0.98, t);
      if (fade > 0.03) {
        const u1 = ease.outQuart(clamp(t / 0.16));
        const flash = clamp(1 - Math.abs(t - 0.09) / 0.08);
        // 主羽衣旋斩
        drawSilkRibbon(p, -68, -42, 4, -8, lerp(-68, 68, u1), lerp(-42, 38, u1), 6.5, t * 15, C, fade, flash);
        // 交错回音第二绸带
        if (t > 0.04) {
          const u2 = ease.outQuart(clamp((t - 0.04) / 0.16));
          drawSilkRibbon(p, -64, 38, -4, 4, lerp(-64, 66, u2), lerp(38, -44, u2), 6.0, -t * 14, C, fade * 0.94, flash);
        }

        // 三道扩散金色音律声波圆环
        const rings = isTrio ? [28, 48, 66] : [30, 52];
        rings.forEach((rad, idx) => {
          const rq = clamp((t - idx * 0.05) / 0.34);
          if (rq > 0 && rq < 1) {
            p.ring(0, 0, rad * ease.outCubic(rq), 2, idx % 2 === 0 ? C[6] : C[4], (1 - rq) * 0.88);
          }
        });

        if (t < 0.24) sparkle(p, 0, 0, (isTrio ? 20 : 14) * (1 - t / 0.24), WHITE, C[6], 0.88);
      }
      ps.draw(p);
      lights.draw(p);
    },
  };
}
