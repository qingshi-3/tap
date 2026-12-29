// Device preference only. The game save and cloud sync never own this value.
(() => {
  'use strict';
  const MT = window.MT;
  if (!MT.SHOGUN_UI || MT.hupuViewport || MT.V14_TAP?.bridge === null) return;

  const key = 'mt_display_fit_v1';
  const defaults = { mode: 'auto', size: 95, position: 0 };
  function read() {
    try {
      const v = JSON.parse(localStorage.getItem(key));
      if (v?.mode === 'fill') return { ...defaults, mode: 'fill' };
      if (v?.mode === 'manual' && Number.isInteger(v.size) && v.size >= 75 && v.size <= 100 &&
          Number.isInteger(v.position) && Math.abs(v.position) <= 100) return v;
    } catch { /* Missing storage or invalid preference: use the original layout. */ }
    return defaults;
  }
  let saved = read();
  let draft = null;
  MT.displayFit = (w, h) => {
    const pref = draft || saved;
    if (pref.mode === 'auto' || w <= h) return null;
    const manual = pref.mode === 'manual';
    const scale = Math.min(w / 1280, h / 720) * (manual ? pref.size / 100 : 1);
    const room = Math.max(0, (h - 720 * scale) / 2);
    return { scale, shiftY: manual ? room * pref.position / 100 : 0 };
  };

  MT.displaySettings = {
    open,
    label: () => ({ auto: '自动适配', fill: '等比放大', manual: '手动缩放' })[saved.mode]
  };
  function open(onReturn) {
    if (draft) return;
    const box = document.createElement('dialog');
    box.id = 'display-fit';
    box.setAttribute('aria-label', '画面适配');
    box.innerHTML = `
      <section class="df-edit">
        <header><strong>画面适配</strong><button data-reset>恢复默认</button></header>
        <div class="df-modes">
          <button data-mode="auto">自动适配</button>
          <button data-mode="fill">等比放大</button>
          <button data-mode="manual">手动缩放</button>
        </div>
        <p></p>
        <div class="df-sliders">
          <label>画面大小<input type="range" min="75" max="100" aria-label="画面大小"><output></output></label>
          <label>上下位置<input type="range" min="-100" max="100" aria-label="上下位置"><output></output></label>
        </div>
        <footer><button data-cancel>取消</button><button class="df-primary" data-apply>应用</button></footer>
      </section>
      <section class="df-confirm" hidden>
        <strong>保留当前画面？</strong><p role="status"></p>
        <footer><button data-undo>还原</button><button class="df-primary" data-save>保留设置</button></footer>
      </section>`;
    const find = s => box.querySelector(s);
    const [size, position] = box.querySelectorAll('input');
    const [percent, offset] = box.querySelectorAll('output');
    const modes = box.querySelectorAll('[data-mode]');
    let timer, deadline, backdrop;
    function preview() {
      for (const btn of modes) btn.setAttribute('aria-pressed', btn.dataset.mode === draft.mode);
      find('.df-sliders').hidden = draft.mode !== 'manual';
      size.value = draft.size;
      position.value = draft.position;
      percent.textContent = draft.size + '%';
      const full = draft.size === 100 && innerWidth / innerHeight >= 16 / 9;
      position.disabled = full;
      offset.textContent = full || !draft.position ? '居中' :
        (draft.position < 0 ? '上' : '下') + Math.abs(draft.position) + '%';
      find('p').textContent = {
        auto: '默认模式，根据屏幕安全区域自动调整。',
        fill: '保持 16:9，尽量铺满屏幕。按钮被遮挡时可手动缩小。',
        manual: full ? '画面已满高，缩小后可上下移动。' : '左右拖动位置滑杆，向上或向下移动画面。'
      }[draft.mode];
      MT.app.fitViewport();
    }
    function finish(keep = false) {
      if (!draft) return;
      clearInterval(timer);
      let failed = false;
      if (keep && Date.now() < deadline) {
        try {
          if (draft.mode === 'auto') localStorage.removeItem(key);
          else localStorage.setItem(key, JSON.stringify(draft));
          saved = draft;
        } catch { failed = true; }
      }
      draft = null;
      window.removeEventListener('pagehide', cancel);
      window.removeEventListener('resize', preview);
      document.removeEventListener('visibilitychange', hide);
      box.close?.();
      box.remove();
      backdrop?.remove();
      MT.app.fitViewport();
      onReturn?.(failed);
    }
    function cancel() { finish(); }
    function hide() { if (document.hidden) cancel(); }
    function tick() {
      const seconds = Math.ceil((deadline - Date.now()) / 1000);
      if (seconds <= 0) return cancel();
      find('.df-confirm p').textContent = seconds + ' 秒后自动还原';
    }
    for (const btn of modes) btn.onclick = () => { draft.mode = btn.dataset.mode; preview(); };
    size.oninput = position.oninput = () => {
      draft.size = +size.value;
      draft.position = +position.value;
      preview();
    };
    find('[data-reset]').onclick = () => { draft = { ...defaults }; preview(); };
    find('[data-cancel]').onclick = find('[data-undo]').onclick = cancel;
    find('[data-save]').onclick = () => finish(true);
    find('[data-apply]').onclick = () => {
      find('.df-edit').hidden = true;
      find('.df-confirm').hidden = false;
      find('[data-undo]').focus();
      deadline = Date.now() + 15000;
      tick();
      timer = setInterval(tick, 250);
    };
    box.oncancel = cancel;
    box.onkeydown = e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault(); cancel(); }
    };
    document.body.append(box);
    if (box.showModal) box.showModal();
    else {
      backdrop = document.createElement('div');
      backdrop.id = 'display-fit-backdrop';
      box.before(backdrop);
      box.setAttribute('open', '');
      box.classList.add('df-legacy');
    }
    draft = { ...saved };
    window.addEventListener('pagehide', cancel);
    window.addEventListener('resize', preview);
    document.addEventListener('visibilitychange', hide);
    preview();
  }
})();
