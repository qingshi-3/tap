import { API, CFG, createBattle, startBattle, advance } from '../src/core/v2/engine';
import { selectableNodeIds } from '../src/core/v2/run';
import {
  begin,
  enter,
  honor,
  honorCandidates,
  successors,
  canHonor,
  battle,
  launch,
  settle,
  refresh,
} from '../src/expedition/rules';
import { opening } from '../src/expedition/tryout';
import { decodeSession, startFight } from '../src/expedition/session';
import { battleReport } from '../src/ui/expeditionBattleLog';
function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}
function sample() {
  const c = begin(410, 0, 'veteran', 'cover', 'normal', 'aid', 30);
  const r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.act = 1;
  r.team = ['squire', 'recruit', 'lion'].map((id, i) => ({ uid: 10 + i, id, lvl: 2, xp: 1 }));
  r.hand = ['sunriser', 'fox', 'beetle'].map((id, i) => ({ uid: 20 + i, id, lvl: 2, xp: 0 }));
  r.nextUid = 30;
  r.gold = 3;
  r.shop = ['lion', 'seeker', 'sunriser', 'fox', 'ironcliffe', 'windblade'].map((id) => ({ id, price: 3 }));
  return c;
}
const blocked = (c: ReturnType<typeof sample>, uid = 10, slot?: number) => {
  const snapshot = JSON.stringify(c);
  check(!honor(c, uid, slot) && JSON.stringify(c) === snapshot, '失败交易必须原子化');
};
for (const edition of [undefined, 27, 28, 29] as const) {
  const c = sample();
  c.edition = edition;
  blocked(c);
  blocked(c, 10, 1);
  check(!canHonor(c) && !successors(c).length, '旧存档禁用授勋');
}
{
  const c = sample(),
    r = c.run;
  r.act = 0;
  blocked(c);
  r.act = 1;
  c.pending = 10;
  blocked(c);
  delete c.pending;
  r.gold = 2;
  blocked(c);
  blocked(c, 10, 1);
  r.gold = 3;
  blocked(c, 20);
  blocked(c, 12);
  for (const i of [-1, 0, 2, 3, 4, 9]) blocked(c, 10, i);
  r.shop[1].sold = true;
  blocked(c, 10, 1);
  delete r.shop[1].sold;
  check(honorCandidates(c).length === 2 && successors(c).includes(1), '真实货架候选');
  check(
    honor(c, 10) &&
      r.gold === 0 &&
      r.team[0].lvl === 3 &&
      !r.team[0].xp &&
      r.nextUid === 30 &&
      c.pending === undefined &&
      c.inviteAct === -1,
    '原位三星',
  );
  r.gold = 9;
  blocked(c, 11, 1);
  const saved = decodeSession(JSON.stringify({ version: 1, c }));
  check(saved && !canHonor(saved.c), '重进保留次数');
  const session = { version: 1 as const, c };
  startFight(session, false);
  check(decodeSession(JSON.stringify(session))?.game?.s.mastery, '战斗存档');
  settle(c, 'lose');
  r.phase = 'prep';
  blocked(c, 11);
  r.act = 2;
  check(canHonor(c), '下一幕恢复');
  c.invitedId = 'seeker';
  c.invitationSlot = 1;
  blocked(c, 11, 1);
}
{
  const c = sample(),
    r = c.run;
  r.tavernMode = true;
  r.shop[1].price = 2;
  c.invitedId = 'seeker';
  c.invitationSlot = 1;
  check(
    honor(c, 11, 1) &&
      r.nextUid === 31 &&
      r.team[1].uid === 30 &&
      r.team[1].id === 'seeker' &&
      r.team[1].lvl === 2 &&
      !r.team[1].xp,
    '二星接班',
  );
  check(
    r.gold === 1 && r.shop[1].sold && !c.invitedId && Number(c.invitationSlot) === -1 && r.hand.length === 3,
    '按价、清引荐、无返金、无回手',
  );
  refresh(c);
  check(!canHonor(c), '刷新不重置');
}
{
  const c = sample();
  honor(c, 10);
  const v = opening(c, false);
  check(v.mentors[0].name === '圣殿新兵' && v.mentors[0].uid === 10, '预演受益人');
  const g = battle(c, launch(c));
  check(
    battleReport(g).some((e) => e.text.includes('银卫侍从带队 → 圣殿新兵 +1/+2')),
    '带队战报',
  );
}
{
  const c = sample();
  c.run.shop[2] = { id: 'seeker', price: 3 };
  c.invitationSlot = 1;
  c.invitedId = 'seeker';
  check(!successors(c).includes(1) && successors(c).includes(2), '同名优先普通槽');
  c.run.act = 2;
  blocked(c, 10, 1);
  blocked(c, 10, 2);
}
{
  const c = sample();
  c.run.relics = ['r_compass'];
  honor(c, 11);
  check(opening(c, false).mentors[0].name === '银卫侍从', '罗盘反转');
}
{
  const c = sample();
  c.run.team.length = 1;
  c.run.shop[0] = { id: 'gravity', price: 3 };
  blocked(c, 10, 0);
}
for (const mastery of [true, false]) {
  const s = createBattle(
    ['squire', 'recruit', 'whistler'].map((id) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1, lvl: 3 })),
    [{ id: 'exp_centurion', scale: 30, atkScale: 1 }],
    413,
    { runMode: true, expedition: true },
  );
  s.tactics = s.forks = true;
  s.mastery = mastery;
  startBattle(s);
  API.addBlock(s, s.units[1], 3);
  for (let i = 0; i < 5 && !s.result; i++) advance(s);
  check(s.log.filter((e) => e.t === 'coverShot').length === 1, '射手充能上限');
}
for (const mastery of [true, false]) {
  const s = createBattle(
    ['stepper', 'fox', 'recruit'].map((id) => ({ id, lvl: 3, scale: 1 / CFG.hpScale, atkScale: 1 })),
    [{ id: 'exp_centurion', scale: 30, atkScale: 1 }],
    413,
    { runMode: true, expedition: true },
  );
  s.mastery = mastery;
  s.tactics = true;
  startBattle(s);
  check(s.units[1].shield === (mastery ? 3 : 0), '开战护盾');
  if (mastery) API.addBlock(s, s.units[1], 1);
  else s.units[1].hp--;
  API.buff(s, s.units[2], 2, 0);
  for (let i = 0; i < 6 && !s.result; i++) advance(s);
  check(s.log.filter((e) => e.label === '影步追击' && e.t === 'attack').length === Number(mastery), '影步追击保留旧版');
  if (mastery)
    check(
      s.log.some((e) => e.t === 'block' && e.why === 'step' && e.n === 2 && e.uid === 2 && e.round === 1),
      '挡住一击也换位护住狐',
    );
  check(
    s.log.some((e) => e.t === 'cast' && e.label === '换位狐火' && e.n === (mastery ? 9 : 4)),
    '换位狐火成长',
  );
  const front = createBattle(
    ['squire', 'sworn', 'fox', 'recruit'].map((id) => ({ id, lvl: 3 })),
    [{ id: 'exp_centurion' }],
  );
  front.mastery = mastery;
  startBattle(front);
  check(front.units[3].block === 1 && front.units[4].block === Number(!mastery), '三星格挡范围');
}
for (const count of [1, 2])
  for (const mastery of [true, false]) {
    const s = createBattle(
      [
        { id: 'sworn', scale: 10 },
        { id: 'whistler', lvl: 2 },
      ],
      Array.from({ length: count }, () => ({ id: 'exp_centurion', scale: 20, atkScale: 1 })),
    );
    s.mastery = mastery;
    startBattle(s);
    advance(s);
    advance(s);
    const shot = s.log.find((e) => e.t === 'hit' && e.kind === 'snipe');
    check(shot && shot.raw === s.units[2].atk - Number(mastery), '远征狙击降低攻击，保留旧版伤害');
  }
{
  const s = createBattle(
    [{ id: 'stepper', lvl: 3 }, { id: 'seeker' }],
    [{ id: 'exp_centurion', scale: 20, atkScale: 1 }],
  );
  s.mastery = true;
  startBattle(s);
  API.addBlock(s, s.units[1]);
  advance(s);
  check(s.lines[0][0] === 2 && !s.units[2].block, '无补位技能的换上者不会获得格挡');
}
console.log('授勋的二选一、交易失败、旧版、重进、跨幕、带队与格挡充能通过');
