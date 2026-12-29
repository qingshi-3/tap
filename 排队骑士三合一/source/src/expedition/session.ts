import { specialist } from './regions';
import { drills } from './drills';
import { currentNode, V2_DIFFS, type DiffId } from '../core/v2/run';
import { CARDS } from '../core/v2/cards';
import type { Game } from '../trial/game';
import { practiceCap, battle, launch, settle, startExpedition, type Campaign } from './rules';

export const EXPEDITION_KEY = 'pdqs3_expedition';
export const difficulties: DiffId[] = ['normal', 'hard', 'nightmare'];
export interface ExpeditionSession {
  version: 1;
  c: Campaign;
  game?: Game;
  supply?: boolean;
  plannedSupply?: boolean;
  lastTip?: string;
}

export function newSession(seed: number, hero: number, difficulty: number): ExpeditionSession {
  return { version: 1, c: startExpedition(seed, hero, difficulties[difficulty]) };
}

export function startFight(session: ExpeditionSession, support: boolean) {
  const encounter = launch(session.c, support);
  session.game = battle(session.c, encounter);
  session.supply = !!encounter.supply;
  delete session.lastTip;
  delete session.plannedSupply;
}

export function finishFight(session: ExpeditionSession) {
  const result = session.game?.s.result;
  if (!result) throw Error('战斗尚未结束');
  settle(session.c, result, session.game!.s);
  delete session.game;
  delete session.supply;
}

// 战斗只在指令窗口或战果确定时存盘，保留整段战报供重进后复盘。
export function decodeSession(raw: string): ExpeditionSession | null {
  try {
    const session: ExpeditionSession = JSON.parse(raw);
    const { version, c, game } = session;
    const r = c.run;
    if (
      version !== 1 ||
      (c.edition !== undefined &&
        c.edition !== 27 &&
        c.edition !== 28 &&
        c.edition !== 29 &&
        c.edition !== 30 &&
        c.edition !== 31 &&
        c.edition !== 32 &&
        c.edition !== 33 &&
        c.edition !== 34 &&
        c.edition !== 35 &&
        c.edition !== 36) ||
      (c.edition === 36 &&
        (!Array.isArray(c.activeFactions) ||
          c.activeFactions.length !== 4 ||
          !Array.isArray(c.restingFactions) ||
          c.restingFactions.length !== 2)) ||
      (c.veteranInvite !== undefined &&
        ((c.edition ?? 26) < 32 ||
          r.act !== 1 ||
          c.veteranInvite !== c.invitedId ||
          CARDS[c.veteranInvite]?.tier !== 3 ||
          !c.previousOffers?.includes(c.veteranInvite))) ||
      (c.previousOffers !== undefined &&
        ((c.edition ?? 26) < 32 ||
          !Array.isArray(c.previousOffers) ||
          c.previousOffers.length > 2 ||
          new Set(c.previousOffers).size !== c.previousOffers.length ||
          c.previousOffers.some((id) => typeof id !== 'string' || !Object.hasOwn(CARDS, id)))) ||
      (c.drill !== undefined &&
        ((c.edition ?? 26) < 33 ||
          !r.act ||
          !Object.hasOwn(drills, c.drill.id) ||
          ![0, 1, 2].includes(c.drill.rank) ||
          'used' in c.drill)) ||
      ((c.edition ?? 26) >= 34 &&
        c.edition !== 36 &&
        r.act === 2 &&
        (!c.drill || (!c.finalRoute && (r.layer !== -1 || r.currentNodeId || r.phase !== 'map')))) ||
      (c.finalRoute !== undefined && ((c.edition ?? 26) < 34 || r.act !== 2 || c.finalRoute !== c.drill?.id)) ||
      (c.chassisBroken !== undefined &&
        ((c.edition ?? 26) < 34 ||
          c.chassisBroken !== true ||
          (currentNode(r)?.bossId !== 'decepticle' && currentNode(r)?.bossId !== 'v4_decepticle') ||
          !c.attempt)) ||
      r.shop.some((o) => o.route !== undefined && ((c.edition ?? 26) < 34 || !Object.hasOwn(drills, o.route))) ||
      (c.honorAct !== undefined && ((c.edition ?? 26) < 30 || ![1, 2].includes(c.honorAct) || c.honorAct > r.act)) ||
      (session.supply !== undefined && typeof session.supply !== 'boolean') ||
      (session.plannedSupply !== undefined && typeof session.plannedSupply !== 'boolean') ||
      (session.lastTip !== undefined && typeof session.lastTip !== 'string') ||
      ![0, 1, 2].includes(c.hero) ||
      !V2_DIFFS[r.diff] ||
      !['map', 'prep', 'battle', 'reward'].includes(r.phase) ||
      ![0, 1, 2].includes(r.act) ||
      !Array.isArray(c.trained) ||
      !r.team.length ||
      !r.nodes.length ||
      (r.phase !== 'map' && !currentNode(r)) ||
      (r.phase === 'reward' && !r.rewardQueue.length) ||
      (c.pending !== undefined && (r.phase !== 'prep' || !r.team.some((u) => u.uid === c.pending && u.lvl > 1))) ||
      [...r.team, ...r.hand].some(
        (u) => !CARDS[u.id] || (u.guard !== undefined && (u.guard > practiceCap(c, u) || ![1, 2].includes(u.guard))),
      )
    )
      return null;
    if (r.phase === 'battle') {
      if (
        !game ||
        game.hero !== c.hero ||
        !game.s.expedition ||
        !!game.s.mastery !== (c.edition ?? 26) >= 30 ||
        (game.s.packReserve !== undefined &&
          ((c.edition ?? 26) < 34 || c.drill?.id !== 'pack' || typeof game.s.packReserve !== 'boolean')) ||
        (game.s.primeScale !== undefined &&
          (!c.chassisBroken ||
            game.s.primeScale !== currentNode(r)?.enemy?.find((u) => u.id === 'mech_sword' || u.id === 'v4_mech_sword')?.scale)) ||
        !!game.s.alliances !== (c.edition ?? 26) >= 33 ||
        game.s.coreId !== (c.edition === 35 && c.drill?.rank === 2 ? specialist(c, c.drill.id) : undefined) ||
        game.s.drill?.id !== c.drill?.id ||
        game.s.drill?.rank !== c.drill?.rank ||
        (game.s.drill !== undefined && (!c.drill || (game.s.drill.used !== undefined && game.s.drill.used !== true))) ||
        !!game.s.foxfire !== (c.edition ?? 26) >= 32 ||
        Array.isArray(game.s.roster) !== (c.edition ?? 26) >= 31 ||
        (game.s.roster &&
          (!game.s.roster.length ||
            new Set(game.s.roster).size !== game.s.roster.length ||
            game.s.roster.some((uid, i) => !r.team.some((u) => u.uid === uid && u.id === game.s.units[i + 1]?.id)))) ||
        (game.s.blockedBy !== undefined &&
          (!Array.isArray(game.s.blockedBy) ||
            new Set(game.s.blockedBy).size !== game.s.blockedBy.length ||
            game.s.blockedBy.some((uid) => !Number.isSafeInteger(uid) || !game.s.roster?.[uid - 1]))) ||
        !game.s.log.length ||
        !game.cycle?.length ||
        game.s.lines.length !== 2 ||
        game.s.lines.flat().some((uid) => !CARDS[game.s.units[uid].id]) ||
        game.s.phase !== (game.s.result ? 'end' : 'window')
      )
        return null;
    } else if (game) return null;
    return session;
  } catch {
    return null;
  }
}

export function readSession(): { session: ExpeditionSession | null; damaged: boolean } {
  try {
    const raw = localStorage.getItem(EXPEDITION_KEY);
    const session = raw ? decodeSession(raw) : null;
    return { session, damaged: !!raw && !session };
  } catch {
    return { session: null, damaged: false };
  }
}

export function saveSession(session: ExpeditionSession | null, backup = false) {
  try {
    if (backup) {
      const raw = localStorage.getItem(EXPEDITION_KEY);
      if (raw) localStorage.setItem(EXPEDITION_KEY + '_backup', raw);
    }
    if (session) localStorage.setItem(EXPEDITION_KEY, JSON.stringify(session));
    else localStorage.removeItem(EXPEDITION_KEY);
    return true;
  } catch {
    return false;
  }
}
