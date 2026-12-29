import { API, CFG, advance, createBattle, intervention as core, line, makeUnit, startBattle } from '../core/v2/engine';
import { CARDS } from '../core/v2/cards';
import type { BattleState, Unit, UnitSpec } from '../core/v2/types';
import { encounters, plan, type Threat } from './encounters';

export const teams = [
  {
    name: '圣盾',
    ids: ['squire', 'templar', 'recruit', 'sunriser', 'maiden'],
    plan: '格挡养成 · 保护新兵，消耗格挡为骑士充能',
  },
  {
    name: '影刃',
    ids: ['stepper', 'fanblade', 'seeker', 'fox', 'stormkage'],
    plan: '轮转追击 · 让刺客补位，寻刃者留在第二格',
  },
  {
    name: '深渊',
    ids: ['nightsorrow', 'bloodmoon', 'darkspine', 'crawler', 'shadowdancer'],
    plan: '亡语接力 · 让祭司传功，保护后排的影舞者',
  },
  {
    name: '霜境',
    ids: ['fenrir', 'beetle', 'voice', 'drake', 'wolfraven'],
    plan: '冰冻与召唤 · 战主阵亡召狼，风之声强化灵狼',
  },
];
export const heroes = [
  {
    name: '疾风骑将',
    art: 's_master',
    desc: '冲锋抢攻，撤步保护接替者',
    skills: ['冲锋', '撤步'],
    tips: ['选一名后排移至队首，触发补位，本轮攻击 +2', '队首退至队尾，接替者补位并获 2 点护盾'],
  },
  {
    name: '筑垒工匠',
    art: 'l_ironcliffe',
    desc: '用铁桩接伤，选择爆破时机',
    skills: ['投桩', '爆破'],
    tips: ['在选中单位前放置 4 血铁桩，限一根', '引爆铁桩或召唤物，对敌前两人各造成其余血 +1 的法伤'],
  },
  {
    name: '血契督军',
    art: 'a_bloodmoon',
    desc: '以血换伤，献祭阵亡时追加 2 点法伤打队首',
    skills: ['燃血', '血祭'],
    tips: ['失去 2 血，本场攻击 +2，可触发亡语', '牺牲一半生命（向上取整），对敌方队尾造成损失量两倍的法伤，上限 6'],
  },
];
export const rules = [
  { name: '三次号令', text: '每场 3 次，每轮至多一次' },
  { name: '积蓄能量', text: '开局 2 点，每轮回 1，技能消耗 2' },
  { name: '轮替战技', text: '同招用后休息一轮，可交替使用' },
];
export interface Game {
  s: BattleState;
  // 三幕实验可注入本场的出招表，六战演练继续按原关卡取表。
  cycle?: (Threat | null)[];
  teamwork?: 'craft' | 'pact' | 'duet';

  stage: number;
  hero: number;
  rule: number;
  stock: number;
  last: number;
  alternate: boolean;
}
export interface Action {
  skill: number;
  target: number;
}
// 试验版的日石圣骑基础攻击为 3。与正式牌库分开，酒馆和战斗共用此值。
export const baseAttack = (id: string) => (id === 'templar' ? 3 : CARDS[id].atk);
const stake = 'q25_stake';
for (const e of encounters.flatMap((x) => x.enemies)) {
  CARDS[e.id] = {
    ...e,
    faction: 'enemy',
    pos: 'front',
    role: '怪物',
    tier: 1,
    text: '队首自动交锋，按预告发动技能',
    lv3: '—',
  };
}
CARDS[stake] = {
  id: stake,
  name: '铁盾桩',
  art: 'f_bonechill',
  atk: 0,
  hp: 4,
  tier: 0,
  obstacle: true,
  role: '掩体',
  pos: 'front',
  faction: 'token',
  text: '挡住攻击，后邻越过铁桩交锋',
  lv3: '—',
};

// 独立以卡面生命开局，不修改 v2 共享的 CFG。召唤物本身按卡面结算。
export function create(
  team: UnitSpec[],
  stage: number,
  hero: number,
  rule: number,
  seed: number,
  alternate = false,
): Game {
  const base = (x: UnitSpec) => ({ ...x, scale: (x.scale ?? 1) / CFG.hpScale, atkScale: x.atkScale ?? 1 });
  const s = createBattle(
    team.map(base),
    encounters[stage].enemies.map((e) => base({ id: e.id })),
    seed,
  );

  for (const u of line(s, 0)) u.atk = Math.floor(((baseAttack(u.id) * (u.lvl + 1)) / 2) * u.atkScale + 1e-9);
  s.heroActing = true; // 关闭原版英雄回能被动
  startBattle(s);
  return { s, stage, hero, rule, alternate, stock: rule === 0 ? 3 : 2, last: -1 };
}
export function actions(g: Game): Action[] {
  const { s, rule, stock, last, hero } = g;
  if (s.result || (rule === 0 && stock <= 0) || (rule === 1 && stock < 2)) return [];
  const L = line(s, 0),
    out: Action[] = [];
  function add(skill: number, u: Unit) {
    if (rule !== 2 || last !== skill) out.push({ skill, target: u.uid });
  }
  if (hero === 0 && L.length > 1) {
    L.slice(1).forEach((x) => {
      if (!x.obstacle && x.size === 1) add(0, x);
    });
    if (!L[0].obstacle && L[0].size === 1 && (!s.v4 || !L[0].token)) add(1, L[0]);
  } else if (hero === 1) {
    const stakeId = s.v4 ? 'v4_stake' : stake;
    if (!L.some((x) => x.id === stakeId)) L.forEach((x) => add(0, x));
    L.filter((x) => x.id === stakeId || x.token).forEach((x) => add(1, x));
  } else if (hero === 2) {
    L.filter((x) => !x.obstacle).forEach((x) => {
      if (x.hp >= 2) add(0, x);
      add(1, x);
    });
  }
  return out;
}
export function applyOrder(g: Game, a: Action) {
  const s = g.s,
    u = s.units[a.target];
  const freeFirst =
    s.v4 &&
    s.trinkets?.includes('t_forced_march') &&
    !(s.trinketUses?.t_forced_march);
  if (freeFirst) {
    s.trinketUses ??= {};
    s.trinketUses.t_forced_march = 1;
  } else if (g.rule === 0) g.stock--;
  else if (g.rule === 1) g.stock -= 2;
  s.stats.heroActions++;
  core.resolve(s, () => {
    API.log(s, 'command', { uid: u.uid, skill: a.skill });
    if (g.hero === 0) {
      if (a.skill === 0) core.moveToFront(s, u, 'charge');
      else {
        s.lines[0].push(s.lines[0].shift()!);
        core.moved(s, 0, [u], s.v4 ? 'withdraw' : 'rotate');
      }
      const f = line(s, 0)[0];
      if (!a.skill) {
        f.tmpAtk += 2;
        API.buff(s, f, 2, 0);
      } else API.addShield(s, f, 2);
      if (s.v4 && s.trinkets?.includes('t_shadow_letter') && !u.dead) {
        API.addShield(s, u, 3);
      }
    } else if (g.hero === 1 && a.skill === 0) {
      const stakeId = s.v4 ? 'v4_stake' : stake;
      const post = makeUnit(s, 0, { id: stakeId });
      post.size = 0;
      post.summoned = API.idx(s, u) === 0;
      // 三幕候选。保护后排时为桩后的指定队员留一面盾，给前排投桩保留挡刀价值。
      if (g.teamwork && !post.summoned) API.addShield(s, u, g.teamwork === 'duet' ? 1 : 2);
      s.units[post.uid] = post;
      s.lines[0].splice(API.idx(s, u), 0, post.uid);
      API.log(s, 'post', { uid: post.uid });
      core.refreshFront(s);
    } else if (g.hero === 1) {
      const dmg = u.hp + 1;
      u.dead = true;
      const blastTargets = s.v4 ? [...new Set(API.targetSlots(s, 1).slice(0, 2))] : API.targetSlots(s, 1).slice(0, 2);
      for (const v of blastTargets) API.castDamage(s, u, v, dmg, '爆破');
    } else {
      const loss = a.skill === 0 ? 2 : Math.ceil(u.hp / 2);
      const old = u.hp;
      API.injure(s, u, loss, null, 'sacrifice', true);
      if (u.dead) API.castDamage(s, u, line(s, 1)[0], 2, '血债');
      if (a.skill === 0) {
        API.buff(s, u, 2, 0);
        if (g.teamwork) {
          const next = line(s, 0)[API.idx(s, u) + 1];
          if (next && !next.obstacle) API.buff(s, next, 1, g.teamwork === 'duet' ? 1 : 0);
        }
      } else API.castDamage(s, u, line(s, 1).at(-1), Math.min(g.teamwork === 'pact' ? 8 : 6, 2 * (old - u.hp)), '血祭');
    }
    if (s.v4 && s.trinkets?.includes('t_marshal_seal')) {
      for (const allyUnit of line(s, 0)) {
        if (!allyUnit.dead && !allyUnit.obstacle) {
          API.heal(s, allyUnit, 2);
          API.buff(s, allyUnit, 1, 0);
        }
      }
    }
  });
}
export function forecast(g: Game, offset = 0): Threat | null {
  const cycle = g.cycle ?? plan(g.stage, g.alternate).cycle,
    t = cycle[(g.s.round + offset) % cycle.length];
  if (!t || g.s.result) return null;
  const src = line(g.s, 1).find((u) => u.id === t.source);
  return src && src.stun <= offset && !(g.s.expedition && src.silenced) ? t : null;
}
function strike(s: BattleState, t: Threat) {
  const from = line(s, 1).find((u) => u.id === t.source)!;
  const L = API.targetSlots(s, 0);
  let victims =
    t.aim === 'self'
      ? [from]
      : t.aim === 'tail'
        ? L.slice(-1)
        : t.aim === 'two'
          ? L.slice(0, 2)
          : t.aim === 'second'
            ? [L[1] ?? L[0]]
            : [L[0]];
  if (t.effect === 'crush' || t.effect === 'arrow') victims = [API.redirect(s, victims[0], 'snipe')];
  if (t.effect !== 'brace' && t.effect !== 'burn') victims = victims.map((v) => core.intercept(s, v, t.power));
  API.log(s, 'intent', { src: from.uid, targets: victims.map((x) => x.uid), label: t.name });
  for (const v of victims) {
    if (t.effect === 'brace') API.addBlock(s, v, t.power);
    else if (t.effect === 'burn') API.addBurn(s, v, t.power);
    else {
      core.attackHit(s, from, v, t.power, { label: t.name });
      if (t.effect === 'push' && !v.dead && v === L[0] && s.lines[0][0] === v.uid) API.knockback(s, 0);
    }
  }
}
// 模拟器和实机共用同一轮结算。克隆后调用即可给出准确的一轮预览。
export function step(g: Game, a?: Action, ignoreIntent = false) {
  const s = g.s;
  if (s.result) return;
  if (a && !actions(g).some((v) => v.skill === a.skill && v.target === a.target)) throw Error('操作或目标已失效');
  if (a) applyOrder(g, a);
  g.last = a?.skill ?? -1;
  if (s.result) return;
  const next = ignoreIntent ? null : forecast(g);
  advance(s, () => {
    if (next) strike(s, next);
  });
  if (g.rule === 1) g.stock = Math.min(6, g.stock + 1);
}

// 行动机会用尽后可以直接看完。保留抢先出招的机会，普通交锋也可能需要救人。
export function pauseForOrder(g: Game) {
  if (!actions(g).length) return false;
  if (!g.s.round || forecast(g) || g.s.nextSoulCrushRound === g.s.round + 1) return true;
  const c = structuredClone(g);
  step(c);
  return g.s.lines[0].some((id) => c.s.units[id].dead);
}
