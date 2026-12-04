// 王牌小队 · 薇洛「暗夜蔷薇炼金瓶槽」（ace/venom-gauge）：
// 战斗左上角 112×34 专属挂件：缠绕哥特紫黑荆棘的透明炼金毒液长管 + 右端暗夜紫毒蔷薇瓶塞：
//   - poisonFill (0..1)：随 Boss 当前剧毒层数充盈荧光翠绿毒液并翻涌气泡；
//   - armed (0|1)：按下主动技【催化】待发或本手催化中时，瓶内毒液沸腾闪烁紫绿炼金奇火；
//   - rootFloor (0|1)：Ⅱ阶「毒根（保底10层）」激活时，管底生出翠绿毒刺根须；
//   - temper (0|1)：ⅢB「淬炼（毒伤加全队攻）」激活时，管脊亮起淬毒紫金刃纹；
//   - flash (0..1)：催化启动或剧毒爆发时整支炼金管白翠扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { EMERALD_TOXIN, NIGHT_BRIAR, drawNightRose } from "./_venomrose.js";

export const meta = {
  name: "Ace venom rose alembic gauge",
  desc: "UI gauge: a horizontal glass alchemical vial wrapped in gothic purple briar thorns, bubbling with neon-emerald toxin and stoppered by a blooming Night-Rose.",
  tags: ["ui", "gauge", "poison", "rose", "willow", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: EMERALD_TOXIN,
    briar: NIGHT_BRIAR,
    poisonFill: 0.65,
    armed: 1,
    rootFloor: 1,
    temper: 0,
    flash: 0,
    seed: 61,
  },
};

const VIAL_END = 66;

export function draw(p, t, o) {
  const G = fit(o.palette, 8), V = fit(o.briar, 6);
  const fill = clamp(o.poisonFill ?? 0.5, 0.14, 1);
  const armed = o.armed ? 1 : 0;
  const rootFloor = o.rootFloor ? 1 : 0;
  const temper = o.temper ? 1 : 0;
  const flash = clamp(o.flash || 0);
  const ph = (t / meta.duration) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(ph * (armed ? 3 : 1.5));

  // 1) 左端紫黑荆棘金属底座 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, V[0]);
    p.px(x, 2, V[0]);
    const knot = (x + 24) % 5 === 0;
    for (let y = -1; y <= 1; y++) {
      let c = knot ? G[3] : y < 0 ? V[3] : V[1];
      if (flash > 0) c = mix(c, WHITE, flash * 0.75);
      p.px(x, y, c);
    }
    if (knot) p.px(x, -3, G[4]);
  }

  // 2) 炼金水晶玻璃管 x = -2 .. VIAL_END
  const litX = -2 + (VIAL_END + 2) * fill;
  for (let x = -2; x <= VIAL_END; x++) {
    p.px(x, -4, V[0]);
    p.px(x, 4, V[0]);
    p.px(x, -3, temper ? hex("#ffe082") : hex("#9ab8c8")); // 玻璃高光上壁
    p.px(x, 3, V[2]);

    for (let y = -2; y <= 2; y++) {
      let c;
      if (x <= litX) {
        const wave = Math.sin(x * 0.28 - ph * 3) * 0.5 + 0.5;
        c = y === -2 ? G[6] : armed && wave > 0.68 ? V[4] : y <= 0 ? G[4] : G[2];
        // 管内翻涌小气泡亮点
        if (((x * 7 + Math.floor(t * 10)) % 17 === 0) && Math.abs(y) <= 1) c = WHITE;
      } else {
        c = y === -2 ? hex("#2c3848") : V[0];
      }
      // 外部缠绕斜向紫黑荆棘藤纹
      if (((x + y * 2 + 40) % 14) === 0) c = V[1];
      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }
  }
  if (fill > 0.05) p.glow(litX, 0, 7 + breathe * 4, armed ? V[3] : G[3], 0.35 + breathe * 0.25);

  // 3) 右端绽放一朵哥特暗夜毒蔷薇花冠（x=74, y=0）
  drawNightRose(p, 74, 0, 6.2, ph * 0.5, G, V, 1, { flash: Math.max(flash, armed ? breathe * 0.35 : 0), glowR: 8 });

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 100;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.3, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 9, G[4], flash * 0.85);
  }

  // 4) 下方三枚炼金状态毒珠（开局剧毒 · Ⅱ阶毒根 · Ⅲ阶蔓延/淬炼）
  const states = [1, rootFloor ? 2 : 0, temper ? 3 : armed ? 2 : 1];
  [16, 33, 50].forEach((px, idx) => {
    const st = states[idx];
    const col = st === 0 ? hex("#231c30") : st === 3 ? hex("#ffe082") : st === 2 ? G[5] : V[3];
    p.px(px, 13, st > 0 ? WHITE : col);
    p.px(px - 1, 13, col);
    p.px(px + 1, 13, col);
    p.px(px, 12, col);
    if (st >= 2) p.glow(px, 12, 4, G[4], 0.3 + breathe * 0.2);
  });

  // 催化激活时上方飘起翠绿紫芒孢子（0 越界）
  if (armed) {
    cycle(t, meta.duration, 6, (o.seed | 0) + 13, (g) => g.range(0.8, 1.25), (age, life, R) => {
      const k = age / life;
      const x = R.range(0, VIAL_END + 6) + Math.sin(age * 6) * 2;
      const y = Math.max(-13, -5 - k * R.range(4, 7.2));
      const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
      if (a > 0.05) p.blend(Math.round(x), Math.round(y), R.chance(0.45) ? V[4] : G[4], a);
    });
  }
}
