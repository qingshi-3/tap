// 各队、敌招、英雄轮流施放；比对完整战报下的真实结算与轻量预演。
import { compareOrder, roundOutcome } from '../src/expedition/orders';
import { actions, create, step, teams, type Game } from '../src/trial/game';
import { encounters } from '../src/trial/encounters';

function check(value: unknown, reason: string): asserts value {
  if (!value) throw Error(reason);
}
function total(g: Game, side: 0 | 1) {
  return g.s.lines[side].reduce((sum, i) => sum + g.s.units[i].shield + g.s.units[i].hp, 0);
}
const attack = (g: Game) => g.s.lines[0].reduce((sum, i) => sum + g.s.units[i].atk, 0);
const rush = create(
  [
    { id: 'squire', lvl: 3 },
    { id: 'stormkage', lvl: 3 },
  ],
  0,
  0,
  0,
  154,
);
rush.s.coreId = 'stormkage';
rush.s.drill = { id: 'rush', rank: 2 };
rush.cycle = [null];
const charge = actions(rush).find((a) => a.skill === 0)!;
check(
  !roundOutcome(rush).specialty && roundOutcome(rush, charge).specialty && !rush.s.drill.used,
  '冲锋触发专长预演不得耗掉战法',
);
let windows = 0,
  choices = 0,
  notes = 0;
const used = new Set<string>();
for (const [stage] of encounters.entries())
  for (const [index, t] of teams.entries())
    for (let hero = 0; hero < 3; hero++) {
      const g = create(
        t.ids.map((id) => ({ id })),
        stage,
        hero,
        0,
        stage * 101 + index,
      );
      g.teamwork = 'duet';
      while (!g.s.result) {
        const legal = actions(g);
        const before = JSON.stringify(g);
        const w = structuredClone(g);
        step(w);
        const wait = roundOutcome(g);
        check(wait.result === w.s.result && wait.ally === total(w, 0) && wait.enemy === total(w, 1), '等候结果');
        for (const uid of g.s.lines[0]) check(wait.fallen.has(uid) === w.s.units[uid].dead, '阵亡标志');
        for (const action of legal) {
          const r = compareOrder(g, action, wait);
          const real = structuredClone(g);
          step(real, action);
          check(
            r.result === real.s.result &&
              r.ally === total(real, 0) - total(w, 0) &&
              r.enemy === total(real, 1) - total(w, 1),
            '行动差异',
          );
          const save = g.s.lines[0].filter(
            (id) => !g.s.units[id].token && !g.s.units[id].obstacle && w.s.units[id].dead && !real.s.units[id].dead,
          );
          if (r.note.startsWith('救')) {
            check(save.length && r.note.startsWith('救' + save.length), '获救人数');
            notes++;
          }
          if (r.note.startsWith('攻')) check(Number(r.note.slice(1)) === attack(real) - attack(w), '督军队伍攻击变化');
          choices++;
          used.add(hero + '-' + action.skill);
        }
        check(JSON.stringify(g) === before, '预演不得改变战斗、号令、战报或随机序列');
        windows++;
        step(g, legal[(g.s.round + stage) % legal.length]);
      }
    }
check(used.size === 6 && notes > 0, '六种指令和救援均需覆盖');
console.log('V3.5 本轮预演通过。' + windows + ' 个等候窗口、' + choices + ' 个目标、' + notes + ' 个救援提示。');
