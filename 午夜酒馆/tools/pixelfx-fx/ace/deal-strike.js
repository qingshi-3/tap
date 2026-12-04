// 王牌小队 · 莱拉「高潮飞牌切斩」受击端专属特效（ace/deal-strike）：
// 洗牌高潮回合全队每次出手附带离场总攻加成时：
// 5 张锋利如剃刀的薄荷荧光与黄金王牌沿交叉轨迹高速切穿 Boss，并在伤口中心烙下青金王牌星芒印记！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { MINT_SPECTRAL, DEAL_GOLD, DEAL_SPARKS, drawTarotCard } from "./_phantomdeal.js";
import { bline } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const meta = {
  name: "Ace phantom card slice",
  desc: "Five razor-sharp spectral tarot cards slice through the target along intersecting trajectories, detonating a glowing cyan-gold diamond ace sigil.",
  tags: ["cards", "slash", "climax", "lyra", "one-shot", "ace"],
  size: [256, 192],
  origin: [128, 100],
  duration: 1.14,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: MINT_SPECTRAL, gold: DEAL_GOLD, sparks: DEAL_SPARKS, seed: 83 },
};

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 5), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 82, sparks: o.sparks });
  const lights = new Lights();

  const tracks = [
    { t0: 0.00, x0: -88, y0: -44, x1: 86, y1: 38, gold: false },
    { t0: 0.04, x0: -86, y0: 36,  x1: 88, y1: -42, gold: true },
    { t0: 0.08, x0: -92, y0: -4,  x1: 92, y1: -4,  gold: true },
    { t0: 0.11, x0: -56, y0: -68, x1: 62, y1: 64,  gold: false },
  ];

  let t = 0, burst = false;

  return {
    update(dt) {
      t += dt;
      if (!burst && t >= 0.10) {
        burst = true;
        lights.add(0, 0, 58, C[4], 0.9, 0.42);
        lights.add(0, 0, 24, WHITE, 0.95, 0.09);
        for (let i = 0; i < 18; i++) {
          const a = R.range(0, TAU), sp = R.range(80, 205);
          ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.14, 0.28));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      // 1) 四道交叉飞牌剃刀切线与高速掠过的王牌本尊
      for (const tr of tracks) {
        const q = t - tr.t0;
        if (q < 0 || q > 0.46) continue;
        const u = ease.outQuart(clamp(q / 0.16));
        const fade = 1 - smooth(0.18, 0.46, q);
        const cx = lerp(tr.x0, tr.x1, u), cy = lerp(tr.y0, tr.y1, u);
        const tx = lerp(tr.x0, tr.x1, clamp((q - 0.06) / 0.18));
        const ty = lerp(tr.y0, tr.y1, clamp((q - 0.06) / 0.18));
        bline(p, tx, ty, cx, cy, q < 0.06 ? WHITE : tr.gold ? G[3] : C[5], fade * 0.95);
        p.glowLine(tx, ty, cx, cy, 6, tr.gold ? G[3] : C[4], 0.36 * fade);
        if (u < 0.98) {
          const ang = Math.atan2(tr.y1 - tr.y0, tr.x1 - tr.x0) + Math.PI * 0.5;
          drawTarotCard(p, cx, cy, 6.2, 9.8, ang, q * 18, C, G, fade, tr.gold, clamp(1 - q / 0.08));
        }
      }

      // 2) 中心绽开的诡影菱形王牌星徽（Ace of Diamonds）
      if (t >= 0.09) {
        const q = t - 0.09;
        const fade = 1 - smooth(0.36, 0.82, q);
        if (fade > 0.03) {
          const sc = ease.outBack(clamp(q / 0.16), 1.5);
          const rx = 20 * sc, ry = 32 * sc;
          const diamond = [[0, -ry], [rx, 0], [0, ry], [-rx, 0]];
          blendPoly(p, diamond, q < 0.06 ? WHITE : C[5], fade * 0.55);
          bline(p, 0, -ry, rx, 0, G[3], fade);
          bline(p, rx, 0, 0, ry, G[3], fade);
          bline(p, 0, ry, -rx, 0, C[5], fade);
          bline(p, -rx, 0, 0, -ry, WHITE, fade);
          p.ring(0, 0, 48 * ease.outCubic(clamp(q / 0.30)), 2, C[4], (1 - clamp(q / 0.30)) * 0.85);
          if (q < 0.22) sparkle(p, 0, 0, 18 * (1 - q / 0.22), WHITE, G[3], 0.9);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
