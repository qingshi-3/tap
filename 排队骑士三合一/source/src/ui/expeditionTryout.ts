import { trialMix } from '../expedition/mix';
import { CARDS } from '../core/v2/cards';
import { v2Def } from '../core/v2bridge';
import type { Campaign } from '../expedition/rules';
import {
  opening,
  tryRecruit,
  trialChoices,
  trialDefault,
  seatName,
  slotLabel,
  confirmTrial,
} from '../expedition/tryout';
import { h } from '../qb/dom';
import { tierArt } from '../qb/card';
import { sfx } from '../qb/audio';
import './expeditionTryout.css';

export function showTryout(
  host: HTMLElement,
  c: Campaign,
  slot: number,
  supply: boolean,
  done: (uid: number) => void,
  benchUid?: number,
) {
  const choices = trialChoices(c, slot);
  const r = c.run,
    offer = r.shop[slot];
  if (!choices.length || r.gold < offer.price) return;
  const id = offer.id,
    uid = r.nextUid;
  const original = opening(c, supply);
  const box = h('section', null);
  const overlay = h(
    'div',
    { class: 'ep-modal et', role: 'dialog', 'aria-modal': 'true', 'aria-label': '招募试阵' },
    box,
  );
  const prior = [...host.children].filter((el): el is HTMLElement => el instanceof HTMLElement && !el.inert);
  const focused = document.activeElement;
  prior.forEach((el) => (el.inert = true));
  host.append(overlay);
  const cancel = () => {
    overlay.remove();
    prior.forEach((el) => (el.inert = false));
    if (focused instanceof HTMLElement && focused.isConnected) focused.focus();
  };
  overlay.onkeydown = (e) => {
    if (e.key === 'Escape') cancel();
  };
  const button = (text: string, active: boolean, click: () => void) =>
    h(
      'button',
      {
        class: 'btn ' + (active ? 'primary' : 'secondary'),
        onclick: () => {
          sfx.click();
          click();
        },
      },
      text,
    );
  const label = (back: number[]) =>
    back.length === 0
      ? '全员留队'
      : back.length === 1
        ? seatName(r.team, back[0])
        : back.map((u) => r.team.findIndex((v) => v.uid === u) + 1).join('、') + '号回手';
  function show(back: number[], position = back.length ? r.team.findIndex((u) => u.uid === back[0]) : r.team.length) {
    const move = { slot, id, back, position };
    const copy = tryRecruit(c, move);
    if (!copy) {
      cancel();
      return;
    }
    const view = opening(copy, supply);
    if ((c.edition ?? 26) >= 31) {
      const tip = trialMix(
        r.team.map((u) => u.id),
        copy.run.team.map((u) => u.id),
        id,
        r.relics.includes('r_compass'),
        c.edition,
      );
      if (tip) view.effects.unshift(tip);
      if ((c.edition ?? 26) >= 32 && id === 'stormkage' && view.effects.some((x) => x.includes('满阵未召出灵狼')))
        view.effects.unshift('召狼需空一格，可先把一名队员收回手牌');
    }
    const choicesRow = h(
      'div',
      { class: 'et-back' },
      h('strong', null, '换下谁'),
      choices.map((option) => {
        const b = button(label(option), option === back, () => show(option));
        b.setAttribute('aria-pressed', String(option === back));
        return b;
      }),
    );
    const lineup = h('div', { class: 'et-row' });
    copy.run.team.forEach((u, i) => {
      const d = CARDS[u.id],
        fresh = u.uid === uid;
      const b = h(
        'button',
        {
          class: 'et-unit' + (fresh ? ' et-new' : ''),
          'aria-label': `移至${slotLabel(copy.run.team, i)}号位`,
          'aria-pressed': String(fresh),
          onclick: () => {
            sfx.swap();
            show(back, i);
          },
        },
        h('small', null, (i === 0 ? '队首 · ' : '') + slotLabel(copy.run.team, i) + '号位' + (fresh ? ' · 新援' : '')),
        tierArt('et-art', v2Def(u.id), d.tier, 'span'),
        h('b', null, d.name),
        h('span', null, '★'.repeat(u.lvl) + (d.size === 2 ? ' · 占两格' : '')),
      );
      lineup.prepend(b);
    });
    const summary = (label: string, x: ReturnType<typeof opening>) =>
      h(
        'div',
        { class: 'et-note' },
        h('b', null, label),
        h('span', null, '接力 ' + x.relay),
        h(
          'span',
          null,
          x.danger ? h('div', { class: 'et-foe' }, x.danger) : null,
          x.effects.join(' · ') || (x.danger ? '' : '暂无其他提示'),
        ),
      );
    const buy = button('招募上阵 · ' + offer.price + ' 金', true, () => {
      if (!overlay.isConnected || !confirmTrial(c, move)) return;
      cancel();
      sfx.place();
      done(uid);
    });
    const exit = button('取消试阵', false, cancel);
    box.replaceChildren(
      h(
        'div',
        { class: 'et-title' },
        h('h2', null, '试阵 · ' + CARDS[id].name),
        h('span', null, '点下方位置调整新援 · 队首在右'),
      ),
      choicesRow,
      lineup,
      h('div', { class: 'et-info', 'aria-live': 'polite' }, summary('原阵', original), summary('试阵', view)),
      h(
        'div',
        { class: 'et-end' },
        h(
          'span',
          null,
          (back.length ? '回手保留星级和经验' : '原队员全部保留') + ' · 招募后余 ' + (r.gold - offer.price) + ' 金',
        ),
        exit,
        buy,
      ),
    );
    box.querySelector<HTMLElement>('.et-new')?.focus({ preventScroll: true });
  }
  const initial = trialDefault(c, slot, choices, benchUid, supply);
  show(initial.back, initial.position);
}
