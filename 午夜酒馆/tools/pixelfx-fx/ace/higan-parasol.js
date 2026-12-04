// 王牌小队 · 红叶「彼岸红伞 · 锁住最后 1 血」专属庇护特效（ace/higan-parasol）：
// ⅢA 进化【刀尖起舞】在致命一击下锁住小队最后 1 点生命时触发：
//   1. 一柄合拢的黑漆朱红和伞疾旋飞入阵前，在致命冲击抵达瞬间（t = 0.11s）以约 48° 武家架招倾角朝右轰然撑开（outBack 弹性回弹）！
//   2. 伞面正迎向 Boss 重击：伞盖前缘炸开 2 帧白金格挡星芒与双层弧形偏折气盾波，10 根竹骨伞尖沿切线甩出滚烫血雨珠并滴落桥面；
//   3. 脚下同时铺开一圈朱金曼珠沙华庇护花阵，反卷花丝与金红流萤环绕红伞缓缓旋舞消散。
// 原点在小队阵前地面 (0, 0)，朝右迎击 Boss。
import { Particles, Lights, P, Rng, fit, sparkle, band, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { spikes, star, brokenRing } from "../impacts/_lib.js";
import { sliver } from "../melee/_lib.js";
import { VERMILION, GILDED, BLOOD_SPARKS, Filaments, drawHiganbana, drawWagasa } from "./_higan.js";

export const meta = {
  name: "Ace higan parasol sanctuary",
  desc: "A martial vermilion bamboo-ribbed wagasa spins in and snaps open angled forward to parry a lethal blow in a burst of gilded sparks and deflection arcs, dripping crimson rain over a spider-lily sanctuary.",
  tags: ["shield", "parry", "umbrella", "wagasa", "higanbana", "crimson", "gold", "one-shot", "ace"],
  size: [296, 208],
  origin: [128, 170],
  duration: 1.85,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: VERMILION, gold: GILDED, sparks: BLOOD_SPARKS, seed: 19 },
};

const PARRY_T = 0.11;

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6), R = new Rng(o.seed);
  const ps = new Particles({ rng: R, ground: () => 0, sparks: o.sparks });
  const fils = new Filaments(R, { gravity: 130, drag: 1.95, sway: 14, floor: 0 });
  const floatFils = new Filaments(R, { gravity: -20, drag: 2.5, sway: 22, floor: 4 });
  const lights = new Lights();

  const parryStar = spikes(R, 10, -0.18, { len: [11, 17], w: [1.6, 2.3], fwd: 1.55, back: 0.4, jag: 0.55 });
  const ringSegs = Array.from({ length: 7 }, (_, i) => ({
    a: (i / 7) * TAU + R.range(-0.1, 0.1),
    gap: R.range(0.5, 0.78),
    dr: R.range(0.12, 0.34),
    w: 0.8 + 0.4 * Math.max(0, Math.cos((i / 7) * TAU)),
  }));
  const deflectArcs = [-0.58, -0.18, 0.24].map((a, i) => ({
    a,
    r0: 18 + i * 3,
    v: 82 + (i === 1 ? 18 : 0),
    arc: i === 1 ? 1.15 : 0.72,
  }));

  let t = 0, parried = false, dripAcc = 0, lastTips = [];

  // 伞中心轨迹：旋入阵前胸口高度 (6, -62)，以 0.76 rad (~44°) 大倾角朝右架伞迎击 Boss！
  const umbrellaState = (time) => {
    const enter = ease.outCubic(seg(time, 0, PARRY_T));
    const recoil = time >= PARRY_T ? Math.exp(-(time - PARRY_T) / 0.15) * Math.sin((time - PARRY_T) * 26) * -6 : 0;
    const cx = -22 + 28 * enter + recoil;
    const cy = -94 + 32 * enter - smooth(1.2, 1.82, time) * 12;
    const open = time < PARRY_T
      ? 0.18 + 0.24 * enter
      : ease.outBack(clamp((time - PARRY_T) / 0.11), 2.05);
    const tilt = 0.28 + 0.48 * enter + recoil * 0.018;
    const spin = time < PARRY_T ? time * 15 : 1.65 + (time - PARRY_T) * 1.9;
    const fade = 1 - smooth(1.34, 1.82, time);
    return { cx, cy, open, tilt, spin, fade };
  };

  return {
    update(dt) {
      t += dt;
      const st = umbrellaState(t);

      if (!parried && t >= PARRY_T) {
        parried = true;
        const hx = st.cx + 22, hy = st.cy - 10;
        lights.add(hx, hy, 68, G[4], 0.8, 0.46);
        lights.add(hx, hy, 26, WHITE, 0.95, 0.09);
        lights.add(0, -8, 60, C[4], 0.52, 0.65);

        // 致命攻击撞上斜架的红伞伞面，泥金与朱红火星沿伞面法线朝右上/右下激射！
        for (let i = 0; i < 26; i++) {
          const side = i % 2 ? 1 : -1;
          const a = -0.22 + side * R.range(0.22, 1.25), sp = R.range(135, 310);
          ps.spawn(P.SPARK, hx, hy, Math.cos(a) * sp, Math.sin(a) * sp - 18, R.range(0.18, 0.44));
        }
        // 伞下与四周绽出曼珠沙华反卷花丝
        for (let i = 0; i < 18; i++) {
          const a = R.range(0, TAU), sp = R.range(42, 122);
          floatFils.addFilament(
            st.cx + Math.cos(a) * 14, st.cy + Math.sin(a) * 12,
            Math.cos(a) * sp, Math.sin(a) * sp * 0.8 - 16,
            R.range(0.85, 1.42), R.range(7, 11), R.range(0, 0.06), i % 3 === 0
          );
        }
        // 开伞甩出一圈晶莹血雨珠落向桥面溅开
        for (let i = 0; i < 14; i++) {
          const a = R.range(-Math.PI * 0.85, Math.PI * 0.85);
          fils.addDrop(
            st.cx + Math.cos(a) * 32, st.cy + Math.sin(a) * 16,
            Math.cos(a) * R.range(32, 88), R.range(-32, 28),
            R.range(0.65, 1.12), R.range(1.2, 1.85), R.range(0, 0.08), 1
          );
        }
      }

      // 悬停庇护期间：10 根竹骨伞尖不断滴落血雨珠
      if (t > PARRY_T + 0.08 && t < 1.38) {
        dripAcc += dt * 18;
        while (dripAcc >= 1) {
          dripAcc -= 1;
          if (lastTips.length > 0) {
            const tp = R.pick(lastTips);
            fils.addDrop(tp.x, tp.y + 1, R.range(-8, 12), R.range(8, 30), R.range(0.55, 0.92), R.range(1.1, 1.6), 0, 1);
          }
          if (R.chance(0.45)) {
            ps.spawn(P.EMBER, R.range(-48, 48), -R.range(2, 28), R.range(-12, 12), -R.range(22, 52), R.range(0.45, 0.82), R.chance(0.4) ? G[4] : C[5], R.range(1, 1.7));
          }
        }
      }

      ps.update(dt);
      fils.update(dt);
      floatFils.update(dt);
      lights.update(dt);
    },

    drawBack(p) {
      const q = t - PARRY_T;
      if (q >= 0) {
        const open = ease.outCubic(clamp(q / 0.24));
        const fade = 1 - smooth(1.05, 1.68, q);
        if (fade > 0.02) {
          const r = 56 * open;
          p.glow(0, -4, 58, C[3], 0.28 * fade);
          band(p, 0, 0, r * 0.92, 0.24, 2.5, fade * 0.9, [C[1], C[4], G[3], G[5]], (g) => Math.sin(g) < 0, q < 0.08);
          drawHiganbana(p, 0, 0, r, -0.2 + q * 0.35, C, G, fade * 0.88, {
            sy: 0.24,
            unfurl: clamp(q / 0.22, 0.25, 1.04),
            hot: q < 0.06 ? 0.8 : 0,
            keep: (g) => Math.sin(g) < 0,
          });
        }
      }
    },

    draw(p) {
      const st = umbrellaState(t);
      const q = t - PARRY_T;

      // 1) 桥面曼珠沙华庇护结界近半圈
      if (q >= 0) {
        const open = ease.outCubic(clamp(q / 0.24));
        const fade = 1 - smooth(1.05, 1.68, q);
        if (fade > 0.02) {
          const r = 56 * open;
          band(p, 0, 0, r * 0.92, 0.24, 2.5, fade, [C[1], C[4], G[3], G[5]], (g) => Math.sin(g) >= 0, q < 0.08);
          drawHiganbana(p, 0, 0, r, -0.2 + q * 0.35, C, G, fade * 0.95, {
            sy: 0.24,
            unfurl: clamp(q / 0.22, 0.25, 1.04),
            hot: q < 0.06 ? 0.8 : 0,
            keep: (g) => Math.sin(g) >= 0,
          });
        }
      }

      // 2) 主体：斜架迎敌的彼岸红伞（46px 满幅油纸伞盖 + 10 根黑漆朱骨 + 泥金蛇目纹与流苏）
      const flash = q >= 0 && q < 0.08 ? 1 - q / 0.08 : 0;
      lastTips = drawWagasa(p, st.cx, st.cy, 46, st.open, st.tilt, st.spin, C, G, st.fade, flash);

      // 3) 贴合伞盖前缘发射的双层泥金朱红偏折护盾波 + 格挡星芒（不再脱节在地板上！）
      if (q >= 0) {
        const hx = st.cx + 22, hy = st.cy - 10;

        // 沿伞盖外缘向外推开的三道月牙偏折波纹
        const wu = q / 0.32;
        if (wu < 1) {
          for (const da of deflectArcs) {
            const rr = da.r0 + da.v * ease.outCubic(wu);
            const col = wu < 0.22 ? WHITE : wu < 0.55 ? G[4] : C[5];
            sliver(p, st.cx + 6, st.cy - 4, da.a, rr, da.arc * (1 - 0.25 * wu), col, 1 - wu);
          }
          p.glow(hx + 16 * wu, hy - 4 * wu, 26, G[4], 0.42 * (1 - wu));
        }

        // 碎裂扩散的泥金格挡光环
        const ru = q / 0.36;
        if (ru < 1) {
          const rr = 12 + 34 * ease.outCubic(ru);
          const brk = smooth(0.14, 0.65, ru);
          brokenRing(p, hx, hy, rr, Math.max(1, 2.8 * (1 - ru)), ringSegs, brk, ru < 0.2 ? WHITE : G[4], C[4], 1 - smooth(0.6, 1, ru), 1, 2);
        }

        // 2 帧炽白→泥金格挡星芒
        if (q < 0.035) star(p, hx, hy, parryStar, 1.08, 1, [G[3], G[5], WHITE, WHITE], 1, 2.8);
        else if (q < 0.075) star(p, hx, hy, parryStar, 1.34, 0.6, [C[3], C[5], G[4], WHITE], 1, 2.4);
        else if (q < 0.22) sparkle(p, hx, hy, 10 * (1 - (q - 0.075) / 0.145), WHITE, G[4], 0.65);
      }

      fils.draw(p, C, G);
      floatFils.draw(p, C, G);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
