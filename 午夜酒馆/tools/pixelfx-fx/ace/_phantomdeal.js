// 王牌小队 · 莱拉（NO.03 · 诡影牌师 · 灵手）专属视觉母题库：
//   1. 幻影薄荷青 × 深海夜蓝 × 白金切边配色（#06181c → #155c68 → #38c9b8 → #72ffdf → 白炽切光 + 皇家金星）
//   2. 3D 透视旋转塔罗秘牌（drawTarotCard）：任意倾角、翻转缩窄、薄荷荧光牌框、黑曜牌芯与菱形王牌花色印记
//   3. 飞旋切牌风暴物理（FlyingCards）：可呈半圆荷官开扇，也可高速直线飞切穿透目标
import { clamp, lerp, TAU, WHITE, hex, mix } from "../../core/index.js";
import { bline } from "./_higan.js";
import { blendPoly, strokePoly, xform } from "./_lib.js";

export const MINT_SPECTRAL = [
  "#051418",
  "#0c333d",
  "#166875",
  "#26a6a6",
  "#4ef0c4",
  "#96ffe2",
  "#d9fff4",
  "#ffffff",
];

export const DEAL_GOLD = [
  "#241806",
  "#6e4a12",
  "#c48a24",
  "#ffd25a",
  "#fff4bd",
];

export const DEAL_SPARKS = ["#ffffff", "#96ffe2", "#4ef0c4", "#ffd25a"];

/**
 * 绘制一张带 3D 翻转缩窄与任意旋转角的【诡影薄荷荧光秘牌】
 */
export function drawTarotCard(p, cx, cy, hw, hh, ang, flip, C, G, a = 1, goldCard = false, flash = 0) {
  if (a <= 0.03 || hw < 1.5 || hh < 2.5) return;
  const fCos = Math.cos(flip);
  const w = Math.max(1.0, Math.abs(fCos) * hw);
  const rect = [[-w, -hh], [w, -hh], [w, hh], [-w, hh]];
  const poly = xform(rect, 0, 0, ang, 1, 1, cx, cy);

  const glint = Math.abs(fCos) < 0.28 || flash > 0.45;
  const faceCol = glint ? WHITE : goldCard ? G[0] : C[0];
  const rimCol = glint ? WHITE : goldCard ? G[3] : C[4];

  blendPoly(p, poly, faceCol, a * 0.90);
  strokePoly(p, poly, rimCol, a * 0.96, WHITE);

  // 牌心菱形花色星印（正面展开时清晰可见）
  if (w >= 2.6 && !glint) {
    const pip = xform([[0, -hh * 0.42], [w * 0.48, 0], [0, hh * 0.42], [-w * 0.48, 0]], 0, 0, ang, 1, 1, cx, cy);
    blendPoly(p, pip, goldCard ? G[3] : C[5], a * 0.95);
    p.blend(Math.round(cx), Math.round(cy), WHITE, a);
  }
}

/** 飞牌风暴模拟器 */
export class FlyingCards {
  constructor(rng) {
    this.R = rng;
    this.list = [];
  }

  add(x, y, vx, vy, hw = 6, hh = 9.5, life = 0.72, delay = 0, gold = false) {
    const R = this.R;
    this.list.push({
      x, y, vx, vy, hw, hh, life, max: life, delay, gold,
      ang: Math.atan2(vy, vx) + Math.PI * 0.5,
      va: R.range(-4, 4),
      flip: R.range(0, TAU),
      vFlip: R.range(10, 18) * R.sign(),
      prevX: x, prevY: y,
    });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const c = this.list[i];
      if (c.delay > 0) { c.delay -= dt; continue; }
      c.life -= dt;
      if (c.life <= 0) { this.list.splice(i, 1); continue; }
      c.prevX = c.x; c.prevY = c.y;
      c.x += c.vx * dt;
      c.y += c.vy * dt;
      c.ang += c.va * dt;
      c.flip += c.vFlip * dt;
    }
  }

  draw(p, C, G) {
    for (const c of this.list) {
      if (c.delay > 0) continue;
      const a = Math.min(1, c.life / 0.18);
      if (a <= 0.03) continue;
      bline(p, c.prevX, c.prevY, c.x, c.y, c.gold ? G[3] : C[4], a * 0.7);
      drawTarotCard(p, c.x, c.y, c.hw, c.hh, c.ang, c.flip, C, G, a, c.gold, 0);
    }
  }
}
