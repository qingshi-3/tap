// Run after render.mjs: node tools/transition-demo/pack.mjs
// Dependencies: Node.js 22+, sharp 0.35.6 (local install or NODE_PATH).
import { strict as assert } from 'node:assert';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const sharp = createRequire(import.meta.url)('sharp');
sharp.concurrency(1);
const input = new URL('../../scratch/transition-scenes/', import.meta.url);
const output = new URL('../../assets/vfx/transitions/', import.meta.url);
const manifest = JSON.parse(readFileSync(new URL('atlas.json', input), 'utf8'));
mkdirSync(output, { recursive: true });

// Keep the flat ink and peak highlights intact. Use coarser RGB steps in faint
// light, bounding the change after alpha compositing to two levels out of 255.
// Lossless WebP avoids chroma subsampling on the single-pixel rims.
function quantize(src) {
  const pixels = Buffer.from(src);
  for (let i = 0; i < pixels.length; i += 4) {
    const a = pixels[i + 3];
    if (!a || (pixels[i] === 16 && pixels[i + 1] === 14 && pixels[i + 2] === 25)) continue;
    const step = Math.min(255, 4 << Math.floor(Math.log2(255 / a)));
    for (let j = i; j < i + 3; j++) {
      if (pixels[j] !== 255) pixels[j] = Math.min(255, Math.round(pixels[j] / step) * step);
    }
  }
  return pixels;
}

let total = 0;
for (const name of ['iris', 'slash-wipe', 'diamond-wipe']) {
  const { cols, count, mid } = manifest[name];
  const width = cols * 320, height = count / cols * 180;
  const png = readFileSync(new URL(name + '.png', input));
  const { data: src, info } = await sharp(png).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([info.width, info.height, info.channels], [width, height, 4]);
  const webp = await sharp(quantize(src), { raw: { width, height, channels: 4 } })
    .webp({ lossless: true, effort: 6 }).toBuffer();
  const decoded = await sharp(webp).ensureAlpha().raw().toBuffer({ resolveWithObject: true });
  assert.deepEqual([decoded.info.width, decoded.info.height, decoded.info.channels], [width, height, 4]);
  const dst = decoded.data;
  let maxDelta = 0;
  for (let i = 0; i < src.length; i += 4) {
    const alpha = src[i + 3];
    if (dst[i + 3] !== alpha) throw Error(name + ': alpha changed at pixel ' + i / 4);
    for (let j = i; j < i + 3; j++) maxDelta = Math.max(maxDelta, Math.abs(dst[j] - src[j]) * alpha);
  }
  assert(maxDelta <= 2 * 255, name + ': color tolerance exceeded');
  const start = Math.floor(mid / cols) * width * 180 + mid % cols * 320;
  for (let y = 0; y < 180; y++) for (let x = 0; x < 320; x++) {
    if (dst[4 * (start + y * width + x) + 3] !== 255) throw Error(name + ': scene cut is visible');
  }
  writeFileSync(new URL(name + '.webp', output), webp);
  total += webp.length;
  console.log(name, png.length, '->', webp.length, 'bytes, max RGB delta', maxDelta / 255, 'alpha verified');
}
console.log('Total WebP bytes:', total);
