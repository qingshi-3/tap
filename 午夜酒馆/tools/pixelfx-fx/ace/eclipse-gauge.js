// 王牌小队 · 琳恩「孤狼日蚀槽」（ace/eclipse-gauge）：
// 战斗左上角 112×34 专属挂件：黑曜石狼牙猎刃 + 右端全日蚀钻石环徽记 + 下方 3 枚出战位月相/日蚀灯：
//   - emptySlots (0..2)：当前空出的出战位数量（每空 1 位，对应槽位化作燃烧的全日蚀火环，刀身灌注熔金日冕）；
//   - branch (0=初始, 1=孤狼/独行路线, 2=狼群/头狼路线)：孤狼路线呈现孤高白炽钻石环，狼群路线亮起双狼牙共鸣纹；
//   - soloTriple (0|1)：ⅢA「独行（空 2 位连斩 3 次）」激活时，三枚日蚀灯全部燃起耀金日冕！
//   - flash (0..1)：琳恩每次登桥补位扑杀时整把黑曜猎刃闪耀日冕扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { SOLAR_FLARE, VOID_CORE, drawSolarEclipse } from "./_eclipse.js";

export const meta = {
  name: "Ace lone eclipse gauge",
  desc: "UI gauge: a jagged obsidian wolf-fang blade infused with solar-corona fire per empty squad slot, tipped with a diamond-ring total eclipse emblem.",
  tags: ["ui", "gauge", "eclipse", "wolf", "lynn", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: SOLAR_FLARE,
    emptySlots: 2,
    branch: 1,
    soloTriple: 1,
    flash: 0,
    seed: 37,
  },
};

const BLADE_TIP = 66;

export function draw(p, t, o) {
  const C = fit(o.palette, 8);
  const empty = clamp(o.emptySlots | 0, 0, 3);
  const branch = o.branch | 0; // 0 | 1 | 2
  const soloTriple = o.soloTriple && empty >= 2 ? 1 : 0;
  const flash = clamp(o.flash || 0);
  const fill = soloTriple ? 1 : clamp(empty / 2, 0.18, 1);
  const active = empty > 0;
  const breathe = active ? 0.5 + 0.5 * Math.sin((t / meta.duration) * TAU * (soloTriple ? 4 : 2)) : 0;

  // 1) 左端黑曜缠皮猎刀柄 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, VOID_CORE);
    p.px(x, 2, VOID_CORE);
    const wrap = (x + 24) % 4 === 0;
    for (let y = -1; y <= 1; y++) {
      let c = wrap ? C[5] : y < 0 ? C[2] : C[1];
      if (flash > 0) c = mix(c, WHITE, flash * 0.75);
      p.px(x, y, c);
    }
  }
  // 狼牙护手 x = -2..0
  for (let y = -4; y <= 4; y++) {
    p.px(-2, y, Math.abs(y) >= 3 ? C[5] : C[4]);
    p.px(-1, y, Math.abs(y) === 4 ? WHITE : VOID_CORE);
  }

  // 2) 黑曜锯齿猎刃刀身 x = 0 .. BLADE_TIP（带背部两枚倒刺狼牙齿口）
  const litX = BLADE_TIP * fill;
  for (let x = 0; x <= BLADE_TIP; x++) {
    const u = x / BLADE_TIP;
    const fangNotch = (x > 16 && x < 21) || (x > 36 && x < 41);
    const yTop = fangNotch ? -2 : u > 0.82 ? Math.round(-3 + (u - 0.82) * 14) : -3;
    const yBot = u > 0.78 ? Math.round(3 - (u - 0.78) * 12) : 3;
    if (yBot < yTop) continue;

    p.px(x, yTop - 1, x <= litX ? C[4] : C[2]);
    p.px(x, yBot + 1, x <= litX ? (yBot >= 2 ? C[6] : WHITE) : C[3]);

    for (let y = yTop; y <= yBot; y++) {
      // 刀腹内部保持深邃黑日蚀核，刀刃下沿燃烧日冕金焰！
      const isEdge = y === yBot;
      let c = isEdge ? (x <= litX ? C[6] : C[3]) : VOID_CORE;
      if (x <= litX && y === yBot - 1) c = mix(C[4], C[5], u * 0.7 + breathe * 0.3);
      if (branch === 2 && x % 8 === 0 && y === 0) c = C[5]; // 狼群路线战纹
      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }
  }

  // 3) 右端镶嵌全日蚀钻石环徽记（x=76, y=0）
  drawSolarEclipse(p, 76, 0, soloTriple ? 5.8 : 5.2, (t / meta.duration) * TAU, C, 1, {
    flash: Math.max(flash, active ? breathe * 0.35 : 0),
    diamondAng: -0.7 + Math.sin((t / meta.duration) * TAU) * 0.25,
    glowR: 8,
  });

  // 扫光
  if (flash > 0) {
    const sx = -20 + (1 - flash) * 104;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.3, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 10, C[5], flash * 0.85);
  }

  // 4) 底部 3 枚出战位日蚀相：空位化作亮金黑心小日蚀，非空位为暗月牙
  const litPips = soloTriple ? 3 : empty;
  for (let i = 0; i < 3; i++) {
    const px = 16 + i * 15, py = 13;
    if (i < litPips) {
      p.disc(px, py, 2.4, C[5], 1);
      p.px(px, py, VOID_CORE);
      p.px(px + 2, py - 1, WHITE);
      p.glow(px, py, 5, C[4], 0.32 + breathe * 0.25);
    } else {
      p.px(px - 1, py, hex("#3d251e"));
      p.px(px, py - 1, hex("#3d251e"));
      p.px(px, py + 1, hex("#3d251e"));
    }
  }

  // 日冕火星飘散（严格限制高度，0 越界）
  if (active) {
    cycle(t, meta.duration, soloTriple ? 7 : 4, (o.seed | 0) + 9, (g) => g.range(0.75, 1.2), (age, life, R) => {
      const k = age / life;
      const x = R.range(6, 78) + age * 8;
      const y = Math.max(-13, -4 - k * R.range(4, 7.5));
      const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
      if (a > 0.05) p.blend(Math.round(x), Math.round(y), R.chance(0.4) ? C[6] : C[4], a);
    });
  }
}
