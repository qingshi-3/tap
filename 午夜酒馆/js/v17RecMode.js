/* 宣传片录制模式。入口：index.html?rec=<场景名>（场景见 js/v17RecScenes.js）。
 *
 * 做的事：
 *   - 不写存档：屏蔽 localStorage 写入，不覆盖玩家的进度和中途存档；不加载本地对局记录器。
 *   - 跳过标题页、教程和一次性提示，隐藏广告按钮。
 *   - 摆好场景局面，然后按拍点（默认 0.5 秒一拍）自动演出：拖牌上阵 → 按主将技能 → 出战。
 *     每次操作画一个手指点击圈，录屏里看得出是在操作。
 *
 * 操作：页面打开后点一下任意处开始（浏览器要求点一下才能出声）；R 重新开始当前场景。
 * 参数：&beat=500 每拍毫秒数；&lead=1200 开始前的停顿毫秒数；&auto=0 只摆局面，不自动操作；
 *       &speed=2 用游戏里的 2× 战斗速度。
 * 画质：录制模式固定满画质（不会因为帧率低自动切到省电模式）。
 */
(function () {
  window.MT = window.MT || {};
  const params = new URLSearchParams(window.location.search);
  const sceneName = params.get('rec');
  if (!sceneName) {
    window.MT.recMode = { active: false };
    return;
  }

  // ── 尽早生效：不写存档、不记录对局 ───────────────────────────────
  try {
    Storage.prototype.setItem = function () {};
    Storage.prototype.removeItem = function () {};
    Storage.prototype.clear = function () {};
  } catch (_) {}
  Object.defineProperty(window.MT, 'runLogger', { configurable: true, get: () => null, set: () => {} });
  document.documentElement.classList.add('rec-mode');

  const BEAT = Math.max(150, Number(params.get('beat')) || 500);
  const LEAD = Math.max(0, Number(params.has('lead') ? params.get('lead') : 1200));
  const AUTO = params.get('auto') !== '0';
  const FAST = params.get('speed') === '2';

  // 固定满画质：perf.js 测到帧率低会自动切省电，录制时不要
  const perf = window.MT.perf;
  if (perf && perf.setLow) {
    const setLow = perf.setLow.bind(perf);
    setLow(false);
    perf.setLow = () => setLow(false);
  }
  const wait = (ms) => new Promise((r) => setTimeout(r, ms));
  const $ = (id) => document.getElementById(id);

  // ── 样式：隐藏录制时不该出现的东西，手指点击圈 ─────────────────────
  const css = document.createElement('style');
  css.textContent = `
    .rec-mode .v14-ad-btn, .rec-mode #btn-shop-ad-reroll, .rec-mode #bt-speed4-btn, .rec-mode #meta-sync-badge,
    .rec-mode .tip-bubble, .rec-mode [class*="tips-"], .rec-mode #v14-toast { display: none !important; }
    .rec-mode, .rec-mode * { cursor: none !important; }
    .rec-finger { position: fixed; left: 0; top: 0; width: 46px; height: 46px; margin: -23px 0 0 -23px;
      border-radius: 50%; pointer-events: none; z-index: 2147483000;
      background: radial-gradient(circle, rgba(255,255,255,0.55) 0 38%, rgba(255,255,255,0.18) 39% 62%, transparent 63%);
      box-shadow: 0 0 0 2px rgba(255,255,255,0.65); opacity: 0;
      transition: opacity 120ms ease-out, transform 120ms ease-out; transform: scale(0.8); }
    .rec-finger.on { opacity: 1; transform: scale(1); }
    .rec-finger.press { transform: scale(0.82); }
    .rec-ripple { position: fixed; width: 18px; height: 18px; margin: -9px 0 0 -9px; border-radius: 50%;
      pointer-events: none; z-index: 2147482999; border: 3px solid rgba(255,255,255,0.9);
      animation: rec-ripple 420ms ease-out forwards; }
    @keyframes rec-ripple { to { transform: scale(4.2); opacity: 0; border-width: 1px; } }
    .rec-gate { position: fixed; inset: 0; z-index: 2147483001; display: flex; align-items: center;
      justify-content: center; background: #000; color: #8a8a8a; font: 14px/1.6 monospace; letter-spacing: 0.08em; }
  `;
  document.head.appendChild(css);

  // ── 手指 ───────────────────────────────────────────────────────
  let finger = null;
  const fingerPos = { x: 0, y: 0 };
  function ensureFinger() {
    if (finger) return finger;
    finger = document.createElement('div');
    finger.className = 'rec-finger';
    document.body.appendChild(finger);
    return finger;
  }
  function placeFinger(x, y) {
    fingerPos.x = x;
    fingerPos.y = y;
    ensureFinger().style.translate = `${x}px ${y}px`;
  }
  function ripple(x, y) {
    const r = document.createElement('div');
    r.className = 'rec-ripple';
    r.style.left = `${x}px`;
    r.style.top = `${y}px`;
    document.body.appendChild(r);
    setTimeout(() => r.remove(), 480);
  }
  function centerOf(el) {
    const rc = el.getBoundingClientRect();
    return { x: rc.left + rc.width / 2, y: rc.top + rc.height / 2 };
  }
  async function moveFinger(to, ms) {
    const from = { ...fingerPos };
    const t0 = performance.now();
    ensureFinger().classList.add('on');
    await new Promise((resolve) => {
      const step = (now) => {
        const k = Math.min(1, (now - t0) / ms);
        const e = k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2;
        placeFinger(from.x + (to.x - from.x) * e, from.y + (to.y - from.y) * e);
        if (k < 1) requestAnimationFrame(step); else resolve();
      };
      requestAnimationFrame(step);
    });
  }
  async function tap(target, travelMs = 220) {
    const p = target.getBoundingClientRect ? centerOf(target) : target;
    if (!finger || !finger.classList.contains('on')) placeFinger(p.x + 60, p.y + 90);
    await moveFinger(p, travelMs);
    finger.classList.add('press');
    ripple(p.x, p.y);
    await wait(90);
    finger.classList.remove('press');
  }
  function hideFinger() { if (finger) finger.classList.remove('on'); }

  // 录制脚本可能早于游戏数据加载，实际拖牌时再读取桥面坐标。
  const BRIDGE_Y = 416;
  function slotScreenPos(idx) {
    const cv = $('battle-canvas');
    const rc = cv.getBoundingClientRect();
    const k = rc.width / 1280;
    return { x: rc.left + window.MT.V14_DATA.SLOT_X[idx] * k, y: rc.top + (BRIDGE_Y - 40) * k };
  }

  // ── 场景 ───────────────────────────────────────────────────────
  function setupBattleScene(app, scene) {
    const REC = window.MT.REC;
    const D = window.MT.V14_DATA;
    app.startNewRun(scene.hero, true);
    const veil = $('hero-sortie-veil');
    if (veil) { veil.classList.remove('playing'); veil.classList.add('hidden'); }
    REC.prepareRun(app.run, scene, D);
    if (scene.map && window.MT.getBattleMapConfig) {
      const cfg = window.MT.getBattleMapConfig(scene.map);
      app.run.waveScene = { wave: scene.chapter, mapId: cfg.id, mapName: cfg.name, biome: cfg.biome, weather: scene.weather || 'drizzle' };
    }
    app.run.speedUnlocked = true;
    app.startWaveBattle(scene.chapter, scene.stage);
    REC.applyBattle(app.battle, app.run, scene, D);
    if (FAST) {
      app.speed = 1.8;
      app.battleStage.setSpeed(app.speed);
      $('bt-speed-value').textContent = '2×';
    }
    app.syncBattleUI();
  }

  async function playBattle(app, scene) {
    const b = app.battle;
    const uids = b.hand.map((h) => h.uid);
    for (let slot = 0; slot < (scene.deploy || []).length; slot++) {
      const uid = uids[scene.deploy[slot]];
      const cardEl = document.querySelector(`#bt-cards-row .v14-card[data-uid="${uid}"]`);
      if (!cardEl) continue;
      const t0 = performance.now();
      await tap(cardEl);
      await moveFinger(slotScreenPos(slot), BEAT * 0.5);
      app.deployCardToSlot(uid, slot);
      await wait(Math.max(0, BEAT - (performance.now() - t0)));
    }
    const skInfo = window.MT.V14_ENGINE.heroSkillInfo && window.MT.V14_ENGINE.heroSkillInfo(b);
    if (scene.burst && skInfo && skInfo.enabled && !skInfo.armed) { // 录制：按一下主将技能
      const btn = $('btn-hero-burst');
      if (btn && !btn.classList.contains('hidden')) await tap(btn, BEAT * 0.4);
      app.toggleHeroBurst(skInfo.kind === 'goldRain' ? 12 : undefined);
      await wait(BEAT * 0.6);
    }
    await tap($('btn-bt-strike'), BEAT * 0.4);
    hideFinger();
    await app.handleStrikeButton();
  }

  async function playShop(app, scene) {
    const D = window.MT.V14_DATA;
    app.openShop();
    const tpl = D.RELICS.find((r) => r.id === scene.shop.offerRelic);
    if (tpl && app.shop && app.shop.goodsOffers) {
      app.shop.goodsOffers[0] = { kind: 'relic', tpl, sold: false, halfPrice: false };
      app.renderShop();
    }
    if (!AUTO) return;
    await wait(LEAD);
    const offer = document.querySelector('[data-buyg="0"]');
    if (!offer) return;
    await tap(offer);
    offer.click();
    await wait(BEAT * 1.4);
    const ok = $('sdp-btn-confirm');
    if (ok) { await tap(ok); ok.click(); }
    await wait(BEAT * 0.4);
    hideFinger();
  }

  async function run(app) {
    const REC = window.MT.REC;
    const scene = REC && REC.SCENES[sceneName];
    if (!scene) {
      document.body.insertAdjacentHTML('beforeend',
        `<div class="rec-gate">没有这个录制场景：${sceneName}　可用：${Object.keys((REC && REC.SCENES) || {}).join(' / ')}</div>`);
      return;
    }
    if (window.MT.tips) window.MT.tips.show = () => {};
    app._pendingTutorial = false;
    app.toast = () => {};

    // 点一下才开始：浏览器要求用户手势才能出声，也给录屏软件留出准备时间
    const gate = document.createElement('div');
    gate.className = 'rec-gate';
    gate.textContent = `REC · ${sceneName} · ${scene.title} · 点击开始（R 重来）`;
    document.body.appendChild(gate);
    await new Promise((r) => gate.addEventListener('pointerdown', r, { once: true }));
    gate.remove();
    if (app.audio && app.audio.ensure) app.audio.ensure();

    if (scene.shop) {
      setupBattleScene(app, scene);
      await playShop(app, scene);
    } else {
      setupBattleScene(app, scene);
      if (!AUTO) return;
      await wait(LEAD);
      await playBattle(app, scene);
    }
    window.MT.recMode.done = true; // 给逐帧录制脚本（tools/trailer-rec）判断何时收尾
  }

  window.addEventListener('keydown', (e) => {
    if (e.key === 'r' || e.key === 'R') window.location.reload();
  });

  window.MT.recMode = { active: true, sceneName, run, done: false };
})();
