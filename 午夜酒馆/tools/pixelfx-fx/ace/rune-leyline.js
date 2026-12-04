// 王牌小队 · 塞拉「刻位共鸣 / 阵纹连星」友军阵地专属特效（ace/rune-leyline）：
// 刻位槽单位出手触发额外铭文、Ⅱ阶「双刻」双槽共鸣、或ⅢB「阵纹」全队 5 槽满刻连星时：
// 脚下展开透视双六芒星纹法阵，悬浮升起远古像素铭文柱；
// 若 dual=1 或 formation=1，紫晶与绯玫星轨连线横向贯通相邻栏位织成连星法阵！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, seg, smooth, ease, WHITE } from "../../core/index.js";
import { ASTRAL_VIOLET, ROSE_RUNE, RUNE_SPARKS, drawHexRune, drawRuneGlyph } from "./_astralrune.js";
import { bline } from "./_higan.js";

export const meta = {
  name: "Ace astral slot rune leyline",
  desc: "A perspective hexagram seal ignites beneath the engraved unit with rising runic pillars; dual/formation weaves starlight ley-lines across neighboring slots.",
  tags: ["rune", "buff", "leyline", "sera", "one-shot", "ace"],
  size: [264, 192],
  origin: [132, 148],
  duration: 1.18,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ASTRAL_VIOLET, rose: ROSE_RUNE, sparks: RUNE_SPARKS, dual: 1, formation: 1, amp: 0, seed: 63 },
};

export function create(o) {
  const V = fit(o.palette, 8), RS = fit(o.rose, 7), R = new Rng(o.seed);
  const isFormation = Number(o.formation || 0) > 0;
  const isDual = Number(o.dual || 0) > 0;
  const isAmp = Number(o.amp || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, fired = false;

  return {
    update(dt) {
      t += dt;
      if (!fired && t >= 0.05) {
        fired = true;
        lights.add(0, -34, 56, isFormation ? RS[4] : V[4], 0.9, 0.48);
        lights.add(0, -34, 22, WHITE, 0.9, 0.09);
        for (let i = 0; i < 18; i++) {
          const x = R.range(-48, 48);
          ps.spawn(P.SPARK, x, -R.range(2, 24), R.range(-28, 28), -R.range(55, 135), R.range(0.18, 0.34));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.62, 1.12, t);
      if (fade > 0.03) {
        const open = ease.outBack(seg(t, 0, 0.20), 1.45);
        // 1) 主槽位脚下透视六芒星纹法阵
        drawHexRune(p, 0, 0, 50 * open, t * 1.4, V, RS, fade * 0.95, {
          sy: 0.30,
          amp: isAmp || isFormation,
          flash: clamp(1 - t / 0.08),
          glowR: 22,
        });

        // 2) Ⅱ阶双刻 / ⅢB阵纹：相邻栏位星轨连线与伴生铭文印
        const nodes = isFormation ? [-86, -44, 0, 44, 86] : isDual ? [-52, 52] : [];
        if (nodes.length > 0 && t >= 0.06) {
          const linkU = ease.outQuart(clamp((t - 0.06) / 0.22));
          for (let i = 0; i < nodes.length; i++) {
            const nx = nodes[i] * linkU;
            const ny = -Math.abs(nodes[i]) * 0.06;
            if (nx !== 0) {
              bline(p, 0, -2, nx, ny, RS[4], fade * 0.85);
              bline(p, 0, -28, nx, ny - 26, V[5], fade * 0.65);
              drawHexRune(p, nx, ny, 20 * open, -t * 1.8, V, RS, fade * 0.82, { sy: 0.30, glowR: 10 });
            }
            const gy = ny - 28 - ease.outCubic(clamp((t - 0.08) / 0.45)) * 18;
            drawRuneGlyph(p, nx, gy, 5, i, RS[4], V[6], fade * 0.92);
          }
        }

        // 3) 中央升腾的巨型主刻位符文与垂直紫晶光柱
        const pillarH = 86 * ease.outQuart(clamp(t / 0.24));
        for (let y = 0; y > -pillarH; y -= 2) {
          const k = 1 - Math.abs(y) / Math.max(1, pillarH);
          p.blend(0, y, WHITE, fade * k * 0.72);
          p.blend(-2, y, V[5], fade * k * 0.42);
          p.blend(2, y, RS[4], fade * k * 0.42);
        }
        const mainGy = -34 - ease.outCubic(clamp(t / 0.50)) * 22;
        drawRuneGlyph(p, 0, mainGy, 9, 2, isAmp ? RS[5] : V[5], WHITE, fade);
        if (t < 0.22) sparkle(p, 0, mainGy, 18 * (1 - t / 0.22), WHITE, RS[4], 0.9);
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
