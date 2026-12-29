import { needsRoute, takeRoute } from '../src/expedition/routes';
import { chooseDrill, needsDrill, drillFit, drillOffers } from '../src/expedition/drills';
import { currentNode, leaveTavernNode, teamSlotsUsed, maxTeamSlots, type DiffId } from '../src/core/v2/run';
import { CARDS } from '../src/core/v2/cards';
import { step, actions, pauseForOrder, type Game, type Action } from '../src/trial/game';
import {
  begin,
  enter,
  launch,
  settle,
  battle,
  type Campaign,
  type Market,
  type Pace,
  type Economy,
} from '../src/expedition/rules';
import { prepare, reward, chooseNode, type Build, type Visit, type Route, type Arrange } from './expedition-bot';
import { readRound } from './trial-policy';
import { affinity } from '../src/expedition/links';

export type Control = 'read' | 'blind' | 'auto' | 'pause' | 'mash' | 'rescue';
export interface Config {
  // 仅供配对对照在进入首个节点前选规则，沿用同一套选牌、站位、出招逻辑。
  edition?: Campaign['edition'];
  finale?: (c: Campaign) => number;
  doctrine?: (c: Campaign) => void;
  observe?: (g: Game) => void;
  setup?: (c: Campaign) => void;
  entered?: (c: Campaign) => void;
  beforeLaunch?: (c: Campaign) => void;
  onField?: (visit: Visit, uids: number[]) => void;
  afterFight?: (c: Campaign, f: Fight) => void;
  crown?: Campaign['crown'];
  audit?: boolean;
  arrange: Arrange;
  economy: Economy;
  market: Market;
  build: Build;
  relicBuild?: Build;
  pace: Pace;
  control: Control;
  path: Route;
  diff: DiffId;
}
export interface Fight {
  audit?: { noCrown?: boolean; noRelay: boolean; eligible: boolean; swaps: boolean[]; assistedSwaps: boolean[] };
  act: number;
  layer: number;
  name: string;
  kind: string;
  retry: boolean;
  hero: number;
  tier: number;
  gold: number;
  benched: string[];
  ids: string[];
  levels: number[];
  relics: string[];
  synergy: number;
  uses: number;
  decisions: number;
  rounds: number;
  auto: boolean;
  win: boolean;
  draw: boolean;
  clipped: number;
  spells: number;
  spawned: number;
  combos: number;
  relay: number;
  p2: boolean;
}
export function runBattle(g: Game, mode: Control, log?: string[], observe?: Config['observe']) {
  const s = g.s;
  let uses = 0,
    decisions = 0,
    clips = 0,
    spells = 0,
    spawned = 0,
    combos = 0,
    relay = 0,
    p2 = false;
  function record() {
    observe?.(g);
    for (const e of s.log) {
      const src = s.units[Number(e.src ?? e.uid)];
      if (e.t === 'chaincap') clips++;
      if (e.t === 'attack' && e.label === '接力') relay++;
      if (e.t === 'phase2') p2 = true;
      if (e.t === 'cast' && src?.side === 0 && !['爆破', '血祭', '血债'].includes(String(e.label))) spells++;
      if (e.t === 'summon' && s.units[Number(e.uid)]?.side === 0) spawned++;
      if (e.t === 'attack' && src?.side === 0 && e.label !== 'clash' && e.label !== '接力') combos++;
      if (
        log &&
        [
          'devour',
          'buff',
          'command',
          'relay',
          'hit',
          'damage',
          'attack',
          'death',
          'intent',
          'cast',
          'deathrattle',
          'summon',
          'summonFail',
          'phase2',
          'end',
          'insert',
          'redirect',
        ].includes(e.t)
      ) {
        const u = s.units[Number(e.uid)];
        log.push(
          [
            e.round,
            e.t,
            e.skill ?? '',
            e.label ?? e.kind ?? e.cause ?? '',
            src && src !== u ? CARDS[src.id].name : '',
            u && CARDS[u.id].name,
            e.n ?? e.dmg ?? (e.t === 'buff' ? String(e.atk) + '/' + String(e.hp) : ''),
            e.result ?? '',
          ]
            .join(' ')
            .trim(),
        );
      }
    }
    s.log = [];
  }
  record();
  while (!s.result) {
    if (s.round >= 30) throw Error('战斗超时');
    const opts = mode === 'auto' ? [] : actions(g);
    let action: Action | undefined;
    if (opts.length && (mode !== 'pause' || pauseForOrder(g))) {
      decisions++;
      action = mode === 'mash' ? (opts.find((x) => x.skill === 1) ?? opts[0]) : readRound(g, opts, mode === 'blind');
    }
    if (action) uses++;
    step(g, action);
    record();
  }
  if (uses !== s.stats.heroActions || g.stock < 0 || s.depth !== 0 || s.phase !== 'end') throw Error('战斗状态异常');
  return {
    uses,
    decisions,
    rounds: s.round,
    win: s.result === 'win',
    draw: s.result === 'draw',
    clipped: clips,
    spells,
    spawned,
    combos,
    relay,
    p2,
  };
}
export function runOne(seed: number, hero: number, config: Config, trace?: unknown[]) {
  const { market, build, pace, control, path, diff } = config;
  const c = begin(seed, hero, market, pace, diff, config.economy, config.edition),
    r = c.run;
  if (config.crown) c.crown = config.crown;
  config.setup?.(c);
  const fights: Fight[] = [],
    shops: Visit[] = [],
    nodes: string[] = [],
    supplies: { act: number; id: string; position: number; duplicate: boolean }[] = [];
  for (let i = 0; r.phase !== 'won' && r.phase !== 'lost'; i++) {
    if (
      i >= 120 ||
      r.gold < 0 ||
      r.xp < 0 ||
      teamSlotsUsed(r) > maxTeamSlots(r) ||
      !r.team.length ||
      new Set([...r.team, ...r.hand].map((u) => u.uid)).size !== r.team.length + r.hand.length
    )
      throw Error('旅程异常 ' + r.currentNodeId);
    if (r.phase === 'map') {
      if (needsDrill(c)) {
        if (config.doctrine) config.doctrine(c);
        else chooseDrill(c, drillOffers(c).sort((a, b) => drillFit(c, b) - drillFit(c, a))[0]);
      }
      if (needsRoute(c) && !takeRoute(c, config.finale?.(c) ?? 0)) throw Error('终幕选择无效');
      const next = chooseNode(c, path);
      nodes.push(next);
      enter(c, next);
      config.entered?.(c);
    } else if (r.phase === 'reward') {
      const offered = reward(c, build, config.relicBuild);
      if (offered) supplies.push(offered);
    } else if (r.phase === 'prep') {
      const v = prepare(c, build, config.arrange);
      shops.push(v);
      if (trace) trace.push({ node: r.currentNodeId, shop: v, remaining: r.gold });
      if (r.tavernMode) {
        leaveTavernNode(r);
        continue;
      }
      const node = currentNode(r)!;
      config.beforeLaunch?.(c);
      const l = launch(c, node.kind === 'boss' && (r.act > 0 || r.lives < 3));
      const g = battle(c, l);
      const mine = l.mine.map((u) => u.id);
      if (config.onField) {
        // V3.0 还没有历练名册。按压制后的次序还原实际出战的队员。
        const field: number[] = [];
        for (const u of r.team) {
          const next = l.mine[field.length];
          if (next?.id === u.id && next.lvl === u.lvl) field.push(next.rosterUid ?? u.uid);
        }
        if (field.length !== l.mine.length) throw Error('出战名单不一致');
        config.onField(v, field);
      }
      const shadow = runBattle(structuredClone(g), 'auto');
      const log: string[] | undefined = trace ? [] : undefined;
      let audit: Fight['audit'];
      const without: string[] | undefined = trace ? [] : undefined;
      if (config.audit || trace) {
        const clone = structuredClone(g);
        delete clone.s.relay;
        const noRelay = runBattle(clone, 'auto', without).win;
        const swaps: boolean[] = [],
          assistedSwaps: boolean[] = [];
        for (let j = 0; j + 1 < l.mine.length; j++) {
          const roster = [...l.mine];
          [roster[j], roster[j + 1]] = [roster[j + 1], roster[j]];
          const other = battle(c, { ...l, mine: roster });
          swaps.push(runBattle(structuredClone(other), 'auto').win);
          if (node.kind === 'boss' && !c.attempt)
            assistedSwaps.push(runBattle(other, control === 'rescue' ? (swaps.at(-1) ? 'auto' : 'read') : control).win);
        }
        const noCrown = l.relics.includes('r_twincrown')
          ? runBattle(battle(c, { ...l, relics: l.relics.filter((id) => id !== 'r_twincrown') }), 'auto').win
          : undefined;
        audit = { noCrown, noRelay, eligible: !!g.s.relay, swaps, assistedSwaps };
      }
      const withRelay: string[] | undefined = trace ? [] : undefined;
      if (trace) runBattle(structuredClone(g), 'auto', withRelay);
      const p = runBattle(g, control === 'rescue' ? (shadow.win ? 'auto' : 'read') : control, log, config.observe);
      if (p.uses === 0 && (shadow.win !== p.win || shadow.draw !== p.draw)) throw Error('重演不同');
      const f: Fight = {
        audit,
        act: r.act,
        layer: r.layer,
        name: node.bossId ?? node.enemyName!,
        kind: node.kind,
        retry: c.attempt > 0,
        hero,
        tier: r.tavernTier,
        gold: r.gold,
        ids: mine,
        benched: l.benched ?? [],
        levels: l.mine.map((u) => u.lvl ?? 1),
        relics: [...r.relics],
        synergy: mine.reduce((x, id) => x + affinity(id, mine), 0) / mine.length,
        ...p,
        auto: shadow.win,
      };
      fights.push(f);
      if (trace) trace.push({ battle: f, log, withRelay, without });
      settle(c, g.s.result!, g.s);
      config.afterFight?.(c, f);
    } else throw Error('卡在 ' + r.phase);
  }
  if (r.phase === 'won' && (nodes.length !== 21 || fights.filter((f) => f.kind === 'boss' && f.win).length !== 3))
    throw Error('未打完三幕');
  return { seed, hero, win: r.phase === 'won', hearts: r.lives, act: r.act, nodes, shops, supplies, fights };
}
export type Journey = ReturnType<typeof runOne>;
