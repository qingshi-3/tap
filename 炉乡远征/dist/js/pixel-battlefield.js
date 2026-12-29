import { getBattleTheme } from './battle-themes.js';

// World-space native pixel-art battlefields with obstacles generated directly into the map terrain.
// Each boardRect [u0, v0, u1, v1] aligns 1:1 with boardPoint(0, 0)..boardPoint(columns, rows)
// so maps pan in exact lockstep with this.camera and never drift across screen sizes.
export const NATIVE_BATTLEFIELDS = Object.freeze({
  'border-01': Object.freeze({
    src: './assets/maps/native/border-01.jpg',
    boardRect: Object.freeze([0.1115, 0.2236, 0.8885, 0.7348]),
    integratedObstacles: true,
    ambient: 'embers',
    gridTick: 'rgba(246, 234, 198, 0.28)',
    gridRim: 'rgba(18, 16, 12, 0.45)',
    vignetteTop: 'rgba(10, 12, 18, 0.42)',
    vignetteBottom: 'rgba(10, 12, 18, 0.52)',
  }),
  'road-01': Object.freeze({
    src: './assets/maps/native/road-01.jpg',
    boardRect: Object.freeze([0.0926, 0.1602, 0.9074, 0.7790]),
    integratedObstacles: true,
    ambient: 'mist',
    gridTick: 'rgba(206, 240, 224, 0.28)',
    gridRim: 'rgba(8, 18, 16, 0.48)',
    vignetteTop: 'rgba(8, 16, 18, 0.44)',
    vignetteBottom: 'rgba(8, 16, 18, 0.54)',
  }),
  'frost-01': Object.freeze({
    src: './assets/maps/native/frost-01.jpg',
    boardRect: Object.freeze([0.0784, 0.1923, 0.9216, 0.7308]),
    integratedObstacles: true,
    ambient: 'snow',
    gridTick: 'rgba(216, 242, 255, 0.30)',
    gridRim: 'rgba(8, 16, 28, 0.48)',
    vignetteTop: 'rgba(8, 14, 26, 0.42)',
    vignetteBottom: 'rgba(8, 14, 26, 0.54)',
  }),
  'terrain-detour': Object.freeze({
    src: './assets/maps/native/terrain-detour.jpg',
    boardRect: Object.freeze([0.1115, 0.2236, 0.8885, 0.7348]),
    integratedObstacles: true,
    ambient: 'fireflies',
    gridTick: 'rgba(218, 240, 206, 0.28)',
    gridRim: 'rgba(10, 16, 12, 0.48)',
    vignetteTop: 'rgba(8, 14, 14, 0.44)',
    vignetteBottom: 'rgba(8, 14, 14, 0.56)',
  }),
});

const BIOME_AMBIENT = Object.freeze({
  'hearth-frontier': 'embers',
  'sunken-causeway': 'mist',
  'banners-highland': 'embers',
  'sands-citadel': 'dust',
  'shadow-gorge': 'fireflies',
  'frost-bastion': 'snow',
  'magma-caldera': 'embers',
  'crossroads-ford': 'mist',
  'citadel-courtyard': 'embers',
  'ruins-sanctum': 'void',
  'hearth-forge': 'embers',
  'storm-conduit': 'sparks',
  'starfall-abyss': 'void',
});

const loadedImages = new Map();

export function getBattlefieldSpec(stateOrLevelId) {
  const levelId = typeof stateOrLevelId === 'string'
    ? stateOrLevelId
    : stateOrLevelId?.levelId || '';
  if (Object.hasOwn(NATIVE_BATTLEFIELDS, levelId)) {
    return NATIVE_BATTLEFIELDS[levelId];
  }
  const theme = getBattleTheme(levelId);
  const [fl, ft, fr, fb] = theme.floorBounds || [160, 150, 1120, 600];
  return {
    src: theme.background,
    fallback: theme.fallback,
    boardRect: [fl / 1280, ft / 720, fr / 1280, fb / 720],
    integratedObstacles: false,
    ambient: BIOME_AMBIENT[theme.id] || 'embers',
    gridTick: theme.floorCorner || 'rgba(232, 224, 204, 0.26)',
    gridRim: theme.boardBorder || 'rgba(10, 12, 16, 0.55)',
    vignetteTop: 'rgba(10, 12, 18, 0.40)',
    vignetteBottom: 'rgba(10, 12, 18, 0.52)',
  };
}

export function hasIntegratedObstacles(stateOrLevelId) {
  return Boolean(getBattlefieldSpec(stateOrLevelId)?.integratedObstacles);
}

export function preloadBattlefieldImage(src, onLoad) {
  if (!src || typeof Image === 'undefined') return null;
  const cached = loadedImages.get(src);
  if (cached) {
    if (cached.status === 'ready') return cached.image;
    if (onLoad && cached.status === 'loading') cached.listeners.add(onLoad);
    return null;
  }
  const entry = { status: 'loading', image: null, listeners: new Set(onLoad ? [onLoad] : []) };
  loadedImages.set(src, entry);
  const img = new Image();
  img.decoding = 'async';
  img.onload = () => {
    entry.status = 'ready';
    entry.image = img;
    for (const cb of entry.listeners) { try { cb(); } catch { /* ignore */ } }
    entry.listeners.clear();
  };
  img.onerror = () => {
    entry.status = 'error';
    entry.listeners.clear();
  };
  img.src = src;
  return null;
}

export function drawWorldBattlefield(ctx, metrics, width, height, state, requestPaint) {
  const spec = getBattlefieldSpec(state);
  if (!spec) return false;
  let image = preloadBattlefieldImage(spec.src, requestPaint);
  if (!image && spec.fallback) image = preloadBattlefieldImage(spec.fallback, requestPaint);
  if (!image || !image.naturalWidth || !image.naturalHeight) return false;

  const [u0, v0, u1, v1] = spec.boardRect;
  const boardW = metrics.halfWidth * 2;
  const boardH = metrics.bottom - metrics.top;
  const leftX = metrics.centerX - metrics.halfWidth;
  const drawW = boardW / Math.max(0.1, u1 - u0);
  const drawH = boardH / Math.max(0.1, v1 - v0);
  const drawX = leftX - u0 * drawW;
  const drawY = metrics.top - v0 * drawH;

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  ctx.fillStyle = '#0c1018';
  ctx.fillRect(0, 0, width, height);

  const rx = Math.round(drawX), ry = Math.round(drawY);
  const rw = Math.round(drawW), rh = Math.round(drawH);
  const iw = image.naturalWidth, ih = image.naturalHeight;

  // Seamless atmospheric edge continuation for tall/ultrawide viewports (ZERO duplicated walls!)
  if (ry > 0) {
    const edgeH = Math.max(8, Math.round(ih * 0.045));
    ctx.drawImage(image, 0, 0, iw, edgeH, rx, 0, rw, ry + 2);
    const skyFade = ctx.createLinearGradient(0, 0, 0, ry + 20);
    skyFade.addColorStop(0, 'rgba(11, 15, 24, 0.92)');
    skyFade.addColorStop(0.65, 'rgba(14, 19, 30, 0.52)');
    skyFade.addColorStop(1, 'rgba(14, 19, 30, 0)');
    ctx.fillStyle = skyFade;
    ctx.fillRect(0, 0, width, ry + 20);
  }
  if (ry + rh < height) {
    const edgeH = Math.max(8, Math.round(ih * 0.04));
    const botGap = height - (ry + rh);
    ctx.drawImage(image, 0, ih - edgeH, iw, edgeH, rx, ry + rh - 2, rw, botGap + 2);
    const botFade = ctx.createLinearGradient(0, ry + rh - 12, 0, height);
    botFade.addColorStop(0, 'rgba(10, 12, 18, 0)');
    botFade.addColorStop(0.45, 'rgba(10, 12, 18, 0.72)');
    botFade.addColorStop(1, 'rgba(9, 11, 16, 0.96)');
    ctx.fillStyle = botFade;
    ctx.fillRect(0, ry + rh - 12, width, botGap + 14);
  }
  if (rx > 0) {
    const edgeW = Math.max(8, Math.round(iw * 0.035));
    ctx.drawImage(image, 0, 0, edgeW, ih, 0, ry, rx + 2, rh);
    const leftFade = ctx.createLinearGradient(0, 0, rx + 18, 0);
    leftFade.addColorStop(0, 'rgba(10, 12, 18, 0.92)');
    leftFade.addColorStop(1, 'rgba(10, 12, 18, 0)');
    ctx.fillStyle = leftFade;
    ctx.fillRect(0, 0, rx + 18, height);
  }
  if (rx + rw < width) {
    const edgeW = Math.max(8, Math.round(iw * 0.035));
    const rightGap = width - (rx + rw);
    ctx.drawImage(image, iw - edgeW, 0, edgeW, ih, rx + rw - 2, ry, rightGap + 2, rh);
    const rightFade = ctx.createLinearGradient(rx + rw - 18, 0, width, 0);
    rightFade.addColorStop(0, 'rgba(10, 12, 18, 0)');
    rightFade.addColorStop(1, 'rgba(10, 12, 18, 0.92)');
    ctx.fillStyle = rightFade;
    ctx.fillRect(rx + rw - 18, 0, rightGap + 18, height);
  }

  ctx.drawImage(image, rx, ry, rw, rh);

  // Softly blend the top seam if viewport extended above the map
  if (ry > 0) {
    const seamBlend = ctx.createLinearGradient(0, Math.max(0, ry - 14), 0, ry + 24);
    seamBlend.addColorStop(0, 'rgba(12, 16, 26, 0.45)');
    seamBlend.addColorStop(0.45, 'rgba(12, 16, 26, 0.25)');
    seamBlend.addColorStop(1, 'rgba(12, 16, 26, 0)');
    ctx.fillStyle = seamBlend;
    ctx.fillRect(0, Math.max(0, ry - 14), width, 38);
  }

  // Subtle top/bottom HUD readability vignette that preserves vibrant center terrain
  const grad = ctx.createLinearGradient(0, 0, 0, height);
  grad.addColorStop(0, spec.vignetteTop);
  grad.addColorStop(0.15, 'rgba(10, 12, 18, 0.06)');
  grad.addColorStop(0.30, 'rgba(10, 12, 18, 0)');
  grad.addColorStop(0.76, 'rgba(10, 12, 18, 0)');
  grad.addColorStop(1, spec.vignetteBottom);
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, width, height);
  ctx.restore();
  return true;
}

export function drawDiegeticPixelGrid(ctx, metrics, boardPoint, state) {
  const spec = getBattlefieldSpec(state);
  const tickColor = spec?.gridTick || 'rgba(240, 230, 200, 0.26)';
  const rimColor = spec?.gridRim || 'rgba(10, 12, 16, 0.45)';
  const tileSet = new Set((state?.board?.tiles ?? []).filter(t => t.type === 'wall').map(t => `${t.x},${t.y}`));
  const integrated = Boolean(spec?.integratedObstacles);

  ctx.save();
  ctx.imageSmoothingEnabled = false;
  // Crisp subtle outer board perimeter seam
  const b0 = boardPoint(metrics, 0, 0);
  const b1 = boardPoint(metrics, metrics.columns, 0);
  const b2 = boardPoint(metrics, metrics.columns, metrics.rows);
  const b3 = boardPoint(metrics, 0, metrics.rows);
  ctx.strokeStyle = rimColor;
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(b0.x, b0.y); ctx.lineTo(b1.x, b1.y); ctx.lineTo(b2.x, b2.y); ctx.lineTo(b3.x, b3.y);
  ctx.closePath();
  ctx.stroke();

  // Ultra-subtle interior hairline seams (skip opaque tinting so native pixel ground shines through!)
  ctx.strokeStyle = 'rgba(12, 15, 22, 0.22)';
  ctx.lineWidth = 1;
  for (let x = 1; x < metrics.columns; x++) {
    const a = boardPoint(metrics, x, 0), b = boardPoint(metrics, x, metrics.rows);
    ctx.beginPath(); ctx.moveTo(Math.round(a.x) + 0.5, a.y); ctx.lineTo(Math.round(b.x) + 0.5, b.y); ctx.stroke();
  }
  for (let y = 1; y < metrics.rows; y++) {
    const a = boardPoint(metrics, 0, y), b = boardPoint(metrics, metrics.columns, y);
    ctx.beginPath(); ctx.moveTo(a.x, Math.round(a.y) + 0.5); ctx.lineTo(b.x, Math.round(b.y) + 0.5); ctx.stroke();
  }

  // Pixel-art corner crosshair ticks at walkable intersections
  ctx.fillStyle = tickColor;
  for (let y = 0; y <= metrics.rows; y++) {
    for (let x = 0; x <= metrics.columns; x++) {
      if (integrated) {
        // Don't draw corner ticks completely buried inside solid connected wall interiors
        const surrounded = tileSet.has(`${x - 1},${y - 1}`) && tileSet.has(`${x},${y - 1}`)
          && tileSet.has(`${x - 1},${y}`) && tileSet.has(`${x},${y}`);
        if (surrounded) continue;
      }
      const p = boardPoint(metrics, x, y);
      const px = Math.round(p.x), py = Math.round(p.y);
      ctx.fillRect(px - 2, py, 5, 1);
      ctx.fillRect(px, py - 2, 1, 5);
    }
  }
  ctx.restore();
}

export function drawAmbientAtmosphere(ctx, width, height, state, reducedMotion) {
  if (!ctx || reducedMotion || !width || !height) return;
  const spec = getBattlefieldSpec(state);
  const mode = spec?.ambient || 'embers';
  const now = performance.now();
  ctx.save();
  ctx.imageSmoothingEnabled = false;
  const count = mode === 'snow' ? 22 : 14;
  for (let i = 0; i < count; i++) {
    const seed = (i + 1) * 1.6180339;
    const period = mode === 'snow' ? 6800 : mode === 'sparks' ? 2400 : 5400;
    const t = ((now / period) + (seed % 1)) % 1;
    let x, y, size, color, alpha;
    if (mode === 'snow') {
      x = ((seed * 387) % 1) * width + Math.sin(t * Math.PI * 2 + i) * 26;
      y = t * height;
      size = i % 3 === 0 ? 3 : 2;
      color = i % 2 === 0 ? '230,248,255' : '188,228,255';
      alpha = Math.sin(t * Math.PI) * 0.65;
    } else if (mode === 'embers') {
      x = ((seed * 521) % 1) * width + Math.sin(t * Math.PI * 3 + i) * 18;
      y = height * (1 - t);
      size = i % 4 === 0 ? 3 : 2;
      color = i % 2 === 0 ? '255,196,92' : '255,126,64';
      alpha = Math.sin(t * Math.PI) * 0.72;
    } else if (mode === 'fireflies') {
      x = ((seed * 431) % 1) * width + Math.sin(now / 1400 + i * 2.1) * 24;
      y = ((seed * 733) % 1) * height + Math.cos(now / 1700 + i * 1.7) * 16;
      size = 2;
      color = i % 2 === 0 ? '184,255,148' : '255,236,138';
      alpha = (0.25 + 0.55 * (0.5 + 0.5 * Math.sin(now / 520 + i * 3.1)));
    } else if (mode === 'sparks') {
      x = ((seed * 613) % 1) * width + Math.sin(t * Math.PI * 4 + i) * 12;
      y = height * (0.15 + 0.75 * (1 - t));
      size = 2;
      color = '136,238,255';
      alpha = Math.sin(t * Math.PI) * 0.78;
    } else if (mode === 'void') {
      x = ((seed * 491) % 1) * width + Math.cos(t * Math.PI * 2 + i) * 18;
      y = height * (1 - t);
      size = i % 3 === 0 ? 3 : 2;
      color = i % 2 === 0 ? '210,164,255' : '142,226,255';
      alpha = Math.sin(t * Math.PI) * 0.6;
    } else {
      // mist / dust drifting slowly horizontally
      x = ((t + (seed % 1)) % 1) * width;
      y = ((seed * 617) % 1) * height + Math.sin(t * Math.PI * 2 + i) * 10;
      size = 2;
      color = mode === 'dust' ? '248,224,174' : '196,238,224';
      alpha = Math.sin(t * Math.PI) * 0.45;
    }
    ctx.fillStyle = `rgba(${color}, ${alpha.toFixed(2)})`;
    ctx.fillRect(Math.round(x), Math.round(y), size, size);
  }
  ctx.restore();
}
