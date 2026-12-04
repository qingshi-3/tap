// 王牌小队 · 琳恩被动「孤狼补位 · 日蚀扑杀」专属特效（ace/eclipse-pounce）：
// 彻底取代旧版复用的紫色传送门 pfx_spawn_portal + pfx_thrust！
// 空出战位处撕开一轮漆黑燃金的【全日蚀裂隙】，一道黑影烈阳孤狼残影横跨战场扑向 Boss，
// 在 Boss 身上撕开黑核熔金的日蚀狼牙爪斩，背后悬起刺目钻石环黑日！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { SOLAR_FLARE, ECLIPSE_SPARKS, VOID_CORE, drawSolarEclipse, drawEclipseFang } from "./_eclipse.js";
import { bline } from "./_higan.js";

export const meta = {
  name: "Ace lone eclipse pounce",
  desc: "A pitch-black solar eclipse rift tears open on the left flank, launching a blazing shadow-wolf lunge that carves obsidian-amber fang slashes across a diamond-ring total eclipse.",
  tags: ["eclipse", "slash", "dash", "wolf", "lynn", "one-shot", "ace"],
  size: [308, 204],
  origin: [186, 150],
  duration: 1.32,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: SOLAR_FLARE, sparks: ECLIPSE_SPARKS, mode: 1, seed: 41 },
};

const HIT_T = 0.13;

export function create(o) {
  const C = fit(o.palette, 8), R = new Rng(o.seed);
  const mode = clamp(o.mode | 0, 0, 2);
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, opened = false, struck = false;

  return {
    update(dt) {
      t += dt;
      if (!opened) {
        opened = true;
        lights.add(-106, -44, 38, C[4], 0.82, 0.36);
        for (let i = 0; i < 10; i++) {
          ps.spawn(P.EMBER, -106 + R.range(-10, 10), -44 + R.range(-16, 16), R.range(45, 125), R.range(-22, 22), R.range(0.24, 0.45), C[5], R.range(1.2, 2.0));
        }
      }
      if (!struck && t >= HIT_T) {
        struck = true;
        lights.add(0, -52, mode === 1 ? 62 : 50, C[5], 0.92, 0.46);
        lights.add(0, -52, 24, WHITE, 0.95, 0.09);
        for (let i = 0; i < (mode === 1 ? 20 : 14); i++) {
          const a = R.range(0, TAU), sp = R.range(75, 195);
          ps.spawn(P.SPARK, 0, -52, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const riftFade = 1 - smooth(0.32, 0.68, t);
      if (riftFade > 0.03) {
        const sc = ease.outBack(seg(t, 0, 0.14));
        drawSolarEclipse(p, -106, -44, 17 * sc, t * 2.2, C, riftFade * 0.9, { flash: clamp(1 - t / 0.08), glowR: 22 });
        if (mode === 2) {
          drawSolarEclipse(p, -106, 0, 26 * sc, -t * 1.6, C, riftFade * 0.85, { sy: 0.28, glowR: 20 });
        }
      }

      const dashFade = 1 - smooth(0.18, 0.46, t);
      if (dashFade > 0.03) {
        const u = ease.outQuart(clamp(t / HIT_T));
        const hx = lerp(-106, -4, u);
        bline(p, -106, -46, hx, -52, C[5], dashFade * 0.9);
        bline(p, -100, -44, hx, -50, VOID_CORE, dashFade * 0.95);
        bline(p, -94, -42, hx, -48, WHITE, dashFade * 0.85);
        p.glowLine(-106, -46, hx, -50, 8, C[4], 0.38 * dashFade);
      }

      const q = t - HIT_T;
      if (q >= 0) {
        const fade = 1 - smooth(0.46, 0.96, q);
        if (fade > 0.03) {
          const er = (mode === 1 ? 32 : 25) * ease.outBack(clamp(q / 0.16), 1.5);
          drawSolarEclipse(p, 2, -54, er, q * 1.4, C, fade * 0.94, {
            flash: clamp(1 - q / 0.09),
            diamondAng: -0.62 + q * 0.9,
            glowR: mode === 1 ? 38 : 30,
          });

          const sw = ease.outCubic(clamp(q / 0.12));
          drawEclipseFang(
            p,
            -46, -92,
            10, -56,
            lerp(-46, 52, sw), lerp(-92, -10, sw),
            mode === 1 ? 8.2 : 6.8,
            C, fade, clamp(1 - q / 0.08)
          );

          if (mode === 1 && q > 0.05) {
            const sw2 = ease.outCubic(clamp((q - 0.05) / 0.12));
            drawEclipseFang(
              p,
              -44, -14,
              8, -50,
              lerp(-44, 54, sw2), lerp(-14, -90, sw2),
              7.8,
              C, fade, clamp(1 - (q - 0.05) / 0.08)
            );
          }

          if (mode === 2) {
            bline(p, -62, -54, 66 * sw, -54, WHITE, fade);
            p.glowLine(-62, -54, 66 * sw, -54, 7, C[5], 0.55 * fade);
          }

          if (q < 0.30) {
            const k = 1 - q / 0.30;
            p.ring(2, -54, (mode === 1 ? 62 : 48) * ease.outQuart(q / 0.30), 2, C[5], k * 0.85);
            sparkle(p, 2, -54, (mode === 1 ? 20 : 14) * k, WHITE, C[5], 0.88);
          }
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
