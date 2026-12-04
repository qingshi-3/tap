// 王牌小队 · 卡米拉「深渊契约缔结 / ⅢB破契赎罪」双态专属特效（ace/abyss-seal）：
//   - atone = 0（签下深渊契约）：四根黑曜紫红罪契铁链从四角贯入锁死悬空的深渊荆棘王冠与罪眼法阵；
//   - atone = 1（ⅢB「赎罪」清空全部诅咒代价并化为赏金）：四条铁链应声寸寸崩断炸成漫天圣金星屑，深渊王冠沐浴圣金晨曦加冕升空！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { ABYSS_MAGENTA, VOID_OBSIDIAN, ATONE_GOLD, ABYSS_SPARKS, drawAbyssCrown, drawAbyssChain } from "./_abyss.js";

export const meta = {
  name: "Ace abyssal pact seal & atonement",
  desc: "Four iron-crimson chains bind a hovering Abyssal Crown in dark void flames; atone=1 shatters all chains into golden absolution sparks.",
  tags: ["abyss", "chains", "crown", "camilla", "one-shot", "ace"],
  size: [264, 200],
  origin: [132, 144],
  duration: 1.28,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: ABYSS_MAGENTA, voidPal: VOID_OBSIDIAN, goldPal: ATONE_GOLD, sparks: ABYSS_SPARKS, atone: 0, seed: 103 },
};

export function create(o) {
  const M = fit(o.palette, 8), V = fit(o.voidPal, 6), G = fit(o.goldPal, 7), R = new Rng(o.seed);
  const atone = Number(o.atone || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, climaxed = false;

  return {
    update(dt) {
      t += dt;
      if (!climaxed && t >= 0.22) {
        climaxed = true;
        lights.add(0, -48, 66, atone ? G[4] : M[4], 0.95, 0.52);
        lights.add(0, -48, 28, WHITE, 1.0, 0.10);
        for (let i = 0; i < 24; i++) {
          const a = R.range(0, TAU), sp = R.range(70, 195);
          ps.spawn(P.SPARK, 0, -48, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.34));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.70, 1.22, t);
      if (fade > 0.03) {
        const open = ease.outBack(seg(t, 0, 0.20), 1.45);
        // 1) 地面契约法环
        const groundCol = atone && t >= 0.22 ? G[4] : M[4];
        const rx = 54 * open, ry = 15 * open;
        for (let i = 0; i < 64; i++) {
          const a = t * 1.2 + (i / 64) * TAU;
          p.blend(Math.round(Math.cos(a) * rx), Math.round(Math.sin(a) * ry), i % 2 === 0 ? groundCol : V[4], fade * 0.85);
        }

        // 2) 四方贯入的深渊罪契铁链（atone=1 时在 0.22s 寸寸崩断炸裂！）
        const reach = ease.outQuart(clamp(t / 0.18));
        const shatter = atone && t >= 0.22 ? ease.outCubic(clamp((t - 0.22) / 0.42)) : 0;
        const chainFade = fade * (atone ? 1 - smooth(0.30, 0.72, t) : 1);
        const anchors = [
          [-96, -104, -14, -54],
          [96, -104, 14, -54],
          [-88, -4, -14, -42],
          [88, -4, 14, -42],
        ];
        if (chainFade > 0.04) {
          for (const [ax, ay, tx, ty] of anchors) {
            const ex = ax + (tx - ax) * reach;
            const ey = ay + (ty - ay) * reach;
            drawAbyssChain(p, ax, ay, ex, ey, 8, V, M, G, chainFade, shatter);
          }
        }

        // 3) 悬空加冕的五尖刺深渊王冠
        const crownY = -50 - (atone && t >= 0.22 ? ease.outCubic(clamp((t - 0.22) / 0.55)) * 18 : 0);
        const cFlash = t >= 0.20 && t < 0.34 ? 1 - (t - 0.20) / 0.14 : 0;
        drawAbyssCrown(p, 0, crownY, 24 * open, 20 * open, M, V, G, fade, atone && t >= 0.22, cFlash);
        p.glow(0, crownY, 28, atone && t >= 0.22 ? G[4] : M[4], fade * 0.42);
        if (t >= 0.20 && t < 0.44) {
          sparkle(p, 0, crownY, 24 * (1 - (t - 0.20) / 0.24), WHITE, atone ? G[4] : M[4], 0.95);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
