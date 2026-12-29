// 先检查测量工具，再运行昂贵的搜索。独立的正反例不使用推荐评分。
import { CFG, createBattle, startBattle } from '../src/core/v2/engine';
import { RUN_POOL, CARDS } from '../src/core/v2/cards';
import type { Drill, Lvl } from '../src/core/v2/types';
import type { Launch } from '../src/expedition/rules';
import { classify, fired } from './audit-signals';
import plans from './audit-plans.json';
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
function plan(id: string) {
  const p = plans.find((t) => t.id === id);
  check(p, id);
  return p;
}
function fixture(ids: string[], lvl: Lvl = 2, relics: string[] = []): Launch {
  return {
    mine: ids.map((id) => ({ id, lvl })),
    foe: [],
    seed: 2708,
    branches: [],
    relics,
    hero: 'dispatcher',
    regroup: 0,
    runMode: true,
    stage: 2,
  };
}
for (const p of plans) {
  const values = Object.values(p.teams);
  for (const a of values)
    check(
      a.every((id) => RUN_POOL.some((c) => c.id === id)) &&
        new Set(a).size === a.length &&
        a.filter((id) => CARDS[id].size === 2).length <= 1,
      p.id,
    );
  for (const cost of [(id: string) => CARDS[id].tier, (id: string) => CARDS[id].size ?? 1]) {
    check(new Set(values.map((a) => a.reduce((v, id) => v + cost(id), 0))).size === 1, p.id + '预算不一致');
  }
}
const ready = (id: string, ids: string[], lvl: Lvl = 2, r: string[] = []) =>
  classify(plan(id), fixture(ids, lvl, r)).ready;
const pack = plan('pack').teams.S,
  ice = ['drake', 'snowchaser', 'siren', 'seismic'];
check(ready('pack', pack) && !ready('pack', [...pack, 'sworn']), '灵狼留位');
check(!classify(plan('pack'), { ...fixture(pack), affixes: ['suppressor'] }).ready, '压制');
check(
  ready('ice', ice) && !ready('ice', ice, 2, ['r_drum']) && !ready('ice', plan('ice').teams.S),
  '冰爆空位与开战次序',
);
const seek = ['juggernaut', 'seeker', 'talon'];
check(!ready('ambush', seek) && ready('ambush', seek, 3) && !ready('ambush', ['fox', ...seek], 3), '巨型占位');
check(
  ready('counter', plan('counter').teams.S) && !ready('counter', plan('counter').teams.S, 2, ['r_compass']),
  '罗盘吞噬',
);
function opening(id: string, ids: string[], lvl: Lvl = 2) {
  const make = (id: string) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1, lvl });
  const s = createBattle(ids.map(make), ['icegolem', 'squire', 'whistler'].map(make), 2708, {
    expedition: true,
    runMode: true,
  });
  s.reinforced = s.tactics = s.forks = s.mastery = s.foxfire = s.alliances = s.heroActing = true;
  s.drill = { id: plan(id).drill as Drill, rank: 2 };
  startBattle(s);
  const food = s.log.filter((e) => e.t === 'devour').map((e) => s.units[Number(e.uid)].id);
  return { signal: fired(plan(id), s, s.log), food };
}
check(!opening('ice', plan('ice').teams.S).signal && opening('ice', ice).signal, '冰爆实际结算');
check(opening('pack', pack).signal && !opening('pack', [...pack, 'sworn']).signal, '灵狼实际结算');
check(
  opening('legacy', plan('legacy').teams.S, 3).signal && !opening('legacy', plan('legacy').teams.D, 3).signal,
  '传功共鸣',
);
check(opening('harvest', plan('harvest').teams.S, 3).food.join('/') === 'fenrir/shadowdancer', '追猎者误吞');
check(opening('counter', plan('counter').teams.S, 3).food.join('/') === 'recruit/seeker', '收割者误吞');
console.log('阵容预算、战前结构、开场正反例与三星吞噬通过');
