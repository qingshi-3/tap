// pnpm exec vite-node scripts/expedition-engine-test.ts
import { API, advance, createBattle, freeSlots, intervention, line, startBattle } from '../src/core/v2/engine';
import type { BattleOpts, BattleState, Unit, UnitSpec } from '../src/core/v2/types';
import { applyOrder, forecast, step, type Game } from '../src/trial/game';
import type { Threat } from '../src/trial/encounters';

let checks = 0;
function equal(actual: unknown, expected: unknown, reason: string) {
  if (JSON.stringify(actual) !== JSON.stringify(expected)) {
    throw Error(`${reason}，实际 ${JSON.stringify(actual)}，预期 ${JSON.stringify(expected)}`);
  }
  checks++;
}

function battle(left: (string | UnitSpec)[], right: (string | UnitSpec)[], opts: BattleOpts = {}) {
  const spec = (unit: string | UnitSpec) => (typeof unit === 'string' ? { id: unit, scale: 3, atkScale: 1 } : unit);
  const s = createBattle(left.map(spec), right.map(spec), 117, { expedition: true, ...opts });
  s.heroActing = true;
  return startBattle(s);
}

function trial(s: BattleState, threat: Threat | null = null): Game {
  return { s, cycle: [threat], hero: 1, stage: 0, rule: 0, stock: 3, last: -1, alternate: false };
}

function kill(s: BattleState, u: Unit) {
  intervention.resolve(s, () => API.injure(s, u, u.hp, null, 'sacrifice', true));
}

// 两侧巨型按格命中，后排只在被覆盖时挨打。格挡仅吃掉其中一击。
{
  const s = battle(['chakri', 'recruit'], ['boss_boreal', 'recruit']);
  const [ally, rear] = line(s, 0),
    [foe, back] = line(s, 1);
  API.addBlock(s, ally);
  advance(s);
  equal([ally.maxHp - ally.hp, rear.maxHp - rear.hp], [4, 4], '三格横扫命中同一巨型两次并命中第三格');
  equal([foe.maxHp - foe.hp, back.maxHp - back.hp], [14, 0], '两格横扫只覆盖敌巨型');
  equal(
    s.lines.map((ids) => ids.length),
    [2, 2],
    '实体队列不展开',
  );
}

// 顺劈与双王冠按受击格索敌，巨型身后的单位处于第三格。
{
  const s = battle(['chakri', 'seeker'], ['akrane']);
  const [giant, rear] = line(s, 0);
  advance(s);
  equal([giant.maxHp - giant.hp, rear.maxHp - rear.hp], [12, 0], '顺劈命中两个受击格');
  equal(
    s.log.some((e) => e.label === 'assist'),
    false,
    '二号位协同不应在第三格发动',
  );

  const twin = battle(['chakri', 'recruit'], ['q25_guard'], { relics: ['r_twincrown'] });
  twin.twinToggle = 1;
  advance(twin);
  equal(
    line(twin, 0).map((u) => u.hp < u.maxHp),
    [true, false],
    '双王冠第二格仍属于巨型',
  );
}

// 插队仅顶替第一击，剩余命中格仍指向原队首。
{
  const s = battle(['chakri', 'monk'], ['akrane']);
  const [giant, monk] = line(s, 0);
  giant.hp = 2;
  advance(s);
  equal([monk.hp, giant.dead], [monk.maxHp, true], '插队保护一次，第二击命中巨型');
}

// 友方障碍物不消耗人口，但能占据巨兽横扫的一个攻击目标格。
{
  const s = battle(['recruit', 'recruit', 'recruit'], ['boss_boreal']);
  const g = trial(s);
  const before = freeSlots(s, 0);
  const front = line(s, 0)[0];
  applyOrder(g, { skill: 0, target: front.uid });
  const [post, a, b, c] = line(s, 0);
  equal(freeSlots(s, 0), before, '铁桩占零人口');
  step(g);
  equal([post.dead, a.maxHp - a.hp, b.maxHp - b.hp, c.maxHp - c.hp], [true, 4, 4, 0], '铁桩占一个受击格');
}

// 特殊意图只在本轮命中一次。被沉默的来源既不预告，也不出招。
{
  const threat: Threat = { source: 'q25_guard', name: '测试双击', aim: 'two', effect: 'sweep', power: 1 };
  for (const aim of ['two', 'second'] as const) {
    const s = battle(['chakri', 'recruit'], ['q25_guard']);
    const id = s.lines[0][0];
    step(trial(s, { ...threat, aim }));
    equal(s.log.find((e) => e.t === 'intent')?.targets, aim === 'two' ? [id, id] : [id], `按格施放 ${aim}`);
  }
  const g = trial(battle(['limiter'], ['q25_guard']), threat);
  equal([forecast(g), forecast(g, 1)], [null, null], '沉默来源隐藏预告');
  step(g);
  equal(
    g.s.log.some((e) => e.t === 'intent'),
    false,
    '沉默来源跳过意图',
  );
  const old = trial(battle(['limiter'], ['q25_guard'], { expedition: false }), threat);
  equal(forecast(old), threat, '原版保留意图行为');
}

// 同一目标受到两次爆破伤害。铁桩、影子等召唤物正常计数，第二和第四次阵亡各触发一次。
{
  const s = battle(['recruit'], ['boss_boreal', 'recruit'], { relics: ['r_pact'] });
  const g = trial(s);
  const [ally] = line(s, 0),
    [giant, rear] = line(s, 1);
  const atk = ally.atk;
  applyOrder(g, { skill: 0, target: ally.uid });
  applyOrder(g, { skill: 1, target: s.lines[0][0] });
  equal([giant.maxHp - giant.hp, rear.maxHp - rear.hp], [10, 0], '爆破仅命中巨型');
  equal([s.allyDeaths, s.grave[0].length, ally.atk], [1, 0, atk], '铁桩是第一名阵亡者');
  for (let i = 2; i <= 6; i++) {
    const shadow = API.summon(s, 0, 'shade')!;
    kill(s, shadow);
    equal([s.allyDeaths, ally.atk], [i, atk + Math.min(2, Math.floor(i / 2))], `契约第 ${i} 次阵亡`);
  }
}

// 复活从坟场取回原始倍率，保留恶魔之门的一血限制。重生与复活不应混淆。
{
  const spec: UnitSpec = { id: 'akrane', lvl: 2, scale: 1.65, atkScale: 1.75 };
  const s = battle(['recruit', spec], ['recruit'], { relics: ['r_pact'] });
  const [ally, unit] = line(s, 0);
  const atk = ally.atk;
  unit.rebirth = true;
  kill(s, unit);
  equal([unit.hp, s.grave[0].length, s.allyDeaths ?? 0], [1, 0, 0], '原位重生不算阵亡');
  kill(s, unit);
  const restored: BattleState = JSON.parse(JSON.stringify(s));
  const revived = API.revive(restored, 0, (grave) => grave[0], 'back', 1)!;
  equal([revived.hp, revived.maxHp, revived.atk], [1, unit.maxHp, unit.atk], '读档复活沿用原倍率');
  kill(restored, revived);
  equal(
    [restored.allyDeaths, restored.grave[0].length, restored.units[ally.uid].atk],
    [2, 1, atk + 1],
    '复活不回退阵亡计数',
  );
}

// 原生首领、亡语、词缀及非伤害效果。
{
  const s = battle(['chakri', 'recruit'], ['boss_obelisk', 'boss_obelisk', 'boss_sandpanther']);
  const [giant] = line(s, 0);
  step(trial(s));
  equal(
    s.log.filter((e) => e.label === '沙暴炮').map((e) => e.uid),
    [giant.uid, giant.uid],
    '沙豹前两格炮击',
  );

  const silence = battle(['chakri', 'recruit'], ['boss_soulstealer']);
  equal(
    line(silence, 0).map((u) => !!u.silenced),
    [true, false],
    '噬魂者的第二格沉默',
  );
  const affix = battle(['chakri', 'recruit'], ['recruit'], { affixes: ['silencer'] });
  equal(
    line(affix, 0).map((u) => !!u.silenced),
    [true, false],
    '词缀第二格沉默',
  );

  const night = battle([{ id: 'nightsorrow', lvl: 3 }, 'recruit'], ['boss_boreal', 'recruit']);
  kill(night, line(night, 0)[0]);
  equal(
    line(night, 1).map((u) => u.maxHp - u.hp),
    [4, 0],
    '夜哀亡语双格命中',
  );

  const lion = battle(['chakri', { id: 'lion', lvl: 3 }], ['recruit']);
  advance(lion);
  equal(
    line(lion, 0).map((u) => u.shield),
    [2, 0],
    '护盾按实体只发一次',
  );
}

// 未选择三幕远征时，保持原有状态形状和按实体目标选择。
{
  const s = createBattle([{ id: 'recruit' }], [{ id: 'recruit' }]);
  equal(['expedition' in s, 'allyDeaths' in s], [false, false], '未启用时省略新字段');
  const old = battle(['chakri', 'recruit'], ['akrane'], { expedition: false });
  advance(old);
  equal(
    line(old, 0).map((u) => u.maxHp - u.hp),
    [6, 6],
    '旧模式保留按实体顺劈',
  );
  kill(old, line(old, 0)[0]);
  equal(Object.keys(old.grave[0][0]), ['id', 'lvl', 'tier'], '旧坟场格式');
}
// 接力以真正结算的额外攻击为准；仅有触发日志时可能已失去出手者或目标。
const relays = (s: BattleState) => s.log.filter((e) => e.t === 'attack' && e.label === '接力');
const bind = (s: BattleState) => {
  const [lead, follower] = line(s, 0);
  s.relay = { lead: lead.uid, follower: follower.uid };
  return { lead, follower };
};
const hit = (s: BattleState, u: Unit) => intervention.resolve(s, () => intervention.attackHit(s, line(s, 1)[0], u, 1));

// 第一次消耗格挡触发，其他成员消耗格挡不抢先触发；第二层格挡及后续阵亡都不重复触发。
{
  const s = battle(['squire', 'recruit', 'recruit'], ['q25_guard']);
  const { lead, follower } = bind(s);
  const [enemy] = line(s, 1);
  hit(s, follower);
  equal([relays(s).length, s.relay?.lead], [0, lead.uid], '非绑定者消耗格挡');
  API.addBlock(s, lead);
  hit(s, lead);
  equal([s.relay, lead.block, enemy.maxHp - enemy.hp], [undefined, 1, follower.atk], '消耗格挡后接力实际伤害');
  equal(s.log.find((e) => e.t === 'relay')?.cause, 'blockConsumed', '格挡接力原因');
  hit(s, lead);
  kill(s, lead);
  equal(
    relays(s).map((e) => [e.src, e.uid]),
    [[follower.uid, enemy.uid]],
    '格挡、阵亡共用一次接力',
  );
  equal(s.stats.heroActions, 0, '接力不占英雄号令');
}

// 阵亡接力与补位叠加，出手时已包含卡牌成长和补位加攻。
{
  const s = battle(['recruit', 'darkspine'], ['q25_guard'], { relics: ['r_scroll'] });
  const { lead, follower } = bind(s);
  const atk = follower.atk;
  const [enemy] = line(s, 1);
  kill(s, lead);
  equal([s.relay, s.lines[0][0], follower.atk], [undefined, follower.uid, atk + 3], '后排成长后补位');
  equal(s.log.find((e) => e.t === 'relay')?.cause, 'allyDeath', '阵亡接力原因');
  equal([relays(s).length, enemy.maxHp - enemy.hp], [1, atk + 3], '补位后按当前攻击出手');
}

// 同名队员互换，阵亡时先亡语召唤占队首，仍由开战锁定的 uid 出手。
{
  const s = battle(['crawler', 'recruit', 'recruit'], ['q25_guard']);
  const { lead, follower } = bind(s);
  API.swapUnits(s, follower, line(s, 0)[2]);
  const saved: BattleState = JSON.parse(JSON.stringify(s));
  kill(saved, saved.units[lead.uid]);
  equal(line(saved, 0)[0].id, 'shade', '亡语召唤物先入场');
  equal(
    relays(saved).map((e) => e.src),
    [follower.uid],
    '读档及同名换位仍锁定原搭档',
  );
}

// 第一次事件已消费，即使原搭档暂不可行动，也不会留到下一次。
for (const reason of ['沉默', '冰冻', '阵亡', '放逐', '障碍物']) {
  const s = battle(['squire', reason === '障碍物' ? 'daemongate' : 'recruit', 'recruit'], ['q25_guard']);
  const { lead, follower } = bind(s);
  if (reason === '沉默') API.silence(s, follower);
  if (reason === '冰冻') API.freeze(s, follower);
  if (reason === '阵亡') kill(s, follower);
  if (reason === '放逐') s.lines[0].splice(1, 1);
  hit(s, lead);
  equal([s.relay, relays(s).length], [undefined, 0], `搭档${reason}时接力消耗但不出手`);
  equal(s.log.find(e => e.t === 'relayBlocked')?.reason, reason, '接力中断原因');
  if (reason === '放逐') s.lines[0].push(follower.uid);
  if (reason === '冰冻') follower.stun = 0;
  if (reason === '沉默') follower.silenced = false;
  kill(s, lead);
  equal(relays(s).length, 0, `搭档${reason}后接力不补发`);
}

// 先格挡、后排在同一轮范围攻击中阵亡。入队后应再次确认出手者存活。
{
  const s = battle(['recruit', 'recruit', 'recruit'], ['akrane']);
  const { lead, follower } = bind(s);
  API.addBlock(s, lead);
  follower.hp = 1;
  step(trial(s));
  equal([s.relay, follower.dead, relays(s).length], [undefined, true, 0], '同轮阵亡取消待结算接力');
}

// 旧模式忽略误传的绑定信息。
{
  const old = battle(['squire', 'recruit'], ['q25_guard'], { expedition: false });
  const { lead } = bind(old);
  hit(old, lead);
  kill(old, lead);
  equal([old.relay?.lead, relays(old).length], [lead.uid, 0], '旧模式禁用接力');
}

// 同步交锋中敌队首已受致死伤害，仍完成反击并消耗格挡，接力应命中剩余敌人。
{
  const s = battle(['squire', 'recruit'], ['q25_guard', 'q25_guard']);
  const { follower } = bind(s);
  const [front, next] = line(s, 1);
  front.hp = 1;
  step(trial(s));
  equal([front.dead, s.relay], [true, undefined], '同步击杀时格挡仍消费接力');
  equal(
    relays(s).map((e) => [e.src, e.uid]),
    [[follower.uid, next.uid]],
    '同步击杀后攻击存活敌人',
  );
}
console.log(`三幕远征引擎通过 ${checks} 项断言。`);
