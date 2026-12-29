/**
 * Retina HD Smooth Spine2D 2-Bone IK Core
 * Used for Lucia Skin · Big Fat Whale-Girl V2 (HD Non-Pixel Spine2D Edition)
 * Zero nearest-neighbor rotation shear ("no moving cross"), zero blur, crisp HiDPI anti-aliased rendering.
 */

export function clamp(v, a, b) { return Math.max(a, Math.min(b, v)); }
export function lerp(a, b, t) { return a + (b - a) * t; }
export function easeOutCubic(t) { return 1 - Math.pow(1 - clamp(t, 0, 1), 3); }
export function easeOutExpo(t) { t = clamp(t, 0, 1); return t >= 1 ? 1 : 1 - Math.pow(2, -10 * t); }
export function easeOutBack(t) {
  t = clamp(t, 0, 1);
  const c1 = 1.75, c3 = c1 + 1;
  return 1 + c3 * Math.pow(t - 1, 3) + c1 * Math.pow(t - 1, 2);
}
export function easeInOutQuad(t) { t = clamp(t, 0, 1); return t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2; }
export function easeInOutSine(t) { t = clamp(t, 0, 1); return -(Math.cos(Math.PI * t) - 1) / 2; }

/**
 * Exact Analytical 2-Bone IK Solver.
 * bendDir = -1 bends knee forward (+x when facing right).
 */
export function solve2BoneIK(hx, hy, fx, fy, L1, L2, bendDir = -1) {
  const dx = fx - hx;
  const dy = fy - hy;
  const d = Math.hypot(dx, dy);
  const minD = Math.abs(L1 - L2) + 0.01;
  const maxD = L1 + L2 - 0.01;
  const dc = clamp(d, minD, maxD);
  const base = Math.atan2(dy, dx);
  const cosA = clamp((L1 * L1 + dc * dc - L2 * L2) / (2 * L1 * dc), -1, 1);
  const alpha = Math.acos(cosA);
  const theta1 = base + bendDir * alpha;
  const kx = hx + Math.cos(theta1) * L1;
  const ky = hy + Math.sin(theta1) * L1;
  const theta2 = Math.atan2(fy - ky, fx - kx);
  return { theta1, kx, ky, theta2 };
}

/**
 * Draw a 4x HD smooth RGBA modular part onto a Retina Canvas in logical stage coordinates.
 * Smooth high-quality interpolation eliminates nearest-neighbor rotation shear completely!
 */
export function drawHdPart(ctx, img, px, py, rot = 0, pivotX = 0.5, pivotY = 0.5, sx = 1, sy = 1, hdScale = 4) {
  if (!img || !img.complete || img.naturalWidth === 0) return;
  const w = img.naturalWidth / hdScale;
  const h = img.naturalHeight / hdScale;
  ctx.save();
  ctx.translate(px, py);
  if (rot) ctx.rotate(rot);
  if (sx !== 1 || sy !== 1) ctx.scale(sx, sy);
  ctx.imageSmoothingEnabled = true;
  ctx.imageSmoothingQuality = 'high';
  ctx.drawImage(img, -w * pivotX, -h * pivotY, w, h);
  ctx.restore();
}

/**
 * Render an HD smooth Spine2D skeleton directly onto the target Retina Canvas with soft ground shadow.
 */
export function drawHdRig(ctx, drawSkeletonFn, opts) {
  const {
    x = 0,
    y = 0,
    unitScale = 1,
    alpha = 1,
    facing = 1,
    drawShadow = true,
    groundY = null,
  } = opts;

  if (drawShadow && ctx) {
    const sy = groundY !== null ? groundY : y;
    const lift = Math.max(0, sy - y);
    const shScale = Math.max(0.50, 1 - lift / 130);
    ctx.save();
    ctx.globalAlpha *= alpha * shScale;
    const grad = ctx.createRadialGradient(x, sy + 2.5 * unitScale, 2 * unitScale, x, sy + 2.5 * unitScale, 25 * unitScale * shScale);
    grad.addColorStop(0, 'rgba(6, 12, 32, 0.56)');
    grad.addColorStop(0.65, 'rgba(6, 12, 32, 0.28)');
    grad.addColorStop(1, 'rgba(6, 12, 32, 0)');
    ctx.fillStyle = grad;
    ctx.beginPath();
    ctx.ellipse(x, sy + 2.5 * unitScale, 26 * unitScale * shScale, 7.0 * unitScale * shScale, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  if (ctx) {
    ctx.save();
    ctx.globalAlpha *= alpha;
    ctx.translate(x, y);
    ctx.scale(facing * unitScale, unitScale);
    ctx.imageSmoothingEnabled = true;
    ctx.imageSmoothingQuality = 'high';
    drawSkeletonFn(ctx);
    ctx.restore();
  }
}
