// Run state belongs to the caller. Only the bonus recruit can be skipped.
(function (MT) {
  'use strict';
  const visualFrame = window.MT.perf?.requestVisualFrame || (fn => requestAnimationFrame(fn));
  const cancelVisual = window.MT.perf?.cancelVisualFrame || (id => cancelAnimationFrame(id));
  let current = null;

  function node(parent, tag, cls, text) {
    const el = document.createElement(tag);
    el.className = cls;
    if (text != null) el.textContent = text;
    parent.appendChild(el);
    return el;
  }

  function paintPortraits(view, sprites) {
    let next = 0;
    const still = MT.perf?.low || window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const tick = now => {
      if (current !== view || !view.root.isConnected) return;
      if (now >= next && !MT.perf?.visualBlocked?.(view.root)) {
        next = now + 65;
        for (const p of view.portraits) {
          const dc = sprites.getDuelystClip(p.unit, 'idle');
          if (!dc) continue; // the sprite library loads idle sheets on demand
          const cell = dc.kit.frame(dc.clip, still ? 0 : now * 0.8, { loop: true });
          if (!cell || p.index === cell.index) continue;
          p.index = cell.index;
          const {width, height} = p.canvas;
          const ctx = p.canvas.getContext('2d');
          ctx.clearRect(0, 0, width, height);
          MT.AceArt.drawUnit(ctx, dc, cell, width / 2, height - 7, width - 16,
            height - 14, view.route, null, 4);
        }
      }
      if (!still || view.portraits.some(p => p.index === -1)) view.raf = visualFrame(tick, view.root);
    };
    tick(performance.now());
  }

  function describe(box, text) {
    const hint = node(box, 'span', 'exp-hint');
    for (const part of text.split(/([+×−-]?\d+(?:\.\d+)?%?)/g)) {
      if (/\d/.test(part)) node(hint, 'b', 'exp-digit', part);
      else hint.append(part);
    }
  }

  function healingChoice(view, card, heal) {
    const {before, after, amount, max, limit} = heal;
    view.root.classList.add('exp-with-heal');
    view.takeHeal = true;
    const info = node(card, 'span', 'exp-heal');
    node(info, 'span', 'exp-heal-label', '战前最多回复 ' + limit + ' 点生命');
    const preview = node(info, 'span', 'exp-heal-preview');
    if (amount <= 0) {
      preview.textContent = '生命已满　' + before + ' / ' + max;
      return;
    }
    // The switch is a sibling of the route button. Changing it never commits the route.
    const toggle = view.healToggle = node(card.parentNode, 'button', 'exp-heal-toggle');
    toggle.type = 'button';
    preview.setAttribute('aria-live', 'polite');
    view.setHeal = enabled => {
      view.takeHeal = enabled;
      info.classList.toggle('is-skipped', !enabled);
      preview.textContent = enabled
        ? before + ' → ' + after + '（+' + amount + '）'
        : '保持 ' + before + ' / ' + max + ' 出战';
      toggle.textContent = enabled ? '放弃回血' : '改为回血';
    };
    view.setHeal(true);
  }

  function optionCard(view, option, hpMult) {
    const {id, tpl, reward, title, hint, extra} = option;
    const {route} = view;
    const elite = id === 'elite';
    const D = MT.V14_DATA;
    const heal = route && id === 'post' && option.heal;
    const parent = heal ? node(view.row, 'div', 'exp-post-wrap') : view.row;
    const card = node(parent, 'button', 'exp-card');
    card.type = 'button';
    card.dataset.expeditionId = id;
    const theme = D.THEMES[tpl.theme];
    if (!route && theme) {
      card.style.setProperty('--exp-tone', theme.color);
      card.style.setProperty('--exp-shade', theme.bg);
    }
    const banner = node(card, 'span', 'exp-banner');
    const unit = node(banner, 'canvas', 'exp-art');
    unit.width = route ? 204 : 238;
    unit.height = route ? 164 : 142;
    unit.setAttribute('aria-hidden', 'true');
    view.portraits.push({canvas: unit, unit: tpl.unitId, index: -1});
    const info = node(banner, 'span', 'exp-info');
    node(info, 'span', 'exp-kind', route ? (elite ? '精英' : '普通前哨') : reward);
    node(info, 'span', 'exp-name', title);
    const stats = node(info, 'span', 'exp-stats');
    if (route) {
      node(stats, 'span', 'exp-hp', '生命 ' + Math.round(tpl.maxHp * hpMult));
      if (extra) node(info, 'span', 'exp-traits', extra);
    } else {
      node(stats, 'span', 'exp-atk', '攻击 ' + tpl.atk);
      node(stats, 'span', 'exp-def', '守值 ' + D.unitDefOf(tpl, { chapter: view.wave }));
    }
    if (!route && tpl.id === 'u_disc_juggler') {
      describe(card, '出手蓄 1 把飞刀，换掉蓄 2 把。');
      node(card, 'span', 'exp-knife', '队员出手后射出。每把按赤尾的攻击力单独计伤。');
    } else describe(card, tpl.eliteDetail || hint || '');
    if (route) {
      const loot = node(card, 'span', 'exp-loot');
      node(loot, 'span', 'exp-label', '战利品');
      node(loot, 'span', 'exp-prize', reward);
      if (option.extraRecruit) node(card, 'span', 'exp-bonus-label', '额外免费招募 · 3 选 1');
      if (heal) healingChoice(view, card, heal);
    }
    node(card, 'span', 'exp-action', route ? (elite ? '挑战精英' : '攻打前哨') : '招募');
    return card;
  }

  function close() {
    if (!current) return;
    cancelVisual(current.raf);
    current.root.remove();
    current = null;
  }

  function open(game, {type, wave, options, onPick}) {
    close();
    const route = type === 'route';
    const bonus = type === 'bonus';
    const root = node(game.stage, 'section', 'exp-' + type);
    const view = current = {root, route, wave, portraits: [], raf: 0};
    root.id = 'expedition-choice';
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'exp-heading');
    root.tabIndex = -1;
    const map = MT.BATTLE_MAPS?.[wave - 1];
    if (map) root.style.setProperty('--exp-bg', 'url("' + new URL(map.src, document.baseURI).href + '")');
    const run = game.run;
    const hdr = node(root, 'header', 'exp-head');
    node(hdr, 'h2', 'exp-title', route ? '第 ' + wave + ' 章　选择路线' : bonus ? '精英战利品 · 额外招募' : '招募初始队员').id = 'exp-heading';
    if (route) {
      const summary = node(hdr, 'div', 'exp-caption');
      node(summary, 'span', 'exp-hp', '我方生命 ' + run.squadHp + ' / ' + run.squadMaxHp);
      node(summary, 'span', 'exp-wallet', '金币 ' + run.gold);
    } else if (bonus) {
      node(hdr, 'div', 'exp-caption', '当前队伍 ' + run.roster.length + ' 人　可免费招募一人，也可跳过');
    } else {
      const twoBlades = run.roster.filter(h => h.id === 'st_blade').length === 2;
      node(hdr, 'div', 'exp-caption', twoBlades
        ? '选一人加入初始牌组，替换两名追风剑客中的一名'
        : '选择一人替换追风剑客，洗入初始牌组');
    }
    view.row = node(root, 'div', 'exp-row');
    const hp = route ? MT.V14_META.battleAscension(run.ascension || 0, wave).hpMult : 1;
    const cards = options.map(option => optionCard(view, option, hp));
    const post = cards.find(card => card.dataset.expeditionId === 'post');
    if (bonus) {
      const skip = node(root, 'button', 'exp-skip', '跳过招募');
      skip.type = 'button';
      skip.dataset.expeditionId = 'skip';
    }
    const controls = [...root.querySelectorAll('button')];
    if (route) node(root, 'div', 'exp-note', '任选一战，获胜后进入商店，再挑战首领');
    // Keep the full rules visible even for the longest card descriptions.
    for (const el of root.querySelectorAll('.exp-hint,.exp-prize')) {
      let size = parseFloat(getComputedStyle(el).fontSize);
      while (el.scrollHeight > el.clientHeight + 1 && size > 19) el.style.fontSize = --size + 'px';
    }

    for (const kind of ['pointerdown', 'pointerup', 'touchstart', 'touchend']) {
      root.addEventListener(kind, e => e.stopPropagation(), { passive: true });
    }
    root.onkeydown = e => {
      e.stopPropagation();
      const active = document.activeElement;
      if (view.healToggle && (active === post || active === view.healToggle) &&
          (e.key === 'ArrowDown' || e.key === 'ArrowUp')) {
        e.preventDefault();
        (active === post ? view.healToggle : post).focus({preventScroll:true});
        return;
      }
      if (e.key !== 'Tab' && e.key !== 'ArrowRight' && e.key !== 'ArrowLeft') return;
      e.preventDefault();
      const back = e.key === 'ArrowLeft' || e.shiftKey;
      const list = e.key === 'Tab' ? controls : cards;
      const i = list.indexOf(active === view.healToggle && list === cards ? post : active);
      const index = i < 0 ? (back ? list.length - 1 : 0) : (i + (back ? -1 : 1) + list.length) % list.length;
      list[index].focus({preventScroll:true});
    };
    root.onclick = e => {
      e.preventDefault();
      e.stopPropagation();
      if (view !== current || view.picked) return;
      if (view.healToggle && e.target.closest('.exp-heal-toggle') === view.healToggle) {
        view.setHeal(!view.takeHeal);
        game.audio?.playPickup?.();
        return;
      }
      const card = e.target.closest('button[data-expedition-id]');
      if (!card) return;
      view.picked = true;
      game.audio?.playPickup?.();
      const id = card.dataset.expeditionId;
      if (id === 'post' && view.takeHeal !== undefined) onPick(id, view.takeHeal);
      else onPick(id);
    };
    root.focus({preventScroll:true});
    paintPortraits(view, game.sprites);
  }

  MT.ExpeditionUI = {open, close};
})(window.MT);
