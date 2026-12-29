import { exchangeNote } from '../expedition/mix';
import { CARDS } from '../core/v2/cards';
import { v2Def } from '../core/v2bridge';
import {
  canTeachPaladin,
  honor,
  honorCandidates,
  honorCost,
  successors,
  type Campaign,
} from '../expedition/rules';
import { expeditionText, thirdStar } from '../expedition/directions';
import { opening, seatName } from '../expedition/tryout';
import { h } from '../qb/dom';
import { tierArt } from '../qb/card';
import { sfx } from '../qb/audio';
import './expeditionHonor.css';

export function showHonor(
  host: HTMLElement,
  c: Campaign,
  supply: boolean,
  stats: (spec: { id: string; lvl: 2 | 3; guard?: number; bonusAtk?: number; bonusHp?: number }) => {
    atk: number;
    hp: number;
    armor: number;
  },
  done: (text: string, uid: number) => void,
) {
  const people = honorCandidates(c),
    r = c.run,
    slots = successors(c);
  if (!people.length) return;
  const prior = [...host.children].filter((e): e is HTMLElement => e instanceof HTMLElement && !e.inert);
  const focused = document.activeElement;
  const box = h('section');
  const overlay = h('div', { class: 'ep-modal eh', role: 'dialog', 'aria-modal': 'true', 'aria-label': '授勋' }, box);
  prior.forEach((el) => (el.inert = true));
  host.append(overlay);
  function close() {
    overlay.remove();
    prior.forEach((el) => (el.inert = false));
    if (focused instanceof HTMLElement && focused.isConnected) focused.focus();
  }
  overlay.onkeydown = (e) => {
    if (e.key === 'Escape') close();
  };
  let old = people[0],
    next = slots[0],
    mode: 'promote' | 'replace' | 'teach' = 'promote';
  const button = (text: string, on: boolean, select: () => void) =>
    h(
      'button',
      {
        class: 'btn ' + (on ? 'primary' : 'secondary'),
        'aria-pressed': String(on),
        onclick: () => {
          sfx.click();
          select();
          render();
        },
      },
      text,
    );
  function render() {
    const offer = next !== undefined ? r.shop[next] : undefined;
    const pupil = canTeachPaladin(c, old.uid);
    if (mode === 'teach' && !pupil) mode = 'promote';
    if (mode === 'replace' && !offer) mode = 'promote';
    const slotArg = mode === 'replace' ? next : mode === 'teach' ? ('teach' as const) : undefined;
    const cost = honorCost(c, slotArg);
    const index = r.team.indexOf(old),
      current = CARDS[old.id];
    const uid = mode === 'replace' ? r.nextUid : mode === 'teach' ? (pupil?.uid ?? old.uid) : old.uid;
    const preview = structuredClone(c);
    preview.run.gold = Math.max(r.gold, cost);
    if (!honor(preview, old.uid, slotArg)) {
      close();
      return;
    }
    const view = r.tavernMode ? null : opening(preview, supply);
    const after = mode === 'teach' ? preview.run.team[index] : preview.run.team[index];
    const trainee = view?.mentors.find((m) => m.uid === old.uid)?.name;
    const lesson =
      mode === 'promote' && current.tier === 1 && c.edition !== 36 && view
        ? trainee
          ? '　·　带队 → ' + trainee + ' +1/+2'
          : '　·　本场带队未生效，检查后邻或休战'
        : '';

    function card(
      id: string,
      lvl: 2 | 3,
      actionLabel: string,
      price: number,
      active: boolean,
      onPick: () => void,
      keepBonus = false,
      extraNote?: string,
    ) {
      const d = CARDS[id],
        u = stats({
          id,
          lvl,
          guard: keepBonus ? old.guard : undefined,
          bonusAtk: keepBonus ? old.bonusAtk : undefined,
          bonusHp: keepBonus ? old.bonusHp : undefined,
        }),
        v = thirdStar(id, c.edition ?? 30);
      return h(
        'button',
        {
          class: 'eh-option',
          'aria-pressed': String(active),
          onclick: () => {
            sfx.click();
            onPick();
            render();
          },
        },
        h('strong', null, actionLabel + ' · ' + price + ' 金'),
        h(
          'div',
          { class: 'eh-unit' },
          tierArt('eh-art', v2Def(id), d.tier, 'span'),
          h(
            'div',
            null,
            h('b', null, d.name + '　' + '★'.repeat(lvl)),
            h('div', null, d.tier + ' 阶　攻击 ' + u.atk + '　生命 ' + u.hp + (u.armor ? '　甲 ' + u.armor : '')),
          ),
        ),
        h('div', null, expeditionText(id, c.edition ?? 30, lvl)),
        lvl === 3 && v && v !== '—' && !d.v4 ? h('div', { class: 'eh-bonus' }, '三星 · ' + v) : null,
        lvl === 3 && d.tier === 1 && c.edition !== 36
          ? h('div', { class: 'eh-bonus' }, '带队 · 开战给后邻队员 +1 攻、+2 血')
          : null,
        extraNote ? h('div', { class: 'eh-bonus' }, extraNote) : null,
      );
    }
    const mix =
      mode === 'replace' && (c.edition ?? 26) >= 31 && after
        ? exchangeNote(
            r.team.map((u) => u.id),
            index,
            after.id,
            r.relics.includes('r_compass'),
            c.edition,
          )
        : '';
    const hasCultivation = (old.bonusAtk ?? 0) > 0 || (old.bonusHp ?? 0) > 0;
    const cultText = hasCultivation ? `常驻 +${old.bonusAtk ?? 0}/+${old.bonusHp ?? 0}` : '';
    const summary =
      mode === 'teach' && pupil
        ? `${current.name}光荣退役，后邻 ${CARDS[pupil.id].name} 永久 +2/+2、开战自带 1 层格挡，并获【传艺印记】（每场首次耗挡传给后邻 1 层格挡）！` +
          (hasCultivation ? ` 注意：将一并失去老兵身上的 ${cultText}（若有移魂侍僧可先移魂再传艺）。` : '')
        : mode === 'replace' && after
          ? current.name +
            '永久离队，' +
            CARDS[after.id].name +
            '以二星接班。无返金，经验清零。' +
            (old.guard ? '失去历练 +' + old.guard + '/+' + old.guard + '。' : '') +
            (hasCultivation ? `失去 ${cultText}（可先用移魂侍僧转走功力再接班）。` : '')
          : current.name +
            '原位升三星。' +
            (old.guard ? '保留历练 +' + old.guard + '/+' + old.guard + ' 和货架。' : '') +
            (hasCultivation ? `完整保留 ${cultText}。` : '保留货架。') +
            '经验清零，本次不触发引荐。';
    const actionTitle = mode === 'teach' ? '确认传艺' : mode === 'replace' ? '确认接班' : '确认留用';
    const confirm = h(
      'button',
      {
        class: 'btn primary eh-confirm',
        disabled: r.gold < cost,
        onclick: () => {
          if (
            !overlay.isConnected ||
            r.team[index] !== old ||
            (mode === 'replace' && (!offer || r.shop[next]?.id !== offer.id || r.nextUid !== uid))
          )
            return;
          if (!honor(c, old.uid, slotArg)) return;
          sfx.click();
          close();
          const msg =
            mode === 'teach' && pupil
              ? `${CARDS[pupil.id].name} · 获日石圣骑传艺印记`
              : `${CARDS[(after ?? old).id].name}${mode === 'replace' ? ' · 二星接班' : ' · 已升三星'}`;
          done(msg, uid);
        },
      },
      r.gold < cost ? '还差 ' + (cost - r.gold) + ' 金' : actionTitle + ' · ' + cost + ' 金',
    );
    box.replaceChildren(
      h(
        'div',
        { class: 'eh-top' },
        h('h2', null, '授勋'),
        h(
          'span',
          null,
          '第二、三幕各一次　·　晋升三星 / 二星接班' +
            (c.edition === 36 ? ' / 圣骑传艺' : '') +
            (c.honorDiscountAct === r.act ? '（老兵勋绶减免 2 金）' : ''),
        ),
        h('b', null, '持有 ' + r.gold + ' 金'),
      ),
      h(
        'div',
        { class: 'eh-select eh-old' },
        h('b', null, '二星老将'),
        people.map((u) =>
          button(
            seatName(r.team, u.uid) +
              (u.xp ? ` ${u.xp}/3` : '') +
              (u.bonusAtk || u.bonusHp ? ` +${u.bonusAtk ?? 0}/+${u.bonusHp ?? 0}` : ''),
            old === u,
            () => {
              old = u;
              if (mode === 'teach' && !canTeachPaladin(c, u.uid)) mode = 'promote';
            },
          ),
        ),
      ),
      h(
        'div',
        { class: 'eh-select eh-new' },
        h('b', null, '接班 / 传艺'),
        [
          ...(pupil
            ? [
                button(`传艺给 ${CARDS[pupil.id].name}`, mode === 'teach', () => {
                  mode = 'teach';
                }),
              ]
            : []),
          ...(slots.length
            ? slots.map((i) =>
                button(CARDS[r.shop[i].id].name, i === next && mode === 'replace', () => {
                  next = i;
                  mode = 'replace';
                }),
              )
            : !pupil
              ? [h('span', null, '可等待货架出现尚未拥有的三、四阶单格队员。')]
              : []),
        ],
      ),
      h(
        'div',
        { class: 'eh-compare' },
        card(old.id, 3, '留用晋升', honorCost(c, undefined), mode === 'promote', () => {
          mode = 'promote';
        }, true),
        pupil
          ? card(
              pupil.id,
              pupil.lvl as 2 | 3,
              '传艺退役',
              honorCost(c, 'teach'),
              mode === 'teach',
              () => {
                mode = 'teach';
              },
              false,
              '永久 +2/+2、开战获 1 挡且首次耗挡传给后邻 1 挡（跨派百搭！）',
            )
          : null,
        offer
          ? card(offer.id, 2, '二星接班', honorCost(c, next), mode === 'replace', () => {
              mode = 'replace';
            })
          : !pupil
            ? h(
                'div',
                { class: 'eh-empty' },
                '暂时无人接班',
                h('div', null, '可刷新货架或留到本幕下一站。'),
                h('div', null, '已享受二星引荐的队员可直接招募。'),
              )
            : null,
      ),
      h(
        'div',
        { class: 'eh-summary' },
        h('b', null, summary),
        mix
          ? h('div', null, mix)
          : c.edition !== 36 && view
            ? h('div', null, '开战接力　' + view.relay + lesson)
            : null,
      ),
      h(
        'div',
        { class: 'eh-bottom' },
        h('button', { class: 'btn secondary eh-cancel', onclick: close }, '暂不授勋'),
        confirm,
      ),
    );
    box.querySelector<HTMLButtonElement>('.eh-option[aria-pressed=true]')?.focus();
  }
  render();
}
