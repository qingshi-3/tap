#!/usr/bin/env node
'use strict';
/**
 * 生产发布纯净打包脚本（输出至 ./dist，供 TapTap H5 `prepare_h5_upload` / `upload_h5_game` 直接上传）
 *
 * 用法：
 *   node tools/build-dist.cjs
 *   node tools/build-dist.cjs --keep-previews bk_01,bk_04,exp_03,exp_12
 *   node tools/build-dist.cjs --keep-previews all
 *   node tools/build-dist.cjs --keep-previews none
 *
 * 作用：
 * 1. 剥离所有开发/旧版文件（v16PreviewStudio.js、runLogger.js、server.js、sim/、docs/、pv/、角色立绘/、v9~v13.html 等）
 * 2. 剥离 assets/ 中未引用的死资源（如 18.4MB 废弃 vfx PNG、6MB 旧 tavern PNG、未引用 Duelyst 帧表等）
 * 3. 按 KEEP_PREVIEW_HERO_IDS 精确保留选中的预告主将（代码配置 + 对应立绘图片同步裁剪，其余不进包）
 */

const fs = require('fs');
const path = require('path');
const vm = require('vm');

const ROOT = path.resolve(__dirname, '..');
const DIST = path.join(ROOT, 'dist');

// 默认保留的未实装预告主将列表（BK01, BK06, EXP01, EXP03, EXP11, EXP14, EXP17）
const DEFAULT_KEEP_PREVIEWS = ['bk_01', 'bk_06', 'exp_01', 'exp_03', 'exp_11', 'exp_14', 'exp_17'];

const DEV_ONLY_SCRIPTS = new Set([
  'js/v16PreviewStudio.js',
  'js/v17RecScenes.js',
  'js/v17RecMode.js',
  'js/runLogger.js'
]);

function parseKeepPreviews(argv) {
  let raw = null;
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--keep-previews' && argv[i + 1] !== undefined) {
      raw = argv[++i];
    } else if (argv[i].startsWith('--keep-previews=')) {
      raw = argv[i].slice('--keep-previews='.length);
    }
  }
  if (raw === null) return DEFAULT_KEEP_PREVIEWS.slice();
  const s = raw.trim();
  if (!s || s === 'none' || s === '0') return [];
  if (s === 'all') return 'all';
  return s.split(',').map((x) => x.trim()).filter(Boolean);
}

function copyFile(relPath) {
  const src = path.join(ROOT, relPath);
  if (!fs.existsSync(src)) return 0;
  const dst = path.join(DIST, relPath);
  fs.mkdirSync(path.dirname(dst), { recursive: true });
  fs.copyFileSync(src, dst);
  return fs.statSync(dst).size;
}

function loadGameManifestData(keepIds) {
  const sandbox = {
    window: { MT: {} },
    globalThis: {},
    localStorage: { getItem: () => null, setItem: () => {} },
    location: { hostname: 'taptap.cn', protocol: 'https:', search: '' },
    console
  };
  if (Array.isArray(keepIds)) {
    sandbox.window.MT.KEEP_PREVIEW_HERO_IDS = keepIds;
  }
  sandbox.globalThis = sandbox.window;
  vm.createContext(sandbox);
  for (const rel of [
    'assets/duelyst/assets/manifest.js',
    'js/v14TapBridge.js',
    'js/v14Rng.js',
    'js/v14Meta.js',
    'js/v14Effects.js',
    'js/content.gen.js',
    'js/v14Data.js'
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, rel), 'utf8'), sandbox, { filename: rel });
  }
  return {
    M: sandbox.window.MT.V14_META,
    D: sandbox.window.MT.V14_DATA,
    C: sandbox.window.MT.CONTENT,
    duelystManifest: sandbox.window.DuelystH5Manifest
  };
}

function buildDist() {
  const keepSpec = parseKeepPreviews(process.argv);

  // Clean previous dist/
  fs.rmSync(DIST, { recursive: true, force: true });
  fs.mkdirSync(DIST, { recursive: true });

  let totalBytes = 0;
  let fileCount = 0;
  const trackCopy = (rel) => {
    const b = copyFile(rel);
    if (b > 0) {
      totalBytes += b;
      fileCount++;
    }
  };

  // 1. Load runtime data to compute exact referenced assets
  const { M, D, C, duelystManifest } = loadGameManifestData(keepSpec === 'all' ? null : keepSpec);
  const keptHeroMeta = M.ALL_HEROES_META || M.HEROES_META || [];
  const keptPreviewIds = keptHeroMeta.filter((h) => h.previewOnly).map((h) => h.id);

  // 2. Process index.html (strip dev-only scripts & preview studio modal)
  let html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  for (const devScript of DEV_ONLY_SCRIPTS) {
    const escaped = devScript.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    html = html.replace(new RegExp(`\\s*<script[^>]+src="\\./${escaped}(?:\\?[^"]*)?"[^>]*><\\/script>`, 'g'), '');
  }
  // Inject KEEP_PREVIEW_HERO_IDS right before v14Meta.js when not 'all'
  if (keepSpec !== 'all') {
    const inlineCfg = `  <script>window.MT=window.MT||{};window.MT.KEEP_PREVIEW_HERO_IDS=${JSON.stringify(keptPreviewIds)};</script>\n`;
    html = html.replace(/(<script src="\.\/js\/v14Meta\.js[^"]*"><\/script>)/, `${inlineCfg}  $1`);
  }
  // Remove #preview-studio-modal DOM block from production HTML
  html = html.replace(/<!-- ═══ v16\.6 EFFECT PREVIEW STUDIO MODAL[\s\S]*?<\/div>\s*<\/div>\s*(?=<!-- ═══ REWARDED AD SIMULATOR MODAL)/, '');

  // 3. Copy active CSS & JS referenced in cleaned index.html (strip dangling refs if file is absent)
  const cssRefs = [...html.matchAll(/<link[^>]+href="\.\/([^"?]+)/g)].map((m) => m[1]);
  const jsRefs = [...html.matchAll(/<script[^>]+src="\.\/([^"?]+)/g)].map((m) => m[1]);
  const missingRefs = [];
  for (const rel of [...new Set([...cssRefs, ...jsRefs])]) {
    if (!fs.existsSync(path.join(ROOT, rel))) {
      missingRefs.push(rel);
      const escaped = rel.replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
      html = html.replace(new RegExp(`\\s*<link[^>]+href="\\./${escaped}(?:\\?[^"]*)?"[^>]*>`, 'g'), '');
      html = html.replace(new RegExp(`\\s*<script[^>]+src="\\./${escaped}(?:\\?[^"]*)?"[^>]*><\\/script>`, 'g'), '');
    }
  }
  const indexDst = path.join(DIST, 'index.html');
  fs.writeFileSync(indexDst, html, 'utf8');
  totalBytes += fs.statSync(indexDst).size;
  fileCount++;

  let activeCode = html;
  for (const rel of [...new Set([...cssRefs, ...jsRefs])]) {
    if (!fs.existsSync(path.join(ROOT, rel))) continue;
    trackCopy(rel);
    if (rel.endsWith('.js') || rel.endsWith('.css')) {
      activeCode += '\n' + fs.readFileSync(path.join(ROOT, rel), 'utf8');
    }
  }
  if (missingRefs.length) {
    console.warn(`! 已自动跳过未就绪的引用文件: ${missingRefs.join(', ')}`);
  }

  // 4. Copy licenses & fonts
  for (const rel of [
    'assets/fonts/fusion-pixel-12px-proportional-zh_hans.ttf.woff2',
    'assets/fonts/OFL.txt',
    'assets/vfx/PIXELFX-LICENSE.txt',
    'assets/vfx/transitions/iris.webp',
    'assets/vfx/transitions/diamond-wipe.webp',
    'assets/vfx/transitions/slash-wipe.webp',
    'assets/duelyst/UPSTREAM-CC0.txt',
    'assets/duelyst/assets/manifest.json',
    'assets/audio/ATTRIBUTION.md'
  ]) {
    trackCopy(rel);
  }

  // 5. Copy portraits for retained heroes and optional cast sheets for playable heroes.
  for (const h of keptHeroMeta) {
    if (!h.previewOnly) trackCopy(`assets/heroes/cast/${h.id}.png`);
    for (const field of ['portrait', 'cutout', 'portraitBg', 'portraitChar']) {
      if (!h[field]) continue;
      const cleanRel = h[field].replace(/^\.\//, '').split('?')[0];
      trackCopy(cleanRel);
    }
  }

  // 铭文 PNG 路径在运行时由 ID 拼接，扫描源文件里的字面量会漏掉整批图标。
  // 同时处理旧存档铭文，内联 SVG 无需复制文件。
  for (const ins of D.INSCRIPTIONS) {
    const icon = D.renderInscriptionSvg(ins);
    const rel = icon.match(/src="\.\/(assets\/icons\/[^"?]+)(?:\?[^"]*)?"/)?.[1];
    if (!rel) continue;
    if (!fs.existsSync(path.join(ROOT, rel))) throw new Error(`缺少铭文图标 ${rel}`);
    activeCode += '\n' + icon;
  }
  // 6. Copy referenced assets in battle, tavern, vfx, gear, icons, ui, audio
  for (const dir of ['assets/battle', 'assets/tavern', 'assets/vfx', 'assets/gear', 'assets/icons', 'assets/ui', 'assets/audio']) {
    const absDir = path.join(ROOT, dir);
    if (!fs.existsSync(absDir)) continue;
    for (const name of fs.readdirSync(absDir)) {
      const rel = `${dir}/${name}`;
      if (fs.statSync(path.join(ROOT, rel)).isDirectory()) continue;
      if (name.endsWith('.txt') || name.endsWith('.md') || name.startsWith('.')) continue;
      // Avoid false substring match of 'lv1.png' inside 'room_lv1.png'
      const exactRegex = new RegExp(`[/'"\\s]${name.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')}(?:[?'"\\s)]|$)`);
      if (exactRegex.test(activeCode)) {
        trackCopy(rel);
      }
    }
  }

  // 7. Copy Duelyst unit sprite sheets ONLY for units referenced in game data + Copy all referenced Duelyst icons
  const activeUnitIds = new Set(['neutral_fog']);
  (M.HEROES_META || []).forEach((h) => h && h.unitId && activeUnitIds.add(h.unitId));
  (C.units || []).forEach((u) => u && u.unitId && activeUnitIds.add(u.unitId));
  (D.BOSS_POOL || []).forEach((b) => { if (b) { if (b.unitId) activeUnitIds.add(b.unitId); if (b.stand) activeUnitIds.add(b.stand); } });
  (D.OUTPOST_POOL || []).forEach((o) => { if (o) { if (o.unitId) activeUnitIds.add(o.unitId); if (o.stand) activeUnitIds.add(o.stand); } });

  if (duelystManifest && duelystManifest.units) {
    for (const [unitId, rec] of Object.entries(duelystManifest.units)) {
      if (!activeUnitIds.has(unitId)) continue;
      for (const clip of Object.values(rec.actions || {})) {
        if (clip && clip.path) {
          const relPath = clip.path.startsWith('assets/')
            ? `assets/duelyst/${clip.path}`
            : `assets/duelyst/assets/${clip.path}`;
          trackCopy(relPath);
        }
      }
    }
  }
  const duelystIconsDir = path.join(ROOT, 'assets/duelyst/assets/icons');
  if (fs.existsSync(duelystIconsDir)) {
    for (const name of fs.readdirSync(duelystIconsDir)) {
      if (name.startsWith('.')) continue;
      trackCopy(`assets/duelyst/assets/icons/${name}`);
    }
  }

  console.log(`✓ 已生成纯净发布目录: dist/`);
  console.log(`  保留主力主将: ${(M.HEROES_META || []).length} 位`);
  console.log(`  保留预告主将: ${keptPreviewIds.length} 位${keptPreviewIds.length ? ` (${keptPreviewIds.join(', ')})` : '（0 位）'}`);
  console.log(`  打包文件总数: ${fileCount} 个`);
  console.log(`  未压缩总大小: ${(totalBytes / 1048576).toFixed(2)} MB`);
}

buildDist();
