// Native H5 TapDB bridge. Only loaded by the separate device-test build.
// No REST fallback, user rebinding, save writes or automatic login events.
(() => {
  'use strict';
  const MT = window.MT = window.MT || {};
  if (MT.V14_ANALYTICS) return;
  const queue = [];
  const badge = document.createElement('div');
  badge.id = 'tapdb-test-status';
  badge.style.cssText = 'position:fixed;top:env(safe-area-inset-top,0px);left:50%;transform:translateX(-50%);pointer-events:none;z-index:2147483647;background:#071323ed;font:600 12px/16px system-ui;padding:1px 7px;border-radius:0 0 6px 6px;white-space:pre-line;text-align:center;width:max-content;max-width:94vw';
  let launched = false, manager, stopped = false, ok = 0, failed = 0, firstError = '';
  function status(message, color = '#ffe1a2') {
    badge.textContent = 'TapDB v2 · ' + message + (firstError ? ' · ' + firstError : '');
    badge.style.color = firstError ? '#ffb1a6' : color;
    if (!badge.isConnected) document.body.appendChild(badge);
  }
  // Guard against both an exception and a subsequent duplicate native callback.
  function invoke(target, method, params, done) {
    let settled = false;
    const finish = code => {
      if (settled) return;
      settled = true;
      clearTimeout(timer);
      done(code);
    };
    const timer = setTimeout(() => finish('超时'), 8000);
    try {
      const result = target[method]({ ...params,
        success: result => finish(Number(result?.errno ?? result?.errCode ?? 0)),
        fail: err => finish(Number(err?.errno ?? err?.errCode) || '失败')
      });
      if (typeof result?.then === 'function') Promise.resolve(result).catch(() => finish('Promise 拒绝'));
    } catch (_) { finish('调用异常'); }
  }
  function send(event) {
    invoke(manager, 'logEvent', event, code => {
      if (code === 0) ok++;
      else {
        failed++;
        if (!firstError) firstError = event.eventName + ' ' + code;
      }
      status('成功 ' + ok + (failed ? ' 失败 ' + failed : '') + ' · ' + event.eventName, '#85ffbe');
    });
  }
  function track(eventName, fields = {}) {
    if (stopped) return;
    const properties = { test_build: 'ios_b_d2_1217' };
    for (const [key, value] of Object.entries(fields)) {
      if (typeof value === 'string' || typeof value === 'boolean' || Number.isFinite(value)) properties[key] = value;
    }
    const event = { eventName, properties };
    if (manager) send(event);
    else if (queue.length < 64) queue.push(event);
  }
  function stop(message) {
    queue.length = 0;
    stopped = true;
    status(message, '#ffb1a6');
  }
  // Diagnostic details stay on screen, outside event properties.
  function hostSummary() {
    const t = globalThis.tap;
    let info;
    try { info = t?.getAppBaseInfo?.(); } catch (_) {}
    const has = name => {
      try { return typeof t?.[name] === 'function' ? '有' : '无'; }
      catch (_) { return '异常'; }
    };
    return '客户端 ' + (info?.version || '?') + ' · 基础库 ' + (info?.tapSDKVersion || '?')
      + ' · 广告' + has('createRewardedVideoAd') + ' · request ' + has('request');
  }
  const delays = [300, 900, 1800, 3000, 4000];
  function connect(attempt = 0) {
    const unavailable = reason => {
      if (attempt === delays.length) return stop(reason + '（已检查 6 次）\n' + hostSummary());
      status(reason + ' · 正在重试');
      setTimeout(() => connect(attempt + 1), delays[attempt]);
    };
    const t = globalThis.tap;
    if (!t) return unavailable('D0 未检测到 tap');
    let db, phase = '读取入口';
    try {
      const get = t.getTapDBDataAnalysisManager;
      if (typeof get !== 'function') return unavailable('D1 入口缺失或不可调用 ' + typeof get);
      phase = '调用入口';
      db = get.call(t);
      if (db == null) return unavailable('D2 管理器返回 ' + String(db));
      phase = '检查管理器';
      const missing = ['initialize', 'logEvent'].filter(key => typeof db[key] !== 'function');
      if (missing.length) {
        if (typeof db.then === 'function') {
          Promise.resolve(db).catch(() => {});
          return unavailable('D3 返回 Promise');
        }
        return unavailable('D4 缺少 ' + missing.join(' 和 '));
      }
    } catch (err) {
      const code = err?.errno || err?.errCode || err?.name || '未知';
      return unavailable('D5 ' + phase + '异常 ' + String(code).slice(0, 24));
    }
    invoke(db, 'initialize', {}, code => {
      if (code === 1002) return unavailable('D6 会话未就绪 1002');
      if (code !== 0) return stop('D7 初始化失败 ' + code + '\n' + hostSummary());
      manager = db;
      status('已初始化 · 等待事件回调');
      queue.splice(0).forEach(send);
    });
  }
  function launch() {
    if (launched) return;
    launched = true;
    status('正在连接');
    track('app_launch', { launch_ms: Math.round(performance.now()) });
    connect();
  }
  MT.V14_ANALYTICS = { launch, track };
})();
