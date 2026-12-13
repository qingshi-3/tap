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
      const cv = btn.querySelector('canvas'), g = cv.getContext('2d');
      g.imageSmoothingEnabled = false;
      MT.AtlasScene.landscape(g, key, id, 0);
      MT.FrostArt.load(id).then(dc => {
        if (cv.isConnected) MT.FrostArt.drawActor(g, dc, 0, 199, 96, 110, 94, true);
      }).catch(() => {}); // 加载失败时仍能从景色与标题进入该流派。
    }
    body.prepend(row);
  }

  function addCard(card, item, inCollection, order) {
    const scene = card.querySelector('.v16-cc-stage, .v16-cc-icon-stage');
    const canvas = document.createElement('canvas');
    canvas.width = 144;
    canvas.height = 72;
    canvas.dataset.frostId = item.id;
    canvas.dataset.look = 'mini';
    canvas.setAttribute('aria-hidden', 'true');
    scene.replaceChildren(canvas);
    scene.classList.add('fc-landscape');
    card.classList.add('frost-entry');
    card.style.setProperty('--ink', MT.AtlasScene.accent(MT.AtlasScene.themeFor(item)));
    card.dataset.frostEntry = item.id;
    const theme = card.querySelector('.v16-cc-theme');
    if (inCollection && !item.theme.includes('+')) theme.remove();
    else scene.append(theme);

    const name = card.querySelector('.v16-cc-name');
    const hint = document.createElement('span');
    hint.className = 'fc-view';
    hint.textContent = '鉴赏 ›';
    name.append(hint);
    card.tabIndex = 0;
    card.setAttribute('role', 'button');
    card.setAttribute('aria-haspopup', 'dialog');
    card.onclick = () => MT.FrostGallery.open(item.id, card, order);
    card.onkeydown = event => {
      if (event.key !== 'Enter' && event.key !== ' ') return;
      event.preventDefault();
      if (!event.repeat) card.click();
    };
  }

  function render(_app, body, summary, entries) {
    for (const grid of body.querySelectorAll('.v16-codex-grid')) grid.classList.add('fc-grid');
    const items = entries.filter(entry => MT.FrostArt.has(entry.id));
    if (!items.length) { MT.FrostArt.mount(body); return; }
    const active = summary.querySelector('[data-codex-theme].active')?.dataset.codexTheme;
    body.scrollTop = 0;
    const inCollection = active && active !== 'all';
    const order = items.map(item => item.id);
    if (active === 'all' && summary.querySelector('[data-codex-kind="all"].active')) {
      covers(body, summary, items);
    }
    if (inCollection) {
      for (const title of body.querySelectorAll('.v16-codex-sec-title')) {
        title.classList.add('fc-section');
        const label = title.querySelector('span');
        title.style.setProperty('--ink', MT.AtlasScene.accent(active));
        label.textContent = D.themeOf(active).short + '典藏 · ' + label.textContent;
      }
    }
    const cards = body.querySelectorAll('.v16-codex-card');
    entries.forEach((item, i) => {
      if (MT.FrostArt.has(item.id)) addCard(cards[i], item, inCollection, order);
    });
    MT.FrostArt.mount(body);
  }

  MT.FrostCatalog = { render };
})(window.MT);
