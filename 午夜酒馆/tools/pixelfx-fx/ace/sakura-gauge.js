// 王牌小队 · 露西娅「剑势槽」：一把横放的像素太刀（绯红缠柄、金色刀镡、钢色刀身带刃纹），
// 绯红光从刀镡流向刀尖表示连段进度，刀下 every 朵小樱花表示计数。ready 时刀身呼吸发光、飘出花瓣；
// flash（0..1，外部置 1 后自己衰减）时整把刀白闪、刃上扫过一道光。界面用，纯函数循环。原点在刀镡中心。
import { fit, clamp, smooth, rng, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { drawPetal, CRIMSON, SAKURA } from "./_sakura.js";

export const meta = {
  name: "Ace sakura gauge",
  desc: "UI gauge: a pixel katana whose blade fills with crimson light from guard to tip, with sakura pips for the combo count; breathes and sheds petals when ready.",
  tags: ["ui", "gauge", "sakura", "crimson", "loop", "ace"],
  size: [112, 34],
  origin: [27, 17],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: { palette: CRIMSON, petals: SAKURA, fill: 0.66, count: 2, every: 3, ready: 1, flash: 0, seed: 1 },
};

const STEEL = ["#1c1a26", "#3a3a4e", "#6c7088", "#a8aec4", "#dfe4f2"].map(hex);
const GOLD = ["#3a2408", "#8a5a14", "#e0a83a", "#ffe08a"].map(hex);
const TIP = 82; // 刀尖 x

// 刀身上缘、下缘（刀身微弯，刀尖上翘）
// 刀身：直刃，最后 10px 是切先（上缘斜下、下缘斜上收成刀尖）
const top = (x) => (x > TIP - 10 ? -2 + (x - (TIP - 10)) * 0.2 : -2);
const bot = (x) => (x > TIP - 10 ? 2 - (x - (TIP - 10)) * 0.25 : 2);

function blade(p, C, fill, glow, flash) {
  const fx = 3 + (TIP - 3) * fill;
  for (let x = 3; x <= TIP; x++) {
    const t0 = Math.round(top(x)), b0 = Math.round(bot(x));
    if (b0 < t0) continue;
    for (let y = t0; y <= b0; y++) {
      const edge = y === b0, spine = y === t0, mid = (y - t0) / Math.max(1, b0 - t0);
      let c = spine ? STEEL[1] : edge ? STEEL[4] : mid > 0.55 ? STEEL[3] : STEEL[2];
      // 刃纹：靠刃口一侧的波浪线
      if (!edge && !spine && Math.abs(mid - (0.62 + Math.sin(x * 0.7) * 0.12)) < 0.2 && x % 2 === 0) c = STEEL[4];
      if (x <= fx) {
        // 已充能部分：绯红，越靠前沿越亮
        const k = (x - 3) / Math.max(1, fx - 3);
        c = edge ? (k > 0.85 ? WHITE : C[6]) : spine ? C[2] : mix(C[3], C[4], k * 0.8 + glow * 0.2);
        if (Math.abs(mid - (0.62 + Math.sin(x * 0.7) * 0.12)) < 0.2 && x % 2 === 0 && !edge && !spine) c = C[5];
      }
      if (flash > 0) c = mix(c, WHITE, flash * 0.85);
      p.px(x, y, c);
    }
    // 外描边
    p.px(x, t0 - 1, STEEL[0]);
    p.px(x, b0 + 1, STEEL[0]);
  }
  p.px(TIP + 1, Math.round(bot(TIP)), STEEL[0]);
  if (fill > 0) {
    p.glow(fx, 0, 8 + glow * 6, C[4], 0.45 + glow * 0.3);
    p.glowLine(3, 0, fx, -0.5, 4, C[3], 0.18 + glow * 0.2);
  }
}

function hilt(p, C, flash) {
  // 刀镡：圆形金镡
  for (let y = -5; y <= 5; y++)
    for (let x = -1; x <= 2; x++) {
      const r = Math.hypot((x - 0.5) * 1.6, y);
      if (r > 5.2) continue;
      let c = r > 4.3 ? GOLD[0] : x === -1 || y < -3 ? GOLD[3] : y > 2 ? GOLD[1] : GOLD[2];
      if (flash > 0) c = mix(c, WHITE, flash * 0.7);
      p.px(x, y, c);
    }
  // 鎺（刀镡前的金套）
  for (let y = -2; y <= 2; y++) p.px(3, y, y === -2 ? GOLD[3] : GOLD[2]);
  // 缠柄：绯红菱形缠绳
  for (let x = -22; x <= -2; x++)
    for (let y = -2; y <= 2; y++) {
      const edge = y === -2 || y === 2;
      const d = ((x + 40) % 4 + Math.abs(y)) % 4;
      let c = edge ? C[1] : d === 0 ? C[5] : d === 1 ? C[3] : C[2];
      if ((x + y + 40) % 4 === 0 && !edge) c = hex("#f2e6d0"); // 鲛皮白
      p.px(x, y, c);
    }
  for (let x = -22; x <= -2; x++) { p.px(x, -3, hex("#14060c")); p.px(x, 3, hex("#14060c")); }
  // 柄头
  for (let y = -3; y <= 3; y++) { p.px(-23, y, GOLD[2]); p.px(-24, y, y === -3 || y === 3 ? GOLD[0] : GOLD[1]); }
  // 下垂的绯红穗
  for (let y = 4; y <= 9; y++) p.px(-24 + (y > 7 ? 1 : 0), y, y > 7 ? C[5] : C[3]);
}

// 计数小樱花：5 个像素瓣，亮 / 暗
const PIP = ["...a...", "aa.a.aa", "aabbbaa", "..bcb..", ".aabaa.", ".aa.aa."];
function pip(p, x, y, lit, C, S, pulse) {
  const pal = lit ? { a: S[2], b: S[3], c: WHITE } : { a: hex("#3a2836"), b: hex("#4c3646"), c: hex("#5e4458") };
  PIP.forEach((row, j) => { for (let i = 0; i < row.length; i++) if (pal[row[i]]) p.px(x - 3 + i, y - 3 + j, pal[row[i]]); });
  if (lit) p.glow(x, y, 6, C[4], 0.3 + pulse * 0.25);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8), S = fit(o.petals, 5);
  const fill = clamp(o.fill || 0), ready = o.ready ? 1 : 0, flash = clamp(o.flash || 0);
  const breathe = ready ? 0.5 + 0.5 * Math.sin((t / meta.duration) * TAU * 3) : 0;
  hilt(p, C, flash);
  blade(p, C, fill, breathe, flash);
  // 扫光：flash 时从刀镡扫到刀尖
  if (flash > 0) {
    const sx = 4 + (1 - flash) * (TIP + 6);
    for (let y = -4; y <= 3; y++) p.blend(sx - y * 0.5, y, WHITE, flash);
    p.glow(sx, 0, 10, C[5], flash * 0.8);
  }
  const every = Math.max(1, Math.min(6, o.every | 0)), count = Math.max(0, o.count | 0);
  for (let i = 0; i < every; i++) pip(p, 13 + i * 10, 10, i < count, C, S, breathe);
  // ready：刀身飘出花瓣
  if (ready) {
    cycle(t, meta.duration, 6, (o.seed | 0) + 3, (g) => g.range(0.9, 1.4), (age, life, R) => {
      const k = age / life, x0 = R.range(20, TIP - 4);
      const x = x0 + age * R.range(-6, 4) + Math.sin(age * 6 + x0) * 2, y = top(x0) - 2 - age * R.range(6, 9);
      drawPetal(p, x, y, 3.6, 1.6, R.range(0, TAU) + age * 4, age * 9, S, Math.min(1, k * 6) * (1 - smooth(0.6, 1, k)));
    });
  }
}
