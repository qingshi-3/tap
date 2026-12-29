import { currentNode, selectableNodeIds } from '../src/core/v2/run';
import { createBattle, CFG, startBattle, advance } from '../src/core/v2/engine';
import { battle, begin, enter, launch, startExpedition } from '../src/expedition/rules';
import { opening, confirmTrial, slotLabel, trialChoices, tryRecruit } from '../src/expedition/tryout';
import { decodeSession } from '../src/expedition/session';
import { comboMoment } from '../src/expedition/highlight';

function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
const equal = (a: unknown, b: unknown, msg: string) =>
  check(JSON.stringify(a) === JSON.stringify(b), msg + ' ' + JSON.stringify(a));
function setup(ids: string[], id: string) {
  const c = startExpedition(410, 0);
  const r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.team = ids.map((id, i) => ({ id, uid: i + 1, lvl: 2, xp: 1 }));
  r.nextUid = ids.length + 1;
  r.shop[0] = { id, price: 3 };
  return c;
}
const c = setup(['sworn', 'bloodmoon', 'fanblade', 'wolfraven', 'fox'], 'ninemoons');
const before = JSON.stringify(c);
const m = { slot: 0, id: 'ninemoons', back: [5], position: 1 };
const trial = tryRecruit(c, m)!;
const forecast = opening(trial, true);
check(
  forecast.effects.includes('九月收割者吞噬血月祭司') && forecast.effects.some((v) => v.includes('传功给扇刃刺客')),
  '显示实际吞噬与传功',
);
check(!opening(tryRecruit(c, { ...m, position: 4 })!, true).effects.some((v) => v.includes('吞噬')), '换到队尾不吞噬');
for (const bad of [{ id: 'fox' }, { back: [7] }, { back: [] }, { back: [2, 2] }, { position: 5 }, { slot: 10 }])
  check(!confirmTrial(c, { ...m, ...bad }), '非法试阵');
check(before === JSON.stringify(c), '预演和拒绝不改原档');
const old = c.run,
  node = currentNode(c.run);
check(
  confirmTrial(c, m) && old === c.run && currentNode(c.run) === node && !confirmTrial(c, m),
  '一次支付，原引用不变',
);
equal(c, trial, '确认结果与预演完全相同');
equal(c.run.hand, [{ id: 'fox', uid: 5, lvl: 2, xp: 1 }], '保留回手队员投资');
check(c.run.gold === 2 && c.run.regroup === 2, '只扣招募费');
const restored = decodeSession(JSON.stringify({ version: 1, c }))!;
const g = battle(restored.c, launch(restored.c, true));
equal(
  g.s.lines[0].map((uid) => {
    const { id, atk, hp, block, shield } = g.s.units[uid];
    return { id, atk, hp, block, shield };
  }),
  forecast.team,
  '预览与真实支援开战一致',
);
const giant = setup(['sworn', 'seeker', 'recruit', 'crawler', 'siren'], 'seismic');
const options = trialChoices(giant, 0);
check(options.length === 10 && options.every((o) => o.length === 2), '巨型可换下两人');
const path = { slot: 0, id: 'seismic', back: [1, 5], position: 0 };
const big = tryRecruit(giant, path)!;
equal(
  big.run.team.map((_, i) => slotLabel(big.run.team, i)),
  ['1–2', '3', '4', '5'],
  '巨型占位',
);
check(
  opening(big, false).effects.some((e) => e.includes('未在协同位')),
  '二星寻刃者被巨型挤到第三格',
);
giant.run.hand = giant.run.team.slice(0, 3).map((u) => ({ ...u, uid: giant.run.nextUid++ }));
check(!trialChoices(giant, 0).length, '手牌只剩一格无法收两人');
const last = setup(['fox'], 'voice');
equal(trialChoices(last, 0), [[]], '独苗上阵');
last.run.act = 2;
last.invitationSlot = 0;
last.invitedId = 'voice';
check(
  confirmTrial(last, { slot: 0, id: 'voice', back: [], position: 0 }) &&
    last.run.team[0].lvl === 2 &&
    last.invitationSlot === -1 &&
    !last.invitedId,
  '二星老兵与引荐占位',
);
const frost = ['drake', 'snowchaser', 'beetle', 'fox', 'siren'];
const b = setup(frost, 'crawler');
check(opening(b, false).effects.includes('冰爆施法 3'), '先冻再满阵');
b.run.team.reverse();
const reversed = JSON.stringify(b);
const notes = opening(b, false).effects;
check(
  !notes.some((x) => x.includes('冰爆施法')) && notes.includes('霜龙移到追猎者前可追加冰爆'),
  '倒序只有第一次法伤，预演调位',
);
check(reversed === JSON.stringify(b), '提示保留本局阵容与种子');
check(!opening({ ...b, edition: 27 }, false).effects.some((x) => x.includes('冰爆')), '旧局不显示冰爆');
b.run.team.pop();
check(!opening(b, false).effects.some((x) => x.includes('冰爆')), '未招到霜龙时不提示');
b.run.team.push({ uid: 1, id: 'drake', lvl: 2, xp: 1 });
currentNode(b.run)!.affixes = ['suppressor'];
check(opening(b, false).effects.includes('休战 霜龙'), '压制时显示实际休战者');
const old27 = begin(410, 0, 'veteran', 'cover', 'normal', 'aid', 27);
enter(old27, [...selectableNodeIds(old27.run)][0]);
check(!battle(old27, launch(old27)).s.tactics, '旧版冒险不改战斗');
function fight(team: string[], modern = true, foe = 'exp_centurion', rounds = 5) {
  const spec = (id: string) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1 });
  const s = createBattle(team.map(spec), [spec(foe)], 12, { expedition: true, runMode: true });
  s.reinforced = true;
  if (modern) s.tactics = true;
  startBattle(s);
  for (let i = 0; i < rounds && !s.result; i++) advance(s);
  return s;
}
const checks: [string[], string, number][] = [
  [['panda', 'fanblade'], '换位突袭', 1],
  [['panda', 'fox'], '换位狐火', 1],
  [['squire', 'recruit'], '格挡反击', 1],
  [frost, '冰爆', 1],
];
for (const [team, label, count] of checks) {
  const a = fight(team),
    old = fight(team, false);
  const got = a.log.filter((e) => e.label === label && ['attack', 'cast'].includes(e.t));
  check(got.length === count && !old.log.some((e) => e.label === label), label + ' 新旧版触发次数 ' + got.length);
  check(comboMoment(a)?.text, label + ' 配合记录');
}
check(!fight(['sworn', 'fanblade']).log.some((e) => e.label === '换位突袭'), '普通补位不算换位');
for (const modern of [true, false]) {
  const death = fight(['nightsorrow', 'shadowdancer'], modern);
  check(death.log.find((e) => e.label === '影舞')?.n === (modern ? 3 : 2), '影舞追击依据亡语者星级');
  const summon = fight(['snowchaser', 'wolfraven'], modern);
  check(summon.log.find((e) => e.label === '狼鸦')?.n === (modern ? 2 : 1), '狼鸦追击依据自身星级');
}
console.log('试阵交易、预演、巨型、支援、旧局和六名单位的新配合通过');
