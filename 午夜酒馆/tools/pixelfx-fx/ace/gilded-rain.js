// 王牌小队 · 维奥拉主动技「金币雨」专属特效（ace/gilded-rain）：
// 彻底取代旧版复用的 pfx_star_fall！在 Boss 头顶高空开启一道丝绒赤金【皇室天穹金库门】，
// 倾泻数十枚高速翻转反光的 3D 王冠金币暴雨砸向 Boss 并清脆弹落桥面：
//   - canBreak = 1（Ⅱ阶金雨破阵）：金雨正中追加一柄贯穿天地的【皇室破阵黄金战戟】，砸裂 Boss 蓄力条！
//   - debt = 1（ⅢB 借贷透支）：天穹金库门化作深绯红宝契印，金雨中穿插交叉绯金借贷锁链！
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { SOVEREIGN_GOLD, VELVET_RUBY, GOLD_SPARKS, BRONZE_DARK, CoinBarrage, drawRoyalCrown } from "./_gilded.js";
import { bline } from "./_higan.js";
import { blendPoly, strokePoly } from "./_lib.js";

export const meta = {
  name: "Ace gilded sovereign rain",
  desc: "An ornate royal treasury portal opens overhead, unleashing an angled barrage of 3D-flipping sovereign gold coins; canBreak=1 plunges a royal golden halberd down the center, debt=1 weaves crimson ledger chains.",
  tags: ["gold", "rain", "crown", "viola", "one-shot", "ace"],
  size: [272, 224],
  origin: [136, 182],
  duration: 1.52,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: SOVEREIGN_GOLD, ruby: VELVET_RUBY, sparks: GOLD_SPARKS, coins: 6, canBreak: 0, debt: 0, seed: 31 },
};

const HALBERD_T = 0.28;

export function create(o) {
  const C = fit(o.palette, 8), V = fit(o.ruby, 6), R = new Rng(o.seed);
  const nGold = clamp(o.coins | 0, 2, 12);
  const canBreak = Number(o.canBreak || 0) > 0;
  const isDebt = Number(o.debt || 0) > 0;

  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const barrage = new CoinBarrage(R, { gravity: 320, floor: 2 });
  const lights = new Lights();

  let t = 0, spawned = false, halberdHit = false;

  return {
    update(dt) {
      t += dt;
      if (!spawned) {
        spawned = true;
        lights.add(-8, -122, 38, isDebt ? V[3] : C[5], 0.85, 0.55);
        const count = 12 + nGold * 2;
        for (let i = 0; i < count; i++) {
          const startX = R.range(-44, 28);
          const delay = (i / count) * 0.42 + R.range(0, 0.04);
          barrage.add(
            startX,
            -120 + R.range(-5, 5),
            R.range(20, 56),
            R.range(165, 245),
            R.range(3.8, 5.0),
            R.range(0.76, 1.05),
            delay,
            -R.range(32, 72)
          );
        }
      }

      barrage.update(dt, (hx, hy) => {
        if (R.chance(0.55)) {
          lights.add(hx, hy, 20, C[5], 0.55, 0.10);
          for (let k = 0; k < 3; k++) {
            const a = R.range(0, TAU), sp = R.range(45, 105);
            ps.spawn(P.SPARK, hx, hy, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.10, 0.22));
          }
        }
      });

      if (canBreak && !halberdHit && t >= HALBERD_T) {
        halberdHit = true;
        lights.add(4, -44, 54, WHITE, 0.95, 0.14);
        lights.add(4, -44, 48, C[5], 0.9, 0.45);
        for (let i = 0; i < 18; i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(80, 195);
          ps.spawn(P.SPARK, 4, -40, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }
      }

      ps.update(dt);
      lights.update(dt);
    },

    drawPortal(p) {
      const open = ease.outBack(seg(t, 0, 0.18));
      const fade = 1 - smooth(0.76, 1.32, t);
      if (fade <= 0.02) return;
      const cx = -10, cy = -122;
      const rx = 56 * open, ry = 10 * open;

      for (let y = Math.round(-ry); y <= Math.round(ry); y++) {
        const v = y / Math.max(1, ry);
        const hw = Math.sqrt(Math.max(0, 1 - v * v)) * rx;
        for (let x = Math.round(-hw); x <= Math.round(hw); x++) {
          const d = Math.hypot(x / Math.max(1, rx), v);
          const col = d < 0.38 ? WHITE : d < 0.72 ? (isDebt ? V[4] : C[6]) : (isDebt ? V[2] : C[4]);
          p.blend(cx + x, cy + y, col, fade * (0.85 - d * 0.35));
        }
      }

      const N = 28;
      for (let i = 0; i < N; i++) {
        const a0 = (i / N) * TAU, a1 = ((i + 1) / N) * TAU;
        bline(
          p,
          cx + Math.cos(a0) * rx, cy + Math.sin(a0) * ry,
          cx + Math.cos(a1) * rx, cy + Math.sin(a1) * ry,
          isDebt && i % 2 === 0 ? V[3] : C[5],
          fade * 0.95
        );
      }
      drawRoyalCrown(p, cx, cy - ry - 4, 11 * open, 8.5 * open, C, V, fade * 0.95, clamp(1 - t / 0.14));
    },

    drawHalberd(p) {
      if (!canBreak || t < 0.14) return;
      const drop = ease.inQuart(clamp((t - 0.14) / (HALBERD_T - 0.14)));
      const fade = 1 - smooth(0.75, 1.26, t);
      if (fade <= 0.02) return;
      const tipY = lerp(-120, -4, drop);
      const topY = Math.max(-124, tipY - 92);
      const hx = 4;
      const flash = clamp(1 - Math.abs(t - HALBERD_T) / 0.09);

      bline(p, hx - 1, topY, hx - 1, tipY - 14, BRONZE_DARK, fade * 0.9);
      bline(p, hx, topY, hx, tipY - 14, flash > 0.4 ? WHITE : C[5], fade);
      bline(p, hx + 1, topY, hx + 1, tipY - 14, C[3], fade * 0.9);

      const spear = [[hx, tipY], [hx - 6, tipY - 16], [hx, tipY - 24], [hx + 6, tipY - 16]];
      const wingL = [[hx - 2, tipY - 16], [hx - 16, tipY - 26], [hx - 12, tipY - 10]];
      const wingR = [[hx + 2, tipY - 16], [hx + 16, tipY - 26], [hx + 12, tipY - 10]];
      blendPoly(p, wingL, flash > 0.3 ? WHITE : C[4], fade * 0.9);
      blendPoly(p, wingR, flash > 0.3 ? WHITE : C[5], fade * 0.9);
      blendPoly(p, spear, flash > 0.2 ? WHITE : C[6], fade * 0.96);
      strokePoly(p, spear, BRONZE_DARK, fade * 0.9, WHITE);

      if (t >= HALBERD_T && t < HALBERD_T + 0.32) {
        const q = (t - HALBERD_T) / 0.32;
        const k = 1 - q;
        sparkle(p, hx, -42, 20 * k, WHITE, C[5], 0.9);
        band(p, hx, -2, 62 * ease.outQuart(q), 0.28, 2, k * 0.85, [C[2], C[4], C[6], WHITE]);
      }
    },

    drawDebtChains(p) {
      if (!isDebt || t < 0.08) return;
      const fade = 1 - smooth(0.68, 1.18, t);
      if (fade <= 0.02) return;
      const u = ease.outCubic(clamp((t - 0.08) / 0.26));
      const lines = [
        [-42, -118, 34, -12],
        [22, -118, -36, -14],
      ];
      for (const [x0, y0, x1, y1] of lines) {
        const tx = lerp(x0, x1, u), ty = lerp(y0, y1, u);
        bline(p, x0, y0, tx, ty, V[3], fade * 0.85);
        for (let k = 1; k <= 7; k++) {
          const fk = (k / 8) * u;
          p.blend(Math.round(lerp(x0, x1, fk)), Math.round(lerp(y0, y1, fk)), C[5], fade);
        }
      }
    },

    draw(p) {
      this.drawPortal(p);
      this.drawDebtChains(p);
      barrage.draw(p, C, V);
      this.drawHalberd(p);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
