#!/usr/bin/env node
// Local static server + run-log persistence endpoint for 午夜酒馆
// Zero external dependencies (Node built-ins only).
// Usage: node server.js [--port 8091] [--host 127.0.0.1]

'use strict';

const http = require('http');
const fs = require('fs');
const path = require('path');

const ROOT_DIR = __dirname;
const LOG_DIR = path.join(ROOT_DIR, 'data', 'run-logs');
const LOG_FILE = path.join(LOG_DIR, 'runs.jsonl');

function parseArgs(argv) {
  let port = Number(process.env.PORT) || 8091;
  let host = process.env.HOST || '127.0.0.1';
  for (let i = 2; i < argv.length; i++) {
    if (argv[i] === '--port' && argv[i + 1]) {
      port = Number(argv[++i]) || port;
    } else if (argv[i] === '--host' && argv[i + 1]) {
      host = argv[++i];
    }
  }
  return { port, host };
}

const MIME_TYPES = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.json': 'application/json; charset=utf-8',
  '.jsonl': 'application/x-ndjson; charset=utf-8',
  '.md': 'text/markdown; charset=utf-8',
  '.png': 'image/png',
  '.jpg': 'image/jpeg',
  '.jpeg': 'image/jpeg',
  '.webp': 'image/webp',
  '.gif': 'image/gif',
  '.svg': 'image/svg+xml',
  '.ico': 'image/x-icon',
  '.woff2': 'font/woff2',
  '.woff': 'font/woff',
  '.ttf': 'font/ttf',
  '.mp3': 'audio/mpeg',
  '.ogg': 'audio/ogg',
  '.wav': 'audio/wav'
};

function ensureLogFile() {
  if (!fs.existsSync(LOG_DIR)) fs.mkdirSync(LOG_DIR, { recursive: true });
  if (!fs.existsSync(LOG_FILE)) fs.writeFileSync(LOG_FILE, '', 'utf8');
}

function readExistingRunIds() {
  ensureLogFile();
  const ids = new Set();
  const content = fs.readFileSync(LOG_FILE, 'utf8');
  for (const line of content.split('\n')) {
    const trimmed = line.trim();
    if (!trimmed) continue;
    try {
      const obj = JSON.parse(trimmed);
      if (obj && obj.runId) ids.add(String(obj.runId));
    } catch (_) {}
  }
  return ids;
}

function sendJson(res, status, payload) {
  const body = JSON.stringify(payload);
  res.writeHead(status, {
    'Content-Type': 'application/json; charset=utf-8',
    'Cache-Control': 'no-store'
  });
  res.end(body);
}

function upsertRunRecord(record, allowUpdate) {
  ensureLogFile();
  const content = fs.readFileSync(LOG_FILE, 'utf8');
  const lines = content ? content.split('\n').filter((l) => l.trim().length > 0) : [];
  let foundIdx = -1;
  for (let i = 0; i < lines.length; i++) {
    try {
      const obj = JSON.parse(lines[i]);
      if (obj && String(obj.runId) === String(record.runId)) {
        foundIdx = i;
        break;
      }
    } catch (_) {}
  }
  if (foundIdx >= 0) {
    if (!allowUpdate) return { duplicate: true, updated: false };
    lines[foundIdx] = JSON.stringify(record);
    fs.writeFileSync(LOG_FILE, lines.join('\n') + '\n', 'utf8');
    return { duplicate: false, updated: true };
  }
  fs.appendFileSync(LOG_FILE, JSON.stringify(record) + '\n', 'utf8');
  return { duplicate: false, updated: false };
}

function handleApiRunLogs(req, res) {
  if (req.method === 'GET') {
    const ids = Array.from(readExistingRunIds());
    sendJson(res, 200, { ok: true, count: ids.length, runIds: ids, file: 'data/run-logs/runs.jsonl' });
    return;
  }
  if (req.method !== 'POST') {
    sendJson(res, 405, { ok: false, error: 'Method not allowed' });
    return;
  }

  let raw = '';
  let size = 0;
  const MAX_BYTES = 2 * 1024 * 1024;
  req.on('data', (chunk) => {
    size += chunk.length;
    if (size > MAX_BYTES) {
      res.destroy();
      return;
    }
    raw += chunk.toString('utf8');
  });
  req.on('end', () => {
    let record;
    try {
      record = JSON.parse(raw);
    } catch (_) {
      sendJson(res, 400, { ok: false, error: 'Invalid JSON' });
      return;
    }

    if (!record || typeof record !== 'object' || !record.runId) {
      sendJson(res, 400, { ok: false, error: 'Missing runId' });
      return;
    }
    if (record.outcome !== 'victory' && record.outcome !== 'defeat') {
      sendJson(res, 400, { ok: false, error: 'Only victory or defeat runs are recorded' });
      return;
    }

    const allowUpdate = (req.url || '').includes('update=1');
    const result = upsertRunRecord(record, allowUpdate);
    if (result.duplicate) {
      sendJson(res, 200, { ok: true, duplicate: true, runId: record.runId });
      return;
    }

    const tag = result.updated ? 'updated' : 'saved';
    const adTotal = (record.summary && record.summary.adsUsed && record.summary.adsUsed.total) || 0;
    console.log(`[run-log] ${tag} ${record.outcome} run=${record.runId} hero=${record.config && record.config.heroId} waves=${record.summary && record.summary.wavesCleared}/${record.config && record.config.maxWaves} ads=${adTotal}`);
    sendJson(res, result.updated ? 200 : 201, { ok: true, duplicate: false, updated: result.updated, runId: record.runId, file: 'data/run-logs/runs.jsonl' });
  });
}

function serveStatic(req, res) {
  const urlPath = (req.url || '/').split('?')[0];
  let relPath;
  try {
    relPath = decodeURIComponent(urlPath);
  } catch (_) {
    res.writeHead(400);
    res.end('Bad Request');
    return;
  }
  if (relPath === '/') relPath = '/index.html';

  const absPath = path.resolve(ROOT_DIR, '.' + relPath);
  if (!absPath.startsWith(ROOT_DIR)) {
    res.writeHead(403);
    res.end('Forbidden');
    return;
  }

  let target = absPath;
  if (fs.existsSync(target) && fs.statSync(target).isDirectory()) {
    target = path.join(target, 'index.html');
  }
  if (!fs.existsSync(target)) {
    res.writeHead(404);
    res.end('Not Found');
    return;
  }

  const ext = path.extname(target).toLowerCase();
  const mime = MIME_TYPES[ext] || 'application/octet-stream';

  // Local-dev only: dynamically inject js/runLogger.js into index.html so the
  // raw index.html stays 100% clean for TapTap H5 release packaging.
  if (path.relative(ROOT_DIR, target) === 'index.html') {
    const html = fs.readFileSync(target, 'utf8');
    const injected = html.includes('js/runLogger.js')
      ? html
      : html.replace(
          /(<script\s+src="\.\/js\/v14Main\.js[^"]*"><\/script>)/,
          '<script src="./js/runLogger.js?v=1"></script>\n  $1'
        );
    res.writeHead(200, { 'Content-Type': mime, 'Cache-Control': 'no-store' });
    res.end(injected);
    return;
  }

  res.writeHead(200, { 'Content-Type': mime });
  fs.createReadStream(target).pipe(res);
}

function startServer() {
  ensureLogFile();
  const { port, host } = parseArgs(process.argv);
  const server = http.createServer((req, res) => {
    const pathname = (req.url || '/').split('?')[0];
    if (pathname === '/api/run-logs') {
      handleApiRunLogs(req, res);
      return;
    }
    serveStatic(req, res);
  });

  server.listen(port, host, () => {
    console.log(`午夜酒馆本地服务已启动: http://${host}:${port}`);
    console.log(`对局记录落盘文件: ${path.relative(ROOT_DIR, LOG_FILE)}`);
  });
  return server;
}

if (require.main === module) {
  startServer();
}

module.exports = { startServer, LOG_FILE };
