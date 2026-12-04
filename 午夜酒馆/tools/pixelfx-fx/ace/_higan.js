// 王牌小队 · 红叶（NO.E11 · 燃血凝刃 / 彼岸红伞）专用视觉母题库：
//   1. 朱漆描金配色（黑漆底 #140307 → 朱砂绯红 #e62832 → 丹霞橙红 #ff6b45 → 泥金 #f5bd4f → 白金高光）
//   2. 曼珠沙华（彼岸花）：6 簇波状反卷细瓣 + 18~24 根细长弧形反卷花丝 + 顶端泥金花药微光（严禁做成圆形五瓣樱花！）
//   3. 彼岸和伞（日式油纸竹骨红伞）：10 根黑漆朱骨、泥金石突伞顶、绯红流苏、油纸透光与伞尖滴落血珠
//   4. 飘散花丝与燃血露珠物理模拟（Filaments）
import { clamp, lerp, smooth, ease, TAU, WHITE, hex, mix } from "../../core/index.js";

/** 朱漆燃血主色阶（8 阶：黑漆底 → 深胭脂 → 朱砂红 → 炽丹红 → 泥金 → 浅金 → 白） */
export const VERMILION = [
  "#140307",
  "#38060e",
  "#740d18",
  "#b81824",
  "#ef3230",
  "#ff6e42",
  "#ffd078",
  "#ffffff",
];

/** 泥金伞骨与花药色阶（6 阶：古铜暗影 → 泥金 → 耀金 → 象牙白） */
export const GILDED = [
  "#221006",
  "#54290c",
  "#995416",
  "#dc9528",
  "#ffd569",
  "#fff7dc",
];

/** 燃血火星色阶（头 → 尾） */
export const BLOOD_SPARKS = ["#fff6d6", "#ffd06b", "#ff5638", "#a81420"];

/** 黑漆描边色 */
export const LACQUER = hex("#110206");

/** 真半透明 1px 连续像素线（淡出时保持丝滑，不碎成抖动虚线） */
export function bline(p, x0, y0, x1, y1, c, a = 1) {
  const n = Math.max(1, Math.ceil(Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0))));
  const fc = typeof c === "function", fa = typeof a === "function";
  for (let i = 0; i <= n; i++) {
    const u = i / n;
    const k = fa ? a(u) : a;
    if (k <= 0.02) continue;
    p.blend(
      Math.round(x0 + (x1 - x0) * u),
      Math.round(y0 + (y1 - y0) * u),
      fc ? c(u) : c,
      Math.min(1, k)
    );
  }
}

/** 二次贝塞尔曲线绘制（用于细长反卷的彼岸花花丝与伞骨弧线） */
export function quadCurve(p, x0, y0, cx, cy, x1, y1, c, a = 1, sy = 1, oy = 0) {
  const est = Math.hypot(cx - x0, (cy - y0) * sy) + Math.hypot(x1 - cx, (y1 - cy) * sy);
  const steps = Math.max(4, Math.ceil(est * 1.35));
  const fc = typeof c === "function", fa = typeof a === "function";
  let lastKey = -1;
  for (let i = 0; i <= steps; i++) {
    const u = i / steps, inv = 1 - u;
    const x = inv * inv * x0 + 2 * inv * u * cx + u * u * x1;
    const y = oy + (inv * inv * (y0 - oy) + 2 * inv * u * (cy - oy) + u * u * (y1 - oy)) * sy;
    const X = Math.round(x), Y = Math.round(y);
    const key = (X + 1024) * 4096 + (Y + 1024);
    if (key === lastKey) continue;
    lastKey = key;
    const k = fa ? a(u) : a;
    if (k > 0.02) p.blend(X, Y, fc ? c(u) : c, Math.min(1, k));
  }
}

/**
 * 曼珠沙华（彼岸花）花冠绘制：
 *   - 6 簇放射伞形花序，绝无圆润樱花瓣轮廓！
 *   - 内圈 6×3 片细窄波状反卷花被片（深朱砂描黑漆底）
 *   - 外圈 6×3=18 根修长优雅的弧形反卷花丝（随 unfurl 0..1 向外舒展卷曲，尖端挂 1px 泥金/白金花药微光）
 *   - sy < 1 时可压扁成地面透视彼岸花法阵；keep(ang) 支持前后半圈分层包裹角色。
 */
export function drawHiganbana(p, cx, cy, r, rot, C, G, k = 1, opts = {}) {
  if (k <= 0.02 || r < 2) return;
  const sy = opts.sy ?? 1;
  const unfurl = clamp(opts.unfurl ?? 1, 0, 1.15);
  const hot = opts.hot ?? 0;
  const keep = opts.keep ?? null;
  const clusters = opts.clusters ?? 6;
  const curlSign = opts.curlSign ?? 1;

  // 1) 内圈细长反卷花被片（每簇 3 片尖柳叶弧，托住花心）
  const tepalR = r * 0.48 * Math.min(1, unfurl * 1.18);
  for (let cl = 0; cl < clusters; cl++) {
    const baseA = rot + (cl / clusters) * TAU;
    if (keep && !keep(baseA)) continue;
    for (let j = -1; j <= 1; j++) {
      const a0 = baseA + j * 0.16;
      const aMid = a0 + j * 0.08 * curlSign;
      const aTip = a0 - j * 0.12 * curlSign;
      const rr = tepalR * (j === 0 ? 1.05 : 0.86);
      const mx = cx + Math.cos(aMid) * rr * 0.56;
      const my = cy + Math.sin(aMid) * rr * 0.56;
      const tx = cx + Math.cos(aTip) * rr;
      const ty = cy + Math.sin(aTip) * rr;
      // 黑漆底衬 1px 偏移增强像素可读性
      if (sy > 0.5 && k > 0.35) {
        quadCurve(p, cx, cy + 1, mx, my + 1, tx, ty + 1, C[0], k * 0.55, sy, cy + 1);
      }
      quadCurve(
        p, cx, cy, mx, my, tx, ty,
        (u) => (hot > 0.5 ? WHITE : u < 0.4 ? C[5] : u < 0.8 ? C[4] : C[3]),
        (u) => k * (0.95 - u * 0.25),
        sy, cy
      );
    }
  }

  // 2) 标志性细长反卷花丝（每簇 3 根不同弧度与长度的蛛腿状花丝 + 顶端泥金花药点）
  const specs = [
    { off: -0.19, len: 0.92, bend: -0.34, hook: 0.26 },
    { off: 0.00,  len: 1.06, bend:  0.22, hook: -0.32 },
    { off: 0.19,  len: 0.86, bend:  0.38, hook: -0.22 },
  ];
  for (let cl = 0; cl < clusters; cl++) {
    const baseA = rot + (cl / clusters) * TAU;
    if (keep && !keep(baseA)) continue;
    for (let si = 0; si < specs.length; si++) {
      const sp = specs[si];
      const L = r * sp.len * unfurl;
      if (L < 2) continue;
      const aStart = baseA + sp.off;
      // 中段先向一侧优雅弓起，末端反向卷钩（典型曼珠沙华花丝曲线）
      const aCtrl = aStart + sp.bend * curlSign * (0.45 + 0.55 * unfurl);
      const aEnd = aStart + (sp.bend * 0.35 + sp.hook) * curlSign * unfurl;
      const x0 = cx + Math.cos(aStart) * (r * 0.08);
      const y0 = cy + Math.sin(aStart) * (r * 0.08);
      const qx = cx + Math.cos(aCtrl) * (L * 0.62);
      const qy = cy + Math.sin(aCtrl) * (L * 0.62);
      const x1 = cx + Math.cos(aEnd) * L;
      const y1 = cy + Math.sin(aEnd) * L;

      quadCurve(
        p, x0, y0, qx, qy, x1, y1,
        (u) => (hot > 0.55 ? WHITE : u < 0.25 ? C[6] : u < 0.72 ? C[4] : C[5]),
        (u) => k * (0.55 + 0.45 * Math.sin(Math.min(1, u * 1.15) * Math.PI * 0.85)),
        sy, cy
      );

      // 花丝顶端泥金花药（Anther）微光点
      const ax = Math.round(x1);
      const ay = Math.round(cy + (y1 - cy) * sy);
      const antherCol = hot > 0.35 || si === 1 ? WHITE : G[4];
      p.blend(ax, ay, antherCol, Math.min(1, k * 1.1));
      if (r >= 22 && k > 0.35) {
        p.light(ax, ay, G[4], 0.45 * k);
      }
    }
  }

  // 3) 花蕊中心：黑漆托底 + 泥金六星蕊心
  if (!keep) {
    const coreR = Math.max(1.5, r * 0.11);
    p.disc(cx, cy, coreR + 1, C[0], 0.65 * k);
    p.disc(cx, cy, coreR, hot > 0.3 ? WHITE : G[4], 0.9 * k);
    p.glow(cx, cy, Math.min(36, r * 0.65 + 6), C[4], 0.28 * k);
  }
}

/**
 * 飘散的彼岸花丝与燃血露珠模拟：
 *   kind 0 = 细长弧形花丝（带泥金花药头，随气流旋转飘散，绝非圆花瓣！）
 *   kind 1 = 绯红血珠（水滴形 + 高光点，可反重力上升献祭，也可受重力滴落溅开）
 */
export class Filaments {
  constructor(rng, { gravity = -24, drag = 2.6, sway = 24, floor = Infinity } = {}) {
    this.R = rng;
    this.list = [];
    this.g = gravity;
    this.drag = drag;
    this.sway = sway;
    this.floor = floor;
  }

  addFilament(x, y, vx, vy, life, len = 7, delay = 0, gold = false) {
    const R = this.R;
    this.list.push({
      kind: 0, x, y, vx, vy, life, max: life, len, delay, gold,
      ang: R.range(0, TAU), va: R.range(-7, 7),
      curl: R.range(0.35, 0.75) * R.sign(),
      ph: R.range(0, TAU), age: 0, gScale: 1,
    });
  }

  addDrop(x, y, vx, vy, life, size = 1.4, delay = 0, gScale = 1) {
    const R = this.R;
    this.list.push({
      kind: 1, x, y, vx, vy, life, max: life, len: size, delay,
      ph: R.range(0, TAU), age: 0, gScale, splashed: false,
    });
  }

  update(dt) {
    for (let i = this.list.length - 1; i >= 0; i--) {
      const q = this.list[i];
      if (q.delay > 0) { q.delay -= dt; continue; }
      q.age += dt;
      q.life -= dt;
      if (q.life <= 0) { this.list.splice(i, 1); continue; }
      const d = Math.exp(-this.drag * dt);
      q.vx *= d;
      q.vy = q.vy * d + this.g * q.gScale * dt;
      const slow = clamp(1 - Math.hypot(q.vx, q.vy) / 130);
      q.x += (q.vx + Math.sin(q.ph + q.age * 5.5) * this.sway * slow * (q.kind === 0 ? 1 : 0.35)) * dt;
      q.y += q.vy * dt;
      if (q.y >= this.floor) {
        q.y = this.floor;
        if (q.kind === 1) {
          q.life = Math.min(q.life, 0.08);
          q.vx *= 0.2;
          q.vy = 0;
          q.splashed = true;
        } else {
          q.vy = 0;
          q.vx *= 0.45;
          q.va *= 0.7;
        }
      }
      if (q.kind === 0) q.ang += q.va * dt * (0.35 + 0.65 * (1 - slow));
    }
  }

  draw(p, C, G) {
    for (const q of this.list) {
      if (q.delay > 0) continue;
      const a = Math.min(1, q.age / 0.035) * Math.min(1, q.life / Math.min(0.38, q.max * 0.45));
      if (a <= 0.03) continue;
      if (q.kind === 0) {
        const L = q.len, a0 = q.ang, a1 = a0 + q.curl;
        const x0 = q.x - Math.cos(a0) * L * 0.48, y0 = q.y - Math.sin(a0) * L * 0.48;
        const mx = q.x + Math.cos(a0 + q.curl * 0.45) * L * 0.12, my = q.y + Math.sin(a0 + q.curl * 0.45) * L * 0.12;
        const x1 = q.x + Math.cos(a1) * L * 0.55, y1 = q.y + Math.sin(a1) * L * 0.55;
        quadCurve(p, x0, y0, mx, my, x1, y1, q.gold ? G[4] : C[4], a);
        // 顶端泥金花药亮点
        p.blend(Math.round(x1), Math.round(y1), q.gold ? WHITE : G[4], Math.min(1, a * 1.15));
        if (a > 0.45) p.light(Math.round(x1), Math.round(y1), q.gold ? G[4] : C[4], 0.3 * a);
      } else {
        // 血珠：落地瞬间变小横纹水花，空中为带尖尾的水滴 + 1px 高光
        if (q.splashed) {
          p.blend(Math.round(q.x - 2), Math.round(q.y), C[4], a * 0.8);
          p.blend(Math.round(q.x + 2), Math.round(q.y), C[4], a * 0.8);
          p.blend(Math.round(q.x), Math.round(q.y - 1), G[4], a * 0.7);
          continue;
        }
        const sp = Math.hypot(q.vx, q.vy) || 1;
        const tx = -(q.vx / sp) * (1.2 + q.len * 1.1), ty = -(q.vy / sp) * (1.2 + q.len * 1.1);
        bline(p, q.x + tx, q.y + ty, q.x, q.y, C[3], a * 0.75);
        p.disc(q.x, q.y, q.len, C[4], a * 0.95);
        p.blend(Math.round(q.x), Math.round(q.y), C[5], a);
        if (q.len >= 1.1 && a > 0.4) {
          p.blend(Math.round(q.x - 0.5), Math.round(q.y - 0.5), WHITE, a * 0.85);
        }
        p.glow(q.x, q.y, 4, C[4], 0.25 * a);
      }
    }
  }
}

/**
 * 彼岸红伞（日式油纸竹骨和伞）像素绘制器：
 *   - (cx, cy) 为伞盖中心，tilt 为伞轴倾角（弧度，正值向右前倾挡招），open 为开伞度 (0.12..1.08)
 *   - spin 为伞面绕伞轴旋转角，ribs=10 根黑漆朱红竹骨，返回 10 个伞骨尖端屏幕坐标供生成滴落血珠！
 */
export function drawWagasa(p, cx, cy, R, open, tilt, spin, C, G, a = 1, flash = 0) {
  if (a <= 0.02 || R < 4) return [];
  const ux = Math.sin(tilt), uy = -Math.cos(tilt); // 伞顶朝向（向上偏右/左）
  const px = Math.cos(tilt), py = Math.sin(tilt);  // 伞面横向轴
  const spread = clamp(open, 0.1, 1.15);
  const radX = R * spread;
  const coneH = R * (0.42 - 0.14 * Math.min(1, spread)); // 撑开时伞盖略微压平，合拢时修长
  const rimSquash = 0.34; // 椭圆透视比

  const apexX = cx + ux * (coneH * 0.68);
  const apexY = cy + uy * (coneH * 0.68);
  const rimCx = cx - ux * (coneH * 0.32);
  const rimCy = cy - uy * (coneH * 0.32);

  // 1) 伞柄（黑漆竹柄 + 泥金箍环 + 飘动绯红双流苏），先画在伞盖下方
  const shaftLen = R * 0.96;
  const handX = apexX - ux * shaftLen;
  const handY = apexY - uy * shaftLen;
  // 黑漆描边 + 朱漆内芯伞柄
  bline(p, apexX, apexY, handX, handY, LACQUER, a * 0.95);
  bline(p, apexX + px * 0.9, apexY + py * 0.9, handX + px * 0.9, handY + py * 0.9, C[2], a * 0.9);
  // 伞柄中段与尾端泥金箍环
  const ringX = lerp(apexX, handX, 0.72), ringY = lerp(apexY, handY, 0.72);
  p.blend(Math.round(ringX), Math.round(ringY), G[4], a);
  p.blend(Math.round(handX), Math.round(handY), G[4], a);
  // 伞柄尾端双股绯红金穗流苏（随 spin 摆动）
  const swayA = Math.sin(spin * 2.2) * 3.5;
  quadCurve(p, handX, handY, handX - 3 + swayA * 0.6, handY + 5, handX - 4 + swayA, handY + 10, C[4], a * 0.9);
  quadCurve(p, handX, handY, handX + 1 + swayA * 0.5, handY + 5, handX + 2 + swayA * 0.8, handY + 9, G[3], a * 0.85);

  // 计算 10 根竹骨伞尖的位置（带远近深度 z = sin(ang)）
  const N = 10;
  const tips = [];
  for (let i = 0; i < N; i++) {
    const ang = spin + (i / N) * TAU;
    const ca = Math.cos(ang), sa = Math.sin(ang);
    const tx = rimCx + px * (ca * radX) - ux * (sa * radX * rimSquash * 0.25);
    const ty = rimCy + py * (ca * radX) + (-uy) * (sa * radX * rimSquash);
    tips.push({ x: tx, y: ty, ca, sa, ang });
  }

  // 2) 扇形分片绘制油纸伞面（先画背面远端面板 sa < 0，再画正面近端面板 sa >= 0）
  const order = Array.from({ length: N }, (_, i) => i).sort((i, j) => {
    const zi = Math.sin(0.5 * (tips[i].ang + tips[(i + 1) % N].ang));
    const zj = Math.sin(0.5 * (tips[j].ang + tips[(j + 1) % N].ang));
    return zi - zj;
  });

  for (const i of order) {
    const A = tips[i], B = tips[(i + 1) % N];
    const midCa = 0.5 * (A.ca + B.ca), midSa = 0.5 * (A.sa + B.sa);
    const isFront = midSa >= -0.12;
    // 左上受光亮朱砂、右侧浓郁胭脂红、内侧透出暗红竹影；闪白格挡帧提亮至泥金白
    let panelCol = midCa < -0.2 ? C[5] : midCa < 0.35 ? C[4] : C[3];
    if (!isFront) panelCol = C[2];
    if (flash > 0.15) panelCol = mix(panelCol, flash > 0.55 ? WHITE : G[4], clamp(flash));

    // 用扇形栅格填充每一折油纸伞面，伞缘带微弧内凹（和伞张力弧口）
    const stepsU = Math.max(5, Math.ceil(radX * 0.48));
    const stepsV = Math.max(8, Math.ceil(R * 0.55));
    for (let v = 0; v <= stepsV; v++) {
      const fv = v / stepsV;
      // 伞缘内收弧口（scallop）
      const scallop = 1 - 0.08 * Math.sin( (v === stepsV ? 0 : 0) );
      void scallop;
      const ex = lerp(A.x, B.x, 0.5), ey = lerp(A.y, B.y, 0.5);
      const rimPullX = lerp(ex, apexX, 0.08), rimPullY = lerp(ey, apexY, 0.08);
      for (let u = 0; u <= stepsU; u++) {
        const fu = u / stepsU;
        // 二次插值出带折扇弧口的边缘点
        const inv = 1 - fu;
        const bx = inv * inv * A.x + 2 * inv * fu * rimPullX + fu * fu * B.x;
        const by = inv * inv * A.y + 2 * inv * fu * rimPullY + fu * fu * B.y;
        const qx = Math.round(lerp(apexX, bx, fv));
        const qy = Math.round(lerp(apexY, by, fv));
        // 靠近伞顶一圈黑漆油纸箍（蛇目纹 / 伞顶黑漆圈）
        const col = fv < 0.16 ? C[0] : fv < 0.23 ? G[3] : fv > 0.93 ? C[1] : panelCol;
        const alpha = a * (isFront ? 0.92 : 0.72);
        p.blend(qx, qy, col, alpha);
      }
    }

    // 伞缘黑漆描边
    const mx = lerp(0.5 * (A.x + B.x), apexX, 0.09);
    const my = lerp(0.5 * (A.y + B.y), apexY, 0.09);
    quadCurve(p, A.x, A.y, mx, my, B.x, B.y, flash > 0.5 ? WHITE : C[0], a * 0.95);
  }

  // 3) 10 根放射竹骨（黑漆底线 + 正面泥金/深绯竹骨高光 + 伞尖泥金珠点）
  for (const tp of tips) {
    const frontRib = tp.sa >= -0.05;
    const ribCol = flash > 0.45 ? WHITE : frontRib ? (tp.ca < 0 ? G[3] : C[1]) : C[0];
    const ctrlX = lerp(apexX, tp.x, 0.52) + ux * (coneH * 0.14);
    const ctrlY = lerp(apexY, tp.y, 0.52) + uy * (coneH * 0.14);
    quadCurve(p, apexX, apexY, ctrlX, ctrlY, tp.x, tp.y, ribCol, a * (frontRib ? 0.95 : 0.55));
    // 伞骨尖端泥金包角小点
    p.blend(Math.round(tp.x), Math.round(tp.y), flash > 0.3 ? WHITE : G[4], a);
  }

  // 4) 伞面受光侧手绘一朵小巧的白金/绯红彼岸花纹（呼应红叶立绘伞面花纹！）
  if (spread > 0.65) {
    const crestX = lerp(apexX, rimCx - px * radX * 0.32, 0.56);
    const crestY = lerp(apexY, rimCy - py * radX * 0.32, 0.56);
    for (let k = 0; k < 5; k++) {
      const ca = -0.8 + k * 0.42;
      const lx = crestX + Math.cos(ca) * (R * 0.18 * spread);
      const ly = crestY + Math.sin(ca) * (R * 0.13 * spread);
      bline(p, crestX, crestY, lx, ly, G[5], a * 0.78);
    }
  }

  // 5) 泥金伞顶石突（Finial Spike）与柔光气场
  const spikeX = apexX + ux * 4.5, spikeY = apexY + uy * 4.5;
  bline(p, apexX, apexY, spikeX, spikeY, flash > 0.3 ? WHITE : G[4], a);
  p.blend(Math.round(spikeX), Math.round(spikeY), WHITE, a);
  p.glow(cx, cy, R * spread * 1.05 + 8, C[4], (0.28 + flash * 0.35) * a);

  return tips;
}
