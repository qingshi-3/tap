// 王牌小队 · 塞拉「神装铭印贯击」敌方受击端专属特效（ace/rune-strike）：
// 刻位增幅或ⅢA「神装」双倍铭文/ⅢB「阵纹」全队 +40% 轰击 Boss 时：
// 敌方胸前凭空烙下高速旋转收缩的紫晶绯玫双六芒星纹印，坍缩瞬间炸裂出 6 道几何星矛！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { ASTRAL_VIOLET, ROSE_RUNE, RUNE_SPARKS, drawHexRune, drawRuneGlyph } from "./_astralrune.js";
import { bline } from "./_higan.js";

export const meta = {
  name: "Ace astral rune brand strike",
  desc: "A rotating double-hexagram seal stamps onto the target, implodes to a singularity, and detonates six radial runic lances.",
  tags: ["rune", "impact", "magic", "sera", "one-shot", "ace"],
  size: [252, 196],
  origin: [126, 102],
  duration: 1.12,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ASTRAL_VIOLET, rose: ROSE_RUNE, sparks: RUNE_SPARKS, amp: 1, seed: 67 },
};

export function create(o) {
  const V = fit(o.palette, 8), RS = fit(o.rose, 7), R = new Rng(o.seed);
  const isAmp = Number(o.amp ?? 1) > 0;
  const ps = new Particles({ rng: R, ground: () => 84, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, burst = false;

  return {
    update(dt) {
      t += dt;
      if (!burst && t >= 0.14) {
        burst = true;
        lights.add(0, 0, 62, isAmp ? RS[4] : V[4], 0.95, 0.42);
        lights.add(0, 0, 26, WHITE, 1.0, 0.09);
        for (let i = 0; i < 20; i++) {
          const a = R.range(0, TAU), sp = R.range(75, 205);
          ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      // 1) 前段 0..0.16s：高空法阵极速旋转锁死坍缩
      if (t < 0.22) {
        const u = ease.inCubic(clamp(t / 0.16));
        const r = lerp(58, 18, u);
        drawHexRune(p, 0, 0, r, t * 8, V, RS, 0.92, { amp: isAmp, glowR: 24 });
      }

      // 2) 0.14s 起：神圣六芒烙印反向撑开 + 6 道几何星矛放射穿刺！
      if (t >= 0.13) {
        const q = t - 0.13;
        const fade = 1 - smooth(0.38, 0.86, q);
        if (fade > 0.03) {
          const sc = ease.outBack(clamp(q / 0.16), 1.55);
          drawHexRune(p, 0, 0, 44 * sc, -q * 2.2, V, RS, fade * 0.96, {
            amp: isAmp,
            flash: clamp(1 - q / 0.07),
            glowR: 28,
          });
          drawRuneGlyph(p, 0, 0, 8, 2, RS[5], WHITE, fade);

          const lanceR = 76 * ease.outQuart(clamp(q / 0.24));
          const innerR = 24 * ease.outCubic(clamp((q - 0.05) / 0.28));
          for (let i = 0; i < 6; i++) {
            const a = (i / 6) * TAU - Math.PI * 0.5;
            const x0 = Math.cos(a) * innerR, y0 = Math.sin(a) * innerR;
            const x1 = Math.cos(a) * lanceR, y1 = Math.sin(a) * lanceR;
            bline(p, x0, y0, x1, y1, i % 2 === 0 ? WHITE : RS[4], fade * 0.92);
            p.glowLine(x0, y0, x1, y1, 5, i % 2 === 0 ? V[4] : RS[4], fade * 0.34);
          }

          p.ring(0, 0, 56 * ease.outCubic(clamp(q / 0.32)), 2, isAmp ? RS[4] : V[5], (1 - clamp(q / 0.32)) * 0.85);
          if (q < 0.22) sparkle(p, 0, 0, 22 * (1 - q / 0.22), WHITE, RS[4], 0.95);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
