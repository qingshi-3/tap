// One local preview per visit. Only the wear button commits a cosmetic preference.
(function (MT) {
  'use strict';
  const icon = path => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${path}"/></svg>`;
  const shirt = icon('M8 3 3 5 1 10l4 2 1-2v11h12V10l1 2 4-2-2-5-5-2a4 4 0 0 1-8 0ZM11 12h2m-2 4h2');
  const expand = icon('M9 3H3v6m12-6h6v6M3 15v6h6m12-6v6h-6');
  const check = icon('M3 12l6 6L21 5');
  const entry = `<button type="button" data-open-skins aria-haspopup="dialog">${shirt}更换皮肤</button>`;

  function open(hero, opener, onClose) {
    const skins = MT.Skins.list(hero.id);
    const host = document.getElementById('stage');
    const gallery = document.getElementById('deck-select-modal');
    const root = document.createElement('div');
    root.id = 'skin-wardrobe';
    root.setAttribute('role','dialog');
    root.setAttribute('aria-modal','true');
    root.setAttribute('aria-labelledby','skin-heading');
    root.innerHTML = `
      <button type="button" id="skin-back" class="sw-dark">${icon('M22 12H3m8-8-8 8 8 8')}返回点将</button>
      <button type="button" id="skin-portrait" aria-label="查看完整立绘">
        <img alt="" draggable="false"><span class="sw-dark">${expand}查看立绘</span>
      </button>
      <div class="sw-spine"><i></i></div>
      <div class="sw-panel">
        <header>
          <div class="sw-kicker" id="skin-heading">${shirt}主将衣橱<b>◆</b><span></span><i></i></div>
          <div class="sw-heading"><h2></h2><p></p></div>
        </header>
        <section aria-label="技能演示">
          <div class="sw-battle">
            <canvas width="1300" height="520" aria-label="战斗形象与技能演示"></canvas>
            <i></i><i></i><i></i><i></i>
            <button type="button" id="skin-zoom" class="sw-dark" aria-label="放大战斗演示">${expand}</button>
          </div>
          <div class="sw-skills">${[1,2,3].map(n =>
            `<button type="button" data-level="${n}"><i></i><span></span></button>`).join('')}</div>
        </section>
        <section class="sw-shelf" aria-label="选择皮肤">
          <div class="sw-kicker"><em></em>选择皮肤<i></i></div>
          <div class="sw-choices">
            <div class="sw-cards"></div>
            <div class="sw-actions">
              <div class="sw-current">当前穿戴<span></span></div>
              <button type="button" id="skin-equip"></button>
            </div>
          </div>
        </section>
      </div>
      <button type="button" id="skin-close" class="sw-dark" hidden>${icon('M4 4l16 16M4 20 20 4')}关闭</button>
      <div class="sw-toast" role="status" aria-live="polite"></div>`;
    const find = selector => root.querySelector(selector);
    const back = find('#skin-back'), close = find('#skin-close'), zoom = find('#skin-zoom');
    const portrait = find('#skin-portrait'), equip = find('#skin-equip'), toast = find('.sw-toast');
    const moves = [...root.querySelectorAll('[data-level]')];
    const cards = skins.map(skin => {
      const button = document.createElement('button');
      button.type = 'button';
      button.dataset.skinId = skin.id;
      button.innerHTML = `<img alt="" draggable="false" hidden><small>加载中</small><span></span><i>${check}</i>`;
      button.querySelector('span').textContent = skin.tag + '·' + skin.name;
      button.onclick = () => select(skin);
      find('.sw-cards').append(button);
      return button;
    });
    find('#skin-heading span').textContent = hero.name;
    host.append(root);
    gallery.inert = true;
    let displayed = MT.Skins.resolve(hero.id), requested = MT.Skins.selected(hero.id);
    let scene, playing = 0, saving = false, timer;
    const loaded = new Set([skins[0].id, displayed.id]);

    function say(message) {
      clearTimeout(timer);
      toast.textContent = message;
      timer = setTimeout(() => { toast.textContent = ''; }, 1900);
    }

    function status() {
      const worn = MT.Skins.resolve(hero.id);
      const pending = requested !== displayed.id;
      const equipped = MT.Skins.selected(hero.id) === displayed.id;
      find('.sw-current span').textContent = worn.name;
      equip.disabled = saving || pending || equipped;
      equip.innerHTML = saving ? '穿戴中' : pending ? '加载中' :
        equipped ? check + '已穿戴' : shirt + '穿戴皮肤';
      cards.forEach((card, i) => {
        const skin = skins[i];
        card.classList.toggle('worn', worn.id === skin.id);
        card.setAttribute('aria-pressed', String(requested === skin.id));
        card.setAttribute('aria-label', skin.tag + ' · ' + skin.name + (skin.id === worn.id ? '，已穿戴' : '，试穿'));
      });
    }

    function mark(level = 0) {
      playing = level;
      moves.forEach((button, i) => {
        const move = displayed.moves?.[i];
        button.hidden = !move;
        if (!move) return;
        const active = i + 1 === playing;
        const label = ['一击','二击','三击'][i] + '·' + move;
        button.classList.toggle('playing', active);
        button.querySelector('span').textContent = label;
        button.setAttribute('aria-label', (active ? '停止' : '播放') + label);
        button.disabled = !scene || requested !== displayed.id;
      });
    }

    function show(skin) {
      displayed = skin;
      root.dataset.skin = skin.id;
      root.classList.toggle('sw-default', skin.id === skins[0].id);
      find('.sw-heading h2').textContent = skin.name;
      find('.sw-heading p').textContent = skin.description;
      const img = portrait.querySelector('img');
      img.src = skin.portrait.card;
      img.alt = hero.name + ' · ' + skin.name;
      scene?.select(skin.id);
      mark();
      status();
    }

    // Wait for the entire asset set before replacing any preview image. A stale load
    // can fill its own thumbnail, but must never override a newer selection.
    async function prepare(skin, card) {
      if (card.hasAttribute('aria-busy')) return;
      card.setAttribute('aria-busy', 'true');
      const label = card.querySelector('small');
      label.textContent = '加载中';
      const result = await MT.Skins.load(skin.id).catch(() => null);
      if (!root.isConnected) return;
      card.removeAttribute('aria-busy');
      if (result?.id === skin.id) {
        loaded.add(skin.id);
        const thumb = card.querySelector('img');
        thumb.src = skin.portrait.card;
        thumb.hidden = false;
        label.hidden = true;
      } else {
        label.textContent = '点击重试';
      }
      if (requested !== skin.id || displayed.id === requested) {
        // A saved look may finish loading while the player is trying another one.
        if (skin.id === MT.Skins.selected(hero.id)) status();
        return;
      }
      if (!loaded.has(requested)) {
        requested = skins[0].id;
        say('皮肤加载失败，已显示默认形象');
      }
      show(loaded.has(skin.id) ? skin : skins[0]);
    }

    function select(skin) {
      if (saving || requested === skin.id) return;
      toast.textContent = '';
      requested = skin.id;
      if (loaded.has(requested)) return show(skin);
      scene?.stop();
      mark();
      status();
      prepare(skin, cards[skins.indexOf(skin)]);
    }

    equip.onclick = async () => {
      if (equip.disabled) return;
      saving = true;
      status();
      const ok = await MT.Skins.equip(hero.id, displayed.id).catch(() => false);
      if (!root.isConnected) return;
      saving = false;
      status();
      if (ok) {
        MT.app?.audio?.playPickup?.();
        cards[skins.indexOf(displayed)].focus({preventScroll:true});
      }
      say(ok ? '已穿戴 · ' + displayed.name : '穿戴失败，请重试');
    };

    function play(level) {
      if (moves[level - 1].disabled || moves[level - 1].hidden) return;
      if (level === playing) { scene.stop(); mark(); return; }
      scene.play(level);
      mark(level);
    }
    function focusMode(mode) {
      const previous = root.dataset.focus;
      if (mode === 'art') { scene?.stop(); mark(); }
      root.dataset.focus = mode;
      close.hidden = !mode;
      portrait.setAttribute('aria-label', mode === 'art' ? '返回衣橱' : '查看完整立绘');
      (mode ? close : previous === 'art' ? portrait : zoom).focus({preventScroll:true});
    }
    function exit() {
      if (root.dataset.focus) return focusMode('');
      window.removeEventListener('keydown', keydown, true);
      clearTimeout(timer);
      scene?.destroy();
      root.remove();
      gallery.inert = false;
      opener.focus({preventScroll:true});
      onClose();
    }
    function keydown(e) {
      if (e.altKey || e.ctrlKey || e.metaKey) return;
      if (e.key === 'Tab') {
        const visible = [...root.querySelectorAll('button:enabled')].filter(b => b.offsetWidth);
        const index = visible.indexOf(document.activeElement);
        const next = index < 0 ? 0 : (index + (e.shiftKey ? -1 : 1) + visible.length) % visible.length;
        visible[next]?.focus({preventScroll:true});
        e.preventDefault();
      } else if (e.key === 'Escape') {
        if (!e.repeat) exit();
        e.preventDefault();
        e.stopImmediatePropagation();
      } else if (!root.dataset.focus && (e.key === 'ArrowLeft' || e.key === 'ArrowRight')) {
        const index = skins.findIndex(s => s.id === requested);
        const next = (index + (e.key === 'ArrowLeft' ? -1 : 1) + skins.length) % skins.length;
        select(skins[next]);
        cards[next].focus({preventScroll:true});
        e.preventDefault();
      } else if (!e.repeat && /^[123]$/.test(e.key) && root.dataset.focus !== 'art') {
        play(Number(e.key));
        e.preventDefault();
      }
    }
    back.onclick = close.onclick = exit;
    portrait.onclick = () => focusMode(root.dataset.focus === 'art' ? '' : 'art');
    zoom.onclick = () => focusMode('theatre');
    moves.forEach((btn, i) => { btn.onclick = () => play(i + 1); });
    window.addEventListener('keydown', keydown, true);
    scene = MT.SkinPreview?.create(find('canvas'), () => mark());
    show(displayed);
    skins.forEach((skin,i) => prepare(skin, cards[i]));
    back.focus({preventScroll:true});
  }

  MT.SkinWardrobe = { entry, open };
})(window.MT);
