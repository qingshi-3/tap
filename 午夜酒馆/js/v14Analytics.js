// Single-event TapDB REST v2 pilot. No SDK, browser transport, or gameplay hooks.
(function () {
  try {
    window.MT = window.MT || {};
    const DEVICE_KEY = 'mt_v14_tapdb_did_v1';
    let launched = false;
    let deviceId;
    let isNewUser = false;

    function uuid() {
      const bytes = new Uint8Array(16);
      try { globalThis.crypto.getRandomValues(bytes); }
      catch (_) { for (let i = 0; i < 16; i++) bytes[i] = Math.floor(Math.random() * 256); }
      bytes[6] = (bytes[6] & 15) | 64;
      bytes[8] = (bytes[8] & 63) | 128;
      const hex = Array.from(bytes, (b) => b.toString(16).padStart(2, '0')).join('');
      return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    }

    try {
      deviceId = localStorage.getItem(DEVICE_KEY);
      // Existing players keep their new/returning classification on first telemetry launch.
      isNewUser = !deviceId && !localStorage.getItem('mt_v14_2_meta_v1') && !localStorage.getItem('mt_v14_1_meta_v1');
      if (!deviceId) { deviceId = uuid(); localStorage.setItem(DEVICE_KEY, deviceId); }
    } catch (_) { deviceId = deviceId || uuid(); }

    function debug(label, value) {
      try { console.debug('[TapDB]', label, value); } catch (_) {}
    }

    // Visible only in this pilot build: one status line, no console interception or extra events.
    function status(message) {
      try {
        const config = window.MT.V14_TAP.bridge.config;
        if (!String(config.tapdbAppVersion).includes('-tapdb-test-') || !document.body) return;
        // 本地横屏时固定调试条会遮挡换牌、手牌和商店价格；保留显式点检入口。
        if (isLocal() && new URLSearchParams(location.search).get('tapdbDebug') !== '1') return;
        let el = document.getElementById('tapdb-test-status');
        if (!el) {
          el = document.createElement('div');
          el.id = 'tapdb-test-status';
          el.style.cssText = 'position:fixed;left:8px;bottom:8px;z-index:2147483647;max-width:90vw;padding:5px 8px;background:#111e;color:#fff;font:11px/1.5 monospace;pointer-events:none;white-space:pre-wrap;overflow-wrap:anywhere';
          document.body.appendChild(el);
        }
        const t = globalThis.tap;
        el.textContent = `TapDB 单点测试2 | host:${Boolean(t)} request:${Boolean(t && typeof t.request === 'function')}\n${location.protocol}//${location.hostname} | ${String(message).slice(0, 220)}`;
      } catch (_) {}
    }

    function isLocal() {
      // Fail closed if location is missing or unreadable. Cover IPv4/IPv6 LAN previews.
      try {
        const h = location.hostname.toLowerCase().replace(/^\[|\]$/g, '');
        if (!h || location.protocol === 'file:' || !/^https?:$/.test(location.protocol)) return true;
        return h === 'localhost' || h.endsWith('.localhost') || h.endsWith('.local') ||
          h.endsWith('.lan') || h === '::1' || h === '::' || /^f[cd][0-9a-f]{2}:/.test(h) || /^fe[89ab][0-9a-f]:/.test(h) ||
          /^(0|10|127)\./.test(h) || /^192\.168\./.test(h) || /^169\.254\./.test(h) ||
          /^172\.(1[6-9]|2\d|3[01])\./.test(h) || /^100\.(6[4-9]|[7-9]\d|1[01]\d|12[0-7])\./.test(h);
      } catch (_) { return true; }
    }

    function os() {
      let value = '';
      try {
        const t = globalThis.tap;
        if (t && typeof t.getSystemInfoSync === 'function') {
          const info = t.getSystemInfoSync() || {};
          value = `${info.platform || ''} ${info.system || ''}`;
        }
      } catch (_) {}
      try { value += ` ${navigator.userAgent || ''}`; } catch (_) {}
      if (/android/i.test(value)) return 'Android';
      if (/iphone|ipad|ios/i.test(value)) return 'iOS';
      if (/windows|win32/i.test(value)) return 'Windows';
      if (/mac/i.test(value)) return 'macOS';
      return 'Unknown';
    }

    function send(payload, attempt = 0) {
      try {
        const config = window.MT.V14_TAP.bridge.config;
        const t = globalThis.tap;
        const fullDebug = new URLSearchParams(location.search).get('debug_tapdb') === '1';
        const dryRun = isLocal() || !config.tapdbClientId || !t || typeof t.request !== 'function';
        if (dryRun || fullDebug) debug(dryRun ? 'dry_run' : 'payload', payload);
        if (dryRun) {
          status(isLocal() ? '仅打印：本地地址拦截' : !config.tapdbClientId ? '仅打印：Client ID 为空' : '仅打印：宿主未提供 tap.request');
          return;
        }
        status(`发送 #app_launch，尝试 ${attempt + 1}/2`);
        let settled = false;
        let task;
        let timer;
        const finish = (ok, reason) => {
          try {
            if (settled) return;
            settled = true;
            clearTimeout(timer);
            debug(ok ? 'accepted' : 'failed', reason);
            status(`${ok ? 'HTTP 接收成功' : '请求失败'}：${reason}`);
            if (!ok && attempt === 0) setTimeout(() => { try { send(payload, 1); } catch (_) {} }, 1000);
          } catch (_) {}
        };
        timer = setTimeout(() => {
          try {
            // End this attempt before retrying; late callbacks are ignored.
            finish(false, 'timeout');
            if (task && typeof task.abort === 'function') task.abort();
          } catch (_) {}
        }, 6000);
        try {
          task = t.request({
            url: config.tapdbEndpoint,
            method: 'POST',
            header: { 'content-type': 'application/json' },
            data: payload,
            timeout: 5000,
            success: (res) => { try { finish(Boolean(res && res.statusCode === 200), `${res && res.statusCode} ${JSON.stringify(res && res.data)}`); } catch (_) { finish(false, 'response_error'); } },
            fail: (err) => { try { finish(false, (err && err.errMsg) || 'request_failed'); } catch (_) {} }
          });
        } catch (_) { finish(false, 'request_threw'); }
      } catch (_) { status('发送准备异常'); }
    }

    function reportLaunch() {
      try {
        if (launched) return;
        launched = true;
        const config = window.MT.V14_TAP.bridge.config;
        const meta = window.MT.V14_META.manager.data;
        let launchMs = 0;
        try { launchMs = Math.max(0, Math.round(performance.now())); } catch (_) {}
        send({ data: [{
          client_id: config.tapdbClientId,
          device_id: deviceId,
          user_id: deviceId,
          type: 'track',
          name: '#app_launch',
          properties: {
            app_version: config.tapdbAppVersion,
            os: os(),
            event_uuid: uuid(),
            '#launch_ms': launchMs,
            '#is_new_user': isNewUser,
            '#has_tap_host': Boolean(globalThis.tap && typeof globalThis.tap === 'object'),
            '#unlocked_heroes': Array.isArray(meta.unlockedHeroes) ? meta.unlockedHeroes.length : 0
          }
        }] });
      } catch (_) { status('启动事件构建异常'); }
    }

    window.MT.V14_ANALYTICS = { reportLaunch };
    try { document.addEventListener('DOMContentLoaded', () => status('模块已加载，等待首屏就绪')); } catch (_) {}
  } catch (_) {}
})();
