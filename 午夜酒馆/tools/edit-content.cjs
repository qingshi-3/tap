#!/usr/bin/env node
// 用脚本改 js/content.gen.js（之后跑 node tools/content.cjs export --from-gen 写回表格，再 build 校验）。
// 用法：node tools/edit-content.cjs <补丁.js>
// 补丁文件导出一个函数 (C, helpers) => void，直接修改 C.units / C.relics。
'use strict';
const fs = require('fs');
const path = require('path');

const root = path.resolve(__dirname, '..');
const genPath = path.join(root, 'js/content.gen.js');
const patchPath = path.resolve(process.argv[2] || '');
if (!process.argv[2] || !fs.existsSync(patchPath)) {
  console.error('用法：node tools/edit-content.cjs <补丁.js>');
  process.exit(2);
}
const src = fs.readFileSync(genPath, 'utf8');
const header = src.slice(0, src.indexOf('window.MT.CONTENT = '));
const json = src.slice(src.indexOf('window.MT.CONTENT = ') + 'window.MT.CONTENT = '.length).replace(/;\s*$/, '');
const C = JSON.parse(json);

const find = (id) => C.units.find((u) => u.id === id) || C.relics.find((r) => r.id === id);
const helpers = {
  find,
  get(id) { const x = find(id); if (!x) throw new Error('找不到 ' + id); return x; },
  eff(trigger, action, value = '', cond = '', param = '', limit = '') { return { trigger, cond, action, value: String(value), param, limit }; },
  addUnit(u, afterId) {
    if (find(u.id)) throw new Error('已存在 ' + u.id);
    const base = { kind: 'shop', enabled: true, isBridge: false, placeholder: false, note: '', effects: [] };
    const obj = Object.assign(base, u);
    const i = afterId ? C.units.findIndex((x) => x.id === afterId) : -1;
    if (i >= 0) C.units.splice(i + 1, 0, obj); else C.units.push(obj);
    return obj;
  },
  addRelic(r, afterId) {
    if (find(r.id)) throw new Error('已存在 ' + r.id);
    const base = { enabled: true, status: '', init: {}, isBridge: false, note: '', effects: [] };
    const obj = Object.assign(base, r);
    const i = afterId ? C.relics.findIndex((x) => x.id === afterId) : -1;
    if (i >= 0) C.relics.splice(i + 1, 0, obj); else C.relics.push(obj);
    return obj;
  }
};
require(patchPath)(C, helpers);
fs.writeFileSync(genPath, header + 'window.MT.CONTENT = ' + JSON.stringify(C, null, 1) + ';\n');
console.log('已写入 js/content.gen.js：单位', C.units.length, '秘宝', C.relics.length);
