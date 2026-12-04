// 王牌小队 · 维奥拉「鎏金国库槽」（ace/gilded-gauge）：
// 战斗左上角 112×34 专属挂件：丝绒红宝权杖账匣 + 6 枚叠放皇室金币 + 右端三尖红宝王冠徽记（0 越界）
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { SOVEREIGN_GOLD, VELVET_RUBY, BRONZE_DARK, drawRoyalCrown } from "./_gilded.js";

export const meta = {
  name: "Ace gilded coffer gauge",
  desc: "UI gauge: a royal crimson-velvet scepter coffer holding up to 6 gleaming sovereign gold coins, crowned with a ruby diadem at the tip.",
  tags: ["ui", "gauge", "gold", "crown", "viola", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: SOVEREIGN_GOLD,
    ruby: VELVET_RUBY,
    coins: 6,
    maxCoins: 6,
    armed: 1,
    canBreak: 1,
    inDebt: 0,
    compound: 0,
    flash: 0,
    seed: 19,
  },
};

const COFFER_END = 64;

export function draw(p, t, o) {
  const C = fit(o.palette, 8), V = fit(o.ruby, 6);
  const maxC = Math.max(1, Math.min(6, o.maxCoins | 0));
  const coins = clamp(o.coins | 0, 0, maxC);
  const armed = o.armed ? 1 : 0;
  const canBreak = o.canBreak ? 1 : 0;
  const inDebt = o.inDebt ? 1 : 0;
  const flash = clamp(o.flash || 0);
  const breathe = armed ? 0.5 + 0.5 * Math.sin((t / meta.duration) * TAU * 3) : 0.25 + 0.25 * Math.sin((t / meta.duration) * TAU);

  for (let x = -23; x <= -3; x++) {
    p.px(x, -2, BRONZE_DARK);
    p.px(x, 2, BRONZE_DARK);
    const ring = x === -22 || x === -13 || x === -4;
    for (let y = -1; y <= 1; y++) {
      let c = ring ? (y < 0 ? C[6] : C[4]) : (y < 0 ? V[3] : V[1]);
      if (flash > 0) c = mix(c, WHITE, flash * 0.75);
      p.px(x, y, c);
    }
  }
  p.disc(-23, 0, 2.0, V[3], 1);
  p.px(-23, -1, WHITE);

  for (let x = -2; x <= COFFER_END; x++) {
    const rimCol = inDebt ? V[3] : C[4];
    p.px(x, -5, BRONZE_DARK);
    p.px(x, -4, flash > 0.3 ? WHITE : rimCol);
    p.px(x, 4, flash > 0.3 ? WHITE : (inDebt ? V[2] : C[3]));
    p.px(x, 5, BRONZE_DARK);
    for (let y = -3; y <= 3; y++) {
      let bg = inDebt ? (y < 0 ? V[1] : V[0]) : (y < 0 ? hex("#2b141c") : hex("#180a10"));
      if (flash > 0) bg = mix(bg, WHITE, flash * 0.65);
      p.px(x, y, bg);
    }
  }

  for (let i = 0; i < maxC; i++) {
    const cx = 4 + i * 10;
    const lit = i < coins;
    const wave = armed && lit ? Math.sin((t / meta.duration) * TAU * 2 - i * 0.7) > 0.55 : false;
    for (let dy = -3; dy <= 3; dy++) {
      const hw = Math.abs(dy) === 3 ? 2 : 3;
      for (let dx = -hw; dx <= hw; dx++) {
        const edge = Math.abs(dx) === hw || Math.abs(dy) === 3;
        let col;
        if (!lit) col = edge ? hex("#2a1c12") : hex("#3b2718");
        else if (wave || flash > 0.4) col = edge ? C[5] : WHITE;
        else col = edge ? C[3] : (dx + dy < 0 ? C[6] : C[4]);
        p.px(cx + dx, dy, col);
      }
    }
    if (lit) {
      p.px(cx, 0, inDebt ? V[3] : C[7]);
      if (armed) p.glow(cx, 0, 5, inDebt ? V[3] : C[4], 0.25 + breathe * 0.22);
    }
  }

  if (canBreak) {
    for (let dx = 1; dx <= 4; dx++) {
      p.px(78 + dx, 0, dx >= 3 ? WHITE : C[5]);
      if (dx <= 2) { p.px(78 + dx, -1, C[3]); p.px(78 + dx, 1, BRONZE_DARK); }
    }
  }
  drawRoyalCrown(p, 72, 0, 6.2, 6.0, C, V, 1, Math.max(flash, armed ? breathe * 0.4 : 0));

  if (flash > 0) {
    const sx = -20 + (1 - flash) * 100;
    for (let y = -6; y <= 6; y++) p.blend(sx - y * 0.3, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 9, C[5], flash * 0.85);
  }

  const p1Col = coins > 0 ? C[5] : hex("#3d2b18");
  const p2Col = canBreak ? WHITE : hex("#3d2b18");
  const p3Col = inDebt ? V[4] : o.compound ? C[6] : hex("#3d2b18");
  for (const [px, col] of [[16, p1Col], [32, p2Col], [48, p3Col]]) {
    p.px(px, 13, col);
    p.px(px - 1, 13, col === hex("#3d2b18") ? col : C[4]);
    p.px(px + 1, 13, col === hex("#3d2b18") ? col : C[4]);
    p.px(px, 12, col);
  }

  if (armed) {
    cycle(t, meta.duration, 6, (o.seed | 0) + 7, (g) => g.range(0.75, 1.2), (age, life, R) => {
      const k = age / life;
      const x = R.range(2, COFFER_END + 6);
      const y = Math.max(-13, -5 - k * R.range(4, 7.2));
      const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
      if (a > 0.05) p.blend(Math.round(x), Math.round(y), inDebt && R.chance(0.4) ? V[4] : C[6], a);
    });
  }
}
