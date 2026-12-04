// 王牌小队 · 克莱尔「霜晶壁垒 · 固盾锁城」专属特效（ace/aegis-ward）：
// 回合末保留 50% 护盾 / ⅢA「盾山」100% 永固护盾 / ⅢB「盾转攻」圣盾驻留时触发：
// 脚下展开正六边形圣殿霜晶城垛法阵，三面半透明金镶六角塔盾呈弧阵锁合在小队前方，折射出一道上升极光护壁。
// 原点在友军阵心脚下 (0, 0)。
import { Particles, Lights, P, Rng, fit, sparkle, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { AEGIS_ICE, AEGIS_GOLD, AEGIS_SPARKS, drawAegisShield } from "./_aegis.js";
import { bline } from "./_higan.js";

export const meta = {
  name: "Ace aegis bastion ward",
  desc: "A hexagonal frost-gold fortress sigil locks underfoot as three interlocking sapphire-gold tower shields snap into a protective phalanx.",
  tags: ["shield", "ice", "ward", "aegis", "gold", "one-shot", "ace"],
  size: [232, 196],
  origin: [116, 150],
  duration: 1.16,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: AEGIS_ICE, gold: AEGIS_GOLD, sparks: AEGIS_SPARKS, keepAll: 0, seed: 17 },
};

const LOCK_T = 0.14;

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6), R = new Rng(o.seed);
  const keepAll = Number(o.keepAll || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, locked = false, emitAcc = 0;

  return {
    update(dt) {
      t += dt;
      if (!locked && t >= LOCK_T) {
        locked = true;
        lights.add(0, -42, 42, keepAll ? G[4] : C[4], 0.85, 0.45);
        lights.add(0, -42, 20, WHITE, 0.85, 0.09);
        for (let i = 0; i < (keepAll ? 16 : 11); i++) {
          const a = R.range(-Math.PI, 0), sp = R.range(55, 145);
          ps.spawn(P.SPARK, R.range(-26, 26), -36, Math.cos(a) * sp, Math.sin(a) * sp * 0.65, R.range(0.15, 0.30));
        }
      }
      if (t < 0.62) {
        emitAcc += dt * 28;
        while (emitAcc >= 1) {
          emitAcc -= 1;
          ps.spawn(P.EMBER, R.range(-44, 44), -R.range(2, 28), R.range(-8, 8), -R.range(26, 52), R.range(0.35, 0.65), R.chance(keepAll ? 0.55 : 0.25) ? G[4] : C[5], R.range(1.1, 1.8));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    drawHexFloor(p, back) {
      const open = ease.outBack(seg(t, 0, 0.22));
      const fade = 1 - smooth(0.68, 1.12, t);
      if (fade <= 0.02) return;
      const rx = (keepAll ? 64 : 56) * open;
      const ry = rx * 0.28;
      const rot = 0.22 + t * 0.25;
      for (let i = 0; i < 6; i++) {
        const a0 = rot + (i / 6) * TAU;
        const a1 = rot + ((i + 1) / 6) * TAU;
        const midSin = Math.sin((a0 + a1) * 0.5);
        if ((midSin < 0) !== back) continue;
        const x0 = Math.cos(a0) * rx, y0 = Math.sin(a0) * ry;
        const x1 = Math.cos(a1) * rx, y1 = Math.sin(a1) * ry;
        bline(p, x0, y0, x1, y1, keepAll ? G[4] : C[5], fade * 0.92);
        bline(p, x0 * 0.72, y0 * 0.72, x1 * 0.72, y1 * 0.72, C[4], fade * 0.72);
        p.blend(Math.round(x0), Math.round(y0), WHITE, fade);
      }
      if (back) p.glow(0, -10, 38, keepAll ? G[3] : C[3], 0.24 * fade);
    },

    drawBack(p) {
      this.drawHexFloor(p, true);
    },

    draw(p) {
      this.drawHexFloor(p, false);

      const slide = ease.outBack(seg(t, 0.02, 0.18), 1.6);
      const fade = 1 - smooth(0.66, 1.10, t);
      if (fade > 0.02) {
        const flash = clamp(1 - Math.abs(t - LOCK_T) / 0.09);
        const spread = lerp(50, 31, Math.min(1, slide));
        const goldLv = keepAll ? 2 : 1;

        drawAegisShield(p, -spread, -38, 13.5 * slide, 21 * slide, C, G, fade * 0.82, {
          flash: flash * 0.7, goldRim: goldLv, skew: -2, glowR: 18,
        });
        drawAegisShield(p, spread, -38, 13.5 * slide, 21 * slide, C, G, fade * 0.82, {
          flash: flash * 0.7, goldRim: goldLv, skew: 2, glowR: 18,
        });

        const mainH = (keepAll ? 29 : 25) * slide;
        const mainW = (keepAll ? 19 : 17) * slide;
        drawAegisShield(p, 0, -44, mainW, mainH, C, G, fade * 0.94, {
          flash, goldRim: goldLv, glowR: 24,
        });

        const q = t - LOCK_T;
        if (q >= 0 && q < 0.24) {
          sparkle(p, 0, -46, (keepAll ? 14 : 10) * (1 - q / 0.24), WHITE, keepAll ? G[4] : C[5], 0.8);
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
