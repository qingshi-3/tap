import { advance } from '../src/core/v2/engine';
import { selectableNodeIds, benchFromTeam } from '../src/core/v2/run';
import {
  begin,
  enter,
  invite,
  invitation,
  previewInvitation,
  acquire,
  veteran,
  refresh,
  launch,
  battle,
  successors,
  honor,
  prepareMap,
} from '../src/expedition/rules';
import { rotatingOffer } from '../src/expedition/mix';
import { tryRecruit, trialDefault, trialChoices, confirmTrial, opening } from '../src/expedition/tryout';
import { decodeSession } from '../src/expedition/session';
import { battleReport } from '../src/ui/expeditionBattleLog';
function check(ok: unknown, why: string): asserts ok {
  if (!ok) throw Error(why);
}
function sample(ids: string[], edition: 31 | 32 = 32) {
  const c = begin(410, 0, 'veteran', 'cover', 'normal', 'aid', edition),
    r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.team = ids.map((id, i) => ({ id, uid: 11 + i, lvl: 2, xp: 0 }));
  r.hand = [];
  r.nextUid = 25;
  r.gold = 12;
  r.tavernTier = 3;
  r.act = 1;
  r.shop = ['lion', 'sworn', 'talon', 'panda'].map((id) => ({ id, price: 3 }));
  return c;
}
function fight(ids: string[], version: 31 | 32, mentor = false) {
  const c = sample(ids, version);
  if (mentor) c.run.team[0].lvl = 3;
  const l = launch(c);
  l.foe = [{ id: 'exp_centurion', scale: 45, atkScale: 1 }];
  const g = battle(c, l);
  check(decodeSession(JSON.stringify({ version: 1, c, game: g })), '开战续局');
  for (let i = 0; i < 15 && !g.s.result; i++) advance(g.s);
  const shots = g.s.log.filter((e) => e.t === 'cast' && g.s.units[Number(e.src)].id === 'fox');
  return {
    g,
    shots,
    main: shots.find((e) => e.label === '灯笼狐')?.n,
    extra: shots.find((e) => e.label === '换位狐火')?.n,
  };
}
for (const edition of [31, 32] as const) {
  const { main, extra, g } = fight(['stepper', 'fox'], edition);
  check(main === (edition === 31 ? 1 : 3) && extra === 5, '前二位补位与换位两段 ' + edition + ' ' + main + '/' + extra);
  if (edition === 32) {
    const rows = battleReport(g).map((r) => r.text);
    check(
      rows.some((x) => x.includes('补位施法') && x.includes('3 点')) &&
        rows.some((x) => x.includes('换位狐火') && x.includes('5 点')),
      '战报区分两段',
    );
  }
  const old = sample(['fanblade', 'fox'], edition);
  old.pending = 11;
  check(invitation(old, 'fanblade').includes('bloodmoon'), '传功选项');
  check(veteran(old, 'bloodmoon') === (edition === 32), '三阶混搭二星资格');
}
const inherited = fight(['bloodmoon', 'fox'], 32);
check(inherited.main === 6 && !inherited.extra, '传功只触发补位 ' + inherited.main);
const trained = fight(['stepper', 'fox'], 32, true);
check(trained.main === 4 && trained.extra === 6, '三星带队');
const wolf = fight(['fox', 'gravity'], 32);
check(wolf.main === 3 && !wolf.extra, '灵狼让位走补位');
const team = ['stepper', 'beetle', 'crawler'];
const pool = ['windblade', 'vanguard', 'wolfraven'];
check(rotatingOffer(team, 'stepper', pool, 'lion', ['windblade']) === 'windblade', '主动升星优先');
check(rotatingOffer(team, 'sworn', pool, 'windblade', ['vanguard']) === 'wolfraven', '优先未见并排除第一项');
check(
  rotatingOffer(team, 'sworn', pool, 'lion', [], [], 0) === 'windblade' &&
    rotatingOffer(team, 'sworn', pool, 'lion', [], [], 0.99) === 'wolfraven',
  '可抽到多个有效选择',
);
check(!rotatingOffer(['sworn'], 'sworn', pool, 'lion'), '无搭档不强行发牌');
{
  const c = sample(['fanblade', 'fox']),
    r = c.run;
  r.team[0].lvl = 1;
  r.team[0].xp = 1;
  r.xp = 1;
  const initial = JSON.stringify(c),
    picks = previewInvitation(c, 11);
  check(picks.includes('bloodmoon') && JSON.stringify(c) === initial, '预览纯净');
  r.team[0].lvl = 2;
  r.team[0].xp = 0;
  c.pending = 11;
  check(picks.join() === invitation(c, 'fanblade').join(), '重现预览');
  check(invite(c, 'fanblade', 'bloodmoon') && c.previousOffers?.join() === picks.join(), '正式引荐记录');
  check(!benchFromTeam(r, 11) && refresh(c) && veteran(c, 'bloodmoon'), '锁定后回手与刷新');
  check(!successors(c).includes(c.invitationSlot), '引荐与接班互斥');
  const restored = decodeSession(JSON.stringify({ version: 1, c }))?.c;
  check(restored && acquire(restored, restored.invitationSlot, []), '买下引荐牌');
  check(
    restored.run.team.find((u) => u.id === 'bloodmoon')?.lvl === 2 && !restored.veteranInvite,
    '星级保留并消耗资格',
  );
  r.act = 2;
  prepareMap(c);
  check(!c.veteranInvite && c.previousOffers?.join() === picks.join(), '跨幕清除资格保留候选历史');
}
{
  const c = sample(['beetle', 'fox']);
  c.pending = 11;
  check(!veteran(c, 'vanguard') && !veteran(c, 'seeker'), '排除四阶混搭和无搭档新人');
  check(invite(c, 'beetle', null) && c.previousOffers?.length === 2 && !c.veteranInvite, '跳过也记录候选');
  check(honor(c, 11), '仍可授勋');
}
for (const [ids, hire] of [
  [['ironcliffe', 'squire'], 'seeker'],
  [['snowchaser', 'recruit', 'sworn', 'beetle'], 'stormkage'],
  [['fanblade', 'fox'], 'bloodmoon'],
  [['beetle', 'sworn', 'squire', 'fox', 'stepper'], 'vanguard'],
] as [string[], string][]) {
  const c = sample(ids),
    r = c.run;
  if (hire === 'vanguard' || hire === 'stormkage') r.shop[0].id = hire;
  else {
    c.pending = r.team.find((u) => u.id === (hire === 'seeker' ? 'squire' : 'fanblade'))!.uid;
    check(invite(c, hire === 'seeker' ? 'squire' : 'fanblade', hire), '选中三阶新人');
  }
  const slot = Math.max(c.invitationSlot, 0),
    options = trialChoices(c, slot);
  const before = JSON.stringify(c);
  const first = trialDefault(c, slot, options);
  check(first.position !== undefined, '给出默认站位 ' + hire);
  const move = { slot, id: hire, back: first.back, position: first.position };
  const preview = tryRecruit(c, move);
  check(preview && before === JSON.stringify(c), '试阵不扣费');
  const view = opening(preview, false);
  if (hire === 'seeker') check(view.effects.includes('寻刃者在协同位'), '按巨型真实占格安排协同');
  if (hire === 'stormkage')
    check(
      view.effects.some((x) => x.includes('召出灵狼')),
      '为灵狼留一格',
    );
  if (hire === 'vanguard') {
    check(!first.back.includes(11) && first.position === 1, '保住甲虫');
    check(trialDefault(c, slot, options, 11).back.includes(11), '尊重指定回手');
  }
  check(confirmTrial(c, move) && decodeSession(JSON.stringify({ version: 1, c })), '确认后续局 ' + hire);
  check(!c.veteranInvite && r.gold === 9, '真实费用与资格');
}
console.log('狐火、传功、带队、混搭轮换、星级锁定、试阵建议和重进通过');
