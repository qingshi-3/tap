// 王牌小队 · 洛蒂「天降鸿运 · 星骰大满贯」保底必胜翻倍爆发特效（ace/dice-jackpot）：
// 触发Ⅱ阶「天降鸿运（保底必胜伤害 ×2）」、ⅢA「豪赌（2败极速保底）」或ⅢB「天命所归（高气运再动）」时：
// 一枚巨型黄金草莓立体星骰轰然砸落受击中心，迸裂为三枚环绕幸运大星与漫天香槟流星礼花！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { BERRY_PINK, CHAMPAGNE_GOLD, DICE_CYAN, DICE_SPARKS, drawIsoDie } from "./_stardice.js";
import { bline } from "./_higan.js";

export const meta = {
  name: "Ace star dice jackpot burst",
  desc: "A giant golden-pink Isometric Star-Die slams onto the target and bursts into a triad of blazing jackpot stars and champagne fireworks.",
  tags: ["dice", "jackpot", "burst", "lottie", "one-shot", "ace"],
  size: [260, 200],
  origin: [130, 106],
  duration: 1.18,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: BERRY_PINK, gold: CHAMPAGNE_GOLD, cyan: DICE_CYAN, sparks: DICE_SPARKS, seed: 117 },
};

export function create(o) {
  const PK = fit(o.palette, 8), G = fit(o.gold, 7), C = fit(o.cyan, 5), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 82, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, hit = false;

  return {
    update(dt) {
      t += dt;
      if (!hit && t >= 0.14) {
        hit = true;
        lights.add(0, 0, 68, G[4], 1.0, 0.48);
        lights.add(0, 0, 28, WHITE, 1.0, 0.10);
        for (let i = 0; i < 26; i++) {
          const a = R.range(0, TAU), sp = R.range(85, 225);
          ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.36));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      // 1) 0..0.18s：高空巨型黄金星骰高速旋转砸落
      if (t < 0.24) {
        const u = ease.inQuart(clamp(t / 0.14));
        const dy = lerp(-86, 0, u);
        drawIsoDie(p, 0, dy, 19, t * 14, 6, PK, G, 0.96, t >= 0.12 ? 1 : 0);
      }

      // 2) 0.14s 起：大满贯礼花光环 + 三重幸运大星放射绽放！
      if (t >= 0.14) {
        const q = t - 0.14;
        const fade = 1 - smooth(0.42, 0.92, q);
        if (fade > 0.03) {
          const sc = ease.outBack(clamp(q / 0.20), 1.5);
          drawIsoDie(p, 0, 0, 16 * (1 - smooth(0.22, 0.58, q)), 0.78, 6, PK, G, fade * 0.9, clamp(1 - q / 0.08));

          // 三枚飞射大满贯十字幸运星（左、中上、右）
          const stars = [
            [-54 * sc, -28 * sc, G[4], 16],
            [0, -56 * sc, C[3], 20],
            [54 * sc, -28 * sc, PK[4], 16],
          ];
          for (const [sx, sy, col, sr] of stars) {
            bline(p, 0, 0, sx, sy, col, fade * 0.75);
            sparkle(p, sx, sy, sr * fade, WHITE, col, fade * 0.95);
          }

          p.ring(0, 0, 62 * ease.outCubic(clamp(q / 0.34)), 2, G[4], (1 - clamp(q / 0.34)) * 0.92);
          p.ring(0, 0, 42 * ease.outCubic(clamp(q / 0.28)), 2, PK[4], (1 - clamp(q / 0.28)) * 0.85);
          if (q < 0.24) sparkle(p, 0, 0, 26 * (1 - q / 0.24), WHITE, G[5], 1.0);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
