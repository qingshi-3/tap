// 宣传片片段逐帧录制：用虚拟时间驱动游戏，每推进 1/60 秒截一帧，再交给 ffmpeg 编码成 mp4。
// 机器再慢，画面也是严格按 60fps 推进的；代价是录得比实时慢。没有声音（音乐和音效后期配）。
//
//   cd tools/trailer-rec && npm install && npx playwright install chromium-headless-shell
//   node record.mjs                     录全部场景
//   node record.mjs climax after        只录指定场景
//   node record.mjs climax --fps 30 --size 1280x720 --speed 2 --beat 500
//
// 输出：午夜酒馆/trailer-clips/<场景名>.mp4（已在 .gitignore 里忽略）
// 场景定义：js/v17RecScenes.js；录制模式：js/v17RecMode.js（浏览器里也能手动打开 index.html?rec=<场景名>）
import http from 'node:http';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { spawn } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { chromium } from 'playwright';
import ffmpegPath from 'ffmpeg-static';

const HERE = path.dirname(fileURLToPath(import.meta.url));
const GAME_ROOT = path.resolve(HERE, '..', '..');
const OUT_DIR = path.join(GAME_ROOT, 'trailer-clips');

// ── 参数 ────────────────────────────────────────────────────────
const argv = process.argv.slice(2);
const opt = (name, def) => {
  const i = argv.indexOf('--' + name);
  return i >= 0 ? argv[i + 1] : def;
};
const FPS = Number(opt('fps', 60));
const [W, H] = String(opt('size', '1920x1080')).split('x').map(Number);
const SPEED = opt('speed', '1');
const BEAT = opt('beat', '500');
const TAIL_MS = Number(opt('tail', 1500)); // 演出结束后多录多久
const MAX_MS = Number(opt('max', 40000)); // 单个场景最长录多久（防卡死）
const flagValues = new Set(['fps', 'size', 'speed', 'beat', 'tail', 'max'].map((k) => opt(k, null)).filter(Boolean));
const wanted = argv.filter((a) => !a.startsWith('--') && !flagValues.has(a));

function loadSceneNames() {
  const sandbox = { window: {} };
  vm.createContext(sandbox);
  vm.runInContext(fs.readFileSync(path.join(GAME_ROOT, 'js', 'v17RecScenes.js'), 'utf8'), sandbox);
  return Object.keys(sandbox.window.MT.REC.SCENES);
}

// ── 静态服务（不加载本地对局记录器） ─────────────────────────────
const MIME = { '.html': 'text/html', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.png': 'image/png', '.jpg': 'image/jpeg', '.jpeg': 'image/jpeg', '.webp': 'image/webp', '.gif': 'image/gif',
  '.svg': 'image/svg+xml', '.mp3': 'audio/mpeg', '.ogg': 'audio/ogg', '.wav': 'audio/wav', '.m4a': 'audio/mp4',
  '.woff': 'font/woff', '.woff2': 'font/woff2', '.ttf': 'font/ttf', '.otf': 'font/otf' };
function startServer() {
  const server = http.createServer((req, res) => {
    const u = decodeURIComponent(new URL(req.url, 'http://x').pathname);
    const file = path.join(GAME_ROOT, u === '/' ? 'index.html' : u);
    if (!file.startsWith(GAME_ROOT)) { res.writeHead(403); res.end(); return; }
    fs.readFile(file, (err, buf) => {
      if (err) { res.writeHead(404); res.end(); return; }
      res.writeHead(200, { 'Content-Type': MIME[path.extname(file).toLowerCase()] || 'application/octet-stream' });
      res.end(buf);
    });
  });
  return new Promise((resolve) => server.listen(0, '127.0.0.1', () => resolve(server)));
}

// ── 注入页面的虚拟时钟 ─────────────────────────────────────────────
// 接管 performance.now / Date.now / setTimeout / setInterval / requestAnimationFrame，
// 并把 CSS 动画和过渡（Web Animations）暂停后按帧手动推进。
const VIRTUAL_TIME = () => {
  const realSetTimeout = window.setTimeout.bind(window);
  const mc = new MessageChannel();
  const flushQueue = [];
  mc.port1.onmessage = () => { const r = flushQueue.shift(); if (r) r(); };
  const flush = () => new Promise((r) => { flushQueue.push(r); mc.port2.postMessage(0); });

  let now = 0;
  const dateBase = Date.now();
  const timers = new Map();
  const rafs = new Map();
  let seq = 1;

  performance.now = () => now;
  Date.now = () => dateBase + now;
  window.setTimeout = (fn, ms, ...a) => {
    const id = seq++;
    timers.set(id, { fn, at: now + Math.max(0, Number(ms) || 0), a, every: 0, order: id });
    return id;
  };
  window.setInterval = (fn, ms, ...a) => {
    const id = seq++;
    const every = Math.max(1, Number(ms) || 0);
    timers.set(id, { fn, at: now + every, a, every, order: id });
    return id;
  };
  window.clearTimeout = window.clearInterval = (id) => { timers.delete(id); };
  window.requestAnimationFrame = (cb) => { const id = seq++; rafs.set(id, cb); return id; };
  window.cancelAnimationFrame = (id) => { rafs.delete(id); };

  const call = (fn, a) => {
    try { typeof fn === 'function' ? fn(...a) : (0, eval)(String(fn)); } catch (e) { console.error('[vt]', e && e.stack || e); }
  };

  function tickAnimations(dt, freshOnly) {
    for (const an of document.getAnimations()) {
      if (!an.__vt) {
        an.__vt = true;
        try { an.pause(); an.currentTime = 0; } catch (_) {}
        continue;
      }
      if (freshOnly || an.playState === 'finished') continue;
      const timing = an.effect && an.effect.getComputedTiming ? an.effect.getComputedTiming() : null;
      const next = (Number(an.currentTime) || 0) + dt * (an.playbackRate || 1);
      if (timing && Number.isFinite(timing.endTime) && next >= timing.endTime) {
        try { an.finish(); } catch (_) { an.currentTime = timing.endTime; }
      } else {
        an.currentTime = next;
      }
    }
  }

  window.__vt = {
    get now() { return now; },
    async step(dt) {
      const target = now + dt;
      for (;;) {
        let best = null;
        for (const [id, t] of timers) {
          if (t.at <= target && (!best || t.at < best.t.at || (t.at === best.t.at && t.order < best.t.order))) best = { id, t };
        }
        if (!best) break;
        now = Math.max(now, best.t.at);
        if (best.t.every) best.t.at += best.t.every; else timers.delete(best.id);
        call(best.t.fn, best.t.a);
        await flush();
      }
      now = target;
      tickAnimations(dt, false);
      const cbs = [...rafs.values()];
      rafs.clear();
      for (const cb of cbs) call(cb, [now]);
      await flush();
      tickAnimations(dt, true); // 这一帧里新建的动画先停在 0
    },
    realWait: (ms) => new Promise((r) => realSetTimeout(r, ms))
  };
};

// ── 录一个场景 ───────────────────────────────────────────────────
async function recordScene(browser, base, name) {
  const page = await browser.newPage({ viewport: { width: W, height: H }, deviceScaleFactor: 1 });
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => { if (m.type() === 'error') errors.push(m.text()); });
  await page.addInitScript(VIRTUAL_TIME);
  const url = `${base}/index.html?rec=${encodeURIComponent(name)}&speed=${SPEED}&beat=${BEAT}`;
  await page.goto(url, { waitUntil: 'load' });

  // 加载阶段：只推进时钟不截图，同时给真实网络留时间
  const t0 = Date.now();
  for (;;) {
    const ready = await page.evaluate(async () => {
      for (let i = 0; i < 10; i++) await window.__vt.step(1000 / 60);
      await window.__vt.realWait(20);
      return Boolean(document.querySelector('.rec-gate'));
    });
    if (ready) break;
    if (Date.now() - t0 > 120000) throw new Error('加载超时');
  }
  // 再空跑 1 秒，让黑屏提示稳定
  await page.evaluate(async () => { for (let i = 0; i < 60; i++) await window.__vt.step(1000 / 60); });
  await page.evaluate(() => document.querySelector('.rec-gate').dispatchEvent(new PointerEvent('pointerdown', { bubbles: true })));

  fs.mkdirSync(OUT_DIR, { recursive: true });
  const outFile = path.join(OUT_DIR, `${name}.mp4`);
  const ff = spawn(ffmpegPath, [
    '-y', '-loglevel', 'error',
    '-f', 'image2pipe', '-framerate', String(FPS), '-c:v', 'mjpeg', '-i', '-',
    '-c:v', 'libx264', '-preset', 'slow', '-crf', '16', '-pix_fmt', 'yuv420p', '-movflags', '+faststart',
    outFile
  ], { stdio: ['pipe', 'inherit', 'inherit'] });
  const ffDone = new Promise((resolve, reject) => ff.on('close', (c) => (c === 0 ? resolve() : reject(new Error('ffmpeg 退出码 ' + c)))));

  const dt = 1000 / FPS;
  let frames = 0;
  let doneAt = null;
  const wallStart = Date.now();
  for (;;) {
    const st = await page.evaluate(async (d) => {
      await window.__vt.step(d);
      return { done: Boolean(window.MT.recMode && window.MT.recMode.done), t: window.__vt.now };
    }, dt);
    const buf = await page.screenshot({ type: 'jpeg', quality: 95 });
    if (!ff.stdin.write(buf)) await new Promise((r) => ff.stdin.once('drain', r));
    frames++;
    const ms = frames * dt;
    if (st.done && doneAt === null) doneAt = ms;
    if (doneAt !== null && ms - doneAt >= TAIL_MS) break;
    if (ms >= MAX_MS) { errors.push(`录到上限 ${MAX_MS}ms 仍未结束`); break; }
    if (frames % FPS === 0) process.stdout.write(`\r  ${name}: ${(ms / 1000).toFixed(1)}s 画面 · 用时 ${((Date.now() - wallStart) / 1000).toFixed(0)}s   `);
  }
  ff.stdin.end();
  await ffDone;
  await page.close();
  process.stdout.write(`\r  ${name}: ${(frames / FPS).toFixed(1)} 秒，${frames} 帧 → ${path.relative(GAME_ROOT, outFile)}            \n`);
  return { name, seconds: frames / FPS, errors };
}

// ── 主流程 ──────────────────────────────────────────────────────
const all = loadSceneNames();
const scenes = wanted.length ? wanted : all;
for (const s of scenes) if (!all.includes(s)) { console.error(`没有这个场景：${s}（可用：${all.join(' / ')}）`); process.exit(1); }

const server = await startServer();
const base = `http://127.0.0.1:${server.address().port}`;
const browser = await chromium.launch({ args: ['--autoplay-policy=no-user-gesture-required', '--mute-audio'] });
console.log(`录制 ${scenes.length} 个场景 · ${W}×${H} · ${FPS}fps · 战斗速度 ${SPEED}×`);
const results = [];
try {
  for (const s of scenes) results.push(await recordScene(browser, base, s));
} finally {
  await browser.close();
  server.close();
}
const bad = results.filter((r) => r.errors.length);
for (const r of bad) console.log(`  ⚠ ${r.name}：\n    ${[...new Set(r.errors)].slice(0, 8).join('\n    ')}`);
console.log(bad.length ? `完成，${bad.length} 个场景有报错（见上）。` : '完成，全部场景无报错。');
