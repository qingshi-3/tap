import { advance } from '../src/core/v2/engine';
import { selectableNodeIds } from '../src/core/v2/run';
import type { Drill } from '../src/core/v2/types';
import { drillOffers, chooseDrill } from '../src/expedition/drills';
import { mixFor } from '../src/expedition/mix';
import { battle, begin, enter, launch, sentries, settle } from '../src/expedition/rules';
import { decodeSession } from '../src/expedition/session';
import { pairOrder, opening, trialChoices, trialDefault } from '../src/expedition/tryout';
import { battleReport } from '../src/ui/expeditionBattleLog';

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason);
}
function sample(ids: string[], edition: 32 | 33 = 33) {
  const c = begin(410, 0, 'veteran', 'cover', 'normal', 'aid', edition),
    r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.team = ids.map((id, i) => ({ id, uid: i + 11, xp: 0, lvl: 2 }));
  r.hand = [];
  r.gold = 12;
  r.act = 1;
  r.nextUid = 25;
  return c;
}
function fight(c: ReturnType<typeof sample>, drill?: Drill, rank = 1) {
  if (drill) c.drill = { id: drill, rank };
  const before = JSON.stringify(c);
  opening(c, false);
  check(JSON.stringify(c) === before, '预演污染成长');
  const l = launch(c);
  l.foe = [{ id: 'exp_centurion', scale: 38, atkScale: 1 }];
  const g = battle(c, l);
  for (let i = 0; i < 40 && !g.s.result; i++) advance(g.s);
  check(g.s.result, '实战未收束');
  return g;
}
const decode = (obj: unknown) => decodeSession(JSON.stringify(obj));
const fresh = begin(410, 0, 'veteran', 'cover', 'normal', 'aid', 33);
check(!chooseDrill(fresh, 'rush'), '首幕越权');
fresh.run.act = 1;
const seed = JSON.stringify(fresh),
  options = drillOffers(fresh);
check(
  options.includes('rush') && new Set(options).size === 3 && JSON.stringify(fresh) === seed,
  '三选一不得污染随机流',
);
check(drillOffers(decode({ version: 1, c: fresh })!.c).join() === options.join(), '重进重抽');
check(chooseDrill(fresh, 'rush') && !chooseDrill(fresh, options[0]), '改选战法');
for (const drill of [
  { id: 'rush', rank: 3 },
  { id: 'rush', rank: 1, used: true },
  { id: '__proto__', rank: 1 },
])
  check(!decode({ version: 1, c: { ...fresh, drill } }), '非法战法');
check(!mixFor('ninemoons', ['recruit'], 32) && mixFor('ninemoons', ['recruit'], 33), '两人引荐版本');
for (const version of [32, 33] as const) {
  const c = sample(['beetle', 'vanguard'], version);
  const g = fight(c, version === 33 ? 'ward' : undefined, 0),
    s = g.s;
  const shield = s.log.findIndex((e) => e.why === 'frostguard');
  check(shield >= 0 === (version === 33), '反冻版本');
  if (version === 33) {
    check(s.log[shield - 1].t === 'stun' && s.log[shield].n === 2, '反冻即时护盾');
    check(
      s.log.filter((e) => e.t === 'practice').length === 1 && !s.log.some((e) => e.why === 'drill'),
      '零级只练一次',
    );
    check(
      battleReport(g).some((e) => e.text.includes('反冻续战')),
      '战报归因',
    );
    check(!decode({ version: 1, c: { ...c, drill: { id: 'rush', rank: 0 } }, game: g }), '战法存档串线');
    c.attempt = 1;
    const copy = structuredClone(c);
    settle(copy, s.result!, s);
    check(!copy.drill?.rank && !copy.run.team[0].guard, '重试重复成长');
    c.attempt = 0;
  }
  check(decode({ version: 1, c, game: g }), '战果重载');
  settle(c, s.result!, s);
  check((c.run.team[0].guard ?? 0) === (version === 33 ? 1 : 0), '反冻历练');
  if (version === 33) check(c.drill?.rank === 1, '真实战果升级');
  const duo = sample(['ninemoons', 'recruit'], version);
  const f = fight(duo, version === 33 ? 'feast' : undefined);
  check(f.s.log.some((e) => e.why === 'inherit') === (version === 33), '二星吞噬版本');
  if (version === 33) {
    check(
      f.s.log.some((e) => e.t === 'attack' && e.label === '格挡反击' && e.src === 1),
      '继承实战反击',
    );
    check(f.s.log.filter((e) => e.why === 'drill' && e.atk === 1 && e.uid === 1).length === 1, '吞噬者吃到薪火');
  }
}
{
  const c = sample(['ninemoons', 'recruit']);
  c.run.team[1].lvl = 1;
  check(!fight(c).s.log.some((e) => e.why === 'inherit'), '一星无额外格挡');
  const ice = sample(['beetle', 'recruit', 'vanguard']);
  const s = fight(ice).s;
  check(!s.log.some((e) => e.why === 'frostguard'), '隔位未援护');
  ice.run.team[0].lvl = 1;
  check(sentries(ice, s).length === 1, '一星能练');
  ice.run.team[0].guard = 1;
  check(decode({ version: 1, c: ice, game: undefined }) === null, '战斗阶段缺战斗数据');
  const camp = structuredClone(ice);
  camp.run.phase = 'prep';
  check(decode({ version: 1, c: camp }), '一星甲虫历练续档');
  check(!decode({ version: 1, c: { ...camp, edition: 32 } }), '旧版拒收甲虫历练');
  check(!sentries(ice, s).length, '历练到顶');
  ice.run.team[0].lvl = 2;
  check(sentries(ice, s).length === 1, '二星可再练');
  ice.run.team[0].guard = 2;
  ice.run.team[0].lvl = 3;
  check(!sentries(ice, s).length, '三星不超两层');
}
for (const [id, ids] of [
  ['ward', ['squire', 'recruit']],
  ['relay', ['squire', 'recruit']],
  ['feast', ['bloodmoon', 'fox']],
  ['rush', ['bloodmoon', 'fox']],
  ['pack', ['snowchaser', 'fox']],
  ['pack', ['squire', 'recruit', 'beetle', 'fox', 'snowchaser']],
] as [Drill, string[]][]) {
  const c = sample(ids),
    g = fight(c, id, 2);
  const paid = g.s.log.filter((e) => e.why === 'drill');
  check(paid.length === 1, id + ' 只强化一次');
  if (id === 'rush') check(paid[0].atk === 2, '补位专长获得二级突进');
  if (id === 'relay')
    check(paid[0].n === 4 && g.s.log.some((e) => e.t === 'attack' && e.label === '接力'), '真实接力出手');
  if (id === 'pack')
    check(
      paid[0].atk === 2 &&
        paid[0].hp === 2 &&
        (ids.length === 5 ? paid[0].uid === 1 : Number(paid[0].uid) > ids.length),
      '群生对象',
    );
  settle(c, g.s.result!, g.s);
  check(c.drill?.rank === 2, '战法封顶');
}
{
  const c = sample(['fox', 'recruit', 'ninemoons', 'recruit']);
  c.run.team[1].lvl = 1;
  const before = JSON.stringify(c),
    order = pairOrder(c, 14);
  check(order?.team[1].uid === 14 && JSON.stringify(c) === before, '按所点新兵排位，预演不改原队');
  c.run.team[2].lvl = 3;
  check(!pairOrder(c, 14), '三星额外目标留给手排');
  const ice = sample(['vanguard', 'beetle', 'fox']);
  check(pairOrder(ice, 12)?.team[1].id === 'vanguard', '先锋紧跟');
  const full = sample(['recruit', 'beetle', 'fox', 'whistler', 'sunriser']);
  full.run.shop = [{ id: 'ninemoons', price: 3 }];
  const choices = trialChoices(full, 0);
  check(
    !trialDefault(full, 0, choices).back.includes(11) && trialDefault(full, 0, choices, 11).back.includes(11),
    '默认保搭档且尊重手选',
  );
}
const plain = fight(sample(['bloodmoon', 'recruit']), 'rush', 2);
check(
  plain.s.log.some((e) => e.why === 'drill' && e.atk === 1),
  '普通补位只加一攻',
);
console.log('V3.3 反冻、吞噬、战法、重试、续档与同名排位通过');
