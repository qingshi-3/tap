// 王牌小队 · 塞拉「星纹织机铭刻槽」（ace/rune-gauge）：
// 战斗左上角 112×34 专属挂件：紫晶星纹织轨上的 5 枚栏位符文孔 + 右端旋转六芒星梭徽章：
//   - engraved (0..5)：当前已刻位栏位数，对应点亮轨道上的紫晶符文孔；
//   - amp (0|1)：ⅢA「神装（铭文翻倍）」为已刻孔位镶嵌绯玫金环；
//   - formation (0|1)：ⅢB「阵纹（全刻共鸣）」用星辉连线贯通全部 5 枚符文孔；
//   - flash (0..1)：刻位铭文触发或阵纹爆发时扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { ASTRAL_VIOLET, ROSE_RUNE, drawHexRune } from "./_astralrune.js";

export const meta = {
  name: "Ace astral rune loom gauge",
  desc: "UI gauge: an amethyst runic loom displaying five engraved slot sockets linked by starlight ley-lines, tipped by a rotating hexagram spindle.",
  tags: ["ui", "gauge", "rune", "sera", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: ASTRAL_VIOLET,
    rose: ROSE_RUNE,
    engraved: 3,
    amp: 1,
    formation: 0,
    flash: 0,
    seed: 61,
  },
};

const RAIL_END = 60;
const SLOT_XS = [6, 18, 30, 42, 54];

export function draw(p, t, o) {
  const V = fit(o.palette, 8), R = fit(o.rose, 7);
  const engraved = clamp(Math.round(o.engraved ?? 2), 1, 5);
  const amp = Boolean(o.amp);
  const formation = Boolean(o.formation) || engraved >= 5;
  const flash = clamp(o.flash || 0);
  const ph = (t / meta.duration) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(ph * 2);

  // 1) 左端紫黑铭刻梭柄 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, V[0]);
    p.px(x, 2, V[0]);
    const band = (x + 24) % 5 === 0;
    for (let y = -1; y <= 1; y++) {
      let c = band ? (amp ? R[4] : V[5]) : y < 0 ? V[2] : V[1];
      if (flash > 0) c = mix(c, WHITE, flash * 0.78);
      p.px(x, y, c);
    }
  }
  p.px(-24, 0, R[4]);

  // 2) 星纹织机导轨 x = -2 .. RAIL_END
  const litEnd = formation ? RAIL_END : SLOT_XS[Math.min(4, engraved - 1)] + 4;
  for (let x = -2; x <= RAIL_END; x++) {
    p.px(x, -4, V[0]);
    p.px(x, 4, V[0]);
    p.px(x, -3, formation ? R[4] : V[3]);
    p.px(x, 3, V[2]);
    for (let y = -2; y <= 2; y++) {
      let c;
      if (x <= litEnd) {
        c = y === 0 && formation ? mix(V[5], WHITE, 0.4 + breathe * 0.35) : y < 0 ? V[4] : V[2];
      } else {
        c = y === 0 ? V[1] : V[0];
      }
      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }
  }

  // 3) 5 枚栏位铭文孔
  SLOT_XS.forEach((sx, idx) => {
    const lit = formation || idx < engraved;
    const rimCol = !lit ? V[2] : amp ? R[4] : V[5];
    const coreCol = !lit ? V[0] : mix(V[6], WHITE, breathe * 0.6);
    for (let dx = -2; dx <= 2; dx++) {
      for (let dy = -2; dy <= 2; dy++) {
        if (Math.abs(dx) + Math.abs(dy) > 3) continue;
        const edge = Math.abs(dx) + Math.abs(dy) >= 2;
        p.px(sx + dx, dy, edge ? rimCol : coreCol);
      }
    }
    if (lit) p.glow(sx, 0, 5, amp ? R[4] : V[4], 0.26 + breathe * 0.18);
  });

  // 4) 右端旋转六芒星梭徽章 (x=72, y=0，半径严格控制在 7.2 以内确保 0 越界)
  drawHexRune(p, 72, 0, 6.8, ph * 0.5, V, R, 1, { amp, flash, glowR: 8 });
  p.px(72, 0, WHITE);

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 98;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.25, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 8.5, R[4], flash * 0.8);
  }

  // 5) 底部三枚进化星点（刻位 · Ⅱ双刻 · Ⅲ神装/阵纹）
  const pips = [1, engraved >= 2 ? 1 : 0, (amp || formation) ? 2 : 0];
  [18, 32, 46].forEach((px, i) => {
    const st = pips[i];
    const col = st === 0 ? hex("#241538") : st === 2 ? R[4] : V[5];
    p.px(px, 13, st > 0 ? WHITE : col);
    p.px(px - 1, 13, col);
    p.px(px + 1, 13, col);
    p.px(px, 12, col);
    p.px(px, 14, col);
  });

  // 细碎紫晶星尘（严格钳制 y >= -13 防越界）
  cycle(t, meta.duration, 5, (o.seed | 0) + 11, (g) => g.range(0.8, 1.3), (age, life, G) => {
    const k = age / life;
    const x = G.range(2, litEnd + 6);
    const y = Math.max(-13, -4 - k * G.range(4, 7.5));
    const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
    if (a > 0.05) p.blend(Math.round(x), Math.round(y), G.chance(0.45) ? R[4] : V[5], a);
  });
}
