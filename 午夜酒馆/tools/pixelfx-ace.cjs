#!/usr/bin/env node
'use strict';
// 王牌小队 · 自制像素特效（tools/pixelfx-fx/ace/*）独立构建与逐帧联系表（Contact Sheet）渲染验收工具
// 无需外部 pixelfx 源码目录：直接复用 js/pixelfxBundle.js 内置的 core/* 与库内模块，增量重编 ace/*，
// 并支持把任意效果渲染成放大像素 PNG 联系表 + 越界裁切（spill）检测，供逐帧看图迭代调优。
//
// 用法：
//   node tools/pixelfx-ace.cjs build
//   node tools/pixelfx-ace.cjs render ace/higan-parasol --out /tmp/parasol.png --frames 8 --cols 4 --scale 2 --opts '{}'

const fs = require('fs');
const path = require('path');
const vm = require('vm');
const zlib = require('zlib');

const ROOT = path.resolve(__dirname, '..');
const BUNDLE_PATH = path.join(ROOT, 'js', 'pixelfxBundle.js');
const CUSTOM_DIR = path.join(__dirname, 'pixelfx-fx');
const EFFECTS_JSON = path.join(__dirname, 'pixelfx-effects.json');

function parseBaseModules(bundleCode) {
  const baseMods = new Map();
  const baseOrder = [];
  const startRe = /^  __mods\[("[^"]+")\] = function\(exports, __req\) \{\n/gm;
  const starts = [];
  let m;
  while ((m = startRe.exec(bundleCode)) !== null) {
    starts.push({ id: JSON.parse(m[1]), headStart: m.index, bodyStart: m.index + m[0].length });
  }
  const footerIdx = bundleCode.indexOf('\n  const core = __req("core/index.js");');
  if (!starts.length || footerIdx < 0) {
    throw new Error('未能从 js/pixelfxBundle.js 解析模块列表');
  }
  for (let i = 0; i < starts.length; i++) {
    const cur = starts[i];
    if (cur.id.startsWith('fx/ace/')) continue;
    const nextStart = i + 1 < starts.length ? starts[i + 1].headStart : footerIdx + 1;
    const rawSlice = bundleCode.slice(cur.bodyStart, nextStart);
    const body = rawSlice.replace(/\n  \};\n$/, '');
    baseMods.set(cur.id, body);
    baseOrder.push(cur.id);
  }
  if (!baseMods.has('core/index.js')) {
    throw new Error('未能从 js/pixelfxBundle.js 解析出 core/index.js');
  }
  return { baseMods, baseOrder };
}

const norm = (fromId, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(fromId), spec));

function createConverter() {
  let reSeq = 2000;
  return function convert(id, src) {
    const deps = [];
    const tail = [];
    const req = (spec) => {
      const d = norm(id, spec);
      deps.push(d);
      return `__req(${JSON.stringify(d)})`;
    };
    let s = src;
    s = s.replace(/^import\s+([\s\S]*?)\s+from\s+["']([^"']+)["'];?[ \t]*$/gm, (m, what, spec) => {
      what = what.trim();
      const r = req(spec);
      const ns = /^\*\s+as\s+([A-Za-z_$][\w$]*)$/.exec(what);
      if (ns) return `const ${ns[1]} = ${r};`;
      const parts = [];
      let rest = what;
      const def = /^([A-Za-z_$][\w$]*)\s*(,|$)/.exec(rest);
      const tmp = `__im_${++reSeq}`;
      const lines = [`const ${tmp} = ${r};`];
      if (def && !rest.startsWith('{')) {
        lines.push(`const ${def[1]} = ${tmp}.default;`);
        rest = rest.slice(def[0].length).trim();
      }
      const named = /^\{([\s\S]*)\}$/.exec(rest);
      if (named) {
        for (const it of named[1].split(',').map((x) => x.trim()).filter(Boolean)) {
          const mm = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(it);
          if (!mm) throw new Error(`${id}: 看不懂的导入「${it}」`);
          parts.push(`${mm[1]}${mm[2] ? ': ' + mm[2] : ''}`);
        }
        lines.push(`const { ${parts.join(', ')} } = ${tmp};`);
      }
      return lines.join(' ');
    });
    s = s.replace(/^import\s+["']([^"']+)["'];?[ \t]*$/gm, (m, spec) => `${req(spec)};`);
    s = s.replace(/^export\s+\*\s+from\s+["']([^"']+)["'];?[ \t]*$/gm, (m, spec) => `Object.assign(exports, ${req(spec)});`);
    s = s.replace(/^export\s+\{([\s\S]*?)\}\s+from\s+["']([^"']+)["'];?[ \t]*$/gm, (m, list, spec) => {
      const v = `__re_${++reSeq}`;
      const out = [`const ${v} = ${req(spec)};`];
      for (const it of list.split(',').map((x) => x.trim()).filter(Boolean)) {
        const mm = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(it);
        out.push(`exports.${mm[2] || mm[1]} = ${v}.${mm[1]};`);
      }
      return out.join(' ');
    });
    s = s.replace(/^export\s+\{([\s\S]*?)\};?[ \t]*$/gm, (m, list) => {
      for (const it of list.split(',').map((x) => x.trim()).filter(Boolean)) {
        const mm = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(it);
        tail.push(`exports.${mm[2] || mm[1]} = ${mm[1]};`);
      }
      return '';
    });
    s = s.replace(/^export\s+default\s+/gm, 'exports.default = ');
    s = s.replace(/^export\s+((?:async\s+)?function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (m, kw, name) => {
      tail.push(`exports.${name} = ${name};`);
      return `${kw} ${name}`;
    });
    if (/^\s*export\s/m.test(s)) throw new Error(`${id}: 还有没转换的 export`);
    if (/^\s*import\s/m.test(s)) throw new Error(`${id}: 还有没转换的 import`);
    return { code: s + (tail.length ? '\n' + tail.join('\n') + '\n' : ''), deps };
  };
}

function buildBundle() {
  const bundleCode = fs.readFileSync(BUNDLE_PATH, 'utf8');
  const { baseMods, baseOrder } = parseBaseModules(bundleCode);
  const convert = createConverter();

  const customMods = new Map();
  const customOrder = [];

  function addCustom(id) {
    if (baseMods.has(id) || customMods.has(id)) return;
    if (!id.startsWith('fx/')) throw new Error(`未知非 fx 模块依赖: ${id}`);
    const file = path.join(CUSTOM_DIR, id.slice(3));
    if (!fs.existsSync(file)) throw new Error(`找不到自制特效模块 ${id} (${file})`);
    const { code, deps } = convert(id, fs.readFileSync(file, 'utf8'));
    customMods.set(id, ''); // guard cycles
    for (const d of deps) addCustom(d);
    customMods.set(id, code);
    customOrder.push(id);
  }

  const listed = JSON.parse(fs.readFileSync(EFFECTS_JSON, 'utf8')).effects;
  const customIds = [];
  if (fs.existsSync(CUSTOM_DIR)) {
    for (const cat of fs.readdirSync(CUSTOM_DIR).sort()) {
      const dir = path.join(CUSTOM_DIR, cat);
      if (!fs.statSync(dir).isDirectory()) continue;
      for (const f of fs.readdirSync(dir).sort()) {
        if (f.endsWith('.js') && !f.startsWith('_')) {
          customIds.push(`${cat}/${f.replace(/\.js$/, '')}`);
        }
      }
    }
  }
  for (const e of customIds) addCustom(`fx/${e}.js`);
  const effectIds = [...new Set([...listed, ...customIds])];

  const head = '/* pixelfx (https://github.com/patch-gg/pixelfx) - MIT License, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez */\n'
    + '/* 由 tools/pixelfx-ace.cjs / tools/pixelfx-build.cjs 生成，请勿手改。自制效果（ace/*）的源码在 tools/pixelfx-fx/。 */\n';
  let out = head + '(function () {\n'
    + '  const __mods = Object.create(null);\n  const __cache = Object.create(null);\n'
    + '  function __req(id) {\n    if (__cache[id]) return __cache[id].exports;\n    const m = (__cache[id] = { exports: {} });\n'
    + '    if (!__mods[id]) throw new Error("pixelfx missing module: " + id);\n    __mods[id](m.exports, __req);\n    return m.exports;\n  }\n';
  for (const id of baseOrder) {
    out += `  __mods[${JSON.stringify(id)}] = function(exports, __req) {\n${baseMods.get(id)}\n  };\n`;
  }
  for (const id of customOrder) {
    out += `  __mods[${JSON.stringify(id)}] = function(exports, __req) {\n${customMods.get(id)}\n  };\n`;
  }
  out += '  const core = __req("core/index.js");\n  const EFFECTS = {\n';
  for (const e of effectIds) out += `    ${JSON.stringify(e)}: __req(${JSON.stringify(`fx/${e}.js`)}),\n`;
  out += '  };\n  if (typeof window !== "undefined") { window.MT = window.MT || {}; window.MT.PixelFX = Object.assign({}, core, { EFFECTS }); }\n})();\n';

  fs.writeFileSync(BUNDLE_PATH, out);
  console.log(`→ js/pixelfxBundle.js 已更新：基础模块 ${baseOrder.length} 个 + 自制模块 ${customOrder.length} 个，共导出 ${effectIds.length} 个效果（ace 自制 ${customIds.length} 个）`);
}

// Pure Node PNG encoder (RGBA 8-bit)
const CRC_TABLE = (() => {
  const t = new Uint32Array(256);
  for (let n = 0; n < 256; n++) {
    let c = n;
    for (let k = 0; k < 8; k++) c = (c & 1) ? (0xedb88320 ^ (c >>> 1)) : (c >>> 1);
    t[n] = c >>> 0;
  }
  return t;
})();

function crc32(buf) {
  let c = 0xffffffff;
  for (let i = 0; i < buf.length; i++) c = CRC_TABLE[(c ^ buf[i]) & 0xff] ^ (c >>> 8);
  return (c ^ 0xffffffff) >>> 0;
}

function pngChunk(type, data) {
  const len = Buffer.alloc(4);
  len.writeUInt32BE(data.length, 0);
  const typeBuf = Buffer.from(type, 'ascii');
  const crcBuf = Buffer.alloc(4);
  crcBuf.writeUInt32BE(crc32(Buffer.concat([typeBuf, data])), 0);
  return Buffer.concat([len, typeBuf, data, crcBuf]);
}

function encodePng(width, height, rgba) {
  const sig = Buffer.from([137, 80, 78, 71, 13, 10, 26, 10]);
  const ihdr = Buffer.alloc(13);
  ihdr.writeUInt32BE(width, 0);
  ihdr.writeUInt32BE(height, 4);
  ihdr[8] = 8; // bit depth
  ihdr[9] = 6; // RGBA
  ihdr[10] = 0; ihdr[11] = 0; ihdr[12] = 0;

  const stride = width * 4;
  const raw = Buffer.alloc((stride + 1) * height);
  for (let y = 0; y < height; y++) {
    const rowStart = y * (stride + 1);
    raw[rowStart] = 0; // filter None
    Buffer.from(rgba.buffer, rgba.byteOffset + y * stride, stride).copy(raw, rowStart + 1);
  }
  const idat = zlib.deflateSync(raw, { level: 6 });
  return Buffer.concat([
    sig,
    pngChunk('IHDR', ihdr),
    pngChunk('IDAT', idat),
    pngChunk('IEND', Buffer.alloc(0))
  ]);
}

function loadPixelFx() {
  const code = fs.readFileSync(BUNDLE_PATH, 'utf8');
  const sandbox = { window: { MT: {} }, console };
  vm.runInNewContext(code, sandbox, { filename: 'pixelfxBundle.js' });
  return sandbox.window.MT.PixelFX;
}

function renderContactSheet(effectId, opts) {
  const PFX = loadPixelFx();
  const mod = PFX.EFFECTS[effectId];
  if (!mod) {
    throw new Error(`找不到效果 "${effectId}"。可用自制效果: ${Object.keys(PFX.EFFECTS).filter((k) => k.startsWith('ace/')).join(', ')}`);
  }
  const [w, h] = mod.meta.size || [160, 120];
  const [ox, oy] = mod.meta.origin || [Math.floor(w / 2), Math.floor(h / 2)];
  const dur = mod.meta.duration || 1.0;

  const nFrames = Number(opts.frames || 8);
  const cols = Number(opts.cols || 4);
  const scale = Math.max(1, Math.round(Number(opts.scale || 2)));
  const bgKind = opts.bg || mod.meta.bg || 'dark';
  const fxExtra = opts.opts ? JSON.parse(opts.opts) : {};

  let times;
  if (opts.times) {
    times = opts.times.split(',').map((s) => Number(s.trim()));
  } else {
    times = Array.from({ length: nFrames }, (_, i) => {
      // Sample across [0.02 * dur .. 0.92 * dur] so we catch both initial flash and tail decay
      const u = nFrames === 1 ? 0.25 : i / (nFrames - 1);
      return +(dur * (0.02 + u * 0.88)).toFixed(3);
    });
  }

  // Spill check frame with 32px padding around all sides
  const PAD = 32;
  const padW = w + PAD * 2, padH = h + PAD * 2;
  const padFrame = PFX.createFrame(padW, padH, -ox - PAD, -oy - PAD);
  const cellBg = PFX.backdrop(bgKind, w, h, Math.min(h - 6, oy));

  const fx = PFX.createFx(mod, Object.assign({ x: 0, y: 0, light: 1.18 }, fxExtra));
  let curT = 0;
  let totalSpillPx = 0;
  const cells = [];

  for (const targetT of times) {
    const dt = Math.max(0, targetT - curT);
    if (dt > 0) {
      const steps = Math.max(1, Math.ceil(dt * 120));
      for (let s = 0; s < steps; s++) fx.update(dt / steps);
      curT = targetT;
    }
    PFX.clearFrame(padFrame);
    fx.draw(padFrame);

    // Check spills outside [PAD .. PAD+w-1] x [PAD .. PAD+h-1]
    for (let py = 0; py < padH; py++) {
      for (let px = 0; px < padW; px++) {
        if (px >= PAD && px < PAD + w && py >= PAD && py < PAD + h) continue;
        const idx = py * padW + px;
        if (padFrame.color[idx] !== 0 || (padFrame.light[idx] & 0xffffff) !== 0) {
          totalSpillPx++;
        }
      }
    }

    // Copy inner w x h into normal frame + draw timestamp label
    const cellFrame = PFX.createFrame(w, h, 0, 0);
    for (let y = 0; y < h; y++) {
      const srcOff = (y + PAD) * padW + PAD;
      const dstOff = y * w;
      for (let x = 0; x < w; x++) {
        cellFrame.color[dstOff + x] = padFrame.color[srcOff + x];
        cellFrame.light[dstOff + x] = padFrame.light[srcOff + x];
      }
    }
    // Subtle origin crosshair (1px dim ticks) before label so we can verify alignment
    const p = PFX.painterFor(cellFrame);
    p.place(0, 0);
    p.blend(ox - 2, oy, PFX.hex('#505878'), 0.35);
    p.blend(ox + 2, oy, PFX.hex('#505878'), 0.35);
    p.blend(ox, oy - 2, PFX.hex('#505878'), 0.35);
    p.blend(ox, oy + 2, PFX.hex('#505878'), 0.35);
    p.text(`${curT.toFixed(2)}S`, 3, 3, PFX.hex('#cbd5e1'), { font: 'mini', shadow: PFX.hex('#090a10') });

    const rgba = new Uint8Array(w * h * 4);
    PFX.composite(cellFrame, rgba, cellBg, 1.15);
    cells.push(rgba);
  }

  const rows = Math.ceil(cells.length / cols);
  const gap = 2;
  const cw = w * scale, ch = h * scale;
  const outW = cols * cw + (cols + 1) * gap;
  const outH = rows * ch + (rows + 1) * gap;
  const sheet = new Uint8Array(outW * outH * 4);
  // Fill dark border background #0b0d17
  for (let i = 0; i < outW * outH; i++) {
    sheet[i * 4] = 11;
    sheet[i * 4 + 1] = 13;
    sheet[i * 4 + 2] = 23;
    sheet[i * 4 + 3] = 255;
  }

  cells.forEach((rgba, idx) => {
    const col = idx % cols;
    const row = Math.floor(idx / cols);
    const x0 = gap + col * (cw + gap);
    const y0 = gap + row * (ch + gap);
    for (let y = 0; y < h; y++) {
      for (let x = 0; x < w; x++) {
        const si = (y * w + x) * 4;
        const r = rgba[si], g = rgba[si + 1], b = rgba[si + 2], a = rgba[si + 3];
        for (let dy = 0; dy < scale; dy++) {
          const sy = y0 + y * scale + dy;
          for (let dx = 0; dx < scale; dx++) {
            const sx = x0 + x * scale + dx;
            const di = (sy * outW + sx) * 4;
            sheet[di] = r; sheet[di + 1] = g; sheet[di + 2] = b; sheet[di + 3] = a;
          }
        }
      }
    }
  });

  const outPath = path.resolve(opts.out || `/tmp/contact_${effectId.replace(/\//g, '_')}.png`);
  fs.mkdirSync(path.dirname(outPath), { recursive: true });
  fs.writeFileSync(outPath, encodePng(outW, outH, sheet));
  console.log(`→ 已渲染 ${effectId} (${cells.length} 帧, 单帧 ${w}x${h} @${scale}x -> ${outW}x${outH}) -> ${outPath} | 越界像素(spills): ${totalSpillPx}`);
}

const args = process.argv.slice(2);
const cmd = args[0] || 'build';
const getArg = (k, d) => {
  const i = args.indexOf(k);
  return i >= 0 && i + 1 < args.length ? args[i + 1] : d;
};

if (cmd === 'build') {
  buildBundle();
} else if (cmd === 'render') {
  const effectId = args[1];
  if (!effectId) {
    console.error('用法: node tools/pixelfx-ace.cjs render <effectId> [--out file.png] [--frames 8] [--cols 4] [--scale 2] [--times 0.04,0.12,...] [--opts JSON]');
    process.exit(1);
  }
  renderContactSheet(effectId, {
    out: getArg('--out', ''),
    frames: getArg('--frames', '8'),
    cols: getArg('--cols', '4'),
    scale: getArg('--scale', '2'),
    bg: getArg('--bg', ''),
    times: getArg('--times', ''),
    opts: getArg('--opts', '')
  });
} else {
  console.error(`未知子命令: ${cmd}`);
  process.exit(1);
}
