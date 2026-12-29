// Stage a separate H5 package. Never overwrite dist/ or enable diagnostics in the default build.
const fs = require('node:fs');
const path = require('node:path');
const root = path.resolve(__dirname, '..');
const dir = path.join(root, 'scratch/tapdb-d2-1217/build');
fs.mkdirSync(path.join(dir, 'tools'), { recursive: true });
for (const item of ['js','css','assets','data']) {
  const src = path.join(root, item), dst = path.join(dir, item);
  if (!fs.existsSync(dst)) fs.symlinkSync(src, dst, 'dir');
}
let html = fs.readFileSync(path.join(root,'index.html'),'utf8');
const anchor = '<script src="./js/v14TapBridge.js';
if (!html.includes(anchor)) throw new Error('Missing bridge script');
html = html.replace(anchor, '<script src="./js/v14TapDB.js?v=2"></script>\n  ' + anchor)
  .replace(/(js\/(?:v14Main|v14TapBridge|tutorial)\.js\?v=)\d+/g, '$1db1217');
fs.writeFileSync(path.join(dir,'index.html'),html);
const build = path.join(dir,'tools/build-dist.cjs');
fs.copyFileSync(path.join(__dirname,'build-dist.cjs'),build);
require('node:child_process').execFileSync(process.execPath,[build],{stdio:'inherit'});
