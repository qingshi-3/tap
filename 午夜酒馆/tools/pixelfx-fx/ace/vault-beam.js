// 王牌小队 · 艾达「典藏星穹聚光炮」敌方受击端专属特效（ace/vault-beam）：
// 轮值激活圣物增幅出手或ⅢA「典藏」复数同名圣物共鸣轰击 Boss 时：
// 三道同轴黄铜光学星盘透镜在空中对齐，折射聚焦出一束天青镶金的星穹高能棱镜光束贯穿目标！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { CELESTE_CYAN, ASTRO_BRASS, VAULT_SPARKS, drawAstrolabeRing } from "./_vault.js";
import { bline } from "./_higan.js";

export const meta = {
  name: "Ace celestial lens focal beam",
  desc: "Three concentric brass astrolabe lenses align to refract a piercing celeste-and-gold starlight beam into a compass-rose burst.",
  tags: ["beam", "astrolabe", "relic", "ada", "one-shot", "ace"],
  size: [256, 196],
  origin: [128, 104],
  duration: 1.14,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: CELESTE_CYAN, brass: ASTRO_BRASS, sparks: VAULT_SPARKS, seed: 97 },
};

export function create(o) {
  const C = fit(o.palette, 8), B = fit(o.brass, 7), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 80, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, fired = false;

  return {
    update(dt) {
      t += dt;
      if (!fired && t >= 0.10) {
        fired = true;
        lights.add(0, 0, 64, C[4], 0.95, 0.44);
        lights.add(0, 0, 28, WHITE, 1.0, 0.10);
        for (let i = 0; i < 20; i++) {
          const a = R.range(0, TAU), sp = R.range(80, 210);
          ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.54, 1.06, t);
      if (fade > 0.03) {
        // 1) 左上方斜向排列的三枚黄铜聚光星盘透镜 (-76,-68) -> (-42,-38)
        const lenses = [
          [-78, -68, 22, 1.2],
          [-54, -48, 17, -1.6],
          [-32, -28, 12, 2.0],
        ];
        const lOpen = ease.outBack(clamp(t / 0.14), 1.4);
        for (const [lx, ly, lr, spd] of lenses) {
          drawAstrolabeRing(p, lx, ly, lr * lOpen, t * spd, B, C, fade * 0.92, { sy: 0.72, glowR: 12 });
        }

        // 2) 聚焦贯穿光束：从第一枚透镜直射受击核心 (0,0) 并穿透至右下 (36, 30)
        if (t >= 0.08) {
          const q = t - 0.08;
          const beamFade = 1 - smooth(0.28, 0.68, q);
          if (beamFade > 0.03) {
            p.glowLine(-78, -68, 28, 24, 14 * beamFade, C[4], 0.42 * beamFade);
            p.glowLine(-78, -68, 28, 24, 6 * beamFade, B[5], 0.65 * beamFade);
            bline(p, -78, -68, 28, 24, WHITE, beamFade);
            bline(p, -77, -69, 29, 23, C[5], beamFade * 0.88);
            bline(p, -79, -67, 27, 25, B[4], beamFade * 0.88);
          }

          // 3) 焦点罗盘八芒衍射爆发
          const sc = ease.outCubic(clamp(q / 0.24));
          p.ring(0, 0, 52 * sc, 2, B[5], (1 - sc) * 0.9);
          p.ring(0, 0, 36 * sc, 2, C[5], (1 - sc) * 0.85);
          for (let i = 0; i < 8; i++) {
            const a = (i / 8) * TAU;
            const len = (i % 2 === 0 ? 48 : 26) * (1 - smooth(0.18, 0.62, q));
            if (len > 2) bline(p, 0, 0, Math.cos(a) * len, Math.sin(a) * len, i % 2 === 0 ? WHITE : B[4], fade * 0.9);
          }
          if (q < 0.24) sparkle(p, 0, 0, 24 * (1 - q / 0.24), WHITE, C[5], 0.95);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
