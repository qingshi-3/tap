// 王牌小队 · 洛蒂「星骰重掷 · 天命护航」主动技能与败局重投特效（ace/dice-roll）：
// 点击主动技能「星骰」重掷最低气运牌，或败局自动触发重投时：
// 两枚立体 3D 草莓粉镶金六面星骰沿高抛弧线跃起，在星光轮盘上轻盈弹跳翻滚，
// 咔哒定格在璀璨「6 星大吉」顶面并迸发冰蓝与香槟金幸运星雨！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { BERRY_PINK, CHAMPAGNE_GOLD, DICE_CYAN, DICE_SPARKS, drawIsoDie } from "./_stardice.js";

export const meta = {
  name: "Ace tumbling isometric star dice roll",
  desc: "Twin 3D isometric pink-and-gold Star-Dice bounce across a neon casino ring and snap onto blazing 6-star faces.",
  tags: ["dice", "luck", "reroll", "lottie", "one-shot", "ace"],
  size: [256, 198],
  origin: [128, 148],
  duration: 1.24,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: BERRY_PINK, gold: CHAMPAGNE_GOLD, cyan: DICE_CYAN, sparks: DICE_SPARKS, chosen: 1, seed: 113 },
};

function bounceY(u) {
  // 两段清脆物理抛物弹跳：0..0.52 第一跳落地，0.52..0.82 小弹跳，0.82..1 定格悬浮
  if (u < 0.52) {
    const k = u / 0.52;
    return -Math.sin(k * Math.PI) * 68;
  }
  if (u < 0.84) {
    const k = (u - 0.52) / 0.32;
    return -Math.sin(k * Math.PI) * 28 - k * 18;
  }
  return -18;
}

export function create(o) {
  const PK = fit(o.palette, 8), G = fit(o.gold, 7), C = fit(o.cyan, 5), R = new Rng(o.seed);
  const chosen = Number(o.chosen || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, bounced = false, locked = false;

  return {
    update(dt) {
      t += dt;
      if (!bounced && t >= 0.34) {
        bounced = true;
        lights.add(0, -8, 52, C[3], 0.85, 0.28);
        for (let i = 0; i < 12; i++) {
          ps.spawn(P.SPARK, R.range(-28, 28), -2, R.range(-85, 85), -R.range(45, 115), R.range(0.14, 0.26));
        }
      }
      if (!locked && t >= 0.56) {
        locked = true;
        lights.add(0, -34, 62, G[4], 0.95, 0.45);
        lights.add(0, -34, 24, WHITE, 0.95, 0.09);
        for (let i = 0; i < 18; i++) {
          const a = R.range(0, TAU), sp = R.range(65, 175);
          ps.spawn(P.SPARK, 0, -32, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.32));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.72, 1.18, t);
      if (fade > 0.03) {
        // 1) 地面霓虹幸运星轮盘
        const open = ease.outBack(clamp(t / 0.22), 1.4);
        const rx = 50 * open, ry = 14 * open;
        for (let i = 0; i < 56; i++) {
          const a = t * 1.6 + (i / 56) * TAU;
          const col = i % 4 === 0 ? G[4] : i % 2 === 0 ? C[3] : PK[4];
          p.blend(Math.round(Math.cos(a) * rx), Math.round(Math.sin(a) * ry), col, fade * 0.88);
        }

        // 2) 双子 3D 等轴星骰抛投弹跳与定格
        const u1 = clamp(t / 0.66);
        const u2 = clamp((t - 0.06) / 0.66);
        const y1 = bounceY(u1) - 14;
        const y2 = bounceY(u2) - 18;
        const rot1 = u1 < 0.84 ? u1 * 11.5 : 0.78;
        const rot2 = u2 < 0.84 ? -u2 * 12.2 : 0.78;
        const flash1 = t >= 0.54 && t < 0.68 ? 1 - (t - 0.54) / 0.14 : 0;

        drawIsoDie(p, -22, y1, 13.5, rot1, u1 >= 0.82 ? 6 : 3, PK, G, fade, flash1);
        drawIsoDie(p, 22, y2, 13.5, rot2, u2 >= 0.82 ? 6 : 2, PK, G, fade, flash1);

        if (t >= 0.54 && t < 0.80) {
          sparkle(p, -22, y1 - 8, 18 * (1 - (t - 0.54) / 0.26), WHITE, G[4], 0.92);
          sparkle(p, 22, y2 - 8, 18 * (1 - (t - 0.54) / 0.26), WHITE, C[3], 0.92);
        }
        // ⅢB 天命所归：双骰上方升起金色双动王冠环
        if (chosen && t >= 0.54) {
          const hr = 36 * ease.outBack(clamp((t - 0.54) / 0.20), 1.4);
          for (let i = 0; i < 40; i++) {
            const a = (i / 40) * TAU;
            p.blend(Math.round(Math.cos(a) * hr), Math.round(-56 + Math.sin(a) * hr * 0.28), i % 2 === 0 ? G[5] : WHITE, fade * 0.85);
          }
        }
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
