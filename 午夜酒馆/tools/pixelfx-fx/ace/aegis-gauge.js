// 王牌小队 · 克莱尔「霜晶壁垒槽」（ace/aegis-gauge）：
// 战斗左上角 112×34 专属挂件：横置的六段冰晶圣殿盾梁 + 右端迷你六角金镶塔盾徽记 + 下方盾击充能晶石：
//   - shieldFill (0..1)：随小队当前护盾量逐格点亮六角霜晶装甲片；
//   - armed (0|1)：按下主动技【盾击】蓄势待发时，整条盾梁与塔盾徽记呼吸迸发极光青芒并飘起冰尘；
//   - keepAll (0|1)：ⅢA「盾山（护盾不衰减）」或 ⅢB「盾转攻（盾击不碎盾）」时，外框化作永固圣殿金城垛；
//   - charges (0..2) / maxCharges (1..2)：底部菱形蓝宝晶石显示本场剩余【盾击】次数；
//   - flash (0..1)：盾击轰出或固盾触发时白金折射扫光。
import { fit, clamp, smooth, cycle, mix, hex, WHITE, TAU } from "../../core/index.js";
import { AEGIS_ICE, AEGIS_GOLD, NAVY_RIM, drawAegisShield } from "./_aegis.js";

export const meta = {
  name: "Ace aegis bastion gauge",
  desc: "UI gauge: an armored frost-crystal bastion bar with interlocking chevron plates, a miniature hexagonal tower shield crest at the tip, and shield-bash charge gems below.",
  tags: ["ui", "gauge", "shield", "ice", "aegis", "loop", "ace"],
  size: [112, 34],
  origin: [27, 15],
  duration: 2.4,
  loop: true,
  fps: 24,
  bg: "dark",
  options: {
    palette: AEGIS_ICE,
    gold: AEGIS_GOLD,
    shieldFill: 0.72,
    armed: 1,
    keepAll: 0,
    charges: 2,
    maxCharges: 2,
    doubleBreak: 1,
    flash: 0,
    seed: 9,
  },
};

const BAR_END = 68;

function drawGrip(p, C, G, keepAll, flash) {
  // 左端圣殿护手盾柄 x = -23..-3
  for (let x = -23; x <= -3; x++) {
    p.px(x, -3, NAVY_RIM);
    p.px(x, 3, NAVY_RIM);
    const band = x === -23 || x === -13 || x === -4;
    for (let y = -2; y <= 2; y++) {
      let c = band ? (y < 0 ? G[4] : G[2]) : (Math.abs(y) === 2 ? C[1] : y < 0 ? C[3] : C[2]);
      if (keepAll && Math.abs(y) === 2) c = G[3];
      if (flash > 0) c = mix(c, WHITE, flash * 0.75);
      p.px(x, y, c);
    }
  }
}

function drawArmorPlates(p, C, G, fill, armed, keepAll, breathe, flash) {
  // x = -2 .. BAR_END：6 片鱼鳞咬合的斜切霜晶装甲片
  const litX = -2 + (BAR_END + 2) * fill;
  for (let x = -2; x <= BAR_END; x++) {
    const segEdge = (x + 2) % 11 === 0;
    const yTop = -4, yBot = 4;
    p.px(x, yTop - 1, keepAll ? G[3] : NAVY_RIM);
    p.px(x, yBot + 1, keepAll ? G[2] : NAVY_RIM);

    for (let y = yTop; y <= yBot; y++) {
      // V 字装甲折棱：x 随 |y| 向右折进 2px
      const chevron = (x + Math.abs(y) + 44) % 11 === 0;
      const lit = x <= litX;
      let c;
      if (!lit) {
        c = chevron ? C[2] : y < 0 ? C[1] : C[0];
      } else {
        const k = (x + 2) / Math.max(1, litX + 2);
        if (chevron) {
          c = armed ? WHITE : G[4];
        } else if (y <= -2) {
          c = k > 0.8 ? WHITE : C[6];
        } else if (y <= 1) {
          c = mix(C[4], C[5], k * 0.7 + breathe * 0.3);
        } else {
          c = C[3];
        }
      }
      if (segEdge && Math.abs(y) === 4) c = G[3];
      if (flash > 0) c = mix(c, WHITE, flash * 0.85);
      p.px(x, y, c);
    }
  }
  if (fill > 0.05) {
    p.glow(litX, 0, 7 + breathe * 5, armed ? C[5] : C[4], 0.36 + breathe * 0.3);
  }
}

function drawChargeGem(p, cx, cy, lit, armed, C, G, breathe) {
  if (!lit) {
    p.px(cx, cy, hex("#192744"));
    p.px(cx - 1, cy, hex("#121c33"));
    p.px(cx + 1, cy, hex("#121c33"));
    p.px(cx, cy - 1, hex("#243860"));
    p.px(cx, cy + 1, hex("#121c33"));
    return;
  }
  const core = armed ? WHITE : C[6];
  const rim = armed ? C[5] : G[4];
  p.px(cx, cy, core);
  p.px(cx - 1, cy, C[4]);
  p.px(cx + 1, cy, C[4]);
  p.px(cx - 2, cy, rim);
  p.px(cx + 2, cy, rim);
  p.px(cx, cy - 1, core);
  p.px(cx, cy + 1, C[3]);
  p.px(cx, cy - 2, rim);
  p.glow(cx, cy, 5, C[4], 0.32 + breathe * 0.25);
}

export function draw(p, t, o) {
  const C = fit(o.palette, 8), G = fit(o.gold, 6);
  const fill = clamp(o.shieldFill ?? 0.5, 0, 1);
  const armed = o.armed ? 1 : 0;
  const keepAll = o.keepAll ? 1 : 0;
  const maxChg = Math.max(1, Math.min(3, o.maxCharges | 0));
  const chg = clamp(o.charges | 0, 0, maxChg);
  const flash = clamp(o.flash || 0);
  const breathe = armed ? 0.5 + 0.5 * Math.sin((t / meta.duration) * TAU * 3) : 0.25 + 0.25 * Math.sin((t / meta.duration) * TAU);

  drawGrip(p, C, G, keepAll, flash);
  drawArmorPlates(p, C, G, fill, armed, keepAll, breathe, flash);

  // 右端镶嵌一面立体六角塔盾盾徽（x=75, y=0）
  drawAegisShield(p, 75, 0, 7.0, 8.5, C, G, 1, {
    flash: Math.max(flash, armed ? breathe * 0.45 : 0),
    goldRim: keepAll ? 2 : 1,
    glowR: 8,
  });

  // 触发扫光
  if (flash > 0) {
    const sx = -20 + (1 - flash) * 102;
    for (let y = -7; y <= 7; y++) p.blend(sx - y * 0.3, y, WHITE, flash * 0.9);
    p.glow(sx, 0, 10, C[5], flash * 0.85);
  }

  // 下方盾击剩余次数蓝宝晶石 + 保留护盾铭牌点
  for (let i = 0; i < maxChg; i++) {
    drawChargeGem(p, 16 + i * 14, 13, i < chg, armed, C, G, breathe);
  }
  // 固盾率小金印（50% 常亮银蓝，100% 盾山常亮耀金）
  const keepCol = keepAll ? G[4] : C[5];
  for (let dx = -2; dx <= 2; dx++) p.px(50 + dx, 13, Math.abs(dx) === 2 ? G[2] : keepCol);
  p.px(50, 12, WHITE);

  // 盾击就绪时，盾梁上方升起晶莹霜星（严格收在 34px 高框内，0 越界）
  if (armed) {
    cycle(t, meta.duration, 6, (o.seed | 0) + 5, (g) => g.range(0.8, 1.25), (age, life, R) => {
      const k = age / life;
      const x = R.range(2, BAR_END + 6) + Math.sin(age * 6) * 1.5;
      const y = Math.max(-13, -5 - k * R.range(4, 7.5));
      const a = Math.min(1, k * 5) * (1 - smooth(0.55, 1, k));
      if (a > 0.05) {
        p.blend(Math.round(x), Math.round(y), R.chance(0.35) ? G[4] : C[6], a);
        if (k < 0.5) p.blend(Math.round(x), Math.round(y - 1), WHITE, a * 0.7);
      }
    });
  }
}
