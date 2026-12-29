// Shared title / battle settings. Deployment is a preference on this device.
(() => {
  'use strict';
  const MT = window.MT;
  const key = 'mt_deploy_mode_v1';
  let mode = 'slot';
  try {
    if (localStorage.getItem(key) === 'card') mode = 'card';
  } catch { /* A WebView may deny storage. Keep the session preference. */ }
  MT.deploySettings = { getMode: () => mode };

  // Reuse the first idle frame of each starter without running extra animation loops.
  function unit(id, x, bottom, size) {
    const frame = window.DuelystH5Manifest.units[id].actions.idle;
    const { width, height, cols, path } = frame;
    const scale = size / Math.max(width, height);
    const w = Math.round(width * scale), h = Math.round(height * scale);
    return `<svg x="${Math.round(x - w/2)}" y="${bottom - h}" width="${w}" height="${h}"
      viewBox="0 0 ${width} ${height}" preserveAspectRatio="none" overflow="hidden">
      <image href="./assets/duelyst/${path}" width="${width * cols}" height="${height}"/>
    </svg>`;
  }

  function diagram(cardFirst) {
    const hand = ['f1_caster','f1_silverguardsquire','f1_melee','f1_silvermanevanguard','f1_caster'];
    const lane = ['#ff9b8c','#ffd580','#9fd4ff'];
    const marker = (y, n) => `<g transform="translate(117 ${y})">
      <path d="M-10 -13H10V-10H13V-6L20 0L13 6V10H10V13H-10V10H-13V-10H-10Z" fill="#ffda79" stroke="#120e18" stroke-width="2"/>
      <text y="6" fill="#26150a" font-weight="bold" font-size="18">${n}</text></g>`;
    const bridge = `<path fill="#798792" d="M0 50H300V65H0Z"/>
      <path fill="#283244" d="M0 53H300V68H0Z"/>
      <path fill="#0c101c" d="M0 59H300V61H0ZM15 53H17V59H15ZM113 53H115V59H113ZM187 53H189V59H187ZM272 53H274V59H272Z"/>
      ${unit('f1_silvermanevanguard',237,50,48)}
      ${[63,150,237].map((x,i) => `<g transform="translate(${x} 0)">
        ${i < 2 ? `<rect x="-17" y="10" width="34" height="34" fill="#171624" stroke="${i ? '#ffd270' : '#86795e'}" stroke-width="2"/>
          <path fill="${i ? '#ffdc87' : '#a89877'}" d="M-2 17H2V25H10V29H2V37H-2V29H-10V25H-2Z"/>` : ''}
        <rect x="-27" y="53" width="54" height="19" fill="#10121e" stroke="${lane[i]}"/>
        <text y="68" fill="${lane[i]}">${3-i}号位</text></g>`).join('')}`;
    const detail = `<rect x="18" y="6" width="264" height="69" fill="#101321" stroke="#9d8459" stroke-width="2"/>
      ${unit('f1_melee',43,36,28)}
      <text x="64" y="28" text-anchor="start" fill="#ffda8b">追风剑客</text>
      <path fill="#636576" d="M139 18H212V21H139ZM139 26H191V29H139Z"/>
      <text x="244" y="28" fill="#ffda8b">攻 40</text>
      <text x="38" y="59" fill="#dfdac9">上场</text>
      ${[79,160,240].map((x,i) => `<rect x="${x-24}" y="39" width="48" height="29"
        fill="${i===1 ? '#573e16' : '#1c2031'}" stroke="${lane[i]}" stroke-width="${i===1 ? 2 : 1}"/>
        <text x="${x}" y="59" fill="${lane[i]}">${3-i}号位</text>`).join('')}`;
    return `<svg class="ds-art" viewBox="0 0 300 151" aria-hidden="true" shape-rendering="crispEdges"
      text-anchor="middle" font-size="14">
      ${cardFirst ? detail : bridge}
      <path d="M0 83H300V151H0Z" fill="#090d19" opacity=".83"/>
      ${hand.map((id,i) => {
        const x = [32,82,150,218,268][i];
        const active = i === 2;
        return `<g transform="translate(${x} ${active ? 84 : 93})">
          <rect x="-23" width="46" height="60" fill="${active ? '#273653' : '#191c2a'}"
            stroke="${active ? '#ffdc83' : '#626477'}" stroke-width="${active ? 2 : 1}"/>
          ${unit(id,0,43,39)}
          <path fill="${active ? '#ffe1a0' : '#8d929e'}" d="M-13 48H13V51H-13Z"/></g>`;
      }).join('')}
      <g>
        <path d="M117 ${cardFirst ? 70 : 42}V94" stroke="#1a1220" stroke-width="6"/>
        <path d="M117 ${cardFirst ? 70 : 42}V94" stroke="#ffdc87" stroke-dasharray="5 3" stroke-width="3"/>
        <path d="${cardFirst ? 'M110 80L117 69L124 80Z' : 'M110 84L117 95L124 84Z'}" fill="#ffdc87"/>
        ${marker(cardFirst ? 53 : 27,cardFirst ? 2 : 1)}
        ${marker(110,cardFirst ? 1 : 2)}
      </g>
    </svg>`;
  }

  const $ = id => document.getElementById(id);
  const box = document.createElement('dialog');
  box.id = 'deploy-settings';
  box.setAttribute('aria-labelledby', 'ds-title');
  const gear = `<svg viewBox="0 0 18 18" aria-hidden="true" shape-rendering="crispEdges">
    <path fill="currentColor" fill-rule="evenodd" d="M7 0h4v3h2V2h2v1h1v2h-1v2h3v4h-3v2h1v2h-1v1h-2v-1h-2v3H7v-3H5v1H3v-1H2v-2h1v-2H0V7h3V5H2V3h1V2h2v1h2zM7 6v1H6v4h1v1h4v-1h1V7h-1V6z"/>
  </svg>`;
  const home = $('btn-title-settings');
  home.insertAdjacentHTML('afterbegin', gear);
  const icons = {
    speaker: 'M3 9h4l5-4v14l-5-4H3z M16 9a5 5 0 0 1 0 6 M19 6a9 9 0 0 1 0 12',
    music: 'M9 17V6l11-2v11 M9 9l11-2 M9 17a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0 M20 15a3 2.5 0 1 1-6 0 3 2.5 0 0 1 6 0',
    strike: 'M4 20l5-5 M5 11l8 8 M8 14L18 4l3-1-1 5-9 9 M3 18l3 3',
    tips: 'M8 17c0-4-3-4-3-8a7 7 0 1 1 14 0c0 4-3 4-3 8z M10 21h4 M12 17v-5l-2-2 M12 12l2-2',
    deploy: 'M3 9l9-5 9 5-9 5z M3 14l9 5 9-5',
    display: 'M3 5h18v12H3z M12 17v3 M8 20h8'
  };
  const icon = name => `<svg class="ds-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none"
    stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round"><path d="${icons[name]}"/></svg>`;
  const toggle = (id, symbol, name) => `<button type="button" class="ds-row ds-toggle" id="${id}"
    role="switch" aria-label="${name}" aria-checked="false">${icon(symbol)}${name}<span aria-hidden="true"></span></button>`;
  box.innerHTML = `<header>
      <strong id="ds-title">游戏设置</strong>
      <button type="button" aria-label="关闭设置" data-close>
        <svg width="20" height="20" viewBox="0 0 20 20" aria-hidden="true"><path d="M4 4l12 12M4 16L16 4" stroke="currentColor" stroke-width="2"/></svg>
      </button>
    </header>
    <div id="ds-main">
      <div class="ds-content">
        <section aria-label="声音">
          ${toggle('btn-title-mute','speaker','全部声音')}
          ${toggle('ds-music','music','背景音乐')}
          <div class="ds-row">
            ${icon('strike')}打击音效
            <button type="button" id="ds-listen">试听</button>
            <div class="ds-options" role="group" aria-label="打击音效">
              <button type="button" data-impact="classic">经典</button>
              <button type="button" data-impact="heavy">重击</button>
            </div>
          </div>
        </section>
        <section aria-label="战斗与显示">
          ${toggle('ds-tips','tips','情境提示')}
          <div class="ds-row">
            ${icon('deploy')}上场方式
            <button type="button" id="ds-guide" aria-label="查看上场方式图解" aria-controls="ds-instructions"><span aria-hidden="true">?</span></button>
            <div class="ds-options" role="group" aria-label="上场方式">
              <button type="button" data-mode="slot">先点空位</button>
              <button type="button" data-mode="card">先点手牌</button>
            </div>
          </div>
          <button type="button" class="ds-row" id="btn-title-display">${icon('display')}画面适配<span></span></button>
        </section>
      </div>
      <div id="ds-status" role="status"></div>
      <footer>
        <button type="button" id="btn-title-tutorial" class="hidden">重温教程</button>
        <button type="button" id="btn-title-credits">鸣谢</button>
      </footer>
    </div>
    <div id="ds-instructions" hidden>
      <div class="ds-examples">
        <figure><strong>先点空位</strong>${diagram(false)}<figcaption>选好空位，再点手牌上场</figcaption></figure>
        <figure><strong>先点手牌</strong>${diagram(true)}<figcaption>点开手牌，再选详情里的阵位</figcaption></figure>
      </div>
      <p>两种方式都可以直接拖动手牌上场。</p>
      <button type="button" id="ds-back">返回设置</button>
    </div>`;
  document.body.append(box);
  const listen = $('ds-listen');
  const display = $('btn-title-display');
  const status = $('ds-status');
  const closeButton = box.querySelector('[data-close]');
  const check = (id, on) => {
    const el = $(id);
    el.setAttribute('aria-checked', String(on));
    el.querySelector('span').textContent = on ? '开' : '关';
  };
  let inBattle, backdrop, playing = false, previewToken = 0, timer;
  let deploySessionOnly = false;
  function render() {
    const { audio, meta } = MT.app;
    check('btn-title-mute', !audio.muted);
    check('ds-music', !audio.bgmMuted);
    check('ds-tips', !meta.data.tipsOff);
    for (const btn of box.querySelectorAll('[data-mode]')) btn.setAttribute('aria-pressed', String(btn.dataset.mode === mode));
    for (const btn of box.querySelectorAll('[data-impact]')) btn.setAttribute('aria-pressed', String(btn.dataset.impact === audio.impactMode));
    listen.disabled = audio.muted;
    listen.textContent = playing ? '停止' : '试听';
    listen.setAttribute('aria-label', audio.muted ? '开启全部声音后可试听' : playing ? '停止试听' : '试听打击音效');
    listen.classList.toggle('playing', playing);
    status.textContent = audio.sessionOnly || deploySessionOnly ? '设备偏好仅本次生效' : '';
    display.hidden = !MT.displaySettings;
    if (!display.hidden) display.querySelector('span').textContent = MT.displaySettings.label();
    box.querySelector('footer').hidden = inBattle;
  }

  function stopPreview() {
    ++previewToken;
    clearTimeout(timer);
    playing = false;
  }
  async function preview() {
    const a = MT.app.audio;
    if (playing) { stopPreview(); render(); return; }
    if (!a.ensure()) return;
    const token = ++previewToken;
    playing = true;
    render();
    // Wait for an on-demand sample bank only here. Combat always plays immediately.
    if (a.impactMode === 'heavy' && !a._impacts && a._impactLoad) {
      await Promise.race([a._impactLoad, new Promise(done => setTimeout(done, 500))]);
    }
    const sequence = [
      [0, () => a.playBattleHit({ step:1, magnitude:1 })],
      [310, () => a.playDaggerThrow(0)], [400, () => a.playDaggerHit(0)],
      [450, () => a.playDaggerThrow(2)], [540, () => a.playDaggerHit(2)],
      [590, () => a.playDaggerThrow(4)], [680, () => a.playDaggerHit(4)],
      [960, () => a.playBattleHit({ step:5, magnitude:5, isMega:true, finisher:true })]
    ];
    function next(i) {
      if (token !== previewToken) return;
      if (i === sequence.length || a.muted || a.externalMuted || document.hidden || !box.hasAttribute('open')) {
        stopPreview(); render(); return;
      }
      sequence[i][1]();
      timer = setTimeout(() => next(i+1), (sequence[i+1]?.[0] ?? 1270) - sequence[i][0]);
    }
    next(0);
  }

  const guide = $('ds-instructions');
  function setPage(showGuide) {
    $('ds-main').hidden = showGuide;
    guide.hidden = !showGuide;
    $('ds-title').textContent = showGuide ? '上场方式' : '游戏设置';
    if (!showGuide) render();
    box.scrollTop = 0;
  }
  function back() {
    if (guide.hidden) close();
    else {
      setPage(false);
      $('ds-guide').focus({ preventScroll:true });
    }
  }
  function close() {
    stopPreview();
    if (box.close) box.close();
    else box.removeAttribute('open');
    backdrop?.remove();
    (inBattle ? $('btn-bt-deploy') : home).focus({preventScroll:true});
  }
  function open(battle) {
    const app = MT.app;
    if (!app || box.hasAttribute('open')) return;
    if (battle && (app.busy || app.tutorial?.active || app._battleGestureCancel || !app.battle)) return;
    inBattle = battle;
    if (battle) { app.cancelTapDeploy?.(); app._clearBattleDetails(); }
    setPage(false);
    if (box.showModal) box.showModal();
    else {
      backdrop = document.createElement('div');
      backdrop.id = 'deploy-settings-backdrop';
      backdrop.onclick = close;
      box.before(backdrop);
      box.setAttribute('open','');
      box.classList.add('ds-legacy');
    }
    box.scrollTop = 0;
    closeButton.focus({ preventScroll:true });
  }
  home.onclick = () => open(false);
  $('btn-bt-deploy').onclick = () => open(true);
  $('ds-guide').onclick = () => {
    stopPreview();
    setPage(true);
    $('ds-back').focus({ preventScroll:true });
  };
  $('ds-back').onclick = back;
  closeButton.onclick = close;
  box.oncancel = e => { e.preventDefault(); back(); };
  box.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape') { e.preventDefault(); back(); }
  };
  box.onclick = e => {
    if (e.target !== box) return;
    const r = box.getBoundingClientRect();
    if (e.clientX < r.left || e.clientX > r.right || e.clientY < r.top || e.clientY > r.bottom) close();
  };
  document.addEventListener('visibilitychange', () => {
    if (document.hidden && playing) { stopPreview(); render(); }
  });
  $('btn-title-mute').onclick = () => { stopPreview(); MT.app.toggleMute(); render(); };
  $('ds-music').onclick = () => { MT.app.audio.toggleBgm(); render(); };
  $('ds-tips').onclick = () => { MT.app.toggleContextTips(); render(); };
  listen.onclick = preview;
  for (const btn of box.querySelectorAll('[data-impact]')) {
    btn.onclick = () => {
      stopPreview();
      MT.app.audio.setImpactMode(btn.dataset.impact);
      render();
    };
  }
  for (const btn of box.querySelectorAll('[data-mode]')) {
    btn.onclick = () => {
      const app = MT.app;
      app.cancelTapDeploy?.();
      mode = btn.dataset.mode;
      if (inBattle && app.battle && !app.busy) app.syncBattleUI();
      try { localStorage.setItem(key,mode); deploySessionOnly = false; }
      catch { deploySessionOnly = true; }
      render();
    };
  }
  display.onclick = () => {
    close();
    MT.displaySettings.open(failed => {
      open(inBattle);
      if (failed) status.textContent = '保存失败，已恢复原画面';
      display.focus({ preventScroll:true });
    });
  };
  // Close the top-layer dialog before the title controller opens a different view.
  for (const id of ['btn-title-tutorial','btn-title-credits']) $(id).addEventListener('click',close);
})();
