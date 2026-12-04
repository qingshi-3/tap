// 王牌小队 · 薇洛主动技「暗夜催化 · 秘毒转生」专属特效（ace/venom-catalyze）：
// 彻底取代旧版复用的 pfx_acid_splash！
// Boss 脚下钻出四条带刺紫黑荆棘藤盘绕锁缚，高空一枚哥特水晶炼金烧瓶轰然碎裂，
// 将本手剑光全部催化成漫天盘旋的荧光翠绿毒泡与暗夜紫蔷薇孢子云！
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { EMERALD_TOXIN, NIGHT_BRIAR, VENOM_SPARKS, VenomBubbles, drawNightRose, drawThornyVine } from "./_venomrose.js";
import { blendPoly, strokePoly } from "./_lib.js";

export const meta = {
  name: "Ace venom rose catalyze",
  desc: "Thorny dark-violet briar vines coil up around the target as a crystalline emerald alembic shatters overhead, transmuting strikes into swirling toxin bubbles and blooming Night-Roses.",
  tags: ["poison", "rose", "alchemy", "willow", "one-shot", "ace"],
  size: [248, 204],
  origin: [124, 158],
  duration: 1.34,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: EMERALD_TOXIN, briar: NIGHT_BRIAR, sparks: VENOM_SPARKS, seed: 67 },
};

const SHATTER_T = 0.16;

export function create(o) {
  const G = fit(o.palette, 8), V = fit(o.briar, 6), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const bubbles = new VenomBubbles(R);
  const lights = new Lights();

  let t = 0, shattered = false;

  return {
    update(dt) {
      t += dt;
      if (!shattered && t >= SHATTER_T) {
        shattered = true;
        lights.add(0, -68, 56, G[4], 0.92, 0.48);
        lights.add(0, -42, 44, V[3], 0.78, 0.52);
        for (let i = 0; i < 16; i++) {
          const a = R.range(0, TAU), sp = R.range(35, 115);
          bubbles.add(
            Math.cos(a) * R.range(4, 18),
            -68 + Math.sin(a) * R.range(4, 14),
            Math.cos(a) * sp,
            Math.sin(a) * sp * 0.65 + 18,
            R.range(2.6, 4.4),
            R.range(0.55, 0.96),
            R.range(0, 0.08)
          );
        }
        for (let i = 0; i < 18; i++) {
          const a = R.range(0, TAU), sp = R.range(75, 185);
          ps.spawn(P.SPARK, 0, -68, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.14, 0.30));
        }
      }
      bubbles.update(dt);
      ps.update(dt);
      lights.update(dt);
    },

    drawFlask(p) {
      // 0 .. SHATTER_T：一枚倒悬倾倒的菱形水晶炼金烧瓶在 y=-78 处急速凝结并闪白迸裂
      if (t >= SHATTER_T + 0.05) return;
      const u = clamp(t / SHATTER_T);
      const sc = ease.outBack(u, 1.6);
      const cy = lerp(-96, -70, u);
      const body = [
        [0, cy - 16 * sc],
        [13 * sc, cy + 2 * sc],
        [6 * sc, cy + 14 * sc],
        [-6 * sc, cy + 14 * sc],
        [-13 * sc, cy + 2 * sc],
      ];
      blendPoly(p, body, t >= SHATTER_T ? WHITE : G[4], 0.9);
      strokePoly(p, body, V[4], 0.95, WHITE);
    },

    drawBack(p) {
      const fade = 1 - smooth(0.72, 1.24, t);
      if (fade > 0.03) {
        const open = ease.outCubic(seg(t, 0, 0.24));
        band(p, 0, 0, 52 * open, 0.28, 2, fade * 0.85, [V[1], V[3], G[3], G[5]], (g) => Math.sin(g) < 0);
        drawThornyVine(p, -42, 0, -52, -46, -14, -84, open, G, V, fade * 0.88);
        drawThornyVine(p, 42, 0, 52, -44, 16, -82, open, G, V, fade * 0.88);
      }
    },

    draw(p) {
      const fade = 1 - smooth(0.72, 1.24, t);
      if (fade > 0.03) {
        const open = ease.outCubic(seg(t, 0, 0.24));
        band(p, 0, 0, 52 * open, 0.28, 2, fade * 0.92, [V[1], V[3], G[3], G[5]], (g) => Math.sin(g) >= 0);
        // 前景交错盘绕的带刺暗紫荆棘藤
        drawThornyVine(p, -34, 2, 26, -32, -18, -72, open, G, V, fade * 0.95);
        drawThornyVine(p, 34, 2, -26, -36, 20, -70, open, G, V, fade * 0.95);
      }

      this.drawFlask(p);

      // 烧瓶碎裂瞬间绽开一朵哥特暗夜毒蔷薇与双色旋涡环
      const q = t - SHATTER_T;
      if (q >= 0 && fade > 0.03) {
        const sc = ease.outBack(clamp(q / 0.18), 1.45);
        drawNightRose(p, 0, -56, 26 * sc, q * 1.4, G, V, fade * 0.95, { flash: clamp(1 - q / 0.08), glowR: 26 });
        if (q < 0.28) {
          const k = 1 - q / 0.28;
          p.ring(0, -56, 54 * ease.outQuart(q / 0.28), 2, G[4], k * 0.88);
          sparkle(p, 0, -56, 18 * k, WHITE, G[4], 0.9);
        }
      }

      bubbles.draw(p, G, V);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
