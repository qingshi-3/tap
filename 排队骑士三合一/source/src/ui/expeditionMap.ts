import { region, regionRule, specialist, signature } from '../expedition/regions';
import { needsRoute, routeOptions, takeRoute, routeStars } from '../expedition/routes';
import { needsDrill, drillHint, drills, drillOffers, chooseDrill } from '../expedition/drills';
import {
  TRINKETS,
  needsGreaterTrinket,
  needsLesserTrinket,
  trinketOffers,
} from '../expedition/trinkets';
import { expeditionText, thirdStar } from '../expedition/directions';
import '../qb/css/prep-features.css';
import './map-parchment.css';
import './expeditionMap.css';
import { landmarkPortrait } from './mapLandmarkPortrait';
import {
  ACT_DEFAULT_THEME,
  mountMapRealm,
  VOXEL_THEMES,
  type MapNodeSpec,
  type MapNodeKind,
  type MapPathState,
  type ProjectedPoint,
} from './mapArt';
import { CARDS, FACTION_NAME } from '../core/v2/cards';
import { relic, relicArt } from './expeditionRelic';
import { AFFIXES, getBossEncounter } from '../core/v2/teams';
import {
  V2_EVENTS,
  NODE_LABEL,
  selectableNodeIds,
  maxTeamSlots,
  maxHandSize,
  teamSlotsUsed,
  benchFromTeam,
  canAddToTeam,
  oathFactionsForRun,
  pickBranchReward,
  pickRelicReward,
  pickEventOption,
  pickTreasure,
  type RunUnit,
  type NodeKind,
  type MapNode,
} from '../core/v2/run';
import { v2Def } from '../core/v2bridge';
import {
  bonusTraining,
  campfire,
  chooseTrinket,
  discover,
  fieldRecruit,
  perks,
  rewardStep,
  type Campaign,
} from '../expedition/rules';
import { links } from '../expedition/links';
import { heroes } from '../trial/game';
import { sfx } from '../qb/audio';
import { statArt } from '../qb/board';
import { h, toStage } from '../qb/dom';
import type { FX } from '../qb/fx';
import { icon } from '../qb/icons';
import { itemIcon } from '../qb/pixelItems';
import { hideTip, showTip } from '../qb/tip';
import { unitSvg } from '../qb/unitArt';

type Scene = { el: HTMLElement; dispose: () => void };
const landmarks: Record<NodeKind, MapNodeKind> = {
  battle: 'fight',
  campfire: 'camp',
  tavern: 'shop',
  boss: 'boss',
  elite: 'elite',
  event: 'event',
  treasure: 'treasure',
};
const nodeIco = (k: MapNodeKind) => (k === 'camp' ? 'n_fire' : 'n_' + k);
const atLimit = (c: Campaign) => c.run.relics.length >= c.run.act * 2 + 1;
function resources(c: Campaign) {
  const r = c.run;
  return h(
    'div',
    { class: 'exp-resources' },
    h('span', null, h('span', { class: 'life on' }), r.lives + '/' + r.maxLives),
    h('span', null, itemIcon('coin', 'coin', 'sm'), r.gold),
    h('span', null, '经验 ' + r.xp),
    h('span', null, '支援 ' + r.regroup),
  );
}
function titleButton(onTitle: () => void) {
  return h(
    'button',
    {
      class: 'btn ghost exp-title',
      onclick: () => {
        sfx.click();
        onTitle();
      },
    },
    '返回标题',
  );
}
function nodeDetails(c: Campaign, n: MapNode, near: boolean) {
  const r = c.run;
  const visible = near || n.visited || r.relics.includes('r_starchart') || (n.kind === 'boss' && r.bossScouted);
  const prize = atLimit(c) ? '战地补给' : '遗物';
  const notes: Record<NodeKind, string> = {
    battle: '胜利多得 1 金 · 败扣 1 心',
    elite: '军饷少 2 金 · 胜得' + prize + (c.eliteWinAct !== r.act ? '和 1 经验' : '') + ' · 败扣 1 心',
    boss: '败扣 2 心 · 平扣 1 心 · 尚有生命可再战',
    campfire: '训练、休整或侦察首领并招募援军',
    tavern: '招募每人少花 1 金，额外免费刷新一次',
    event: '途中奇遇，权衡代价再做选择',
    treasure: atLimit(c) ? '战地补给 · 三选一招募援军' : '遗物、高阶援军或 4 点经验',
  };
  if (c.edition !== undefined && !n.visited) {
    if (!r.battlesDone && n.layer === 0) notes.battle = '首战后获得 1 经验 · 败扣 1 心';
    if (c.eliteWinAct !== r.act) notes.boss = '本幕未胜精英，首次整备 +3 金 +1 经验 · 败扣 2 心，平扣 1 心';
  }
  const name = visible && n.enemyName ? n.enemyName.replace(/^幕末首领 · /, '') : NODE_LABEL[n.kind];
  const flags = visible ? (n.affixes?.map((a) => AFFIXES[a].name) ?? []) : [];
  if (!n.visited && r.nextEliteExtraAffix && (n.kind === 'elite' || n.kind === 'boss')) flags.push('诅咒 +1 词缀');
  if (!n.visited && r.weakenNextBattle && n.kind === 'battle') flags.push('下一场普通战削弱 20%');
  const scout = r.relics.includes('r_starchart') || (n.kind === 'boss' && r.bossScouted);
  const lineup = scout ? n.enemy?.map((u) => CARDS[u.id].name).join('、') : '';
  return h(
    'div',
    { class: 'map-info-copy' },
    h(
      'div',
      { class: 'map-info-title' },
      h('b', null, name),
      flags.length ? h('em', null, flags.join(' · ')) : null,
      lineup ? h('small', null, lineup) : null,
    ),
    visible && n.enemyHint ? h('span', null, n.enemyHint.replace(/^【词缀·.+?；/, '')) : null,
    h('em', null, notes[n.kind]),
  );
}

export function expeditionMap(fx: FX, c: Campaign, onEnter: (id: string) => void, onTitle: () => void): Scene {
  const run = c.run;
  const colById = new Map(run.nodes.map((n) => [n.id, n.col]));
  const map = Array.from({ length: Math.max(...run.nodes.map((n) => n.layer)) + 1 }, (_, layer) =>
    run.nodes
      .filter((n) => n.layer === layer)
      .sort((a, b) => a.col - b.col)
      .map((node) => ({
        node,
        k: landmarks[node.kind],
        next: node.next.map((id) => colById.get(id)!),
      })),
  );
  const currentLayer = run.layer,
    nextLayer = currentLayer + 1;
  const r = { act: run.act, map, path: map.map((row) => row.findIndex((n) => n.node.visited)) };
  const currentIndex = r.path[currentLayer];
  const reachable = selectableNodeIds(run);
  const options = map[nextLayer].filter((n) => reachable.has(n.node.id)).map((n) => n.node.col);
  const isNext = (layer: number, index: number) => layer === nextLayer && options.includes(index);
  const cols = r.map.length;
  const nodeSpecs: MapNodeSpec[] = r.map.flatMap((L, l) =>
    L.map((n, i) => ({
      layer: l,
      index: i,
      cols,
      count: L.length,
      kind: n.k,
      next: [...n.next],
    })),
  );

  const themeStorageKey = `pdqs3_voxel_theme_act_${r.act}`;
  let savedTheme = '';
  try {
    savedTheme = localStorage.getItem(themeStorageKey) ?? '';
  } catch {
    /* ignore */
  }
  const defaultThemeId =
    ACT_DEFAULT_THEME[Math.max(0, Math.min(ACT_DEFAULT_THEME.length - 1, r.act))] ?? VOXEL_THEMES[0].id;
  const initialThemeId = VOXEL_THEMES.some((t) => t.id === savedTheme) ? savedTheme : defaultThemeId;

  const realm = mountMapRealm(r.act, nodeSpecs, initialThemeId);
  const ov = h('div', {
    class: `map-ov map-parchment expedition-map act-${r.act} tone-${realm.theme.tone}`,
    role: 'dialog',
    tabindex: -1,
    'aria-modal': 'true',
    'aria-label': '远征地图',
  });
  const realmNameEl = h('span', { class: 'map-realm-name' }, realm.theme.name);

  const applyThemeStyle = () => {
    ov.style.setProperty('--map-accent', realm.theme.accent);
    ov.style.setProperty('--map-glow', realm.theme.glow);
    ov.classList.remove('tone-day', 'tone-sunset', 'tone-night');
    ov.classList.add(`tone-${realm.theme.tone}`);
    realmNameEl.textContent = realm.theme.name;
  };
  applyThemeStyle();

  const edgeTo = (layer: number, from: number, to: number) =>
    layer === 0 ? `camp-${to}->0-${to}` : `${layer - 1}-${from}->${layer}-${to}`;
  const walkedEdges = new Set(
    r.path.slice(0, currentLayer + 1).map((index, layer) => edgeTo(layer, r.path[layer - 1], index)),
  );
  const availableEdges = new Set(options.map((index) => edgeTo(nextLayer, currentIndex, index)));
  const info = h('div', { class: 'map-info' });
  let viewed: MapNodeSpec | undefined;
  let inspecting = false;
  const go = h('button', { class: 'btn primary map-go', disabled: true }, h('span', null, '前往'), icon('play'));
  const quickGo = h('button', { class: 'map-quick-go hidden', type: 'button' }, h('span', null, '前往'), icon('play'));

  const origin =
    currentLayer < 0
      ? h(
          'div',
          { class: 'map-origin current', role: 'img', 'aria-label': '当前位置，远征起点' },
          h('span', { class: 'mn-signal', 'aria-hidden': 'true' }),
          h('span', { class: 'mn-pad', 'aria-hidden': 'true' }),
          h('span', { class: 'mn-plate' }, '起点'),
        )
      : null;
  const mapKey = h(
    'span',
    { class: 'map-key' },
    h('span', { class: 'mk-current' }, '当前位置'),
    ...(options.length ? [h('span', { class: 'mk-next' }, '下一步')] : []),
  );
  let sel = -1;
  let entering = false;
  let departTimer = 0;
  let resultTimer = 0;

  const onMove = (e: PointerEvent) => {
    const rect = ov.getBoundingClientRect();
    if (!rect.width || !rect.height) return;
    const nx = ((e.clientX - rect.left) / rect.width - 0.5) * 2;
    const ny = ((e.clientY - rect.top) / rect.height - 0.5) * 2;
    realm.setParallax(nx, ny);
  };
  ov.addEventListener('pointermove', onMove);

  const dispose = () => {
    if (departTimer) clearTimeout(departTimer);
    if (resultTimer) clearTimeout(resultTimer);
    ov.removeEventListener('pointermove', onMove);
    window.removeEventListener('keydown', onKey);
    realm.dispose();
    ov.remove();
    hideTip();
  };

  // 前向路线推演高亮：同时更新 3D 贴地光轨与 2D 节点分支状态
  const highlightBranch = (startLayer: number, startIdx: number, isChosenReachable: boolean) => {
    const previewEdges = new Set<string>();
    let chosen = '';
    if (startLayer < 0 || startIdx < 0) {
      nodes.forEach((n) => n.classList.remove('preview-node', 'dim-branch'));
      realm.setPathState({ walked: walkedEdges, available: availableEdges, preview: previewEdges, chosen });
      return;
    }
    const reachableKeys = new Set<string>([`${startLayer}-${startIdx}`]);
    const queue: [number, number][] = [[startLayer, startIdx]];
    while (queue.length) {
      const [cl, ci] = queue.shift()!;
      const node = r.map[cl]?.[ci];
      if (!node || !r.map[cl + 1]) continue;
      for (const nj of node.next) {
        const key = `${cl + 1}-${nj}`;
        previewEdges.add(`${cl}-${ci}->${key}`);
        if (!reachableKeys.has(key)) {
          reachableKeys.add(key);
          queue.push([cl + 1, nj]);
        }
      }
    }
    if (isChosenReachable) chosen = edgeTo(startLayer, currentIndex, startIdx);
    const state: MapPathState = {
      walked: walkedEdges,
      available: availableEdges,
      preview: previewEdges,
      chosen,
    };
    realm.setPathState(state);
    nodes.forEach((el) => {
      const nl = Number(el.dataset.layer);
      const ni = Number(el.dataset.node);
      const key = `${nl}-${ni}`;
      const isFuture = nl > startLayer;
      const inBranch = reachableKeys.has(key);
      el.classList.toggle('preview-node', isFuture && inBranch);
      el.classList.toggle('dim-branch', isFuture && !inBranch);
    });
  };

  const restoreBranch = () => {
    if (inspecting && viewed) highlightBranch(viewed.layer, viewed.index, isNext(viewed.layer, viewed.index));
    else highlightBranch(-1, -1, false);
  };

  const positionMarker = (el: HTMLElement, pt: ProjectedPoint) => {
    el.style.left = `${pt.x.toFixed(2)}%`;
    el.style.top = `${pt.y.toFixed(2)}%`;
    el.style.setProperty('--nd-scale', pt.scale.toFixed(3));
  };
  const syncOverlay = () => {
    nodes.forEach((el, i) => positionMarker(el, realm.projectNode(nodeSpecs[i].layer, nodeSpecs[i].index)));
    if (origin) positionMarker(origin, realm.projectEntry());

    if (!entering && inspecting && sel >= 0) {
      const sp = realm.projectNode(nextLayer, sel);
      const leftPct = Math.min(88, Math.max(12, sp.x));
      const placeAbove = sp.y > 76;
      quickGo.style.left = `${leftPct.toFixed(2)}%`;
      quickGo.style.top = `${(placeAbove ? sp.y - 16.5 : sp.y + 12.2).toFixed(2)}%`;
      quickGo.classList.remove('hidden');
    } else {
      quickGo.classList.add('hidden');
    }
  };

  const enterSelected = () => {
    if (entering || sel < 0) return;
    const targetLayer = nextLayer;
    const targetIdx = sel;
    const targetEl = nodes.find((x) => Number(x.dataset.layer) === targetLayer && Number(x.dataset.node) === targetIdx);
    if (!isNext(targetLayer, targetIdx)) return;
    entering = true;
    go.disabled = true;
    quickGo.classList.add('hidden');
    sfx.whoosh();
    const reduced = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    const finishEnter = () => onEnter(map[targetLayer][targetIdx].node.id);
    if (reduced || !targetEl) {
      finishEnter();
      return;
    }
    walkedEdges.add(edgeTo(targetLayer, currentIndex, targetIdx));
    availableEdges.clear();
    realm.setPathState({ walked: walkedEdges, available: availableEdges, preview: new Set(), chosen: '' });
    origin?.remove();
    nodes.forEach((el) => {
      if (!el.matches('.current,.can')) return;
      const name = el.querySelector('.mn-tag')?.textContent;
      const status = el === targetEl ? '当前位置' : el.classList.contains('current') ? '已走过' : '已略过';
      el.classList.toggle('current', el === targetEl);
      el.classList.remove('can');
      el.setAttribute('aria-label', `${name}，${status}`);
      if (el === targetEl) el.setAttribute('aria-current', 'step');
      else el.removeAttribute('aria-current');
    });
    realm.pulseNode(targetLayer, targetIdx, 'depart');
    const tr = targetEl.querySelector<HTMLElement>('.mn-pad')!.getBoundingClientRect();
    const pt = toStage(tr.left + tr.width / 2, tr.top + tr.height / 2);
    fx.wave(pt.x, pt.y, '#ffd86f', 190, 380);
    fx.burst(pt.x, pt.y, '#ffe48a', { n: 22, speed: 6, kind: 'spark', size: 3.5, up: 1.8, life: 28 });
    departTimer = window.setTimeout(finishEnter, 300);
  };

  quickGo.addEventListener('click', (e) => {
    e.stopPropagation();
    enterSelected();
  });

  const nodes = nodeSpecs.map((spec) => {
    const { layer: l, index: i } = spec;
    const n = r.map[l][i];
    const can = isNext(l, i);
    const on = r.path[l] === i;
    const current = l === currentLayer && i === currentIndex;
    const name = NODE_LABEL[n.node.kind];
    const status = current ? '当前位置' : on ? '已走过' : can ? '可前往' : l <= currentLayer ? '已略过' : '未探索';
    const el = h(
      'button',
      {
        class: `map-node k-${n.k}${can ? ' can' : ''}${on ? ' on' : ''}${current ? ' current' : ''}${l <= currentLayer && !on ? ' past' : ''}`,
        style: `--signal-delay:-${((l * 0.71 + i * 1.17) % 3.2).toFixed(2)}s`,
        'aria-label': `${name}，${status}`,
        'aria-pressed': 'false',
        ...(current ? { 'aria-current': 'step' } : {}),
        'data-layer': l,
        'data-node': i,
      },
      can || current ? h('span', { class: 'mn-signal', 'aria-hidden': 'true' }) : null,
      h('span', { class: 'mn-pad', 'aria-hidden': 'true' }),
      h(
        'span',
        { class: 'mn-plate' },
        itemIcon(nodeIco(n.k), 'spell', 'mn-ico'),
        h('b', { class: 'mn-tag' }, name),
        on && !current ? h('i', { class: 'mn-done', 'aria-hidden': 'true' }, '✓') : null,
      ),
    );
    el.addEventListener('pointerenter', () => {
      if (entering) return;
      if (can) sfx.hover();
      highlightBranch(l, i, can);
    });
    el.addEventListener('pointerleave', () => {
      if (!entering) restoreBranch();
    });
    el.addEventListener('click', () => {
      if (entering) return;
      sfx.click();
      selectNode(spec, true);
    });
    return el;
  });

  const showInfo = (spec: MapNodeSpec) => {
    const n = r.map[spec.layer][spec.index];
    info.replaceChildren(landmarkPortrait(spec, realm.theme), nodeDetails(c, n.node, isNext(spec.layer, spec.index)));
  };
  const selectNode = (spec: MapNodeSpec, explicit: boolean) => {
    const { layer, index } = spec;
    viewed = spec;
    inspecting = explicit;
    sel = isNext(layer, index) ? index : -1;
    go.disabled = sel < 0;
    nodes.forEach((el, i) => {
      const selected = nodeSpecs[i] === spec;
      el.classList.toggle('sel', selected);
      el.setAttribute('aria-pressed', String(selected));
    });
    showInfo(spec);
    restoreBranch();
    syncOverlay();
    if (explicit) realm.pulseNode(layer, index, 'inspect');
  };

  const localLabel =
    c.edition === 36 && c.activeFactions?.length
      ? `${region(c).name} · ${c.activeFactions.map((f) => FACTION_NAME[f]).join('/')} ?`
      : region(c).name + ' ?';
  const local = h(
    'button',
    { class: 'map-kicker exp-region', type: 'button', 'aria-label': '本局地区 · ' + region(c).name },
    localLabel,
  );
  local.onclick = () => {
    sfx.click();
    const rect = local.getBoundingClientRect(),
      p = toStage(rect.left + rect.width / 2, rect.bottom);
    const finalBoss = c.edition === 36 && run.act === 2 && run.finalBossId ? getBossEncounter(run.finalBossId) : undefined;
    const wb = c.wolfBonus;
    showTip(
      h(
        'div',
        { class: 'tip-unit', style: '--fc:#ffd36b' },
        h('div', { class: 'tip-name' }, '本局 · ' + region(c).name),
        h('div', { class: 'tip-text' }, regionRule(c)),
        wb && (wb.atk > 0 || wb.hp > 0)
          ? h('div', { class: 'tip-text' }, `霜狼常驻 +${wb.atk}/+${wb.hp}（当前 ${2 + wb.atk}/${1 + wb.hp}）`)
          : null,
        finalBoss ? h('div', { class: 'tip-text' }, `终幕首领：${finalBoss.name}`) : null,
        c.drill ? h('div', { class: 'tip-text' }, signature(c, c.drill.id)) : null,
      ),
      p.x,
      p.y,
      'below',
      p.y,
      null,
      local,
    );
  };
  const squad = h('button', { class: 'btn ghost map-squad-btn' }, icon('eye'), '查看阵容');
  const card = h(
    'div',
    { class: 'map-card' },
    h(
      'div',
      { class: 'map-head' },
      h(
        'div',
        { class: 'map-title' },
        (c.edition ?? 26) >= 35 ? local : h('small', { class: 'map-kicker' }, '远征'),
        h('h2', null, '第' + '一二三'[r.act] + '幕'),
        realmNameEl,
      ),
      h(
        'div',
        { class: 'map-acts', 'aria-label': '远征进度' },
        ...Array.from('一二三', (label, i) => h('i', { class: i < r.act ? 'done' : i === r.act ? 'cur' : '' }, label)),
      ),
      resources(c),
      titleButton(() => {
        if (!entering) onTitle();
      }),
    ),
    h('div', { class: 'map-field' }, realm.el, origin, ...nodes, quickGo),
    h('div', { class: 'map-foot' }, info, mapKey, squad, go),
  );
  ov.append(card);
  // 随机结果和满员折金需在节点关闭后给出反馈。
  if (run.lastSummary.startsWith('事件：') || run.lastSummary.startsWith('队伍和替补已满')) {
    const receipt = h('div', { class: 'exp-result', role: 'status' }, run.lastSummary.replace(/^事件：/, ''));
    ov.append(receipt);
    resultTimer = window.setTimeout(() => receipt.remove(), 2800);
  }
  let modal: HTMLElement | null = null;
  const dismiss = () => {
    if (!modal) return;
    hideTip();
    modal.remove();
    modal = null;
    card.inert = false;
    squad.focus();
  };
  squad.onclick = () => {
    if (entering) return;
    sfx.click();
    modal = roster(c, dismiss);
    ov.append(modal);
    card.inert = true;
    modal.querySelector('button')?.focus();
  };
  go.onclick = enterSelected;
  const onKey = (e: KeyboardEvent) => {
    if (entering) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      if (modal) dismiss();
      else onTitle();
      return;
    }
    if (modal) return;
    const focused = e.target instanceof Element ? e.target.closest('button') : null;
    if (e.key === 'Enter' && sel >= 0 && (!focused || focused.matches('.map-node.sel'))) {
      e.preventDefault();
      enterSelected();
    }
  };
  window.addEventListener('keydown', onKey);
  realm.onFrame(syncOverlay);
  const first = nodeSpecs.find((s) => isNext(s.layer, s.index));
  if (first) selectNode(first, false);
  syncOverlay();
  sfx.whoosh();
  return { el: h('div', { class: 'screen game' }, ov), dispose };
}

function roster(c: Campaign, close: () => void) {
  const r = c.run,
    heroDef = heroes[c.hero],
    livesCap = r.maxLives;
  const back = h('div', { class: 'exp-roster', role: 'dialog', 'aria-modal': 'true', 'aria-label': '当前阵容与遗物' });
  const squadDrawer = h('div', { class: 'map-squad-drawer ms-scroll' });
  const closeDrawerBtn = h(
    'button',
    { class: 'ms-close ms-bookmark', onclick: close },
    icon('x'),
    h('span', null, '返回'),
  );
  const size = maxTeamSlots(r);
  const cells = r.team.flatMap((u) => Array.from({ length: CARDS[u.id].size ?? 1 }, (_, offset) => ({ u, offset })));
  function help(btn: HTMLElement, name: string, text: string) {
    btn.onclick = () => {
      sfx.click();
      const rect = btn.getBoundingClientRect();
      const p = toStage(rect.left + rect.width / 2, rect.top);
      showTip(
        h(
          'div',
          { class: 'tip-unit', style: '--fc:#ffd36b' },
          h('div', { class: 'tip-name' }, name),
          h('div', { class: 'tip-text' }, text),
        ),
        p.x,
        p.y,
        'above',
        p.y,
        null,
        btn,
      );
    };
    return btn;
  }
  const slots = Array.from({ length: size }, (_, idx) => {
    const pos = size - 1 - idx,
      cell = cells[pos],
      lead = pos === 0;
    const label = h('span', { class: 'ms-pos' }, lead ? '1 队首' : '位置 ' + (pos + 1));
    if (!cell || cell.offset)
      return h(
        'div',
        { class: 'ms-slot is-empty' },
        label,
        h('div', { class: 'ms-rune-ring' }, cell ? '巨型占位' : String(pos + 1)),
      );
    const u = cell.u,
      d = CARDS[u.id],
      mult = (u.lvl + 1) / 2;
    const el = h(
      'button',
      { class: 'ms-slot ms-unit' + (lead ? ' is-lead' : '') + (u.lvl === 3 ? ' is-gold' : '') },
      label,
      h(
        'div',
        { class: 'ms-medallion' },
        lead ? h('span', { class: 'ms-lead-crown' }, icon('crown')) : null,
        h('div', { class: 'ms-stage' }, h('span', { class: 'ms-art', html: unitSvg(v2Def(u.id)) })),
        h('span', { class: 'ms-gold-tag' }, '★'.repeat(u.lvl)),
      ),
      h('b', { class: 'ms-name' }, d.name),
      h(
        'span',
        { class: 'ms-stats' },
        statArt('atk', Math.floor(d.atk * mult) + (u.guard ?? 0) + (u.bonusAtk ?? 0)),
        statArt('hp', Math.round(d.hp * mult) + (u.guard ?? 0) + (u.bonusHp ?? 0)),
      ),
    );
    return help(
      el,
      d.name + (u.paladinMark ? ' · 传艺' : ''),
      expeditionText(d.id, c.edition ?? 26, u.lvl) +
        (u.lvl === 3 && d.lv3 !== '—' && !d.v4 ? ' ' + thirdStar(d.id, c.edition ?? 26) : '') +
        (u.paladinMark ? ' 【传艺印记】每场首次消耗格挡时使后邻获 1 层格挡。' : '') +
        (u.bonusAtk || u.bonusHp ? ` 常驻加成 +${u.bonusAtk ?? 0}/+${u.bonusHp ?? 0}。` : ''),
    );
  });
  const trinketItems = (c.trinkets ?? []).map((id) => {
    const t = TRINKETS[id];
    if (!t) return null;
    return help(
      h(
        'button',
        { class: 'ms-relic-charm' },
        h(
          'span',
          { class: 'ms-wax-seal' },
          h('i', { class: 'ms-wax-ribbons' }),
          h('span', { class: 'ms-wax-core' }, itemIcon(t.art)),
        ),
        h('span', { class: 'ms-relic-name' }, t.name),
      ),
      `饰品 · ${t.name}`,
      t.text,
    );
  }).filter((x): x is HTMLElement => !!x);
  const relicItems = [
    ...trinketItems,
    ...[...r.relics, ...r.branches].map((id) => {
      const [name, text] = perks[id]?.split(' · ') ?? [relic(id, c.edition).name, relic(id, c.edition).text];
      return help(
        h(
          'button',
          { class: 'ms-relic-charm' },
          h(
            'span',
            { class: 'ms-wax-seal' },
            h('i', { class: 'ms-wax-ribbons' }),
            h('span', { class: 'ms-wax-core' }, itemIcon(relicArt[id] ?? 'hero_ability')),
          ),
          h('span', { class: 'ms-relic-name' }, name),
        ),
        name,
        text,
      );
    }),
  ];
  const parchment = h(
    'div',
    { class: 'ms-parchment' },
    h('div', { class: 'ms-scroll-frame', 'aria-hidden': 'true' }),
    closeDrawerBtn,
    h(
      'div',
      { class: 'ms-head' },
      h(
        'div',
        { class: 'ms-hero-badge' },
        h(
          'span',
          { class: 'ms-hero-crest' },
          h('span', { class: 'ms-hero-crown', 'aria-hidden': 'true' }, icon('crown')),
          h('span', { class: 'ms-hero-art', html: unitSvg(v2Def(['stormkage', 'ironcliffe', 'bloodmoon'][c.hero])) }),
        ),
        h('div', { class: 'ms-hero-copy' }, h('small', null, '当前统帅'), h('b', null, heroDef.name)),
      ),
      h(
        'div',
        { class: 'ms-res-bar' },
        h(
          'div',
          { class: 'ms-res-chip ms-lives', 'aria-label': `生命 ${r.lives}/${livesCap}` },
          h(
            'span',
            { class: 'ms-hearts' },
            ...Array.from({ length: livesCap }, (_, k) =>
              h('span', { class: `life${k < r.lives ? ' on' : ''}`, 'aria-hidden': 'true' }),
            ),
          ),
          h('b', null, `${r.lives}/${livesCap}`),
        ),
        h(
          'div',
          { class: 'ms-res-chip ms-gold' },
          itemIcon('coin', 'coin', 'sm'),
          h('b', null, String(r.gold)),
          h('small', null, '金'),
        ),
        h('div', { class: 'ms-res-chip ms-tavern' }, icon('crown'), h('b', null, `酒馆 ${r.tavernTier} 级`)),
      ),
    ),
    h(
      'div',
      { class: 'ms-formation-wrap' },

      h(
        'div',
        { class: 'ms-formation', style: { gridTemplateColumns: 'repeat(' + size + ',minmax(0,1fr))' } },
        ...slots,
      ),
    ),
    ...(relicItems.length
      ? [h('div', { class: 'ms-relic-bar' }, h('div', { class: 'ms-relics' }, ...relicItems))]
      : []),
  );

  squadDrawer.replaceChildren(
    h('div', { class: 'ms-roller left', 'aria-hidden': 'true' }, h('span', null)),
    parchment,
    h('div', { class: 'ms-roller right', 'aria-hidden': 'true' }, h('span', null)),
  );
  back.append(squadDrawer);
  back.onclick = (e) => {
    if (e.target === back) close();
  };
  return back;
}

type Offer = {
  name: string;
  text: string;
  art: string;
  unit?: string;
  label?: string;
  hint?: string;
  take: () => boolean | string | null;
};
type Choice = [name: string, text: string, art: string];
const branchArt: Record<string, string> = {
  d_orderRage: 'eq_banner',
  d_rotateHeal: 'sp_shield',
  d_rallyFury: 'rl_rear',
  p_hookExpose: 'eq_hammer',
  p_shoveFreeze: 'eq_guard',
  p_huntBehead: 'sp_sunder',
  c_delayAll: 'f_apple',
  c_hasteEmpower: 'rl_ember',
  c_stopCounter: 'f_stew',
};

type ReforgePlan = { error?: string; bench?: RunUnit };
function reforgePlan(c: Campaign): ReforgePlan {
  const r = c.run;
  const full = r.hand.length >= maxHandSize(r);
  if (r.relics[0] === 'r_contract' && full) return { error: '雇佣契约的额外替补位已占用' };
  if (r.relics[0] === 'r_drum' && teamSlotsUsed(r) >= maxTeamSlots(r)) {
    if (full) return { error: '行军鼓的额外阵位已占用，替补也已满' };
    const tail = r.team.at(-1)!;
    const safeBench =
      r.v4 && !r.team.slice(0, -1).some((u) => !CARDS[u.id]?.obstacle)
        ? (r.team.filter((u) => CARDS[u.id]?.obstacle).at(-1) ?? tail)
        : tail;
    return { bench: safeBench };
  }
  return {};
}

function resolveEvent(c: Campaign, id: string, index: number) {
  const r = c.run;
  const plan: ReforgePlan = id === 'relic_reforge' && index === 0 ? reforgePlan(c) : {};
  if (plan.error) return plan.error;
  // 誓约可能发牌、合入同名或无空位。等级变化时经验会归零，故两项都要比较。
  const snapshot = () => [...r.team, ...r.hand].map((u) => [u.uid, u.lvl, u.xp].join('/')).join(',');
  const before = id === 'faction_oath' ? snapshot() : null;
  const error = pickEventOption(r, index);
  if (error) return error;
  if (plan.bench) benchFromTeam(r, plan.bench.uid);
  if (before !== null && before === snapshot()) {
    r.gold += 2;
    r.lastSummary = '事件：' + FACTION_NAME[r.committedFaction!] + '誓约生效，满员折为 2 金';
  } else {
    r.lastSummary = r.lastSummary.replace(/整局技/g, '战前支援').replace('全幕精英与首领可见', '显示后续敌情');
  }
  return null;
}

function eventChoices(c: Campaign, id: string): Choice[] {
  const r = c.run;
  const prize = atLimit(c) ? '战地补给' : '一件遗物';
  const branches = r.branches.length < 2;
  const tail = r.team.at(-1);
  const chart = r.relics.includes('r_starchart');
  const veteran = r.team.filter((u) => u.lvl < 3).sort((a, b) => CARDS[b.id].tier - CARDS[a.id].tier)[0];
  switch (id) {
    case 'pace_gold':
      return [
        ['领取军饷', '获得 6 金', 'coin'],
        ['签下契约', '获得 2 经验和 2 金', 'ev_quest'],
      ];
    case 'smith_boost':
      return [
        ['磨砺队伍', '获得 3 经验', 'eq_hammer'],
        [
          '修缮酒馆',
          r.tavernTier === 5
            ? '酒馆已满阶'
            : '升级费从 ' + r.upgradeCost + ' 金降至 ' + Math.max(0, r.upgradeCost - 4) + ' 金',
          'tavern',
        ],
      ];
    case 'blood_gold':
      return [
        ['献出 1 心', '换取 8 金，需保留 1 心', 'coin'],
        ['献出 3 经验', '换取' + prize, 'rl_runebox'],
        ['离开', '保留现有资源', 'n_rest'],
      ];
    case 'camp_doctor':
      return [
        ['包扎', r.lives === r.maxLives ? '生命已满' : '恢复 1 心', 'f_apple'],
        ['战术整备', '获得 1 次战前支援和 2 金', 'sp_shield'],
      ];
    case 'merchant_gamble':
      return [
        ['收下路费', '获得 4 金', 'coin'],
        ['押注', '各半机会获得' + prize + '，或失去 1 心并收回 2 金。至少需 2 心', 'ev_chaos'],
      ];
    case 'curse_relic':
      return [
        ['解除封印', '获得' + prize + '，下次精英或首领多 1 条词缀', 'rl_runebox'],
        ['封存离开', '获得 3 金和 1 经验', 'ev_quest'],
      ];
    case 'faction_oath': {
      if (r.v4) {
        const oathMeta: Record<string, [string, string]> = {
          shield: ['格挡 · 传挡 · 援护', 'sp_shield'],
          blade: ['生还退阵 · 连击 · 赏金', 'eq_duel'],
          abyss: ['亡语 · 复生 · 溢出', 'sp_soul'],
          frost: ['霜狼共成长 · 冰冻 · 充能', 'sp_freeze'],
          magma: ['穿盾自伤 · 龙卵 · 合巢', 'eq_flame'],
          desert: ['余金定投 · 刷店 · 蓄力', 'coin'],
        };
        return oathFactionsForRun(r).map((f) => [
          `${FACTION_NAME[f]}誓约`,
          oathMeta[f]?.[0] ?? '流派倾向',
          oathMeta[f]?.[1] ?? 'ev_quest',
        ]);
      }
      return [
        ['圣盾誓约', '格挡 · 护盾 · 援护', 'sp_shield'],
        ['影刃誓约', '补位 · 换位 · 连击', 'eq_duel'],
        ['深渊誓约', '亡语 · 吞噬 · 复活', 'sp_soul'],
        ['霜境誓约', '冰冻 · 召唤 · 扩编', 'sp_freeze'],
      ];
    }
    case 'veteran_sacrifice':
      return [
        [
          '裁撤队尾',
          r.team.length < 2 ? '需至少两名队员' : '送别' + CARDS[tail!.id].name + '，获得 6 金和 3 经验',
          'rl_rear',
        ],
        ['保留全员', '获得 2 金', 'coin'],
      ];
    case 'relic_reforge': {
      const plan = reforgePlan(c);
      return [
        [
          '回炉重铸',
          plan.error ??
            (r.relics.length
              ? '熔掉' +
                relic(r.relics[0]).name +
                '，换取' +
                (r.relics.length - 1 >= r.act * 2 + 1 ? '战地补给' : '一件新遗物') +
                (plan.bench ? '，' + CARDS[plan.bench.id].name + '转入替补' : '')
              : '需要一件遗物'),
          'ev_smith',
        ],
        ['磨炼士气', '获得 2 经验和 2 金', 'sp_warsong'],
      ];
    }
    case 'scout_guild':
      return [
        ['侦察 · 3 金', '查看本幕首领阵容，下一场普通战削弱 20%', 'eq_bow'],
        ['招募佣兵', '免费招募一名中立援军', 'n_fight'],
      ];
    case 'tactical_archive':
      return [
        [chart ? '整备 · 4 金' : '星图 · 4 金', chart ? '获得 2 次战前支援' : relic('r_starchart').text, 'rl_medal'],
        ['领取卷轴', '获得 1 次战前支援', 'sp_shield'],
      ];
    case 'gold_to_xp':
      return [
        ['特训 · 4 金', '获得 4 经验', 'eq_tome'],
        ['卖出笔记', '用 3 经验换 7 金', 'coin'],
        ['离开', '保留现有资源', 'n_rest'],
      ];
    case 'heart_to_tier':
      return [
        ['急行军', '付出 1 心，' + (r.tavernTier === 5 ? '满阶改得 8 金' : '酒馆升 1 阶'), 'tavern'],
        ['原地扎营', r.lives === r.maxLives ? '生命已满' : '恢复 1 心', 'n_rest'],
      ];
    case 'hero_insight':
      return [
        ['英雄顿悟', branches ? '选择一项英雄分支' : '分支已满，获得 4 金', 'hero_ability'],
        ['稳扎稳打', '获得 2 经验和 3 金', 'coin'],
      ];
    case 'hero_crucible':
      return [
        [
          '试炼 · 4 金',
          branches ? '选择一项英雄分支' : veteran ? CARDS[veteran.id].name + '直升一星' : '全员满星，返还 6 金',
          'hero_ability',
        ],
        ['补给', '获得 2 经验和 1 次战前支援', 'sp_shield'],
      ];
    default:
      return V2_EVENTS[id].options.map((o) => [o.label, o.sub, 'n_event']);
  }
}

function recruit(c: Campaign, id: string, supply: boolean): Offer {
  const r = c.run,
    d = CARDS[id],
    lvl = supply && fieldRecruit(c, id) ? 2 : 1;
  const same = [...r.team, ...r.hand].find((u) => u.id === id && u.lvl < 3);
  const noRoom = r.hand.length >= maxHandSize(r) && !canAddToTeam(r, id);
  const partnerOf = (link: (typeof links)[number]) =>
    r.team.find(
      (u) =>
        (link.sources.includes(id) && link.payoffs.includes(u.id)) ||
        (link.payoffs.includes(id) && link.sources.includes(u.id)),
    );
  const link = links.find(partnerOf);
  const partner = link && partnerOf(link);
  const label = noRoom
    ? same
      ? '自动合入 · +1 经验'
      : '满员 · 改得 2 金'
    : same
      ? '同名 · 可合入'
      : partner
        ? '可配合' + CARDS[partner.id].name
        : FACTION_NAME[d.faction];
  const factor = (lvl + 1) / 2;
  return {
    name: d.name,
    text: expeditionText(id, c.edition ?? 26),
    art: '',
    unit: id,
    hint: noRoom || same ? undefined : link?.why,
    label: '★'.repeat(lvl) + '  ' + Math.floor(d.atk * factor) + '/' + Math.round(d.hp * factor) + ' · ' + label,
    take: () => discover(c, id),
  };
}

// 改练时直接提示新援如何进阵，避免只看见新战法的数值。
const hireTips: Record<string, string> = {
  gloomchaser: '把想牺牲的队员放在追猎者身后，留意三星会吞两人。',
  voice: '让召唤者先出手，风之声留在后排强化召唤物。',
  wolfraven: '留在后排，召唤物阵亡时向敌方队首施法。',
  drake: '霜龙开战即冻队首，先拿护盾。',
  vanguard: '让先锋跟在甲虫身后，反冻时保护甲虫。',
  sunriser: '让格挡队友领队，晨曦骑士在后排蓄力。',
  bonechill: '让冰墙靠前挨打，用反冻拿护盾。',
  seeker: '放在二号位，跟二星领队一起攻击。',
  lion: '领队身后接力，交锋后再护队首。',
  maiden: '放在二星领队身后，接力后持续治疗。',
  fourwinds: '放在二星领队身后，开战击退敌方队首。',
  stormkage: '放在后排，靠前排补位蓄力狙击。',
  monk: '放在队首之后，队首遇险时插队保护。',
  phantom: '让它多换位，队尾放需要蓄力的队员。',
  fanblade: '排在脆弱前排身后，补位加攻再连击。',
  shadowdancer: '放在亡语队员身后，亡语还能引发施法。',
  bloodmoon: '排在主力之前，阵亡传功并触发薪火。',
  ninemoons: '把牺牲目标紧跟在收割者身后，战备吞噬。',
  nightsorrow: '让刺客领队，阵亡施法并给接任者加攻。',
  fenrir: '放到前排，阵亡召狼，首只狼获得强化。',
  gravity: '交锋后需有空位，重力井才会召狼。',
  daemongate: '让前排先阵亡，门在队尾复活队友，首召享受群生。',
};
function choices(c: Campaign): { title: string; note?: string; offers: Offer[]; skip?: () => boolean | string } {
  if (needsLesserTrinket(c) || needsGreaterTrinket(c)) {
    const greater = needsGreaterTrinket(c);
    const list = trinketOffers(c, greater ? 'greater' : 'lesser');
    const bossId = c.run.nodes.find((n) => n.kind === 'boss')?.bossId;
    const boss = getBossEncounter(bossId);
    const activeNames = (c.activeFactions ?? []).map((f) => FACTION_NAME[f]).join(' · ');
    const restingNames = (c.restingFactions ?? []).map((f) => FACTION_NAME[f]).join(' · ');
    const slotLabel = { fit: '主力适配', pivot: '转型补贴', tactical: '通用战术' } as const;
    return {
      title: greater ? '第三幕 · 选择大饰品' : '第二幕 · 选择小饰品',
      note: greater && boss
        ? `终幕首领明示：【${boss.name}】${boss.hint}`
        : `本局开放：${activeNames}（休战：${restingNames}） · 选购 1 件小饰品`,
      skip: () => chooseTrinket(c, null),
      offers: list.map((t) => ({
        name: t.name,
        art: t.art,
        unit: t.gifts?.length === 1 ? t.gifts[0] : undefined,
        label: `${t.price} 金 · ${t.faction === 'neutral' ? slotLabel[t.slot] : FACTION_NAME[t.faction] + (t.slot === 'pivot' ? '补贴' : '专精')}`,
        text: t.text,
        hint: t.hint,
        take: () =>
          c.run.gold < t.price
            ? `金币不足（当前 ${c.run.gold} 金，需 ${t.price} 金），请改选其他饰品或点下方「跳过选购」`
            : chooseTrinket(c, t.id),
      })),
    };
  }
  if (needsRoute(c)) {
    const r = c.run,
      d = c.drill!;
    return {
      title: '第三幕 · 留任或转型',
      note: `当前${drills[d.id].name} ${d.rank} 级 · 改练保留等级，替换原战法。`,
      offers: routeOptions(c).map(({ drill, unit, uid }, i) => {
        const what = drills[drill],
          hand = r.hand.length < maxHandSize(r);
        const level = r.team.find((u) => u.uid === uid)?.lvl;
        const gain = !unit
          ? '改得 3 金'
          : i
            ? (hand ? '入手' : '上阵') + ' ' + routeStars(c, unit, drill) + '星'
            : '升至 ' + (level! + 1) + '星';
        const detail = !unit
          ? '无合适人选。'
          : i
            ? hand
              ? '新援入手，整备时可上阵。'
              : '手牌已满，新援直接上阵。'
            : '永久升星，当前经验清零。';
        return {
          name: (i ? '改练' : '沿用') + what.name,
          art: what.art,
          unit,
          text: what.text,
          label: unit ? CARDS[unit].name + ' · ' + gain : gain,
          hint:
            c.edition === 35 && unit === specialist(c, drill) && i
              ? signature(c, drill)
              : detail + (i && unit ? (hireTips[unit] ?? drillHint(drill, c)) : drillHint(drill, c)),
          take: () => takeRoute(c, i),
        };
      }),
    };
  }
  if (needsDrill(c))
    return {
      title: '第二幕 · 选择战法',
      note:
        c.edition === 35
          ? region(c).name + ' · ' + region(c).rule + '。触发升级，重试不升级。'
          : '触发则战后升一级，每战一次，最高二级。重试不升级。',
      offers: drillOffers(c).map((id) => ({
        ...drills[id],
        label: c.edition === 35 ? '专长 · ' + CARDS[specialist(c, id)].name : '零级起步 · 换人保留',
        hint:
          c.edition === 35
            ? signature(c, id)
            : drillHint(id, c) +
              ((c.edition ?? 26) >= 34 ? (id === 'pack' ? '' : ' 新站首格推荐搭档。') : ' 合拍的混搭更易被引荐。'),
        take: () => chooseDrill(c, id),
      })),
    };
  const r = c.run,
    top = rewardStep(c);
  const action = (name: string, text: string, art: string, take: Offer['take']) => ({ name, text, art, take });
  switch (top.kind) {
    case 'campfire':
      return {
        title: '营火',
        offers: [
          action(
            '训练',
            bonusTraining(c)
              ? '本幕尚未击败精英，获得 2 金和 2 经验，酒馆升级费减 1 金'
              : '获得 1 金和 1 经验，酒馆升级费减 1 金',
            'eq_hammer',
            () => campfire(c, 'train'),
          ),
          action('休整', (r.lives < r.maxLives ? '恢复 1 心，' : '生命已满，') + '下一场普通战削弱 20%', 'n_rest', () =>
            campfire(c, 'rest'),
          ),
          action('侦察', '查看本幕首领阵容，招募一名中立援军', 'eq_bow', () => campfire(c, 'prepare')),
        ],
      };
    case 'treasure':
      return {
        title: '宝藏',
        offers: [
          action('遗物', '三选一，有机会获得传说遗物', 'rl_runebox', () => pickTreasure(r, 'relic')),
          action(
            '高阶援军',
            c.edition === 36
              ? `发现一名最高 ${Math.min(5, r.tavernTier + 1)} 阶的开放流派单位`
              : '招募一名 ' + (r.act + 3) + ' 阶或更高的单位',
            'n_fight',
            () => pickTreasure(r, 'unit'),
          ),
          action('实战笔记', '获得 4 经验', 'eq_tome', () => pickTreasure(r, 'xp')),
        ],
      };
    case 'relic':
      return {
        title: top.title.split('·')[0].trim(),
        offers: top.choices.map((id) => ({ ...relic(id, c.edition), take: () => pickRelicReward(r, id) })),
      };
    case 'branch':
      return {
        title: heroes[c.hero].name + ' · 英雄分支',
        offers: top.choices.map((id) => {
          const [name, text] = perks[id].split(' · ');
          return action(name, text, branchArt[id], () => pickBranchReward(r, id));
        }),
      };
    case 'discover': {
      const supply = top.title.startsWith('战地补给');
      return {
        title: top.title.split('·')[0].trim(),
        note: supply
          ? '遗物名额已满，选一名援军' +
            (c.edition === 36 ? ' · 1~3 阶新伙伴以二星加入，4~5 阶以一星加入' : r.act >= 1 ? ' · 新伙伴以二星加入' : '')
          : undefined,
        offers: top.choices.map((id) => recruit(c, id, supply)),
      };
    }
    case 'event': {
      const id = top.eventId;
      const note: Record<string, string> = {
        faction_oath:
          r.hand.length >= maxHandSize(r) && teamSlotsUsed(r) >= maxTeamSlots(r)
            ? '酒馆更常刷出该流派。满员时赠员优先同名合入，否则折为 2 金。'
            : '获得该流派一名二阶单位，酒馆更常刷出该流派',
        merchant_gamble: '漆盒里装着黑市商人今天的赌注。',
        blood_gold: '石碑接受生命或实战经验作为祭品。',
        curse_relic: '宝箱封印着诅咒。打开后，下一场强敌会获得额外能力。',
        relic_reforge: '匠师愿意把最早获得的遗物回炉。',
        camp_doctor: '战前支援给前三名队员依次加 3、2、1 点护盾',
        tactical_archive: '战前支援给前三名队员依次加 3、2、1 点护盾',
        hero_crucible: '终幕将至，选择最后的补给。',
      };
      return {
        title: V2_EVENTS[id].title,
        note: note[id] ?? V2_EVENTS[id].desc.replace('砍半', '降低'),
        offers: eventChoices(c, id).map(([name, text, art], i) =>
          action(name, text, art, () => resolveEvent(c, id, i)),
        ),
      };
    }
  }
}

export function expeditionReward(fx: FX, c: Campaign, onTaken: () => void, onTitle: () => void): Scene {
  const { title, note, offers, skip } = choices(c);
  const take = h('button', { class: 'btn primary rl-take', disabled: true }, '请选择');
  const skipBtn = skip
    ? h(
        'button',
        {
          class: 'btn ghost',
          onclick: () => {
            if (closed) return;
            const res = skip();
            if (res === false || typeof res === 'string') return;
            closed = true;
            sfx.click();
            onTaken();
          },
        },
        '跳过选购（0 金）',
      )
    : null;
  const status = h('p', { class: 'exp-offer-hint', 'aria-live': 'polite' }, note);
  let selected = -1,
    closed = false;
  const cards = offers.map((offer, i) => {
    const art = offer.unit
      ? h('span', { class: 'exp-recruit-art', html: unitSvg(v2Def(offer.unit)) })
      : itemIcon(offer.art, 'spell', 'rl-ico');
    const card = h(
      'button',
      { class: 'rl-card', 'aria-pressed': 'false' },
      h('div', { class: 'rl-art' }, h('i', { class: 'rl-rays' }), h('i', { class: 'rl-ped' }), art),
      h('b', { class: 'rl-name' }, offer.name),
      offer.label ? h('span', { class: 'exp-offer-label' }, offer.label) : null,
      h('p', { class: 'rl-text' }, offer.text),
    );
    card.onclick = () => {
      if (closed) return;
      selected = i;
      sfx.click();
      cards.forEach((el, j) => {
        el.classList.toggle('on', i === j);
        el.classList.toggle('off', j !== i);
        el.setAttribute('aria-pressed', String(i === j));
      });
      status.textContent = offer.hint ?? note ?? '';
      status.classList.remove('exp-error');
      take.disabled = false;
      take.textContent = '确认 · ' + offer.name;
    };
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      card.animate(
        [
          { transform: 'rotateY(90deg) scale(.8)', opacity: 0 },
          { transform: 'none', opacity: 1 },
        ],
        { duration: 320, delay: i * 90, easing: 'cubic-bezier(.2,1.3,.4,1)', fill: 'backwards' },
      );
    return card;
  });
  take.onclick = () => {
    if (closed || selected < 0) return;
    const result = offers[selected].take();
    if (result === false || typeof result === 'string') {
      status.textContent = result || '请重新选择';
      status.classList.add('exp-error');
      return;
    }
    closed = true;
    take.disabled = true;
    sfx.reward();
    const rect = cards[selected].getBoundingClientRect(),
      p = toStage(rect.left + rect.width / 2, rect.top + rect.height / 2);
    if (!window.matchMedia('(prefers-reduced-motion: reduce)').matches)
      fx.burst(p.x, p.y, '#ffe48a', { n: 14, speed: 4, kind: 'spark', size: 3, up: 1.2, life: 22 });
    onTaken();
  };
  const el = h(
    'div',
    { class: 'screen game' },
    h(
      'div',
      { class: 'chest-ov relic-ov expedition-reward', role: 'dialog', 'aria-label': title },
      h(
        'div',
        { class: 'chest-card rl-wrap' },
        h('h2', null, title),
        resources(c),
        status,
        h('div', { class: 'rl-cards', 'data-count': offers.length }, ...cards),
        h(
          'div',
          { class: 'rl-acts' },
          titleButton(() => {
            if (!closed) onTitle();
          }),
          skipBtn,
          take,
        ),
      ),
    ),
  );
  sfx.start();
  return {
    el,
    dispose() {
      closed = true;
      hideTip();
    },
  };
}
