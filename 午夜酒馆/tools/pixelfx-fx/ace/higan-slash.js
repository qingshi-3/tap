// 王牌小队 · 红叶「燃血凝刃 ×1.5 / 刀尖起舞 ×2」专属斩击特效（ace/higan-slash）：
// 与露西娅的粉白樱花月牙斩完全区分：
//   - 浮世绘黑漆底衬刀弧（#110206 浓墨背影）托出炽烈朱砂→泥金刀锋，刀路后沿甩出鲜红血珠；
//   - 一道细如发丝的绯红血线横贯伤口、骤然绷紧引爆，伤口中心怒放一朵完整的 6 簇反卷长花丝【曼珠沙华】！
//   - level = 1（燃血凝刃 ×1.5）：大弧度逆袈裟黑漆朱金斩 + 血线断切 + 单冠曼珠沙华怒放；
//   - level = 2（1 血 · 刀尖起舞 ×2）：双返朱金绝命连斩 + 旋舞彼岸红伞残影 + 外朱内金双冠曼珠沙华盛放！
// 原点在斩中点（Boss 胸口）。
import { Particles, Lights, P, Rng, fit, sparkle, flare, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { through, onSwing, smear, slashEnd, glowAlong } from "../melee/_lib.js";
import { VERMILION, GILDED, BLOOD_SPARKS, LACQUER, Filaments, drawHiganbana, drawWagasa, bline } from "./_higan.js";

export const meta = {
  name: "Ace higanbana blood slash",
  desc: "Lacquer-backed vermilion-gold katana arc cuts across a taut crimson blood-thread, erupting a full curling-stamen Red Spider Lily (level 2 adds twin counter-slash, spinning wagasa phantom, and gilded double-crown bloom).",
  tags: ["melee", "slash", "katana", "blood", "higanbana", "vermilion", "gold", "one-shot", "ace"],
  size: [264, 204],
  origin: [132, 106],
  duration: 1.65,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: VERMILION, gold: GILDED, sparks: BLOOD_SPARKS, level: 1, seed: 11 },
};

function drawLacquerSlash(p, s, t, C, G, hot = 0) {
  const u = t - s.t0;
  if (u < 0) return;
  const life = s.sweep + s.hold + s.trail;
  const head = ease.outExpo(clamp(u / s.sweep));
  const tail = smooth(s.sweep + s.hold, life, u);
  const age = clamp(u / life);
  const U = s.span * head, T = s.span * tail, W = s.W * (1 - tail * 0.5);
  if (tail < 1 && U - T > 0.01) {
    // 1) 外侧 3px 黑漆浓墨背影（浮世绘刀势层次）
    const backS = { ...s, R: s.R + 2.8 };
    smear(p, backS, Math.max(0, T - 0.04), U, W + 5.2, (uu, r, out) => {
      const v = (uu - T) / Math.max(0.01, U - T);
      const w = (W + 5.2) * Math.pow(Math.sin(Math.PI * clamp(v, 0, 1)), 0.72);
      if (w < 0.4 || r < backS.R - w) return;
      out.c = LACQUER;
      out.a = Math.min(0.94, clamp(v / 0.16) * (1 - age * 0.42));
    });

    // 2) 主刀弧：锋口炽白/泥金 → 刀腹朱砂绯红 → 内缘暗胭脂
    smear(p, s, T, U, W, (uu, r, out) => {
      const v = (uu - T) / (U - T);
      const w = W * Math.pow(Math.sin(Math.PI * Math.pow(v, 1.32)), 0.66);
      if (w < 0.35) return;
      const q = (s.R - r) / w;
      if (q < 0 || q > 1) return;
      if (hot > 0.5 && q < 0.58) {
        out.c = WHITE;
      } else if (q < 0.18 && age < 0.5) {
        out.c = WHITE;
      } else if (q < 0.36) {
        out.c = age < 0.58 ? G[4] : C[6];
      } else if (q < 0.7) {
        out.c = C[4];
      } else {
        out.c = C[2];
      }
      out.a = Math.min(1, v / 0.22);
    });
    glowAlong(p, s, s.R - W * 0.35, T, U, 8 + W, C[4], (uu) => (0.28 + hot * 0.3) * (1 - age) * ((uu - T) / (U - T)), 0, 0.28);
  }
}

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6), Rg = new Rng(o.seed);
  const lv = clamp(Math.round(o.level || 1), 1, 2);
  const ps = new Particles({ rng: Rg, ground: () => 86, sparks: o.sparks });
  const fils = new Filaments(Rg, { gravity: 26, drag: 2.75, sway: 20, floor: 86 });
  const lights = new Lights();

  const cutDefs = [
    { t: 0.03, x: 0, y: 2, th: -0.66, dir: -1, R: 58, span: 1.88, W: 14.5 },
    { t: 0.13, x: 2, y: -2, th: 0.74, dir: 1, R: 60, span: 1.92, W: 15.5 },
  ].slice(0, lv);

  const cuts = cutDefs.map((c) => ({
    ...through(c.x, c.y, c.th, c.dir, c.R, c.span, 0.52),
    W: c.W, t0: c.t, sweep: 0.055, hold: 0.06, trail: 0.28,
  }));

  const BLOOM_T = lv === 2 ? 0.23 : 0.13;
  const hitDone = cuts.map(() => false);
  let bloomDone = false;
  let t = 0;

  return {
    update(dt) {
      t += dt;

      cuts.forEach((s, idx) => {
        if (hitDone[idx] || t < s.t0 + s.sweep * 0.72) return;
        hitDone[idx] = true;
        const e = slashEnd(s), ang = Math.atan2(e.dy, e.dx);
        lights.add(0, 0, 52, C[4], 0.65, 0.26);
        for (let i = 0; i < 10 + lv * 3; i++) {
          const a = ang + Rg.range(-0.55, 0.55), sp = Rg.range(150, 350);
          ps.spawn(P.SPARK, e.x, e.y, Math.cos(a) * sp, Math.sin(a) * sp, Rg.range(0.14, 0.32));
        }
        for (let i = 0; i < 10; i++) {
          const u = s.span * Rg.range(0.2, 0.95);
          const [bx, by] = onSwing(s, s.R - 1, u);
          const ox = bx - s.cx, oy = by - s.cy, l = Math.hypot(ox, oy) || 1;
          fils.addDrop(bx, by, (ox / l) * Rg.range(45, 115), (oy / l) * Rg.range(35, 95) + 12, Rg.range(0.45, 0.85), Rg.range(1.2, 1.9), 0, 1.15);
        }
      });

      if (!bloomDone && t >= BLOOM_T) {
        bloomDone = true;
        lights.add(0, 0, lv === 2 ? 86 : 66, C[4], 0.92, 0.52);
        lights.add(0, 0, 28, WHITE, 0.9, 0.09);
        const nFils = lv === 2 ? 28 : 18;
        for (let i = 0; i < nFils; i++) {
          const a = (i / nFils) * TAU + Rg.range(-0.14, 0.14);
          const sp = Rg.range(65, lv === 2 ? 190 : 145);
          fils.addFilament(
            Math.cos(a) * 4, Math.sin(a) * 4,
            Math.cos(a) * sp * 1.1, Math.sin(a) * sp * 0.9 - Rg.range(10, 38),
            Rg.range(0.78, 1.35),
            Rg.range(7.5, lv === 2 ? 12.5 : 10),
            Rg.range(0, 0.04),
            lv === 2 ? i % 3 === 0 : i % 4 === 0
          );
        }
        for (let i = 0; i < 14 + lv * 7; i++) {
          const a = Rg.range(0, TAU), sp = Rg.range(130, 360);
          ps.spawn(P.SPARK, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 18, Rg.range(0.16, 0.38));
        }
        for (let i = 0; i < 8; i++) {
          ps.spawn(P.STAR, Rg.range(-38, 38), Rg.range(-32, 32), 0, -6, Rg.range(0.28, 0.52), i % 2 ? G[4] : WHITE, Rg.range(1.2, 2.4), Rg.range(0.05, 0.22));
        }
      }

      ps.update(dt);
      fils.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      const q = t - BLOOM_T;
      if (q >= -0.05 && q < 0.85) {
        const k = 1 - smooth(0.2, 0.85, Math.max(0, q));
        p.disc(0, 0, (lv === 2 ? 48 : 34) * k, C[0], 0.46 * k);
        p.glow(0, 0, lv === 2 ? 78 : 56, C[3], 0.42 * k);
      }
      // lv=2（刀尖起舞 ×2）：背后展开一轮正面同心旋转的【十骨蛇目红伞轮】，与前景双冠曼珠沙华形成严丝合缝的放射构图！
      if (lv === 2 && q >= -0.02 && q < 0.76) {
        const open = ease.outBack(clamp((q + 0.02) / 0.16), 1.55);
        const fade = (1 - smooth(0.42, 0.76, q)) * 0.82;
        const Rw = 46 * open, rot = q * 2.6;
        p.disc(0, 0, Rw, C[2], 0.34 * fade);
        p.ring(0, 0, Rw, 2, C[0], 0.85 * fade);
        p.ring(0, 0, Rw * 0.68, 2, G[3], 0.72 * fade);
        for (let i = 0; i < 10; i++) {
          const a = rot + (i / 10) * TAU;
          const x1 = Math.cos(a) * Rw, y1 = Math.sin(a) * Rw;
          bline(p, 0, 0, x1, y1, i % 2 === 0 ? G[3] : C[1], 0.78 * fade);
          p.blend(Math.round(x1), Math.round(y1), G[4], 0.9 * fade);
        }
      }
    },

    draw(p) {
      const q = t - BLOOM_T;
      const flash = q >= 0 && q < 0.065 ? 1 : 0;

      // 1) 紧绷绯红血线（先横贯屏幕两侧，在 BLOOM_T 瞬间闪白崩断）
      const threadStart = BLOOM_T - 0.08;
      if (t >= threadStart && t < BLOOM_T + 0.36) {
        const open = ease.outExpo(seg(t, threadStart, BLOOM_T));
        const fade = 1 - smooth(BLOOM_T + 0.08, BLOOM_T + 0.36, t);
        const L = (lv === 2 ? 114 : 94) * open;
        const ang = lv === 2 ? -0.11 : 0.13;
        const dx = Math.cos(ang) * L, dy = Math.sin(ang) * L;
        if (flash) {
          p.beam(-dx, -dy, dx, dy, 2.2, WHITE, 1);
          p.glowLine(-dx, -dy, dx, dy, 13, G[4], 0.85);
        } else {
          bline(p, -dx, -dy + 1, dx, dy + 1, C[0], fade * 0.78);
          bline(p, -dx, -dy, dx, dy, (u) => (Math.abs(u - 0.5) < 0.24 ? G[4] : C[5]), fade);
          p.glowLine(-dx, -dy, dx, dy, 7, C[4], 0.4 * fade);
        }
      }

      // 2) 黑漆衬底 + 朱砂泥金刀弧
      for (const s of cuts) {
        drawLacquerSlash(p, s, t, C, G, flash);
        const e = slashEnd(s), g = t - s.t0 - s.sweep * 0.65;
        if (g > 0 && g < 0.2) {
          sparkle(p, e.x, e.y, 9 * ease.outBack(Math.min(1, g / 0.05)) * (1 - g / 0.2), WHITE, G[4], 0.65);
        }
      }

      // 3) 伤口中央怒放的 6 簇反卷长花丝【曼珠沙华】！
      if (q >= 0 && q < 0.92) {
        const unfurl = ease.outBack(clamp(q / 0.18), 1.38);
        const fade = 1 - smooth(0.4, 0.9, q);
        const mainR = (lv === 2 ? 52 : 42) * (0.86 + 0.18 * Math.min(1, q / 0.5));
        drawHiganbana(p, 0, 0, mainR, -0.22 + q * 0.6, C, G, fade, {
          unfurl,
          hot: flash,
          clusters: 6,
          curlSign: 1,
        });
        if (lv === 2) {
          drawHiganbana(p, 0, 0, mainR * 0.58, 0.35 - q * 1.1, G.concat([WHITE, WHITE]), G, fade * 0.95, {
            unfurl: clamp(q / 0.15, 0.22, 1.06),
            hot: flash,
            clusters: 6,
            curlSign: -1,
          });
        }
        if (q < 0.22) {
          flare(p, 0, 0, (lv === 2 ? 40 : 28) * (1 - q / 0.22), 1 - q / 0.22, [C[3], C[5], G[4], WHITE]);
        }
      }

      fils.draw(p, C, G);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
