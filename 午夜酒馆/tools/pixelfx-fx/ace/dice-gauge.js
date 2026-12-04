// 王牌小队 · 洛蒂「星骰气运轮盘槽」（ace/dice-gauge）：
// 战斗左上角 112×34 专属挂件：草莓粉香槟金霓虹星轨槽 + 右端自转立体 3D 六面星骰：
//   - pityFill (0..1)：连败厄运蓄力进度（满格点亮「天降鸿运」保底必胜金光）；
//   - armed (0|1)：本回合「星骰重掷护盾」待命时点亮冰蓝重投星环；
//   - highRoller (0|1)：ⅢA「豪赌（2败保底）」点亮双格黄金游标；chosen (0|1)：ⅢB「天命所归」加冕星芒；
//   - flash (0..1)：掷出星骰或触发保底翻倍时扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { BERRY_PINK, CHAMPAGNE_GOLD, DICE_CYAN, drawIsoDie } from "./_stardice.js";

export const meta = {
  name: "Ace star dice fortune gauge",
  desc: "UI gauge: a strawberry-and-champagne neon casino track charging pity fortune, tipped by a tumbling 3D isometric Star-Die.",
  tags: ["ui", "gauge", "dice", "luck", "lottie", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: BERRY_PINK,
    gold: CHAMPAGNE_GOLD,
    cyan: DICE_CYAN,
    pityFill: 0.75,
    armed: 1,
    highRoller: 0,
    chosen: 1,
    flash: 0,
    seed: 111,
  },
};

const RAIL_END = 60;

export function draw(p, t, o) {
  const P = fit(o.palette, 8), G = fit(o.gold, 7), C = fit(o.cyan, 5);
  const fill = clamp(o.pityFill ?? 0.5, 0.2, 1);
  const armed = Boolean(o.armed);
  const jackpot = fill >= 0.98;
  const flash = clamp(o.flash || 0);
  const ph = (t / meta.duration) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(ph * (jackpot ? 4 : 2));

  // 1) 左端霓虹摇奖拉杆握柄 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, P[0]);
    p.px(x, 2, P[0]);
    const bulb = (x + 24) % 5 === 0;
    for (let y = -1; y <= 1; y++) {
      let c = bulb ? G[4] : y < 0 ? P[3] : P[1];
      if (flash > 0) c = mix(c, WHITE, flash * 0.8);
      p.px(x, y, c);
    }
  }
  p.px(-24, 0, armed ? C[3] : G[4]);

  // 2) 星骰霓虹灯珠轨道 x = -2 .. RAIL_END
  const litX = -2 + (RAIL_END + 2) * fill;
  for (let x = -2; x <= RAIL_END; x++) {
    p.px(x, -4, P[0]);
    p.px(x, 4, P[0]);
    const marquee = ((x + Math.floor((t / meta.duration) * 24)) % 6) < 3;
    p.px(x, -3, jackpot && marquee ? WHITE : armed ? C[3] : G[4]);
    p.px(x, 3, jackpot && !marquee ? WHITE : G[3]);
    for (let y = -2; y <= 2; y++) {
      let c;
      if (x <= litX) {
        const k = (x + 2) / Math.max(1, litX + 2);
        c = jackpot
          ? mix(G[4], WHITE, 0.35 + breathe * 0.35)
          : y <= 0 ? mix(P[4], G[4], k * 0.75) : P[3];
      } else {
        c = P[0];
      }
      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }
  }
  p.glow(litX, 0, 6 + breathe * 2.5, armed ? C[3] : G[4], 0.32 + breathe * 0.22);

  // 3) 右端自转立体 3D 六面星骰 (x=72, y=1，严格控制在 34px 高度内确保 0 spills)
  drawIsoDie(p, 72, 1.5, 6.2, ph * 0.5 + 0.4, 6, P, G, 1, flash);
  p.glow(72, 0, 8, armed ? C[3] : G[4], 0.34 + breathe * 0.22);

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 98;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.25, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 8.5, G[4], flash * 0.82);
  }

  // 4) 下方三枚幸运星灯（重掷护盾 · Ⅱ天降鸿运 · Ⅲ豪赌/天命所归）
  const pips = [armed ? 2 : 1, 1, (o.highRoller || o.chosen) ? 2 : 0];
  [16, 32, 48].forEach((px, idx) => {
    const st = pips[idx];
    const col = st === 0 ? hex("#2b1222") : idx === 0 && armed ? C[3] : st === 2 ? G[4] : P[4];
    p.px(px, 13, st > 0 ? WHITE : col);
    p.px(px - 1, 13, col);
    p.px(px + 1, 13, col);
    p.px(px, 12, col);
    p.px(px, 14, col);
  });

  cycle(t, meta.duration, 5, (o.seed | 0) + 23, (g) => g.range(0.8, 1.3), (age, life, R) => {
    const k = age / life;
    const x = R.range(0, litX + 8);
    const y = Math.max(-13, -4 - k * R.range(4, 7.5));
    const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
    if (a > 0.05) p.blend(Math.round(x), Math.round(y), R.chance(0.45) ? G[4] : P[4], a);
  });
}
