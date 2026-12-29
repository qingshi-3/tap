// The vault owns filters and scroll position. Enhance only the current codex
// render so the same modal stays available to the roster, wiki and records.
(function (MT) {
  'use strict';

  const champions = {
    core:'u_core_twinblade',discard:'u_disc_maelstrom',poison:'t_poi_lord',frost:'t_frz_lord',
    hand:'t_hnd_lord',summon:'t_sac_lord',blood:'t_bld_lord',dice:'t_dic_lord'
  };
  const D = MT.V14_DATA;
  function covers(body, summary, items) {
    const row = document.createElement('nav');
    row.className = 'fc-volumes';
    row.setAttribute('aria-label', '按流派鉴赏卡面与演武');
    for (const [key, id] of Object.entries(champions)) {
      const group = items.filter(h => h.theme.split('+').includes(key));
      const n = group.filter(h => h.unitId).length;
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.dataset.atlasCollection = key;
      if (key === 'frost') btn.dataset.frostCollection = '';
      btn.style.setProperty('--ink', MT.AtlasScene.accent(key));
      btn.innerHTML = `<canvas width="260" height="106" aria-hidden="true"></canvas>
        <strong>${D.themeOf(key).short}典藏</strong><small>${n} 队员　${group.length - n} 秘宝</small>`;
      btn.onclick = () => {
        summary.querySelector('[data-codex-theme="' + key + '"]').click();
        body.querySelector('.frost-entry')?.focus({preventScroll:true});
      };
      row.append(btn);
      const cv = btn.querySelector('canvas');
      let g;
      try { g = cv.getContext('2d'); } catch (_) {}
      if (!g || g.isContextLost?.()) {
        MT.RuntimeHealth?.record('canvas_failed', {phase:'catalog_cover'});
        continue;
      }
      g.imageSmoothingEnabled = false;
      MT.AtlasScene.landscape(g, key, id, 0);
      MT.FrostArt.load(id, 'idle', true).then(dc => {
        if (cv.isConnected) MT.FrostArt.drawActor(g, dc, 0, 199, 96, 110, 94, true);
      }).catch(() => {}); // 加载失败时仍能从景色与标题进入该流派。
    }
    body.prepend(row);
  }

  let pending, activeBody;
  function stop() {
    pending?.disconnect();
    pending = null;
    if (activeBody) {
      activeBody.replaceChildren();
      activeBody = null;
      MT.FrostArt.prune();
      MT.FrostArt.trimCatalog?.();
    }
  }

  function render(body, summary, entries, badges, themeBadge) {
    activeBody = body;
    for (const grid of body.querySelectorAll('.v16-codex-grid')) grid.classList.add('fc-grid');
    const items = entries.filter(entry => MT.FrostArt.has(entry.id));
    const active = summary.querySelector('[data-codex-theme].active')?.dataset.codexTheme;
    const inCollection = active && active !== 'all';
    const order = items.map(item => item.id);
    if (items.length && active === 'all' && summary.querySelector('[data-codex-kind="all"].active')) {
      covers(body, summary, items);
    }
    if (items.length && inCollection) {
      for (const title of body.querySelectorAll('.v16-codex-sec-title')) {
        title.classList.add('fc-section');
        const label = title.querySelector('span');
        title.style.setProperty('--ink', MT.AtlasScene.accent(active));
        label.textContent = D.themeOf(active).short + '典藏 · ' + label.textContent;
      }
    }
    const byId = new Map(items.map(item => [item.id, item]));
    // Submit only this observer batch. Inscription rows need no sprite work.
    const added = [];
    function mountAdded(removed = false) {
      if (added.length) MT.FrostArt.mount(body, added);
      else if (removed) MT.FrostArt.prune();
      added.length = 0;
    }
    function decorate(card) {
      if (card.dataset.catalogIns) {
        card.innerHTML = D.renderInscriptionSvg?.(card.dataset.catalogIns, 'v16-cc-ins-svg') || '';
        return;
      }
      const item = byId.get(card.dataset.frostEntry);
      const stage = card.querySelector('.fc-landscape');
      card.insertAdjacentHTML('afterbegin', badges(item, !!item.unitId, false));
      // The 2:1 stage reserves the full layout with no offscreen bitmap.
      stage.dataset.frostId = item.id;
      if (!inCollection || item.theme.includes('+')) stage.insertAdjacentHTML('beforeend', themeBadge(item));
    }
    function setNear(card, near) {
      if (!card.dataset.frostEntry) return false;
      const stage = card.querySelector('.fc-landscape');
      if (!near) {
        const canvas = stage.querySelector('canvas');
        if (!canvas) return false;
        canvas.remove();
        stage.dataset.frostId = card.dataset.frostEntry;
        return true;
      }
      if (!stage.dataset.frostId) return false;
      const canvas = document.createElement('canvas');
      canvas.width = 144;
      canvas.height = 72;
      canvas.dataset.frostId = stage.dataset.frostId;
      delete stage.dataset.frostId;
      canvas.dataset.look = 'mini';
      canvas.setAttribute('aria-hidden', 'true');
      stage.prepend(canvas);
      added.push(canvas);
      return false;
    }

    // Keep gallery navigation and keyboard targets available even before scrolling.
    for (const grid of body.querySelectorAll('.fc-grid')) {
      grid.onclick = event => {
        const card = event.target.closest('[data-frost-entry]');
        if (card) MT.FrostGallery.open(card.dataset.frostEntry, card, order);
      };
      grid.onkeydown = event => {
        if (event.key !== 'Enter' && event.key !== ' ') return;
        if (!event.target.matches('[data-frost-entry]')) return;
        event.preventDefault();
        if (!event.repeat) event.target.click();
      };
    }
    const cards = body.querySelectorAll('[data-frost-entry], [data-catalog-ins]');
    // Group DOM writes so scrolling one row doesn't invalidate the entire
    // grid each frame. Keep text and badges, but mount only nearby portraits.
    // FrostArt preloads these and animates only the ones actually onscreen.
    const batchSize = 24, leading = 12;
    const groups = new Map();
    function populate(start) {
      for (let i=start; i<Math.min(cards.length,start+batchSize); i++) {
        if (cards[i].dataset.catalogIns) pending?.unobserve(cards[i]);
        groups.delete(cards[i]);
        decorate(cards[i]);
      }
    }
    populate(0);
    if (window.IntersectionObserver) {
      pending = new IntersectionObserver((changes, observer) => {
        if (observer !== pending) return;
        let removed = false;
        for (const row of changes) {
          if (!row.target.isConnected) continue;
          const start = groups.get(row.target);
          if (start !== undefined && row.isIntersecting) populate(start);
          if (setNear(row.target, row.isIntersecting)) removed = true;
        }
        mountAdded(removed);
      }, {root:body, rootMargin:'440px 0px'});
      for (let i=0; i<cards.length; i++) {
        if (i>=batchSize) groups.set(cards[i],i-i%batchSize);
        else if (cards[i].dataset.catalogIns) continue;
        // Keep the first rows painted for instant return-to-top and short
        // backscrolls. Stop still releases these when the catalog closes.
        if (i < leading) setNear(cards[i], true);
        else pending.observe(cards[i]);
      }
    } else {
      for (let i=batchSize; i<cards.length; i+=batchSize) populate(i);
      for (const card of cards) setNear(card, true);
    }
    mountAdded();
  }

  MT.FrostCatalog = { render, stop };
})(window.MT);
