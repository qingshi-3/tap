import { enabler, coreOffer, region, regionRule, specialist, signature } from '../expedition/regions';
import { drills, drillHint, drillRule } from '../expedition/drills';
import { TRINKETS } from '../expedition/trinkets';
import { compassAdvice, exchangeNote, mixFor } from '../expedition/mix';
import { showHonor } from './expeditionHonor';
import { pairOrder, foxHint, iceOrderHint, trialChoices } from '../expedition/tryout';
import { showTryout } from './expeditionTryout';
import { expeditionCodex } from './codex';
import { expeditionRoster } from './heroCamp';
import '../qb/css/prep-features.css';
import './mixedHand.css';
import '../qb/css/battle-redesign.css';
import './tavern-control.css';
import './expeditionPrep.css';
import { v2Def } from '../core/v2bridge';
import { CARDS } from '../core/v2/cards';
import { API, CFG, createBattle, makeUnit } from '../core/v2/engine';
import { relic } from './expeditionRelic';
import { AFFIXES } from '../core/v2/teams';
import type { Lvl, UnitSpec } from '../core/v2/types';
import {
  benchFromTeam,
  canAddToTeam,
  currentNode,
  deployFromHand,
  findUnit,
  maxHandSize,
  maxTeamSlots,
  moveTeamUnit,
  sellUnit,
  teamSlotsUsed,
  toggleLockShop,
  unitBuyPrice,
  upgradeTavern,
  XP_NEED,
  type RunUnit,
} from '../core/v2/run';
import {
  acquire,
  battle,
  canCastDevour,
  canCastSoulTransfer,
  canTrain,
  castDevour,
  castDevourFromHand,
  castDevourFromShop,
  castSoulTransfer,
  castSoulTransferFromHand,
  castSoulTransferFromShop,
  claimPendingRewards,
  devourReceivers,
  grow,
  honorCandidates,
  invitation,
  previewInvitation,
  invite,
  launch,
  perks,
  refresh,
  veteran,
  type Campaign,
} from '../expedition/rules';
import { completesPath, direction, expeditionText, shopPlan, thirdStar } from '../expedition/directions';
import { firstThreat } from '../expedition/scout';
import { openingAdvice, starter, followUp } from '../expedition/openers';
import { defense, threatHint } from '../expedition/encounters';
import { links, v4Links } from '../expedition/links';
import { forecast, heroes } from '../trial/game';
import { setMusicRun, sfx } from '../qb/audio';
import { mountScene, SCENE_LAYOUT, pickScene } from '../qb/battleScenes';
import { Board, UnitView, keywordsOf, slotX, UNIT_Y } from '../qb/board';
import { draftCard, tierBadge } from '../qb/card';
import { h, STAGE_W, toStage } from '../qb/dom';
import type { FX } from '../qb/fx';
import { hudIcon } from '../qb/hudIcons';
import { icon } from '../qb/icons';
import { kwTag } from '../qb/kwtext';
import { itemIcon } from '../qb/pixelItems';
import { hideTip, showDockTip, showTip } from '../qb/tip';
import { unitSvg } from '../qb/unitArt';

type Pick = { offer: number; id: string } | { uid: number; id: string };
const name = (id: string) => CARDS[id].name;
const xpLabel = (u: RunUnit) => (u.lvl === 3 ? '三星' : `${u.lvl}★ ${u.xp}/${XP_NEED[u.lvl]}`);
const stats = (spec: UnitSpec, side: 0 | 1 = 0, wolfBonus?: { atk: number; hp: number }) =>
  makeUnit(
    createBattle([], [], 1, { v4: CARDS[spec.id]?.v4, wolfBonus }),
    side,
    side ? spec : { ...spec, scale: 1 / CFG.hpScale, atkScale: 1 },
  );
// 旧卡面按冒号前的触发时机生成标签。常驻效果和过长触发句用短语，细则留在点选说明中。
const brief: Record<string, string> = {
  sunriser: '格挡充能',
  vanguard: '前邻受伤',
  ironcliffe: '巨型援护',
  seeker: '二位协同',
  stormkage: '补位狙击',
  phantom: '换位充能',
  chakri: '巨型横扫',
  darkspine: '阵亡成长',
  shadowdancer: '亡语追击',
  voice: '强化召唤',
  dryad: '延迟蓄力',
  wolfraven: '召唤物阵亡',
  sworn: '护甲',
  golem: '碎盾',
  needler: '破甲',
  warlock: '重伤',
  icegolem: '稳固格挡',
  akrane: '顺劈',
};
function cardFace(
  id: string,
  lvl: Lvl,
  stack?: string,
  guard?: number,
  unit?: RunUnit,
  wolfBonus?: { atk: number; hp: number },
) {
  const face = draftCard(v2Def(id), {
    level: lvl,
    stack,
    displayStats: stats(
      { id, lvl, guard, bonusAtk: unit?.bonusAtk, bonusHp: unit?.bonusHp },
      0,
      wolfBonus,
    ),
  });
  const d = CARDS[id];
  if (d?.v4 && d.lvlText) {
    const txtEl = face.querySelector('.card-text');
    if (txtEl) txtEl.textContent = d.lvlText(lvl);
  }
  const tag =
    unit?.paladinMark
      ? '传艺印记'
      : id === 'v4_devourer'
        ? '吞噬 0.5×'
        : id === 'v4_scribe'
          ? '移魂 0.4×'
          : brief[id];
  if (tag) face.querySelector('.card-keywords')?.replaceChildren(kwTag(tag, '', '', true));
  return face;
}
const action = (text: string, onclick: () => void, disabled = false, primary = false) =>
  h('button', { class: 'btn ' + (primary ? 'primary' : 'secondary'), type: 'button', disabled, onclick }, text);
const info = (title: string, ...lines: string[]) =>
  h(
    'div',
    { class: 'tip-unit expedition-tip', style: '--fc:#ffda88' },
    h('div', { class: 'tip-head' }, h('div', { class: 'tip-name' }, title)),
    lines.filter(Boolean).map((t) => h('div', { class: 'tip-text' }, t)),
  );
const relayRule =
  '开战效果结清后，首位二星以上、身后紧邻队员的领队锁定搭档。领队首次消耗格挡或阵亡时，搭档若能行动，立即追击敌方队首。';
const pair = (id: string, team: string[]) =>
  [...links, ...v4Links].find(
    (l) =>
      (l.sources.includes(id) && l.payoffs.some((p) => team.includes(p))) ||
      (l.payoffs.includes(id) && l.sources.some((p) => team.includes(p))),
  );

export function expeditionPrep(
  fx: FX,
  c: Campaign,
  onChange: (tip: string | undefined, support: boolean) => void,
  onLaunch: (supply: boolean) => void,
  onLeaveTavern: () => void,
  onTitle: () => void,
  lastTip?: string,
  plannedSupply = false,
) {
  const r = c.run,
    node = currentNode(r)!,
    hero = heroes[c.hero];
  const board = new Board(),
    hud = h('div', { class: 'hud' }),
    tray = h('div', { class: 'tray paid-shelf' }),
    hand = h('div', { class: 'hand-strip', 'aria-label': '手牌' }),
    actions = h('div', { class: 'prep-actions' }),
    intel = h('div', { class: 'ep-intel' }),
    notice = h('div', { class: 'ep-notice', role: 'status' }),
    el = h('div', { class: 'screen game ep-prep' }, board.el, hud, intel, hand, tray, actions, notice);
  el.style.setProperty(
    '--scene-ground-offset',
    `${((SCENE_LAYOUT.standY - SCENE_LAYOUT.height / 2) * STAGE_W) / SCENE_LAYOUT.width}px`,
  );
  const scene = mountScene(el, pickScene({ act: r.act, turn: r.battlesDone + 1, boss: node.bossId }));
  setMusicRun('pdqs', r.act);
  const originalLine = () => r.team.map((u) => [u.uid, u.lvl].join('-')).join(',');
  const lostFormation = originalLine();
  let supply = plannedSupply && r.regroup > 0 && !r.tavernMode,
    timer = 0,
    cancelDrag: (() => void) | undefined;
  const cap = maxTeamSlots(r);
  const x = (i: number) => (cap > 5 ? 540 - i * 94 : slotX(0, i));
  if (cap > 5) {
    const last = board.slotEl(0, 4),
      extra = last.cloneNode(true) as HTMLElement;
    extra.dataset.slot = '5';
    extra.querySelector('b')!.textContent = '6';
    last.after(extra);
    board.slots[0].push(extra);
    board.slots[0].forEach((s, i) => (s.style.left = x(i) + 'px'));
  }
  function message(text: string) {
    notice.textContent = text;
    window.clearTimeout(timer);
    timer = window.setTimeout(() => (notice.textContent = ''), 2000);
  }
  function changed(text = '', uid?: number) {
    hideTip();
    if (lostFormation !== originalLine()) lastTip = undefined;
    onChange(lastTip, supply);
    render();
    if (text) message(text);
    const i = r.team.findIndex((u) => u.uid === uid);
    if (i >= 0 && !matchMedia('(prefers-reduced-motion: reduce)').matches) {
      fx.burst(x(i), toStage(0, board.el.getBoundingClientRect().top).y + UNIT_Y - 45, '#ffdc7c', { n: 14, up: 55 });
      board.view('o' + uid)?.pulse();
    }
  }
  function pop(src: HTMLElement, tip: HTMLElement) {
    sfx.click();
    const b = src.getBoundingClientRect(),
      p = toStage(b.left + b.width / 2, b.bottom);
    showTip(tip, p.x, p.y + 6, 'below', p.y, null, src);
  }
  function dock(src: HTMLElement, tip: HTMLElement, ...buttons: HTMLElement[]) {
    sfx.click();
    if (buttons.length) tip.append(h('div', { class: 'shelf-acts ep-acts' }, buttons));
    showDockTip(tip, toStage(0, tray.getBoundingClientRect().top).y - 8, src);
  }
  function promote(uid: number, via: number | 'xp') {
    const target = r.team.find((u) => u.uid === uid);
    if (!target) return;
    const old = target.lvl;
    if (!grow(c, uid, via)) {
      message('本次无法训练或合入');
      return;
    }
    const up = target.lvl > old;
    if (up) sfx.reward();
    else sfx.buff();
    changed(`${name(target.id)} · ${up ? '升至 ' + target.lvl + ' 星' : xpLabel(target)}`, uid);
  }
  function sell(uid: number) {
    if (r.team.length === 1 && r.team[0].uid === uid) return message('队列至少保留一人');
    const target = findUnit(r, uid)?.unit;
    const gain = target?.id === 'v4_artificer' ? target.lvl * 2 : 1;
    const error = sellUnit(r, uid);
    if (error) return message(error);
    claimPendingRewards(c);
    sfx.place();
    changed(`出售 · +${gain} 金`);
  }
  function bench(uid: number) {
    if (r.team.length === 1) return message('队列至少保留一人');
    const error = benchFromTeam(r, uid);
    if (error) return message(error);
    sfx.place();
    changed('已移入手牌');
  }
  function deploy(uid: number, index = r.team.length) {
    const from = r.hand.find((u) => u.uid === uid);
    if (!from) return;
    const target = r.team[index];
    if (target && target.id === from.id && target.lvl < 3 && from.lvl === 1) return promote(target.uid, uid);
    if (target) {
      if (!canAddToTeam({ ...r, team: r.team.filter((u) => u !== target) }, from.id))
        return message('空间不足，巨型最多上阵一名');
      if (
        c.edition === 36 &&
        CARDS[from.id]?.obstacle &&
        !r.team.some((u) => u !== target && !CARDS[u.id]?.obstacle)
      )
        return message('队列至少保留 1 名非障碍作战单位');
      r.hand[r.hand.indexOf(from)] = target;
      r.team[index] = from;
    } else {
      if (!canAddToTeam(r, from.id)) return message('拖至场上队员可交换位置');
      const error = deployFromHand(r, uid);
      if (error) return message(error);
    }
    sfx.swap();
    changed(target ? '已交换位置' : '已上阵', uid);
  }
  function move(uid: number, index: number) {
    const i = r.team.findIndex((u) => u.uid === uid);
    if (moveTeamUnit(r, i, Math.min(index, r.team.length - 1))) {
      sfx.swap();
      changed('', uid);
    }
  }
  const mergeTarget = (id: string) => r.team.find((u) => u.id === id && u.lvl < 3);
  const offerLevel = (i: number): Lvl =>
    coreOffer(c, i) || (i === c.invitationSlot && r.shop[i].id === c.invitedId && veteran(c, c.invitedId)) ? 2 : 1;
  function buy(i: number, where: 'auto' | 'hand' | 'team', index?: number, retire?: number) {
    const o = r.shop[i],
      uid = r.nextUid,
      target = index === undefined ? mergeTarget(o.id) : r.team[index];
    if (r.gold < o.price) return message('金币不足');
    if (where === 'hand' && r.hand.length >= maxHandSize(r)) return message('手牌已满');
    const merge = where !== 'hand' && target?.id === o.id && target.lvl < 3;
    if (where === 'team' && !retire && !merge && !canAddToTeam(r, o.id)) return message('空间不足，拖到队员身上可接替');
    // 满员时 acquire 直接合入首名同伴，保护玩家明确选中的目标。
    if (merge && !canAddToTeam(r, o.id) && r.hand.length >= maxHandSize(r) && mergeTarget(o.id) !== target)
      return message('请先腾出一个手牌位');
    if (!acquire(c, i, retire === undefined ? [] : [retire])) return message('队列或手牌空间不足');
    const recruit = findUnit(r, uid);
    if (recruit && merge) return promote(target!.uid, uid);
    if (recruit?.where === 'team' && where === 'hand') benchFromTeam(r, uid);
    if (recruit?.where === 'hand' && where === 'team') deployFromHand(r, uid);
    if (index !== undefined && where === 'team')
      moveTeamUnit(
        r,
        r.team.findIndex((u) => u.uid === uid),
        Math.min(index, r.team.length - 1),
      );
    sfx.place();
    changed(
      `${name(o.id)} · ${!recruit ? '已合入' : findUnit(r, uid)?.where === 'hand' ? '加入手牌' : '已上阵'}`,
      recruit ? uid : target?.uid,
    );
  }

  const shopRoute = (id: string) => {
    if (!c.edition) return;
    const owned = [...r.team, ...r.hand].map((u) => u.id);
    const mature = completesPath(id, owned);
    if (mature) return { name: mature.name, play: shopPlan(mature, c.edition) };
    if ((c.edition ?? 26) >= 29 && !owned.includes(id)) {
      const mix =
        (c.edition ?? 26) >= 31
          ? mixFor(
              id,
              r.team.map((u) => u.id),
              c.edition,
            )
          : undefined;
      if (mix)
        return {
          name: '混搭 · ' + mix.name,
          play: r.relics.includes('r_compass') && mix.hire === 'ninemoons' ? compassAdvice(mix) : mix.play,
        };
      const next = followUp(
        id,
        r.team.map((u) => u.id),
      );
      return starter(id, owned) ?? (next ? { name: '进阶', play: next.play } : undefined);
    }
  };

  function unitInfo(id: string, lvl: Lvl, unit?: RunUnit, enemy?: UnitSpec) {
    const d = CARDS[id],
      s = enemy
        ? stats(enemy, 1, c.wolfBonus)
        : stats(
            { id, lvl, guard: unit?.guard, bonusAtk: unit?.bonusAtk, bonusHp: unit?.bonusHp },
            0,
            c.wolfBonus,
          );
    const edition = enemy && (c.edition ?? 26) >= 30 && !d.v4 ? 29 : (c.edition ?? 26);
    const third = thirdStar(id, edition);
    const route = !enemy && !unit ? shopRoute(id) : undefined;
    const openingTip =
      (c.edition ?? 26) >= 29 && unit && !enemy
        ? starter(
            id,
            r.team.filter((x) => x.uid !== unit.uid).map((x) => x.id),
          )
        : undefined;
    const combo = enemy
      ? null
      : pair(
          id,
          r.team.filter((u) => u.uid !== unit?.uid).map((u) => u.id),
        );
    const wolfNote =
      c.edition === 36 && ['v4_snowchaser', 'v4_voice', 'v4_fenrir', 'v4_locke'].includes(id)
        ? `当前【霜狼】面板：${2 + (c.wolfBonus?.atk ?? 0)}/${1 + (c.wolfBonus?.hp ?? 0)}`
        : '';
    const permNote =
      unit && (unit.bonusAtk || unit.bonusHp || unit.paladinMark || unit.paladinBlock)
        ? [
            unit.bonusAtk || unit.bonusHp ? `后天常驻加成 +${unit.bonusAtk ?? 0}/+${unit.bonusHp ?? 0}` : '',
            unit.paladinMark ? '【传艺印记】每场首次耗挡传给后邻 1 层格挡' : '',
            unit.paladinBlock ? '【魔盒祝福】开战获得 1 层格挡' : '',
            unit.id === 'v4_zyx' ? `替补孵化进度 ${unit.caravanFights ?? 0}/3` : '',
          ]
            .filter(Boolean)
            .join(' · ')
        : unit?.id === 'v4_zyx'
          ? `替补孵化进度 ${unit.caravanFights ?? 0}/3`
          : '';
    return info(
      `${d.name} · ${unit ? xpLabel(unit) : lvl + '★'}` +
        ((unit?.id === 'squire' && (c.edition ?? 26) >= 31) || (unit?.id === 'beetle' && (c.edition ?? 26) >= 33)
          ? ' · 历练 ' + (unit.guard ?? 0) + '/2'
          : ''),
      [`攻击 ${s.atk}  生命 ${s.hp}`, s.armor ? '护甲 ' + s.armor : '', s.size > 1 ? '占 ' + s.size + ' 格' : '']
        .filter(Boolean)
        .join(' · '),
      enemy && c.edition !== undefined && defense(id) ? defense(id) : expeditionText(id, edition, lvl),
      permNote,
      wolfNote,
      !enemy && c.edition === 35 && c.drill && specialist(c, c.drill.id) === id
        ? '专长 · ' + signature(c, c.drill.id)
        : '',
      third && third !== '—' && lvl < 3 ? '三星 · ' + third : '',
      (c.edition ?? 26) >= 30 && c.edition !== 36 && d.tier === 1 && !enemy
        ? '带队 · 第二幕起，三星开战给后邻队员 +1 攻、+2 血。'
        : '',
      route
        ? route.name + ' · ' + route.play
        : openingTip
          ? openingTip.name + ' · ' + openingTip.play
          : combo
            ? combo.name + ' · ' + combo.why
            : '',
    );
  }
  function rehearse(slot: number, benchUid?: number) {
    hideTip();
    showTryout(el, c, slot, supply, (uid) => changed('新援已上阵', uid), benchUid);
  }
  function inspect(src: HTMLElement, p: Pick) {
    const buttons: HTMLElement[] = [];
    if ('offer' in p) {
      const i = p.offer,
        offer = r.shop[i],
        same = mergeTarget(p.id),
        poor = r.gold < offer.price;
      const label = same
        ? '合入'
        : canAddToTeam(r, p.id) && !r.hand.some((u) => u.id === p.id && u.lvl < 3)
          ? '招募上阵'
          : '购买';
      const tip = unitInfo(p.id, offerLevel(i));
      if (same)
        tip.append(
          h(
            'div',
            { class: 'tip-text' },
            `合入 · ${xpLabel(same)} → ${same.xp === same.lvl ? same.lvl + 1 + ' 星' : '+1 经验'}`,
          ),
        );
      buttons.push(
        action(label + ' · ' + offer.price + '金', () => buy(i, 'auto'), poor, true),
        action('买入手牌', () => buy(i, 'hand'), poor || r.hand.length >= maxHandSize(r)),
      );
      if (trialChoices(c, i).length) buttons.push(action('试阵', () => rehearse(i), poor));
      // V4 噬魂魔仆 / 移魂侍僧支持货架直接施放（含 9/9 满员直放并自动退 1 金）
      if (c.edition === 36 && p.id === 'v4_devourer') {
        const donors = r.team.filter((t) => !CARDS[t.id].obstacle && devourReceivers(c, t.uid).length > 0);
        buttons.push(
          action(
            `货架直放吞噬 · 净${Math.max(0, offer.price - 1)}金`,
            () => {
              dock(
                src,
                info('选择被吞噬队员', '销毁所选队员，将其 100% 攻血随机赋予另一名有效友军，魔仆自动退役退 1 金。'),
                ...donors.map((dUnit) =>
                  action(`${name(dUnit.id)} (${xpLabel(dUnit)})`, () => {
                    const res = castDevourFromShop(c, i, dUnit.uid);
                    if (!res.ok) return message(res.msg);
                    sfx.reward();
                    changed(res.msg, res.targetUid);
                  }),
                ),
              );
            },
            poor || c.pending !== undefined || !donors.length,
          ),
        );
      }
      if (c.edition === 36 && p.id === 'v4_scribe') {
        const allValid = [...r.team, ...r.hand].filter(
          (t) => !CARDS[t.id].obstacle && !['v4_egg', 'v4_devourer', 'v4_scribe'].includes(t.id),
        );
        const donors = allValid.filter(
          (t) => (t.bonusAtk ?? 0) > 0 || (t.bonusHp ?? 0) > 0 || t.paladinMark || c.gluttonBoxReady,
        );
        buttons.push(
          action(
            `货架直放移魂 · 净${Math.max(0, offer.price - 1)}金`,
            () => {
              dock(
                src,
                info('选择移魂老兵（供体）', '保留老兵原星级白板，将其全部后天常驻加成与传艺转给下一名指定队员。'),
                ...donors.map((dUnit) =>
                  action(`${name(dUnit.id)} (+${dUnit.bonusAtk ?? 0}/+${dUnit.bonusHp ?? 0})`, () => {
                    const recvs = allValid.filter((rv) => rv.uid !== dUnit.uid);
                    dock(
                      src,
                      info('选择接收新核', `将 ${name(dUnit.id)} 的常驻培养定向转入所选队员，侍僧自动退役退 1 金。`),
                      ...recvs.map((rv) =>
                        action(name(rv.id) + ' ' + xpLabel(rv), () => {
                          const res = castSoulTransferFromShop(c, i, dUnit.uid, rv.uid);
                          if (!res.ok) return message(res.msg);
                          sfx.reward();
                          changed(res.msg, res.targetUid);
                        }),
                      ),
                    );
                  }),
                ),
              );
            },
            poor || c.pending !== undefined || !donors.length || allValid.length < 2,
          ),
        );
      }
      return dock(src, tip, ...buttons);
    }
    const f = findUnit(r, p.uid);
    if (!f) return;
    const { unit: u, idx } = f,
      tip = unitInfo(p.id, u.lvl, u);
    if (f.where === 'team') {
      if (c.edition === 36 && u.id === 'v4_devourer') {
        const chk = canCastDevour(c, u.uid);
        if (!chk.ok && chk.reason) tip.append(h('div', { class: 'tip-text' }, '吞噬条件：' + chk.reason));
        buttons.push(
          action(
            chk.ok && chk.victim ? `【吞噬】${name(chk.victim.id)}（退1金）` : '【吞噬】前邻',
            () => {
              const res = castDevour(c, u.uid);
              if (!res.ok) return message(res.msg);
              sfx.reward();
              changed(res.msg, res.targetUid);
            },
            !chk.ok,
            chk.ok,
          ),
        );
      }
      if (c.edition === 36 && u.id === 'v4_scribe') {
        const chk = canCastSoulTransfer(c, u.uid);
        if (!chk.ok && chk.reason) tip.append(h('div', { class: 'tip-text' }, '移魂条件：' + chk.reason));
        buttons.push(
          action(
            chk.ok && chk.donor && chk.receiver
              ? `【移魂】${name(chk.donor.id)}→${name(chk.receiver.id)}（退1金）`
              : '【移魂】前邻→后邻',
            () => {
              const res = castSoulTransfer(c, u.uid);
              if (!res.ok) return message(res.msg);
              sfx.reward();
              changed(res.msg, res.targetUid);
            },
            !chk.ok,
            chk.ok,
          ),
        );
      }
      if (u.lvl < 3) {
        const trained = !canTrain(c, u);
        const next = stats(
          { id: p.id, lvl: (u.lvl + 1) as Lvl, guard: u.guard, bonusAtk: u.bonusAtk, bonusHp: u.bonusHp },
          0,
          c.wolfBonus,
        );
        tip.append(
          h(
            'div',
            { class: 'tip-text' },
            `升至 ${u.lvl + 1} 星 · 攻击 ${next.atk}  生命 ${next.hp}${r.act !== c.inviteAct ? ' · 本幕首次升星可引荐' : ''}`,
          ),
        );
        const leads = previewInvitation(c, u.uid);
        if (leads.length) tip.append(h('div', { class: 'tip-text' }, '升星可引荐 · ' + leads.map(name).join(' / ')));
        buttons.push(
          action(
            trained ? '本次已训练' : u.xp === u.lvl ? '升星 · 1经验' : '训练 · 1经验',
            () => promote(u.uid, 'xp'),
            trained || !r.xp,
            true,
          ),
        );
        const mate = r.hand.find((v) => v.id === u.id && v.lvl === 1);
        if (mate) buttons.push(action('合入手牌', () => promote(u.uid, mate.uid)));
      }
      const plan = pairOrder(c, u.uid, supply);
      if (plan)
        buttons.push(
          action(plan.label, () => {
            r.team = plan.team;
            changed(plan.label, u.uid);
          }),
        );
      buttons.push(
        action('前移', () => move(u.uid, idx - 1), idx === 0),
        action('后移', () => move(u.uid, idx + 1), idx === r.team.length - 1),
        action('回手', () => bench(u.uid), r.team.length === 1 || r.hand.length >= maxHandSize(r)),
      );
    } else {
      if (c.edition === 36 && u.id === 'v4_devourer') {
        const donors = r.team.filter((t) => !CARDS[t.id].obstacle && devourReceivers(c, t.uid, u.uid).length > 0);
        buttons.push(
          action(
            '【施放吞噬】（退1金）',
            () => {
              dock(
                src,
                info('选择被吞噬队员', '销毁所选场上队员，将其 100% 攻血随机赋予另一名有效友军，魔仆退役退 1 金。'),
                ...donors.map((dUnit) =>
                  action(`${name(dUnit.id)} (${xpLabel(dUnit)})`, () => {
                    const res = castDevourFromHand(c, u.uid, dUnit.uid);
                    if (!res.ok) return message(res.msg);
                    sfx.reward();
                    changed(res.msg, res.targetUid);
                  }),
                ),
              );
            },
            c.pending !== undefined || !donors.length,
            donors.length > 0,
          ),
        );
      }
      if (c.edition === 36 && u.id === 'v4_scribe') {
        const allValid = [...r.team, ...r.hand].filter(
          (t) => t.uid !== u.uid && !CARDS[t.id].obstacle && !['v4_egg', 'v4_devourer', 'v4_scribe'].includes(t.id),
        );
        const donors = allValid.filter(
          (t) => (t.bonusAtk ?? 0) > 0 || (t.bonusHp ?? 0) > 0 || t.paladinMark || c.gluttonBoxReady,
        );
        buttons.push(
          action(
            '【施放移魂】（退1金）',
            () => {
              dock(
                src,
                info('选择移魂老兵（供体）', '保留老兵原星级白板，将其全部后天常驻加成与传艺转给下一名指定队员。'),
                ...donors.map((dUnit) =>
                  action(`${name(dUnit.id)} (+${dUnit.bonusAtk ?? 0}/+${dUnit.bonusHp ?? 0})`, () => {
                    const recvs = allValid.filter((rv) => rv.uid !== dUnit.uid);
                    dock(
                      src,
                      info('选择接收新核', `将 ${name(dUnit.id)} 的常驻培养定向转入所选队员，侍僧退役退 1 金。`),
                      ...recvs.map((rv) =>
                        action(name(rv.id) + ' ' + xpLabel(rv), () => {
                          const res = castSoulTransferFromHand(c, u.uid, dUnit.uid, rv.uid);
                          if (!res.ok) return message(res.msg);
                          sfx.reward();
                          changed(res.msg, res.targetUid);
                        }),
                      ),
                    );
                  }),
                ),
              );
            },
            c.pending !== undefined || !donors.length || allValid.length < 2,
            donors.length > 0 && allValid.length >= 2,
          ),
        );
      }
      const same = mergeTarget(p.id);
      if (same && u.lvl === 1) buttons.push(action('同名合入', () => promote(same.uid, u.uid), false, true));
      if (canAddToTeam(r, p.id)) buttons.push(action('上阵', () => deploy(u.uid), false, !same));
      else
        buttons.push(
          action('选择替换', () => {
            const options = r.team.map((target, i) =>
              action(
                `${i + 1} · ${name(target.id)}`,
                () => deploy(p.uid, i),
                (target.id === p.id && u.lvl === 1 && target.lvl < 3) ||
                  !canAddToTeam({ ...r, team: r.team.filter((v) => v !== target) }, u.id),
              ),
            );
            dock(src, info('替换上阵', '换下的队员将回到手牌。'), ...options);
          }),
        );
    }
    const sellReward = u.id === 'v4_artificer' ? u.lvl * 2 : 1;
    buttons.push(action(`出售 +${sellReward}金`, () => sell(u.uid), f.where === 'team' && r.team.length === 1));
    dock(src, tip, ...buttons);
  }
  function drop(src: HTMLElement, p: Pick, index: number) {
    const target = r.team[index];
    if ('offer' in p) {
      if (target && !(p.id === target.id && target.lvl < 3)) {
        if (canAddToTeam(r, p.id)) return buy(p.offer, 'team', index);
        if (!canAddToTeam({ ...r, team: r.team.filter((u) => u !== target) }, p.id)) {
          if (r.gold >= r.shop[p.offer].price && trialChoices(c, p.offer).some((pair) => pair.includes(target.uid)))
            return rehearse(p.offer, target.uid);
          return message('巨型占两格，队内限一名 · 请先调整队伍或手牌');
        }
        return dock(
          src,
          info(
            '接替 ' + name(target.id),
            `出售 ${xpLabel(target)} ${name(target.id)}，收回 1 金。${name(p.id)} 将在此处上阵。`,
            target.guard
              ? '将失去' + (target.id === 'beetle' ? '甲虫' : '侍从') + '历练 +' + target.guard + '/+' + target.guard
              : '',
            (c.edition ?? 26) >= 31
              ? exchangeNote(
                  r.team.map((x) => x.id),
                  r.team.indexOf(target),
                  p.id,
                  r.relics.includes('r_compass'),
                  c.edition,
                )
              : '',
          ),
          action('取消', hideTip),
          ...(trialChoices(c, p.offer).some((x) => x.includes(target.uid))
            ? [action('试阵并留人', () => rehearse(p.offer, target.uid), r.gold < r.shop[p.offer].price)]
            : []),
          action('确认接替', () => buy(p.offer, 'team', index, target.uid), false, true),
        );
      }
      return buy(p.offer, 'team', index);
    }
    const from = findUnit(r, p.uid);
    if (!from) return;
    if (from.where === 'hand') return deploy(p.uid, index);
    if (target && target.uid !== p.uid && target.id === p.id && target.lvl < 3 && from.unit.lvl === 1)
      return promote(target.uid, p.uid);
    move(p.uid, index);
  }
  function interactive(src: HTMLElement, p: Pick) {
    src.setAttribute('role', 'button');
    src.tabIndex = 0;
    let moved = false;
    src.addEventListener('click', () => {
      if (!moved) inspect(src, p);
      moved = false;
    });
    src.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' || e.key === ' ') {
        e.preventDefault();
        inspect(src, p);
      }
    });
    src.addEventListener('pointerdown', (e) => {
      if (!e.isPrimary || e.button !== 0 || cancelDrag) return;
      hideTip();
      moved = false;
      let ghost: HTMLElement | undefined, sale: HTMLElement | undefined, zone: HTMLElement | undefined;
      const start = toStage(e.clientX, e.clientY),
        top = toStage(0, tray.getBoundingClientRect().top).y;
      const handTop = toStage(0, hand.getBoundingClientRect().top).y - 8;
      const baseline = toStage(0, board.el.getBoundingClientRect().top).y + UNIT_Y;
      const findSlot = (a: number, b: number) =>
        b < baseline - 148 || b > top + 5
          ? -1
          : board.slots[0].findIndex((_, i) => Math.abs(a - x(i)) <= (cap > 5 ? 47 : 55));
      const inHand = (a: number, b: number) => a >= 245 && a <= 1035 && b >= handTop;
      const inSale = (a: number, b: number) => a > 1040 && b >= top && b <= top + 160;
      function track(ev: PointerEvent) {
        if (ev.pointerId !== e.pointerId) return;
        const { x: a, y: b } = toStage(ev.clientX, ev.clientY);
        if (!ghost) {
          if (Math.hypot(a - start.x, b - start.y) < 6) return;
          moved = true;
          ghost = h('div', { class: 'drag-ghost', html: unitSvg(v2Def(p.id)) });
          el.append(ghost);
          src.classList.add('lifted');
          sfx.pick();
          board.el.classList.add('dropping');
          if ('uid' in p) {
            sale = h(
              'div',
              { class: 'sell-zone sell-right', style: `left:1048px;top:${top + 12}px;width:216px;height:136px` },
              h('b', null, '拖到这里出售'),
              h('span', null, '+1 金'),
            );
            el.append(sale);
          }
          if ('offer' in p || findUnit(r, p.uid)?.where === 'team') {
            zone = h(
              'div',
              { class: 'buy-zone', style: `left:250px;top:${handTop}px;width:780px;bottom:6px` },
              h('b', null, '移入手牌'),
            );
            el.append(zone);
          }
          board.slots[0].forEach((s, i) => {
            const t = r.team[i];
            s.dataset.drop = !t
              ? 'place'
              : t.id === p.id &&
                  t.lvl < 3 &&
                  ('offer' in p || findUnit(r, p.uid)?.unit.lvl === 1) &&
                  !('uid' in p && p.uid === t.uid)
                ? 'merge'
                : 'offer' in p && !canAddToTeam(r, p.id)
                  ? 'takeover'
                  : 'swap';
          });
        }
        ghost.style.transform = `translate(${a}px,${b}px) translate(-50%,-60%)`;
        board.slots[0].forEach((s, i) => s.classList.toggle('drop-hover', findSlot(a, b) === i));
        sale?.classList.toggle('hot', inSale(a, b));
        zone?.classList.toggle('hot', inHand(a, b));
      }
      function finish(ev: PointerEvent) {
        if (ev.pointerId !== e.pointerId) return;
        const { x: a, y: b } = toStage(ev.clientX, ev.clientY);
        cleanup();
        if (!moved || ev.type === 'pointercancel') return;
        const index = findSlot(a, b);
        if (index >= 0) return drop(src, p, index);
        if (sale && inSale(a, b) && 'uid' in p) return sell(p.uid);
        if (zone && inHand(a, b)) return 'offer' in p ? buy(p.offer, 'hand') : bench(p.uid);
      }
      function cleanup() {
        src.classList.remove('lifted');
        ghost?.remove();
        sale?.remove();
        zone?.remove();
        board.el.classList.remove('dropping');
        for (const s of board.slots[0]) {
          delete s.dataset.drop;
          s.classList.remove('drop-hover');
        }
        window.removeEventListener('pointermove', track);
        window.removeEventListener('pointerup', finish);
        window.removeEventListener('pointercancel', finish);
        window.removeEventListener('blur', cleanup);
        cancelDrag = undefined;
      }
      cancelDrag = cleanup;
      window.addEventListener('pointermove', track);
      window.addEventListener('pointerup', finish);
      window.addEventListener('pointercancel', finish);
      window.addEventListener('blur', cleanup);
    });
  }

  function paintBoard() {
    board.clearUnits();
    board.setCenter(r.tavernMode ? '休' : 'VS');
    const teamIds = r.team.map((u) => u.id);
    // 开战技、放逐和词缀会改变接力搭档。只在副本预演，保留原局随机序列与支援次数。
    const copy = structuredClone(c);
    delete copy.pending;
    let l: ReturnType<typeof launch> | null = null;
    let g: ReturnType<typeof battle> | null = null;
    if (!r.tavernMode && r.team.length) {
      try {
        l = launch(copy, supply);
        g = battle(copy, l);
      } catch {
        l = null;
        g = null;
      }
    }
    const relay = g?.s.relay;
    const benched = l?.benched?.map(name) ?? [];
    const lead = relay ? g!.s.units[relay.lead] : undefined,
      rear = relay ? g!.s.units[relay.follower] : undefined;
    const relayTitle = lead && rear ? `${name(lead.id)} → ${name(rear.id)}` : '二星领队 · 后位接力';
    const first = g && !g.s.forks && [0, 1, 2].map((offset) => ({ offset, t: forecast(g, offset) })).find((x) => x.t);
    const threat =
      first && first.t
        ? `第 ${first.offset + 1} 轮 · ${first.t.name} → ${{ front: '队首', second: '第二位', tail: '队尾', two: '前两位', self: '自身' }[first.t.aim]}`
        : '';
    const affixes = node.affixes?.map((a) => AFFIXES[a]) ?? [];
    const pattern =
      (c.edition ?? 26) >= 29 && g && node.kind !== 'boss' ? threatHint(node.enemy?.map((u) => u.id) ?? []) : '';
    const danger = g && firstThreat(g);
    const turn = danger
      ? `等候 · 第${danger.round}轮${danger.move.name} → ${danger.target}`
      : g?.s.forks && g.cycle?.some(Boolean)
        ? '等候 · 前两轮无敌招'
        : threat;
    const hint = benched.length
      ? '本场休战 · ' + benched.join('、')
      : affixes.map((a) => a.name).join(' · ') || turn || pattern || node.enemyHint || '查看敌情';
    const enemyLabel = r.tavernMode ? '酒馆 · 招募减 1 金' : node.enemyName || '本场敌情';
    const enemyTip = () =>
      r.tavernMode
        ? info('酒馆', '本次招募减 1 金。离开后回到地图。')
        : info(
            enemyLabel,
            node.enemyHint ?? '',
            danger?.text || turn,
            ...affixes.map(
              (a) => a.name + ' · ' + (a.id === 'haster' && node.kind !== 'boss' ? '首个空闲回合追加一招' : a.text),
            ),
            benched.length ? hint : '',
          );
    const enemy = h(
      'button',
      { class: 'ep-enemy' },
      h('b', null, enemyLabel),
      h('span', null, r.tavernMode ? '本次购物享受折扣' : hint),
    );
    enemy.onclick = () => pop(enemy, enemyTip());
    const menu = h('button', { class: 'icon-btn hud-menu', 'aria-label': '菜单' }, hudIcon('menu'));
    menu.onclick = () =>
      dock(
        menu,
        info('远征菜单', '进度已自动保存。'),
        action('继续', hideTip),
        action('流派图鉴', () => {
          hideTip();
          const ov = expeditionCodex(
            () => ov.remove(),
            false,
            [...teamIds, ...r.hand.map((u) => u.id)],
            c.edition ?? 26,
          );
          ov.classList.add('cx-ingame');
          el.append(ov);
        }),
        action('返回标题', onTitle),
      );
    const lives = h(
      'div',
      { class: 'hud-lives', 'aria-label': '生命 ' + r.lives },
      Array.from({ length: r.maxLives }, (_, i) =>
        h('span', { class: 'life' + (i < r.lives ? ' on' : '') }, icon('heart')),
      ),
    );
    const portrait = h(
      'button',
      { class: 'hud-hero', 'aria-label': hero.name },
      h('span', { class: 'hh-art', html: unitSvg(expeditionRoster[c.hero].art) }),
    );
    portrait.onclick = () =>
      pop(
        portrait,
        info(
          hero.name,
          hero.desc,
          (c.edition ?? 26) >= 35 ? region(c).name + ' · ' + regionRule(c) : '',
          expeditionRoster[c.hero].text,
          c.hero === 1 ? '保护后排时，桩后的队员额外获得 1 点护盾。' : '',
          g ? '本场号令 ×' + g.stock : '',
          ...r.branches.map((id) => perks[id]),
        ),
      );
    const relics = h(
      'div',
      { class: 'hud-relics' },
      [
        ...(c.trinkets ?? []).flatMap((tid) => {
          const td = TRINKETS[tid];
          if (!td) return [];
          const btn = h('button', { class: 'hud-relic', 'aria-label': td.name }, itemIcon(td.art, 'spell'));
          btn.onclick = () => pop(btn, info(`饰品 · ${td.name}`, td.text, td.hint));
          return [btn];
        }),
        ...r.relics.map((id) => {
          const d = relic(id, c.edition),
            btn = h('button', { class: 'hud-relic', 'aria-label': d.name }, itemIcon(d.art, 'spell'));
          btn.onclick = () => pop(btn, info(d.name, d.text));
          return btn;
        }),
      ],
    );
    if (c.edition === 36 && c.wolfBonus && (c.wolfBonus.atk > 0 || c.wolfBonus.hp > 0)) {
      const wb = c.wolfBonus;
      const chip = h(
        'button',
        { class: 'hud-relic ep-drill', 'aria-label': `霜狼 ${2 + wb.atk}/${1 + wb.hp}` },
        `霜狼 ${2 + wb.atk}/${1 + wb.hp}`,
      );
      chip.onclick = () =>
        pop(
          chip,
          info(
            `霜狼大军 · 当前 ${2 + wb.atk}/${1 + wb.hp}`,
            `本局已累积常驻加成 +${wb.atk}/+${wb.hp}（基础 2/1）。`,
            '即使出售风之声或芬里尔战主，全局霜狼常驻加成依然永久保留！',
          ),
        );
      relics.prepend(chip);
    }
    if (c.drill) {
      const { id, rank } = c.drill,
        d = drills[id],
        label = d.name + ' ' + rank + '/2';
      const chip = h('button', { class: 'hud-relic ep-drill', 'aria-label': '战法 · ' + label }, label);
      chip.onclick = () =>
        pop(
          chip,
          info(
            '战法 · ' + label,
            d.text,
            c.edition === 35
              ? '实战触发升级，重试除外。一级起，新站首格优先出售未拥有且酒馆已解锁的二星专长队员。'
              : (c.edition ?? 26) >= 34
                ? '实战触发后升级，最高二级。重试不升级。新站首格推荐搭档，刷新后恢复普通。'
                : drillRule,
            c.edition === 35 ? signature(c, id) : '',
            drillHint(c.drill!.id, c),
          ),
        );
      relics.prepend(chip);
    }
    const help = h('button', { class: 'icon-btn hud-help', 'aria-label': '整备说明' }, hudIcon('help'));
    help.onclick = () =>
      pop(
        help,
        c.edition === 36
          ? info(
              '整备说明',
              '拖动卡牌上阵或收入手牌；拖动队员调整顺序，拖到右下方出售。',
              '点队员消耗经验训练，每站每员限一次；同名一星可合入，每幕首次升星触发【升星引荐】。',
              '二、三幕入口四选一大小饰品，且每幕各有一次【授勋】；【噬魂魔仆 / 移魂侍僧】可在场上、手牌或货架直接施放并自动退 1 金。',
            )
          : info(
              '整备',
              '拖动卡牌上阵或收入手牌。拖动队员调整顺序，拖到右下方出售。',
              '点队员消耗经验训练，每次整备限一次。同名一星可合入，升星后攻血提高。',
              relayRule,
            ),
      );
    hud.replaceChildren(
      h('div', { class: 'hud-left' }, portrait, lives, relics),
      h(
        'div',
        { class: 'hud-center' },
        h('div', { class: 'hud-wins' }, h('span', null, '第'), h('b', null, r.layer + 1), '层'),
        h('span', { class: 'hud-act' }, `第${'一二三'[r.act]}幕`),
      ),
      h('div', { class: 'hud-right' }, enemy, help, menu),
    );
    const relayButton =
      c.edition === 36
        ? c.pendingRewards?.length
          ? h(
              'button',
              {
                class: 'ep-relay ep-ready',
                onclick: () => {
                  const n = claimPendingRewards(c);
                  if (!n) return message('请先腾出队列或手牌空位再领取');
                  sfx.reward();
                  changed(`已领取 ${n} 名暂存新援`);
                },
              },
              h('b', null, `暂存新援 ×${c.pendingRewards.length}`),
              h('span', null, c.pendingRewards.map((x) => name(x.id)).join('、')),
            )
          : h(
              'button',
              {
                class: 'ep-relay',
                onclick: () => pop(relayButton, info(region(c).name, regionRule(c))),
              },
              h('b', null, region(c).name),
              h('span', null, region(c).rule.split('；')[0]),
            )
        : h(
            'button',
            { class: 'ep-relay' },
            h('b', null, lead ? '接力就绪' : '接力'),
            h('span', null, relayTitle),
          );
    if (c.edition !== 36) {
      const combo = lead && rear ? pair(lead.id, [rear.id]) : pair(teamIds[0], teamIds.slice(1));
      relayButton.onclick = () =>
        pop(relayButton, info(relayTitle, relayRule, combo ? combo.name + ' · ' + combo.why : ''));
    }
    const effCap = !r.tavernMode && node.affixes?.includes('suppressor') ? Math.max(1, cap - 1) : cap;
    const promotable = r.team.filter((u) => u.xp === u.lvl && canTrain(c, u) && r.xp > 0);
    const training = h(
      'button',
      { class: 'ep-training' + (promotable.length ? ' ep-ready' : '') },
      h('b', null, '经验 ' + r.xp),
      h('span', null, `队列 ${teamSlotsUsed(r)}/${effCap}${effCap < cap ? '压' : ''}`),
    );
    training.onclick = () =>
      dock(
        training,
        info(
          '选择队员训练',
          '消耗 1 经验，每人每次整备可训练一次。',
          c.inviteAct === r.act ? '本幕已引荐。' : '本幕首次升星可引荐新伙伴。',
          (c.edition ?? 26) >= 29 && r.act === 0 && c.inviteAct !== r.act
            ? '首幕引荐的一阶伙伴若未拥有，以二星入队。'
            : '',
          (c.edition ?? 26) >= 32 && r.act === 1 && c.inviteAct !== r.act ? '三阶混搭新人选中后将以二星上架。' : '',
          ...promotable.flatMap((u) => {
            const leads = previewInvitation(c, u.uid);
            return leads.length ? [name(u.id) + ' → ' + leads.map(name).join(' / ')] : [];
          }),
        ),
        ...r.team.map((u) =>
          action(
            `${name(u.id)} ${promotable.includes(u) ? '升至' + (u.lvl + 1) + '星' : xpLabel(u)}`,
            () => promote(u.uid, 'xp'),
            !r.xp || !canTrain(c, u),
            promotable.includes(u),
          ),
        ),
      );
    if ((c.edition ?? 26) >= 30 && r.act > 0) {
      const spent = c.honorAct === r.act,
        ready = honorCandidates(c).length > 0;
      const medal = h(
        'button',
        { class: 'ep-training eh-open' + (ready ? ' ep-ready' : ''), disabled: spent },
        h('b', null, spent ? '已授勋' : '授勋'),
        h('span', null, spent ? '本幕已用' : ready ? '留用 / 接班' : '需低阶二星'),
      );
      medal.onclick = () => {
        if (!ready) {
          pop(
            medal,
            info(
              '授勋',
              '第二、三幕各一次。先让一、二阶队员升到二星并上阵。',
              '花 3 金升三星，或按货架价让新队员二星接班。',
            ),
          );
          return;
        }
        hideTip();
        sfx.click();
        showHonor(el, c, supply, (sp) => stats(sp, 0, c.wolfBonus), changed);
      };
      intel.replaceChildren(h('div', { class: 'eh-actions' }, training, medal), relayButton);
    } else intel.replaceChildren(training, relayButton);
    // 开战 uid 从 1 起按出战顺序分配。用原队列依次匹配，区分同名卡和被压制跳过的巨型。
    board.el.querySelectorAll('.ep-assignment').forEach((tag) => tag.remove());
    let deployed = 0;
    let slotCursor = 0;
    const sealBoss = c.edition === 36 && !r.tavernMode && node.bossId === 'v4_soulguards';
    r.team.forEach((u, i) => {
      const v = board.add('o' + u.uid, new UnitView(v2Def(u.id), 0, i, u.lvl));
      const s = stats(
        { id: u.id, lvl: u.lvl, guard: u.guard, bonusAtk: u.bonusAtk, bonusHp: u.bonusHp },
        0,
        c.wolfBonus,
      );
      const uSize = CARDS[u.id].size ?? 1;
      const inSealSlot = sealBoss && slotCursor <= 1 && slotCursor + uSize > 1;
      slotCursor += uSize;
      v.el.style.left = x(i) + 'px';
      v.el.dataset.oid = String(u.uid);
      let role = '';
      if (l) {
        const spec = l.mine[deployed];
        if (spec?.id === u.id && spec.lvl === u.lvl) {
          deployed++;
          if (inSealSlot) role = '封印位';
          else if (u.paladinMark) role = '传艺';
          else if (lead?.uid === deployed) role = '领队';
          else if (rear?.uid === deployed) role = '接力';
          if (!inSealSlot && g?.s.log.some((e) => e.t === 'buff' && e.why === 'mentor' && e.uid === deployed))
            role = (role || '受益') + (c.edition === 36 ? '' : ' +1/+2');
        } else role = '休战';
      }
      if (role)
        board
          .slotEl(0, i)
          .append(
            h(
              'b',
              { class: 'ep-assignment' + (role === '休战' ? ' benched' : role === '封印位' ? ' sealed' : '') },
              role,
            ),
          );
      v.el.setAttribute('aria-label', `${i + 1} 号位 ${name(u.id)} ${xpLabel(u)} ${role}`.trim());
      v.setStats({ ...s, chill: 0, burn: 0, kw: keywordsOf([]) });
      v.setTag(
        promotable.includes(u) ? '可升星' : xpLabel(u),
        promotable.includes(u) ? 'ep-level ep-ready' : 'ep-level',
      );
      interactive(v.el, u);
    });
    (node.enemy ?? []).forEach((u, i) => {
      const v = board.add('e' + i, new UnitView(v2Def(u.id), 1, i, u.lvl ?? 1)),
        s = stats(u, 1);
      v.setStats({ ...s, chill: 0, burn: 0, kw: keywordsOf([]) });
      v.el.tabIndex = 0;
      v.el.setAttribute('role', 'button');
      v.el.setAttribute('aria-label', '敌方 ' + name(u.id));
      const peek = () => dock(v.el, unitInfo(u.id, u.lvl ?? 1, undefined, u));
      v.el.onclick = peek;
      v.el.onkeydown = (e) => {
        if (e.key === 'Enter' || e.key === ' ') {
          e.preventDefault();
          peek();
        }
      };
    });
    // 取开战预演结果，覆盖扩编、压制和战备吞噬导致的容量变化。
    if (g && c.edition !== undefined) {
      const s = g.s;
      if (s.packReserve)
        return s.roster?.some((_, i) => {
          const u = s.units[i + 1];
          return u && u.lvl >= 2 && CARDS[u.id].tier <= 2;
        })
          ? '群生 · 低阶老兵阵亡时，留有队友和空位可召灵狼'
          : '群生 · 上阵召唤者，或将一、二阶队员升到二星';
      if (s.alliances) {
        if (s.log.some((e) => e.why === 'inherit')) return '吞噬反击 · 收割者吞下新兵，获得 1 层格挡';
        if (
          s.lines[0].some((uid) => {
            const u = s.units[uid],
              a = API.ahead(s, u);
            return u.id === 'vanguard' && !u.silenced && a?.id === 'beetle' && !a.silenced;
          })
        )
          return '反冻续战 · 反冻成功时先锋立即给甲虫 2 护盾';
      }
      const wolf = s.lines[0].map((uid) => s.units[uid]).find((u) => u.id === 'wolf1' && u.block);
      if (wolf) return `灵狼接阵 · 首只狼 ${wolf.atk} 攻 ${wolf.hp} 血，带 ${wolf.block} 层格挡`;
      if (s.log.some((e) => e.t === 'summonFail' && e.id === 'wolf1' && e.side === 0)) {
        const orderHint = iceOrderHint(c, supply, s);
        if (orderHint) return '塞壬施法 · ' + orderHint;
        if (s.log.some((e) => e.t === 'cast' && e.label === '塞壬'))
          return s.log.some((e) => e.t === 'cast' && e.label === '冰爆')
            ? '满阵召狼失败 · 塞壬施法并追加冰爆'
            : '满阵召狼失败 · 追猎者获得格挡，塞壬施法';
        if (s.log.some((e) => e.t === 'iceguard')) return '甲虫和追猎者各得格挡 · 甲虫受击时能反冻';
        if (
          s.forks &&
          s.lines[0].some((uid) => s.units[uid].id === 'beetle' && !s.units[uid].silenced) &&
          s.lines[0].length === r.team.length &&
          !r.relics.includes('r_compass') &&
          !teamIds.includes('ninemoons') &&
          !teamIds.includes('gloomchaser')
        )
          return '满阵召狼失败 · 试试把甲虫放队首接格挡';
        if (s.lines[0].some((uid) => s.units[uid].id === 'voice' && !s.units[uid].silenced))
          return '满阵时追猎者获得格挡 · 空一格可召出强化灵狼';
      }
      return foxHint(s);
    }
    return '';
  }
  function paintTray(opening: string) {
    const max = r.tavernTier >= 5,
      can = r.gold >= r.upgradeCost;
    const lv = h(
      'button',
      { class: 'tv-lv' },
      h('span', { class: 'tv-title' }, '酒馆'),
      h(
        'span',
        { class: 'tv-rank' },
        tierBadge(r.tavernTier as 1 | 2 | 3 | 4 | 5),
        h('b', null, r.tavernTier),
        h('span', { class: 'tv-rank-unit' }, '级'),
      ),
    );
    lv.onclick = () =>
      pop(lv, info('酒馆 ' + r.tavernTier + ' 级', '升级后再次刷新，可招募更高阶的队员。四级扩充一个货位。'));
    const upgrade = h(
      'button',
      {
        class: 'btn secondary tv-up' + (can ? ' ready' : ''),
        disabled: !can,
        onclick: () => {
          const error = upgradeTavern(r);
          if (error) return message(error);
          sfx.reward();
          changed('酒馆升级 · 刷新后生效');
        },
      },
      h('span', { class: 'tv-up-label' }, '升级酒馆'),
      h('i', { class: 'tv-up-price' }, itemIcon('coin', 'coin', 'sm'), h('b', null, r.upgradeCost)),
    );
    const reroll = h(
      'button',
      {
        class: 'btn secondary reroll',
        disabled: !r.freeRefreshes && !r.gold,
        onclick: () => {
          if (refresh(c)) {
            sfx.place();
            changed();
          }
        },
      },
      h('span', { class: 'rr-main' }, icon('refresh'), h('span', null, '刷新')),
      h('span', { class: 'rr-price' }, r.freeRefreshes ? '免费 ×' + r.freeRefreshes : [itemIcon('coin', 'coin'), '1']),
    );
    const lock = h(
      'button',
      {
        class: 'btn ghost reroll rewarded',
        'aria-pressed': String(r.shopLocked),
        onclick: () => {
          toggleLockShop(r);
          sfx.click();
          changed(r.shopLocked ? '货架保留到下次战前整备' : '已解锁');
        },
      },
      h('span', { class: 'rr-main' }, h('span', null, r.shopLocked ? '解锁货架' : '锁定货架')),
    );
    const left = h(
      'div',
      { class: 'tray-left' },
      h('div', { class: 'tavern-box' }, lv, max ? h('div', { class: 'tv-max' }, '已满级') : upgrade),
      h(
        'div',
        { class: 'tl-gold', role: 'status', 'aria-label': '金币 ' + r.gold },
        itemIcon('coin', 'coin'),
        h('b', null, r.gold),
      ),
      reroll,
      lock,
    );
    const n = r.shop.length;
    const cards = h('div', {
      class: 'cards',
      'data-count': n,
      style: `--shop-card-zoom:${Math.min(0.6, (784 - (n - 1) * 12) / (188 * n))}`,
    });
    r.shop.forEach((o, i) => {
      if (o.sold) {
        cards.append(h('div', { class: 'ep-sold' }, '已售'));
        return;
      }
      const same = mergeTarget(o.id),
        lvl = offerLevel(i);
      const tag = coreOffer(c, i)
        ? '二星专长'
        : o.route && o.id === enabler(c)
          ? '战法启动'
          : i === c.invitationSlot
            ? lvl === 2
              ? '二星老兵'
              : '引荐'
            : same
              ? same.lvl === same.xp
                ? '可升星'
                : '同名合入'
              : o.route
                ? drills[o.route].name + '推荐'
                : (shopRoute(o.id)?.name ?? '');
      const item = cardFace(o.id, lvl, tag, undefined, undefined, c.wolfBonus);
      item.dataset.idx = String(i);
      item.classList.toggle('unaffordable', r.gold < o.price);
      item.classList.toggle('locked', r.shopLocked);
      item.append(h('span', { class: 'ep-price' }, itemIcon('coin', 'coin', 'sm'), String(o.price)));
      interactive(item, { offer: i, id: o.id });
      cards.append(item);
    });
    const fight = h(
      'button',
      {
        class: 'btn primary fight',
        disabled: !r.team.length,
        onclick: () => {
          hideTip();
          sfx.click();
          if (r.tavernMode) onLeaveTavern();
          else onLaunch(supply);
        },
      },
      h('span', null, r.tavernMode ? '离开酒馆' : '开 战'),
      icon('play'),
    );
    tray.replaceChildren(left, cards, h('div', { class: 'tray-right' }, h('div', { class: 'fight-controls' }, fight)));
    const support = h(
      'button',
      {
        class: 'btn ghost prep-preview-btn',
        disabled: !r.regroup,
        'aria-pressed': String(supply),
        onclick: () => {
          supply = !supply;
          onChange(lastTip, supply);
          sfx.click();
          render();
        },
      },
      h('span', null, `${supply ? '✓' : '□'} 支援 ×${r.regroup}`, h('small', null, '前三位护盾 +3 / 2 / 1')),
    );
    actions.replaceChildren(...(r.tavernMode ? [] : [support]));
    hand.replaceChildren(
      h('span', { class: 'hand-head' }, '手牌'),
      ...Array.from({ length: maxHandSize(r) }, (_, i) => {
        const u = r.hand[i];
        const cell = h('div', {
          class: 'hand-slot' + (u ? '' : ' empty'),
          'data-cell': i,
          style: `--i:${i};--n:${Math.max(1, r.hand.length)}`,
        });
        if (u) {
          cell.dataset.oid = String(u.uid);
          cell.setAttribute('aria-label', '手牌 ' + name(u.id));
          cell.append(cardFace(u.id, u.lvl, xpLabel(u), u.guard, u, c.wolfBonus));
          interactive(cell, u);
        }
        return cell;
      }),
    );
    const canPromote = r.xp && r.team.some((u) => u.xp === u.lvl && canTrain(c, u));
    if (!r.hand.length) {
      const help =
        canPromote && c.inviteAct !== r.act
          ? c.edition === 36
            ? '点「经验」选一人升星 · 解锁本幕「升星引荐」新伙伴'
            : '点「经验」选一人升星 · 把想接力的队友放在他身后'
          : c.edition !== undefined && !r.battlesDone && c.inviteAct < 0
            ? '首战后获得 1 经验 · 训练差 1 点经验的队员即可升星'
            : c.edition === 36
              ? '留意战区规则与前邻/后邻配合 · 拖到这里留作手牌'
              : '拖到这里留作手牌 · 点队员训练或调整站位';
      hand.append(h('div', { class: 'ep-empty' + (lastTip ? ' ep-recap' : '') }, lastTip || opening || help));
    } else if (lastTip) {
      message(lastTip);
    }
  }

  function offerInvitation() {
    const source = r.team.find((u) => u.uid === c.pending);
    if (!source) return;
    const picks = invitation(c, source.id);
    if (!picks.length) {
      delete c.pending;
      onChange(lastTip, supply);
      return;
    }
    const choose = (id: string | null) => {
      if (!invite(c, source.id, id)) return;
      el.inert = false;
      for (const child of el.children) if (child instanceof HTMLElement) child.inert = false;
      modal.remove();
      sfx.reward();
      changed(id ? name(id) + ' 已上架' : '已放弃引荐');
    };
    const modal = h(
      'div',
      { class: 'ep-modal', role: 'dialog', 'aria-modal': 'true', 'aria-label': '升星引荐' },
      h(
        'section',
        null,
        h('h2', null, `${name(source.id)} 升至 ${source.lvl} 星 · 引荐新伙伴`),
        h(
          'p',
          null,
          (c.edition ?? 26) >= 32 && r.act === 1 && picks.some((id) => veteran(c, id))
            ? `选一人上架 · ${unitBuyPrice(r)} 金招募 · 三阶混搭新人二星入队，本幕刷新保留。`
            : `选一人上架，${unitBuyPrice(r)} 金招募。本幕刷新保留。${r.shop.some((o) => o.sold) ? '' : '将替换最右侧商品。'}`,
        ),
        h(
          'div',
          { class: 'ep-choices' },
          picks.map((id) => {
            const mix =
              (c.edition ?? 26) >= 31 && r.act > 0
                ? mixFor(
                    id,
                    r.team.map((u) => u.id),
                    c.edition,
                  )
                : undefined;
            const advice = mix
              ? {
                  name: '混搭 · ' + mix.name,
                  play: r.relics.includes('r_compass') && mix.hire === 'ninemoons' ? compassAdvice(mix) : mix.play,
                }
              : (c.edition ?? 26) >= 32 && id === 'panda' && r.team.some((u) => u.id === 'fanblade')
                ? {
                    name: '换位连击',
                    play: '熊猫放在刺客前面。熊猫受伤存活时把刺客换到队首，先突袭，再等常规攻击打连击。',
                  }
                : (c.edition ?? 26) >= 29
                  ? openingAdvice(
                      source.id,
                      id,
                      [...r.team, ...r.hand].map((u) => u.id),
                    )
                  : undefined;
            const path =
              c.edition !== undefined
                ? direction(
                    id,
                    r.team.map((u) => u.id),
                    source.id,
                  )
                : undefined;
            const link =
                pair(id, [source.id]) ??
                pair(
                  id,
                  r.team.map((u) => u.id),
                ),
              lvl = veteran(c, id) ? 2 : 1;
            return h(
              'button',
              { class: 'ep-choice', onclick: () => choose(id) },
              cardFace(id, lvl, lvl === 2 ? '二星老兵' : '', undefined, undefined, c.wolfBonus),
              h('b', null, advice?.name ?? path?.name ?? link?.name ?? CARDS[id].role),
              h(
                'span',
                null,
                advice
                  ? advice.play
                  : path
                    ? shopPlan(path, c.edition ?? 26)
                    : (link?.why ?? expeditionText(id, c.edition ?? 26)),
              ),
            );
          }),
        ),
        action('放弃本幕引荐', () => choose(null)),
      ),
    );
    for (const child of el.children) if (child instanceof HTMLElement) child.inert = true;
    el.append(modal);
    modal.querySelector('button')?.focus();
  }
  function render() {
    const opening = paintBoard();
    paintTray(opening);
    if (c.pending !== undefined) offerInvitation();
  }
  render();
  return {
    el,
    dispose() {
      cancelDrag?.();
      window.clearTimeout(timer);
      hideTip();
      scene.dispose();
    },
  };
}
