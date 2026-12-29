import { selectableNodeIds } from '../src/core/v2/run';
import { startBattle, createBattle, line } from '../src/core/v2/engine';
import { alternateChoice, completesPath } from '../src/expedition/directions';
import { begin, enter, grow, invitation, invite, launch, settle, startExpedition } from '../src/expedition/rules';
import { decodeSession, newSession, startFight } from '../src/expedition/session';

function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}
const legacy = () => begin(410, 0, 'veteran', 'cover', 'normal', 'aid');
const old = legacy();
check(!old.edition && old.run.team.every((u) => u.xp === 0), '旧开局经验');
check(decodeSession(JSON.stringify({ version: 1, c: old }))?.c.edition === undefined, '旧存档保留旧规则');
check(!decodeSession(JSON.stringify({ version: 1, c: { ...old, edition: 37 } })), '未知远征规则拒绝载入');
for (const outcome of ['lose', 'win', 'draw'] as const) {
  const c = startExpedition(410, 0);
  const r = c.run;
  check(r.team.length === 2 && r.team.every((u) => u.xp === 1) && !r.xp, '开局预置');
  enter(c, [...selectableNodeIds(r)][0]);
  launch(c);
  settle(c, outcome);
  check(Number(r.xp) === 1, '首战胜负均有训练机会');
  enter(c, r.nodes.find((n) => n.kind === 'battle' && selectableNodeIds(r).has(n.id))!.id);
  for (const u of r.team) {
    const test = structuredClone(c);
    check(grow(test, u.uid, 'xp') && test.pending === u.uid && test.run.xp === 0, '自由选择一位带队');
    const picks = invitation(test, u.id);
    const restored = decodeSession(JSON.stringify({ version: 1, c: test }));
    check(restored && restored.c.edition === 36 && picks.length === 2 && picks[0] !== picks[1], '引荐候选');
    check(invitation(restored.c, u.id).join() === picks.join() && invite(restored.c, u.id, picks[1]), '重进后引荐一致');
  }
  launch(c);
  settle(c, 'win');
  check(Number(r.xp) === 1, '首战奖励未重复');
}
check(alternateChoice(['voice', 'fenrir', 'siren'], ['snowchaser'], 'snowchaser') === 'siren', '引荐补另一条打法');
for (const modern of [true, false])
  for (const elite of [true, false]) {
    const c = modern ? startExpedition(410, 0) : legacy();
    const r = c.run;
    const boss = r.nodes.find((n) => n.kind === 'boss')!;
    const prior = r.nodes.find((n) => n.next.includes(boss.id))!;
    r.currentNodeId = prior.id;
    r.layer = prior.layer;
    r.battlesDone = 3;
    r.lives = 5;
    if (elite) c.eliteWinAct = r.act;
    const bonus = Number(modern && !elite),
      gold = r.gold;
    enter(c, boss.id);
    check(r.gold === gold + 3 * bonus && r.xp === bonus, '进入首领节点补给条件');
    launch(c);
    settle(c, 'lose');
    check(r.gold === gold + 3 * bonus + 4 && r.xp === bonus && c.attempt === 1, '重试不再领取');
    launch(c);
    settle(c, 'win');
    check(r.xp === bonus + Number(!modern), '首幕首领奖励前置一次');
  }
const session = newSession(410, 0, 0);
enter(session.c, [...selectableNodeIds(session.c.run)][0]);
session.plannedSupply = true;
session.c.run.regroup = 1;
startFight(session, true);
check(
  !session.plannedSupply && session.supply && session.game?.s.regroup === 0 && session.c.run.regroup === 0,
  '支援次数同步',
);
check(decodeSession(JSON.stringify(session))?.supply, '读档支援信息');
for (const lvl of [1, 2, 3] as const)
  for (const current of [true, false]) {
    const s = createBattle([{ id: 'snowchaser', lvl }, { id: 'voice' }], [{ id: 'exp_guard' }], 7, {
      expedition: true,
    });
    s.reinforced = current;
    startBattle(s);
    const pack = line(s, 0)
      .filter((u) => u.id === 'wolf1')
      .reverse();
    check(pack.length === (lvl === 3 ? 2 : 1), '三星额外灵狼');
    for (const [i, wolf] of pack.entries()) {
      const boost = current && i === 0;
      check(wolf.atk === 2 + (boost ? lvl : 0) && wolf.block === Number(boost), '首只灵狼星级与格挡');
    }
  }
console.log('新版开局、两种引荐、补给、支援恢复、旧局与灵狼成长通过');

check(completesPath('siren', ['snowchaser', 'drake'])?.id === 'overflow', '还缺塞壬');
check(
  !completesPath('siren', ['snowchaser']) && !completesPath('siren', ['siren', 'snowchaser', 'drake']),
  '缺多张或已经有时不提示',
);
