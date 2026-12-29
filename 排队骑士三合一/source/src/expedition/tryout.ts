import { mixFor } from './mix';
import type { BattleState } from '../core/v2/types';
import { API } from '../core/v2/engine';
import { firstThreat } from './scout';
import { CARDS } from '../core/v2/cards';
import { canAddToTeam, maxHandSize, moveTeamUnit, type RunUnit } from '../core/v2/run';
import { practiceCap, acquire, battle, launch, type Campaign } from './rules';

const title = (id: string) => CARDS[id].name;

// 试阵只模拟买新单位。合入、卖人仍由原版入口处理。巨型可以换下一名巨型或两名单格。
export function trialChoices(c: Campaign, slot: number): number[][] {
  const r = c.run,
    o = r.shop[slot];
  if (
    r.phase !== 'prep' ||
    r.tavernMode ||
    c.pending !== undefined ||
    !o ||
    o.sold ||
    [...r.team, ...r.hand].some((u) => u.id === o.id)
  )
    return [];
  const options: number[][] = [];
  function add(back: number[]) {
    if (back.length >= r.team.length || r.hand.length + back.length > maxHandSize(r)) return;
    const remaining = { ...r, team: r.team.filter((u) => !back.includes(u.uid)) };
    if (c.edition === 36 && CARDS[o.id]?.obstacle && !remaining.team.some((u) => !CARDS[u.id]?.obstacle)) return;
    if (canAddToTeam(remaining, o.id)) options.push(back);
  }
  add([]);
  for (const u of r.team) add([u.uid]);
  if (!options.length && CARDS[o.id].size === 2) {
    for (const [i, a] of r.team.entries()) for (const b of r.team.slice(i + 1)) add([a.uid, b.uid]);
  }
  return options;
}

// 只改变第一次打开试阵时的建议。拖到具体队员、手选回手或点击位置仍以玩家选择为准。
export function trialDefault(c: Campaign, slot: number, choices: number[][], benchUid?: number, supply = false) {
  const r = c.run,
    id = r.shop[slot].id;
  const picked = choices.find((choice) => benchUid !== undefined && choice.includes(benchUid));
  const fallback = picked ?? choices[0];
  if (!fallback || (c.edition ?? 26) < 32 || picked || r.tavernMode) return { back: fallback };
  if (c.edition === 36 && CARDS[id]?.v4) {
    const keep = (back: number[]) => r.team.filter((u) => !back.includes(u.uid));
    const left = keep(fallback);
    if (id === 'v4_kujata') {
      const eggIdx = left.findIndex((u) => u.id === 'v4_egg');
      return { back: fallback, position: eggIdx >= 0 ? eggIdx + 1 : Math.min(1, left.length) };
    }
    if (id === 'v4_oracle' || id === 'v4_vanguard' || id === 'v4_dunecaster') {
      return { back: fallback, position: Math.min(1, left.length) };
    }
    if (id === 'v4_goldob') {
      const chgIdx = left.findIndex((u) => !!CARDS[u.id].charge);
      return { back: fallback, position: chgIdx >= 0 ? chgIdx : 0 };
    }
    if (id === 'v4_seeker') return { back: fallback, position: Math.min(1, left.length) };
    if (id === 'v4_templar') return { back: fallback, position: 0 };
    if (CARDS[id].pos === 'front') return { back: fallback, position: 0 };
    if (CARDS[id].pos === 'back') return { back: fallback, position: left.length };
    return { back: fallback };
  }
  const mix = mixFor(
    id,
    r.team.map((u) => u.id),
    c.edition,
  );
  const partners = id === 'fox' ? ['stepper', 'panda', 'bloodmoon'] : id === 'stepper' || id === 'panda' ? ['fox'] : [];
  const pair = r.team.find((u) => partners.includes(u.id));
  if (!mix && !pair) return { back: fallback };
  const keep = (back: number[]) => r.team.filter((u) => !back.includes(u.uid));
  const candidates = choices.filter((x) =>
    pair
      ? !x.includes(pair.uid)
      : !!mixFor(
          id,
          keep(x).map((u) => u.id),
          c.edition,
        ),
  );
  // 有空位优先全员留队。必须回手时优先保住有培养投入的队员。
  const displaced = (uids: number[]) =>
    r.team.reduce((n, u) => n + (uids.includes(u.uid) ? 10 * u.lvl + u.xp + (u.guard ?? 0) : 0), 0);
  candidates.sort((a, b) => displaced(a) - displaced(b));
  if (!candidates.length) return { back: fallback };
  const back = candidates[0];
  if (pair) return { back, position: keep(back).indexOf(pair) + Number(id === 'fox') };
  if (!mix || r.relics.includes('r_compass')) return { back };
  // 巨型、扩编或压制会改变实际格数。用开战副本检查召狼、协同和吞噬。
  if (['stormkage', 'seeker', 'ninemoons'].includes(id)) {
    for (const option of candidates) {
      const left = keep(option);
      const position =
        id === 'ninemoons' ? left.findIndex((u) => u.id === 'recruit') : id === 'seeker' ? 1 : left.length;
      const move = { back: option, position, slot, id };
      const test = tryRecruit(c, move);
      if (!test) continue;
      const s = battle(test, launch(test, supply)).s;
      const live = s.lines[0].map((uid) => s.units[uid]);
      const fresh = live.find((u) => u.id === id && !u.silenced);
      if (!fresh) continue;
      if (id === 'seeker' && API.targetSlots(s, 0)[1] === fresh) return move;
      if (
        id === 'stormkage' &&
        s.log.some(
          (e) => e.t === 'summon' && s.units[Number(e.src)]?.id === 'snowchaser' && s.units[Number(e.uid)]?.side === 0,
        )
      )
        return move;
      if (
        id === 'ninemoons' &&
        fresh.extra.includes('recruit') &&
        ((c.edition ?? 26) >= 33 || API.ahead(s, fresh)?.id === 'squire')
      )
        return move;
    }
  }
  const ids = keep(back).map((u) => u.id);
  const i = mix.order.indexOf(id),
    before = mix.order[i - 1],
    after = mix.order[i + 1];
  if (id === 'seeker') return { back, position: 1 };
  if (['stormkage', 'wolfraven', 'gravity', 'sunriser'].includes(id)) return { back, position: ids.length };
  return { back, position: after ? ids.indexOf(after) : ids.indexOf(before) + 1 };
}

export function foxHint(s: BattleState) {
  if (!s.foxfire) return '';
  const team = s.lines[0].map((uid) => s.units[uid]),
    front = team[0],
    fox = team[1];
  if (fox?.id !== 'fox' || fox.silenced || !front || front.silenced) return '';
  if (front.id === 'bloodmoon') return '祭司阵亡传功 · 灯笼狐补位按加攻后的攻击施法';
  if (!['panda', 'stepper'].includes(front.id)) return '';
  return '若换到队首 · 补位 ' + fox.atk + ' 点，另有狐火 ' + (fox.atk + fox.lvl) + ' 点（基础法伤）';
}

export interface TrialMove {
  slot: number;
  id: string;
  back: number[];
  position: number;
}
export function tryRecruit(c: Campaign, m: TrialMove) {
  if (
    c.run.shop[m.slot]?.id !== m.id ||
    !trialChoices(c, m.slot).some(
      (choice) => choice.length === m.back.length && choice.every((uid, i) => uid === m.back[i]),
    )
  )
    return;
  const copy = structuredClone(c),
    r = copy.run;
  if (!Number.isInteger(m.position) || m.position < 0 || m.position > r.team.length - m.back.length) return;
  const back = r.team.filter((u) => m.back.includes(u.uid));
  r.team = r.team.filter((u) => !m.back.includes(u.uid));
  r.hand.push(...back);
  const uid = r.nextUid;
  if (!acquire(copy, m.slot, []) || r.team.at(-1)?.uid !== uid) return;
  if (m.position !== r.team.length - 1 && !moveTeamUnit(r, r.team.length - 1, m.position)) return;
  return copy;
}
export function confirmTrial(c: Campaign, m: TrialMove) {
  const copy = tryRecruit(c, m);
  if (!copy) return false;
  // 保留整备、存档和地图共同持有的 run 与节点引用。
  const r = copy.run;
  Object.assign(c.run, { team: r.team, hand: r.hand, shop: r.shop, gold: r.gold, nextUid: r.nextUid });
  c.invitationSlot = copy.invitationSlot;
  c.invitedId = copy.invitedId;
  if (copy.veteranInvite) c.veteranInvite = copy.veteranInvite;
  else delete c.veteranInvite;
  return true;
}

// 只验证这一步能否打出冰爆。敌方放逐、倒序和压制可能改变开场，按当前战斗实算。
export function iceOrderHint(c: Campaign, supply: boolean, s: BattleState) {
  if (!s.tactics || c.pending !== undefined) return '';
  const cast = (state: BattleState, label: string) =>
    state.log.some((e) => e.t === 'cast' && e.label === label && state.units[Number(e.src)]?.side === 0);
  if (!cast(s, '塞壬') || cast(s, '冰爆')) return '';
  const team = c.run.team;
  const from = team.findIndex((u) => u.id === 'drake');
  const to = team.findIndex((u) => u.id === 'snowchaser');
  if (to < 0 || from <= to) return '';
  const copy = structuredClone(c);
  if (!moveTeamUnit(copy.run, from, to)) return '';
  const other = battle(copy, launch(copy, supply)).s;
  return cast(other, '冰爆') ? '霜龙移到追猎者前可追加冰爆' : '';
}

export function opening(c: Campaign, supply: boolean) {
  const copy = structuredClone(c);
  const l = launch(copy, supply),
    g = battle(copy, l),
    s = g.s;
  const name = (uid: unknown) => title(s.units[Number(uid)].id);
  const effects: string[] = [];
  // 压制可能跳过中间的巨型。战斗 uid 只分配给实际上阵的单位。
  const fieldIds: number[] = [];
  for (const unit of copy.run.team) {
    const next = l.mine[fieldIds.length];
    if (next?.id === unit.id && next.lvl === unit.lvl) fieldIds.push(unit.uid);
  }
  if (l.benched?.length) effects.push('休战 ' + l.benched.map(title).join('、'));
  for (const [i, e] of s.log.entries()) {
    const next = s.log[i + 1];
    if (e.t === 'buff' && e.why === 'mentor') effects.push(name(e.src) + '带队 → ' + name(e.uid) + ' +1/+2');
    if (e.t === 'buff' && next?.t === 'deathrattle' && s.units[Number(next.uid)].id === 'bloodmoon')
      effects.push('传功给' + name(e.uid) + ' +' + e.atk + '/+' + e.hp);
    if (e.why === 'inherit') effects.push('吞二星以上新兵获得 1 层格挡，可反击');
    if (
      e.t === 'devour' &&
      s.alliances &&
      s.units[Number(e.src)]?.side === 0 &&
      s.units[Number(e.src)].id === 'ninemoons' &&
      s.units[Number(e.uid)].id === 'recruit' &&
      s.units[Number(e.uid)].lvl === 1
    )
      effects.push('新兵升至二星再吞可得格挡');
    if (e.t === 'iceguard') effects.push('满阵护住队首甲虫');
    if (e.t === 'silence') effects.push(name(e.uid) + '被沉默');
    if (e.t === 'banish') effects.push(name(e.uid) + '被放逐');
    if (e.t === 'move' && e.why === 'knockback') effects.push('击退' + name((e.uids as number[])[0]));
    if (e.t === 'anchored') effects.push('位移被抵挡');
    const actor = s.units[Number(e.src)];
    if (e.t === 'devour' && actor?.side === 0) effects.push(name(e.src) + '吞噬' + name(e.uid));
    if (e.t === 'summonFail' && e.side === 0) effects.push('满阵未召出' + title(String(e.id)));
    if (e.t === 'summon' && s.units[Number(e.uid)].side === 0) {
      const u = s.units[Number(e.uid)];
      effects.push('召出' + title(u.id) + ' ' + u.atk + '/' + u.maxHp);
    }
    if (e.t === 'cast' && actor?.side === 0) effects.push(String(e.label) + '施法 ' + e.n);
    if (e.t === 'move' && e.why === 'pull' && e.side === 1) effects.push('拉来' + name((e.uids as number[])[0]));
    if (e.t === 'stun' && s.units[Number(e.uid)].side === 1) effects.push('冰冻' + name(e.uid));
  }
  const hint = iceOrderHint(c, supply, s);
  if (hint) effects.unshift(hint);
  const team = s.lines[0].map((uid) => s.units[uid]);
  for (const [index, u] of team.entries()) {
    const previous = team[index - 1];
    if (s.forks && !u.silenced) {
      if (
        s.roster &&
        u.id === 'squire' &&
        u.block &&
        team.some((x) => x !== u && x.block && s.roster?.[x.uid - 1]) &&
        !c.attempt
      ) {
        const owner = c.run.team.find((x) => x.uid === s.roster![u.uid - 1]);
        if (owner && (owner.guard ?? 0) < practiceCap(c, owner)) effects.push('侍从和另一名出战队员都格挡可获历练');
      }
      if (s.alliances && u.id === 'vanguard' && API.ahead(s, u)?.id === 'beetle' && !API.ahead(s, u)?.silenced)
        effects.push('反冻成功时先锋给甲虫 2 护盾');
      if (u.id === 'recruit' && API.ahead(s, u)?.block) effects.push('前邻格挡时新兵可援击');
      if (u.id === 'whistler' && index > 0 && team.some((x) => x !== u && x.block))
        effects.push('队友格挡可给射手充能');
    }
    if (u.id === 'seeker' && !u.silenced) {
      const slot = team.slice(0, index).reduce((n, x) => n + x.size, 0);
      effects.push(slot === 1 || (slot === 2 && u.lvl === 3) ? '寻刃者在协同位' : '寻刃者未在协同位');
    }
    if (
      s.tactics &&
      index === 1 &&
      previous &&
      !previous.silenced &&
      !u.silenced &&
      ['panda', 'stepper'].includes(previous.id) &&
      ['fanblade', 'fox'].includes(u.id)
    )
      effects.push(
        (foxHint(s) || '若换到队首可触发' + (u.id === 'fox' ? '狐火' : '突袭')) +
          (s.mastery && previous.id === 'stepper' && previous.lvl === 3 ? '，另得 2 层格挡' : ''),
      );
  }
  const blocks = team.filter((u) => u.block).map((u) => title(u.id) + '×' + u.block);
  if (blocks.length) effects.push('格挡 ' + blocks.join('、'));
  const relay = s.relay ? name(s.relay.lead) + ' → ' + name(s.relay.follower) : '未就绪';
  return {
    relay,
    mentors: s.log
      .filter((e) => e.t === 'buff' && e.why === 'mentor')
      .map((e) => ({ uid: fieldIds[Number(e.src) - 1], name: name(e.uid) })),
    danger: firstThreat(g)?.text,
    effects,
    team: team.map((u) => ({ id: u.id, atk: u.atk, hp: u.hp, block: u.block, shield: u.shield })),
  };
}

export function slotLabel(team: RunUnit[], index: number) {
  const first = team.slice(0, index).reduce((sum, u) => sum + (CARDS[u.id].size ?? 1), 1);
  return CARDS[team[index].id].size === 2 ? first + '–' + (first + 1) : String(first);
}
export function seatName(team: RunUnit[], uid: number) {
  const i = team.findIndex((u) => u.uid === uid);
  return slotLabel(team, i) + '号 ' + title(team[i].id);
}

// 给已上阵的两人一次可选调位。用真实开场验证罗盘、休战与吞噬目标。
// 三星收割者多吞一人，额外目标由玩家手排。
export function pairOrder(c: Campaign, uid: number, supply = false) {
  const r = c.run;
  if ((c.edition ?? 26) < 33 || r.phase !== 'prep' || r.tavernMode || c.pending !== undefined) return;
  const clicked = r.team.find((x) => x.uid === uid);
  if (!clicked) return;
  const frost = ['beetle', 'vanguard'].includes(clicked.id);
  const pair = frost ? ['beetle', 'vanguard'] : ['ninemoons', 'recruit'];
  if (!pair.includes(clicked.id)) return;
  const member = (id: string) => {
    if (id === clicked.id) return clicked;
    const candidates = r.team.filter((u) => u.id === id);
    return candidates.length === 1 ? candidates[0] : undefined;
  };
  const first = member(pair[0]),
    second = member(pair[1]);
  if (!first || !second || (!frost && first.lvl === 3)) return;
  const team = r.team.filter((u) => u !== first && u !== second);
  const escort = !frost && !r.relics.includes('r_compass') && team[0]?.id === 'squire';
  const at = frost ? r.team.slice(0, r.team.indexOf(first)).filter((x) => x !== second).length : Number(escort);
  team.splice(at, 0, first, second);
  if (team.every((u, i) => u === r.team[i])) return;
  const copy = structuredClone({ ...c, run: { ...r, team } });
  const s = battle(copy, launch(copy, supply)).s;
  const source = (uid: unknown) => s.roster?.[Number(uid) - 1];
  const actor = API.line(s, 0).find((x) => source(x.uid) === first.uid && !x.silenced);
  if (!actor) return;
  if (frost) {
    if (!API.line(s, 0).some((x) => source(x.uid) === second.uid && !x.silenced && API.ahead(s, x) === actor)) return;
  } else if (
    !actor.extra.includes('recruit') ||
    !s.log.some((e) => e.t === 'devour' && e.src === actor.uid && source(e.uid) === second.uid)
  )
    return;
  return { team, label: frost ? '先锋跟甲虫' : escort ? '侍从领队吞新兵' : '排首位吞新兵' };
}
