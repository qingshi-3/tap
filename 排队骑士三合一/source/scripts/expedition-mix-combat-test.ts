// pnpm exec vite-node scripts/expedition-mix-combat-test.ts
import { CARDS } from '../src/core/v2/cards';
import { advance } from '../src/core/v2/engine';
import { selectableNodeIds } from '../src/core/v2/run';
import type { LogEntry } from '../src/core/v2/types';
import { mixes } from '../src/expedition/mix';
import { battle, begin, enter, launch } from '../src/expedition/rules';

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw Error(reason);
}

// 直接用图鉴建议的站位。固定两名高血敌人，让补位、连击和队尾狙击都有可验证的目标。
// 使用远征开场和接力，交锋中不下指令，不注入技能或手工改写战斗日志。
function play(ids: string[], triple = '') {
  const c = begin(410, 0, 'veteran', 'cover', 'normal', 'aid', 31);
  const r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.team = ids.map((id, i) => ({ id, uid: 20 + i, xp: 0, lvl: id === triple ? 3 : 2 }));
  r.nextUid = 20 + ids.length;
  const l = launch(c);
  l.foe = ['exp_centurion', 'exp_priest'].map((id) => ({ id, scale: 30, atkScale: 1 }));
  const s = battle(c, l).s;
  for (let i = 0; i < 10 && !s.result; i++) advance(s);
  const id = (uid: unknown) => s.units[Number(uid)]?.id;
  const events = (type: string, target?: string, source?: string, label?: string) =>
    s.log.filter(
      (e) =>
        e.t === type &&
        (!target || id(e.uid) === target) &&
        (!source || id(e.src) === source) &&
        (!label || e.label === label),
    );
  const sequence = (...entries: LogEntry[]) => {
    let last = -1;
    for (const e of entries) {
      const index = s.log.indexOf(e);
      check(index > last, ids.join(' → ') + ' 事件缺失或顺序错误，上一事件 ' + (s.log[last]?.t ?? '开战'));
      last = index;
    }
  };
  return { events, sequence, log: s.log };
}

const member = (e: LogEntry, id: string) => e.snap.lines[0].find((u) => u.id === id);
const pairs = new Set<string>();
for (const { name, hire, partners, order } of mixes) {
  check(
    [hire, ...partners].every((id) => order.includes(id)),
    name + ' 缺少核心站位',
  );
  const pair = [CARDS[partners[0]].faction, CARDS[hire].faction];
  check(pair[0] !== pair[1], name + ' 应有两派');
  pairs.add(pair.sort().join('/'));
  switch (hire) {
    case 'seeker': {
      const { events } = play(order);
      const assists = events('attack', 'exp_centurion', hire, 'assist');
      // 灯笼狐与侍从同血量，开场没有格挡。
      const plain = play(['fox', hire]).events('attack', 'exp_centurion', hire, 'assist');
      check(events('hit', 'squire')[0]?.blockUsed && assists.length === plain.length + 1, name + ' 多一次协同');
      check(
        assists.every((e) => e.snap.lines[0][1]?.uid === e.src),
        name + ' 第二格协同',
      );
      break;
    }
    case 'windblade': {
      const { events, sequence } = play(order);
      const swap = events('move').find((e) => e.why === 'swap');
      check(swap && swap.snap.lines[0][1].id === 'stepper', name + ' 忍徒换下');
      sequence(swap, events('enterFront', hire)[0], events('block', hire)[0], events('block', 'stepper')[0]);
      check(events('hit', hire)[0]?.blockUsed, name + ' 统领消耗格挡');
      break;
    }
    case 'ninemoons': {
      const { events, sequence } = play(order);
      const front = events('hit', 'squire')[0];
      const own = events('hit', hire)[0];
      check(front?.blockUsed && own?.blockUsed && member(front, hire)?.extra.includes('recruit'), name + ' 继承新兵');
      sequence(
        events('devour', 'recruit', hire)[0],
        front,
        events('attack', 'exp_centurion', hire, '援击')[0],
        own,
        events('attack', 'exp_centurion', hire, '格挡反击')[0],
      );
      check(play([...order, 'sworn'], hire).events('devour', 'sworn', hire).length === 1, name + ' 三星吞第二人');
      break;
    }
    case 'sunriser': {
      const normal = play([...order, 'sworn', 'oracle', 'recruit']);
      check(
        normal.events('hit', 'snowchaser')[0]?.blockUsed && normal.log.some((e) => member(e, hire)?.charge === 1),
        name + ' 无甲虫也能靠满阵格挡充能',
      );
      const { events, sequence, log } = play(['beetle', ...order, 'sworn', 'oracle']);
      const first = events('hit', 'beetle')[0];
      const second = events('hit', 'snowchaser')[0];
      sequence(
        events('summonFail', undefined, 'snowchaser')[0],
        events('iceguard', 'beetle', 'snowchaser')[0],
        first,
        second,
      );
      check(
        first.blockUsed &&
          second.blockUsed &&
          member(first, hire)?.charge === 0 &&
          member(second, hire)?.charge === 1 &&
          log.some((e) => member(e, hire)?.charge === 2),
        name + ' 两次格挡分别充能',
      );
      const open = play(['beetle', ...order]);
      check(!open.events('iceguard').length && open.events('summon', 'wolf1').length, name + ' 留空召狼');
      break;
    }
    case 'vanguard': {
      const { events, sequence } = play(order);
      const gain = events('buff', 'beetle')[0];
      sequence(events('stun', 'exp_centurion', 'beetle')[0], events('damage', 'beetle')[0], gain);
      check(gain.hp === 1 && !play(['beetle', 'sworn', hire]).events('buff', 'beetle').length, name + ' 仅前邻加血');
      break;
    }
    case 'bloodmoon': {
      const { events, sequence } = play(order);
      const gain = events('buff', 'fanblade')[0];
      const combo = events('hit', 'exp_centurion', 'fanblade').find((e) => e.kind === 'combo');
      check(combo && Number(gain.atk) > 0 && Number(gain.hp) > 0, name + ' 传攻血');
      sequence(
        events('death', hire)[0],
        gain,
        events('deathrattle', hire)[0],
        events('enterFront', 'fanblade')[0],
        combo,
      );
      check(
        combo.raw === member(gain, 'fanblade')?.atk && !events('attack', undefined, 'fanblade', '换位突袭').length,
        name + ' 补位按传功后的攻击连击',
      );
      break;
    }
    case 'gravity': {
      const { events, sequence } = play([...order, 'sworn', 'oracle', 'recruit']);
      const wolves = events('summon', 'wolf1', hire);
      check(wolves.length === 2 && !events('cast', undefined, 'fox', '换位狐火').length, name + ' 满五格仍能召狼');
      wolves.forEach((wolf, i) =>
        sequence(
          wolf,
          events('death').find((e) => e.uid === wolf.uid)!,
          events('enterFront', 'fox')[i],
          events('cast', 'exp_centurion', 'fox', '灯笼狐')[i],
        ),
      );
      break;
    }
    case 'stormkage': {
      for (const count of [3, 2]) {
        const { events, sequence } = play([order[0], 'beetle', 'recruit', order[1]], count === 2 ? hire : '');
        const refills = events('enterFront')
          .filter((e) => e.side === 0)
          .slice(0, count);
        const shot = events('attack', 'exp_priest', hire, 'snipe')[0];
        sequence(events('summon', 'wolf1', 'snowchaser')[0], events('death', 'wolf1')[0], ...refills, shot);
        check(
          refills.length === count &&
            refills.every((e, i) => member(e, hire)?.charge === i) &&
            shot.round === refills[count - 1].round &&
            member(shot, hire)?.charge === 0,
          name + ' 补位充满后狙击并清零',
        );
      }
      break;
    }
    case 'wolfraven': {
      const { events, sequence } = play(order);
      const shot = events('cast', 'exp_centurion', hire, '狼鸦');
      sequence(
        events('death', 'crawler')[0],
        events('summon', 'shade', 'crawler')[0],
        events('death', 'shade')[0],
        shot[0],
      );
      check(shot.length === 1 && shot[0].n === 3, name + ' 只有影子阵亡触发');
      break;
    }
    case 'fenrir': {
      const { events, sequence } = play(order);
      const shot = events('cast', 'exp_centurion', 'shadowdancer', '影舞')[0];
      sequence(events('death', hire)[0], events('summon', 'wolf3', hire)[0], events('deathrattle', hire)[0], shot);
      check(shot.n === 4 && shot.round === events('death', hire)[0].round, name + ' 二星战主亡语同轮追击');
      break;
    }
    default:
      throw Error(name + ' 缺少战斗验证');
  }
}
check(
  mixes.length === 10 && new Set(mixes.map((m) => m.hire)).size === 10 && pairs.size === 6,
  '十组混搭应涵盖六对阵营',
);
console.log('远征混搭战斗通过', mixes.map((m) => m.name).join('、'), pairs.size + ' 对阵营');
