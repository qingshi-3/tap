import { drills } from '../expedition/drills';
import { comboMoment, impact } from '../expedition/highlight';
import { CARDS } from '../core/v2/cards';
import type { LogEntry } from '../core/v2/types';
import { heroes, step, type Game } from '../trial/game';

export const who = (g: Game, uid: unknown) => CARDS[g.s.units[Number(uid)]?.id]?.name ?? '队员';
const names = (g: Game, ids: number[]) => [...new Set(ids)].map((id) => who(g, id)).join('、');
const signed = (v: unknown) => (Number(v) >= 0 ? '+' + v : String(v));
const attackNames: Record<string, string> = { assist: '协同', combo: '连击', snipe: '狙击' };

// 传功直接写入 buff，随后才记亡语。根据亡语拥有者及继承的原牌辨认，保留共鸣的每一次触发。
export function transfer(g: Game, e: LogEntry, next?: LogEntry) {
  if (e.t !== 'buff') return false;
  if (e.why === 'bloodmoon') return true;
  if (next?.t !== 'deathrattle') return false;
  const owner = g.s.units[Number(next.uid)];
  return owner.id === 'bloodmoon' || owner.id === 'v4_bloodmoon' || owner.extra.includes('bloodmoon');
}

export function battleReport(g: Game) {
  const rows: { round: number; text: string; key: boolean }[] = [];
  const log = g.s.log;
  const moment = comboMoment(g.s);
  let round = 0;
  for (const [i, e] of log.entries()) {
    const unit = who(g, e.uid),
      src = who(g, e.src);
    if (e.t === 'command') round = e.round + 1;
    if (e.t === 'round') round = e.round;
    const add = (text: string, key = false) => rows.push({ round, text, key });
    switch (e.t) {
      case 'command':
        add(`${heroes[g.hero].name}对${unit}下令 · ${heroes[g.hero].skills[Number(e.skill)]}`, true);
        break;
      case 'devour': {
        const eaten = g.s.units[Number(e.uid)];
        const inherited = g.s.units[Number(e.src)].extra.includes(eaten.id);
        add(`${src}吞噬${unit}${inherited ? '，继承其技能' : ''}`, true);
        break;
      }
      case 'specialty':
        if (g.s.drill)
          add(
            src + ' · ' + drills[g.s.drill.id].name + '专长' + (g.s.drill.id === 'rush' ? '追击队尾' : ' → ' + unit),
            true,
          );
        break;
      case 'practice':
        if (g.s.drill) add(drills[g.s.drill.id].name + ' · ' + unit + '完成演练', true);
        break;
      case 'buff': {
        const gain = `${signed(e.atk)}/${signed(e.hp)}`;
        if (e.why === 'drill' && g.s.drill) add(drills[g.s.drill.id].name + ' · ' + unit + ' ' + gain, true);
        else if (e.why === 'region') add('地区 · ' + unit + ' ' + gain, true);
        else if (e.why === 'mentor') add(`${src}${g.s.v4 ? '培养' : '带队'} → ${unit} ${gain}`, true);
        else if (e.why === 'bloodmoon') add(`${src}传功 → ${unit} ${gain}`, true);
        else if (transfer(g, e, log[i + 1])) {
          add(`${who(g, log[i + 1].uid)}传功 → ${unit} ${gain}`, true);
        } else add(`${unit} ${gain}`);
        break;
      }
      case 'retreatAlive':
        add(`${unit}生还退阵，${who(g, e.nextUid)}补位接阵`, true);
        break;
      case 'seal':
        add(`${unit}位于起始第 2 格，技能被镇魂首卫封印`, true);
        break;
      case 'unseal':
        add(`镇魂首卫倒下，${unit}解除封印`, true);
        break;
      case 'clearBlock':
        add(`${unit}的 ${e.n} 层格挡被消去`, true);
        break;
      case 'dispel':
        add(`${src}消去了${unit}的稳固与援护`, true);
        break;
      case 'pantherFlaw':
        add(`沙暴古碑已碎，${unit}炮击落空并暴露破绽（受伤害 +2）！`, true);
        break;
      case 'deathrattle':
        if (!transfer(g, log[i - 1], e)) add(`${unit}触发亡语`, true);
        break;
      case 'iceguard':
        add(`${src}满阵召狼失败，${unit}在队首获得 1 层格挡`, true);
        break;
      case 'coverShot':
        add(`${src}消耗格挡，${unit}额外充能 1 点`, true);
        break;
      case 'relayBlocked':
        add(`${who(g, e.lead)}${e.cause === 'allyDeath' ? '阵亡' : '消耗格挡'}，${unit}因${e.reason}未能接力`, true);
        break;
      case 'relay':
        add(`${who(g, e.lead)}${e.cause === 'allyDeath' ? '阵亡' : '消耗格挡'}，${unit}获得接力机会`, true);
        break;
      case 'attack': {
        const label = String(e.label);
        if (label !== 'clash') {
          const result = label === '接力' ? impact(log, i) : '';
          add(`${src}${attackNames[label] ?? label} → ${unit}` + (result ? '，' + result : ''), true);
        }
        break;
      }
      case 'intent':
        add(`${src}发动${e.label} → ${names(g, e.targets as number[])}`, true);
        break;
      case 'cast':
        if (g.s.foxfire && g.s.units[Number(e.src)]?.side === 0 && ['灯笼狐', '换位狐火'].includes(String(e.label)))
          add(`${src}${e.label === '灯笼狐' ? '补位施法' : '换位狐火'} → ${unit} · ${e.n} 点法伤`, true);
        else add(`${src}施放${e.label} → ${unit}`, true);
        break;
      case 'damage': {
        const kind = e.kind === 'burn' ? '灼烧' : e.kind === 'fatigue' ? '疲劳' : e.kind === 'sacrifice' ? '献祭' : src;
        const target = e.snap.lines[g.s.units[Number(e.uid)].side].find((u) => u.uid === e.uid);
        const over = target ? Math.max(0, -target.hp) : 0;
        add(
          `${kind} → ${unit} −${Number(e.n) - over} 生命${e.absorbed ? '，护盾吸收 ' + e.absorbed : ''}${over ? '，溢出 ' + over : ''}`,
        );
        break;
      }
      case 'absorb':
        add(`${unit}的护盾吸收 ${e.n}`);
        break;
      case 'hit':
        if (e.blockUsed) add(`${unit}格挡了${src}的攻击`);
        break;
      case 'redirect':
        add(`${unit}援护${who(g, e.from)}`, true);
        break;
      case 'insert':
        add(`${unit}插队，替${who(g, e.saved)}承伤`, true);
        break;
      case 'death':
        add(unit + '阵亡');
        break;
      case 'post':
        add('投下铁盾桩');
        break;
      case 'banish':
        add(unit + '被放逐两轮');
        break;
      case 'unbanish':
        add(unit + '归队');
        break;
      case 'revive':
        add(unit + '复活归队', true);
        break;
      case 'rebirth':
        add(unit + '复生');
        break;
      case 'packReserve':
        add('群生 · ' + unit + '阵亡，灵狼接阵', true);
        break;
      case 'summon':
        add(`${e.src ? src : ''}召唤${unit}`);
        break;
      case 'summonFail':
        add(`队列已满，${CARDS[String(e.id)].name}未能入场`);
        break;
      case 'enterFront':
        add(unit + '补位');
        break;
      case 'wound':
        add(`${unit}重伤，本场无法回复生命`, true);
        break;
      case 'breakShield':
        add(`${unit}的 ${e.n} 点临时护盾被清除`, true);
        break;
      case 'heal':
        add(`${unit}恢复 ${e.n} 生命`);
        break;
      case 'block':
        if (e.why === 'inherit') add('吞噬反击 · 新兵给收割者 1 层格挡', true);
        else if (e.why === 'step') add(`${src}换下，${unit}格挡 +${e.n}`, true);
        else add(`${unit}格挡 +${e.n}`);
        break;
      case 'shield':
        if (e.why === 'frostguard') add('反冻续战 · 先锋给甲虫 2 护盾', true);
        else if (e.why === 'region') add('地区 · ' + unit + '护盾 +' + e.n, true);
        else if (e.why === 'drill' && g.s.drill) add(drills[g.s.drill.id].name + ' · ' + unit + '护盾 +' + e.n, true);
        else add(`${unit}护盾 +${e.n}`);
        break;
      case 'burn':
        add(`${unit}灼烧 +${e.n}`);
        break;
      case 'stun':
        add(unit + '被冰冻');
        break;
      case 'silence':
        add(unit + '被沉默');
        break;
      case 'void':
        add('队首提前阵亡，跳过交锋');
        break;
      case 'phase2':
        add('机甲主宰进入第二阶段，剩余部件获得 +1/+1', true);
        break;
    }
    if (moment?.i === i) add('配合 · ' + moment.text, true);
  }
  return rows;
}

// 下令在引擎推进轮数前发生，期间产生的施法与接力归入即将开始的那一轮，与战报标题一致。
function roundOf(log: LogEntry[], i: number) {
  for (let k = i; k >= 0; k--) {
    const e = log[k];
    if (e.t === 'round') return e.round;
    if (e.t === 'command') return e.round + 1;
  }
  return 0;
}

export function battleHighlight(g: Game) {
  const start = g.s.log.find((e) => e.t === 'relay' || e.t === 'relayBlocked');
  if (start) {
    const cause = who(g, start.lead) + (start.cause === 'allyDeath' ? '阵亡' : '消耗格挡');
    const partner = who(g, start.uid);
    const index = g.s.log.findIndex((e) => e.t === 'attack' && e.label === '接力' && e.src === start.uid);
    if (index >= 0) {
      const hit = g.s.log[index],
        result = impact(g.s.log, index);
      return (
        `第 ${roundOf(g.s.log, index)} 轮 · ${cause}，${partner}接力 → ${who(g, hit.uid)}` +
        (result ? '，' + result : '')
      );
    }
    return `${cause}，${partner}${start.reason ? '因' + start.reason : ''}未能接力`;
  }
  if (g.s.result && g.s.result !== 'win' && g.stock > 0) return `还有 ${g.stock} 次号令可用。试试在敌人出招前下令。`;
  const moment = comboMoment(g.s);
  if (moment) {
    const round = roundOf(g.s.log, moment.i);
    return (round ? `第 ${round} 轮` : '开战') + ' · ' + moment.text;
  }
  return (
    battleReport(g)
      .filter((row) => row.key)
      .at(-1)?.text ?? '交锋结束'
  );
}

// 只模拟等一轮的分支。直接读取引擎选中的目标，包括援护、插队、巨型重复命中和首领原生技能。
export function threatPreview(g: Game) {
  const copy = structuredClone({ ...g, s: { ...g.s, log: [] as LogEntry[] } });
  step(copy);
  const { log, units } = copy.s;
  const intent = log.find((e) => e.t === 'intent');
  const casts = log.filter((e) => e.t === 'cast' && units[Number(e.src)].side === 1);
  const frozen = log.find((e) => e.t === 'stun' && units[Number(e.uid)].side === 0);
  const attacks = log.filter((e) => e.t === 'attack' && units[Number(e.src)].side === 1);
  const victims = new Set<number>(),
    sources = new Set<number>();
  const note: string[] = [];
  if (intent) {
    const ids = intent.targets as number[];
    ids.forEach((id) => victims.add(id));
    sources.add(Number(intent.src));
    const t = g.cycle?.[g.s.round % g.cycle.length];
    const amount = t && (t.effect === 'brace' ? '格挡 +' : t.effect === 'burn' ? '灼烧 +' : '威力 ') + t.power;
    note.push(`${who(g, intent.src)} · ${intent.label} → ${names(copy, ids)}  ${amount ?? ''}`);
  }
  for (const cast of casts) {
    victims.add(Number(cast.uid));
    sources.add(Number(cast.src));
  }
  if (casts.length)
    note.push(
      `${casts[0].label} → ${names(
        copy,
        casts.map((e) => Number(e.uid)),
      )}`,
    );
  if (frozen) {
    victims.add(Number(frozen.uid));
    if (frozen.src) sources.add(Number(frozen.src));
    note.push(`冰冻 → ${who(copy, frozen.uid)}`);
  }
  if (!intent && attacks.length) {
    const main = attacks[0];
    const ids = (main.uids as number[]) ?? [Number(main.uid)];
    ids.forEach((id) => victims.add(id));
    sources.add(Number(main.src));
    const label = attacks.some((e) => e.label === 'combo') ? '连击' : ids.length > 1 ? '横扫' : '交锋';
    note.unshift(`${who(copy, main.src)}${label} → ${names(copy, ids)}`);
  }
  return { victims, sources, text: note.join('　·　') || '敌方本轮没有出招' };
}
