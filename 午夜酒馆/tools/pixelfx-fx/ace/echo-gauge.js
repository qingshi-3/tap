// 王牌小队 · 尤莉「三弦回声琴槽」（ace/echo-gauge）：
// 战斗左上角 112×34 专属挂件：朱檀金饰三弦鸣琴 + 右端摇曳神乐金铃 + 下方 1/2/3 号位定音琴柱：
//   - echoSlot (0=1号位, 1=2号位)：Ⅱ阶「定音」选中的回声槽位琴柱高亮耀金，并与 3 号位连起音波弧；
//   - echoAll (0|1)：ⅢA「全员回响」激活时，三根琴弦持续泛起流光；
//   - trio (0|1)：ⅢB「三重奏」激活时，1、2、3 三枚琴柱全部点亮金粉共鸣！
//   - flash (0..1)：每次触发回声再动时整张鸣琴拨弦闪光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { SUNSET_ECHO, BELL_GOLD, drawSuzuBell } from "./_echo.js";
import { quadCurve } from "./_higan.js";

export const meta = {
  name: "Ace echo dancer koto gauge",
  desc: "UI gauge: a crimson-lacquer three-string harmonic koto tipped with a golden Kagura suzu-bell, showing the active echo slot bridge underneath.",
  tags: ["ui", "gauge", "echo", "music", "yuri", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: SUNSET_ECHO,
    echoSlot: 1,
    echoAll: 0,
    trio: 0,
    flash: 0,
    seed: 51,
  },
};

const KOTO_END = 66;

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const echoSlot = o.echoSlot === 0 ? 0 : 1;
  const echoAll = o.echoAll ? 1 : 0;
  const trio = o.trio ? 1 : 0;
  const flash = clamp(o.flash || 0);
  const ph = (t / meta.duration) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(ph * 2);

  // 1) 朱檀琴身底板 x = -23 .. KOTO_END
  for (let x = -23; x <= KOTO_END; x++) {
    const head = x <= -18 || x >= KOTO_END - 4;
    p.px(x, -5, BELL_GOLD[0]);
    p.px(x, 5, BELL_GOLD[0]);
    p.px(x, -4, head ? BELL_GOLD[4] : C[2]);
    p.px(x, 4, head ? BELL_GOLD[3] : C[1]);
    for (let y = -3; y <= 3; y++) {
      let c = head ? BELL_GOLD[2] : y < 0 ? C[1] : C[0];
      if (flash > 0) c = mix(c, WHITE, flash * 0.7);
      p.px(x, y, c);
    }
  }

  // 2) 三根黄金丝弦（y = -2, 0, +2），拨弦或全员回响时微幅振动发光
  for (let s = 0; s < 3; s++) {
    const baseY = (s - 1) * 2;
    const isTarget = trio || s === echoSlot || s === 2;
    for (let x = -17; x <= KOTO_END - 5; x++) {
      const vib = (flash > 0.1 || echoAll) && isTarget
        ? Math.sin((x + 17) * 0.25 - ph * 4 + s) * (flash > 0.1 ? 0.9 : 0.45)
        : 0;
      const col = flash > 0.35 ? WHITE : isTarget ? (x % 6 === 0 ? WHITE : C[6]) : C[4];
      p.blend(x, baseY + vib, col, isTarget ? 0.95 : 0.65);
    }
  }

  // 琴面上移动的人字金琴柱（Ji）
  const jiXs = [8, 28, 48];
  for (let i = 0; i < 3; i++) {
    const lit = trio || i === echoSlot || i === 2;
    const jx = jiXs[i], jy = (i - 1) * 2;
    p.px(jx, jy, lit ? WHITE : BELL_GOLD[3]);
    p.px(jx - 1, jy + 1, lit ? C[6] : BELL_GOLD[2]);
    p.px(jx + 1, jy + 1, lit ? C[6] : BELL_GOLD[2]);
  }

  // 3) 右端悬挂摇曳的神乐金铃（x=75, y=-1）
  const sway = Math.sin(ph * 2) * 1.4;
  drawSuzuBell(p, 75, -1, 4.8, sway, C, 1, flash, 7);

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 100;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.25, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 9, C[5], flash * 0.85);
  }

  // 4) 下方 1号 / 2号 / 3号 回声共鸣灯 + 连接第3号位与回声位的音律虹弧
  const xs = [16, 33, 50];
  for (let i = 0; i < 3; i++) {
    const active = trio || i === echoSlot || i === 2;
    const col = i === 2 ? C[3] : active ? C[6] : hex("#3d2230");
    p.px(xs[i], 13, active ? WHITE : col);
    p.px(xs[i] - 1, 13, col);
    p.px(xs[i] + 1, 13, col);
    p.px(xs[i], 12, col);
    if (active) p.glow(xs[i], 12, 4, i === 2 ? C[3] : C[5], 0.28 + breathe * 0.2);
  }
  // 3号触发器连向回声位的音律连弧
  const dstX = xs[echoSlot];
  quadCurve(p, xs[2], 11, (xs[2] + dstX) * 0.5, 7, dstX, 11, C[5], 0.85);
  if (trio) {
    const otherX = xs[echoSlot === 0 ? 1 : 0];
    quadCurve(p, xs[2], 11, (xs[2] + otherX) * 0.5, 7, otherX, 11, C[6], 0.85);
  }

  // 琴弦上方飘起金色音符星点（0 越界）
  cycle(t, meta.duration, trio || echoAll ? 6 : 4, (o.seed | 0) + 3, (g) => g.range(0.8, 1.25), (age, life, R) => {
    const k = age / life;
    const x = R.range(-8, KOTO_END) + Math.sin(age * 6) * 2;
    const y = Math.max(-13, -5 - k * R.range(4, 7.2));
    const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
    if (a > 0.05) p.blend(Math.round(x), Math.round(y), R.chance(0.5) ? C[6] : C[4], a);
  });
}
