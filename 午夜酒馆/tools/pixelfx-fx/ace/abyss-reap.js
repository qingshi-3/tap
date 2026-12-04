// 王牌小队 · 卡米拉「深渊噬魂裂隙」敌方受击端专属特效（ace/abyss-reap）：
// 签有深渊契约或ⅢA「深渊（每道契约全队伤害 +15%）」增幅轰击 Boss 时：
// 目标躯干被一道锯齿状黑曜紫红深渊裂隙纵向撕开，两条交叉罪契锁链绞杀闭合，迸发噬魂暗雷！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { ABYSS_MAGENTA, VOID_OBSIDIAN, ATONE_GOLD, ABYSS_SPARKS, drawAbyssChain } from "./_abyss.js";
import { bline } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const meta = {
  name: "Ace abyssal rift reap",
  desc: "A jagged vertical obsidian-crimson void rift tears across the target as crossed abyssal chains clamp shut in a burst of dark lightning.",
  tags: ["abyss", "rift", "chains", "camilla", "one-shot", "ace"],
  size: [256, 196],
  origin: [128, 102],
  duration: 1.14,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ABYSS_MAGENTA, voidPal: VOID_OBSIDIAN, goldPal: ATONE_GOLD, sparks: ABYSS_SPARKS, seed: 107 },
};

export function create(o) {
  const M = fit(o.palette, 8), V = fit(o.voidPal, 6), G = fit(o.goldPal, 7), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 82, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, burst = false;

  return {
    update(dt) {
      t += dt;
      if (!burst && t >= 0.10) {
        burst = true;
        lights.add(0, 0, 64, M[4], 0.95, 0.44);
        lights.add(0, 0, 26, WHITE, 1.0, 0.09);
        for (let i = 0; i < 22; i++) {
          const a = R.range(0, TAU), sp = R.range(75, 210);
          ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.32));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.54, 1.06, t);
      if (fade > 0.03) {
        // 1) 交叉绞杀的两条深渊铁链
        const cReach = ease.outQuart(clamp(t / 0.14));
        drawAbyssChain(p, -78, -56, -78 + 156 * cReach, -56 + 112 * cReach, 9, V, M, G, fade * 0.9, 0);
        drawAbyssChain(p, -78, 56, -78 + 156 * cReach, 56 - 112 * cReach, 9, V, M, G, fade * 0.9, 0);

        // 2) 中央撕裂开的纵向锯齿深渊竖瞳裂隙
        if (t >= 0.06) {
          const q = t - 0.06;
          const openW = 20 * ease.outBack(clamp(q / 0.14), 1.6) * (1 - smooth(0.38, 0.85, q));
          const h = 68 * ease.outQuart(clamp(q / 0.16));
          if (openW > 0.8) {
            const rift = [
              [0, -h],
              [openW * 0.65, -h * 0.45],
              [openW, 0],
              [openW * 0.65, h * 0.45],
              [0, h],
              [-openW * 0.65, h * 0.45],
              [-openW, 0],
              [-openW * 0.65, -h * 0.45],
            ];
            blendPoly(p, rift, V[0], fade * 0.95);
            for (let i = 0; i < rift.length; i++) {
              const [x0, y0] = rift[i], [x1, y1] = rift[(i + 1) % rift.length];
              bline(p, x0, y0, x1, y1, q < 0.08 ? WHITE : M[4], fade);
            }
            // 裂隙核心竖线白炽瞳光
            bline(p, 0, -h * 0.78, 0, h * 0.78, WHITE, fade * 0.95);
            p.glow(0, 0, 26, M[4], fade * 0.45);
          }
          p.ring(0, 0, 54 * ease.outCubic(clamp(q / 0.30)), 2, M[4], (1 - clamp(q / 0.30)) * 0.88);
          if (q < 0.22) sparkle(p, 0, 0, 22 * (1 - q / 0.22), WHITE, M[5], 0.95);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
