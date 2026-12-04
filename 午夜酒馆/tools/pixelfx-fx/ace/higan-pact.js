// 王牌小队 · 红叶「燃血献祭 / 血盾」专属特效（ace/higan-pact）：
// 队员自扣血触发红叶被动时：脚下绽开地面透视曼珠沙华法阵（前后分层包裹队员），
// 绯红血珠反重力浮空并化作三股朱金血丝螺旋缠绕上升，在胸前凝成炽白描金刃芒与彼岸花印；
// 若已习得 ⅢB「血盾」（options.shield = 1），上升的血丝在头顶轰然化作一柄旋转庇护的半透明泥金朱骨【血盾红伞罩】，垂落金红血珠护住全身！
// 原点在自扣血队员脚下 (0, 0)。
import { Particles, Lights, P, Rng, fit, sparkle, band, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { VERMILION, GILDED, BLOOD_SPARKS, Filaments, drawHiganbana, drawWagasa, bline, quadCurve } from "./_higan.js";

export const meta = {
  name: "Ace higan blood pact",
  desc: "A crimson spider-lily sigil blooms underfoot as rising blood-dew droplets spiral into gilded blade threads; with shield=1, a spinning translucent gilded-vermilion wagasa canopy ward opens overhead.",
  tags: ["blood", "buff", "shield", "higanbana", "wagasa", "crimson", "gold", "one-shot", "ace"],
  size: [204, 188],
  origin: [102, 152],
  duration: 1.28,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: VERMILION, gold: GILDED, sparks: BLOOD_SPARKS, shield: 0, seed: 7 },
};

const CONDENSE_T = 0.22; // 血丝凝成燃血刃芒 / 撑开血盾红伞罩的时刻

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6), R = new Rng(o.seed);
  const hasShield = Number(o.shield || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const fils = new Filaments(R, { gravity: -34, drag: 2.3, sway: 18, floor: 4 });
  const wardDrops = new Filaments(R, { gravity: 95, drag: 2.0, sway: 10, floor: 2 });
  const lights = new Lights();

  const strands = Array.from({ length: 3 }, (_, i) => ({
    ph0: (i / 3) * TAU + R.range(-0.12, 0.12),
    r0: 27 + (i % 2) * 5,
    gold: i === 2,
  }));

  let t = 0, ignited = false, condensed = false, emitAcc = 0, wardTips = [];

  return {
    update(dt) {
      t += dt;
      if (!ignited) {
        ignited = true;
        lights.add(0, -8, 46, C[4], 0.65, 0.42);
        // 脚下炸起一圈反重力绯红血珠与曼珠沙华反卷花丝
        for (let i = 0; i < 14; i++) {
          const a = (i / 14) * TAU + R.range(-0.12, 0.12), rad = R.range(10, 30);
          fils.addDrop(
            Math.cos(a) * rad,
            Math.sin(a) * rad * 0.26 - 2,
            Math.cos(a) * R.range(-16, 16),
            -R.range(46, 102),
            R.range(0.55, 0.92),
            R.range(1.1, 1.8),
            R.range(0, 0.12),
            1
          );
        }
        for (let i = 0; i < 9; i++) {
          const a = R.range(0, TAU), rad = R.range(8, 26);
          fils.addFilament(
            Math.cos(a) * rad,
            -4,
            Math.cos(a) * R.range(12, 38),
            -R.range(42, 88),
            R.range(0.65, 1.02),
            R.range(6.5, 9.5),
            R.range(0, 0.1),
            i % 3 === 0
          );
        }
      }

      if (t < 0.55) {
        emitAcc += dt * 32;
        while (emitAcc >= 1) {
          emitAcc -= 1;
          ps.spawn(P.EMBER, R.range(-20, 20), -R.range(2, 36), R.range(-14, 14), -R.range(32, 68), R.range(0.35, 0.68), R.chance(0.38) ? G[4] : C[5], R.range(1, 1.7));
          if (hasShield && condensed && wardTips.length > 0 && R.chance(0.45)) {
            const tp = R.pick(wardTips);
            wardDrops.addDrop(tp.x, tp.y + 1, R.range(-6, 6), R.range(8, 26), R.range(0.45, 0.78), R.range(1.0, 1.5), 0, 1);
          }
        }
      }

      if (!condensed && t >= CONDENSE_T) {
        condensed = true;
        const focusY = hasShield ? -62 : -48;
        lights.add(0, focusY, hasShield ? 58 : 46, hasShield ? G[4] : C[5], 0.85, 0.45);
        lights.add(0, focusY, 18, WHITE, 0.8, 0.08);
        const nSparks = hasShield ? 16 : 11;
        for (let i = 0; i < nSparks; i++) {
          const a = R.range(0, TAU), sp = R.range(80, 195);
          ps.spawn(P.SPARK, 0, focusY, Math.cos(a) * sp, Math.sin(a) * sp * 0.7 - 15, R.range(0.14, 0.32));
        }
        for (let i = 0; i < (hasShield ? 10 : 6); i++) {
          const a = R.range(0, TAU);
          fils.addFilament(
            Math.cos(a) * 10, focusY + Math.sin(a) * 6,
            Math.cos(a) * R.range(32, 82), Math.sin(a) * R.range(20, 55) - 20,
            R.range(0.55, 0.88), R.range(6.5, 9.5), 0, hasShield || i % 2 === 0
          );
        }
      }

      ps.update(dt);
      fils.update(dt);
      wardDrops.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      const open = ease.outBack(seg(t, 0, 0.22));
      const fade = 1 - smooth(0.72, 1.22, t);
      if (fade > 0.02) {
        const r = 40 * open;
        p.glow(0, -4, 44, C[3], 0.26 * fade);
        band(p, 0, 0, r * 0.8, 0.28, 2, fade * 0.85, [C[1], C[3], C[5], G[4]], (g) => Math.sin(g) < 0, t < 0.08);
        drawHiganbana(p, 0, 0, r, t * 0.55, C, G, fade * 0.9, {
          sy: 0.28,
          unfurl: clamp(t / 0.24, 0.2, 1.05),
          hot: t < 0.06 ? 0.8 : 0,
          keep: (g) => Math.sin(g) < 0,
        });
      }
      this.drawHelix(p, true);
    },

    draw(p) {
      const open = ease.outBack(seg(t, 0, 0.22));
      const fade = 1 - smooth(0.72, 1.22, t);
      if (fade > 0.02) {
        const r = 40 * open;
        band(p, 0, 0, r * 0.8, 0.28, 2, fade * 0.95, [C[1], C[3], C[5], G[4]], (g) => Math.sin(g) >= 0, t < 0.08);
        drawHiganbana(p, 0, 0, r, t * 0.55, C, G, fade, {
          sy: 0.28,
          unfurl: clamp(t / 0.24, 0.2, 1.05),
          hot: t < 0.06 ? 0.8 : 0,
          keep: (g) => Math.sin(g) >= 0,
        });
      }

      this.drawHelix(p, false);

      const q = t - CONDENSE_T;
      if (q >= 0) {
        if (hasShield) {
          this.drawUmbrellaWard(p, q);
        } else {
          this.drawBladeFocus(p, q);
        }
      }

      wardDrops.draw(p, C, G);
      fils.draw(p, C, G);
      ps.draw(p);
      lights.draw(p);
    },

    drawHelix(p, back) {
      const rise = seg(t, 0.02, 0.42);
      const tail = seg(t, 0.22, 0.68);
      if (rise <= 0 || tail >= 1) return;
      const k = 1 - smooth(0.45, 0.72, t);
      const topH = hasShield ? 64 : 54;
      for (const st of strands) {
        const N = 26;
        let prev = null;
        for (let i = 0; i <= N; i++) {
          const u = lerp(tail, rise, i / N);
          const ang = st.ph0 + u * TAU * 1.35 + t * 4.2;
          const isBack = Math.sin(ang) < 0;
          const rad = st.r0 * (1 - u * 0.58);
          const x = Math.cos(ang) * rad;
          const y = -u * topH + Math.sin(ang) * 4 * (1 - u * 0.5);
          if (prev && isBack === back) {
            const col = u > 0.82 ? WHITE : st.gold ? G[4] : C[5];
            bline(p, prev[0], prev[1], x, y, col, k * (0.35 + 0.65 * (i / N)));
          }
          prev = [x, y];
        }
      }
    },

    drawBladeFocus(p, q) {
      const fade = 1 - smooth(0.24, 0.66, q);
      if (fade <= 0.02) return;
      const sc = ease.outBack(clamp(q / 0.1));
      const cy = -48;
      const L = 32 * sc;
      const dx = Math.cos(-0.56) * L, dy = Math.sin(-0.56) * L;
      bline(p, -dx - 1, cy - dy, dx - 1, cy + dy, C[0], fade * 0.85);
      bline(p, -dx, cy - dy, dx, cy + dy, (u) => (Math.abs(u - 0.5) < 0.24 ? WHITE : u > 0.5 ? G[4] : C[5]), fade);
      p.glowLine(-dx, cy - dy, dx, cy + dy, 7, C[5], 0.45 * fade);
      drawHiganbana(p, 0, cy, 17 * sc, -0.3 + q * 1.4, C, G, fade * 0.9, {
        unfurl: clamp(q / 0.14, 0.3, 1.04),
        hot: q < 0.06 ? 1 : 0,
      });
      if (q < 0.22) {
        sparkle(p, 0, cy, 9 * sc * (1 - q / 0.22), WHITE, G[4], 0.7);
      }
    },

    drawUmbrellaWard(p, q) {
      // ⅢB 血盾：头顶撑开一柄泥金朱骨红伞护罩 + 两侧垂下弧形朱金光幕护住全身！
      const fade = 1 - smooth(0.55, 0.98, q);
      if (fade <= 0.02) return;
      const open = ease.outBack(clamp(q / 0.13), 1.9);
      const flash = clamp(1 - q / 0.08);
      const cy = -68 - smooth(0.6, 1.0, q) * 8;
      wardTips = drawWagasa(p, 0, cy, 36, open, -0.14, q * 3.2, C, G, fade * 0.94, flash);

      // 伞沿垂下的半透明朱金护身光幕弧（左右包裹角色躯干，中间通透不遮脸）
      const curtainR = 33 * Math.min(1.06, open);
      for (const side of [-1, 1]) {
        quadCurve(
          p,
          side * curtainR * 0.94, cy + 4,
          side * (curtainR + 6), cy + 32,
          side * curtainR * 0.68, -8,
          (u) => (flash > 0.35 ? WHITE : u < 0.5 ? G[4] : C[5]),
          (u) => fade * 0.78 * (1 - u * 0.45)
        );
        quadCurve(
          p,
          side * curtainR * 0.78, cy + 6,
          side * (curtainR + 1), cy + 30,
          side * curtainR * 0.52, -12,
          G[3],
          (u) => fade * 0.42 * (1 - u * 0.5)
        );
      }
      if (q < 0.22) sparkle(p, 0, cy - 12, 9 * (1 - q / 0.22), WHITE, G[4], 0.7);
    },
  };
}
