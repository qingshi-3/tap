import { mkdir, writeFile } from 'node:fs/promises';
import { deflateSync } from 'node:zlib';
import { EXPEDITION_LEVELS } from '../dist/js/expedition-data.js';
import { LEVELS } from '../dist/js/levels.js';

// Exact world-space canonical 16:9 boardRects [u0, v0, u1, v1] and topScale
export const NATIVE_MAP_SPECS = {
  'border-01': {
    columns: 9, rows: 5, topScale: 0.94,
    boardRect: [0.1115, 0.2236, 0.8885, 0.7348],
    tiles: EXPEDITION_LEVELS.find(l => l.id === 'border-01').tiles,
  },
  'road-01': {
    columns: 11, rows: 7, topScale: 0.94,
    boardRect: [0.0926, 0.1602, 0.9074, 0.7790],
    tiles: EXPEDITION_LEVELS.find(l => l.id === 'road-01').tiles,
  },
  'frost-01': {
    columns: 13, rows: 7, topScale: 0.94,
    boardRect: [0.0784, 0.1923, 0.9216, 0.7308],
    tiles: EXPEDITION_LEVELS.find(l => l.id === 'frost-01').tiles,
  },
  'terrain-detour': {
    columns: 9, rows: 5, topScale: 0.90,
    boardRect: [0.1115, 0.2236, 0.8885, 0.7348],
    tiles: LEVELS.find(l => l.id === 'terrain-detour').map.tiles,
  },
};

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) {
    c ^= buf[i];
    for (let k = 0; k < 8; k++) c = (c >>> 1) ^ (c & 1 ? 0xedb88320 : 0);
  }
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4); len.writeUInt32BE(data.length, 0);
  const t = Buffer.from(type, 'ascii');
  const crc = Buffer.alloc(4); crc.writeUInt32BE(crc32(Buffer.concat([t, data])), 0);
  return Buffer.concat([len, t, data, crc]);
}

function encodePng(w, h, rgba) {
  const raw = Buffer.alloc(h * (1 + w * 4));
  for (let y = 0; y < h; y++) {
    raw[y * (1 + w * 4)] = 0;
    rgba.copy(raw, y * (1 + w * 4) + 1, y * w * 4, (y + 1) * w * 4);
  }
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(w, 0); ihdr.writeUInt32BE(h, 4);
  ihdr[8] = 8; ihdr[9] = 6; ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;
  return Buffer.concat([
    Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]),
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', deflateSync(raw, { level: 6 })),
    pngChunk('IEND', Buffer.alloc(0)),
  ]);
}

function ptInQuad(px, py, pts) {
  let inside = false;
  for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) {
    const xi = pts[i][0], yi = pts[i][1], xj = pts[j][0], yj = pts[j][1];
    if (((yi > py) !== (yj > py)) && (px < (xj - xi) * (py - yi) / ((yj - yi) || 1e-9) + xi)) inside = !inside;
  }
  return inside;
}

function renderBlueprint(spec, W = 1280, H = 720) {
  const rgba = Buffer.alloc(W * H * 4);
  const setPx = (x, y, r, g, b) => {
    if (x < 0 || x >= W || y < 0 || y >= H) return;
    const i = (y * W + x) * 4;
    rgba[i] = r; rgba[i + 1] = g; rgba[i + 2] = b; rgba[i + 3] = 255;
  };
  // Fill outer scenic apron with dark slate-green/cliff backdrop tone
  for (let y = 0; y < H; y++) for (let x = 0; x < W; x++) setPx(x, y, 24, 34, 42);

  const [u0, v0, u1, v1] = spec.boardRect;
  const centerX = W * (u0 + u1) / 2;
  const halfW = W * (u1 - u0) / 2;
  const topY = H * v0;
  const botY = H * v1;
  const bpt = (gx, gy) => {
    const depth = gy / spec.rows;
    const scale = spec.topScale + (1 - spec.topScale) * depth;
    return [centerX + (gx / spec.columns - 0.5) * halfW * 2 * scale, topY + (botY - topY) * depth];
  };

  const tileMap = new Map((spec.tiles || []).map(t => [`${t.x},${t.y}`, t.type]));

  // Draw board cells
  for (let gy = 0; gy < spec.rows; gy++) {
    for (let gx = 0; gx < spec.columns; gx++) {
      const pts = [bpt(gx, gy), bpt(gx + 1, gy), bpt(gx + 1, gy + 1), bpt(gx, gy + 1)];
      const minX = Math.max(0, Math.floor(Math.min(...pts.map(p => p[0]))));
      const maxX = Math.min(W - 1, Math.ceil(Math.max(...pts.map(p => p[0]))));
      const minY = Math.max(0, Math.floor(Math.min(...pts.map(p => p[1]))));
      const maxY = Math.min(H - 1, Math.ceil(Math.max(...pts.map(p => p[1]))));
      const type = tileMap.get(`${gx},${gy}`) || 'open';
      const alt = (gx + gy) % 2;
      let col;
      if (type === 'wall') col = [180, 48, 44]; // RED = IMPASSABLE WALL / CLIFF / CHASM OBSTACLE
      else if (type === 'rough') col = [196, 152, 58]; // AMBER = ROUGH TERRAIN (RUBBLE / DEEP SNOW / FORD)
      else if (type === 'outpost') col = [52, 198, 224]; // CYAN = MANA OUTPOST SHRINE
      else col = alt ? [116, 134, 108] : [132, 150, 122]; // SAGE = OPEN WALKABLE BATTLEFIELD FLOOR

      for (let y = minY; y <= maxY; y++) {
        for (let x = minX; x <= maxX; x++) {
          if (!ptInQuad(x, y, pts)) continue;
          // Crisp 2px cell border
          const nearEdge = !ptInQuad(x - 2, y, pts) || !ptInQuad(x + 2, y, pts) || !ptInQuad(x, y - 2, pts) || !ptInQuad(x, y + 2, pts);
          if (nearEdge) setPx(x, y, Math.max(0, col[0] - 32), Math.max(0, col[1] - 32), Math.max(0, col[2] - 32));
          else setPx(x, y, col[0], col[1], col[2]);
        }
      }
      // For walls, also add a subtle upper elevation block (3/4 perspective extrusion hint)
      if (type === 'wall') {
        const lift = Math.round((botY - topY) / spec.rows * 0.28);
        const topPts = pts.map(([px, py]) => [px, py - lift]);
        const tMinY = Math.max(0, Math.floor(Math.min(...topPts.map(p => p[1]))));
        for (let y = tMinY; y <= maxY; y++) {
          for (let x = minX; x <= maxX; x++) {
            if (ptInQuad(x, y, topPts)) setPx(x, y, 224, 84, 72);
          }
        }
      }
    }
  }
  return encodePng(W, H, rgba);
}

const outDir = '/Users/qingshi/.gemini/antigravity/brain/f8063ce2-133a-4b75-beb6-b34eeb18862f/scratch/blueprints';
await mkdir(outDir, { recursive: true });
for (const [id, spec] of Object.entries(NATIVE_MAP_SPECS)) {
  const png = renderBlueprint(spec);
  await writeFile(`${outDir}/${id}.png`, png);
  console.log(`Wrote blueprint ${id}.png (${png.length} bytes)`);
}
