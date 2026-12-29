// The route graph and its rewards belong to the run. This view only previews and
// confirms a node supplied by the caller, including on a restored journey.
(function (MT) {
  'use strict';
  const labels = {tavern:'酒馆',post:'前哨', elite:'精英', story:'奇遇', sendoff:'送别营', camp:'营地', boss:'首领',
    patrol:'巡逻队', raid:'强敌', rescue:'救援', relay:'轮换', skirmish:'遭遇战', bypass:'捷径'};
  const actions = {post:'攻打前哨', elite:'挑战精英', story:'前哨 · 奇遇', sendoff:'前哨 · 送别营', camp:'进入营地',
    patrol:'迎战巡逻队', raid:'挑战强敌', rescue:'前往救援', relay:'支援轮换', skirmish:'迎战', bypass:'走捷径'};
  const roadActions = {...actions, tavern:'进入酒馆', boss:'挑战首领', story:'探索奇遇', camp:'扎营休整'};
  const paths = {
    tavern:'M2 1h12v2H2zM1 4h14v2h1v2H0V6h1zM2 9h2v4h3V9h6v4h1V9h1v6H1V9z',
    rescue:'M6 1h4v5h5v4h-5v5H6v-5H1V6h5z',
    relay:'M10 0h1v1h1v1h1v1h1v1h1v1h-1v1h-1v1h-1v1h-2V6H4v2H1V5h1V4h1V3h7z M6 16H5v-1H4v-1H3v-1H2v-1H1v-1h1v-1h1V9h1V8h2v2h6V8h3v3h-1v1h-1v1H6z',
    skirmish:'M1 1h3v1h1v1h1v1h1v1h1v1h1V5h1V4h1V3h1V2h1V1h3v3h-1v1h-1v1h-1v1h-1v1h-1v1h1v1h1V9h2v2h-1v1h1v1h1v2h-3v-1h-1v-1h-1v1H9v-2h1v-1H9v-1H8v1H7v1h1v2H6v-1H5v1H4v1H1v-2h1v-1h1v-1H2V9h2v1h1V9h1V8H5V7H4V6H3V5H2V4H1z',
    bypass:'M5 1h7v3h-1v2h-1v3h2v1h2v1h1v3H9v-1H6v1H2v-4h2V9h1V8H2V7H1V6h5V5H2V4H1V3h4z',
    patrol:'M1 2h4V1h2V0h2v1h2v1h4v8h-1v2h-2v1h-1v1H9v1H7v-1H5v-1H4v-1H2v-2H1z M3 4v5h1v2h2v1h1V3H6v1z',
    raid:'M6 0h4v2h2v1h1v2h1v2h1v5h-2v2h-2v1H9V9h1V8h2V7H9v1H7V7H4v1h2v1h1v6H5v-1H3v-2H1V7h1V5h1V3h1V2h2z M7 2v3h2V2z',
    locate:'M7 0h2v2h3v1h1v1h1v3h2v2h-2v3h-1v1h-1v1H9v2H7v-2H4v-1H3v-1H2V9H0V7h2V4h1V3h1V2h3zM5 4v1H4v6h1v1h6v-1h1V5h-1V4z M6 6h4v4H6z',
    west:'M10 1h3v2h-1v1h-1v1h-1v1H9v1H8v2h1v1h1v1h1v1h1v1h1v2h-3v-1H9v-1H8v-1H7v-1H6v-1H5V9H4V7h1V6h1V5h1V4h1V3h1V2h1z',
    post:'M1 1h4v1h1v1h1v1h1v1h1v1h1v1h1v1H9v2H7V9H6V8H5V7H4V6H3V5H2V4H1z M12 7h2v2h-1v1h-1v2h1v1h1v1h1v2h-3v-1h-1v-1h-1v-1H9v1H7v-2h1v-1h1v-1h1V9h1V8h1z',
    elite:'M0 1h2v2h2v2h1V3h2V2h2v1h2v2h1V3h2V1h2v5h-1v2h-2v4h-2v3H9v-2H7v2H5v-3H3V8H1V6H0z M4 7v3h3V8H6V7z M12 7h-2v1H9v2h3z',
    story:'M4 1h8v1h2v5h-2v1h-2v1H9v2H6V8h1V7h2V6h2V4h-1V3H6v1H5v2H2V3h1V2h1z M6 13h3v3H6z',
    sendoff:'M2 1h2v1h5v1h5v1h-1v1h-1v1h-1v1h1v1h1v1h1v1H8V9H4v6H2z',
    camp:'M6 0h2v1h1V0h2v2h-1v2h1v2h1v2h1v2h1v2h1v1h1v2H0v-2h1v-1h1v-2h1V8h1V6h1V4h1V2z M7 8v2H6v2H5v2h6v-2h-1v-2H9V8z',
    boss:'M0 3h2v2h2v2h1V6h1V4h1V2h2v2h1v2h1v1h1V5h2V3h2v5h-1v3H1V8H0z M1 12h14v2H1z',
    lock:'M5 1h6v1h1v1h1v4h1v8H2V7h1V3h1V2h1z M5 7h6V4h-1V3H6v1H5z M7 9v4h2V9z',
    done:'M1 8h2v1h1v1h1v1h1v-1h1V9h1V8h1V7h1V6h1V5h1V4h1V3h2v3h-1v1h-1v1h-1v1h-1v1h-1v1h-1v1H8v1H7v1H5v-1H4v-1H3v-1H2v-1H1z',
    map:'M0 3l5-2 6 2 5-2v12l-5 2-6-2-5 2z M2 4v8l2-1V3z M6 3v8l4 2V5z M12 5v8l2-1V4z'
  };
  let current;

  function el(parent, tag, cls, text) {
    const child = document.createElement(tag);
    child.className = cls;
    if (text != null) child.textContent = text;
    if (tag === 'button') child.type = 'button';
    parent.appendChild(child);
    return child;
  }

  function svg(parent, tag, props) {
    const child = document.createElementNS('http://www.w3.org/2000/svg', tag);
    for (const [key, value] of Object.entries(props)) child.setAttribute(key, value);
    parent.appendChild(child);
    return child;
  }

  function icon(parent, type) {
    const image = svg(parent, 'svg', {viewBox:'0 0 16 16', 'aria-hidden':'true', class:'xm-icon'});
    svg(image, 'path', {d:paths[type], fill:'currentColor', 'fill-rule':'evenodd'});
    return image;
  }

  function mount(game, show) {
    const run = game.run;
    const pips = document.getElementById('camp-wave-pips');
    const old = document.getElementById('btn-explore-map');
    if (!run?.explore || run.endless) {
      old?.remove();
      return;
    }
    if (run.explore.version !== 3 && run.stage === 'outpost' && run.wave >= 2) {
      const label = document.querySelector('#btn-shop-next .camp-cta-k');
      if (label) label.textContent = '选择路线';
    }
    if (!pips) return;
    const btn = old || el(pips.parentNode, 'button', 'xm-open');
    if (!old) {
      btn.id = 'btn-explore-map';
      icon(btn, 'map');
      el(btn, 'span', '', '远征地图');
      pips.before(btn);
    }
    btn.onclick = event => {
      event.stopPropagation();
      if (run === game.run && run.phase === 'shop' && !current) show();
    };
  }

  function close() {
    if (!current) return;
    clearTimeout(current.timer);
    current.root.remove();
    current = null;
  }

  // Static idle frame. The first lookup can trigger a lazy sprite load.
  function portrait(view, box, item) {
    clearTimeout(view.timer);
    const unit = item.enemy?.unitId;
    const fallback = icon(box, item.kind);
    if (!unit || !view.game.sprites?.getDuelystClip || !MT.AceArt) return;
    let tries = 0;
    const paint = () => {
      if (current !== view || !box.isConnected) return;
      const dc = view.game.sprites.getDuelystClip(unit, 'idle');
      const frame = dc?.kit.frame(dc.clip, 0, {loop:true});
      if (!frame) {
        if (++tries < 45) view.timer = setTimeout(paint, 80);
        return;
      }
      const art = el(box, 'canvas', 'xm-art');
      art.width = 184;
      art.height = 154;
      MT.AceArt.drawUnit(art.getContext('2d'), dc, frame, 92, 146, 176, 138, true, null, 4);
      fallback.remove();
    };
    paint();
  }

  function bossHint(enemy) {
    const D = MT.V14_DATA;
    const cycle = enemy.cycle.map(k => D.BOSS_ACTIONS[k]?.name || k).join(' → ');
    const traits = enemy.traits.map(t => D.ENEMY_TRAITS[t]?.name).filter(Boolean).join(' · ');
    return [traits, cycle, D.bossRuleHint(enemy)].filter(Boolean).join('　');
  }

  function details(view, item) {
    const {info, game, entries, selecting, initial, onPick, onClose, roads} = view;
    const {kind, wave, enemy, title, hint, reward, next, available} = item;
    const run = game.run;
    const boss = kind === 'boss';
    const active = selecting && available && (!boss || roads);
    view.syncAction = null;
    info.replaceChildren();
    info.dataset.kind = kind;
    portrait(view, el(info, 'div', 'xm-art-box'), item);
    const copy = el(info, 'div', 'xm-copy');
    const line = el(copy, 'div', 'xm-main');
    const extra = item.step === 'approach' || item.step === 'support';
    const label = extra && !enemy ? (item.step === 'approach' ? '先遣战' : '支援') : (item.lane || '') + labels[kind];
    el(line, 'span', 'xm-kind', '第 ' + wave + ' 章 · ' + label);
    if (!view.steps || title !== label || enemy) el(line, 'span', 'xm-name', extra && enemy ? enemy.name : title);
    if (enemy) {
      const asc = MT.V14_META.battleAscension(run.ascension || 0, wave);
      const name = kind === 'story' && !title.includes(enemy.name) ? enemy.name + '　' : '';
      el(line, 'span', 'xm-hp', name + '生命 ' + Math.round(enemy.maxHp * asc.hpMult));
      if (run.explore?.version===4) {
        if(enemy.reward)el(line,'span','xm-gold','赏金 '+Math.max(1,enemy.reward+(run.hero.rewardDelta||0))+' 金');
      } else if (kind !== 'post' && (!view.steps || boss || kind === 'elite' || kind === 'story')) {
        el(line, 'span', 'xm-gold', '赏金 ' + Math.max(1, enemy.reward + (run.hero.rewardDelta || 0)) + ' 金');
      }
    }
    let rule = boss && enemy ? bossHint(enemy) : enemy?.eliteDetail || hint;
    if (roads && enemy && (kind === 'post' || kind === 'elite')) {
      rule = enemy.eliteDetail || enemy.routeHint || '';
    }
    if (boss && !enemy) rule = hint || '抵达本章后揭晓首领。';
    if (!roads && kind === 'story' && enemy) rule = [enemy.routeHint, rule].filter(Boolean).join('　');
    if (!roads && kind === 'camp') rule += wave === 6 ? ' · 仅收利息' : ' · 收半额赏金和利息';
    if (run.explore?.version===4 && !boss && enemy) rule=enemy.eliteDetail || bossHint(enemy) || hint;
    if (rule) el(copy, 'div', 'xm-rule', rule);
    if (reward) {
      const prefix = !roads && kind === 'elite' && enemy ? '精英奖励　' :
        !roads && (kind === 'story' || kind === 'sendoff') && !item.unknown ? '放弃速胜金 · ' : '';
      el(copy, 'div', 'xm-gold', prefix + reward);
    }
    const target = el(info, 'div', 'xm-target');
    const destinations = next.map(id => entries.get(id)).filter(Boolean).map(n => (n.lane || '') + labels[n.kind]);
    let note = destinations.length ? '下章可去' : '本章首领';
    let route = destinations.join('·') || view.columns?.[wave-1].boss?.name || '抵达本章后揭晓';
    if (roads) {
      note = item.locked ? '路线已锁定' : item.chosen ? '已走过' : active ? '下一站' : '路线预览';
      if (item.market) note += boss ? ' · 战后进店' : ' · 过站进店';
      if (item.locked) route = '当前路线无法到达';
      else if (boss && !next.length) route = '通关后可战十王';
      else if (boss && !enemy) route = '抵达本章后揭晓';
      else if (boss && item.chosen) route = '已击败首领';
      else if (next.length > 1 && entries.get(next[0])?.lane) route = '首领 · ' + next.map(id => entries.get(id).lane).join('/');
      else route = [...new Set(destinations)].join('·');
    } else if (view.steps) {
      note = item.locked ? '路线已锁定' : item.chosen ? '已走过' : active ? '下一站' : '路线预览';
      route = item.locked ? '已选其他路线' : destinations.join('·');
      if (boss) {
        note = item.chosen ? '已击败' : enemy ? '本章首领' : '首领预览';
        route = item.chosen ? '第 ' + wave + ' 章' : enemy ? '整备后挑战' : '抵达本章后揭晓';
      } else if (!item.locked && destinations.length === 1 && entries.get(next[0])?.kind === 'boss') {
        route = '第 ' + wave + ' 章首领';
      }
    } else if (boss) {
      note = wave === run.wave ? '本章首领' : wave < run.wave ? '已击败' : '首领预览';
      route = '整备后挑战';
      if (wave < run.wave) route = '第 ' + wave + ' 章';
    } else if (item.locked) {
      note = '路线已锁定';
      route = wave < run.wave || view.columns[wave-1].nodes.some(n => entries.get(n.id).chosen)
        ? '已选其他路线' : '当前路线无法到达';
    }
    el(target, 'span', 'xm-note', note);
    el(target, 'span', 'xm-next', route);
    const btn = el(target, 'button', 'xm-action');
    btn.id = 'explore-confirm';
    if (active) {
      // Looking ahead must never launch an encounter that's off the scroll.
      let wasVisible;
      view.syncAction = () => {
        const visible = !view.steps || view.inFrame(item);
        if (visible === wasVisible) return;
        wasVisible = visible;
        btn.classList.toggle('xm-depart', visible);
        btn.textContent = visible ? (roads ? roadActions : actions)[kind] + ' →' : '回到选路';
      };
      view.syncAction();
      btn.onclick = () => {
        if (view !== current || view.picked || !btn.isConnected) return;
        if (view.steps && !view.inFrame(item)) { view.locate(); return; }
        view.picked = true;
        btn.disabled = true;
        onPick(item.id);
        // A failed synchronous save leaves the original shop and map intact.
        if (current === view) {
          view.picked = false;
          btn.disabled = false;
        }
      };
    } else if (selecting) {
      btn.textContent = '回到选路';
      btn.onclick = () => view.locate ? view.locate() : preview(view, initial);
    } else {
      btn.textContent = view.forced ? '存档回首页' : '返回商店';
      btn.onclick = onClose;
    }
    let size = 24;
    while (copy.scrollHeight > copy.clientHeight + 1 && size > 18) copy.style.fontSize = --size + 'px';
  }

  function preview(view, item) {
    if (view.steps && item.available && (view.roads || item.kind !== 'boss')) view.initial = item;
    for (const entry of view.entries.values()) {
      entry.button.setAttribute('aria-pressed', String(entry === item));
      entry.button.classList.toggle('xm-linked', (!view.steps || !item.locked && !entry.locked) && item.next.includes(entry.id));
    }
    for (const edge of view.edges) {
      const lit = edge.from === item && !item.locked && !item.chosen;
      edge.line.classList.toggle('xm-lit', lit);
      if (lit) edge.line.parentNode.appendChild(edge.line);
    }
    details(view, item);
  }

  function drawMap(view, chosen, available) {
    const {board, columns, entries, game} = view;
    const layer = svg(board, 'svg', {class:'xm-links', viewBox:'0 0 1200 330',
      preserveAspectRatio:'none', 'aria-hidden':'true'});
    for (const {wave, nodes, boss} of columns) {
      const col = el(board, 'div', 'xm-column');
      if (wave === game.run.wave) col.classList.add('xm-now');
      const crown = el(col, 'button', 'xm-boss');
      crown.dataset.bossWave = wave;
      const chapter = el(crown, 'span', 'xm-chapter');
      icon(chapter, wave < game.run.wave ? 'done' : 'boss');
      el(chapter, 'span', '', '第 ' + wave + ' 章');
      if (boss) {
        el(crown, 'span', 'xm-boss-name', boss.name);
        crown.setAttribute('aria-label', '第 ' + wave + ' 章首领 · ' + boss.name);
        const bossItem = {wave, kind:'boss', button:crown, title:boss.name, enemy:boss, next:[]};
        entries.set('boss-' + wave, bossItem);
        crown.onclick = () => preview(view, bossItem);
      } else {
        crown.disabled = true;
        crown.setAttribute('aria-label', '第 ' + wave + ' 章，首领尚未揭晓');
        const hidden = el(crown, 'span', 'xm-boss-unknown');
        icon(hidden, 'lock');
      }
      const lane = el(col, 'div', 'xm-lane');
      nodes.forEach((node, index) => {
        const x = (wave - 0.5) * 150;
        const y = 154 + (index - (nodes.length - 1) / 2) * 108;
        const picked = node.id === chosen[wave - 1];
        const offered = available.includes(node.id);
        const locked = !picked && !offered && (chosen[wave - 1] || nodes.some(n => available.includes(n.id)));
        const btn = el(lane, 'button', 'xm-node');
        btn.dataset.kind = node.kind;
        btn.dataset.nodeId = node.id;
        btn.dataset.state = picked ? 'chosen' : offered ? 'available' : locked ? 'locked' : 'future';
        btn.style.top = (100 * y / 330) + '%';
        const token = el(btn, 'span', 'xm-token');
        icon(token, node.kind);
        if (picked || locked) icon(el(token, 'span', 'xm-mark'), picked ? 'done' : 'lock');
        const event = node.kind === 'camp' || (node.kind === 'story' && !node.unknown);
        el(btn, 'span', 'xm-label', event ? node.title : labels[node.kind]);
        const status = picked ? '已走' : offered ? '可达' : locked ? '已锁定' : '预览';
        btn.setAttribute('aria-label', ['第 ' + wave + ' 章', labels[node.kind], node.title, status].join(' · '));
        const item = {...node, wave, x, y, button:btn, chosen:picked, available:offered, locked};
        entries.set(node.id, item);
        btn.onclick = () => preview(view, item);
      });
    }

    for (const from of entries.values()) {
      for (const id of from.next) {
        const to = entries.get(id);
        if (!to) continue;
        const cls = from.chosen && to.chosen ? 'xm-traveled' :
          from.chosen && to.available ? 'xm-offered' : from.locked || to.locked || from.chosen ? 'xm-muted' : '';
        const d = 'M' + from.x + ',' + from.y + ' L' + to.x + ',' + to.y;
        const line = svg(layer, 'path', {d, class:cls});
        view.edges.push({line, from});
      }
    }
  }

  // A v3 gate shares its chapter name and opponent, but each crown has its
  // own connections. Joining those edges would reveal routes we can't take.
  function chapterGate(world, x, step) {
    const gate = el(world, 'div', 'xj-gate');
    gate.style.left = x + 'px';
    gate.setAttribute('aria-hidden', 'true');
    el(gate, 'span', 'xj-standard', '第 ' + step.wave + ' 章');
    el(gate, 'span', 'xj-gate-name', step.nodes[0].title);
  }

  function drawJourney(view, chosen, available) {
    const {root, steps, game, entries, roads} = view;
    const pitch = 204, height = 408, pad = 144;
    const width = (steps.length - 1) * pitch + pad * 2;
    const rail = el(root, 'nav', 'xj-rail');
    rail.setAttribute('aria-label', '分幕定位');
    const viewport = el(root, 'div', 'xj-viewport');
    const world = el(viewport, 'div', 'xj-world');
    world.style.width = width + 'px';
    const acts = [];
    const known = new Set(chosen);
    const targets = new Set(available);
    // In a fork, committing to one side may exclude nodes several steps
    // ahead. Follow every live branch, including the exits across chapters.
    const reachable = new Set(available);
    const here = steps.findIndex(step => step.nodes.some(node => targets.has(node.id)));
    let currentBoss;
    for (const [column, step] of steps.entries()) {
      const {act, wave, nodes} = step;
      const x = pad + column * pitch;
      if (acts[acts.length-1]?.act !== act) {
        const start = column ? x - pitch / 2 : 0;
        const btn = el(rail, 'button', 'xj-act', ['第一幕','第二幕','第三幕'][act-1]);
        btn.dataset.act = act;
        const range = el(btn, 'span', 'xj-range');
        acts.push({act, start, btn, range, first:wave});
      }
      const section = acts[acts.length-1];
      section.last = wave;
      if (wave === game.run.wave) section.btn.setAttribute('aria-current', 'step');
      if (column === here) {
        const light = el(world, 'div', 'xj-light');
        light.style.left = x + 'px';
      }
      const gate = roads && step.kind === 'boss';
      if (gate) chapterGate(world, x, step);
      const decided = nodes.some(n => known.has(n.id));
      nodes.forEach((node, row) => {
        const gap = nodes.length === 2 ? 172 : roads ? 120 : 128;
        const y = (roads ? 201 : 190) + (row - (nodes.length - 1) / 2) * gap;
        const picked = known.has(node.id);
        const offered = targets.has(node.id);
        const locked = !picked && !offered && (decided || (here >= 0 && !reachable.has(node.id)));
        if (reachable.has(node.id)) for (const id of node.next) reachable.add(id);
        const status = picked ? '已走' : offered ? '可达' : locked ? '已锁定' : '预览';
        const btn = el(world, 'button', 'xm-node');
        btn.dataset.kind = node.kind;
        btn.dataset.nodeId = node.id;
        btn.dataset.state = picked ? 'chosen' : offered ? 'available' : locked ? 'locked' : 'future';
        btn.style.left = x + 'px';
        btn.style.top = y + 'px';
        const lane = gate && nodes.length > 1 ? (row === 0 ? '上路' : row === nodes.length - 1 ? '下路' : '中路') : '';
        const item = {...node, lane, step:step.kind, wave, x, y, button:btn, chosen:picked, available:offered, locked};
        entries.set(node.id, item);
        const desc = ['第 ' + wave + ' 章', lane + labels[node.kind], node.title, status];
        if (roads && node.market) desc.push('过站进店');
        btn.setAttribute('aria-label', desc.join(' · '));
        const boss = node.kind === 'boss';
        if (boss) {
          btn.dataset.bossWave = wave;
          if (wave === game.run.wave && (!currentBoss || currentBoss.locked && !locked)) currentBoss = item;
          if (!gate) el(btn, 'span', 'xj-standard', '第 ' + wave + ' 章');
        }
        const token = el(btn, 'span', 'xm-token');
        icon(token, node.kind);
        if (picked || locked) icon(el(token, 'span', 'xm-mark'), picked ? 'done' : 'lock');
        if (roads && node.market) {
          btn.dataset.market = 'true';
          el(token, 'span', 'xj-market', '店');
        }
        const named = boss || node.kind === 'camp' || (node.kind === 'story' && !node.unknown);
        if (!gate) el(btn, 'span', 'xm-label', named ? node.title : labels[node.kind]);
        btn.onclick = () => {
          if (x < viewport.scrollLeft + 94 || x > viewport.scrollLeft + viewport.clientWidth - 94) {
            viewport.scrollLeft = x - viewport.clientWidth / 2;
          }
          preview(view, item);
        };
      });
    }
    for (const [i, section] of acts.entries()) {
      const {start, first, last, range} = section;
      range.textContent = first + '–' + last + ' 章';
      const end = acts[i + 1]?.start || width;
      const scene = el(world, 'div', 'xj-scene');
      scene.style.left = start - (i ? 110 : 0) + 'px';
      scene.style.width = end - start + (i ? 110 : 0) + (end < width ? 110 : 0) + 'px';
      const map = MT.BATTLE_MAPS?.[first-1];
      if (map) scene.style.backgroundImage = 'url("' + new URL(map.src, document.baseURI).href + '")';
      if (i) scene.classList.add('xj-blend');
    }
    const layer = svg(world, 'svg', {class:'xm-links', viewBox:'0 0 ' + width + ' ' + height,
      'aria-hidden':'true'});
    for (const from of entries.values()) {
      for (const id of from.next) {
        const to = entries.get(id);
        if (!to) continue;
        const cls = from.chosen && to.chosen ? 'xm-traveled' :
          from.chosen && to.available ? 'xm-offered' : from.locked || to.locked || from.chosen ? 'xm-muted' : '';
        const d = 'M' + from.x + ' ' + from.y + ' C' + (from.x+64) + ' ' + from.y +
          ' ' + (to.x-64) + ' ' + to.y + ' ' + to.x + ' ' + to.y;
        svg(layer, 'path', {d, class:cls === 'xm-muted' ? 'xj-track xj-faded' : 'xj-track'});
        const line = svg(layer, 'path', {d, class:cls});
        view.edges.push({line, from});
      }
    }
    const next = entries.get(available[0]);
    view.initial = (view.selecting && next) || currentBoss || next || entries.values().next().value;
    if (roads && game.run.explore.version === 3) {
      const key = el(rail, 'span', 'xj-market-key');
      el(key, 'span', 'xj-market', '店');
      el(key, 'span', '', '过站进店');
    }
    panJourney(view, viewport, rail, acts, pitch);
  }

  function panJourney(view, viewport, rail, acts, pitch) {
    // Keep the current fork on the left, with room to see where it leads.
    // Use this same point for act focus when the boss sits at an act boundary.
    const anchor = viewport.clientWidth * .26;
    view.locate = () => {
      viewport.scrollLeft = view.initial.x - anchor;
      preview(view, view.initial);
    };
    view.inFrame = item => item.x >= viewport.scrollLeft + 50 &&
      item.x <= viewport.scrollLeft + viewport.clientWidth - 50;
    const prev = el(rail, 'button', 'xj-pan');
    el(rail, 'span', 'xj-cue', '左右拖动');
    const next = el(rail, 'button', 'xj-pan');
    for (const [dir, btn] of [[-1, prev], [1, next]]) {
      btn.setAttribute('aria-label', dir < 0 ? '向左查看' : '向右查看');
      icon(btn, 'west');
      btn.onclick = () => { viewport.scrollLeft += dir * viewport.clientWidth * .7; };
    }
    const home = el(rail, 'button', 'xj-home');
    icon(home, 'locate');
    el(home, 'span', '', '回到当前');
    home.onclick = view.locate;
    const reflect = () => {
      view.syncAction?.();
      const left = viewport.scrollLeft;
      const focus = left + anchor;
      prev.disabled = left <= 1;
      next.disabled = left + viewport.clientWidth >= viewport.scrollWidth - 1;
      acts.forEach(({start, btn}, i) => {
        const active = start <= focus && focus < (acts[i+1]?.start ?? Infinity);
        btn.setAttribute('aria-pressed', String(active));
      });
    };
    for (const section of acts) {
      section.btn.onclick = () => { viewport.scrollLeft = section.start - 26; };
    }
    viewport.addEventListener('scroll', reflect, {passive:true});
    viewport.addEventListener('wheel', e => {
      e.preventDefault();
      viewport.scrollLeft += Math.abs(e.deltaX) > Math.abs(e.deltaY) ? e.deltaX : e.deltaY;
    }, {passive:false});
    // Stage scaling can change between gestures. Convert CSS screen pixels
    // to the board's logical pixels, including when a drag starts on a token.
    let gesture, dragged = false;
    viewport.onpointerdown = e => {
      if (!e.isPrimary || e.button !== 0) return;
      dragged = false;
      gesture = {id:e.pointerId, start:e.clientX, left:viewport.scrollLeft,
        scale:viewport.clientWidth / viewport.getBoundingClientRect().width};
      if (e.isTrusted) e.target.setPointerCapture?.(e.pointerId);
    };
    viewport.onpointermove = e => {
      if (gesture?.id !== e.pointerId) return;
      const delta = gesture.start - e.clientX;
      if (!dragged && Math.abs(delta) < 5) return;
      dragged = true;
      viewport.classList.add('xj-moving');
      viewport.scrollLeft = gesture.left + delta * gesture.scale;
    };
    viewport.onlostpointercapture = viewport.onpointercancel = viewport.onpointerup = e => {
      if (gesture?.id !== e.pointerId) return;
      viewport.classList.remove('xj-moving');
      gesture = null;
    };
    viewport.addEventListener('click', e => {
      if (dragged && e.detail) { e.preventDefault(); e.stopPropagation(); }
    }, true);
    view.root.addEventListener('keydown', e => {
      if (e.key !== 'ArrowLeft' && e.key !== 'ArrowRight') return;
      e.preventDefault();
      viewport.scrollLeft += e.key === 'ArrowLeft' ? -pitch : pitch;
    });
    reflect();
  }

  function open(game, {columns, steps, chosen, available, selecting, forced, onPick, onClose, onHelp}) {
    close();
    const root = el(game.stage, 'section', '');
    const roads = game.run.explore?.version >= 3;
    const view = current = {root, game, columns, steps, forced, roads, entries:new Map(), edges:[], selecting, onPick, onClose};
    root.id = 'explore-map';
    root.tabIndex = -1;
    root.setAttribute('role', 'dialog');
    root.setAttribute('aria-modal', 'true');
    root.setAttribute('aria-labelledby', 'explore-heading');
    const run = game.run;
    const map = MT.BATTLE_MAPS?.[run.wave - 1];
    if(run.explore.version===4)root.classList.add('journey-v4');
    if (map) root.style.setProperty('--xm-bg', 'url("' + new URL(map.src, document.baseURI).href + '")');
    const head = el(root, 'header', 'xm-head');
    const title = el(head, 'h2', 'xm-title');
    title.id = 'explore-heading';
    icon(title, 'map');
    el(title, 'span', '', selecting ? '第 ' + run.wave + ' 章 · 选择路线' : '远征地图 · 体验模式');
    el(head, 'span', 'xm-hp', '我方生命 ' + run.squadHp + ' / ' + run.squadMaxHp);
    el(head, 'span', 'xm-gold', '金币 ' + run.gold);
    if(run.explore.version===4){
      const notes=el(head,'button','xm-journal','远征手记');
      notes.onclick=()=>MT.JourneyV4.journal(game);
    }
    const help = el(head, 'button', 'xm-help', '探索说明');
    help.id = 'explore-help';
    help.onclick = onHelp;
    const back = el(head, 'button', 'xm-back', forced ? '存档回首页' : '返回商店');
    back.id = 'explore-close';
    back.onclick = onClose;
    if (steps) {
      root.classList.add('xj-map');
      if (roads) root.classList.add('xj-roads');
      drawJourney(view, chosen, available);
    } else {
      view.board = el(root, 'div', 'xm-board');
      drawMap(view, chosen, available);
      view.initial = (selecting && view.entries.get(available[0])) || view.entries.get('boss-' + run.wave);
    }
    view.info = el(root, 'div', 'xm-info');
    view.info.setAttribute('aria-live', 'polite');
    if (steps) view.locate();
    else preview(view, view.initial);
    for (const type of ['pointerdown','pointerup','touchstart','touchend','click']) {
      root.addEventListener(type, e => e.stopPropagation(), {passive:true});
    }
    root.onkeydown = e => {
      e.stopPropagation();
      if (e.key === 'Escape') { e.preventDefault();onClose();return; }
      if (e.key !== 'Tab') return;
      const options = [...root.querySelectorAll('button:enabled')];
      const idx = options.indexOf(document.activeElement);
      e.preventDefault();
      options[idx < 0 ? 0 : (idx + (e.shiftKey ? -1 : 1) + options.length) % options.length].focus();
    };
    root.focus({preventScroll:true});
  }

  MT.ExploreMap = {open, close, mount};
})(window.MT);
