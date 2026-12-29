import { CARDS } from '../core/v2/cards';
import type { BattleState, LogEntry } from '../core/v2/types';

const at = (e: LogEntry, uid: unknown, side = 0) => e.snap.lines[side].find((u) => u.uid === uid);

// 只认这一次攻击或施法本身落到目标身上的结果。受击钩子可在中途换位，
// 伤害分摊也可能先写另一名单位的记录。越过下一次独立动作就放弃归因。
export function impact(log: LogEntry[], i: number): string {
  const action = log[i];
  if (!action || (action.t !== 'attack' && action.t !== 'cast')) return '';
  if (!at(action, action.uid, 1)) return '';
  for (let j = i + 1; j < log.length; j++) {
    const e = log[j];
    if (e.round !== action.round || ['attack', 'cast', 'command', 'intent', 'death', 'end'].includes(e.t)) break;
    if (e.uid !== action.uid) continue;
    if (e.t === 'hit') {
      if (e.src !== action.src || e.kind !== action.label) return '';
      if (e.blockUsed) return '被格挡';
      if (e.dmg === 0) return '未破甲';
    }
    if (e.t === 'absorb') return `护盾吸收 ${e.n}`;
    if (e.t === 'damage') {
      if (e.src !== action.src || e.kind !== action.t) return '';
      const left = at(e, action.uid, 1);
      if (!left) return '';
      const lost = Number(e.n) + Math.min(0, left.hp);
      return (e.absorbed ? `耗盾 ${e.absorbed}，` : '') + `扣血 ${lost}`;
    }
  }
  return '';
}

// 战报中只突出一段已经结算的配合。用当时的快照确认位置、状态、存活者，
// 不用战斗结束后的队列反推。技能名区分同一来源的不同施法。
export function comboMoment(s: BattleState) {
  const log = s.log;
  const name = (uid: unknown) => CARDS[s.units[Number(uid)].id].name;
  let fallback: { i: number; text: string } | undefined;
  for (const [i, e] of log.entries()) {
    const ally = at(e, e.uid);
    const next = log[i + 1];
    if (e.t === 'hit' && e.blockUsed && ally?.id === 'templar' && !ally.silenced && next?.t === 'block') {
      const team = e.snap.lines[0];
      if (team[team.indexOf(ally) + 1]?.uid === next.uid && next.n === 1 && next.round === e.round)
        return { i: i + 1, text: `日石圣骑挡下攻击，给身后的${name(next.uid)}传了 1 层格挡` };
    }
    if (
      e.t === 'block' &&
      s.reinforced &&
      !e.round &&
      ally?.id === 'wolf1' &&
      log[i - 1]?.t === 'buff' &&
      log[i - 1].uid === e.uid
    ) {
      const summon = log.find((x) => x.t === 'summon' && x.uid === e.uid);
      if (
        summon &&
        at(summon, summon.src)?.id === 'snowchaser' &&
        summon.snap.lines[0].some((u) => u.id === 'voice' && !u.silenced)
      )
        return { i, text: `留位召狼，风之声助阵，灵狼 ${ally.atk} 攻 ${ally.hp} 血、${ally.block} 层格挡` };
    }
    if (e.t === 'buff' && ally && next?.t === 'deathrattle' && s.units[Number(next.uid)]?.id === 'bloodmoon') {
      const source = name(next.uid);
      let atk = 0,
        hp = 0,
        count = 0,
        last = i;
      for (let k = i; k < log.length && log[k].round === e.round; k++) {
        const buff = log[k];
        if (buff.t === 'buff' && buff.uid === e.uid && log[k + 1]?.t === 'deathrattle' && log[k + 1].uid === next.uid) {
          atk += Number(buff.atk);
          hp += Number(buff.hp);
          count++;
          last = k;
        }
      }
      if (count > 1) return { i: last, text: `${source}亡语触发 ${count} 次，${name(e.uid)}共加 ${atk} 攻 ${hp} 血` };
    }
    if (e.t !== 'cast' && e.t !== 'attack') continue;
    const src = s.units[Number(e.src)];
    const target = at(e, e.uid, 1);
    if (src?.side !== 0 || !target || e.label === '接力') continue;
    const result = impact(log, i);
    if (!result) continue;
    const effect = (why: string) => ({ i, text: `${why} → ${name(e.uid)}，${result}` });
    if (e.t === 'cast') {
      const actor = name(e.src);
      switch (e.label) {
        case '冰爆':
          return effect('召唤失败时敌方队首已冰冻，塞壬追加冰爆');
        case '换位狐火':
          return effect(s.foxfire ? `${actor}换到队首，狐火 ${e.n} 点` : '灯笼狐换到队首，追加狐火');
        case '塞壬': {
          const frost = target.stun && e.snap.lines[0].some((u) => u.hp > 0 && !u.silenced && CARDS[u.id].frostCast);
          if (log.slice(i + 1).find((x) => x.t === 'cast' && x.src === e.src && x.round === e.round)?.label === '冰爆')
            break;
          return effect(`满阵召唤失败，${actor}施法${frost ? '，冰冻增伤 1' : ''}`);
        }
        case '影舞':
          return effect(`队友触发亡语，${actor}追击`);
        case '晨曦':
          return effect('格挡充能，晨曦骑士施法');
        case '狼鸦':
          return effect(`召唤物阵亡，${actor}追击`);
        case '灯笼狐':
          fallback ??= effect(s.foxfire ? `${actor}补位，按攻击施法 ${e.n} 点` : `${actor}补位施法`);
          break;
      }
    }
    if (e.label === '影步追击') return effect('忍徒换下，追击队首');
    if (e.label === '换位突袭') return effect('扇刃刺客换到队首，立即突袭');
    if (e.label === '援击') return effect(`前邻消耗格挡，${name(e.src)}援击`);
    if (e.label === '格挡反击') return effect('圣殿新兵消耗格挡，立即反击');
    if (
      e.label === 'combo' &&
      src.id === 'fanblade' &&
      log.slice(0, i).some((x) => x.t === 'enterFront' && x.uid === e.src)
    )
      return effect('扇刃刺客补位后连击');
    if (e.label === 'assist' && src.id === 'seeker') {
      const pulled = log
        .slice(0, i)
        .some((x) => x.t === 'move' && x.why === 'pull' && (x.uids as number[]).includes(target.uid));
      if (pulled) return effect('敌人被拉到队首，寻刃者协同追击');
      fallback ??= effect('队友出手，寻刃者协同追击');
    }
    if (e.label === 'snipe' && src.id === 'whistler') return effect('鸣镝射手在后排充能狙击');
    if (e.label === 'snipe' && src.id === 'stormkage') return effect('队友补位，风暴影充能狙击');
  }
  return fallback;
}
