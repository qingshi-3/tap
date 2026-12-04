// 王牌小队 · 克莱尔主动技「盾击」专属特效（ace/aegis-bash）：
// 彻底取代旧版复用的 pfx_holy_pillar！将小队护盾凝成一面巨型六角霜晶圣殿塔盾轰向 Boss：
//   - mode = 0（Ⅰ阶标准盾击 ×2）：巨盾高速冲撞 Boss 并崩裂为漫天折射冰晶棱片；
//   - mode = 1（Ⅱ阶盾势 · 破蓄力 ×4 翻倍）：双层重装金蓝巨盾挟超音速破风环重锤砸碎蓄力，爆发金色十字碎星冲击；
//   - mode = 2（ⅢA 盾山 · 半盾冰峰崩落）：塔盾撞击同时从地面耸起三座棱面冰晶巨岩；
//   - mode = 3（ⅢB 盾转攻 · 圣盾不碎折射）：金框圣盾撞击后毫发无损，展开六角棱镜光环优雅后撤保留全部护盾！
import { Particles, Lights, P, Rng, fit, band, sparkle, clamp, lerp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { AEGIS_ICE, AEGIS_GOLD, AEGIS_SPARKS, PrismShards, drawAegisShield } from "./_aegis.js";
import { bline } from "./_higan.js";
import { blendPoly, strokePoly } from "./_lib.js";

export const meta = {
  name: "Ace aegis shield bash",
  desc: "A colossal hexagonal frost-sapphire tower shield materializes and rockets horizontally into the target, shattering into razor prism shards or refracting intact in mode 3.",
  tags: ["shield", "bash", "ice", "impact", "aegis", "one-shot", "ace"],
  size: [308, 208],
  origin: [188, 154],
  duration: 1.42,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: AEGIS_ICE, gold: AEGIS_GOLD, sparks: AEGIS_SPARKS, mode: 0, seed: 23 },
};

const HIT_T = 0.16;

export function create(o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6), R = new Rng(o.seed);
  const mode = clamp(o.mode | 0, 0, 3);
  const isDouble = mode === 1;
  const isMountain = mode === 2;
  const isKeep = mode === 3;

  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const shards = new PrismShards(R, { gravity: 195, drag: 1.6, floor: 2 });
  const lights = new Lights();

  let t = 0, impacted = false;

  return {
    update(dt) {
      t += dt;
      if (t < HIT_T && R.chance(0.75)) {
        const u = clamp(t / HIT_T);
        const sx = lerp(-108, -12, ease.inCubic(u));
        ps.spawn(P.EMBER, sx - R.range(6, 22), -48 + R.range(-20, 20), -R.range(45, 95), R.range(-16, 16), R.range(0.22, 0.40), C[5], R.range(1.2, 1.9));
      }

      if (!impacted && t >= HIT_T) {
        impacted = true;
        const big = isDouble || isMountain;
        lights.add(0, -48, big ? 64 : 52, isDouble ? G[4] : C[5], 0.95, 0.48);
        lights.add(0, -48, 24, WHITE, 1.0, 0.10);

        const nSparks = big ? 22 : 16;
        for (let i = 0; i < nSparks; i++) {
          const a = R.range(-Math.PI * 0.72, Math.PI * 0.72), sp = R.range(85, 215);
          ps.spawn(P.SPARK, 0, -48 + R.range(-12, 12), Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.15, 0.30));
        }

        const nShards = isKeep ? 6 : big ? 16 : 12;
        for (let i = 0; i < nShards; i++) {
          const a = R.range(-1.25, 1.05);
          const sp = R.range(70, 175);
          shards.spawn(
            R.range(-8, 12),
            -48 + R.range(-18, 18),
            Math.cos(a) * sp + 22,
            Math.sin(a) * sp - 28,
            R.range(4.2, big ? 7.4 : 6.2),
            R.range(0.45, 0.82),
            isKeep || (isDouble && i % 2 === 0) || i % 4 === 0
          );
        }
      }

      ps.update(dt);
      shards.update(dt);
      lights.update(dt);
    },

    draw(p) {
      if (t < 0.46) {
        const k = 1 - smooth(0.16, 0.44, t);
        const headX = t < HIT_T ? lerp(-108, -6, ease.inCubic(t / HIT_T)) : 0;
        const tailX = lerp(-126, -34, clamp((t - 0.04) / 0.36));
        for (const [dy, col, wAlpha] of [[-25, C[5], 0.75], [0, isDouble ? G[4] : WHITE, 0.95], [25, C[4], 0.75]]) {
          bline(p, tailX, -48 + dy, headX, -48 + dy, col, k * wAlpha);
          bline(p, tailX + 8, -47 + dy, headX, -47 + dy, C[3], k * 0.55);
        }
        p.glowLine(tailX, -48, headX, -48, 8, C[4], 0.36 * k);
      }

      if (isMountain && t >= HIT_T) {
        const q = t - HIT_T;
        const rise = ease.outBack(clamp(q / 0.14), 1.5);
        const fade = 1 - smooth(0.56, 1.05, q);
        if (fade > 0.02) {
          const spires = [
            { x: -24, w: 13, h: 48 * rise },
            { x: 26, w: 15, h: 58 * rise },
            { x: 4, w: 19, h: 76 * rise },
          ];
          for (const sp of spires) {
            const polyL = [[sp.x - sp.w, 2], [sp.x - 2, -sp.h], [sp.x + 2, 2]];
            const polyR = [[sp.x + 2, 2], [sp.x - 2, -sp.h], [sp.x + sp.w, 2]];
            blendPoly(p, polyL, q < 0.05 ? WHITE : C[6], fade * 0.88);
            blendPoly(p, polyR, C[3], fade * 0.86);
            strokePoly(p, [[sp.x - sp.w, 2], [sp.x - 2, -sp.h], [sp.x + sp.w, 2]], G[3], fade * 0.85, WHITE);
          }
        }
      }

      if (t < HIT_T + 0.07 || isKeep) {
        const q = t - HIT_T;
        let sx, sy = -48, sc = 1, alpha = 1, crack = 0, flash = 0;
        if (q < 0) {
          const u = clamp(t / HIT_T);
          sx = lerp(-108, -8, ease.inCubic(u));
          sc = lerp(0.72, 1.08, u);
          flash = u * 0.35;
        } else if (!isKeep) {
          sx = 0;
          sc = 1.15 + (q / 0.07) * 0.14;
          crack = 1;
          flash = 1 - q / 0.07;
          alpha = 1 - q / 0.08;
        } else {
          const backU = ease.outCubic(clamp(q / 0.28));
          sx = lerp(0, -32, backU);
          sy = -48 - Math.sin(clamp(q / 0.28) * Math.PI) * 10;
          sc = 1.12 - backU * 0.10;
          flash = clamp(1 - q / 0.12);
          alpha = 1 - smooth(0.45, 0.92, q);
        }

        if (alpha > 0.03) {
          if (isDouble && q < 0.06) {
            drawAegisShield(p, sx - 16, sy, 23 * sc, 35 * sc, C, G, alpha * 0.55, {
              flash: 0.6, goldRim: 2, skew: 6, glowR: 22,
            });
          }
          drawAegisShield(p, sx, sy, 24 * sc, 37 * sc, C, G, alpha, {
            flash,
            goldRim: isDouble || isKeep ? 2 : 1,
            crack,
            skew: q < 0 ? 7 : 2,
            glowR: 26,
          });
        }
      }

      const q = t - HIT_T;
      if (q >= 0 && q < 0.32) {
        const k = 1 - q / 0.32;
        const rU = ease.outQuart(clamp(q / 0.32));
        p.ring(4, -48, (isDouble ? 62 : 48) * rU, 2, isDouble || isKeep ? G[4] : C[5], k * 0.88);
        band(p, 4, -2, (isDouble ? 58 : 44) * rU, 0.28, 2, k * 0.82, [C[2], C[4], C[6], G[4]]);
        sparkle(p, 4, -48, (isDouble ? 24 : 16) * k, WHITE, isDouble ? G[4] : C[5], 0.9);
        if (isDouble) {
          const L = 44 * ease.outQuart(clamp(q / 0.18));
          bline(p, 4 - L, -48 - L * 0.55, 4 + L, -48 + L * 0.55, q < 0.06 ? WHITE : G[4], k);
          bline(p, 4 - L, -48 + L * 0.55, 4 + L, -48 - L * 0.55, q < 0.06 ? WHITE : G[4], k);
        }
      }

      shards.draw(p, C, G);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
