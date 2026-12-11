// v2 完整跑团界面（逻辑替换第 3、4 步）：
//   选英雄/难度 → 3 幕分叉路线地图 → 酒馆整备（含敌阵预告、v2 卡池、同名合入 + 全局经验升级）
//   → v2 分步战斗（复用 mountV2Battle）→ 遗物 / 英雄分支 / 营火 / 宝藏 / 事件 → 通关/失败结算。
import { sfx } from '../qb/audio';
import { h } from '../qb/dom';
import type { FX } from '../qb/fx';
import { hideTip } from '../qb/tip';
import { unitPxUrl } from '../qb/unitArt';
import { registerV2Cards, v2Def } from '../core/v2bridge';
import {
  ACT_NAMES, AFFIXES, BRANCHES, CARDS, CFG, FACTION_NAME, HERO_SKILLS, HEROES, RELICS, V2_DIFFS, V2_EVENTS, XP_NEED,
  benchFromTeam, buyOffer, currentNode, deployFromHand, enterNode, feedGlobalXp, finishNodeBattle, hasRelic,
  leaveTavernNode, loadV2Run, maxHandSize, maxTeamSlots, mergeSameUnit, moveTeamUnit, newV2Run,
  pickBranchReward, pickCampfire, pickDiscoverReward, pickEventOption, pickRelicReward, pickTreasure,
  prepareBattleLaunch, refreshShop, saveV2Run, selectableNodeIds, sellUnit, tavernDirectLevelUp,
  teamSlotsUsed, toggleLockShop, unitBuyPrice, upgradeTavern,
  type DiffId, type HeroId, type MapNode, type RunUnit, type V2RunState,
} from '../core/v2';
import { mountV2Battle, v2BattleScreen } from './battleV2';
import './runV2.css';

function unitEffectiveStats(cardId: string, lvl: 1 | 2 | 3, scale = 1, atkScale?: number): { atk: number; hp: number } {
  const d = CARDS[cardId];
  const mul = lvl === 1 ? 1 : lvl === 2 ? 1.5 : 2;
  const as = atkScale ?? scale;
  return {
    atk: Math.floor(d.atk * mul * as + 1e-9),
    hp: Math.max(1, Math.round(d.hp * mul * scale * (d.faction === 'token' ? 1 : CFG.hpScale))),
  };
}

export function v2RunScreen(fx: FX, onTitle: () => void): { el: HTMLElement; dispose: () => void } {
  registerV2Cards();
  const root = h('div', { class: 'screen v2r-root' });
  let run: V2RunState | null = null;
  let activeBattle: { dispose: () => void } | null = null;
  let selectedHero: HeroId = 'dispatcher';
  let selectedDiff: DiffId = 'normal';
  let selectedTeamIdx: number | null = null;
  let notice = '';

  const disposeBattle = () => {
    activeBattle?.dispose();
    activeBattle = null;
  };

  const setNotice = (msg: string) => { notice = msg; };

  const persist = () => {
    if (!run) return;
    if (run.phase === 'won' || run.phase === 'lost') saveV2Run(null);
    else saveV2Run(run);
  };

  const renderHud = (r: V2RunState): HTMLElement => {
    const heroName = HEROES[r.hero].name;
    const branchNames = r.branches.map((b) => BRANCHES[b]?.name).filter(Boolean).join(' / ');
    const relicsEl = h('div', { class: 'v2r-relics' }, ...r.relics.map((id) => {
      const def = RELICS[id];
      return h('span', { class: 'v2r-relic-chip', title: def ? `${def.name}：${def.text}` : id }, def?.name ?? id);
    }));
    const toMenu = h('button', { class: 'btn ghost', type: 'button' }, '选人/存档');
    toMenu.addEventListener('click', () => { sfx.click(); persist(); run = null; render(); });
    const toTitle = h('button', { class: 'btn ghost', type: 'button' }, '返回标题');
    toTitle.addEventListener('click', () => { sfx.click(); persist(); onTitle(); });
    return h('div', { class: 'v2r-hud' },
      h('span', { class: 'v2r-hud-title' }, `${ACT_NAMES[r.act]} · ${Math.max(1, r.layer + 1)}/7`),
      h('span', { class: 'v2r-stat hp' }, `♥ ${r.lives}/${r.maxLives}`),
      h('span', { class: 'v2r-stat gold' }, `金 ${r.gold}`),
      h('span', { class: 'v2r-stat xp' }, `经验 ${r.xp}`),
      h('span', { class: 'v2r-stat hero', title: `${HEROES[r.hero].passive}\n整局技剩余：${r.regroup} 次` },
        `${heroName}${branchNames ? ` · ${branchNames}` : ''}（整局技 ${r.regroup}）`),
      r.committedFaction ? h('span', { class: 'v2r-relic-chip', title: '酒馆刷新更易出现该流派' }, `誓约·${FACTION_NAME[r.committedFaction]}`) : null,
      relicsEl,
      h('div', { class: 'v2r-hud-right' }, toMenu, toTitle),
    );
  };

  const renderPick = () => {
    disposeBattle();
    const saved = loadV2Run();
    const heroCards = (Object.keys(HEROES) as HeroId[]).map((id) => {
      const H = HEROES[id];
      const sks = Object.values(HERO_SKILLS).filter((s) => s.hero === id).map((s) => s.name).join(' / ');
      const el = h('button', { class: `v2r-card-opt${selectedHero === id ? ' on' : ''}`, type: 'button' },
        h('b', null, `${H.name}（${H.verb}）`),
        h('small', null, H.passive),
        h('small', null, `技能：${sks}`));
      el.addEventListener('click', () => { sfx.click(); selectedHero = id; render(); });
      return el;
    });
    const diffCards = (Object.keys(V2_DIFFS) as DiffId[]).map((id) => {
      const D = V2_DIFFS[id];
      const el = h('button', { class: `v2r-card-opt${selectedDiff === id ? ' on' : ''}`, type: 'button' },
        h('b', null, D.name), h('small', null, D.note));
      el.addEventListener('click', () => { sfx.click(); selectedDiff = id; render(); });
      return el;
    });
    const startBtn = h('button', { class: 'btn primary', type: 'button' }, '开始新远征（v2 完整流程）');
    startBtn.addEventListener('click', () => {
      sfx.start();
      run = newV2Run(selectedHero, selectedDiff);
      saveV2Run(run);
      notice = '';
      render();
    });
    const contBtn = saved ? h('button', { class: 'btn primary', type: 'button' },
      `继续存档（${ACT_NAMES[saved.act].slice(0, 3)} · ${HEROES[saved.hero].name} · ♥${saved.lives}）`) : null;
    contBtn?.addEventListener('click', () => {
      if (!saved) return;
      sfx.start();
      if (saved.phase === 'battle') saved.phase = 'prep';
      run = saved;
      notice = '';
      render();
    });
    const sandboxBtn = h('button', { class: 'btn ghost', type: 'button' }, '战斗沙盒试玩');
    sandboxBtn.addEventListener('click', () => {
      sfx.click();
      disposeBattle();
      const sb = v2BattleScreen(fx, () => { disposeBattle(); render(); });
      activeBattle = sb;
      root.replaceChildren(sb.el);
    });
    const backBtn = h('button', { class: 'btn ghost', type: 'button' }, '返回标题');
    backBtn.addEventListener('click', () => { sfx.click(); onTitle(); });

    root.replaceChildren(h('div', { class: 'v2r-body' }, h('div', { class: 'v2r-pick' },
      h('h1', null, '排队骑士 · v2 远征试玩'),
      h('div', { class: 'v2r-banner' }, '3 幕分叉路线 · 52 张完整卡池（四流派 + 12 中立技术卡）· 8 精英词缀 · 5 正式首领 · 26 遗物 · 15 事件'),
      h('div', { class: 'v2r-sec-head' }, h('h2', null, '选择英雄')),
      h('div', { class: 'v2r-pick-grid' }, ...heroCards),
      h('div', { class: 'v2r-sec-head' }, h('h2', null, '选择难度')),
      h('div', { class: 'v2r-pick-grid' }, ...diffCards),
      h('div', { class: 'v2-btns', style: 'justify-content:flex-end;margin-top:4px' }, backBtn, sandboxBtn, contBtn, startBtn),
    )));
  };

  const renderMap = (r: V2RunState) => {
    const canPick = selectableNodeIds(r);
    const posOf = (n: MapNode) => {
      const sameLayer = r.nodes.filter((x) => x.layer === n.layer);
      const x = 8 + (n.layer / 6) * 84;
      const y = sameLayer.length === 1 ? 50 : 20 + (n.col / (sameLayer.length - 1)) * 60;
      return { x, y };
    };
    const svgLines = r.nodes.flatMap((n) => {
      const p1 = posOf(n);
      return n.next.map((tid) => {
        const t = r.nodes.find((x) => x.id === tid);
        if (!t) return '';
        const p2 = posOf(t);
        const lit = n.id === r.currentNodeId && canPick.has(t.id);
        return `<line x1="${p1.x}%" y1="${p1.y}%" x2="${p2.x}%" y2="${p2.y}%" stroke="${lit ? '#f6d57a' : '#3a4d6d'}" stroke-width="${lit ? 2.5 : 1.5}" stroke-dasharray="${lit ? '' : '4 4'}"/>`;
      });
    }).join('');
    const svg = h('div', { class: 'v2r-map-svg', html: `<svg width="100%" height="100%">${svgLines}</svg>` });
    const nodeEls = r.nodes.map((n) => {
      const p = posOf(n);
      const sel = canPick.has(n.id);
      const isCur = n.id === r.currentNodeId;
      const cls = `v2r-node k-${n.kind}${n.visited ? ' visited' : ''}${isCur ? ' current' : ''}${sel ? ' selectable' : ''}`;
      const affixTag = n.affixes?.length ? ` [${n.affixes.map((a) => AFFIXES[a]?.name ?? a).join('/')}]` : '';
      const sub = n.kind === 'boss' || n.kind === 'elite' ? `${n.enemyName?.split('·')[1]?.trim() ?? n.label}${affixTag}` : `第 ${n.layer + 1} 层`;
      const tipText = (hasRelic(r, 'r_starchart') || r.bossScouted) && n.enemy
        ? `${n.enemyName}${affixTag}\n阵容：${n.enemy.map((u) => CARDS[u.id].name).join(' / ')}\n${n.enemyHint ?? ''}`
        : n.enemyName ?? n.label;
      const btn = h('button', { class: cls, type: 'button', style: `left:${p.x}%;top:${p.y}%`, disabled: !sel, title: tipText },
        h('b', null, n.label), h('small', null, sub));
      if (sel) btn.addEventListener('click', () => {
        sfx.click();
        selectedTeamIdx = null;
        notice = '';
        enterNode(r, n.id);
        persist();
        render();
      });
      return btn;
    });

    const bossNode = r.nodes.find((n) => n.kind === 'boss');
    const starChart = hasRelic(r, 'r_starchart');
    const elitePreview = starChart
      ? r.nodes.filter((n) => n.kind === 'elite' && n.enemy).map((n) => `L${n.layer + 1} ${n.enemyName}${n.affixes?.length ? `[${n.affixes.map((a) => AFFIXES[a].name).join('/')}]` : ''}: ${n.enemy!.map((u) => CARDS[u.id].name).join('/')}`).join(' | ')
      : '';
    const bossInfo = (r.bossScouted || starChart) && bossNode?.enemy
      ? h('div', { class: 'v2r-banner' },
        `【${starChart ? '星图透视' : '已侦察'}】本幕首领 ${bossNode.enemyName}${bossNode.affixes?.length ? ` [${bossNode.affixes.map((a) => AFFIXES[a].name).join('/')}]` : ''}：${bossNode.enemy.map((u) => CARDS[u.id].name).join(' / ')}${elitePreview ? ` ｜ 精英：${elitePreview}` : ''}`)
      : null;

    root.replaceChildren(
      renderHud(r),
      h('div', { class: 'v2r-body' },
        r.lastSummary ? h('div', { class: 'v2r-banner' }, r.lastSummary) : null,
        bossInfo,
        h('div', { class: 'v2r-map-wrap' },
          h('div', { class: 'v2r-sec-head' },
            h('h2', null, `${ACT_NAMES[r.act]} · 选择下一处节点`),
            h('span', { style: 'color:#9eb0cb;font-size:12px' }, `当前队列：${r.team.map((u) => `${CARDS[u.id].name}${u.lvl > 1 ? `(${u.lvl}级)` : ''}`).join(' / ')}`)),
          h('div', { class: 'v2r-map-stage' }, svg, ...nodeEls),
        ),
      ),
    );
  };

  const renderUnitCard = (r: V2RunState, u: RunUnit, where: 'team' | 'hand', idx: number): HTMLElement => {
    const d = CARDS[u.id];
    const st = unitEffectiveStats(u.id, u.lvl);
    const need = XP_NEED[u.lvl];
    const xpTxt = u.lvl >= 3 ? '已满级' : `经验 ${u.xp}/${need}`;
    const acts: HTMLElement[] = [];

    if (where === 'team') {
      if (idx > 0) {
        const left = h('button', { class: 'v2r-mini-btn', type: 'button', title: '前移一位' }, '←');
        left.addEventListener('click', (e) => { e.stopPropagation(); sfx.click(); moveTeamUnit(r, idx, idx - 1); persist(); render(); });
        acts.push(left);
      }
      if (idx < r.team.length - 1) {
        const right = h('button', { class: 'v2r-mini-btn', type: 'button', title: '后移一位' }, '→');
        right.addEventListener('click', (e) => { e.stopPropagation(); sfx.click(); moveTeamUnit(r, idx, idx + 1); persist(); render(); });
        acts.push(right);
      }
      const bench = h('button', { class: 'v2r-mini-btn', type: 'button', disabled: (r.team.length <= 1 && !r.tavernMode) || r.hand.length >= maxHandSize(r) }, '下阵');
      bench.addEventListener('click', (e) => { e.stopPropagation(); const err = benchFromTeam(r, u.uid); if (err) setNotice(err); else sfx.click(); persist(); render(); });
      acts.push(bench);
    } else {
      const sameOnTeam = r.team.find((t) => t.id === u.id && t.lvl < 3);
      if (sameOnTeam) {
        const merge = h('button', { class: 'v2r-mini-btn hi', type: 'button' }, '合入 (+1经验)');
        merge.addEventListener('click', (e) => { e.stopPropagation(); const err = mergeSameUnit(r, u.uid, sameOnTeam.uid); if (err) setNotice(err); else { sfx.click(); setNotice(`${d.name} 同名合入成功！`); } persist(); render(); });
        acts.push(merge);
      }
      const deploy = h('button', { class: 'v2r-mini-btn', type: 'button' }, '上阵');
      deploy.addEventListener('click', (e) => { e.stopPropagation(); const err = deployFromHand(r, u.uid); if (err) setNotice(err); else sfx.click(); persist(); render(); });
      acts.push(deploy);
    }

    if (r.xp > 0 && u.lvl < 3) {
      const feed = h('button', { class: 'v2r-mini-btn hi', type: 'button' }, '喂经验');
      feed.addEventListener('click', (e) => { e.stopPropagation(); const err = feedGlobalXp(r, u.uid); if (err) setNotice(err); else sfx.click(); persist(); render(); });
      acts.push(feed);
    }
    if (r.tavernMode && !r.tavernLevelUpUsed && r.gold >= 5 && u.lvl < 3) {
      const up = h('button', { class: 'v2r-mini-btn gold', type: 'button' }, '5金直升');
      up.addEventListener('click', (e) => { e.stopPropagation(); const err = tavernDirectLevelUp(r, u.uid); if (err) setNotice(err); else { sfx.click(); setNotice(`${d.name} 已直升 1 级！`); } persist(); render(); });
      acts.push(up);
    }
    const sell = h('button', { class: 'v2r-mini-btn danger', type: 'button', disabled: where === 'team' && r.team.length <= 1 && !r.tavernMode }, '卖+1金');
    sell.addEventListener('click', (e) => { e.stopPropagation(); const err = sellUnit(r, u.uid); if (err) setNotice(err); else sfx.click(); persist(); render(); });
    acts.push(sell);

    const cardEl = h('div', {
      class: `v2r-unit f-${d.faction}${where === 'team' && selectedTeamIdx === idx ? ' selected' : ''}`,
      title: `${d.name}（${FACTION_NAME[d.faction]} · ${d.tier}阶）\n${d.text}\n3 级：${d.lv3}`,
    },
      h('div', { class: 'v2r-unit-top' },
        h('img', { src: unitPxUrl(v2Def(u.id)), alt: d.name }),
        h('div', { class: 'v2r-unit-info' },
          h('div', { class: 'v2r-unit-name' }, `${where === 'team' ? `${idx + 1}. ` : ''}${d.name}${d.size ? ` (${d.size}格)` : ''}`),
          h('div', { class: 'v2r-unit-sub' },
            h('span', { class: 'v2r-unit-stats' }, `${st.atk}/${st.hp}`),
            h('span', null, `${u.lvl}级`),
            h('span', null, xpTxt)),
        ),
      ),
      h('div', { class: 'v2r-unit-text' }, u.lvl >= 3 ? `${d.text} 【3级：${d.lv3}】` : d.text),
      h('div', { class: 'v2r-unit-acts' }, ...acts),
    );
    if (where === 'team') {
      cardEl.addEventListener('click', () => {
        if (selectedTeamIdx === null) selectedTeamIdx = idx;
        else if (selectedTeamIdx === idx) selectedTeamIdx = null;
        else { moveTeamUnit(r, selectedTeamIdx, idx); selectedTeamIdx = null; sfx.click(); persist(); }
        render();
      });
    }
    return cardEl;
  };

  const renderPrep = (r: V2RunState) => {
    const node = currentNode(r);
    const enemyBar = r.tavernMode
      ? h('div', { class: 'v2r-banner' }, '酒馆特殊节点：购买单位 −1 金，本次免费刷新 1 次，且可花 5 金让 1 名单位直接升 1 级。')
      : h('div', { class: 'v2r-enemy-bar' },
        h('div', { class: 'v2r-enemy-meta' },
          h('b', null, `敌阵预告：${node?.enemyName ?? '未知敌人'}${node?.affixes?.length ? ` · 词缀【${node.affixes.map((a) => AFFIXES[a].name).join('/')}】` : ''}`),
          h('small', null, node?.enemyHint ?? '')),
        h('div', { class: 'v2r-enemy-list' }, ...(node?.enemy ?? []).map((e, i) => {
          const d = CARDS[e.id];
          const st = unitEffectiveStats(e.id, e.lvl ?? 1, e.scale ?? 1, e.atkScale);
          return h('span', { class: 'v2r-mini', title: `${d.name}\n${d.text}${d.answer ? `\n解法：${d.answer}` : ''}` },
            h('img', { src: unitPxUrl(v2Def(e.id), { enemy: true }), alt: d.name }),
            h('span', null, `${i + 1}.${d.name}`),
            h('i', null, `${st.atk}/${st.hp}${e.lvl && e.lvl > 1 ? ` ${e.lvl}级` : ''}`));
        })),
      );

    const shopCards = r.shop.map((o, i) => {
      const d = CARDS[o.id];
      const st = unitEffectiveStats(o.id, 1);
      const canMerge = [...r.team, ...r.hand].some((u) => u.id === o.id && u.lvl < 3);
      const buyBtn = h('button', {
        class: `v2r-mini-btn ${canMerge ? 'hi' : 'gold'}`, type: 'button',
        disabled: !!o.sold || r.gold < o.price,
      }, o.sold ? '已售' : canMerge ? `购买/合入 (${o.price}金)` : `购买 (${o.price}金)`);
      buyBtn.addEventListener('click', () => {
        const err = buyOffer(r, i);
        if (err) setNotice(err);
        else { sfx.click(); setNotice(''); }
        persist();
        render();
      });
      return h('div', {
        class: `v2r-unit f-${d.faction}`,
        style: o.sold ? 'opacity:0.42' : '',
        title: `${d.name}（${FACTION_NAME[d.faction]} · ${d.tier}阶）\n${d.text}\n3 级：${d.lv3}`,
      },
        h('div', { class: 'v2r-unit-top' },
          h('img', { src: unitPxUrl(v2Def(o.id)), alt: d.name }),
          h('div', { class: 'v2r-unit-info' },
            h('div', { class: 'v2r-unit-name' }, `${d.name}${d.size ? ` (${d.size}格)` : ''}`),
            h('div', { class: 'v2r-unit-sub' },
              h('span', { class: 'v2r-unit-stats' }, `${st.atk}/${st.hp}`),
              h('span', null, `${FACTION_NAME[d.faction]}·${d.tier}阶`)),
          ),
        ),
        h('div', { class: 'v2r-unit-text' }, d.text),
        h('div', { class: 'v2r-unit-acts' }, buyBtn),
      );
    });

    const upBtn = h('button', {
      class: 'btn ghost', type: 'button', disabled: r.tavernTier >= 5 || r.gold < r.upgradeCost,
    }, r.tavernTier >= 5 ? '酒馆已满 5 阶' : `升至 ${r.tavernTier + 1} 阶（${r.upgradeCost}金）`);
    upBtn.addEventListener('click', () => {
      const err = upgradeTavern(r);
      if (err) setNotice(err); else { sfx.click(); setNotice(`酒馆已升至 ${r.tavernTier} 阶！下次刷新可出现 ${r.tavernTier} 阶单位。`); }
      persist();
      render();
    });

    const refBtn = h('button', {
      class: 'btn ghost', type: 'button', disabled: r.freeRefreshes <= 0 && r.gold < 1,
    }, r.freeRefreshes > 0 ? `刷新（免费×${r.freeRefreshes}）` : '刷新（1金）');
    refBtn.addEventListener('click', () => {
      const err = refreshShop(r);
      if (err) setNotice(err); else { sfx.click(); setNotice(''); }
      persist();
      render();
    });

    const lockBtn = h('button', { class: `btn ghost${r.shopLocked ? ' on' : ''}`, type: 'button' }, r.shopLocked ? '已锁定货架' : '锁定货架');
    lockBtn.addEventListener('click', () => { sfx.click(); toggleLockShop(r); persist(); render(); });

    const goBtn = h('button', { class: 'btn primary', type: 'button', disabled: !r.tavernMode && r.team.length === 0 },
      r.tavernMode ? '离开酒馆' : '开战！');
    goBtn.addEventListener('click', () => {
      sfx.start();
      notice = '';
      selectedTeamIdx = null;
      if (r.tavernMode) {
        leaveTavernNode(r);
        persist();
        render();
        return;
      }
      const launch = prepareBattleLaunch(r);
      if (!launch) { setNotice('请至少上阵 1 名单位'); render(); return; }
      persist();
      renderBattle(r, launch);
    });

    root.replaceChildren(
      renderHud(r),
      h('div', { class: 'v2r-body' },
        notice ? h('div', { class: 'v2r-banner warn' }, notice) : null,
        enemyBar,
        h('div', { class: 'v2r-sec-head' },
          h('h2', null, `出战队列（${teamSlotsUsed(r)}/${maxTeamSlots(r)} 格 · 点击两张可换位）`),
          h('span', { style: 'color:#9eb0cb;font-size:12px' }, `手牌：${r.hand.length}/${maxHandSize(r)} · 当前单价 ${unitBuyPrice(r)} 金`)),
        h('div', { class: 'v2r-row' }, ...r.team.map((u, i) => renderUnitCard(r, u, 'team', i))),
        r.hand.length ? h('div', { class: 'v2r-sec-head' }, h('h2', null, '手牌暂存区')) : null,
        r.hand.length ? h('div', { class: 'v2r-row' }, ...r.hand.map((u, i) => renderUnitCard(r, u, 'hand', i))) : null,
        h('div', { class: 'v2r-shop-bar' },
          h('b', { style: 'color:#f6d57a' }, `酒馆 ${r.tavernTier} 阶`),
          upBtn, refBtn, lockBtn,
          h('div', { class: 'v2r-shop-go' }, goBtn),
        ),
        h('div', { class: 'v2r-row' }, ...shopCards),
      ),
    );
  };

  const renderBattle = (r: V2RunState, launch: NonNullable<ReturnType<typeof prepareBattleLaunch>>) => {
    disposeBattle();
    const b = mountV2Battle(fx, launch, {
      continueLabel: '结算并继续',
      onContinue: (out) => {
        disposeBattle();
        finishNodeBattle(r, out.result, out.remainingRegroup);
        persist();
        render();
      },
    });
    activeBattle = b;
    root.replaceChildren(b.el);
  };

  const renderReward = (r: V2RunState) => {
    const top = r.rewardQueue[0];
    if (!top) { r.phase = 'map'; render(); return; }
    let box: HTMLElement;

    if (top.kind === 'relic') {
      const cards = top.choices.map((id) => {
        const def = RELICS[id];
        const btn = h('button', { class: 'v2r-card-opt', type: 'button' }, h('b', null, def.name), h('small', null, def.text));
        btn.addEventListener('click', () => { sfx.click(); pickRelicReward(r, id); persist(); render(); });
        return btn;
      });
      box = h('div', { class: 'v2r-modal-box' }, h('h2', null, top.title), h('div', { class: 'v2r-choices' }, ...cards));
    } else if (top.kind === 'branch') {
      const cards = top.choices.map((id) => {
        const br = BRANCHES[id];
        const sk = HERO_SKILLS[br.skill];
        const btn = h('button', { class: 'v2r-card-opt', type: 'button' },
          h('b', null, `${br.name}（${sk.name}）`),
          h('small', null, br.text));
        btn.addEventListener('click', () => { sfx.click(); pickBranchReward(r, id); persist(); render(); });
        return btn;
      });
      box = h('div', { class: 'v2r-modal-box' }, h('h2', null, top.title), h('p', null, '分支效果按比例结算，跟随各幕数值成长。'), h('div', { class: 'v2r-choices' }, ...cards));
    } else if (top.kind === 'discover') {
      const cards = top.choices.map((id) => {
        const d = CARDS[id];
        const st = unitEffectiveStats(id, 1);
        const btn = h('button', { class: 'v2r-card-opt', type: 'button' },
          h('b', null, `${d.name}（${st.atk}/${st.hp} · ${FACTION_NAME[d.faction]} ${d.tier}阶）`),
          h('small', null, d.text),
          h('small', null, `3 级：${d.lv3}`));
        btn.addEventListener('click', () => { sfx.click(); pickDiscoverReward(r, id); persist(); render(); });
        return btn;
      });
      box = h('div', { class: 'v2r-modal-box' }, h('h2', null, top.title), h('div', { class: 'v2r-choices' }, ...cards));
    } else if (top.kind === 'campfire') {
      const opts: Array<[string, string, 'train' | 'rest' | 'prepare']> = [
        ['强化队列', '获得 3 点全局经验，整备时自由分配给单位升级', 'train'],
        ['休整营地', `恢复 1 颗心（当前 ${r.lives}/${r.maxLives}），并削弱下一场普通战敌方强度 −20%`, 'rest'],
        ['战前准备', '立即侦察本幕首领阵容，并从 3 张中立技术卡中选 1 张加入队列', 'prepare'],
      ];
      box = h('div', { class: 'v2r-modal-box' },
        h('h2', null, '营火 · 三选一'),
        h('div', { class: 'v2r-choices' }, ...opts.map(([t, s, m]) => {
          const btn = h('button', { class: 'v2r-card-opt', type: 'button' }, h('b', null, t), h('small', null, s));
          btn.addEventListener('click', () => { sfx.click(); pickCampfire(r, m); persist(); render(); });
          return btn;
        })));
    } else if (top.kind === 'treasure') {
      const opts: Array<[string, string, 'relic' | 'unit' | 'xp']> = [
        ['开启遗物箱', '三选一获得 1 件遗物', 'relic'],
        ['发现高阶单位', '三选一招募 1 名高阶单位', 'unit'],
        ['研读兵书', '获得 4 点全局经验', 'xp'],
      ];
      box = h('div', { class: 'v2r-modal-box' },
        h('h2', null, '宝藏 · 三选一'),
        h('div', { class: 'v2r-choices' }, ...opts.map(([t, s, m]) => {
          const btn = h('button', { class: 'v2r-card-opt', type: 'button' }, h('b', null, t), h('small', null, s));
          btn.addEventListener('click', () => { sfx.click(); pickTreasure(r, m); persist(); render(); });
          return btn;
        })));
    } else {
      const ev = V2_EVENTS[top.eventId];
      box = h('div', { class: 'v2r-modal-box' },
        h('h2', null, `事件 · ${ev.title}`),
        h('p', null, ev.desc),
        notice ? h('div', { class: 'v2r-banner warn' }, notice) : null,
        h('div', { class: 'v2r-choices' }, ...ev.options.map((o, idx) => {
          const btn = h('button', { class: 'v2r-card-opt', type: 'button' }, h('b', null, o.label), h('small', null, o.sub));
          btn.addEventListener('click', () => {
            const err = pickEventOption(r, idx);
            if (err) setNotice(err); else { sfx.click(); setNotice(''); }
            persist();
            render();
          });
          return btn;
        })));
    }

    root.replaceChildren(renderHud(r), h('div', { class: 'v2r-body' }, box));
  };

  const renderEnd = (r: V2RunState) => {
    const won = r.phase === 'won';
    if (won) sfx.win(); else sfx.lose();
    const again = h('button', { class: 'btn primary', type: 'button' }, '再来一局');
    again.addEventListener('click', () => { sfx.click(); run = null; render(); });
    const home = h('button', { class: 'btn ghost', type: 'button' }, '返回标题');
    home.addEventListener('click', () => { sfx.click(); onTitle(); });
    root.replaceChildren(h('div', { class: 'v2r-body' }, h('div', { class: 'v2r-modal-box' },
      h('h2', null, won ? '三幕凯旋 · 远征通关！' : '远征失败'),
      h('p', null, `英雄：${HEROES[r.hero].name} · 难度：${V2_DIFFS[r.diff].name} · 到达：${ACT_NAMES[r.act]} 第 ${Math.max(1, r.layer + 1)}/7 层 · 胜场 ${r.wins}/${r.battlesDone}`),
      h('p', null, `最终队列：${r.team.map((u) => `${CARDS[u.id].name}(${u.lvl}级)`).join(' / ') || '无'}`),
      h('p', null, `遗物：${r.relics.map((id) => RELICS[id]?.name ?? id).join(' / ') || '无'}`),
      h('p', null, `分支：${r.branches.map((id) => BRANCHES[id]?.name ?? id).join(' / ') || '无'}`),
      h('div', { class: 'v2-btns' }, home, again),
    )));
  };

  const render = () => {
    hideTip();
    if (!run) return renderPick();
    if (run.phase === 'map') return renderMap(run);
    if (run.phase === 'prep') return renderPrep(run);
    if (run.phase === 'reward') return renderReward(run);
    if (run.phase === 'won' || run.phase === 'lost') return renderEnd(run);
  };

  render();
  return {
    el: root,
    dispose: () => {
      disposeBattle();
      hideTip();
    },
  };
}
