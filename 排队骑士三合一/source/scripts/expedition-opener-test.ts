import { CARDS } from '../src/core/v2/cards';
import { selectableNodeIds } from '../src/core/v2/run';
import { advance, CFG, createBattle, startBattle } from '../src/core/v2/engine';
import { openers, starter } from '../src/expedition/openers';
import {
  acquire,
  battle,
  begin,
  enter,
  grow,
  invitation,
  invite,
  launch,
  previewInvitation,
  refresh,
  startExpedition,
} from '../src/expedition/rules';
import { decodeSession } from '../src/expedition/session';
import { firstThreat } from '../src/expedition/scout';
import { opening } from '../src/expedition/tryout';
import { step } from '../src/trial/game';

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
function setup(ids: string[], edition: 28 | 29 = 29) {
  const c = edition === 29 ? startExpedition(410, 0) : begin(410, 0, 'veteran', 'cover', 'normal', 'aid', 28);
  const r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.team = ids.map((id, i) => ({ id, uid: i + 1, xp: 1, lvl: 1 }));
  r.nextUid = ids.length + 1;
  r.xp = 1;
  r.gold = 9;
  return c;
}
for (const o of openers) {
  const c = setup([o.lead, 'sworn']);
  const copy = JSON.stringify(c);
  const picks = previewInvitation(c, 1);
  check(picks.length === 2 && picks.includes(o.partner) && starter(o.partner, [o.lead]) === o, '两条路线 ' + o.lead);
  check(copy === JSON.stringify(c), '预览消耗资源');
  check(grow(c, 1, 'xp') && invitation(c, o.lead).join() === picks.join(), '实际引荐与预览不符');
  const saved = decodeSession(JSON.stringify({ c, version: 1 }))!.c;
  check(invite(saved, o.lead, o.partner) && refresh(saved), '选牌、刷新');
  const r = saved.run;
  const cost = r.shop[saved.invitationSlot].price,
    before = r.gold;
  check(acquire(saved, saved.invitationSlot, []) && r.gold === before - cost, '实付招募');
  check(r.team.at(-1)?.lvl === (CARDS[o.partner].tier === 1 ? 2 : 1), '引荐等级 ' + o.partner);
}
const stale = setup(['squire', 'sworn']);
check(grow(stale, 1, 'xp') && invite(stale, 'squire', 'recruit'), '选新兵');
stale.run.shop[0] = { id: 'recruit', price: 3 };
check(acquire(stale, 0, []) && acquire(stale, stale.invitationSlot, []), '先买同名');
check(
  [...stale.run.team, ...stale.run.hand].filter((u) => u.id === 'recruit').every((u) => u.lvl === 1),
  '同名不升二星',
);
const later = setup(['snowchaser', 'beetle', 'sworn']);
later.run.act = 1;
later.run.tavernTier = 2;
check(previewInvitation(later, 3).includes('drake'), '二幕甲虫冻阵后续');
function play(ids: string[], modern = true, lv3 = false) {
  const s = createBattle(
    ids.map((id) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1, lvl: lv3 ? 3 : 1 })),
    [{ id: 'exp_centurion', scale: 3, atkScale: 1 }],
    413,
    { runMode: true, expedition: true },
  );
  s.reinforced = s.tactics = true;
  if (modern) s.forks = true;
  startBattle(s);
  for (let i = 0; i < 8 && !s.result; i++) advance(s);
  return s;
}
const action = (ids: string[], label: string, modern = true) =>
  play(ids, modern).log.filter((e) => e.t === 'attack' && e.label === label);
const shield = ['squire', 'recruit'];
check(action(shield, '援击').length === 1 && action(shield, '格挡反击').length === 1, '相邻援击和自身反击各一次');
check(!action(shield, '援击', false).length && !action(['squire', 'sworn', 'sworn', 'recruit'], '援击').length, '旧版与隔位');
check(play(['squire', 'whistler']).log.filter((e) => e.t === 'coverShot').length === 1, '格挡充能');
check(!play(['squire', 'ninemoons', 'whistler']).log.some((e) => e.t === 'coverShot'), '继承后没有充能条');
const frost = ['beetle', 'sworn', 'snowchaser', 'voice', 'fox'];
check(play(frost, true, true).log.filter((e) => e.t === 'iceguard').length === 1, '三星满阵各限一次');
for (const ids of [frost.slice(0, -1), [...frost].reverse()])
  check(!play(ids).log.some((e) => e.t === 'iceguard'), '留空或甲虫不在队首');
check(!opening(setup(frost, 28), false).effects.some((e) => e.includes('护住')), '28 无冰甲');
const old = setup(shield, 28);
check(!previewInvitation(old, 1).length && !battle(old, launch(old)).s.forks, '旧局兼容');
const coverage = setup(['sworn', 'wall', 'whistler']);
const g = battle(coverage, launch(coverage));
g.cycle = [null, { source: g.s.units[g.s.lines[1][0]].id, name: '试射', effect: 'arrow', aim: 'tail', power: 3 }];
const before = JSON.stringify(g),
  cue = firstThreat(g);
check(cue?.round === 2 && cue.target === '盾墙卫士' && before === JSON.stringify(g), '援护或预演写入正式状态');
step(g);
step(g);
check(
  g.s.log.some((e) => e.t === 'intent' && (e.targets as number[])[0] === cue.units[0].uid),
  '实际落点偏离预览',
);
console.log('八个起步组合、训练与购买、旧版、进阶、格挡援击、满阵和战前落点验证通过');
