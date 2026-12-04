// 王牌小队 · 艾达「秘宝星盘轮值」主动技能/开局轮值专属特效（ace/vault-rotate）：
// 点击主动技能「轮值」或每手开局切换激活圣物时：
// 队伍上方展开倾斜透视的巨型黄铜浑天星盘，k 枚（基础 2 / Ⅱ鉴宝 3）圣物星钻沿星轨疾旋切位，
// 并咔哒锁定在正前方天顶焦点迸发校准星芒；若 pair=1（ⅢB 双轮值），同时锁死两枚激活圣物！
import { Particles, Lights, P, Rng, fit, sparkle, clamp, seg, smooth, ease, TAU, WHITE } from "../../core/index.js";
import { CELESTE_CYAN, ASTRO_BRASS, VAULT_SPARKS, drawAstrolabeRing, drawRelicGem } from "./_vault.js";
import { bline } from "./_higan.js";

export const meta = {
  name: "Ace celestial relic carousel rotation",
  desc: "An inclined brass astrolabe orrery spins orbiting relic gems into locked zenith focus; pair=1 locks twin active relics with dual calibration beams.",
  tags: ["relic", "astrolabe", "buff", "ada", "one-shot", "ace"],
  size: [260, 198],
  origin: [130, 144],
  duration: 1.24,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: CELESTE_CYAN, brass: ASTRO_BRASS, sparks: VAULT_SPARKS, count: 3, pair: 1, seed: 93 },
};

export function create(o) {
  const C = fit(o.palette, 8), B = fit(o.brass, 7), R = new Rng(o.seed);
  const count = Math.max(2, Math.min(4, Math.round(o.count ?? 3)));
  const isPair = Number(o.pair || 0) > 0;
  const ps = new Particles({ rng: R, ground: () => 2, sparks: o.sparks });
  const lights = new Lights();

  let t = 0, locked = false;

  return {
    update(dt) {
      t += dt;
      if (!locked && t >= 0.34) {
        locked = true;
        lights.add(0, -48, 62, B[4], 0.92, 0.50);
        lights.add(0, -48, 26, WHITE, 0.95, 0.10);
        for (let i = 0; i < 18; i++) {
          const a = R.range(0, TAU), sp = R.range(60, 165);
          ps.spawn(P.SPARK, 0, -42, Math.cos(a) * sp, Math.sin(a) * sp, R.range(0.16, 0.32));
        }
      }
      ps.update(dt);
      lights.update(dt);
    },

    draw(p) {
      const fade = 1 - smooth(0.68, 1.18, t);
      if (fade > 0.03) {
        const open = ease.outBack(seg(t, 0, 0.20), 1.4);
        // 1) 地面黄铜基准罗盘 + 悬浮浑天仪主星环
        drawAstrolabeRing(p, 0, 0, 48 * open, t * 0.9, B, C, fade * 0.85, { sy: 0.28, glowR: 18 });
        drawAstrolabeRing(p, 0, -52, 54 * open, -t * 1.4, B, C, fade * 0.95, { sy: 0.42, glowR: 26 });

        // 2) 沿星轨旋转并在 t=0.34s 咔哒锁定的圣物星钻
        const spin = ease.outQuart(clamp(t / 0.36)) * Math.PI * 1.5;
        const rx = 50 * open, ry = 22 * open;
        const gems = [];
        for (let i = 0; i < count; i++) {
          const baseA = isPair && i < 2
            ? (i === 0 ? Math.PI * 0.38 : Math.PI * 0.62)
            : Math.PI * 0.5 + (i / count) * TAU;
          const a = baseA + (1 - ease.outQuart(clamp(t / 0.36))) * Math.PI * 1.4;
          const gx = Math.cos(a) * rx;
          const gy = -52 + Math.sin(a) * ry;
          const active = isPair ? i < 2 : i === 0;
          gems.push({ gx, gy, depth: Math.sin(a), active, idx: i });
        }
        gems.sort((a, b) => a.depth - b.depth);

        const lockFlash = t >= 0.32 ? clamp(1 - (t - 0.32) / 0.12) : 0;
        for (const g of gems) {
          const r = (g.active && t >= 0.30 ? 11.5 : 8.2) * (0.85 + 0.15 * (g.depth + 1));
          drawRelicGem(p, g.gx, g.gy, r, g.active ? 1 : 0, B, C, fade * (g.active ? 1 : 0.78), g.active ? lockFlash : 0);
          if (g.active && t >= 0.32) {
            // 锁定垂直校准天青金光柱
            bline(p, g.gx, 0, g.gx, g.gy - 28, B[5], fade * 0.82);
            p.glowLine(g.gx, 0, g.gx, g.gy - 28, 5, C[4], fade * 0.32);
            if (t < 0.56) sparkle(p, g.gx, g.gy, 18 * (1 - (t - 0.32) / 0.24), WHITE, B[4], 0.92);
          }
        }
        void spin;
      }

      ps.draw(p);
      lights.draw(p);
    },
  };
}
