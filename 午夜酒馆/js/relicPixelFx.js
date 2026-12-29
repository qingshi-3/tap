// Subtle, non-intrusive pixel-art micro-VFX for relic icons across Shop, Codex,
// Inspector/Gallery (FrostArt canvas) and Battle HUD (CSS phase + pulse glint).
// Designed to make lineless Duelyst-style relics feel alive and tactile without
// ever overpowering the artwork or cluttering dense grids.
(function (MT) {
  'use strict';

  const { sin, cos, round: R, PI, max, min, abs } = Math;

  const THEME_COLORS = {
    core:    { main: '#ffd978', light: '#fff6d4', rim: '#ffbe4f' },
    discard: { main: '#7ceeff', light: '#e8fcff', rim: '#4cc4e6' },
    poison:  { main: '#82f57a', light: '#e8ffd9', rim: '#43cc68' },
    frost:   { main: '#9aefff', light: '#f0feff', rim: '#58b8f0' },
    hand:    { main: '#ffc970', light: '#fff4d4', rim: '#e69848' },
    summon:  { main: '#d898ff', light: '#f7e6ff', rim: '#9f62e0' },
    blood:   { main: '#ff6e7a', light: '#ffe0e4', rim: '#d9364e' },
    dice:    { main: '#ffe480', light: '#fff9de', rim: '#d9a446' }
  };

  function hashId(id) {
    let h = 2166136261 >>> 0;
    const s = String(id || 'relic');
    for (let i = 0; i < s.length; i++) {
      h ^= s.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h;
  }

  function themesOf(h) {
    const raw = String(h?.theme || 'core').split('+').filter(Boolean);
    const list = raw.map(k => (THEME_COLORS[k] ? k : 'core'));
    return list.length ? list : ['core'];
  }

  function tierLevel(tier) {
    if (tier === 'SSS') return 3;
    if (tier === 'S') return 2;
    if (tier === 'A') return 1;
    return 0;
  }

  // Shared offscreen scratch surface strictly sized on demand for source-atop sheen.
  let sheen;

  // Subtle pixel shadow beneath the floating relic
  function drawGroundShadow(g, cx, by, radX, lift, color, lvl) {
    const rx = max(6, R(radX - lift * 0.9));
    const ry = max(2, R(radX * 0.16));
    g.fillStyle = 'rgba(5, 6, 16, 0.36)';
    for (let dy = -ry; dy <= ry; dy++) {
      const span = R(rx * Math.sqrt(max(0, 1 - (dy * dy) / ((ry + 0.5) * (ry + 0.5)))));
      if (span > 0) g.fillRect(cx - span, by + dy, span * 2, 1);
    }
    if (lvl >= 2) {
      // Faint 1px pixel-snapped theme bounce reflection at shadow core for S/SSS
      const pulse = 0.14 + 0.08 * sin(lift * 1.2 + 1.1);
      g.save();
      g.globalAlpha = pulse;
      g.fillStyle = color;
      const rr = max(3, R(rx * 0.45));
      g.fillRect(cx - rr, by, rr * 2, 1);
      g.restore();
    }
  }

  // Diagonal crisp pixel sheen clipped strictly to the relic's own opaque silhouette
  function drawClippedSheen(g, iconCanvas, ix, iy, t, seed, tint, lvl, shelf) {
    const period = shelf ? 4.1 - lvl * 0.3 : lvl >= 3 ? 4.2 : lvl >= 2 ? 4.9 : 5.8;
    const sweepDur = shelf ? 1.1 : 0.62;
    const phase = ((t + seed * 11.3) % period) / sweepDur;
    if (phase < 0 || phase > 1) return;

    const w = iconCanvas.width;
    const h = iconCanvas.height;
    if (sheen === null) return false;
    if (!sheen || sheen.canvas.width < w || sheen.canvas.height < h) {
      const cv = sheen?.canvas;
      sheen = MT.createFxSurface('relic_sheen', max(cv?.width || 0, w), max(cv?.height || 0, h), cv);
      if (!sheen) return false;
    }
    const {canvas: sheenCv, ctx: sheenG} = sheen;
    sheenG.imageSmoothingEnabled = false;
    sheenG.clearRect(0, 0, w, h);
    sheenG.globalCompositeOperation = 'source-over';
    sheenG.drawImage(iconCanvas, 0, 0);

    // Clip to opaque relic pixels only
    sheenG.globalCompositeOperation = 'source-atop';
    // Ease-in-out sweep across diagonal
    const u = phase * phase * (3 - 2 * phase);
    const diag = w + h;
    const pos = -w * 0.2 + u * (diag + w * 0.3);
    const band = max(2, R(w * 0.055));
    const coreA = ((shelf ? 0.45 : 0.24) + lvl * 0.035) * sin(phase * PI);

    // Draw stepped diagonal pixel scanlines (crisp, never blurry)
    for (let y = 0; y < h; y += 2) {
      const xCenter = R(pos - y * 0.72);
      sheenG.fillStyle = tint;
      sheenG.globalAlpha = coreA * 0.55;
      sheenG.fillRect(xCenter - band, y, band * 2 + 2, 2);
      sheenG.fillStyle = '#fffdf2';
      sheenG.globalAlpha = coreA;
      sheenG.fillRect(xCenter - max(1, R(band * 0.4)), y, max(2, R(band * 0.85)), 2);
      if (shelf) {
        sheenG.globalAlpha = coreA * 0.55;
        sheenG.fillRect(xCenter - band * 2, y, 2, 2);
      }
    }
    sheenG.globalAlpha = 1;
    sheenG.globalCompositeOperation = 'source-over';

    // Draw ONLY the sheen contribution via 'lighter' or redraw whole stamped icon cleanly:
    // Since sheenCv holds the icon + sheen, drawing it directly replaces the base draw cleanly!
    g.drawImage(sheenCv, 0, 0, w, h, ix, iy, w, h);
    return true;
  }

  // Crisp 3x3 -> 5x5 -> 3x3 pixel star glint near an upper highlight corner of the icon
  function drawEdgeGlint(g, cx, cy, half, t, seed, col, lvl) {
    const period = lvl >= 3 ? 3.7 : lvl >= 2 ? 4.6 : 5.9;
    const dur = 0.44;
    const local = (t + seed * 7.1 + 1.4) % period;
    if (local > dur) return;
    const p = local / dur;
    const a = sin(p * PI);
    if (a < 0.08) return;

    const cycle = Math.floor((t + seed * 7.1 + 1.4) / period);
    const side = (cycle + Math.floor(seed * 7)) % 2 === 0 ? 1 : -1;
    const gx = R(cx + side * half * (0.48 + ((cycle * 13) % 10) * 0.02));
    const gy = R(cy - half * (0.36 + ((cycle * 7) % 10) * 0.025));
    const arm = a > 0.62 ? 2 : 1;

    g.save();
    g.globalAlpha = min(0.88, a * (0.62 + lvl * 0.09));
    g.fillStyle = col.main;
    g.fillRect(gx - arm, gy, arm * 2 + 1, 1);
    g.fillRect(gx, gy - arm, 1, arm * 2 + 1);
    g.fillStyle = '#ffffff';
    g.fillRect(gx, gy, 1, 1);
    g.restore();
  }

  // Restrained, theme-specific micro-particles hugging the silhouette (2-4 tiny pixels max)
  function drawMicroParticles(g, cx, cy, half, t, seed, themes, lvl, compact) {
    const count = compact ? (lvl >= 2 ? 3 : 2) : (lvl >= 2 ? 4 : 3);
    const scale = compact ? 0.78 : 1;

    g.save();
    for (let i = 0; i < count; i++) {
      const th = themes[i % themes.length];
      const pal = THEME_COLORS[th] || THEME_COLORS.core;
      const ph = seed * 19.3 + i * 2.37;
      const u = (t * (0.28 + (i % 3) * 0.07) + ph) % 1;
      const fade = sin(u * PI);
      if (fade < 0.06) continue;

      const alpha = fade * (compact ? 0.48 : 0.62) * (0.85 + lvl * 0.08);
      g.globalAlpha = min(0.82, alpha);

      if (th === 'poison') {
        // Tiny emerald venom bubbles rising gently from upper rim
        const bx = R(cx + sin(ph * 3.1 + u * 4.2) * half * 0.56);
        const by = R(cy + half * 0.25 - u * half * 1.15);
        g.fillStyle = pal.main;
        if (i === 0 && !compact && u < 0.8) {
          g.fillRect(bx, by, 2, 2);
          g.fillStyle = pal.light;
          g.fillRect(bx, by, 1, 1);
        } else {
          g.fillRect(bx, by, 1, 1);
        }
      } else if (th === 'frost') {
        // Crisp single-pixel ice motes drifting gently downward
        const fx = R(cx + cos(ph * 2.7 + u * 3.5) * half * 0.68);
        const fy = R(cy - half * 0.68 + u * half * 1.25);
        g.fillStyle = i % 2 === 0 ? pal.light : pal.main;
        g.fillRect(fx, fy, 1, 1);
        if (i === 0 && fade > 0.7 && !compact) {
          g.globalAlpha = alpha * 0.55;
          g.fillRect(fx - 1, fy, 3, 1);
          g.fillRect(fx, fy - 1, 1, 3);
        }
      } else if (th === 'discard') {
        // Whisper-thin cyan wind pixel streak gliding past the silhouette
        const dir = i % 2 === 0 ? 1 : -1;
        const wx = R(cx - dir * half * 0.85 + dir * u * half * 1.7);
        const wy = R(cy + (i - 1) * half * 0.34 + sin(u * PI * 2 + ph) * 2);
        const len = max(2, R(3 * scale));
        g.fillStyle = pal.main;
        g.fillRect(wx, wy, len, 1);
        g.fillStyle = pal.light;
        g.fillRect(dir > 0 ? wx + len - 1 : wx, wy, 1, 1);
      } else if (th === 'summon') {
        // Tiny amethyst soul wisp pixel with 1px fading tail rising gently
        const sx = R(cx + sin(u * 5.2 + ph) * half * 0.55);
        const sy = R(cy + half * 0.38 - u * half * 1.25);
        g.fillStyle = pal.light;
        g.fillRect(sx, sy, 1, 1);
        g.globalAlpha = alpha * 0.55;
        g.fillStyle = pal.main;
        g.fillRect(sx, sy + 1, 1, 2);
      } else if (th === 'blood') {
        // Subtle rising crimson ember pixel (no messy blood rain)
        const ex = R(cx + sin(ph * 4 + u * 3) * half * 0.58);
        const ey = R(cy + half * 0.42 - u * half * 1.15);
        g.fillStyle = i % 2 === 0 ? pal.main : '#ffb380';
        g.fillRect(ex, ey, 1, i === 0 && !compact ? 2 : 1);
      } else if (th === 'hand') {
        // Slow elliptical warm-gold starlight mote orbiting neatly outside silhouette
        const ang = t * 0.55 + ph;
        const hx = R(cx + cos(ang) * half * 0.78);
        const hy = R(cy + sin(ang) * half * 0.34);
        g.globalAlpha = (0.32 + 0.36 * (0.5 + 0.5 * sin(ang))) * (compact ? 0.8 : 1);
        g.fillStyle = sin(ang) > 0 ? pal.light : pal.main;
        g.fillRect(hx, hy, 1, 1);
      } else if (th === 'dice') {
        // Gentle blinking fate-gold twinkle specks near corners
        const ang = ph * 1.7 + (i * PI * 2) / count;
        const dx = R(cx + cos(ang) * half * 0.72);
        const dy = R(cy + sin(ang) * half * 0.56);
        const tw = max(0, sin(t * 2.4 + ph)) ** 2;
        g.globalAlpha = tw * (compact ? 0.58 : 0.76);
        g.fillStyle = pal.light;
        g.fillRect(dx, dy, 1, 1);
        if (tw > 0.75 && !compact) {
          g.fillStyle = pal.main;
          g.fillRect(dx - 1, dy, 3, 1);
          g.fillRect(dx, dy - 1, 1, 3);
        }
      } else {
        // core: delicate gilded dust motes drifting upward
        const mx = R(cx + sin(ph * 2.3 + u * 2.5) * half * 0.65);
        const my = R(cy + half * 0.45 - u * half * 1.15);
        g.fillStyle = i === 0 ? pal.light : pal.main;
        g.fillRect(mx, my, 1, 1);
      }
    }
    g.restore();
  }

  // One cached bloom per palette, shared by the backlight and the star cores.
  const blooms = new Map();
  function bloom(col) {
    if (!blooms.has(col)) {
      const layer = MT.createFxSurface('relic_bloom', 96, 96);
      if (!layer) {
        blooms.set(col, null);
        return null;
      }
      const {canvas: cv, ctx} = layer;
      const light = ctx.createRadialGradient(48, 48, 0, 48, 48, 48);
      light.addColorStop(0, col.light);
      light.addColorStop(0.28, col.main + 'cd');
      light.addColorStop(0.62, col.rim + '65');
      light.addColorStop(1, col.rim + '00');
      ctx.fillStyle = light;
      ctx.fillRect(0, 0, 96, 96);
      blooms.set(col, cv);
    }
    return blooms.get(col);
  }

  // Stepped, four-point highlights around the outside of the 112x143 shop art.
  function facet(g, x, y, radius, intensity, col) {
    if (intensity < 0.08) return;
    const r = max(1, R(radius * intensity));
    const arm = R(r * 0.75);
    g.globalAlpha = intensity * 0.85;
    const glow = bloom(col);
    if (glow) g.drawImage(glow, x - r * 2, y - r * 2, r * 4, r * 4);
    g.globalAlpha = min(1, intensity * 1.65);
    g.fillStyle = col.main;
    g.fillRect(x - 1, y - r, 2, r * 2);
    g.fillRect(x - arm, y - 1, arm * 2, 2);
    g.fillStyle = '#ffffff';
    g.fillRect(x - 1, y - arm, 2, arm * 2);
    g.fillRect(x - R(r * 0.55), y - 1, R(r * 0.55) * 2, 2);
    if (r >= 5) g.fillRect(x - 2, y - 2, 4, 4);
    if (r >= 9) {
      g.fillRect(x - 3, y - 2, 6, 4);
      g.fillRect(x - 2, y - 4, 4, 8);
    }
  }

  function shelfGlints(g, cx, cy, t, seed, themes, lvl) {
    g.save();
    g.globalCompositeOperation = 'lighter';
    const beat = t / 1.35 + seed * 7;
    for (let i = 0; i < 3; i++) {
      const phase = beat + i / 3;
      const cycle = Math.floor(phase);
      const u = phase - cycle;
      const side = (cycle + i) % 2 ? 1 : -1;
      const x = cx + side * (i === 0 ? 31 : i === 1 ? 38 : 20);
      const y = cy + (i === 0 ? -23 : i === 1 ? 13 : 35) + R(5 * sin(cycle * 4 + seed * 12) - u * 6);
      const col = THEME_COLORS[themes[i % themes.length]];
      const power = sin(u * PI) ** 2;
      facet(g, x, y, i === 0 ? 10 + lvl : i === 1 ? 8 : 5, power, col);
      if (i === 0) facet(g, x + side * 10, y + 10, 4, max(0, sin((u - 0.17) * PI)) ** 3, col);
    }
    g.restore();
  }

  // Main renderer invoked by FrostArt.relicPortrait(e, t, color)
  function drawRelic(e, t, color, templateItem) {
    if (!e.icon) return;
    const { el, g, look } = e;
    const w = el.width;
    const h = el.height;
    const side = e.icon.width;
    const wide = look === 'mini';
    const compact = look === 'compact' || look === 'mini';
    const low = Boolean(MT.perf && MT.perf.low);
    const reduced = typeof matchMedia === 'function' && matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (e._rfxSeed == null) {
      e._rfxSeed = (hashId(e.id) % 1000) / 1000;
      e._rfxThemes = themesOf(templateItem);
      e._rfxLvl = tierLevel(e.el.dataset.frostTier || templateItem?.tier);
      const offer = compact && el.closest('#shop-relics-row [data-buyr]:enabled');
      e._rfxShelf = !!offer;
      if (offer) e._rfxSeed = (e._rfxSeed + Number(offer.dataset.buyr) * 0.38) % 1;
    }

    const seed = e._rfxSeed;
    const themes = e._rfxThemes;
    const lvl = e._rfxLvl;
    const shelf = e._rfxShelf;
    const pal = THEME_COLORS[themes[0]] || THEME_COLORS.core;

    const bobAmp = reduced ? 0 : (wide ? 1.5 : compact ? 1.7 : 2.2);
    const lift = reduced ? 0 : sin(t * 2.05 + seed * PI * 2) * bobAmp;
    const dy = R(lift);

    const ix = R((w - side) / 2);
    const baseY = R(h * (wide ? 0.485 : 0.48) - side / 2);
    const iy = baseY + dy;
    const cx = R(w / 2);
    const cy = R(iy + side / 2);
    const half = side * 0.46;

    if (shelf) {
      g.save();
      g.globalCompositeOperation = 'lighter';
      g.globalAlpha = reduced ? 0.55 : 0.58 + 0.1 * sin(t * 2 + seed * 6);
      const glow = bloom(pal);
      if (glow) g.drawImage(glow, cx - 54, cy - 54, 108, 108);
      g.restore();
    }
    // 1. Grounded pixel shadow under the floating icon
    drawGroundShadow(g, cx, R(baseY + side * 0.92), side * 0.28, -lift, pal.main, lvl);

    // 2. Draw icon (with clipped diagonal pixel sheen when active; otherwise direct draw)
    let drewWithSheen = false;
    if (!reduced && (!low || shelf)) {
      drewWithSheen = Boolean(drawClippedSheen(g, e.icon, ix, iy, t, seed, pal.main, lvl, shelf));
    }
    if (!drewWithSheen) {
      g.drawImage(e.icon, ix, iy);
    }

    // 3. Restrained theme micro-particles + rare edge glint star
    if (shelf) {
      shelfGlints(g, cx, cy, reduced ? 0 : t, seed, themes, lvl);
    } else if (!reduced) {
      if (!low) {
        drawMicroParticles(g, cx, cy, half, t, seed, themes, lvl, compact);
      }
      drawEdgeGlint(g, cx, cy, half, t, seed, pal, lvl);
    }
  }

  // Deterministic staggered delay for Battle HUD chips so owned relics breathe subtly out of phase
  function hudPhaseCss(relicId) {
    const s = ((hashId(relicId) % 360) / 360) * 4.8;
    return `-${s.toFixed(2)}s`;
  }

  // Charged facets and shards sit behind the icon. Stamp them only when the
  // colour changes, then let the compositor expand the whole burst.
  function stampBurst(g, pal) {
    g.clearRect(0, 0, 112, 92);
    const glow = bloom(pal);
    if (glow) g.drawImage(glow, 0, 0, 112, 92);
    g.save();
    g.translate(56, 46);
    for (let i = 0; i < 18; i++) {
      const angle = (i + .24) * PI / 9;
      const reach = 38 + (i * 7) % 15;
      // Taper each ray in discrete steps, keeping the pixel grid upright.
      for (let d = 14; d < reach; d += 2) {
        const x = R(cos(angle) * d / 2) * 2;
        const y = R(sin(angle) * d * .39) * 2;
        const size = d < 28 ? 6 : d < 36 ? 4 : 2;
        g.fillStyle = d < 30 ? pal.light : d < 40 ? pal.main : pal.rim;
        g.fillRect(x - size / 2, y - size / 2, size, size);
      }
    }
    for (const [x, y, r] of [[-31,-20,10],[34,14,9],[19,-29,6],[-35,10,5]]) {
      facet(g, x, y, r, 1, pal);
    }
    g.restore();
  }

  const calmHud = matchMedia('(prefers-reduced-motion: reduce)');
  function pulseHud(slot, meta, fast) {
    const chip = slot.badge.parentElement;
    const heat = min(4, max(0, Number(meta.heatLevel) || 0));
    const mult = !!meta.isMult;
    const pal = meta.growth ? THEME_COLORS.poison : heat >= 3 ? THEME_COLORS.frost :
      mult ? THEME_COLORS.blood : THEME_COLORS.core;
    const dir = (meta.chainIdx ?? slot.index) % 2 ? 1 : -1;
    const power = heat * .035 + (mult ? .06 : 0) + (meta.final ? .04 : 0);
    if (!slot.flare) {
      slot.flare = document.createElement('span');
      slot.flare.className = 'relic-flare';
      slot.flare.setAttribute('aria-hidden', 'true');
      chip.insertBefore(slot.flare, slot.icon || slot.badge);
    }
    if (slot.palette !== pal) {
      slot.palette = pal;
      chip.style.setProperty('--pulse-light', pal.main);
      chip.style.setProperty('--pulse-rim', pal.rim);
      chip.style.setProperty('--pulse-ink', meta.growth ? '#087544' : heat >= 3 ? '#1355ad' : mult ? '#aa153e' : '#8b440d');
      if (slot.raysCtx) stampBurst(slot.raysCtx, pal);
    }
    const rate = fast ? 1.42 : 1;
    function replay(animation) {
      animation.playbackRate = rate;
      animation.currentTime = 0;
      animation.play();
    }
    slot.flash ??= slot.flare.animate([
      {opacity:.84}, {opacity:1,offset:.17}, {opacity:.61,offset:.48}, {opacity:0}
    ], 445);
    replay(slot.flash);
    if (calmHud.matches) {
      slot.lift?.cancel();
      slot.burst?.cancel();
      slot.kick?.cancel();
      return;
    }
    if (!slot.rays) {
      const layer = MT.createFxSurface('relic_rays', 112, 92, null, 'relic-rays');
      if (layer) {
        slot.rays = layer.canvas;
        slot.raysCtx = layer.ctx;
        slot.rays.setAttribute('aria-hidden', 'true');
        stampBurst(slot.raysCtx, pal);
        chip.insertBefore(slot.rays, slot.icon || slot.badge);
      }
    }
    // Individual transforms compose with the existing pointer tilt. The
    // first frame is already lit even when two hits land only 17ms apart.
    chip.style.setProperty('--pulse-tilt', dir * (3 + power * 12) + 'deg');
    chip.style.setProperty('--pulse-zoom', 1.17 + power * .66);
    slot.lift ??= chip.animate([
      {translate:'0 -2px',scale:'1.03',rotate:'0deg',zIndex:40},
      {translate:'0 -6px',scale:'1.10',rotate:'var(--pulse-tilt)',zIndex:40,offset:.19},
      {translate:'0 1px',scale:'.98',rotate:'0deg',zIndex:40,offset:.63},
      {translate:'0 -1px',scale:'1.02',rotate:'0deg',zIndex:40,offset:.81},
      {translate:'0 0',scale:'1',rotate:'0deg',zIndex:40}
    ], 330);
    slot.burst ??= slot.rays?.animate([
      {transform:'scale(.55)',opacity:.95},
      {transform:'scale(.88)',opacity:1,offset:.17},
      {transform:'scale(1.06)',opacity:.75,offset:.41},
      {transform:'scale(1.19)',opacity:0}
    ], 370);
    replay(slot.lift);
    if (slot.burst) replay(slot.burst);
    if (slot.icon) {
      slot.kick ??= slot.icon.animate([
        {transform:'scale(1.08)',filter:'brightness(1.55)'},
        {transform:'rotate(var(--pulse-tilt)) scale(var(--pulse-zoom))',filter:'brightness(1.28)',offset:.22},
        {transform:'scale(.94)',filter:'brightness(1)',offset:.68},
        {transform:'none',filter:'none'}
      ], 310);
      replay(slot.kick);
    }
  }

  MT.RelicPixelFx = { drawRelic, hudPhaseCss, hashId, pulseHud };
})(window.MT = window.MT || {});
