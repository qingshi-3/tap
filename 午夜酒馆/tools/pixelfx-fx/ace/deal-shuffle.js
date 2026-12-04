// 王牌小队 · 莱拉「洗牌高潮 · 满堂彩开扇」专属特效（ace/deal-shuffle）：
// 补齐原版完全缺失的 ev.kind === 'climax' / Ⅱ阶挑牌烧牌 / ⅢB 满堂彩视觉高潮！
// 头顶优雅刷开一排 7 张半圆弧形薄荷青与黄金王牌大牌扇（Dealer's Grand Fan），
// 脚下卷起 3D 旋转飞牌飓风环；encore = 1（ⅢB 满堂彩）时追加第二轮黄金王牌二重奏！
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { MINT_SPECTRAL, DEAL_GOLD, DEAL_SPARKS, FlyingCards, drawTarotCard } from "./_phantomdeal.js";

export const meta = {
  name: "Ace phantom shuffle climax",
  desc: "A grand semicircular fan of 7 glowing mint-and-gold tarot cards snaps open overhead above a swirling 3D card cyclone; encore=1 triggers a golden second fan.",
  tags: ["cards", "discard", "climax", "lyra", "one-shot", "ace"],
  size: [248, 196],
  origin: [124, 152],
  duration: 1.28,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: MINT_SPECTRAL, gold: DEAL_GOLD, sparks: DEAL_SPARKS, encore: 0, seed: 79 },
};

const CLIMAX_T = 0.16;

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 5), R = new Rng(o.seed);
  const isEncore = Number(o.encore || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const cards = new FlyingCards(R);
  const lights = new Lights();

  let t = 0, fanned = false;

  return {
    update(dt) {
      t += dt;
      if (!fanned && t >= CLIMAX_T) {
        fanned = true;
        lights.add(0, -62, 58, isEncore ? G[3] : C[4], 0.92, 0.48);
        lights.add(0, -62, 24, WHITE, 0.9, 0.09);
        for (let i = 0; i < (isEncore ? 14 : 9); i++) {
          const a = -Math.PI * 0.5 + R.range(-1.15, 1.15), sp = R.range(75, 165);
          cards.add(0, -56, Math.cos(a) * sp, Math.sin(a) * sp, 5.2, 8.2, R.range(0.48, 0.78), R.range(0, 0.08), isEncore && i % 2 === 0);
        }
        for (let i = 0; i < 18; i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(75, 185);
          ps.spawn(P.SPARK, 0, -58, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.14, 0.30));
        }
      }
      cards.update(dt);
      ps.update(dt);
      lights.update(dt);
    },

    drawCyclone(p, back) {
      const fade = 1 - smooth(0.68, 1.18, t);
      if (fade <= 0.03) return;
      const open = ease.outBack(seg(t, 0, 0.22));
      const rx = 50 * open;
      band(p, 0, 0, rx, 0.28, 2, fade * 0.88, [C[1], C[3], C[5], G[3]], back ? (g) => Math.sin(g) < 0 : (g) => Math.sin(g) >= 0);

      // 6 张环绕角色腰际高速公转的 3D 秘牌
      for (let i = 0; i < 6; i++) {
        const ang = t * 5.2 + (i / 6) * TAU;
        if ((Math.sin(ang) < 0) !== back) continue;
        const cx = Math.cos(ang) * (rx * 0.88);
        const cy = -18 + Math.sin(ang) * (rx * 0.24);
        drawTarotCard(p, cx, cy, 5.0, 8.0, Math.sin(ang) * 0.35, ang * 2, C, G, fade * 0.92, isEncore && i % 2 === 0, 0);
      }
    },

    drawBack(p) {
      this.drawCyclone(p, true);
    },

    draw(p) {
      this.drawCyclone(p, false);

      // 头顶刷开的 7 张荷官半圆王牌大折扇！
      const fade = 1 - smooth(0.66, 1.18, t);
      if (fade > 0.03) {
        const sweep = ease.outBack(seg(t, 0.02, 0.24), 1.45);
        const N = 7;
        const fanR = 38 * sweep;
        const flash = clamp(1 - Math.abs(t - CLIMAX_T) / 0.08);
        for (let i = 0; i < N; i++) {
          const u = i / (N - 1) - 0.5; // -0.5 .. +0.5
          const ang = u * 1.65 * sweep;
          const cx = Math.sin(ang) * fanR;
          const cy = -44 - Math.cos(ang) * fanR;
          const isCenterAce = i === 3 || (isEncore && (i === 1 || i === 5));
          drawTarotCard(p, cx, cy, 6.8, 10.8, ang, 0, C, G, fade * 0.96, isCenterAce, flash);
        }
        if (t >= CLIMAX_T && t < CLIMAX_T + 0.24) {
          sparkle(p, 0, -82, 16 * (1 - (t - CLIMAX_T) / 0.24), WHITE, isEncore ? G[3] : C[5], 0.9);
        }
      }

      cards.draw(p, C, G);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
