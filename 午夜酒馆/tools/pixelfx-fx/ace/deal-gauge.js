// 王牌小队 · 莱拉「诡影牌扇槽」（ace/deal-gauge）：
// 战斗左上角 112×34 专属挂件：翡翠赌桌金轨蓄力槽 + 右端 3 张交叠展开的薄荷荧光王牌折扇：
//   - exileFill (0..1)：随本回合离场牌总攻蓄力充盈薄荷青流光；
//   - climax (0|1)：触发「洗牌高潮（抽牌堆换空）」时，整条牌轨与三张王牌扇迸发青金电芒并飞出幻影小牌；
//   - infinite (0|1)：ⅢA「千术（无限换牌）」点亮金色双环；encore (0|1)：ⅢB「满堂彩」点亮王牌金星；
//   - flash (0..1)：换牌挑牌或洗牌高潮爆发时扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { MINT_SPECTRAL, DEAL_GOLD, drawTarotCard } from "./_phantomdeal.js";

export const meta = {
  name: "Ace phantom dealer fan gauge",
  desc: "UI gauge: an emerald-and-brass card table rail charging with spectral mint energy, tipped by a three-card fanned tarot hand that blazes gold during Shuffle Climax.",
  tags: ["ui", "gauge", "cards", "discard", "lyra", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: MINT_SPECTRAL,
    gold: DEAL_GOLD,
    exileFill: 0.78,
    climax: 1,
    infinite: 0,
    encore: 1,
    flash: 0,
    seed: 73,
  },
};

const RAIL_END = 62;

export function draw(p, t, o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 5);
  const climax = o.climax ? 1 : 0;
  const fill = climax ? 1 : clamp(o.exileFill ?? 0.35, 0.16, 1);
  const flash = clamp(o.flash || 0);
  const ph = (t / meta.duration) * TAU;
  const breathe = 0.5 + 0.5 * Math.sin(ph * (climax ? 4 : 2));

  // 1) 左端黑曜黄铜牌靴握柄 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, C[0]);
    p.px(x, 2, C[0]);
    const stud = (x + 24) % 5 === 0;
    for (let y = -1; y <= 1; y++) {
      let c = stud ? G[3] : y < 0 ? C[2] : C[1];
      if (flash > 0) c = mix(c, WHITE, flash * 0.75);
      p.px(x, y, c);
    }
  }

  // 2) 牌桌荧光导轨 x = -2 .. RAIL_END
  const litX = -2 + (RAIL_END + 2) * fill;
  for (let x = -2; x <= RAIL_END; x++) {
    p.px(x, -4, C[0]);
    p.px(x, 4, C[0]);
    p.px(x, -3, climax ? G[3] : C[3]);
    p.px(x, 3, climax ? G[2] : C[2]);
    for (let y = -2; y <= 2; y++) {
      const suitNotch = (x + 4) % 10 === 0 && y === 0;
      let c;
      if (x <= litX) {
        const k = (x + 2) / Math.max(1, litX + 2);
        c = suitNotch ? WHITE : climax ? (y < 0 ? C[6] : mix(C[4], G[3], 0.45 + breathe * 0.3)) : mix(C[3], C[5], k * 0.8);
      } else {
        c = suitNotch ? C[2] : C[0];
      }
      if (flash > 0) c = mix(c, WHITE, flash * 0.82);
      p.px(x, y, c);
    }
  }
  if (fill > 0.05) p.glow(litX, 0, 6 + breathe * 4, climax ? G[3] : C[4], 0.34 + breathe * 0.25);

  // 3) 右端三张交叠展开的诡影秘牌折扇（x=72, y=0，严格收在 34px 框内）
  const spread = climax ? 0.42 + breathe * 0.08 : 0.30;
  drawTarotCard(p, 69, 0, 3.8, 6.2, -spread, 0, C, G, 0.92, false, flash);
  drawTarotCard(p, 76, 0, 3.8, 6.2, spread, 0, C, G, 0.92, Boolean(o.encore), flash);
  drawTarotCard(p, 72.5, -1, 4.2, 6.8, 0, climax ? Math.sin(ph) * 0.35 : 0, C, G, 1, Boolean(climax), flash);
  p.glow(73, 0, 8, climax ? G[3] : C[4], 0.32 + breathe * 0.25);

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 100;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.3, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 9, C[5], flash * 0.85);
  }

  // 4) 下方三枚花色菱形灯（换牌+2 · Ⅱ挑牌 · Ⅲ千术/满堂彩）
  const pips = [1, 1, (climax || o.infinite || o.encore) ? 2 : 0];
  [16, 32, 48].forEach((px, idx) => {
    const st = pips[idx];
    const col = st === 0 ? hex("#182c34") : st === 2 ? G[3] : C[4];
    p.px(px, 13, st > 0 ? WHITE : col);
    p.px(px - 1, 13, col);
    p.px(px + 1, 13, col);
    p.px(px, 12, col);
    p.px(px, 14, col);
  });

  if (climax) {
    cycle(t, meta.duration, 6, (o.seed | 0) + 17, (g) => g.range(0.75, 1.2), (age, life, R) => {
      const k = age / life;
      const x = R.range(0, RAIL_END + 8) + age * 8;
      const y = Math.max(-13, -5 - k * R.range(4, 7.2));
      const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
      if (a > 0.05) p.blend(Math.round(x), Math.round(y), R.chance(0.4) ? G[3] : C[5], a);
    });
  }
}
