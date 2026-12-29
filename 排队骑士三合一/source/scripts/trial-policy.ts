// 配对战斗和旅程模拟共用策略，不读取参数或启动模拟。
import { actions, step, type Game, type Action } from '../src/trial/game';

function advance(g: Game, action?: Action, ignoreIntent = false) {
  const round = g.s.round;
  step(g, action, ignoreIntent);
  g.s.log.length = 0;
  if (!g.s.result && (g.s.round <= round || g.s.round > 100)) {
    throw new Error(`第 ${round} 轮推进异常，执行 ${JSON.stringify(action ?? '等待')}`);
  }
}

// 只看技能优先级和当前队列位置。首选不可用就用另一招，同技能选最靠前的合法目标。
function fixed(g: Game, opts: Action[], preferred: number): Action | undefined {
  const front = (a: Action) => {
    const u = g.s.units[a.target];
    return u ? g.s.lines[u.side].indexOf(a.target) : 0;
  };
  return opts.sort((a, b) => (a.skill === b.skill ? front(a) - front(b) : a.skill === preferred ? -1 : 1))[0];
}

function forecast(g: Game, action?: Action) {
  const c = structuredClone(g);
  advance(c, action);
  while (!c.s.result) advance(c);
  const hp = (side: 0 | 1) => c.s.lines[side].reduce((sum, uid) => sum + c.s.units[uid].hp, 0);
  return { rank: c.s.result === 'win' ? 2 : c.s.result === 'draw' ? 1 : 0, margin: hp(0) - hp(1) };
}

// 只对本轮每个合法选项（包括等待）分别做一次结算。盲测仅在估分副本上省略特殊意图。
export function readRound(g: Game, opts: Action[], blind: boolean): Action | undefined {
  const enemyHp = g.s.lines[1].reduce((hp, id) => hp + g.s.units[id].hp, 0);
  // 号令稀缺且敌人血量多时，提高消耗门槛。回能与冷却制的机会成本更低。
  const cost = g.rule === 0 ? Math.min(4, enemyHp / (4 * g.stock)) : g.rule === 1 ? 1 : 0.5;
  let best = -Infinity,
    chosen: Action | undefined;
  for (const a of [undefined, ...opts]) {
    const c = structuredClone(g);
    advance(c, a, blind);
    const { s } = c;
    // 单位的存活、格挡、面板成长均折成血量估分。障碍物缺乏攻击，降低残血权重。
    const material = (side: 0 | 1) =>
      s.lines[side].reduce((sum, uid) => {
        const u = s.units[uid];
        const hp = u.hp + u.shield + 2 * u.block - Math.min(u.hp, u.burn ?? 0);
        if (u.obstacle) return sum + hp * 0.5;
        return sum + hp + 0.75 * u.atk + u.charge * 0.5 - (u.stun ? 2 : 0);
      }, 0);
    const board =
      s.result === 'win' ? 1000 : s.result === 'lose' ? -1000 : s.result === 'draw' ? -500 : material(0) - material(1);
    const value = board - (a ? cost : 0);
    if (value > best) {
      best = value;
      chosen = a;
    }
  }
  return chosen;
}

export type Policy = 'auto' | 'first' | 'second' | 'search' | 'read' | 'blind';
export function play(initial: Game, policy: Policy) {
  const g = structuredClone(initial);
  let uses = 0;
  while (!g.s.result) {
    let action: Action | undefined;
    const opts = policy === 'auto' ? [] : actions(g);
    if (policy === 'search' && opts.length) {
      // 只选本轮动作，之后都等待。已能取胜就省技能，平分优先等待。
      let best = forecast(g);
      if (best.rank === 2) {
        while (!g.s.result) advance(g);
        break;
      }
      for (const opt of opts) {
        const v = forecast(g, opt);
        if (v.rank > best.rank || (v.rank === best.rank && v.margin > best.margin)) {
          action = opt;
          best = v;
        }
      }
    } else if ((policy === 'read' || policy === 'blind') && opts.length) {
      action = readRound(g, opts, policy === 'blind');
    } else if (opts.length) {
      action = fixed(g, opts, policy === 'first' ? 0 : 1);
    }
    if (action) uses++;
    advance(g, action);
  }
  return { result: g.s.result, uses, rounds: g.s.round };
}

// 两组的第 i 项必须对应同一开局。分别呈现读预告获益和受损，避免净差掩盖方向相反的变化。
export function pairedWins(read: boolean[], blind: boolean[]) {
  if (read.length !== blind.length) throw new Error('配对样本数不同');
  if (!read.length) return '—';
  const gained = read.filter((v, i) => v && !blind[i]).length;
  const lost = read.filter((v, i) => !v && blind[i]).length;
  const delta = (100 * (gained - lost)) / read.length;
  return `${delta >= 0 ? '+' : ''}${delta.toFixed(1)} (${gained}/${lost})`;
}
