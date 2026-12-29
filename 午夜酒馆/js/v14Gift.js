// Keep the input outside the scaled game canvas so the OS keyboard can resize it.
(() => {
  'use strict';
  const settings = document.getElementById('btn-title-settings');
  if (!settings || document.getElementById('btn-title-gift')) return;
  const trigger = document.createElement('button');
  trigger.type = 'button';
  trigger.id = 'btn-title-gift';
  trigger.className = 'title-util-btn';
  trigger.textContent = '兑换码';
  trigger.setAttribute('aria-haspopup', 'dialog');
  trigger.setAttribute('aria-controls', 'gift-modal');
  settings.before(trigger);

  const modal = document.createElement('dialog');
  modal.id = 'gift-modal';
  modal.setAttribute('role', 'dialog');
  modal.setAttribute('aria-modal', 'true');
  modal.setAttribute('aria-labelledby', 'gift-label');
  modal.innerHTML = `
    <form id="gift-form" autocomplete="off">
      <header>
        <label id="gift-label" for="gift-code">兑换码</label>
        <button id="gift-close" type="button" aria-label="关闭兑换码">×</button>
      </header>
      <div class="gift-entry">
        <input id="gift-code" type="text" placeholder="输入或粘贴兑换码" autofocus
          enterkeyhint="go" autocapitalize="off" autocorrect="off" spellcheck="false"
          aria-describedby="gift-message" />
        <button id="gift-submit" type="submit">兑换</button>
      </div>
      <p id="gift-message" role="status" aria-live="polite"></p>
      <small id="gift-sync"></small>
    </form>`;
  document.body.append(modal);
  const form = modal.querySelector('form');
  const input = modal.querySelector('input');
  const submit = modal.querySelector('#gift-submit');
  const message = modal.querySelector('#gift-message');
  const viewport = window.visualViewport;
  const sync = modal.querySelector('#gift-sync');
  let pending = false, syncTimer;
  function showSync() {
    const status = window.MT?.app?.tap?.syncStatus || '暂未获取';
    const text = '存档状态　' + status;
    if (sync.textContent !== text) sync.textContent = text;
  }

  function fit() {
    const height = viewport?.height || window.innerHeight;
    modal.style.top = (viewport?.offsetTop || 0) + 'px';
    modal.style.height = height + 'px';
    modal.classList.toggle('gift-compact', height < 210);
  }
  function feedback(text, state = '') {
    message.textContent = text;
    message.dataset.state = state;
    input.setAttribute('aria-invalid', String(state === 'error'));
  }
  function updatePolling() {
    clearInterval(syncTimer);
    if (window.MT?.perf?.visualBlocked?.()) return;
    showSync();
    syncTimer = setInterval(showSync, 1000);
  }
  window.MT?.perf?.onVisualChange?.(() => {
    if (modal.hasAttribute('open')) updatePolling();
  });
  trigger.onclick = () => {
    if (modal.hasAttribute('open')) return;
    form.reset();
    updatePolling();
    feedback('');
    fit();
    viewport?.addEventListener('resize', fit);
    viewport?.addEventListener('scroll', fit);
    window.addEventListener('resize', fit);
    if (modal.showModal) modal.showModal();
    else modal.setAttribute('open', '');
    input.focus({preventScroll:true});
  };
  function close() {
    if (pending) return;
    clearInterval(syncTimer);
    viewport?.removeEventListener('resize', fit);
    viewport?.removeEventListener('scroll', fit);
    window.removeEventListener('resize', fit);
    if (modal.close) modal.close();
    else modal.removeAttribute('open');
    trigger.focus({preventScroll:true});
  }
  modal.querySelector('#gift-close').onclick = close;
  modal.onclick = e => { if (e.target === modal) close(); };
  modal.oncancel = e => { e.preventDefault(); close(); };
  modal.onkeydown = e => {
    e.stopPropagation();
    if (e.key === 'Escape' && !e.isComposing) { e.preventDefault(); close(); }
  };
  input.oninput = () => feedback('');
  form.onsubmit = async e => {
    e.preventDefault();
    if (pending) return;
    if (!input.value.trim()) {
      feedback('请先输入兑换码', 'error');
      input.focus({preventScroll:true});
      return;
    }
    pending = submit.disabled = input.readOnly = true;
    input.blur();
    feedback('正在兑换…');
    try {
      const app = window.MT.app;
      const result = await app.meta.redeemGift(input.value);
      feedback(result.message, result.ok ? 'success' : 'error');
      if (result.ok) {
        input.value = '';
        document.getElementById('title-orbs').textContent = app.meta.data.orbs;
      }
    } catch (_) {
      feedback('兑换未完成，请稍后重试', 'error');
    } finally {
      showSync();
      pending = submit.disabled = input.readOnly = false;
    }
  };
})();
