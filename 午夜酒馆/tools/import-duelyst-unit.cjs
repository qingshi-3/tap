#!/usr/bin/env node
// 从素材库（tap/assets/duelyst-library/单位）导入单位动作帧到游戏（assets/duelyst/assets/units），并写入 manifest.json / manifest.js。
// 用法：node tools/import-duelyst-unit.cjs <单位id> [<单位id> ...]
// 帧图直接复制素材库的整幅（不裁切），锚点取底部中点。已导入的单位跳过。
'use strict';
const fs = require('fs');
const path = require('path');

const ids = process.argv.slice(2);
if (!ids.length) {
  console.error('用法：node tools/import-duelyst-unit.cjs <单位id> [...]');
  process.exit(2);
}
const gameRoot = path.resolve(__dirname, '..');
const libRoot = path.resolve(gameRoot, '../assets/duelyst-library/单位');
const outDir = path.join(gameRoot, 'assets/duelyst/assets/units');
const manifestJson = path.join(gameRoot, 'assets/duelyst/assets/manifest.json');
const manifestJs = path.join(gameRoot, 'assets/duelyst/assets/manifest.js');

const lib = JSON.parse(fs.readFileSync(path.join(libRoot, 'index.json'), 'utf8'));
const byId = new Map(lib.map((x) => [x.id, x]));
const manifest = JSON.parse(fs.readFileSync(manifestJson, 'utf8'));

let changed = 0;
for (const id of ids) {
  const rec = byId.get(id);
  if (!rec) { console.error(`素材库里没有：${id}`); process.exitCode = 1; continue; }
  if (manifest.units[id]) { console.log(`已导入，跳过：${id}`); continue; }
  const actions = {};
  for (const [name, a] of Object.entries(rec.actions || {})) {
    if (!['idle', 'attack'].includes(name)) continue;
    const file = `${id}_${name}.png`;
    fs.copyFileSync(path.join(libRoot, a.path), path.join(outDir, file));
    actions[name] = {
      path: `assets/units/${file}`,
      width: a.width, height: a.height, count: a.count, ms: a.ms || 100, cols: a.count,
      anchorX: Math.round(a.width / 2), anchorY: a.height
    };
  }
  if (!actions.idle) { console.error(`没有待机帧：${id}`); process.exitCode = 1; continue; }
  manifest.units[id] = { name: rec.name || id, grade: rec.grade || 0, group: id.split('_')[0], actions };
  changed++;
  console.log(`导入：${id}（${Object.keys(actions).join('、')}）`);
}
if (changed) {
  fs.writeFileSync(manifestJson, JSON.stringify(manifest, null, 2));
  fs.writeFileSync(manifestJs, 'globalThis.DuelystH5Manifest = ' + JSON.stringify(manifest) + ';\n');
}
