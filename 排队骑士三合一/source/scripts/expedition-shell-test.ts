import { invitation, invite, refresh } from '../src/expedition/rules';
import { decodeSession, finishFight, startFight } from '../src/expedition/session';
import { step } from '../src/trial/game';
import { battleHighlight, battleReport } from '../src/ui/expeditionBattleLog';
import { checkpoints, mentor, restore } from './expedition-fixtures';

function check(value: unknown, message: string) {
  if (!value) throw Error(message);
}
const points = checkpoints();
console.log('抵达终幕，恢复节点', Object.keys(points));
const c = mentor().c;
const owner = c.run.team[0];
const choice = invitation(c, owner.id)[0];
check(c.trained[0] === owner.uid && invite(c, owner.id, choice), '恢复引荐和训练');
refresh(c);
check(c.run.shop[c.invitationSlot].id === choice, '保留货位');
check(!decodeSession('bad') && !decodeSession('{"version":0}'), '无效存档');
for (const order of [false, true]) {
  let s = restore(points.boss2);
  const before = s.c.run.regroup;
  startFight(s, true);
  check(before === 1 && s.c.run.regroup === 0, '支援只扣一次');
  let bytes = 0;
  while (!s.game!.s.result) {
    s = restore(s);
    const g = s.game!;
    const target = g.s.lines[0][0];
    step(g, order && g.s.round === 2 ? { skill: 1, target } : undefined);
    bytes = Math.max(bytes, JSON.stringify(s).length);
  }
  s = restore(s);
  const g = s.game!;
  const report = battleReport(g).map((x) => x.text);
  const key = report.filter((x) => /接力|传功|吞噬.*继承|下令/.test(x));
  console.log(g.s.result, g.s.round, bytes, key);
  check(g.s.round === (order ? 8 : 10) && g.s.result === 'win', '第 13086 局');
  check(report.filter((x) => x.includes('传功')).length === 4, '四次传功');
  check(
    report.some((x) => x.includes(order ? '接力 → 机甲底盘' : '接力 → 机甲剑臂')),
    '接力攻击',
  );
  check(battleHighlight(g).includes(order ? '第 3 轮' : '第 4 轮'), '战后显示接力时机');
  finishFight(s);
  check(s.c.run.phase === 'won' && !s.game, '终幕结算');
  let blocked = false;
  try {
    finishFight(s);
  } catch {
    blocked = true;
  }
  check(blocked, '拦截重复结算');
}
