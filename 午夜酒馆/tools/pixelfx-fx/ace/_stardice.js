// 王牌小队 · 洛蒂「星骰千金 · 星骰」共享调色板与 3D 等轴像素星骰图元库（_stardice.js）
// 视觉母题：草莓霓虹粉（Berry Pink）× 香槟星金（Champagne Gold）× 立体三面等轴六面骰（带真实像素点数与六星王冠面）。
import { ramp, hex, mix, WHITE, TAU } from "../../core/index.js";
import { bline } from "./_higan.js";
import { blendPoly } from "./_lib.js";

export const BERRY_PINK = ramp(["#210615", "#4d0f2d", "#8f1d52", "#d93879", "#ff69a1", "#ffadd0", "#ffebf4", "#ffffff"]);
export const CHAMPAGNE_GOLD = ramp(["#291905", "#5e3b0c", "#ab6f18", "#eba82a", "#ffd966", "#fff1b8", "#ffffff"]);
export const DICE_CYAN = ramp(["#082230", "#175673", "#36a6cc", "#7be8ff", "#d9fbff"]);

export const DICE_SPARKS = [
  hex("#ffffff"),
  hex("#ffd966"),
  hex("#ff69a1"),
  hex("#7be8ff"),
  hex("#eba82a"),
];

// 绘制立体等轴像素六面星骰（包含顶面高光 + 左面粉红 + 右面深玫金 + 顶面像素点数/星芒）
export function drawIsoDie(p, cx, cy, r, rot, pipsTop, P, G, alpha = 1, flash = 0) {
  if (alpha <= 0.03 || r < 3) return;
  // 顶面四角（绕垂直轴旋转 rot）
  const top = [];
  const ry = r * 0.54;
  for (let i = 0; i < 4; i++) {
    const a = rot + (i / 4) * TAU;
    top.push([cx + Math.cos(a) * r, cy - r * 0.48 + Math.sin(a) * ry]);
  }
  // 找出最靠前下方的三个顶点构建左右两个可见立面
  const h = r * 0.92;
  const idxSorted = [0, 1, 2, 3].sort((a, b) => top[b][1] - top[a][1]);
  const frontIdx = idxSorted[0];
  const leftIdx = (frontIdx + 1) % 4;
  const rightIdx = (frontIdx + 3) % 4;
  const L = top[leftIdx][0] < top[rightIdx][0] ? top[leftIdx] : top[rightIdx];
  const Rpt = top[leftIdx][0] < top[rightIdx][0] ? top[rightIdx] : top[leftIdx];
  const F = top[frontIdx];

  const colTop = flash > 0 ? WHITE : mix(G[5], WHITE, 0.35);
  const colLeft = flash > 0 ? mix(P[4], WHITE, flash * 0.7) : P[4];
  const colRight = flash > 0 ? mix(P[3], WHITE, flash * 0.7) : P[2];
  const edgeCol = G[4];

  // 左立面、右立面、顶面
  blendPoly(p, [L, F, [F[0], F[1] + h], [L[0], L[1] + h]], colLeft, alpha * 0.95);
  blendPoly(p, [F, Rpt, [Rpt[0], Rpt[1] + h], [F[0], F[1] + h]], colRight, alpha * 0.95);
  blendPoly(p, top, colTop, alpha * 0.98);

  // 镶金棱边
  for (let i = 0; i < 4; i++) {
    const [x0, y0] = top[i], [x1, y1] = top[(i + 1) % 4];
    bline(p, x0, y0, x1, y1, edgeCol, alpha * 0.92);
  }
  bline(p, F[0], F[1], F[0], F[1] + h, G[5], alpha * 0.9);
  bline(p, L[0], L[1], L[0], L[1] + h, edgeCol, alpha * 0.85);
  bline(p, Rpt[0], Rpt[1], Rpt[0], Rpt[1] + h, edgeCol, alpha * 0.85);
  bline(p, L[0], L[1] + h, F[0], F[1] + h, edgeCol, alpha * 0.85);
  bline(p, Rpt[0], Rpt[1] + h, F[0], F[1] + h, edgeCol, alpha * 0.85);

  // 顶面像素点数 / 6 点大满贯金星
  const tcx = Math.round(cx), tcy = Math.round(cy - r * 0.48);
  const pipCol = pipsTop >= 6 ? P[3] : P[2];
  if (pipsTop >= 6 || r < 7) {
    p.blend(tcx, tcy, P[3], alpha);
    if (r >= 6) {
      p.blend(tcx - 2, tcy, P[4], alpha * 0.9);
      p.blend(tcx + 2, tcy, P[4], alpha * 0.9);
      p.blend(tcx, tcy - 1, P[4], alpha * 0.9);
      p.blend(tcx, tcy + 1, P[4], alpha * 0.9);
    }
  } else {
    const offs = pipsTop <= 1 ? [[0, 0]] : pipsTop === 2 ? [[-2, -1], [2, 1]] : [[-2, -1], [0, 0], [2, 1]];
    for (const [ox, oy] of offs) p.blend(tcx + ox, tcy + oy, pipCol, alpha);
  }
  // 侧面辅助星点
  if (r >= 8) {
    p.blend(Math.round((L[0] + F[0]) * 0.5), Math.round((L[1] + F[1]) * 0.5 + h * 0.48), G[5], alpha * 0.9);
    p.blend(Math.round((Rpt[0] + F[0]) * 0.5), Math.round((Rpt[1] + F[1]) * 0.5 + h * 0.48), G[4], alpha * 0.85);
  }
}
