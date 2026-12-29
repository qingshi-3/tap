// pnpm exec vite-node scripts/expedition-encounters-test.ts
import manifest from '../src/assets/units/manifest.json';
import { CARDS, RUN_POOL } from '../src/core/v2/cards';
import { API, CFG, createBattle, intervention, line, startBattle } from '../src/core/v2/engine';
import { roster, pickEncounter } from '../src/expedition/encounters';
import type { Encounter } from '../src/trial/encounters';
import { forecast, step, teams, type Game } from '../src/trial/game';

function check(value: unknown, message: string): asserts value {
  if (!value) throw Error(message);
}

function launch(e: Encounter, ids = ['sworn', 'sworn', 'sworn']): Game {
  const spec = (id: string) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1 });
  const s = createBattle(
    ids.map(spec),
    e.enemies.map((u) => spec(u.id)),
    1701,
  );
  s.heroActing = true;
  startBattle(s);
  return { s, stage: 0, hero: 0, rule: 0, stock: 3, last: -1, alternate: false, cycle: e.cycle };
}

for (let act = 0; act < 3; act++) {
  for (const elite of [false, true]) {
    const pool = roster.filter((e) => e.act === act && e.kind === (elite ? '精英' : '普通'));
    check(pool.length >= (elite ? 2 : 3), '每幕至少 3 普通、2 精英');
    for (let i = 0; i < pool.length * 3; i++)
      check(pickEncounter(act, elite, i) === pool[i % pool.length], '同幕同类选择偏移');
  }
}

const ids = new Set<string>();
const effects = new Set<string>();
let casts = 0,
  battles = 0;
for (const e of roster) {
  const verify = (value: unknown, issue: string) => check(value, e.name + ' · ' + issue);
  verify(e.act >= 0 && e.act <= 2 && e.kind !== '首领', '幕或敌人类型');
  verify(e.hint && e.enemies.length >= 1 && e.enemies.length <= 4 && e.cycle.some(Boolean), '提示、人数或招式');
  const battle = launch(e);
  for (const [i, u] of e.enemies.entries()) {
    verify(u.id.startsWith('exp_') && !ids.has(u.id), '重复编号 ' + u.id);
    ids.add(u.id);
    const card = CARDS[u.id],
      actor = line(battle.s, 1)[i];
    verify(card?.faction === 'enemy' && card.name === u.name && Object.hasOwn(manifest.units, u.art), '注册和素材');
    verify(actor.id === u.id && actor.atk === u.atk && actor.hp === u.hp && actor.armor === (u.armor ?? 0), '面板');
  }

  for (const [i, t] of e.cycle.entries()) {
    verify(forecast(battle, i) === t && forecast(battle, i + e.cycle.length) === t, '循环预告');
    const g = launch(e);
    g.s.round = i;
    if (!t) {
      step(g);
      verify(
        g.s.log.every((l) => l.t !== 'intent'),
        '空轮出现特殊动作',
      );
      continue;
    }
    casts++;
    effects.add(t.effect);
    verify(t.name && t.power > 0 && Number.isInteger(t.power), '技能名称或数值');
    if (t.effect === 'crush') verify(i > 0 && !e.cycle[i - 1], '高伤狙击前应有准备轮');
    const src = line(g.s, 1).find((u) => u.id === t.source);
    check(src, e.name + ' 缺少发动者 ' + t.source);
    const srcId = src.uid;
    const player = g.s.lines[0];
    const targetIds = {
      self: [srcId],
      front: [player[0]],
      tail: [player[2]],
      second: [player[1]],
      two: player.slice(0, 2),
    };
    for (const mode of ['frozen', 'dead']) {
      const copy = structuredClone(g);
      const s = copy.s,
        enemy = s.units[srcId];
      if (mode === 'frozen') API.freeze(s, enemy);
      else intervention.resolve(s, () => API.injure(s, enemy, enemy.hp, null, 'test'));
      verify(forecast(copy) === null, mode + ' 仍有预告');
      step(copy);
      verify(
        s.log.every((l) => l.t !== 'intent'),
        mode + ' 仍有招式',
      );
    }
    step(g);
    const log = g.s.log.filter((l) => l.t === 'intent');
    verify(log.length === 1 && log[0].src === srcId && log[0].label === t.name, '实际施招与预告不符');
    verify(JSON.stringify(log[0].targets) === JSON.stringify(targetIds[t.aim]), '实际目标与预告不符');
  }

  for (const team of teams) {
    const g = launch(e, team.ids);
    for (let r = 0; r < CFG.maxRounds && !g.s.result; r++) step(g);
    verify(g.s.result && !forecast(g), '未正常结束 ' + team.name);
    battles++;
  }
}
check(
  RUN_POOL.every((c) => !ids.has(c.id)),
  '远征敌人混入玩家卡池',
);
check(effects.size === 6, '特殊意图覆盖不足');
console.log(
  `通过 · ${roster.length} 场遭遇，${ids.size} 个敌方单位，${casts} 个招式的预告、落点、冻结与死亡校验，${battles} 场完整自动战斗`,
);
