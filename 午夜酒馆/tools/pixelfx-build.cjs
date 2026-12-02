#!/usr/bin/env node
'use strict';
// 把 pixelfx（https://github.com/patch-gg/pixelfx，MIT）的源码打包成游戏用的 js/pixelfxBundle.js。
//
//   node tools/pixelfx-build.cjs --src <pixelfx 仓库目录>
//
// - 打包 src/core/ 全部模块，加上 tools/pixelfx-effects.json 里列出的库内效果。
// - 再加上 tools/pixelfx-fx/<分类>/<名字>.js 里我们自己写的效果（id 为「分类/名字」，例如 ace/freeze-encase）。
//   自己写的效果和库内效果一样，用 `import ... from "../../core/index.js"`；它们可以放进 pixelfx 仓库的
//   src/fx/ 下用库自带的 tools/render.mjs 渲染、看帧、迭代，定稿后复制回 tools/pixelfx-fx/。
// - 输出格式和原来的 bundle 一致：window.MT.PixelFX = { ...core, EFFECTS }。
const fs = require('fs');
const path = require('path');

const ROOT = path.resolve(__dirname, '..');
const args = process.argv.slice(2);
const arg = (k, d) => { const i = args.indexOf(k); return i >= 0 ? args[i + 1] : d; };
const SRC = path.resolve(arg('--src', '') || '');
const CUSTOM = path.join(__dirname, 'pixelfx-fx');
const LIST = path.join(__dirname, 'pixelfx-effects.json');
const OUT = path.resolve(arg('--out', path.join(ROOT, 'js', 'pixelfxBundle.js')));
if (!SRC || !fs.existsSync(path.join(SRC, 'src', 'core', 'index.js'))) {
  console.error('用法：node tools/pixelfx-build.cjs --src <pixelfx 仓库目录>（目录下要有 src/core/index.js）');
  process.exit(1);
}

// 模块 id → 文件
const modules = new Map(); // id -> { file, code }
const order = [];
function fileOf(id) {
  if (id.startsWith('fx/')) {
    const custom = path.join(CUSTOM, id.slice(3));
    if (fs.existsSync(custom)) return custom;
  }
  return path.join(SRC, 'src', id);
}
const norm = (fromId, spec) => path.posix.normalize(path.posix.join(path.posix.dirname(fromId), spec));

let reSeq = 0;
function convert(id, src) {
  const deps = [];
  const tail = [];
  const req = (spec) => { const d = norm(id, spec); deps.push(d); return `__req(${JSON.stringify(d)})`; };
  let s = src;
  // import ... from "x";（可跨行）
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
    if (def && !rest.startsWith('{')) { lines.push(`const ${def[1]} = ${tmp}.default;`); rest = rest.slice(def[0].length).trim(); }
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
  // export * from "x";
  s = s.replace(/^export\s+\*\s+from\s+["']([^"']+)["'];?[ \t]*$/gm, (m, spec) => `Object.assign(exports, ${req(spec)});`);
  // export { a, b as c } from "x";
  s = s.replace(/^export\s+\{([\s\S]*?)\}\s+from\s+["']([^"']+)["'];?[ \t]*$/gm, (m, list, spec) => {
    const v = `__re_${++reSeq}`;
    const out = [`const ${v} = ${req(spec)};`];
    for (const it of list.split(',').map((x) => x.trim()).filter(Boolean)) {
      const mm = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(it);
      out.push(`exports.${mm[2] || mm[1]} = ${v}.${mm[1]};`);
    }
    return out.join(' ');
  });
  // export { a, b as c };
  s = s.replace(/^export\s+\{([\s\S]*?)\};?[ \t]*$/gm, (m, list) => {
    for (const it of list.split(',').map((x) => x.trim()).filter(Boolean)) {
      const mm = /^([A-Za-z_$][\w$]*)(?:\s+as\s+([A-Za-z_$][\w$]*))?$/.exec(it);
      tail.push(`exports.${mm[2] || mm[1]} = ${mm[1]};`);
    }
    return '';
  });
  // export default
  s = s.replace(/^export\s+default\s+/gm, 'exports.default = ');
  // export const/let/var/function/class name
  s = s.replace(/^export\s+((?:async\s+)?function\*?|class|const|let|var)\s+([A-Za-z_$][\w$]*)/gm, (m, kw, name) => {
    tail.push(`exports.${name} = ${name};`);
    return `${kw} ${name}`;
  });
  if (/^\s*export\s/m.test(s)) throw new Error(`${id}: 还有没转换的 export`);
  if (/^\s*import\s/m.test(s)) throw new Error(`${id}: 还有没转换的 import`);
  return { code: s + (tail.length ? '\n' + tail.join('\n') + '\n' : ''), deps };
}

function add(id) {
  if (modules.has(id)) return;
  const file = fileOf(id);
  if (!fs.existsSync(file)) throw new Error(`找不到模块 ${id}（${file}）`);
  const { code, deps } = convert(id, fs.readFileSync(file, 'utf8'));
  modules.set(id, { file, code });
  for (const d of deps) add(d);
  order.push(id);
}

const coreFiles = fs.readdirSync(path.join(SRC, 'src', 'core')).filter((f) => f.endsWith('.js'));
for (const f of coreFiles) add('core/' + f);

const listed = JSON.parse(fs.readFileSync(LIST, 'utf8')).effects;
const customIds = [];
if (fs.existsSync(CUSTOM)) {
  for (const cat of fs.readdirSync(CUSTOM)) {
    const dir = path.join(CUSTOM, cat);
    if (!fs.statSync(dir).isDirectory()) continue;
    for (const f of fs.readdirSync(dir)) if (f.endsWith('.js') && !f.startsWith('_')) customIds.push(`${cat}/${f.replace(/\.js$/, '')}`);
  }
}
const effectIds = [...new Set([...listed, ...customIds])];
for (const e of effectIds) add(`fx/${e}.js`);

const head = '/* pixelfx (https://github.com/patch-gg/pixelfx) - MIT License, Copyright (c) 2026 Patch, Copyright (c) 2026 Hugo Duprez */\n'
  + '/* 由 tools/pixelfx-build.cjs 生成，请勿手改。自制效果（ace/*）的源码在 tools/pixelfx-fx/。 */\n';
let out = head + '(function () {\n'
  + '  const __mods = Object.create(null);\n  const __cache = Object.create(null);\n'
  + '  function __req(id) {\n    if (__cache[id]) return __cache[id].exports;\n    const m = (__cache[id] = { exports: {} });\n'
  + '    if (!__mods[id]) throw new Error("pixelfx missing module: " + id);\n    __mods[id](m.exports, __req);\n    return m.exports;\n  }\n';
for (const id of order) out += `  __mods[${JSON.stringify(id)}] = function(exports, __req) {\n${modules.get(id).code}\n  };\n`;
out += '  const core = __req("core/index.js");\n  const EFFECTS = {\n';
for (const e of effectIds) out += `    ${JSON.stringify(e)}: __req(${JSON.stringify(`fx/${e}.js`)}),\n`;
out += '  };\n  if (typeof window !== "undefined") { window.MT = window.MT || {}; window.MT.PixelFX = Object.assign({}, core, { EFFECTS }); }\n})();\n';
fs.writeFileSync(OUT, out);
console.log(`→ ${path.relative(ROOT, OUT)}：${order.length} 个模块，${effectIds.length} 个效果（自制 ${customIds.length}）`);
