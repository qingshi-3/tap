// 王牌小队 · 薇洛「暗夜毒根怒放 / 秘毒淬炼」专属特效（ace/venom-bloom）：
// 回合末剧毒结算（Ⅱ阶毒根保底 10 层 / ⅢA 蔓延 / ⅢB 淬炼转全队攻）时触发：
// 地面钻出盘根错节的紫黑毒刺根须锁死地面，一朵巨型暗夜毒蔷薇在毒雾中盛放；
// 若 temper = 1（ⅢB 淬炼），盛放的蔷薇抽出三道金翠淬毒流光回哺左侧友军兵刃！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, seg, smooth, ease, hex, TAU, WHITE } from "../../core/index.js";
import { EMERALD_TOXIN, NIGHT_BRIAR, VENOM_SPARKS, VenomBubbles, drawNightRose, drawThornyVine } from "./_venomrose.js";
import { quadCurve } from "./_higan.js";

export const meta = {
  name: "Ace night rose venom bloom",
  desc: "Gnarled briar roots lock the ground beneath an erupting giant gothic Night-Rose; temper=1 distills golden-emerald venom threads leftward to empower allies.",
  tags: ["poison", "rose", "burst", "willow", "one-shot", "ace"],
  size: [256, 196],
  origin: [142, 152],
  duration: 1.26,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: EMERALD_TOXIN, briar: NIGHT_BRIAR, sparks: VENOM_SPARKS, root: 1, temper: 1, seed: 71 },
};

export function create(o) {
  const G = fit(o.palette, 8), V = fit(o.briar, 6), R = new Rng(o.seed);
  const hasRoot = Number(o.root ?? 1) > 0;
  const hasTemper = Number(o.temper || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const bubbles = new VenomBubbles(R);
  const lights = new Lights();

  let t = 0, erupted = false;

  return {
    update(dt) {
      t += dt;
      if (!erupted && t >= 0.08) {
        erupted = true;
        lights.add(0, -44, 58, G[4], 0.92, 0.48);
        lights.add(0, -44, 24, WHITE, 0.9, 0.09);
        for (let i = 0; i < 14; i++) {
          bubbles.add(R.range(-36, 36), -R.range(4, 38), R.range(-38, 38), -R.range(45, 95), R.range(2.8, 4.5), R.range(0.55, 0.92), R.range(0, 0.1));
        }
        for (let i = 0; i < 18; i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(65, 175);
          ps.spawn(P.SPARK, 0, -40, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }
      bubbles.update(dt);
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.66, 1.18, t);
      if (fade > 0.03) {
        const open = ease.outBack(seg(t, 0, 0.22), 1.5);
        // 1) 地面透视暗夜毒蔷薇根盘 + Ⅱ阶毒根刺须
        drawNightRose(p, 0, 0, 48 * open, -t * 0.8, G, V, fade * 0.88, { sy: 0.28, glowR: 20 });
        if (hasRoot) {
          drawThornyVine(p, 0, 0, -34, -8, -62, 2, Math.min(1, open), G, V, fade * 0.92);
          drawThornyVine(p, 0, 0, 32, -8, 58, 2, Math.min(1, open), G, V, fade * 0.92);
        }

        // 2) 躯干中央怒放的巨型暗夜紫翠毒蔷薇
        if (t >= 0.06) {
          const q = t - 0.06;
          const bSc = ease.outBack(clamp(q / 0.18), 1.5);
          drawNightRose(p, 0, -48, 32 * bSc, q * 1.2, G, V, fade * 0.96, { flash: clamp(1 - q / 0.08), glowR: 30 });
          if (q < 0.24) sparkle(p, 0, -48, 20 * (1 - q / 0.24), WHITE, G[4], 0.9);
        }

        // 3) ⅢB 淬炼：三道翠绿镶金精粹弧线向左侧友军阵地疾驰回哺！
        if (hasTemper && t >= 0.14) {
          const u = ease.outQuart(clamp((t - 0.14) / 0.34));
          const arcs = [
            [-118, -32, -56, -86],
            [-112, -52, -52, -54],
            [-106, -70, -48, -22],
          ];
          for (const [tx, ty, cx, cy] of arcs) {
            const ex = lerp(0, tx, u), ey = lerp(-48, ty, u);
            quadCurve(p, 0, -48, lerp(0, cx, u), lerp(-48, cy, u), ex, ey, (k) => (k > 0.75 ? hex("#ffe082") : G[4]), fade * 0.92);
            p.blend(Math.round(ex), Math.round(ey), WHITE, fade);
          }
        }
      }

      bubbles.draw(p, G, V);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
