// 七档飞刀齐射。分组只控制画面与音效，战斗引擎的事件保持原序、原数值。
(() => {
  'use strict';
  const MT = (window.MT = window.MT || {});
  function surface(w, h) {
    const el = document.createElement('canvas');
    el.width = w;
    el.height = h;
    let ctx = el.getContext('2d');
    ctx.imageSmoothingEnabled = false;
    return ctx;
  }
  const clamp = (x) => Math.min(1, Math.max(0, x)),
    ease = (x) => 1 - (1 - clamp(x)) ** 3,
    pi = Math.PI,
    cos = Math.cos,
    sin = Math.sin,
    hash = (i) => {
      const e = Math.sin(i * 594.7 + 3.12) * 5345.11;
      return e - Math.floor(e);
    };
  const aqua = ['#0b1541', '#163f9b', '#007ad9', '#13cafd', '#55faff', '#b5ffff', '#ffffff'],
    amber = ['#391236', '#9d3415', '#f76a18', '#ffac19', '#ffe567', '#fff7bf', '#ffffff'],
    rose = ['#210938', '#5d1551', '#bd144c', '#ff3556', '#ff875e', '#ffdc8a', '#ffffff'];
  const white = '#fffae9',
    gold = '#ffda80',
    cyan = '#86f2ff';
  const rect = (x, y, w, h, col, ctx) => {
    ctx.fillStyle = col;
    ctx.fillRect(Math.round(x), Math.round(y), Math.round(w), Math.round(h));
  };
  // Local pixel sprite. The pommel, swept guard, bright ridge and fuller remain legible at either scale.
  function weapon(C, large) {
    const g = surface(108, 38);
    g.translate(39, 19);
    const R = (x, y, w, h, col) => rect(x, y, w, h, col, g);
    const A = C === amber ? aqua : amber;
    R(-36, -3, 31, 7, '#11132f');
    R(-33, -2, 27, 5, '#62363a');
    R(-33, -2, 27, 2, '#d57d33');
    for (let i = -31; i < -7; i += 5) {
      R(i, -2, 2, 5, '#2d233b');
      R(i + 1, -2, 2, 2, amber[4]);
    }
    function gem(x, w, colors) {
      for (let i = -w; i <= w; i++) {
        let h = w - Math.abs(i);
        R(x + i, -h, 1, h * 2 + 1, colors[4]);
        if (h > 1) R(x + i, 1 - h, 1, h * 2 - 1, colors[2]);
        if (h > 3) R(x + i, 3 - h, 1, h * 2 - 5, colors[5]);
      }
    }
    gem(-33, 5, amber);
    for (let i = 0; i < 64; i++) {
      let h = Math.round(i < 9 ? 5 + i * 0.57 : (10 * (64 - i)) / 55);
      R(i, -h - 1, 1, h * 2 + 3, C[2]);
      R(i, -h, 1, h + 1, C[5]);
      R(i, 0, 1, h + 1, C[3]);
      R(i, -h, 1, 2, '#ffffff');
      R(i, h, 1, 1, C[5]);
      if (h > 3) {
        R(i, -h + 2, 1, h - 2, C[4]);
        R(i, 1, 1, h - 2, C[2]);
      }
      if (h > 1) R(i, -1, 1, 2, white);
      if (large && i > 6 && i < 42 && h > 4) {
        R(i, 1, 1, Math.max(1, Math.floor((42 - i) / 10)), C[1]);
        if (i < 22) R(i, -3, 1, 1, C[3]);
      }
    }
    for (let j = -16; j <= 16; j++) {
      const d = Math.abs(j),
        x = Math.round(-8 + 12 * (d / 16) ** 2),
        w = Math.round(10 - d * 0.48);
      R(x - 1, j, w + 2, 1, '#4e2724');
      R(x, j, w, 1, d > 10 ? amber[4] : amber[2]);
      R(x + w - 2, j, 2, 1, amber[5]);
      if (d < 12) R(x + 1, j, 2, 1, amber[4]);
    }
    gem(-2, 8, amber);
    gem(-2, 5, A);
    if (large) for (let j = 0; j < 3; j++) gem(8 + j * 7, 3 - j, C === amber ? aqua : amber);
    return g.canvas;
  }

  let weapons, gainBlade;
  const gainSprite = () => gainBlade ||= weapon(aqua, false);
  const ringCache = new Map();
  function plan(n) {
    const grade = [3, 9, 24, 49, 99, 299, Infinity].findIndex((q) => n <= q);
    const lead = [0, 0, 0.07, 0.13, 0.18, 0.25, 0.25][grade];
    const T = [0.35, 0.68, 0.8, 1, 1.15, 1.4, 1.5][grade];
    const flight = [0.17, 0.16, 0.22, 0.25, 0.25, 0.245, 0.245][grade],
      num = [n, Math.min(7, n), 5, 6, 7, 8, 9][grade];
    const principal = grade >= 5;
    const finalAt = n === 1 ? 0.17 : T - (principal ? 0.25 : 0);
    let sum = 0;
    const swings = [];
    const finaleCount = principal ? Math.round(n * 0.2) : 0;
    for (let i = 0; i < num; i++) {
      let u = i / (num - 1 || 1),
        land = lead + flight + (finalAt - lead - flight) * (1 - (1 - u) ** 1.4);
      let end = Math.max(sum + 1, Math.round((n - finaleCount) * ((i + 1) / num) ** (grade > 1 ? 1.36 : 1.12)));
      let k = end - sum;
      sum = end;
      swings.push({ i, at: land - flight, land, k, count: Math.min(k, grade >= 5 ? 13 : 12), flight });
    }
    if (principal)
      swings.push({ i: num, at: T - 0.182, land: T, flight: 0.182, k: finaleCount, count: 1, finish: true });

    return { N: n, grade, swings, principal, finalAt, T: n === 1 ? finalAt : T };
  }
  // 音效按波发声。战斗倍速只改变拍点和音尾，由原有音频总线限流。
  function sound(stage, grade, kind, i = 0, k = 1, magnitude = 0, isFinalWave = false) {
    const s = MT.audio;
    if (!s) return;
    const fast = stage.speed > 1,
      tail = fast ? 0.68 : 1;
    const tone = (f, d, type, g, delay = 0, end, opts) => s.tone?.(f, d * tail, type, g, delay * tail, end, opts);
    const noise = (d, g, f, delay = 0, opts) => s.noise?.(d * tail, g, f, delay * tail, opts);
    const classic = s.impactMode === 'classic';
    const heat = stage.scoring?.heatLevel || 0;
    if (kind === 'charge') {
      tone(220, 0.27, 'sine', 0.088, 0, 880, { attack: 0.115 });
      tone(330, 0.29, 'triangle', 0.058, 0.013, 1320, { attack: 0.128 });
      noise(0.3, 0.14, 500, 0, { attack: 0.16, kind: 'pink', endFreq: 4300 });
      if (grade >= 5) tone(82, 0.34, 'triangle', 0.105, 0, 167, { attack: 0.17 });
    } else if (kind === 'throw') {
      if (classic) s.playDaggerThrow?.(Math.min(i, 6));
      else s.playDaggerThrow?.(Math.min(i, 6), { speed: stage.speed, isFinal: isFinalWave });
      if (k > 2) s.playDashWhoosh?.(i);
      if (k > 6 && !fast) noise(0.16, 0.11, 1950, 0.014, { kind: 'pink', endFreq: 4000, attack: 0.02 });
    } else if (kind === 'rush') {
      s.playDashWhoosh?.(6);
      tone(105, 0.21, 'triangle', 0.13, 0, 480, { attack: 0.125 });
      noise(0.21, 0.26, 420, 0, { attack: 0.142, endFreq: 3400, Q: 0.84 });
      tone(392, 0.21, 'sine', 0.075, 0.014, 1480, { attack: 0.14 });
    } else if (kind === 'hit') {
      if (classic) {
        s.playDaggerHit?.(Math.min(7, i));
        if (k >= 4) s.playBattleHit?.({ speed: stage.speed, step: i + 1, isHeavy: k > 12, heatLevel: 1 });
        return;
      }
      s.playDaggerHit?.(Math.min(7, i), { magnitude, speed: stage.speed, isFinal: false, heatLevel: heat });
      if (k >= 4) s.playBattleHit?.({ knife: true, speed: stage.speed, step: i + 1, isHeavy: k > 12, heatLevel: Math.max(1, heat), magnitude });
    } else {
      if (grade < 2) {
        if (classic) s.playDaggerHit?.(i);
        else s.playDaggerHit?.(i, { magnitude, speed: stage.speed, isFinal: true, heatLevel: heat });
      }
      if (grade >= 1) {
        const contact = { speed: stage.speed, step: i + 1, isHeavy: true };
        s.playBattleHit?.(classic ? {
          ...contact, isMega: grade >= 3, heatLevel: Math.min(4, grade), magnitude: Math.max(0, grade - 2)
        } : {
          ...contact, knife: true, isMega: grade >= 3 || magnitude >= 3,
          heatLevel: Math.min(4, Math.max(grade, heat)), magnitude
        });
      }
      if (grade >= 4) {
        tone(126, 0.56, 'sine', 0.23, 0.016, 31, { attack: 0.013 });
        noise(0.49, 0.26, 1200, 0.018, { kind: 'brown', filterType: 'lowpass', endFreq: 146 });
        noise(0.35, 0.14, 5500, 0.009, { kind: 'white', endFreq: 700 });
        if (classic) {
          tone(784, 0.49, 'triangle', 0.082, 0.025, 774);
          tone(1175, 0.43, 'sine', 0.077, 0.031, 1168);
        }
      }
      if (grade >= 5) {
        tone(58, 0.58, 'triangle', 0.12, 0.054, 35, { attack: 0.03 });
        noise(0.5, 0.11, 3800, 0.05, { kind: 'pink', endFreq: 550 });
        if (classic) {
          for (let j = 0; j < 5; j++) tone([1760, 1568, 1175, 880, 784][j], 0.21, 'sine', 0.023, 0.115 + j * 0.032);
        }
      }
    }
  }
  // 复用半分辨率像素层。小刀和法阵按画法缓存，数量只和画面档位有关。
  function artwork(stage, state) {
    const { N, T, grade, principal, finalAt, swings } = state;
    const lite = stage.renderScale < 1;
    const p = (stage.knifeLayer ||= surface(640, 260));
    weapons ||= [aqua, amber, rose].map((col) => [col === aqua ? gainSprite() : weapon(col, false), weapon(col, true)]);
    let t = 0,
      c;
    const fxs = [];
    const txt = (s, x, y, size, color, align = 'left', outline = false) => {
      c.textAlign = align;
      c.textBaseline = 'middle';
      c.font = size + 'px FusionPixel,monospace';
      if (outline) {
        c.lineJoin = 'round';
        c.strokeStyle = '#130d1e';
        c.lineWidth = 7;
        c.strokeText(s, x, y + 3);
        c.strokeText(s, x, y);
      }
      c.fillStyle = color;
      c.fillText(s, x, y);
    };
    const glow = (x, y, r, color, amp) => {
      p.save();
      p.globalCompositeOperation = 'lighter';
      p.globalAlpha *= clamp(amp);
      const g = p.createRadialGradient(x, y, 0, x, y, r);
      g.addColorStop(0, color);
      g.addColorStop(0.38, color + '55');
      g.addColorStop(1, color + '00');
      p.fillStyle = g;
      p.fillRect(x - r, y - r, 2 * r, 2 * r);
      p.restore();
    };
    const line = (x, y, xx, yy, col, w = 1, target = p) => {
      let steps = Math.max(1, Math.ceil(Math.max(Math.abs(xx - x), Math.abs(yy - y))));
      target.fillStyle = col;
      for (let i = 0; i <= steps; i++)
        target.fillRect(Math.round(x + ((xx - x) * i) / steps), Math.round(y + ((yy - y) * i) / steps), w, w);
    };
    function star(x, y, r, col, target = p) {
      if (r < 1) return;
      rect(x - r, y, 2 * r + 1, 1, col, target);
      rect(x, y - r, 1, 2 * r + 1, col, target);
      if (r > 3) rect(x - 1, y - 1, 3, 3, white, target);
    }
    function dagger(x, y, angle, len, col, alpha, tail, superBlade = false) {
      const C = [aqua, amber, rose][col];
      p.save();
      p.globalAlpha = clamp(alpha);
      p.translate(Math.round(x), Math.round(y));
      p.rotate(angle);
      if (tail > 0) {
        p.save();
        p.globalCompositeOperation = 'lighter';
        let h = len * (superBlade ? 0.1 : 0.077);
        const end = tail + len * 0.4;
        let g = p.createLinearGradient(-end, 0, 0, 0);
        g.addColorStop(0, C[1] + '00');
        g.addColorStop(0.52, C[2] + 'a0');
        g.addColorStop(1, C[4]);
        p.fillStyle = g;
        p.beginPath();
        p.moveTo(-end, 0);
        p.lineTo(-len * 0.17, -h);
        p.lineTo(len * 0.3, 0);
        p.lineTo(-len * 0.17, h);
        p.fill();
        for (let j = -1; j <= 1; j++) {
          p.globalAlpha = alpha * (j ? 0.62 : 0.93);
          rect(
            -end * (j ? 0.78 : 0.92),
            j * h * 0.55,
            end * (j ? 0.78 : 0.92),
            Math.max(1, h * 0.14),
            j ? C[3] : C[5],
            p
          );
        }
        p.restore();
      }
      glow(0, 0, len * (superBlade ? 0.68 : 0.6), C[2], superBlade ? 0.65 : 0.48);
      p.drawImage(weapons[col][+superBlade], -len * 0.51, (-len * 19) / 108, len, (len * 38) / 108);
      if (superBlade) {
        star(-len * 0.17, 0, Math.round(len * 0.09), white);
        glow(-len * 0.17, 0, len * 0.22, C[4], 0.66);
        star(len * 0.44, 0, 7, white);
      }
      p.restore();
    }

    // 按时间激活实例，尾帧到期即释放。重复绘制同一帧时直接复用像素缓冲。
    function fx(key, at, x, y, scale, duration, palette, opacity = 1, back = false) {
      fxs.push({ key, at, x, y, scale, duration, palette, opacity, back, seed: 55 + fxs.length, prev: -1 });
    }
    function drawFx(back) {
      const V = MT.vfx;
      if (!V?.createInstance) return;
      for (const f of fxs) {
        const u = (t - f.at) / f.duration;
        if (f.back !== back || u < 0) continue;
        if (u >= 1) {
          f.ins = null;
          continue;
        }
        if (!f.ins) {
          f.ins = V.createInstance(f.key, f.x, f.y, {
            xOff: 0,
            yOff: 0,
            seed: f.seed,
            light: 1,
            palette: f.palette,
            alpha: f.opacity
          });
          if (!f.ins) continue;
          f.ins.pxScale = f.scale;
        }
        const ins = f.ins;
        let v = u * ins.duration * ins.speedMult;
        if (back) {
          v = Math.min(v, 1.32);
          ins.alpha = 0.96 * clamp((0.94 - u) / 0.57);
        }
        if (f.prev < 0 || v - f.prev >= (1 / ((lite ? 22 : 32) * f.duration)) * (ins.duration * ins.speedMult)) {
          ins.fx.update(Math.max(0, v - Math.max(0, f.prev)));
          f.prev = v;
          V.draw(c, ins);
        } else {
          c.save();
          c.globalAlpha *= ins.alpha;
          c.drawImage(
            ins.off,
            Math.round(ins.x - ins.ox * f.scale),
            Math.round(ins.y - ins.oy * f.scale),
            Math.round(ins.w * f.scale),
            Math.round(ins.h * f.scale)
          );
          c.restore();
        }
      }
    }
    if (grade >= 3)
      fx(
        'pfx_magic_circle',
        0,
        401,
        410,
        grade > 4 ? 2.65 : 2.05,
        grade > 4 ? 0.96 : 0.72,
        grade >= 5 ? amber : aqua,
        0.85,
        true
      );
    for (const w of swings) {
      if (w.land === T || w.finish) continue;
      if ((!lite && grade < 2) || w.i % 2 === 0)
        fx('pfx_hit_spark', w.land, 931, 335 + 18 * 1.7, 1.7, 0.245, w.i % 2 ? amber : aqua, 0.98);
    }
    if (grade >= 2)
      fx(
        'pfx_dagger_flurry',
        swings[0].land - 0.015,
        932 - 35 * 2.65,
        332 + 26 * 2.65,
        2.65,
        finalAt - swings[0].land + 0.19,
        aqua,
        1
      );
    if (grade >= 4 && !lite)
      fx(
        'pfx_dagger_flurry',
        swings[2].land,
        931 - 35 * 3.2,
        330 + 26 * 3.2,
        3.2,
        finalAt - swings[2].land + 0.16,
        grade === 6 ? rose : amber,
        0.9
      );
    if (grade <= 2) fx('pfx_crit_hit', T, 935, 331 + 26 * 2.2, 2.2, 0.36, grade === 0 ? aqua : amber);
    if (grade >= 3 && grade < 5)
      fx('pfx_mana_burst', T - 0.07, 935, 328 + 28 * 2.85, 2.85, 0.56, grade === 4 ? amber : aqua);
    if (principal) {
      fx('pfx_thrust', T - 0.046, 935 - 46 * 3, 329 + 22 * 3, 3, 0.36, amber);
      fx('pfx_plasma_death', T, 940, 325, grade === 6 ? 3.12 : 2.57, 0.64, grade === 6 ? rose : aqua, 0.96);
      fx('pfx_royal_crit', T + 0.016, 936, 327 + 26 * 3.35, 3.35, 0.49, amber, 0.96);
    }
    // The orbit and launch points are presentation only. Damage is always read from the original strike list.
    function makeRing(r, C) {
      const bitmap = surface(232, 232);
      bitmap.translate(116, 116);

      for (let j = 0; j < 3; j++) {
        const R = r - [0, 5, 13][j];
        for (let i = 0; i < 160; i++) {
          let a = (i * pi) / 80,
            b = a + pi / 80;
          if (j === 1 && i % 20 < 7) continue;
          if (j === 2 && i % 10 > 1) continue;
          line(R * cos(a), R * sin(a), R * cos(b), R * sin(b), C[j ? 3 : 4], 1, bitmap);
        }
      }
      for (let i = 0; i < 12; i++) {
        let a = (i * pi) / 6;
        const xy = (a, d) => [d * cos(a), d * sin(a)];
        let A = xy(a, r + 5),
          B = xy(a - 0.064, r - 4),
          D = xy(a + 0.064, r - 4),
          E = xy(a, r - 14);
        for (let [s, e] of [
          [A, B],
          [A, D],
          [B, E],
          [D, E]
        ])
          line(...s, ...e, C[5], 1, bitmap);
        if (i % 3 === 0) star(...A, 6, white, bitmap);
        if (i % 2 === 0) {
          let d = xy(a + (pi * 2) / 3, r - 14);
          line(...E, ...d, C[2] + 'a8', 1, bitmap);
        }
      }

      return bitmap.canvas;
    }
    function orbit(x, y, r, col, open, spin) {
      if (open <= 0) return;
      // 三种法阵各栅格化一次，旋转时保持最近邻采样。
      const radius = col === aqua ? 63 : col === amber ? 94 : 102;
      if (!ringCache.has(radius)) ringCache.set(radius, makeRing(radius, col));
      p.save();
      p.translate(x, y);
      p.scale(r / radius, (0.89 * r) / radius);
      p.rotate(spin);
      p.globalAlpha = clamp(open);
      p.drawImage(ringCache.get(radius), -116, -116);
      p.restore();
    }
    function formation() {
      if (grade < 3 || t < 0 || t > finalAt + 0.12) return;
      let open = ease(t / 0.19) * clamp((finalAt + 0.08 - t) / 0.29),
        r = (grade === 3 ? 63 : 94) * (0.78 + open * 0.22),
        center = grade === 3 ? 150 : 129;
      if (grade !== 4) orbit(201, center, r, principal ? amber : aqua, open * 0.9, t * 0.9);
      if (grade === 6) orbit(471, 147, 102, rose, open * 0.93, -t * 1.1);
      if (principal) {
        p.save();
        p.globalAlpha = open;
        for (let i = 0; i < 75; i++) {
          let a = i * 2.4 + 1.5 * t,
            d = 30 + ((hash(i) * 120 + 65 * t) % 120),
            q = 201 + cos(a) * d,
            r = center + sin(a) * d * 0.78;
          if (i % 8 === 0) star(q, r, 2 + sin(t * 20 + i) * 2, gold);
          else rect(q, r, 1, 2, i % 2 ? cyan : gold, p);
        }
        p.restore();
      }
    }
    function projectile(w, j) {
      const count = lite ? Math.min(8, w.count) : w.count,
        i = w.i,
        v = clamp((t - w.at) / w.flight);
      const z = ((j + 0.5) / count) * 2 - 1,
        seed = hash(i * 77 + j + 12),
        sign = i % 2 ? -1 : 1;
      const openTime = [0, 0, 0.13, 0.21, 0.21, 0.37, 0.37][grade];
      let birth = Math.max(0, w.at - openTime) + (principal ? 0.035 : 0) * Math.abs(z);
      if (t < birth || t >= w.land) return;
      let open = ease((t - birth) / Math.max(0.02, Math.min(0.115, w.at - birth)));
      if (t >= w.at) open = 1;
      const u = 0.43 * v + 0.57 * v * v;
      let sx = 223,
        sy = 160 - 13 * sign,
        ex = 462 + seed * 11,
        ey = 164 + z * 15 + (seed - 0.5) * 12,
        arc = 15 + sign * 8,
        len = 37,
        col = 0,
        trail = 64;
      if (grade === 1) {
        sx += 8 * i;
        sy = 137 + sign * 32 + z * 18;
        arc = sign * 18;
        len = 34;
      }
      if (grade === 2) {
        sx = 214 + 19 * (1 - z * z) + 12 * i;
        sy = 129 + z * 77;
        arc = 21 - z * 33;
        len = 34;
        col = i === 4 ? 1 : 0;
      }
      if (grade === 3) {
        sx = 185 + z * 81;
        sy = 121 + sign * 46 + z * 30;
        arc = (sign < 0 ? 18 : -21) - 18 * z;
        len = 34;
        col = sign > 0 ? 0 : 1;
      }
      if (grade === 4) {
        sx = 272 + z * 187 + sign * 24;
        sy = 34 + (i % 3) * 29 + 13 * z * z;
        arc = 33 * seed;
        len = 33;
        col = i % 3 === 2 ? 1 : 0;
        trail = 78;
      }
      if (principal) {
        let a = pi * (1.51 + z * 0.54) + i * 0.104;
        let r = 95 + (i % 3) * 32;
        sx = 216 + cos(a) * r + (i % 3) * 22;
        sy = 141 + sin(a) * (r * 0.64);
        if (i % 2 === 1) {
          sx = 116 + (z + 1) * 138;
          sy = 84 + z * 31 + (i % 3) * 29 + z * z * 17;
        }
        if (grade === 5 && i % 2 === 1) {
          sx = 202 + z * 112;
          sy = 143 + 48 * z + 18 * sin(4 * z + i);
          arc = -26 + 12 * seed;
          ey = 172 + z * 13;
        } else if (grade === 6 && i % 2 === 1) {
          sx = 476 + cos(a) * 139;
          sy = 157 + sin(a) * 111;
          arc = 9 + seed * 13;
          ey = 160 + seed * 26;
        } else arc = 17 + seed * 22;
        col = i % 2 === 0 ? 1 : grade === 6 ? 2 : 0;
        len = 25 + seed * 9;
        trail = 83;
      }
      sx -= (1 - open) * 22;
      sy += (1 - open) * 13;
      const x = sx + (ex - sx) * u,
        y = sy + (ey - sy) * u - arc * sin(pi * u),
        theta = Math.atan2(ey - sy - pi * arc * cos(pi * u), ex - sx);
      const flying = v > 0;
      dagger(
        x,
        y,
        theta,
        len * (0.75 + 0.25 * open) * (1 + 0.18 * v),
        col,
        open * (flying ? 1 : 0.92),
        flying ? Math.min(trail, Math.hypot(ex - sx, ey - sy) * u + 8) : 0
      );
      if (!flying && seed > 0.64)
        star(x + 10 * cos(theta), y + 10 * sin(theta), Math.round(2 + 2 * sin(t * 20 + j)), white);
    }
    function finisher() {
      if (!principal || t < T - 0.34 || t > T + 0.14) return;
      const prep = clamp((t - T + 0.34) / 0.15),
        strike = clamp((t - T + 0.182) / 0.182),
        exit = clamp((t - T) / 0.14);
      const v = strike ** 1.6,
        alpha = ease(prep) * (1 - exit * exit);
      const big = grade === 6;
      p.save();
      for (let j = 0; j < (big ? 2 : 1); j++) {
        const col = j ? 2 : 1,
          dir = j ? -1 : 1,
          dx = j ? 98 : 218,
          dy = j ? 90 : 78,
          sx = 469 - dx * dir,
          sy = 164 - dy,
          theta = Math.atan2(dy, dx * dir);
        const len = (big ? (j ? 141 : 167) : 191) * (0.5 + 0.5 * ease(prep));
        let x = sx + dx * dir * (v + 0.44 * exit),
          y = sy + dy * (v + 0.44 * exit);
        const C = j ? rose : amber;
        glow(x, y, 108, C[2], 0.38 * alpha);
        p.save();
        p.translate(x, y);
        p.rotate(theta);
        p.globalAlpha = alpha;
        for (let i = 0; i < 32; i++) {
          const k = hash(i + 33),
            d = (hash(i) * 221 + t * (80 + seedSpeed(i))) % 222;
          let yy = (k - 0.5) * (28 + d * 0.22);
          line(-d, yy, -d + (10 + 48 * strike) * k, yy * 0.91, C[i % 2 ? 4 : 2], i % 4 === 0 ? 2 : 1);
        }
        p.restore();
        dagger(x, y, theta, len, col, alpha, 90 + v * 154, true);
      }
      p.restore();
    }
    function seedSpeed(i) {
      return hash(i + 22) * 140;
    }
    function burst() {
      const dt = t - T;
      if (dt < 0 || dt > 0.54 || grade < 2) return;
      const size = principal ? 1.22 : grade >= 3 ? 0.65 : 0.4,
        u = clamp(dt / 0.54),
        v = 1 - (1 - u) ** 3;
      const x = 469,
        y = 165;
      p.save();
      p.translate(x, y);
      p.globalAlpha = (1 - u) ** 1.35;
      for (let i = 0; i < (principal ? 96 : 36); i++) {
        const a = hash(i + 71) * pi * 2,
          h = hash(i * 8 + 3),
          d = (10 + v * (45 + 159 * h)) * size,
          dy = sin(a) * 0.73,
          dx = cos(a),
          yy = dy * d + u * u * 39,
          xx = dx * d;
        const length = (1 - u) ** 3 * (8 + 34 * h);
        const C = i % 3 ? amber : grade === 6 ? rose : aqua;
        line(xx, yy, xx - dx * length, yy - dy * length, C[3 + (i % 3)], h > 0.75 ? 2 : 1);
        if (i % 9 === 0) star(xx, yy, 3 * (1 - u), white);
      }
      if (principal && dt < 0.21) {
        p.globalAlpha = (1 - dt / 0.21) ** 1.5;
        for (let a of [0, 0.43, 2.43]) {
          p.save();
          p.rotate(a);
          let R = (a ? 155 : 262) * (1 + dt);
          for (let x = -R; x < R; x++) {
            let h = Math.ceil((1 - Math.abs(x / R)) ** 3 * (a ? 9 : 5));
            rect(x, -h, 1, h * 2, white, p);
          }
          p.restore();
        }
      }
      p.restore();
    }

    return function draw(ctx) {
      c = ctx;
      t = state.t;
      const rel = t - T,
        { landed, damage, last } = state;
      c.save();
      const tension = ease(t / 0.22) * clamp(1 - rel / 0.52);
      c.save();
      c.globalAlpha =
        tension * [0, 0.04, 0.1, 0.21, 0.3, 0.46, 0.52][grade] +
        (principal ? 0.16 * clamp((rel + 0.25) / 0.12) * clamp(-rel / 0.08) : 0);
      rect(-24, -24, 1328, 768, '#07051c', c);
      c.restore();
      drawFx(true);
      if (rel < 0.55) {
        p.clearRect(0, 0, 640, 260);
        formation();
        for (let i = swings.length - 1; i >= 0; i--) {
          const w = swings[i];
          if (!w.finish && t < w.land && t >= w.at - 0.38)
            for (let j = 0; j < (lite ? Math.min(8, w.count) : w.count); j++) projectile(w, j);
        }
        finisher();
        if (state.hits > 0) burst();
        c.drawImage(p.canvas, 0, 0, 1280, 520);
      }
      if (state.hits > 0 || t < swings[0].land) drawFx(false);
      if (landed > 0 && t < state.fadeAt) {
        const lastHit = landed === N,
          sz = lastHit ? 42 + grade * 3 : 35;
        const x = lastHit ? 951 : grade === 6 ? 971 : 1016;
        const y = 177 + (stage.bossHudOffset || 0) + (lastHit ? 13 - 10 * clamp(rel / 0.46) : 0);
        const noDamageStatus = state.catalyzed ? '蓄毒' : state.hits === 0 ? '闪避' : damage === 0 ? '壁垒' : '';
        c.globalAlpha = clamp((state.fadeAt - t) / 0.19);
        if (noDamageStatus) {
          // 无伤害 / 闪避 / 蓄毒催化保持原状态提示。
          txt(
            noDamageStatus,
            x,
            y,
            sz + (lastHit ? 11 : 4) * (1 - clamp((t - last) / 0.16)),
            lastHit ? gold : white,
            'center',
            true
          );
          txt('飞刀 ×' + landed, x, y + sz * 0.74 + 6, 22, lastHit ? white : cyan, 'center', true);
        } else {
          // 正伤害飞刀逐击走 MT.DamageNumbers 瀑布上飘，去掉原地跳动的累计大数字，仅在右侧安全空位留紧凑刀数提示。
          const tagX = 1136;
          const tagY = Math.min(238, 178 + (stage.bossHudOffset || 0));
          txt('飞刀 ×' + landed, tagX, tagY, 20, lastHit ? gold : cyan, 'center', true);
        }
        // 剧毒、冰霜和护盾跟随伤害累计，避免密集多段在同一落点堆叠数十行飘字。
        const { poison, frost, shield } = state;
        if ((poison && !stage.stackFx) || frost) {
          const stacks = [!stage.stackFx && poison && '剧毒 +' + poison, frost && '冰霜 +' + frost].filter(Boolean).join(' · ');
          txt(stacks, 693, stage.stackFx && poison ? 376 : 265, 22, !stage.stackFx && poison ? '#a5ff95' : '#a5efff', 'center', true);
        }
        if (shield) txt('护盾 +' + shield, 410, 244, 22, '#88d9ff', 'center', true);
      }
      c.restore();
    };
  }
  // 首项可能是兵纹施毒，末项可能是命中后的成长。优先使用引擎给的边界。
  // 演示或旧记录未标记时仅取连续刀，保留其他事件的独立演出。
  function batch(events, from) {
    const first = events[from];
    if (first.knifeBatchLength > 0 && from + first.knifeBatchLength <= events.length) {
      const end = from + first.knifeBatchLength;
      let n = 0;
      // 回放工坊可能截取或过滤原始事件。长度标记与片段不符时逐项处理，免得跳过下一刀。
      let cursor = from;
      while (cursor < end) {
        const size = events[cursor].knifeStrikeLength;
        if (!(size > 0) || cursor + size > end) break;
        let shots = 0;
        for (let i = cursor; i < cursor + size; i++)
          if (events[i].type === 'strike' && events[i].isKnife) shots++;
        if (shots !== 1) break;
        n++;
        cursor += size;
      }
      if (n && cursor === end) return { from, end, n, marked: true };
    }
    if (first.type !== 'strike' || !first.isKnife) return null;
    let end = from + 1;
    while (
      end < events.length &&
      !events[end].knifeBatchLength &&
      events[end].type === 'strike' &&
      events[end].isKnife
    )
      end++;
    return { from, end, n: end - from };
  }
  function create(stage, n) {
    const state = {
      ...plan(n),
      t: 0,
      landed: 0,
      hits: 0,
      damage: 0,
      last: -5,
      poison: 0,
      frost: 0,
      shield: 0,
      paused: false,
      finished: false,
      retire() {
        this.fadeAt = Math.min(this.fadeAt, Math.max(this.T + 0.4, this.t + 0.19));
      },
      get plateAlpha() {
        if (this.poison || this.frost || this.shield)
          return 1 - ease(this.t / 0.12) * clamp((this.fadeAt - this.t) / 0.19);
        return 1 - ease(this.t / 0.12) * clamp((this.T + 0.42 - this.t) / 0.4);
      },
      camera(ctx) {
        const rel = this.t - this.T;
        const tension = ease(this.t / 0.22) * clamp(1 - rel / 0.52);
        const hit = rel < 0 || !this.finalContact ? 0 : (1 - clamp(rel / 0.26)) ** 2;
        const zoom = 1 + (this.grade >= 3 ? 0.027 : 0) * tension + hit * this.grade * 0.008;
        const shake = this.useGroundKick ? 0 : (2 + this.grade * 1.3) * hit;
        ctx.translate(670 + Math.round(shake * cos(rel * 112)), 280 + Math.round(shake * 0.62 * sin(rel * 166)));
        ctx.scale(zoom, zoom);
        ctx.translate(-670, -280);
      },
      update(dt) {
        if (this.paused) return;
        this.t += dt;
        for (const w of this.swings) {
          if (!w.launched && this.t + 1e-7 >= w.at) {
            w.launched = true;
            sound(stage, this.grade, w.finish ? 'rush' : 'throw', w.i, w.k, 0, w.i === this.swings.length - 1);
          }
        }
        if (this.finished && this.t >= this.fadeAt) stage.knifeVolley = null;
      },
      draw(ctx) {
        this.draw = artwork(stage, this);
        this.draw(ctx);
      }
    };
    state.fadeAt = state.T + 0.79;
    if (state.grade >= 3) sound(stage, state.grade, 'charge');
    state.update(0);
    return state;
  }

  function contact(stage, state, w, hits, magnitude = 0) {
    const end = state.landed === state.N;
    state.last = state.t;
    if (end) state.finalContact = hits > 0 && w.positiveDamage;
    if (!hits) return;
    if (end && magnitude >= 3) {
      stage.triggerGroundHit?.(magnitude);
      state.useGroundKick = !!stage.groundHit;
    }
    sound(stage, state.grade, end ? 'end' : 'hit', w.i, w.k, magnitude, end);
    const b = stage.boss;
    if (b) {
      b.knockX = Math.max(b.knockX || 0, end ? 13 + state.grade * 2 : 6);
      b.flash = Math.max(b.flash || 0, end ? 0.1 : 0.041);
      b.squashX = end ? 0.84 : 0.94;
      b.squashY = end ? 1.14 : 1.06;
    }
  }

  // 刀、状态、铭文与成长按顺序推进显示快照。每拍只刷新一次 HUD，
  // 仅合并本拍重复的视觉提示。破招和终结切入等独立演出前先提交已有变化。
  async function play(stage, events, range, hooks) {
    const state = (stage.knifeVolley = create(stage, range.n));
    const current = () => stage.running && stage.knifeVolley === state;
    let cursor = range.from;
    const stackGroup = {};
    let poisonTotal;
    const pulses = new Map(),
      growth = new Map(),
      cards = new Map();
    let opened = false,
      poison = 0,
      frost = 0,
      shield = 0,
      toast = '',
      luck = null;
    function begin() {
      if (opened) return;
      hooks.beginKnifeFrame?.();
      opened = true;
    }
    function flush() {
      if (!opened) return;
      opened = false;
      try {
        for (const ev of growth.values()) {
          hooks.onRelicPulse?.(ev.relicUid, ev.text, { growth: ev });
          pulses.delete(ev.relicUid);
        }
        for (const step of pulses.values())
          hooks.onRelicPulse?.(step.relicUid, step.label, {
            isMult: step.isMult || step.mult !== 1,
            heatLevel: stage.scoring?.heatLevel || 0,
            chainIdx: step.chainIdx,
            final: true
          });
        for (const ev of cards.values()) stage.spawnGrowthPopup(ev);
        state.poison += poison;
        state.frost += frost;
        state.shield += shield;
        if (poison) {
          if (stage.stackFx) stage.stackFx.gain('poison', poison, poisonTotal, stackGroup);
          else MT.audio?.playPoisonApply?.();
        }
        if (toast) hooks.onToast?.(toast);
        if (luck) {
          if (luck.lottieJackpot) hooks.onHeroGaugeFlash?.();
          stage.spawnPopup(
            418,
            283,
            luck.type === 'house' ? '庄家 · 正面被吞' : luck.lottieJackpot ? '天降鸿运' : '厄运满 · 必中',
            '#ffe066',
            22
          );
        }
        growth.clear();
        pulses.clear();
        cards.clear();
        poison = frost = shield = 0;
        toast = '';
        luck = null;
      } finally {
        hooks.endKnifeFrame?.();
      }
    }
    const add = (map, key, ev) => {
      const prev = map.get(key);
      if (!prev) map.set(key, { ...ev });
      else {
        prev.amount += ev.amount;
        prev.text = ev.text?.replace(
          /[+-]\d+(?:\.\d+)?/,
          (prev.amount > 0 ? '+' : '') + Number(prev.amount.toFixed(2))
        );
      }
    };
    function side(ev) {
      switch (ev.type) {
        case 'poison_apply':
          poison += ev.stacks;
          poisonTotal = ev.total;
          hooks.onBossStatus?.({ addPoison: ev.stacks });
          break;
        case 'toast':
          if (ev.frost != null) {
            frost += ev.frostGain || 0;
            hooks.onBossStatus?.({ frost: ev.frost });
          } else toast = ev.text;
          break;
        case 'shield_gain':
          shield += ev.amount;
          hooks.onShieldGain?.(ev.amount);
          break;
        case 'shield_consume':
          hooks.onShieldGain?.(-ev.amount);
          break;
        case 'team_atk':
          hooks.onTeamAttack?.(ev);
          break;
        case 'hand_grow':
        case 'hero_grow':
          hooks.onCardGrowth?.(ev);
          add(cards, ev.heroUid, ev);
          break;
        case 'relic_grow':
          add(growth, ev.relicUid + ':' + ev.counter, ev);
          break;
        case 'boss_status':
          hooks.onBossStatus?.(ev);
          if (ev.frozen === false) stage.stopFrozenLoop();
          break;
        case 'pity':
        case 'house':
          luck = ev;
          break;
        case 'hero_fx':
          if (ev.kind !== 'dice_roll' || !ev.reroll) return false;
          hooks.onHeroGaugeFlash?.();
          break;
        case 'ach_trigger':
          break;
        default:
          return false;
      }
      return true;
    }
    try {
      for (const w of state.swings) {
        // 绝对时间调度，不让每次等待向上取整到下一帧的误差逐拍累加。
        const delay = w.land - state.t;
        if (delay > 1e-7) await stage.waitSec(delay);
        if (!current()) return;
        state.paused = true;
        const hitsBefore = state.hits;
        let dodged = 0;
        let swingDmgIdx = 0;
        let waveMaxDmg = 0;
        for (let b = 0; b < w.k && cursor < range.end; b++) {
          const end = cursor + (range.marked ? events[cursor].knifeStrikeLength : 1);
          for (; cursor < end; cursor++) {
            const ev = events[cursor];
            begin();
            if (ev.type !== 'strike' || !ev.isKnife) {
              if (!side(ev)) {
                flush();
                await stage.playEvents([ev], hooks, true);
                if (!current()) return;
              }
              continue;
            }
            const target = hooks.hitTarget?.();
            if (ev.dmg > 0 && hooks.onBeforeBossDamage && (!target || ev.dmg >= target.remaining)) {
              flush();
              await hooks.onBeforeBossDamage(ev, ev.dmg, false);
              if (!current()) return;
              begin();
            }
            for (const step of ev.relicSteps || []) {
              const chainIdx = stage.scoring ? stage.scoring.chainCount++ : state.landed;
              pulses.set(step.relicUid, { ...step, chainIdx });
            }
            stage._setScoringFactor(
              ev.finalBaseAtk ?? ev.baseAtk ?? ev.dmg,
              ev.finalMult ?? ev.baseMult ?? 1,
              'init',
              ev.heroName,
              ev.statusMultLabel,
              hooks
            );
            state.landed++;
            if (ev.dodged) {
              dodged++;
              continue;
            }
            state.hits++;
            if (ev.catalyzed) state.catalyzed = true;
            if (ev.dmg > 0) {
              if (ev.dmg > waveMaxDmg) waveMaxDmg = ev.dmg;
              state.damage += ev.dmg;
              stage._addScoringDamage(ev.dmg, hooks, b === w.k - 1);
              if (hooks.onBossDamage) hooks.onBossDamage(ev.dmg, false);
              else hooks.onSyncHud?.();
              const isKnifeFinal = state.landed === state.N && (state.principal || state.N >= 10);
              MT.DamageNumbers?.spawn?.(
                stage,
                ev.dmg,
                isKnifeFinal ? 1 : 0,
                '',
                undefined,
                {
                  rapid: true,
                  knife: true,
                  sameFrameIdx: swingDmgIdx++,
                  sameFrameCount: w.k,
                  knifeIndex: state.landed,
                  knifeTotal: state.N,
                  knifeFinal: isKnifeFinal
                }
              );
            }
          }
        }
        flush();
        if (!current()) return;
        if (dodged && state.hits) stage.spawnPopup(818, 270, '闪避 ×' + dodged, '#b8e7ff', 22);
        const waveRank = waveMaxDmg > 0 && MT.DamageNumbers?.rank ? MT.DamageNumbers.rank(waveMaxDmg) : 0;
        w.positiveDamage = waveMaxDmg > 0;
        contact(stage, state, w, state.hits - hitsBefore, waveRank);
        state.paused = false;
      }
      state.finished = true;
    } finally {
      flush();
      if (current() && !state.finished) stage.knifeVolley = null;
    }
  }
  MT.KnifeVolley = { plan, batch, play, gainSprite };
})();
