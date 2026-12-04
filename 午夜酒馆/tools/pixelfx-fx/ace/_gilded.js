// 王牌小队 · 维奥拉（NO.09 · 鎏金女王 · 金币雨）专属视觉母题库：
//   1. 皇室赤金 × 丝绒深绯配色（古铜黑底 #1c0f04 → 赤金 #e59c24 → 耀金 #ffe066 → 丝绒红宝石 #c81e3c）
//   2. 3D 翻转铸造王冠金币（drawSovereignCoin）：带侧边滚花厚度、正面三尖王冠浮雕与镜面反光（完全区别于庄家硬币）
//   3. 皇家三尖红宝王冠（drawRoyalCrown）与弹跳金币暴雨物理（CoinBarrage）
import { clamp, lerp, TAU, WHITE, hex, mix } from "../../core/index.js";
import { bline } from "./_higan.js";
import { blendPoly, strokePoly } from "./_lib.js";

export const SOVEREIGN_GOLD = [
  "#1a0d04",
  "#472508",
  "#8c5012",
  "#cc841e",
  "#f5b838",
  "#ffe270",
  "#fff6bd",
  "#ffffff",
];

export const VELVET_RUBY = [
  "#1f050d",
  "#540d22",
  "#961838",
  "#d92b52",
  "#ff6b8b",
  "#ffd1dc",
];

export const GOLD_SPARKS = ["#ffffff", "#fff2a6", "#f5b838", "#9e5810"];
export const BRONZE_DARK = hex("#170b03");

/**
 * 绘制一枚带真实 3D 翻转透视与滚花侧厚度的皇室金币：
 *   flipPhase 控制绕纵轴翻转，正面浮雕王冠印记，翻转过 90° 时呈现金属侧边高光！
 */
export function drawSovereignCoin(p, cx, cy, r, flipPhase, C, V, a = 1, flash = 0) {
  if (a <= 0.03 || r < 1.8) return;
  const cFlip = Math.cos(flipPhase);
  const rx = Math.max(1.1, Math.abs(cFlip) * r);
  const thick = Math.max(1, (1 - Math.abs(cFlip)) * 2.2);
  const sideSign = cFlip >= 0 ? 1 : -1;

  // 1) 硬币滚花金属侧厚
  for (let y = Math.round(-r); y <= Math.round(r); y++) {
    const u = y / r;
    if (Math.abs(u) > 1) continue;
    const hw = Math.sqrt(Math.max(0, 1 - u * u)) * rx;
    const ex = Math.round(cx + sideSign * (hw + thick * 0.6));
    p.blend(ex, Math.round(cy + y), y % 2 === 0 ? C[3] : C[1], a * 0.92);
  }

  // 2) 硬币盘面
  const glint = Math.abs(cFlip) < 0.35 || flash > 0.4;
  for (let y = Math.round(-r); y <= Math.round(r); y++) {
    const u = y / r;
    const hw = Math.sqrt(Math.max(0, 1 - u * u)) * rx;
    const x0 = Math.round(cx - hw), x1 = Math.round(cx + hw);
    for (let x = x0; x <= x1; x++) {
      const rim = x === x0 || x === x1 || Math.abs(y) === Math.round(r);
      const diag = (x - cx) * 0.7 + y * 0.7;
      let col = rim ? C[2] : diag < -r * 0.25 ? C[6] : diag < r * 0.2 ? C[4] : C[3];
      if (glint) col = mix(col, WHITE, 0.65);
      p.blend(x, Math.round(cy + y), col, a * 0.95);
    }
  }

  // 3) 币面中心皇室红宝/王冠刻痕（正面足够宽时绘制）
  if (rx >= 2.6 && !glint) {
    p.blend(Math.round(cx), Math.round(cy), V[3], a);
    p.blend(Math.round(cx), Math.round(cy - 1), C[7], a * 0.9);
    if (rx >= 3.8) {
      p.blend(Math.round(cx - 1), Math.round(cy), C[6], a * 0.85);
      p.blend(Math.round(cx + 1), Math.round(cy), C[6], a * 0.85);
    }
  }
}

/** 绘制皇室三尖丝绒红宝王冠 */
export function drawRoyalCrown(p, cx, cy, hw, hh, C, V, a = 1, flash = 0) {
  if (a <= 0.03 || hw < 3) return;
  const basePts = [
    [cx - hw * 0.82, cy + hh * 0.55],
    [cx - hw, cy - hh * 0.35],
    [cx - hw * 0.44, cy + hh * 0.05],
    [cx, cy - hh * 0.85],
    [cx + hw * 0.44, cy + hh * 0.05],
    [cx + hw, cy - hh * 0.35],
    [cx + hw * 0.82, cy + hh * 0.55],
  ];
  // 内衬丝绒底冠
  blendPoly(
    p,
    [[cx - hw * 0.75, cy + hh * 0.48], [cx, cy - hh * 0.35], [cx + hw * 0.75, cy + hh * 0.48]],
    flash > 0.4 ? WHITE : V[2],
    a * 0.85
  );
  // 黄金冠体
  blendPoly(
    p,
    basePts,
    (x, y) => {
      const c = x < cx ? C[5] : C[4];
      return flash > 0 ? mix(c, WHITE, flash * 0.8) : c;
    },
    a * 0.92
  );
  strokePoly(p, basePts, BRONZE_DARK, a * 0.95, C[6]);
  // 底座金箍与三颗红宝石 + 三尖冠珠
  bline(p, cx - hw * 0.8, cy + hh * 0.38, cx + hw * 0.8, cy + hh * 0.38, C[6], a);
  p.blend(Math.round(cx), Math.round(cy + hh * 0.22), flash > 0.3 ? WHITE : V[3], a);
  p.blend(Math.round(cx - hw * 0.46), Math.round(cy + hh * 0.26), V[4], a);
  p.blend(Math.round(cx + hw * 0.46), Math.round(cy + hh * 0.26), V[4], a);
  for (const [px, py] of [[cx - hw, cy - hh * 0.42], [cx, cy - hh * 0.92], [cx + hw, cy - hh * 0.42]]) {
    p.blend(Math.round(px), Math.round(py), WHITE, a);
  }
  p.glow(cx, cy, Math.min(9, Math.max(hw, hh) * 0.95 + 2.5), C[4], (0.28 + flash * 0.32) * a);
}

/** 高速倾泻并触地弹跳的皇室金币雨物理模拟器 */
export class CoinBarrage {
  constructor(rng, { gravity = 280, floor = 2 } = {}) {
    this.R = rng;
    this.g = gravity;
    this.floor = floor;
    this.list = [];
  }

  add(x, y, vx, vy, r = 4.2, life = 0.95, delay = 0, hitY = null) {
    const R = this.R;
    this.list.push({
      x, y, vx, vy, r, life, max: life, delay,
      hitY, bouncedHit: false,
      flip: R.range(0, TAU),
      vFlip: R.range(14, 24) * R.sign(),
      trail: [],
    });
  }

  update(dt, onHit) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      if (c.delay > 0) { c.delay -= dt; continue; }
      c.life -= dt;
      if (c.life <= 0) { this.list.splice(i, 1); continue; }
      c.trail.push([c.x, c.y]);
      if (c.trail.length > 4) c.trail.shift();

      c.vy += this.g * dt;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.flip += c.vFlip * dt;

      // 砸中 Boss 躯干高度时向四周清脆弹射！
      if (c.hitY != null && !c.bouncedHit && c.y >= c.hitY) {
        c.bouncedHit = true;
        if (onHit) onHit(c.x, c.y);
        c.vx = this.R.range(-125, 135);
        c.vy = -this.R.range(65, 145);
      }
      // 落到石桥地面二次清脆弹跳
      if (c.y >= this.floor) {
        c.y = this.floor;
        c.vy = -Math.abs(c.vy) * 0.42;
        c.vx *= 0.72;
      }
    }
  }

  draw(p, C, V) {
    for (const c of this.list) {
      if (c.delay > 0) continue;
      const a = Math.min(1, c.life / 0.22);
      if (a <= 0.03) continue;
      // 金色彗尾流线（下跌段最明显）
      if (!c.bouncedHit && c.trail.length >= 2) {
        const [tx, ty] = c.trail[0];
        bline(p, tx, ty, c.x, c.y, C[5], a * 0.65);
        p.glowLine(tx, ty, c.x, c.y, 4, C[4], a * 0.25);
      }
      drawSovereignCoin(p, c.x, c.y, c.r, c.flip, C, V, a, 0);
    }
  }
}
