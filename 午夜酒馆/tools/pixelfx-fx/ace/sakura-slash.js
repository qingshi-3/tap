// 王牌小队 · 露西娅「剑舞连段」追斩：一道风线从左边掠到，绯红月牙刀光斩下（二斩交叉成十字，三斩再补一记横向居合），
// 斩中处炸开樱花纹和花瓣，绯红火花四溅，花瓣慢慢飘落。原点在斩中点（Boss 胸口），朝右。
// 刀光的月牙、点状残迹和削屑用 pixelfx 的 melee/_lib.js（改编自 Sprite Fusion 的 slash，MIT，Copyright (c) 2026 Hugo Duprez）。
import { Particles, Lights, P, Rng, fit, sparkle, flare, clamp, seg, smooth, ease, WHITE, TAU } from "../../core/index.js";
import { through, slash, slashEnd, shavings } from "../melee/_lib.js";
import { Petals, blossom, bline, CRIMSON, SAKURA, EMBER } from "./_sakura.js";

export const meta = {
  name: "Ace sakura slash",
  desc: "A wind line streaks in, a crimson crescent cuts down (level 2 crosses it, level 3 adds a level iai cut), a sakura sigil blooms at the hit and petals burst and drift down.",
  tags: ["melee", "slash", "sword", "sakura", "crimson", "one-shot", "ace"],
  size: [236, 160],
  origin: [118, 84],
  duration: 1.7,
  loop: false,
  fps: 30,
  bg: "ground",
  options: { palette: CRIMSON, petals: SAKURA, sparks: EMBER, level: 1, seed: 3 },
};

// 每一刀：斩下的时间、月牙参数
const CUTS = [
  { t: 0.04, x: 2, y: -2, th: 0.95, dir: 1, R: 46, span: 1.75, W: 11 },   // 一斩：左上 → 右下
  { t: 0.15, x: -2, y: 2, th: -0.95, dir: -1, R: 44, span: 1.7, W: 10 },  // 二斩：左下 → 右上，交叉
];
const IAI = 0.27; // 三斩：横向居合

export function create(o) {
  const C = fit(o.palette, 8), S = fit(o.petals, 5), Rg = new Rng(o.seed);
  const level = clamp(Math.round(o.level || 1), 1, 3);
  const ps = new Particles({ rng: Rg, ground: () => 70, sparks: o.sparks });
  const petals = new Petals(Rg, { gravity: 46, drag: 3.4, sway: 16, floor: 70 });
  const lights = new Lights();
  const cuts = CUTS.slice(0, Math.min(2, level)).map((c) =>
    ({ ...through(c.x, c.y, c.th, c.dir, c.R, c.span, 0.5), W: c.W + level, t0: c.t, sweep: 0.055, hold: 0.05, trail: 0.26, ramp: C, hot: 0.4, lens: true }));
  const hits = cuts.map((s) => ({ t: s.t0 + s.sweep * 0.7, done: false, s }));
  if (level >= 3) hits.push({ t: IAI + 0.03, done: false, iai: true });
  const last = hits[hits.length - 1].t;
  let t = 0;

  const burst = (n, spd, big) => {
    for (let i = 0; i < n; i++) {
      const a = Rg.range(0, TAU), sp = Rg.range(spd * 0.35, spd);
      petals.add(Rg.range(-4, 4), Rg.range(-4, 4), Math.cos(a) * sp * 1.15, Math.sin(a) * sp * 0.85 - Rg.range(10, 50), Rg.range(0.8, 1.35), big ? Rg.range(0.6, 1.25) : Rg.range(0.3, 0.9), Rg.range(0, 0.05));
    }
  };

  return {
    update(dt) {
      t += dt;
      for (const h of hits) {
        if (h.done || t < h.t) continue;
        h.done = true;
        const final = h.t === last;
        lights.add(0, 0, final ? 60 + level * 10 : 40, C[4], final ? 0.9 : 0.6, final ? 0.4 : 0.22);
        if (h.s) {
          const e = slashEnd(h.s), ang = Math.atan2(e.dy, e.dx);
          for (let i = 0; i < 9 + level * 2; i++) {
            const a = ang + Rg.range(-0.6, 0.6), sp = Rg.range(140, 380);
            ps.spawn(P.SPARK, e.x, e.y, Math.cos(a) * sp, Math.sin(a) * sp, Rg.range(0.12, 0.32));
          }
          shavings(ps, Rg, h.s, 12, [C[5], C[6], S[3]]);
        } else {
          // 居合：沿横线两头喷火花
          for (let i = 0; i < 18; i++) {
            const side = i % 2 ? 1 : -1, sp = Rg.range(180, 420);
            ps.spawn(P.SPARK, side * Rg.range(10, 60), Rg.range(-1, 1), side * sp, Rg.range(-80, 40), Rg.range(0.12, 0.3));
          }
        }
        burst(final ? 14 + level * 7 : 7, final ? 150 + level * 25 : 110, final);
        for (let i = 0; i < (final ? 10 : 4); i++) {
          const a = Rg.range(0, TAU), sp = Rg.range(40, 120);
          ps.spawn(P.MOTE, 0, 0, Math.cos(a) * sp, Math.sin(a) * sp - 20, Rg.range(0.3, 0.6), Rg.pick([C[5], C[6], S[3]]), 0.6);
        }
      }
      ps.update(dt);
      petals.update(dt);
      lights.update(dt);
    },
    drawBack(p) {
      // 斩中瞬间身后一团绯红光
      const k = 1 - smooth(last, last + 0.5, t);
      if (t > hits[0].t) p.glow(0, 0, 56 + level * 8, C[3], 0.35 * k);
    },
    draw(p) {
      // 风线：从左边掠来，白头、绯红尾
      const w = seg(t, 0, 0.06), wf = 1 - smooth(0.06, 0.2, t);
      if (wf > 0) {
        const hx = -100 + 100 * ease.outCubic(w), tx = Math.max(-100, hx - 70 * (0.4 + w));
        bline(p, tx, -1, hx, -1, (u) => (u > 0.85 ? WHITE : u > 0.5 ? C[6] : C[4]), (u) => wf * (0.25 + 0.75 * u));
        bline(p, Math.max(-100, tx + 20), 3, hx - 8, 3, C[4], (u) => wf * 0.6 * u);
        bline(p, Math.max(-100, tx + 10), -6, hx - 14, -6, C[5], (u) => wf * 0.45 * u);
        p.glowLine && p.glowLine(tx, -1, hx, -1, 6, C[4], 0.3 * wf);
      }

      for (const s of cuts) slash(p, s, t);

      // 三斩：横向居合，先是 2 帧白线，再变成绯红细缝慢慢合上
      if (level >= 3 && t >= IAI) {
        const u = t - IAI, open = ease.outExpo(clamp(u / 0.05)), fade = 1 - smooth(0.12, 0.45, u);
        const L = 92 * open;
        if (fade > 0) {
          if (u < 0.07) {
            p.beam(-L, 0, L, 0, 1.6, WHITE, 1);
            p.glowLine && p.glowLine(-L, 0, L, 0, 14, C[5], 0.8);
          } else {
            bline(p, -L, 0, L, 0, (v) => (Math.abs(v - 0.5) < 0.2 ? C[6] : C[4]), (v) => fade * (1 - Math.pow(Math.abs(v - 0.5) * 2, 3)));
            bline(p, -L * 0.8, -1, L * 0.8, -1, C[5], (v) => fade * 0.5 * (1 - Math.abs(v - 0.5) * 2));
            p.glowLine && p.glowLine(-L, 0, L, 0, 8, C[4], 0.35 * fade);
          }
        }
        if (u < 0.2) flare(p, 0, 0, 30 * (1 - u / 0.2), 0.9 * (1 - u / 0.2), [C[4], C[5], C[6], WHITE]);
      }

      // 斩中的樱花纹：每一刀都开一朵，最后一刀最大，慢慢转、淡出
      for (const h of hits) {
        const u = t - h.t;
        if (u < 0 || u > 0.6) continue;
        const final = h.t === last, R0 = final ? 16 + level * 6 : 11;
        const r = R0 * (ease.outBack(clamp(u / 0.16)) + u * 0.4), k = 1 - smooth(0.12, 0.5, u);
        blossom(p, 0, 0, r, -0.3 + u * 1.2 + (h.iai ? 0.6 : 0), u < 0.05 ? WHITE : u < 0.2 ? C[6] : C[5], k, S[2], 0.22 * k);
        if (final && u < 0.2) blossom(p, 0, 0, r * 0.55, 0.3 - u * 2, C[5], k * 0.8);
        p.glow(0, 0, r + 10, S[2], 0.25 * k);
      }

      // 白色闪点
      const g = t - hits[0].t;
      if (g > 0 && g < 0.18) sparkle(p, 0, 0, 12 * ease.outBack(Math.min(1, g / 0.04)) * (1 - g / 0.18), WHITE, C[5], 0.7);

      petals.draw(p, S);
      ps.draw(p);
      lights.draw(p);
    },
  };
}
