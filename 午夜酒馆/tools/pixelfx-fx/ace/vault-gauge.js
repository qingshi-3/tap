// 王牌小队 · 艾达「星穹轮值星盘槽」（ace/vault-gauge）：
// 战斗左上角 112×34 专属挂件：黄铜游标刻度光学导轨 + 右端精密旋转浑天小星盘：
//   - relicFill (0..1)：随当前装备圣物数/上限充盈天青与赤金星辉；
//   - appraise (0|1)：Ⅱ阶「鉴宝（3选1）」点亮三枚天青光学游标；
//   - pair (0|1)：ⅢB「双轮值」在右端星盘点亮双子金钻；collector (0|1)：ⅢA「典藏」镶金导轨；
//   - flash (0..1)：点击「轮值」切换激活圣物时扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { CELESTE_CYAN, ASTRO_BRASS, drawAstrolabeRing, drawRelicGem } from "./_vault.js";

export const meta = {
  name: "Ace celestial vault astrolabe gauge",
  desc: "UI gauge: a brass vernier optical conduit filled with celeste starlight, tipped by a rotating miniature astrolabe housing active relic gems.",
  tags: ["ui", "gauge", "relic", "astrolabe", "ada", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: CELESTE_CYAN,
    brass: ASTRO_BRASS,
    relicFill: 0.82,
    appraise: 1,
    collector: 0,
    pair: 1,
    flash: 0,
    seed: 91,
  },
};

const RAIL_END = 60;

export function draw(p, t, o) {
  const C = fit(o.palette, 8), B = fit(o.brass, 7);
  const fill = clamp(o.relicFill ?? 0.75, 0.2, 1);
  const pair = Boolean(o.pair);
  const collector = Boolean(o.collector);
  const flash = clamp(o.flash || 0);
  const ph = (t / meta.duration) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(ph * 2);

  // 1) 左端黄铜望远镜调焦筒握柄 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, B[0]);
    p.px(x, 2, B[0]);
    const ring = (x + 24) % 4 === 0;
    for (let y = -1; y <= 1; y++) {
      let c = ring ? B[4] : y < 0 ? B[2] : B[1];
      if (flash > 0) c = mix(c, WHITE, flash * 0.8);
      p.px(x, y, c);
    }
  }
  p.px(-24, 0, C[4]);

  // 2) 黄铜游标刻度天青光学导轨 x = -2 .. RAIL_END
  const litX = -2 + (RAIL_END + 2) * fill;
  for (let x = -2; x <= RAIL_END; x++) {
    p.px(x, -4, B[0]);
    p.px(x, 4, B[0]);
    const tick = (x + 2) % 6 === 0;
    p.px(x, -3, tick ? B[5] : collector ? B[4] : B[3]);
    p.px(x, 3, tick ? B[4] : B[2]);
    for (let y = -2; y <= 2; y++) {
      let c;
      if (x <= litX) {
        const k = (x + 2) / Math.max(1, litX + 2);
        c = y === 0 ? mix(C[5], WHITE, 0.35 + breathe * 0.3) : mix(C[3], C[4], k);
        if (tick && Math.abs(y) === 2) c = B[5];
      } else {
        c = tick && y === 0 ? B[2] : C[0];
      }
      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }
  }
  p.glow(litX, 0, 6 + breathe * 2.5, C[4], 0.32 + breathe * 0.2);

  // 3) 右端精密旋转浑天星盘 (x=72, y=0，半径严格控制在 7.2 内确保 0 spills)
  drawAstrolabeRing(p, 72, 0, 7.0, ph * 0.5, B, C, 1, { flash, glowR: 8 });
  if (pair) {
    drawRelicGem(p, 69.5, 0, 2.6, 1, B, C, 1, flash);
    drawRelicGem(p, 74.5, 0, 2.6, 0, B, C, 1, flash);
  } else {
    drawRelicGem(p, 72, 0, 3.2, collector ? 1 : 2, B, C, 1, flash);
  }

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 98;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.25, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 8.5, B[4], flash * 0.82);
  }

  // 4) 下方三枚星盘指示灯（槽位+1 · Ⅱ鉴宝3选1 · Ⅲ典藏/双轮值）
  const pips = [1, o.appraise ? 1 : 0, (pair || collector) ? 2 : 0];
  [16, 32, 48].forEach((px, idx) => {
    const st = pips[idx];
    const col = st === 0 ? hex("#1c2633") : st === 2 ? B[4] : C[4];
    p.px(px, 13, st > 0 ? WHITE : col);
    p.px(px - 1, 13, col);
    p.px(px + 1, 13, col);
    p.px(px, 12, col);
    p.px(px, 14, col);
  });

  cycle(t, meta.duration, 5, (o.seed | 0) + 19, (g) => g.range(0.8, 1.3), (age, life, R) => {
    const k = age / life;
    const x = R.range(0, litX + 8);
    const y = Math.max(-13, -4 - k * R.range(4, 7.5));
    const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
    if (a > 0.05) p.blend(Math.round(x), Math.round(y), R.chance(0.5) ? B[4] : C[5], a);
  });
}
