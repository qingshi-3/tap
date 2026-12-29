// Page-scoped diagnostics. Never put payloads, account IDs or stack traces in storage.
(() => {
  'use strict';
  const mt = window.MT = window.MT || {};
  const marker = 'mt_boot_incomplete_v1';
  const page = Math.round(performance.timeOrigin || Date.now()).toString(36);
  const pending = [], counts = new Map();
  let adSerial = 0;
  let ready = false, first = false, started = 0, lastFrame = 0, current = null, timer = 0;
  const tag = s => typeof s === 'string' && /^[a-z][a-z0-9_]{0,39}$/.test(s) ? s : 'other';
  const ms = n => Math.min(86400000, Math.max(0, Math.round(n || 0)));
  function send(fields) {
    try { mt.V14_ANALYTICS?.track('runtime_health', fields); } catch (_) {}
  }
  function record(reason, fields = {}) {
    try {
      const phase = tag(fields.phase || (ready ? 'play' : 'boot'));
      const key = tag(reason) + ':' + phase;
      const now = performance.now(), seen = counts.get(key);
      if ((seen && now - seen < 60000) || (!seen && counts.size >= 40)) return;
      counts.set(key, now || 1);
      const data = {page_key: page, reason: tag(reason), stage: phase,
        elapsed_ms: ms(fields.elapsed ?? now), low_quality: !!mt.perf?.low};
      if (Number.isSafeInteger(fields.line) && fields.line > 0) data.code = fields.line;
      if (ready) Promise.resolve().then(() => send(data));
      else if (pending.length < 16) pending.push(data);
    } catch (_) {}
  }
  // Only a prior, interrupted bootstrap in this tab. This is not a crash count.
  record('boot_start');
  if (mt.previousBootIncomplete) record('boot_interrupted');
  function clearMarker() { try { sessionStorage.removeItem(marker); } catch (_) {} }
  window.addEventListener('pagehide', () => { if (!ready) clearMarker(); });
  window.addEventListener('error', e => {
    if (e.target !== window) {
      const type = e.target?.tagName;
      if (type === 'SCRIPT' || type === 'LINK') record('asset_failed',{phase:type.toLowerCase()});
      return;
    }
    // Only known local code labels and line numbers. Discard exception text and URL.
    const file = /\/(v14Battle|v14Main|v14Meta|v14Engine|shopChain|expedition|packReveal|relicPixelFx|perf)\.js(?:\?|$)/.exec(e.filename || '');
    record('script_error', {phase:file ? file[1].toLowerCase() : ready ? 'play' : 'boot', line:e.lineno});
  }, true);
  window.addEventListener('unhandledrejection', () => record('promise_error'));
  const lost = () => record('canvas_lost');
  for (const type of ['contextlost','webglcontextlost']) document.addEventListener(type,lost,true);
  function check() {
    timer = 0;
    if (!current?.running) { current = null; return; }
    const now = performance.now();
    if (document.hidden || mt.perf?.visualBlocked?.(current.canvas) || mt.app?.tap?.adBusy ||
        mt.perf?.transitioning || !current.canvas?.isConnected) lastFrame = now;
    else if (now-lastFrame >= 4000) record('frame_stall',{phase:'battle',elapsed:now-lastFrame});
    timer = setTimeout(check, 2000);
  }
  function onReady() {
    if (ready) return;
    ready = true;
    clearMarker();
    for (const item of pending.splice(0)) Promise.resolve().then(() => send(item));
    record('home_ready', {phase:'boot'});
    mt.perf?.onVisualChange?.(() => { lastFrame = performance.now(); });
  }
  function battleStart(stage) {
    current = stage;
    started = lastFrame = performance.now();
    if (!timer) timer = setTimeout(check, 2000);
  }
  function battleFrame(stage) {
    if (stage !== current) return;
    lastFrame = performance.now();
    if (!first) {
      first = true;
      record('battle_ready',{phase:'first_frame',elapsed:lastFrame-started});
    }
  }
  mt.RuntimeHealth = {record, onReady, battleStart, battleFrame, nextAd: () => page + '_' + (++adSerial)};
})();
