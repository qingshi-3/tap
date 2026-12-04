// 王牌小队 · 红叶 Ⅱ阶进化「残血再动（+1动）」专属特效（ace/higan-retrigger）：
// 小队血量 ≤30% 时，本手第一位出手的友军获得额外 1 次行动！
// 视觉母题（与向上螺旋献祭的 higan-pact 完全区分）：
//   1. 脚下先后亮起【一前一后双连环彼岸踏阵】（左环踏出第 1 动 → 右环紧随炸开第 2 动），直观传达「连动两次」；
//   2. 身后舒展两道向前席卷的【黑漆底朱金燕尾疾风翼】，推着友军向前突进；
//   3. 身前闪出双折金红疾驱锋矢（»»）与横飞的反卷彼岸花丝。
// 原点在获得再动的友军脚下 (0, 0)。
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { VERMILION, GILDED, BLOOD_SPARKS, LACQUER, Filaments, drawHiganbana, bline, quadCurve } from "./_higan.js";

export const meta = {
  name: "Ace higan low-hp retrigger",
  desc: "Twin staggered spider-lily step-rings ignite left-to-right underfoot while sweeping vermilion-gold swallowtail wind-wings and double chevron glints propel the unit into an extra action.",
  tags: ["blood", "haste", "retrigger", "higanbana", "crimson", "gold", "one-shot", "ace"],
  size: [216, 168],
  origin: [104, 134],
  duration: 1.04,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: VERMILION, gold: GILDED, sparks: BLOOD_SPARKS, seed: 13 },
};

const SECOND_STEP_T = 0.11;

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 3, sparks: o.sparks });
  const fils = new Filaments(R, { gravity: -8, drag: 2.8, sway: 16, floor: 4 });
  const lights = new Lights();

  let t = 0, step1 = false, step2 = false;

  return {
    update(dt) {
      t += dt;
      if (!step1) {
        step1 = true;
        lights.add(-14, -18, 42, C[4], 0.72, 0.36);
        for (let i = 0; i < 10; i++) {
          fils.addFilament(
            R.range(-36, -4), -R.range(6, 54),
            R.range(58, 135), R.range(-26, 14),
            R.range(0.45, 0.78), R.range(6.5, 9.5), R.range(0, 0.08), i % 3 === 0
          );
        }
      }
      if (!step2 && t >= SECOND_STEP_T) {
        step2 = true;
        lights.add(20, -36, 52, G[4], 0.85, 0.42);
        lights.add(28, -44, 20, WHITE, 0.85, 0.08);
        for (let i = 0; i < 14; i++) {
          const a = R.range(-0.68, 0.52), sp = R.range(95, 220);
          ps.spawn(P.SPARK, 12, -38 + R.range(-14, 14), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.14, 0.30));
        }
        for (let i = 0; i < 8; i++) {
          fils.addFilament(
            R.range(-8, 22), -R.range(18, 62),
            R.range(72, 155), R.range(-22, 18),
            R.range(0.48, 0.82), R.range(7, 10), 0, i % 2 === 0
          );
        }
      }

      ps.update(dt);
      fils.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      this.drawStepRings(p, true);
      this.drawWindWings(p, true);
    },

    draw(p) {
      this.drawStepRings(p, false);
      this.drawWindWings(p, false);
      this.drawDoubleChevron(p);
      fils.draw(p, C, G);
      ps.draw(p);
      lights.draw(p);
    },

    drawStepRings(p, back) {
      const keep = back ? (g) => Math.sin(g) < 0 : (g) => Math.sin(g) >= 0;
      // 第 1 踏阵（偏左 x=-16）：代表首击
      const f1 = 1 - smooth(0.46, 0.86, t);
      if (f1 > 0.02) {
        const r1 = 28 * ease.outBack(seg(t, 0, 0.16));
        band(p, -16, 0, r1 * 0.82, 0.28, 2, f1 * 0.85, [C[1], C[3], C[4], G[3]], keep, t < 0.05);
        drawHiganbana(p, -16, 0, r1, t * 0.9, C, G, f1 * 0.85, {
          sy: 0.28, unfurl: clamp(t / 0.18, 0.25, 1), keep
        });
      }
      // 第 2 踏阵（偏右前 x=+18）：代表残血赋予的第 2 次连动，耀金更盛！
      const q = t - SECOND_STEP_T;
      if (q > 0) {
        const f2 = 1 - smooth(0.48, 0.92, q);
        if (f2 > 0.02) {
          const r2 = 34 * ease.outBack(clamp(q / 0.16));
          band(p, 18, 0, r2 * 0.84, 0.28, 2, f2 * 0.95, [C[1], C[4], G[3], G[4]], keep, q < 0.06);
          drawHiganbana(p, 18, 0, r2, -0.4 - q * 1.1, C, G, f2, {
            sy: 0.28, unfurl: clamp(q / 0.18, 0.3, 1.05), hot: q < 0.06 ? 0.85 : 0, keep
          });
        }
      }
    },

    drawWindWings(p, back) {
      // 两道从身后掠过腰肩向右侧前冲的朱金疾风弧翼
      const k = 1 - smooth(0.38, 0.78, t);
      if (k <= 0.02) return;
      const sweep = ease.outQuart(seg(t, 0.02, 0.34));
      const wings = back
        ? [
            { y0: -58, y1: -66, x0: -56, x1: 38, bend: -16, gold: false },
            { y0: -26, y1: -20, x0: -50, x1: 34, bend: 12, gold: true },
          ]
        : [
            { y0: -46, y1: -50, x0: -62, x1: 52, bend: -14, gold: true },
            { y0: -34, y1: -30, x0: -48, x1: 48, bend: 10, gold: false },
          ];
      for (const w of wings) {
        const curX1 = w.x0 + (w.x1 - w.x0) * sweep;
        const cx = (w.x0 + curX1) * 0.5 + 8;
        const cy = (w.y0 + w.y1) * 0.5 + w.bend;
        quadCurve(p, w.x0, w.y0 + 1, cx, cy + 1, curX1, w.y1 + 1, LACQUER, k * 0.75);
        quadCurve(
          p, w.x0, w.y0, cx, cy, curX1, w.y1,
          (u) => (u > 0.82 ? WHITE : w.gold ? G[4] : C[5]),
          (u) => k * Math.sin(u * Math.PI) * 0.95
        );
        quadCurve(
          p, w.x0 + 4, w.y0 - 1, cx, cy - 1, curX1 - 2, w.y1 - 1,
          w.gold ? C[4] : G[3],
          (u) => k * Math.sin(u * Math.PI) * 0.65
        );
      }
    },

    drawDoubleChevron(p) {
      // 身前 x=+28..+44 处亮起两枚锐利的金红连动锋矢（»»）
      const q = t - SECOND_STEP_T;
      if (q < 0) return;
      const fade = 1 - smooth(0.24, 0.62, q);
      if (fade <= 0.02) return;
      const slide = ease.outCubic(clamp(q / 0.22)) * 12;
      for (let i = 0; i < 2; i++) {
        const bx = 24 + i * 13 + slide;
        const by = -44;
        const arm = i === 1 ? 12 : 9.5;
        const col = q < 0.07 ? WHITE : i === 1 ? G[4] : C[5];
        bline(p, bx - arm * 0.72 - 1, by - arm, bx - 1, by, LACQUER, fade * 0.85);
        bline(p, bx - arm * 0.72 - 1, by + arm, bx - 1, by, LACQUER, fade * 0.85);
        bline(p, bx - arm * 0.72, by - arm, bx, by, col, fade);
        bline(p, bx - arm * 0.72, by + arm, bx, by, col, fade);
        bline(p, bx - arm * 0.72 + 1, by - arm + 1, bx + 1, by, i === 1 ? WHITE : G[4], fade * 0.85);
        bline(p, bx - arm * 0.72 + 1, by + arm - 1, bx + 1, by, i === 1 ? WHITE : G[4], fade * 0.85);
        if (i === 1 && q < 0.18) {
          sparkle(p, bx + 2, by, 7 * (1 - q / 0.18), WHITE, G[4], 0.75);
        }
      }
    },
  };
}
