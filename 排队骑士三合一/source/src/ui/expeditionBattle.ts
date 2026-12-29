import { expeditionText, thirdStar } from '../expedition/directions';
import type { Result } from '../core/v2/types';
import { CARDS } from '../core/v2/cards';
import { snapshot } from '../core/v2/engine';
import { initialOf, LogConverter, registerV2Cards } from '../core/v2bridge';
import { defense } from '../expedition/encounters';
import { compareOrder, roundOutcome, type RoundOutcome } from '../expedition/orders';
import { specialists } from '../expedition/regions';
import { keyRound } from '../expedition/tempo';
import { actions, forecast, heroes, step, type Action, type Game } from '../trial/game';
import { sfx } from '../qb/audio';
import { mountScene, type SceneId } from '../qb/battleScenes';
import { Board } from '../qb/board';
import { h, toStage } from '../qb/dom';
import type { FX } from '../qb/fx';
import { hideTip, showTip } from '../qb/tip';
import { BattlePlayer } from './battle';
import { battleHighlight, battleReport, threatPreview, transfer, who } from './expeditionBattleLog';
import './expeditionBattle.css';

const TEMPO_KEY = 'pdqs3_expedition_key_rounds';
function prefersKeyRounds() {
  try {
    return localStorage.getItem(TEMPO_KEY) === '1';
  } catch {
    return false;
  }
}

export function expeditionBattle(
  fx: FX,
  game: Game,
  onCheckpoint: () => void,
  onComplete: () => void,
  onTitle: () => void,
  sceneId: SceneId = (['moor', 'crypt', 'abyss'] as const)[game.stage],
  receipt?: (result: Result) => string,
  edition?: number,
): { el: HTMLElement; dispose: () => void } {
  registerV2Cards();
  const { s } = game;
  const hero = heroes[game.hero];
  const board = new Board();
  const bar = h('div', { class: 'battle-bar on' });
  const controls = h('div', { class: 'eb-controls' });
  const headline = h('div', { class: 'eb-headline' });
  const header = h('div', { class: 'eb-header' });
  const el = h('div', { class: 'screen game in-battle expedition-battle' }, board.el, bar, controls, header);
  const scene = mountScene(el, sceneId);
  const player = new BattlePlayer(board, fx, bar, true);
  const pause = bar.querySelector<HTMLButtonElement>('.bb-pause')!;
  const skip = bar.querySelector<HTMLButtonElement>('.bb-btns .btn:last-child')!;

  let disposed = false,
    busy = true,
    auto = false,
    keyRounds = prefersKeyRounds(),
    // 读档、查看详情或中途切回应用，当前窗口等待玩家明确操作。
    hold = s.round > 0,
    skill = -1;
  let timer = 0;
  let report: HTMLElement | undefined;
  let outcome = '';
  let wait: RoundOutcome | undefined;
  const comparisons = new Map<string, ReturnType<typeof compareOrder>>();
  let preview: ReturnType<typeof threatPreview> | undefined;

  function button(label: string, action: () => void, primary = false, disabled = false) {
    return h(
      'button',
      {
        class: 'btn ' + (primary ? 'primary' : 'ghost'),
        type: 'button',
        disabled,
        onclick() {
          if (!disposed) {
            hideTip();
            sfx.click();
            action();
          }
        },
      },
      label,
    );
  }

  function holdWindow() {
    window.clearTimeout(timer);
    auto = false;
    hold = true;
    render();
  }

  function onVisibility() {
    if (document.hidden) holdWindow();
    else render();
  }

  function keyToggle() {
    const enabled = keyRounds && !auto;
    const toggle = button(
      '关键轮',
      () => {
        keyRounds = !enabled;
        auto = false;
        hold = false;
        skill = -1;
        try {
          localStorage.setItem(TEMPO_KEY, keyRounds ? '1' : '0');
        } catch {
          /* 本场仍可切换 */
        }
        render();
      },
      enabled,
      !!s.result,
    );
    toggle.classList.add('eb-key-rounds');
    toggle.setAttribute('aria-label', '关键轮');
    toggle.setAttribute('aria-pressed', String(enabled));
    toggle.title = '只在开战、敌招、队员遇险和爆破等关键时机等待号令';
    return toggle;
  }

  function showReport() {
    if (busy || report) return;
    holdWindow();
    const list = h('div', { class: 'eb-list', tabindex: 0 });
    let round = -1;
    for (const row of battleReport(game)) {
      if (round !== row.round) {
        round = row.round;
        list.append(h('h3', null, round ? `第 ${round} 轮` : '开战'));
      }
      list.append(h('div', { class: row.key ? 'eb-key' : '' }, row.text));
    }
    if (!list.children.length) list.append('双方就位，等待第一轮交锋。');
    report = h(
      'div',
      { class: 'eb-report', role: 'dialog', 'aria-label': '本场战报' },
      h(
        'section',
        null,
        h(
          'div',
          { class: 'eb-report-head' },
          h('strong', null, '本场战报'),
          button('返回战场', () => {
            report?.remove();
            report = undefined;
            render();
          }),
        ),
        list,
      ),
    );
    el.append(report);
    list.focus();
  }

  function clearMarkers() {
    el.classList.remove('targeting-mode');
    board.el.querySelectorAll('.eb-tag').forEach((node) => node.remove());
    board.el
      .querySelectorAll('.unit')
      .forEach((node) => node.classList.remove('target-valid', 'target-invalid', 'eb-danger'));
  }

  function orderTag(action: Action, baseline: RoundOutcome) {
    const key = action.skill + '-' + action.target;
    let delta = comparisons.get(key);
    if (!delta) {
      delta = compareOrder(game, action, baseline);
      comparisons.set(key, delta);
    }
    const row = (ally: boolean, change: number) => {
      const sign = change > 0 ? '+' : change < 0 ? '−' : '';
      const gain = ally ? change > 0 : change < 0;
      const tone = !change ? '' : gain ? 'eb-gain' : 'eb-cost';
      return h('span', { class: tone }, (ally ? '我' : '敌') + sign + Math.abs(change));
    };
    return h(
      'b',
      { class: 'eb-tag eb-order' },
      h('span', null, delta.note || hero.skills[action.skill]),
      row(true, delta.ally),
      row(false, delta.enemy),
    );
  }

  function markers(legal: Action[]) {
    el.classList.toggle('targeting-mode', skill >= 0);
    for (const uid of s.lines.flat()) {
      const unit = player.unitEl(uid);
      if (!unit) continue;
      const chosen = legal.find((a) => a.skill === skill && a.target === uid);
      const tag = (text: string, cls: string) => unit.append(h('b', { class: 'eb-tag ' + cls }, text));
      unit.dataset.uid = String(uid);
      if (skill >= 0) {
        unit.classList.add(chosen ? 'target-valid' : 'target-invalid');
        if (chosen && wait) unit.append(orderTag(chosen, wait));
        else if (chosen) tag(hero.skills[skill], 'eb-choice');
        continue;
      }
      if (s.relay?.lead === uid) tag('领队', 'eb-pair');
      if (s.relay?.follower === uid) tag('接力', 'eb-pair');
      if (wait?.fallen.has(uid)) {
        unit.classList.add('eb-danger');
        tag('将阵亡', 'eb-aim eb-fall');
      } else if (preview?.victims.has(uid)) {
        unit.classList.add('eb-danger');
        tag(s.units[uid].side ? '架盾' : '受招', 'eb-aim');
      } else if (preview?.sources.has(uid)) tag('出招', 'eb-aim');
    }
  }

  function secondLine() {
    if (wait && skill >= 0)
      return game.hero === 2
        ? '相比等待 · 双方总生命含盾，攻为我方总攻击 · 点队员施放'
        : '相比等待 · 双方总生命增减（含盾） · 点队员施放，再点技能取消';
    if (wait?.result) return '等一轮将' + (wait.result === 'win' ? '获胜' : wait.result === 'draw' ? '打平' : '落败');
    if (wait?.specialty && s.coreId && s.drill)
      return '等一轮触发专长 · ' + CARDS[s.coreId].name + specialists[s.drill.id].text;
    if (skill >= 0) return `点选亮起的队员施放「${hero.skills[skill]}」 · 再点技能取消`;
    if (s.relay) {
      const { lead, follower } = s.relay;
      if (s.units[follower].dead) return who(game, follower) + '已阵亡，接力中断';
      return `${who(game, lead)}消耗格挡或阵亡时，${who(game, follower)}接力追击一次`;
    }
    const next = forecast(game, 1);
    if (next) return `下一轮 · ${CARDS[next.source].name}准备${next.name}`;
    const bosses = s.lines[1].map((uid) => s.units[uid]).filter((u) => !u.silenced && CARDS[u.id].boss);
    const boss = bosses.find((u) => CARDS[u.id].charge) ?? bosses[0];
    return boss
      ? `${CARDS[boss.id].name} · ${CARDS[boss.id].intent?.(boss) ?? CARDS[boss.id].text}`
      : '点选队员或敌人可查看技能';
  }

  function render() {
    if (disposed) return;
    clearMarkers();
    window.clearTimeout(timer);
    const done = !!s.result && !busy;
    const legal = busy ? [] : actions(game);
    const reason = keyRounds && !auto && legal.length ? keyRound(game, legal) : null;
    const passing = !busy && !done && !hold && (auto || !legal.length || (keyRounds && !reason));
    if ((edition ?? 26) >= 35 && !passing && legal.length) wait ??= roundOutcome(game);
    const label = s.result === 'win' ? '胜利' : s.result === 'draw' ? '平局' : '落败';
    const title = done ? label : busy ? (s.round ? `第 ${s.round} 轮` : '开战') : `第 ${s.round + 1} 轮`;
    const summary = done
      ? `共 ${s.round} 轮 · 下令 ${s.stats.heroActions} 次`
      : busy
        ? auto
          ? '自动交锋中'
          : '交锋中'
        : (passing ? '自动交锋' : reason ? '关键轮' : '等一轮') + '  ·  ' + preview!.text;
    headline.replaceChildren(h('strong', null, summary));
    if (!busy && !done) {
      headline.append(h('span', null, secondLine()));
      markers(legal);
    }
    header.replaceChildren(
      h('b', null, title),
      headline,
      ...(done ? [] : [keyToggle()]),
      button('战报', showReport, false, busy),
      button('返回标题', onTitle),
    );
    pause.disabled = skip.disabled = !busy;
    if (done) {
      player.finish(s.result!);
      outcome ||= receipt?.(s.result!) ?? '';
      if (outcome) headline.append(h('span', null, outcome));
      controls.replaceChildren(h('strong', null, battleHighlight(game)), button('继续', onComplete, true));
      return;
    }
    const info = h(
      'div',
      { class: 'eb-hero' },
      h('strong', null, hero.name),
      h('span', null, `剩余 ${game.stock} 次号令`),
    );
    const tips = [
      ['后排冲至队首，本轮攻击 +2', '队首退后，接替者获得 2 护盾'],
      [
        game.teamwork ? `身前投桩，后排另加 ${game.teamwork === 'duet' ? 1 : 2} 护盾` : '在目标身前放置 4 血铁桩',
        '引爆桩或召唤物，伤前两格余血+1',
      ],
      [
        game.teamwork ? `失去 2 血换 2 攻，后邻 +1/${game.teamwork === 'duet' ? '+1' : '0'}` : '失去 2 血，本场攻击 +2',
        `献半血，双倍法伤打队尾，最多 ${game.teamwork === 'pact' ? 8 : 6}`,
      ],
    ][game.hero];
    const skills = hero.skills.map((name, i) => {
      const b = button(
        name,
        () => {
          skill = skill === i ? -1 : i;
          holdWindow();
        },
        skill === i,
        !legal.some((a) => a.skill === i),
      );
      b.classList.add('eb-skill');
      b.setAttribute('aria-pressed', String(skill === i));
      b.append(h('small', null, tips[i]));
      return b;
    });
    const automatic = button(
      auto ? '停止自动' : '自动',
      () => {
        auto = !auto;
        hold = !auto;
        skill = -1;
        render();
      },
      false,
      !!s.result,
    );
    controls.replaceChildren(
      info,
      ...skills,
      automatic,
      button('等一轮', () => advance(), true, busy),
    );
    if (!busy) {
      player.setPhase(passing ? '交锋' : (reason ?? '待命'));
      if (passing && !document.hidden && !report && skill < 0) {
        timer = window.setTimeout(
          () => {
            if (!document.hidden && skill < 0) void advance();
          },
          auto ? 180 : legal.length ? 720 : 410,
        );
      }
    }
  }

  player.unitClick = (uid) => {
    if (busy || report) return true;
    if (skill < 0) {
      const u = s.units[uid],
        el = player.unitEl(uid);
      if (!u || !el) return true;
      holdWindow();
      const d = CARDS[u.id];
      const passive = s.reinforced && defense(u.id);
      const statuses = [
        u.shield && '护盾 ' + u.shield,
        u.armor && '护甲 ' + u.armor,
        u.block && '格挡 ' + u.block,
        u.mark && '标记 ' + u.mark,
        u.charge && '蓄力 ' + u.charge,
        u.burn && '灼烧 ' + u.burn,
        u.silenced && '沉默',
        u.sealed && '封印（首卫阵亡解封）',
        u.flawRounds && '破绽（受伤害 +2）',
        u.paladinMark && '传艺印记',
        u.stun && '冰冻',
        u.extra.length && '继承 ' + u.extra.map((id) => CARDS[id].name).join('、'),
      ]
        .filter(Boolean)
        .join(' · ');
      const b = el.getBoundingClientRect();
      const p = toStage(b.left + b.width / 2, b.bottom);
      const unitEdition =
        edition === 36 && u.side === 0
          ? 36
          : edition === 35 && u.side === 0
            ? 35
          : s.roster && u.side === 0
            ? s.alliances
              ? 33
              : s.foxfire
                ? 32
                : 31
            : s.mastery && u.side === 0
              ? 30
              : s.forks
                ? 29
                : s.tactics
                  ? 28
                  : s.reinforced
                    ? 27
                    : 26;
      const tip = h(
        'div',
        { class: 'tip-unit expedition-tip', style: '--fc:#ffda88' },
        h('div', { class: 'tip-head' }, h('div', { class: 'tip-name' }, d.name + ' · ' + '★'.repeat(u.lvl))),
        h('div', { class: 'tip-text' }, `攻击 ${u.atk}　生命 ${u.hp}/${u.maxHp}`),
        h('div', { class: 'tip-text' }, expeditionText(u.id, unitEdition, u.lvl)),
        s.drill && s.coreId === u.id && u.side === 0
          ? h(
              'div',
              { class: 'tip-text' },
              '专长 · 二级战法触发时，若在场且未沉默，' + specialists[s.drill.id].text + '。',
            )
          : null,
        passive ? h('div', { class: 'tip-text' }, passive) : null,
        u.lvl === 3 && d.lv3 && d.lv3 !== '—'
          ? h('div', { class: 'tip-text' }, '三星 · ' + thirdStar(u.id, unitEdition))
          : null,
        statuses ? h('div', { class: 'tip-text' }, statuses) : null,
      );
      sfx.click();
      showTip(tip, p.x, p.y, 'below', toStage(b.left, b.top).y, null, el);
      return true;
    }
    const action = actions(game).find((a) => a.skill === skill && a.target === uid);
    if (action) {
      sfx.click();
      void advance(action);
    }
    return true;
  };

  // 只向播放器投递本窗口新增的事件。恢复时直接使用真实快照，保留旧日志供战报查看。
  async function playFrom(index: number, initial: ReturnType<typeof snapshot>, entering = false) {
    render();
    if (entering) {
      const { init, initOrder } = initialOf(initial);
      await player.begin(init, initOrder);
      if (disposed) return;
    }
    const converter = new LogConverter(initial, {
      skills: hero.skills,
      transfer: (e, next) => transfer(game, e, next),
    });
    await player.playEvents(converter.convert(s.log.slice(index)));
    if (disposed) return;
    const now = initialOf(snapshot(s));
    await player.reconcile(now.init, now.initOrder);
    if (disposed) return;
    busy = false;
    preview = s.result ? undefined : threatPreview(game);
    render();
  }

  async function advance(action?: Action) {
    if (busy || disposed || s.result || report) return;
    hideTip();
    busy = true;
    hold = false;
    skill = -1;
    wait = undefined;
    comparisons.clear();
    const index = s.log.length;
    const before = snapshot(s);
    step(game, action);
    onCheckpoint();
    await playFrom(index, before);
  }

  document.addEventListener('visibilitychange', onVisibility);
  const opening = !s.round && !s.stats.heroActions && s.log.length > 0;
  void playFrom(opening ? 1 : s.log.length, opening ? s.log[0].snap : snapshot(s), true);
  return {
    el,
    dispose() {
      disposed = true;
      document.removeEventListener('visibilitychange', onVisibility);
      window.clearTimeout(timer);
      player.stop();
      scene.dispose();
    },
  };
}
