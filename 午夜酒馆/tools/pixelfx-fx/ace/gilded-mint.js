// 王牌小队 · 维奥拉「皇室铸币 / 借贷契印」专属特效（ace/gilded-mint）：
// 开局自带 8G / 过波赏金 +2G / ⅢA 复利爆发 / ⅢB 借贷透支触发时：
// 脚下展开丝绒八角皇室铸币法阵，喷涌出多枚 3D 翻转的王冠金币并在头顶托起三尖红宝王冠；
// 若 debt = 1（ⅢB 借贷透支），法阵与王冠周围交织绯红金边契约锁链！
// 原点在目标脚下 (0, 0)。
import { Particles, Lights, P, Rng, fit, sparkle, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { SOVEREIGN_GOLD, VELVET_RUBY, GOLD_SPARKS, CoinBarrage, drawRoyalCrown } from "./_gilded.js";
import { bline, quadCurve } from "./_higan.js";

export const meta = {
  name: "Ace gilded royal mint",
  desc: "An octagonal royal treasury seal opens underfoot, erupting a fountain of spinning 3D sovereign coins beneath a floating ruby crown; debt=1 weaves crimson ledger chains.",
  tags: ["gold", "crown", "buff", "viola", "one-shot", "ace"],
  size: [208, 176],
  origin: [104, 142],
  duration: 1.18,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: SOVEREIGN_GOLD, ruby: VELVET_RUBY, sparks: GOLD_SPARKS, debt: 0, seed: 29 },
};

export function create(o) {
  const C = fit(o.palette, 8), V = fit(o.ruby, 6), R = new Rng(o.seed);
  const isDebt = Number(o.debt || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const coins = new CoinBarrage(R, { gravity: 215, floor: 2 });
  const lights = new Lights();

  let t = 0, burst = false;

  return {
    update(dt) {
      t += dt;
      if (!burst) {
        burst = true;
        lights.add(0, -38, 58, isDebt ? V[3] : C[5], 0.88, 0.45);
        lights.add(0, -54, 22, WHITE, 0.85, 0.09);
        for (let i = 0; i < 10; i++) {
          const ang = -Math.PI * 0.5 + R.range(-0.68, 0.68);
          const sp = R.range(92, 165);
          coins.add(
            R.range(-14, 14), -10,
            Math.cos(ang) * sp * 0.55, Math.sin(ang) * sp,
            R.range(3.6, 4.8), R.range(0.72, 1.02), R.range(0, 0.10), null
          );
        }
        for (let i = 0; i < 14; i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(60, 165);
          ps.spawn(P.SPARK, 0, -32, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.34));
        }
      }
      coins.update(dt);
      ps.update(dt);
      lights.update(dt);
    },

    drawOctagon(p, back) {
      const open = ease.outBack(seg(t, 0, 0.20));
      const fade = 1 - smooth(0.68, 1.12, t);
      if (fade <= 0.02) return;
      const rx = 50 * open, ry = rx * 0.28;
      const rot = t * 0.45;
      for (let i = 0; i < 8; i++) {
        const a0 = rot + (i / 8) * TAU, a1 = rot + ((i + 1) / 8) * TAU;
        if ((Math.sin((a0 + a1) * 0.5) < 0) !== back) continue;
        const x0 = Math.cos(a0) * rx, y0 = Math.sin(a0) * ry;
        const x1 = Math.cos(a1) * rx, y1 = Math.sin(a1) * ry;
        bline(p, x0, y0, x1, y1, isDebt ? V[3] : C[5], fade * 0.92);
        bline(p, x0 * 0.72, y0 * 0.72, x1 * 0.72, y1 * 0.72, C[4], fade * 0.72);
        p.blend(Math.round(x0), Math.round(y0), WHITE, fade);
      }
    },

    drawBack(p) {
      this.drawOctagon(p, true);
    },

    draw(p) {
      this.drawOctagon(p, false);

      // 借贷透支模式：两道交叉绯红金边契约锁链束向头顶王冠
      const fade = 1 - smooth(0.64, 1.08, t);
      if (isDebt && fade > 0.03) {
        const reach = ease.outCubic(seg(t, 0.04, 0.26));
        for (const s of [-1, 1]) {
          quadCurve(p, s * 42, -2, s * 16, -34, -s * 24 * reach, -66 * reach, (u) => (u > 0.7 ? C[5] : V[3]), fade * 0.88);
          // 锁链扣节亮点
          for (let k = 1; k <= 5; k++) {
            const u = (k / 6) * reach;
            const lx = (1 - u) * (1 - u) * (s * 42) + 2 * (1 - u) * u * (s * 16) + u * u * (-s * 24);
            const ly = (1 - u) * (1 - u) * (-2) + 2 * (1 - u) * u * (-34) + u * u * (-66);
            p.blend(Math.round(lx), Math.round(ly), C[6], fade);
          }
        }
      }

      // 头顶浮现三尖皇室红宝王冠
      if (fade > 0.03) {
        const sc = ease.outBack(seg(t, 0.05, 0.22), 1.7);
        const cy = -64 - smooth(0.5, 1.0, t) * 8;
        drawRoyalCrown(p, 0, cy, 17 * sc, 13 * sc, C, V, fade * 0.95, clamp(1 - t / 0.14));
        if (t < 0.28) sparkle(p, 0, cy - 11, 11 * (1 - t / 0.28), WHITE, C[5], 0.85);
      }

      coins.draw(p, C, V);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
