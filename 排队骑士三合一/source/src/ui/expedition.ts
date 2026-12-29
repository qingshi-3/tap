import { needsRoute } from '../expedition/routes';
import { drills, needsDrill } from '../expedition/drills';
import { needsGreaterTrinket, needsLesserTrinket } from '../expedition/trinkets';
import { CARDS } from '../core/v2/cards';
import { currentNode, leaveTavernNode } from '../core/v2/run';
import { enter, prepareMap, sentries, settle } from '../expedition/rules';
import { finishFight, saveSession, startFight, type ExpeditionSession } from '../expedition/session';
import { retryHint } from '../expedition/retry';
import { pickScene } from '../qb/battleScenes';
import type { FX } from '../qb/fx';
import { expeditionBattle } from './expeditionBattle';
import { expeditionMap, expeditionReward } from './expeditionMap';
import { expeditionPrep } from './expeditionPrep';

interface Host {
  fx: FX;
  show: (el: HTMLElement, dispose: () => void) => void;
  title: () => void;
  end: () => void;
  storageError: () => void;
}

export function playExpedition(host: Host, session: ExpeditionSession) {
  const { c } = session;
  const r = c.run;
  let warned = false;
  const checkpoint = () => {
    if (saveSession(session)) warned = false;
    else if (!warned) {
      warned = true;
      host.storageError();
    }
  };
  function render() {
    if (r.phase === 'won' || r.phase === 'lost') {
      host.end();
      return;
    }
    // 动画结束、双击和退出后回调都只接受当前屏幕的一次跳转。
    let live = true;
    const next = (change?: () => void) => {
      if (!live) return;
      live = false;
      change?.();
      render();
    };
    const title = () => {
      if (!live) return;
      live = false;
      checkpoint();
      host.title();
    };
    const save = () => {
      if (live) checkpoint();
    };
    let screen: { el: HTMLElement; dispose: () => void };
    switch (r.phase) {
      case 'map':
        screen =
          needsDrill(c) || needsRoute(c) || needsLesserTrinket(c) || needsGreaterTrinket(c)
            ? expeditionReward(host.fx, c, () => next(), title)
            : expeditionMap(host.fx, c, (id) => next(() => enter(c, id)), title);
        break;
      case 'reward':
        screen = expeditionReward(host.fx, c, () => next(() => prepareMap(c)), title);
        break;
      case 'prep':
        screen = expeditionPrep(
          host.fx,
          c,
          (tip, support) => {
            session.lastTip = tip;
            session.plannedSupply = support || undefined;
            save();
          },
          (supply) => next(() => startFight(session, supply)),
          () => next(() => leaveTavernNode(r)),
          title,
          session.lastTip,
          session.plannedSupply,
        );
        break;
      case 'battle':
        screen = expeditionBattle(
          host.fx,
          session.game!,
          save,
          () => next(() => finishFight(session)),
          title,
          pickScene({ act: r.act, turn: r.battlesDone + 1, boss: currentNode(r)?.bossId }),
          (result) => {
            // 使用与正式结算相同的规则预览得失。只有点击继续才推进存档。
            const tip = retryHint(c, session.game!, session.supply);
            const preview = structuredClone(c);
            settle(preview, result, session.game!.s);
            const after = preview.run;
            if (tip && after.phase === 'prep') session.lastTip = tip;
            const route = {
              won: '三幕通关',
              lost: '远征结束',
              prep: '重新整备，再战首领',
              reward: '选择战利品',
              map: '继续行军',
              battle: '',
            };
            return (
              [
                after.lives < r.lives ? `生命 −${r.lives - after.lives}，剩 ${after.lives} 心` : '',
                after.phase !== 'lost' && after.phase !== 'won' ? `军饷 +${after.gold - r.gold} 金` : '',
                after.xp > r.xp ? `经验 +${after.xp - r.xp}` : '',
                preview.chassisBroken && !c.chassisBroken ? '再战时底盘生命 −18%' : '',
                preview.drill && preview.drill.rank !== c.drill?.rank
                  ? drills[preview.drill.id].name + '升至 ' + preview.drill.rank + ' 级'
                  : '',
                ...sentries(c, session.game!.s).map(
                  (u) => (u.id === 'beetle' ? '甲虫' : '侍从') + '历练 +1/+1（' + ((u.guard ?? 0) + 1) + '/2）',
                ),
                ...(c.edition === 36
                  ? [
                      (preview.wolfBonus?.atk ?? 0) > (c.wolfBonus?.atk ?? 0) ||
                      (preview.wolfBonus?.hp ?? 0) > (c.wolfBonus?.hp ?? 0)
                        ? `霜狼常驻 +${(preview.wolfBonus?.atk ?? 0) - (c.wolfBonus?.atk ?? 0)}/+${(preview.wolfBonus?.hp ?? 0) - (c.wolfBonus?.hp ?? 0)}`
                        : '',
                      ...after.team.flatMap((au) => {
                        const bu = r.team.find((x) => x.uid === au.uid);
                        const da = (au.bonusAtk ?? 0) - (bu?.bonusAtk ?? 0);
                        const dh = (au.bonusHp ?? 0) - (bu?.bonusHp ?? 0);
                        return da || dh ? [`${CARDS[au.id].name}永久 +${da}/+${dh}`] : [];
                      }),
                    ]
                  : []),
                route[after.phase],
              ]
                .filter(Boolean)
                .join(' · ') + (tip ? '　' + tip : '')
            );
          },
          c.edition,
        );
        break;
    }
    host.show(screen.el, () => {
      live = false;
      screen.dispose();
    });
    checkpoint();
  }
  render();
}
