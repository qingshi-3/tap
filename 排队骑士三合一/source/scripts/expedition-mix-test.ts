import { advance } from '../src/core/v2/engine';
import { selectableNodeIds } from '../src/core/v2/run';
import { mixes, trialMix, exchangeNote, mixFor, mixedOffer } from '../src/expedition/mix';
import { begin, enter, launch, battle, invitation, settle, sentries, honor } from '../src/expedition/rules';
import { decodeSession } from '../src/expedition/session';
import { opening } from '../src/expedition/tryout';
function check(ok: unknown, msg: string): asserts ok {
  if (!ok) throw Error(msg);
}
function sample(ids = ['squire', 'recruit'], edition: 30 | 31 = 31) {
  const c = begin(410, 0, 'veteran', 'cover', 'normal', 'aid', edition),
    r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.team = ids.map((id, i) => ({ id, uid: 11 + i, lvl: 2, xp: 0 }));
  r.hand = [];
  r.nextUid = 30;
  r.gold = 9;
  return c;
}
for (const m of mixes) {
  const c = sample(m.partners),
    r = c.run;
  c.pending = 11;
  r.tavernTier = 3;
  r.act = 1;
  check(
    mixFor(m.hire, m.partners) === m && mixedOffer(m.partners, m.partners[0], [m.hire, 'lion'], 'lion') === m.hire,
    m.name,
  );
  const before = JSON.stringify(c),
    picks = invitation(c, m.partners[0]);
  check(new Set(picks).size === 2 && JSON.stringify(c) === before, m.name + ' 引荐预览');
  r.hand.push({ id: m.hire, lvl: 1, uid: 23, xp: 0 });
  check(!invitation(c, m.partners[0]).includes(m.hire), m.name + ' 排除手牌');
  check(
    trialMix(m.partners, [m.hire], m.hire).includes('缺少') && trialMix(m.partners, m.order, m.hire).includes(m.name),
    '试阵失去搭档',
  );
  check(exchangeNote(m.partners, 0, m.hire).includes('缺少'), m.name + ' 退役');
}
{
  const c = sample();
  c.run.act = 1;
  c.run.tavernTier = 3;
  c.pending = 11;
  const picks = invitation(c, 'squire');
  check(
    picks.some((id) => mixFor(id, ['squire', 'recruit'])),
    '二幕跨派选项',
  );
  c.run.tavernTier = 1;
  check(!invitation(c, 'squire').includes('ninemoons'), '越阶引荐');
}
function game(c: ReturnType<typeof sample>) {
  const l = launch(c);
  l.foe = [{ id: 'exp_centurion', scale: 45, atkScale: 1 }];
  const g = battle(c, l);
  for (let i = 0; i < 80 && !g.s.result; i++) advance(g.s);
  check(g.s.result, '战斗收束');
  return g;
}
for (const edition of [30, 31] as const) {
  const c = sample(['squire', 'recruit'], edition);
  const before = JSON.stringify(c);
  opening(c, false);
  check(JSON.stringify(c) === before, '试阵污染存档');
  const g = game(c),
    s = g.s;
  const session = { version: 1, c, game: g };
  check(decodeSession(JSON.stringify(session)), '结算前续战');
  if (edition === 31) {
    check(s.blockedBy?.length === 2 && sentries(c, s)[0]?.uid === 11, '两名队员实际挡住');
    const corrupt = structuredClone(session);
    corrupt.game.s.roster![0] = 500;
    check(!decodeSession(JSON.stringify(corrupt)), '无效名册');
    c.attempt = 1;
    check(!sentries(c, s).length, '重试重复历练');
    c.attempt = 0;
    const u = c.run.team[0];
    u.lvl = 1;
    check(!sentries(c, s).length, '一星提前领历练');
    u.lvl = 2;
    u.guard = 1;
    check(!sentries(c, s).length, '二星上限');
    u.lvl = 3;
    check(sentries(c, s)[0] === u, '三星解锁');
    u.guard = 2;
    check(!sentries(c, s).length, '三星上限');
    delete u.guard;
    u.lvl = 2;
  }
  settle(c, s.result!, s);
  check((c.run.team[0].guard ?? 0) === (edition === 31 ? 1 : 0), '历练结算');
}
{
  const c = sample(['squire']);
  check(!sentries(c, game(c).s).length, '一人挡住不累计');
}
{
  const c = sample(),
    u = c.run.team[0];
  c.run.act = 1;
  u.guard = 1;
  c.run.shop = [{ id: 'seeker', price: 3 }];
  const copy = structuredClone(c);
  check(honor(copy, 11, 0) && !copy.run.team[0].guard, '接班清除');
  check(honor(c, 11) && u.guard === 1, '留用保留');
  const clean = structuredClone(c);
  delete clean.run.team[0].guard;
  const a = battle(c, launch(c)).s.units[1],
    b = battle(clean, launch(clean)).s.units[1];
  check(a.atk === b.atk + 1 && a.maxHp === b.maxHp + 1, '历练加成');
}
for (const edition of [30, 31] as const) {
  const c = sample(['ironcliffe', 'whistler'], edition);
  const s = game(c).s;
  const shots = s.log.filter((e) => e.t === 'hit' && e.kind === 'snipe' && e.src === 2);
  check(
    shots.length > 1 && Number(shots[0].raw) - Number(shots[1].raw) === (edition === 31 ? 1 : 0),
    '连续狙击 ' + edition + JSON.stringify(shots.map((e) => e.raw)),
  );
}

{
  const c = sample(['squire', 'recruit', 'daemongate']);
  c.run.team[0].guard = 1;
  const s = game(c).s;
  const revived = s.log.find((e) => e.t === 'revive' && s.units[Number(e.uid)].id === 'squire');
  check(revived, '侍从复活');
  const u = s.units[Number(revived.uid)];
  check(u.atk === 2 && u.maxHp === 7 && !s.roster?.[u.uid - 1], '复活保留历史历练且不重复认领');
}
{
  const ids = ['squire', 'ninemoons', 'recruit'];
  const c = sample(ids);
  c.run.relics = ['r_compass'];
  check(
    opening(c, false).effects.some((x) => x.includes('吞噬银卫侍从')),
    '罗盘反转',
  );
  check(trialMix(['squire', 'recruit'], ids, 'ninemoons', true).includes('吞掉侍从'), '试阵应预警');
  check(exchangeNote(['squire', 'fox', 'recruit'], 1, 'ninemoons', true).includes('吞掉侍从'), '授勋应预警');
}
console.log('通过：历练、狙击、引荐、接班、存档、旧版兼容');
