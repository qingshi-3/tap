// 王牌小队 · 卡米拉「深渊罪契锁槽」（ace/abyss-gauge）：
// 战斗左上角 112×34 专属挂件：黑曜铁链缠绕的绯洋红罪契槽 + 右端五尖刺深渊王冠徽章：
//   - pacts (0..4)：已签下的深渊契约道数，在黑曜槽体上依次烙下燃烧的深渊竖瞳契印；
//   - abyssAmp (0|1)：ⅢA「深渊（每契约+15%全队伤）」令整条契槽翻涌紫红噬魂暗焰；
//   - atone (0|1)：ⅢB「赎罪（清空全部代价转金币）」将黑曜铁链净化为璀璨圣金王冠槽！
//   - flash (0..1)：签下契约、深渊爆发或破契赎罪时扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { ABYSS_MAGENTA, VOID_OBSIDIAN, ATONE_GOLD, drawAbyssCrown } from "./_abyss.js";

export const meta = {
  name: "Ace abyssal crown covenant gauge",
  desc: "UI gauge: an obsidian chain-bound covenant bar branded with burning crimson pact eyes, tipped by a gothic five-spire Abyssal Crown (or purified gold on Atonement).",
  tags: ["ui", "gauge", "abyss", "crown", "camilla", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: ABYSS_MAGENTA,
    voidPal: VOID_OBSIDIAN,
    goldPal: ATONE_GOLD,
    pacts: 3,
    abyssAmp: 1,
    atone: 0,
    flash: 0,
    seed: 101,
  },
};

const RAIL_END = 60;
const PACT_XS = [8, 22, 36, 50];

export function draw(p, t, o) {
  const M = fit(o.palette, 8), V = fit(o.voidPal, 6), G = fit(o.goldPal, 7);
  const pacts = clamp(Math.round(o.pacts ?? 2), 0, 4);
  const atone = Boolean(o.atone);
  const abyssAmp = Boolean(o.abyssAmp);
  const flash = clamp(o.flash || 0);
  const ph = (t / meta.duration) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(ph * (abyssAmp ? 3 : 2));

  // 1) 左端黑曜锁链权杖柄 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, V[0]);
    p.px(x, 2, V[0]);
    const link = (x + 24) % 4 < 2;
    for (let y = -1; y <= 1; y++) {
      let c = atone ? (link ? G[4] : G[2]) : link ? V[4] : M[2];
      if (flash > 0) c = mix(c, WHITE, flash * 0.8);
      p.px(x, y, c);
    }
  }
  p.px(-24, 0, atone ? G[5] : M[5]);

  // 2) 深渊锁链契约槽 x = -2 .. RAIL_END
  const litEnd = atone ? RAIL_END : pacts > 0 ? PACT_XS[Math.min(3, pacts - 1)] + 6 : 6;
  for (let x = -2; x <= RAIL_END; x++) {
    p.px(x, -4, V[0]);
    p.px(x, 4, V[0]);
    const chainNotch = (x + 2) % 6 < 3;
    p.px(x, -3, atone ? G[4] : chainNotch ? V[4] : M[3]);
    p.px(x, 3, atone ? G[3] : chainNotch ? M[3] : V[3]);
    for (let y = -2; y <= 2; y++) {
      let c;
      if (x <= litEnd) {
        c = atone
          ? (y <= 0 ? mix(G[4], WHITE, 0.35 + breathe * 0.3) : G[3])
          : y === 0 ? mix(M[4], M[6], breathe * 0.65) : abyssAmp ? M[3] : V[2];
      } else {
        c = V[0];
      }
      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }
  }

  // 3) 4 枚深渊罪契竖瞳烙印
  PACT_XS.forEach((px, idx) => {
    const lit = atone || idx < pacts;
    const rim = !lit ? V[2] : atone ? G[4] : M[4];
    p.px(px - 2, 0, rim);
    p.px(px + 2, 0, rim);
    p.px(px - 1, -1, rim);
    p.px(px + 1, -1, rim);
    p.px(px - 1, 1, rim);
    p.px(px + 1, 1, rim);
    p.px(px, -1, lit ? (atone ? G[5] : M[5]) : V[1]);
    p.px(px, 1, lit ? (atone ? G[5] : M[5]) : V[1]);
    p.px(px, 0, lit ? WHITE : V[1]);
    if (lit) p.glow(px, 0, 5, atone ? G[4] : M[4], 0.28 + breathe * 0.2);
  });

  // 4) 右端五尖刺深渊王冠徽章 (x=72, y=1，严格控制在 34px 高度内确保 0 spills)
  drawAbyssCrown(p, 72, 1, 7.5, 6.8, M, V, G, 1, atone, flash);
  p.glow(72, 0, 8, atone ? G[4] : M[4], 0.34 + breathe * 0.22);

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 98;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.25, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 8.5, atone ? G[4] : M[4], flash * 0.82);
  }

  // 5) 下方三枚契约状态灯
  const pips = [pacts >= 1 ? 1 : 0, pacts >= 2 ? 1 : 0, (abyssAmp || atone) ? 2 : 0];
  [18, 32, 46].forEach((px, i) => {
    const st = pips[i];
    const col = st === 0 ? hex("#22122b") : atone ? G[4] : st === 2 ? M[5] : V[4];
    p.px(px, 13, st > 0 ? WHITE : col);
    p.px(px - 1, 13, col);
    p.px(px + 1, 13, col);
    p.px(px, 12, col);
    p.px(px, 14, col);
  });

  cycle(t, meta.duration, 5, (o.seed | 0) + 13, (g) => g.range(0.8, 1.3), (age, life, R) => {
    const k = age / life;
    const x = R.range(2, Math.max(18, litEnd + 8));
    const y = Math.max(-13, -4 - k * R.range(4, 7.5));
    const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
    if (a > 0.05) p.blend(Math.round(x), Math.round(y), atone ? G[4] : R.chance(0.5) ? M[4] : V[4], a);
  });
}
