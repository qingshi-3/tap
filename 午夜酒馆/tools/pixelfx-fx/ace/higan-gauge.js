// 王牌小队 · 红叶「彼岸红伞挂件」（ace/higan-gauge）：
// 挂在战斗左上角主将勋章旁（与露西娅剑势槽同尺寸 112×34），用一柄修长精致的像素十骨朱漆蛇目和伞实时呈现红叶全套状态：
//   - hpPct (0..1)：血量越低，朱金燃血火纹从左端竹骨伞口向右端泥金石突伞尖灌注越满；
//   - lowReady (0|1)：Ⅱ阶「残血再动（≤30%）」就绪时，伞脊呼吸发光并飘起反卷彼岸花丝；
//   - parasolState (0=未学ⅢA, 1=彼岸红伞护佑待发, 2=本场已挡致命伤收拢)；
//   - dance1Hp (0|1)：ⅢA 处于 1 血「刀尖起舞 ×2」绝境时，伞口绽放金蕊彼岸花、整伞流转金焰；
//   - shieldMode (0|1)：ⅢB「血盾」路线激活时，伞骨尖端与蛇目环亮起古金护盾光纹；
//   - flash (0..1)：每次触发燃血/再动/挡刀/狂舞时整把红伞白金扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { VERMILION, GILDED, LACQUER, quadCurve, drawHiganbana } from "./_higan.js";

export const meta = {
  name: "Ace higan parasol gauge",
  desc: "UI gauge: a sleek pixel vermilion-lacquer wagasa umbrella whose pleated bamboo ribs fill with molten blood-gold light as HP drops, with spider-lily resonance pips underneath.",
  tags: ["ui", "gauge", "wagasa", "higanbana", "crimson", "gold", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: VERMILION,
    gold: GILDED,
    hpPct: 0.28,
    tier: 3,
    lowReady: 1,
    parasolState: 1,
    dance1Hp: 0,
    shieldMode: 0,
    flash: 0,
    seed: 5,
  },
};

const APEX_X = 76;

function drawHandle(p, C, G, t, flash) {
  // 修长黑漆竹柄 x = -23..-3 + 金色辘轳伞箍 x = -2..0 + 伞柄双流苏
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, LACQUER);
    const ring = x === -23 || x === -13;
    let cTop = ring ? G[4] : C[3];
    let cBot = ring ? G[2] : C[1];
    if (flash > 0) {
      cTop = mix(cTop, WHITE, flash * 0.75);
      cBot = mix(cBot, WHITE, flash * 0.65);
    }
    p.px(x, -1, cTop);
    p.px(x, 0, cBot);
    p.px(x, 1, LACQUER);
  }
  // 辘轳金箍（连接竹柄与十骨伞裙）
  for (let y = -3; y <= 2; y++) {
    const edge = y === -3 || y === 2;
    let c = edge ? G[1] : y < 0 ? G[4] : G[3];
    if (flash > 0) c = mix(c, WHITE, flash * 0.8);
    p.px(-2, y, c);
    p.px(-1, y, y === -1 ? WHITE : c);
  }
  // 尾端双股流苏（一朱一金）
  const sway = Math.sin((t / meta.duration) * TAU) * 1.2;
  quadCurve(p, -23, 1, -24 + sway * 0.5, 6, -24 + sway, 10, C[4], 0.95);
  quadCurve(p, -22, 1, -21 + sway * 0.4, 5, -21 + sway * 0.8, 8, G[3], 0.9);
  p.px(Math.round(-24 + sway), 10, G[4]);
}

function drawCanopy(p, C, G, fill, spread, breathe, flash, parasolState, dance1Hp, shieldMode) {
  const x0 = 1;
  const fillX = x0 + (APEX_X - x0) * fill;

  for (let x = x0; x <= APEX_X; x++) {
    const u = (x - x0) / (APEX_X - x0); // 0 = 左侧折扇伞口, 1 = 右端伞顶
    // 修长和伞侧影：左口微张露出折骨，向右平滑收束成锥尖
    const taper = Math.pow(1 - u, 0.82);
    const hh = Math.max(0.8, spread * taper);
    const yTop = Math.round(-hh - 0.3);
    const yBot = Math.round(hh - 0.1);

    // 左端 x = 1..3 做折扇锯齿内凹（露出竹骨尖，一眼看出是折拢/微张的纸伞而非实心棒）
    for (let y = yTop; y <= yBot; y++) {
      if (x <= 2 && Math.abs(y) % 2 === 1 && Math.abs(y) < Math.abs(yBot)) continue;

      const span = Math.max(1, yBot - yTop);
      const v = (y - yTop) / span; // 0=受光上侧, 1=背光下侧
      // 折扇明暗棱面：每隔 2px 一道竹骨折痕
      const pleat = Math.abs(y) % 2 === 0;
      // 蛇目白环（u 在 0.22..0.29）与伞顶黑漆金箍（u > 0.86）
      const janomeWhite = u > 0.22 && u < 0.29;
      const tipCollar = u > 0.87;

      let c;
      if (tipCollar) {
        c = u < 0.92 ? G[3] : C[0];
      } else if (janomeWhite) {
        c = v < 0.45 ? WHITE : shieldMode ? G[4] : hex("#f2e4d4");
      } else {
        c = v < 0.32 ? (pleat ? C[5] : C[4]) : v < 0.72 ? (pleat ? C[4] : C[3]) : C[2];
      }

      if (parasolState === 2 && !dance1Hp) {
        c = mix(c, C[1], 0.35);
      }

      // 燃血火纹灌注段：越靠近前沿越炽亮
      if (x <= fillX && !tipCollar) {
        const kf = (x - x0) / Math.max(1, fillX - x0);
        if (dance1Hp) {
          c = v < 0.30 ? WHITE : pleat ? G[4] : mix(C[5], G[4], kf * 0.7 + breathe * 0.3);
        } else if (!janomeWhite) {
          c = (v < 0.25 && kf > 0.78) ? G[5] : pleat ? mix(C[4], G[3], 0.45 + breathe * 0.25) : mix(C[4], C[5], kf * 0.8);
        }
      }

      // ⅢB 血盾：伞口镶嵌古金护盾边缘
      if (shieldMode && x <= 4) {
        c = x <= 2 ? G[4] : mix(c, G[4], 0.55);
      }

      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }

    // 上下 1px 黑漆描边（1血狂舞时上脊描耀金边）
    p.px(x, yTop - 1, dance1Hp ? G[3] : LACQUER);
    p.px(x, yBot + 1, LACQUER);
  }

  // 左端露出的 5 颗竹骨泥金包角尖点（和伞标志性特征！）
  const ribOffsets = [-Math.round(spread), -Math.max(2, Math.round(spread * 0.5)), 0, Math.max(2, Math.round(spread * 0.5)), Math.round(spread)];
  for (const ry of ribOffsets) {
    p.px(0, ry, flash > 0.3 ? WHITE : (shieldMode || parasolState === 1 || dance1Hp) ? G[4] : G[3]);
  }

  // 右端修长泥金石突（Finial Spike，x = APEX_X+1 .. APEX_X+6）
  for (let dx = 1; dx <= 6; dx++) {
    const col = dx >= 5 ? WHITE : dx >= 3 ? G[4] : G[3];
    p.px(APEX_X + dx, 0, flash > 0.3 ? WHITE : col);
    if (dx <= 2) {
      p.px(APEX_X + dx, -1, LACQUER);
      p.px(APEX_X + dx, 1, LACQUER);
    }
  }

  if (fill > 0.08) {
    p.glow(fillX, 0, 6 + breathe * 4, dance1Hp ? G[4] : C[4], 0.34 + breathe * 0.26);
  }
  if (parasolState === 1 || dance1Hp) {
    p.glow(APEX_X + 3, 0, 7, G[4], 0.35 + breathe * 0.28);
  }
}

// 伞下三枚彼岸花蕊灯：Ⅰ燃血凝刃 · Ⅱ残血再动 · Ⅲ红伞/血盾
function drawLotusPip(p, cx, cy, state, C, G, pulse) {
  // state: 0=未解锁暗蕊, 1=常亮朱红, 2=高亮耀金脉冲, 3=已消耗余烬
  if (state === 0) {
    p.px(cx, cy, hex("#3a2229"));
    p.px(cx - 2, cy, hex("#2b181e"));
    p.px(cx + 2, cy, hex("#2b181e"));
    p.px(cx, cy - 1, hex("#4a2c35"));
    return;
  }
  if (state === 3) {
    p.px(cx, cy, C[2]);
    p.px(cx - 2, cy, C[1]);
    p.px(cx + 2, cy, C[1]);
    p.px(cx, cy - 1, G[1]);
    return;
  }
  const gold = state === 2;
  const core = gold ? WHITE : G[4];
  const wing = gold ? G[4] : C[4];
  p.px(cx, cy, core);
  p.px(cx - 1, cy, wing);
  p.px(cx + 1, cy, wing);
  p.px(cx - 3, cy - 1, wing);
  p.px(cx + 3, cy - 1, wing);
  p.px(cx - 2, cy - 2, gold ? G[4] : C[5]);
  p.px(cx + 2, cy - 2, gold ? G[4] : C[5]);
  p.px(cx, cy - 2, core);
  p.glow(cx, cy - 1, 5, gold ? G[4] : C[4], 0.28 + pulse * 0.25);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6);
  const hpPct = clamp(o.hpPct ?? 1, 0, 1);
  const tier = Math.max(1, o.tier | 0);
  const lowReady = o.lowReady ? 1 : 0;
  const parasolState = o.parasolState | 0; // 0 | 1 | 2
  const dance1Hp = o.dance1Hp ? 1 : 0;
  const shieldMode = o.shieldMode ? 1 : 0;
  const flash = clamp(o.flash || 0);

  const fill = dance1Hp ? 1 : clamp(0.24 + (1 - hpPct) * 0.76, 0.24, 1);
  const active = lowReady || dance1Hp || parasolState === 1;
  const breathe = active ? 0.5 + 0.5 * Math.sin((t / meta.duration) * TAU * (dance1Hp ? 4 : 2)) : 0;
  // 控制修长和伞半高在 3.5..5.6px 之间，兼顾伞骨细节与留白呼吸感
  const spread = dance1Hp ? 5.6 : parasolState === 1 ? 5.2 : parasolState === 2 ? 3.5 : shieldMode ? 5.0 : 4.5;

  drawHandle(p, C, G, t, flash);
  drawCanopy(p, C, G, fill, spread, breathe, flash, parasolState, dance1Hp, shieldMode);

  // 1 血刀尖起舞：辘轳金箍处盛放一朵精巧旋转彼岸花徽（严格收在 34px 框内，0 溢出）
  if (dance1Hp) {
    drawHiganbana(p, 0, -1, 7.2, (t / meta.duration) * TAU, C, G, 0.92, {
      unfurl: 0.95,
      hot: breathe > 0.75 ? 0.45 : 0,
    });
  }

  // 触发技能时白金锋芒沿伞骨扫向伞尖
  if (flash > 0) {
    const sx = -2 + (1 - flash) * (APEX_X + 8);
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.35, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 9, G[4], flash * 0.85);
  }

  // 底部三枚进化状态花蕊灯（与伞腹留出清晰呼吸间距）
  const pip1 = 1;
  const pip2 = tier < 2 ? 0 : lowReady ? 2 : 1;
  const pip3 = tier < 3 ? 0 : (dance1Hp || parasolState === 1 || shieldMode) ? 2 : parasolState === 2 ? 3 : 1;
  drawLotusPip(p, 18, 14, pip1, C, G, breathe);
  drawLotusPip(p, 33, 14, pip2, C, G, breathe);
  drawLotusPip(p, 48, 14, pip3, C, G, breathe);

  // 残血就绪或 1 血狂舞时，伞脊上方飘散细长花丝（高度严格限制在 y >= -14 内，0 越界）
  if (lowReady || dance1Hp) {
    const cnt = dance1Hp ? 6 : 4;
    cycle(t, meta.duration, cnt, (o.seed | 0) + 11, (g) => g.range(0.85, 1.3), (age, life, R) => {
      const k = age / life;
      const x0 = R.range(10, APEX_X - 8);
      const x = x0 + age * R.range(4, 12);
      const y = -4 - k * R.range(4, 7.2);
      const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
      if (a <= 0.04) return;
      const ang = R.range(-0.45, 0.35) + age * 2.2;
      const x1 = x + Math.cos(ang) * 3.8, y1 = Math.max(-13.5, y + Math.sin(ang) * 2.4);
      quadCurve(p, x, y, (x + x1) * 0.5, Math.max(-13.5, y - 1.2), x1, y1, dance1Hp && R.chance(0.5) ? G[4] : C[4], a);
      p.blend(Math.round(x1), Math.round(y1), G[4], a);
    });
  }
}
