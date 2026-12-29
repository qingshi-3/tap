import { CARDS } from '../src/core/v2/cards';
import { line } from '../src/core/v2/engine';
import { currentNode, maxHandSize, selectableNodeIds, toggleLockShop, unitBuyPrice } from '../src/core/v2/run';
import {
  discover,
  begin,
  grow,
  enter,
  acquire,
  invite,
  invitation,
  refresh,
  battle,
  launch,
  settle,
  campfire,
  rewardStep,
  prepareMap,
  recommended,
  startExpedition,
  type Market,
  type Economy,
} from '../src/expedition/rules';
import { runOne, type Config } from './expedition-run';
import { applyOrder, step } from '../src/trial/game';

let n = 0;
function check(value: unknown, message: string) {
  if (!value) throw Error(message);
  n++;
}
function same(actual: unknown, expected: unknown, message: string) {
  check(JSON.stringify(actual) === JSON.stringify(expected), message + ' ' + JSON.stringify(actual));
}
function shop(market: Market = 'relay', economy: Economy = 'supply', hero = 0) {
  const c = begin(419, hero, market, 'duet', 'normal', economy);
  enter(c, [...selectableNodeIds(c.run)][0]);
  return c;
}
function mentor(market: Market) {
  const c = shop(market),
    r = c.run,
    u = r.team[0];
  u.xp = 1;
  r.xp = 3;
  check(grow(c, u.uid, 'xp'), '培养老兵');
  return c;
}

{
  const c = shop(),
    r = c.run,
    u = r.team[0];
  same([r.gold, r.team.length, r.tavernTier], [5, 2, 1], '首轮开局');
  r.xp = 5;
  check(grow(c, u.uid, 'xp') && !grow(c, u.uid, 'xp') && r.xp === 4, '同一个人每次整备仅训练一次');
  const duplicate = { ...u, uid: r.nextUid++, xp: 0 };
  r.hand.push(duplicate);
  check(grow(c, u.uid, duplicate.uid) && u.lvl === 2 && r.hand.length === 0, '同名合入可补最后一张');
  const cards = invitation(c, u.id);
  same(cards.length, 2, '可选搭档');
  same(invitation(c, u.id), cards, '候选可重演');
  check(!invitation(c, r.team[1].id).length, '仅限引荐者');
  const before = JSON.stringify(c);
  check(
    !refresh(c) &&
      !acquire(c, 0, []) &&
      !invite(c, u.id, 'invalid') &&
      !invite(c, u.id, '') &&
      JSON.stringify(c) === before,
    '未决定邀请时无消耗',
  );
  check(invite(c, u.id, cards[0]), '选择邀约');
  const index = c.invitationSlot;
  same(r.shop[index], { id: cards[0], price: unitBuyPrice(r) }, '正常售价');
  check(refresh(c) && c.invitationSlot >= 0 && r.shop[c.invitationSlot].id === cards[0], '刷新保留席位');
  const old = JSON.stringify(c);
  check(
    !acquire(c, c.invitationSlot, [111]) && !acquire(c, c.invitationSlot, [u.uid, u.uid]) && JSON.stringify(c) === old,
    '非法换人不扣钱',
  );
  const gold = r.gold;
  check(
    acquire(c, c.invitationSlot, []) && r.gold === gold - 3 && c.invitedId === '' && c.invitationSlot === -1,
    '购买只付一次',
  );
  r.team[1].xp = 1;
  check(grow(c, r.team[1].uid, 'xp') && c.pending === undefined, '同一幕不重复引荐');
}
{
  const c = mentor('relay'),
    r = c.run;
  const v = mentor('wild');
  const tiers = (ids: string[]) => ids.map((id) => CARDS[id].tier);
  same(tiers(invitation(c, r.team[0].id)), tiers(invitation(v, v.run.team[0].id)), '随机组阶层一致');
  const before = JSON.stringify(r.shop);
  check(invite(c, r.team[0].id, null) && !c.pending && JSON.stringify(r.shop) === before, '可跳过邀请');
  const s = mentor('legacy'),
    a = s.run;
  a.team[1].lvl = 2;
  a.team[1].xp = 1;
  const source = a.team[0].id,
    card = invitation(s, source)[0];
  check(invite(s, source, card) && acquire(s, s.invitationSlot, [a.team[1].uid]), '接班人招募');
  same([a.team[1].id, a.team[1].lvl, a.gold], [card, 2, 3], '单人退役继承上限与售价');
}
{
  const c = shop('relay', 'forge'),
    r = c.run,
    u = r.team[0];
  r.xp = 3;
  check(grow(c, u.uid, 'xp') && !grow(c, u.uid, 'xp'), '强制最后一张同名版本');
  launch(c);
  settle(c, 'win');
  const next = r.nodes.find((x) => selectableNodeIds(r).has(x.id) && x.kind === 'battle')!;
  enter(c, next.id);
  check(
    r.shop.some((o) => o.id === u.id),
    '再次进店提供同名货位',
  );
}
{
  const c = shop(),
    r = c.run;
  r.team = Array.from({ length: 5 }, (_, i) => ({ uid: i + 1, id: 'recruit', xp: i ? 0 : 1, lvl: 1 }));
  r.hand = Array.from({ length: maxHandSize(r) }, (_, i) => ({ uid: i + 6, id: 'fox', xp: 0, lvl: 1 }));
  r.nextUid = 10;
  r.shop[0] = { id: 'recruit', price: 3 };
  check(acquire(c, 0, []) && r.team[0].lvl === 2 && c.pending === 1, '双满时自动合入仍能引荐');
}
{
  const c = mentor('relay'),
    r = c.run;
  const id = r.team[0].id,
    card = invitation(c, id)[0];
  invite(c, id, card);
  toggleLockShop(r);
  const locked = JSON.stringify(r.shop);
  launch(c);
  settle(c, 'win');
  enter(c, r.nodes.find((x) => selectableNodeIds(r).has(x.id) && x.kind === 'battle')!.id);
  same(JSON.stringify(r.shop), locked, '锁店不重抽');
  check(c.invitationSlot >= 0 && r.shop[c.invitationSlot].id === card, '锁店引荐归属保留');
  r.act = 1;
  prepareMap(c);
  check(!c.invitedId && c.invitationSlot === -1, '换幕回收留位');
}
{
  const c = shop(),
    r = c.run;
  r.phase = 'reward';
  r.rewardQueue = [{ kind: 'campfire' }];
  check(campfire(c, 'train') && r.xp === 1 && !campfire(c, 'train'), '营火训练仅结算一次');
  r.phase = 'reward';
  r.rewardQueue = [{ kind: 'treasure' }];
  r.relics = ['r_pact'];
  const benefit = rewardStep(c);
  check(
    benefit.kind === 'discover' &&
      new Set(benefit.choices).size === 3 &&
      r.team.some((u) => u.id === benefit.choices[0]),
    '遗物满额时补给有同名、搭档、第三选项',
  );
}
{
  const c = shop(),
    r = c.run;
  currentNode(r)!.affixes = ['suppressor'];
  r.team = ['squire', 'seeker', 'recruit', 'seismic'].map((id, i) => ({ id, lvl: 2, xp: 0, uid: i + 1 }));
  const l = launch(c, true),
    g = battle(c, l);
  same([l.benched, l.mine.length, r.team.length, r.regroup], [['seismic'], 3, 4, 1], '压制按格临时离场');
  same(
    line(g.s, 0).map((x) => x.id),
    l.mine.map((x) => x.id),
    '部署与实战一致',
  );
  check(g.stock === 1 && g.s.relay?.lead === line(g.s, 0)[0].uid, '普通战号令与接力');
}
{
  const c = shop(),
    d = structuredClone(c);
  refresh(d);
  const l = launch(c),
    l2 = launch(d);
  same([l.seed, l.foe], [l2.seed, l2.foe], '额外刷新不改变敌人和战斗随机种子');
}
for (const hero of [1, 2]) {
  const c = shop('relay', 'supply', hero);
  c.run.team = ['sworn', 'seeker'].map((id, i) => ({ id, lvl: 1, xp: 0, uid: i + 1 }));
  const g = battle(c, launch(c)),
    [front, back] = line(g.s, 0);
  const { atk, hp, shield } = back;
  applyOrder(g, { skill: 0, target: hero === 1 ? back.uid : front.uid });
  if (hero === 1) same([back.shield, line(g.s, 0)[1].size], [shield + 1, 0], '后排投桩');
  else same([back.atk, back.hp], [atk + 1, hp + 1], '燃血激励后邻');
}

{
  const c = shop('veteran', 'aid'),
    r = c.run;
  currentNode(r)!.kind = 'elite';
  launch(c);
  settle(c, 'lose');
  same([r.xp, r.gold], [0, 7], '首场精英失败留住首次获胜奖励');
  r.phase = 'prep';
  launch(c);
  settle(c, 'win');
  same([r.xp, r.gold], [1, 10], '该幕首次精英胜利');
  r.phase = 'prep';
  launch(c);
  settle(c, 'win');
  same([r.xp, r.gold], [1, 13], '重复精英胜利不再发基础经验');
  r.phase = 'reward';
  r.rewardQueue = [{ kind: 'campfire' }];
  r.upgradeCost = 0;
  check(campfire(c, 'train') && r.upgradeCost === 0 && r.gold === 14 && r.xp === 2, '营火给军饷并限制升级费下界');
}
{
  const c = shop('veteran', 'aid'),
    r = c.run,
    u = r.team[0];
  r.act = 2;
  r.xp = 1;
  u.xp = 1;
  check(grow(c, u.uid, 'xp'), '第三幕训练');
  const id = invitation(c, u.id)[0];
  check(invite(c, u.id, id), '第三幕引荐');
  const duplicateIndex = (c.invitationSlot + 1) % r.shop.length;
  r.shop[duplicateIndex] = { id, price: 3 };
  const plain = structuredClone(c);
  check(
    acquire(plain, duplicateIndex, []) && plain.run.team.at(-1)?.lvl === 1 && plain.invitedId === id,
    '自然出现同名卡照常一级，不归为引荐',
  );
  check(
    acquire(c, c.invitationSlot, []) && r.team.at(-1)?.lvl === 2 && c.inviteAct === 2 && !c.pending,
    '老兵引荐二级且不重复触发',
  );
}
{
  const c = shop('veteran', 'aid'),
    r = c.run;
  r.act = 1;
  r.phase = 'reward';
  r.relics = ['r_scroll', 'r_frostht', 'r_dawn'];
  r.rewardQueue = [{ kind: 'treasure' }];
  const d = rewardStep(c);
  if (d.kind !== 'discover') throw Error('应有补给');
  const newId = d.choices[1],
    next = r.nextUid;
  check(
    discover(c, newId) && [...r.team, ...r.hand].some((u) => u.uid === next && u.lvl === 2),
    '第二幕补给新成员二级上场',
  );
  check(!discover(c, newId), '重复领取无效');
  r.team = Array.from({ length: 5 }, (_, i) => ({ uid: i + 1, id: 'sworn', lvl: 1, xp: 0 }));
  r.hand = Array.from({ length: 4 }, (_, i) => ({ uid: i + 6, id: 'fox', lvl: 1, xp: 0 }));
  r.nextUid = 10;
  r.phase = 'reward';
  r.rewardQueue = [{ kind: 'discover', title: '战地补给', choices: ['seeker'] }];
  const g = r.gold;
  check(discover(c, 'seeker') && r.gold === g + 2 && r.team.length === 5 && r.hand.length === 4, '双满时援军换军饷');
}

const config: Config = {
  market: 'relay',
  build: 'aware',
  pace: 'duet',
  control: 'read',
  path: 'mixed',
  diff: 'normal',
  economy: 'supply',
  arrange: 'feast',
};
const result = runOne(4005163528, 0, config);
same(runOne(4005163528, 0, config), result, '整局确定重演');
check(result.win && result.nodes.length === 21, '三幕完整通关');
const audited = runOne(2064386405, 1, { ...config, audit: true });
const final = audited.fights.find((x) => x.name === 'decepticle' && !x.retry)!;
check(
  final.auto && final.win && !final.audit!.noRelay && !final.audit!.swaps[1] && !final.audit!.assistedSwaps[1],
  '8022 号机甲首领对照',
);
same(
  audited.fights.map(({ audit, ...fight }) => fight),
  runOne(2064386405, 1, config).fights,
  '对照副本不改旅程',
);
{
  const c = startExpedition(1701, 0);
  enter(c, [...selectableNodeIds(c.run)][0]);
  const fight = launch(c, true);
  fight.mine = ['sworn', 'recruit', 'fanblade'].map((id) => ({ id, lvl: 2 }));
  fight.foe = [{ id: 'exp_guard', scale: 20, atkScale: 0.5 }];
  fight.relics = ['r_twincrown'];
  const g = battle(c, fight);
  g.cycle = [null];
  same(
    line(g.s, 0).map((u) => u.shield),
    [3, 2, 1],
    '战前支援按队序分盾',
  );
  const second = line(g.s, 0)[1].uid;
  for (let i = 0; i < 3; i++) step(g);
  same(
    g.s.log.filter((e) => e.t === 'attack' && e.label === 'clash' && e.src === second).map((e) => e.round),
    [1, 3],
    '双王冠仅在奇数轮追加交锋',
  );
}
{
  const trace: unknown[] = [];
  const run = runOne(3462927724, 2, { ...config, ...recommended }, trace);
  const boss = run.fights.at(-1)!;
  const logs = trace.at(-1) as { log: string[]; withRelay: string[]; without: string[] };
  same(boss.ids, ['ninemoons', 'bloodmoon', 'juggernaut', 'fanblade'], '13086 号吞噬阵');
  check(boss.auto && !boss.audit!.noRelay && !boss.audit!.assistedSwaps[1], '接力与第二位的选择能改变首领胜负');
  check(
    boss.win && boss.uses === 1 && boss.rounds === 8 && logs.log.some((e) => e.includes('血祭')),
    '一次血祭第八轮通关',
  );
  check(
    logs.withRelay.at(-1)?.startsWith('10 end') &&
      logs.withRelay.at(-1)?.endsWith('win') &&
      logs.without.at(-1)?.startsWith('10 end') &&
      logs.without.at(-1)?.endsWith('lose'),
    '同阵自动对照',
  );
}
console.log('通过 · 远征流程、经济、引荐、英雄和整局重演 ' + n + ' 项');
