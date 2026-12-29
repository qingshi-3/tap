import { CARDS, RUN_POOL } from '../src/core/v2/cards';
import { CFG, createBattle, startBattle } from '../src/core/v2/engine';
import type { BattleState } from '../src/core/v2/types';
import { paths } from '../src/expedition/paths';
import { roster } from '../src/expedition/encounters';
import type { Threat } from '../src/trial/encounters';
import { step, type Game } from '../src/trial/game';

function check(ok: unknown, message: string): asserts ok {
  if (!ok) throw Error(message);
}
const pool = new Set(RUN_POOL.map((c) => c.id));
check(new Set(paths.map((p) => p.id)).size === 8 && paths.length === 8, '八支应有独立编号');
for (const faction of ['shield', 'blade', 'abyss', 'frost']) {
  check(paths.filter((p) => p.faction === faction).length === 2, faction + '需有两支');
}
for (const p of paths) {
  const ids = [...p.core, ...p.partners];
  check(
    ids.every((id) => pool.has(id)),
    p.name + '包含卡池外单位',
  );
  check(p.core.every((id) => p.example.includes(id)) && p.example.every((id) => ids.includes(id)), p.name + '阵容漏卡');
  check(
    p.core.some((id) => CARDS[id].faction === p.faction),
    p.name + '没有本流派核心',
  );
  const sizes = p.example.map((id) => CARDS[id].size ?? 1);
  const slots = sizes.reduce((a, b) => a + b, 0);
  check([4, 5].includes(slots) && sizes.filter((n) => n > 1).length <= 1, p.name + '阵容越界');
}

// 只验证各支的触发条件。双方均用一星原始面板，敌人保留原生技能，关闭额外敌招、遗物和英雄干预。
function play(
  ids: string[],
  enemy: string[],
  rounds: number,
  cycle: (Threat | null)[] = [null],
  charge = false,
  reinforced = true,
): BattleState {
  const make = (id: string) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1 });
  const s = createBattle(ids.map(make), enemy.map(make), 2708, { expedition: true, runMode: true });
  if (reinforced) s.reinforced = true;
  s.heroActing = true;
  startBattle(s);
  const game: Game = { s, cycle, hero: 0, stage: 0, rule: 0, stock: 1, last: -1, alternate: false };
  for (let i = 0; i < rounds && !s.result; i++)
    step(game, charge && i === 0 ? { skill: 0, target: unit(s, 'fanblade').uid } : undefined);
  return s;
}
function pair(id: string, enemy: string[], rounds: number, change: (ids: string[]) => void) {
  const path = paths.find((p) => p.id === id)!;
  const original = path.example;
  const modified = [...original];
  change(modified);
  return [play(original, enemy, rounds), play(modified, enemy, rounds)];
}
function swap(a: number, b: number) {
  return (ids: string[]) => {
    [ids[a], ids[b]] = [ids[b], ids[a]];
  };
}
check(roster.length > 0, '远征敌人缺失');
function unit(s: BattleState, id: string) {
  const u = Object.values(s.units).find((u) => u.id === id);
  check(u, '找不到单位 ' + id);
  return u;
}
const casts = (s: BattleState, name: string) => s.log.filter((e) => e.t === 'cast' && e.label === name).map((e) => e.n);
const attacks = (s: BattleState, label: string) =>
  s.log.filter((e) => e.t === 'attack' && e.label === label).map((e) => s.units[Number(e.src)].id);
const same = (actual: unknown, expected: unknown, label: string) => {
  check(JSON.stringify(actual) === JSON.stringify(expected), label + '，实际 ' + JSON.stringify(actual));
};
{
  const [a, b] = pair('dawn', ['boss_wolfpunch'], 3, swap(1, 2));
  same(
    [unit(a, 'recruit').atk, casts(a, '晨曦'), casts(b, '晨曦'), unit(b, 'sunriser').charge],
    [3, [4], [], 2],
    '新兵和圣骑互换后，晨曦少一层充能',
  );
}
{
  const [a, b] = pair('guard', ['exp_cannon'], 3, swap(1, 2));
  same(
    [unit(a, 'sworn').hp, unit(a, 'sworn').shield, unit(b, 'sworn').dead, attacks(a, 'snipe')],
    [3, 2, true, ['whistler']],
    '打散前邻后，佣兵第三轮阵亡',
  );
}
{
  const [a, b] = pair('rotation', ['exp_wolf', 'exp_hound'], 2, swap(0, 1));
  same(
    [
      attacks(a, 'combo'),
      attacks(b, 'combo'),
      unit(a, 'exp_wolf').dead,
      unit(b, 'exp_wolf').hp,
      unit(a, 'stormkage').charge,
    ],
    [['fanblade'], [], true, 1, 1],
    '换位触发补位与连击',
  );
}
{
  const [a, b] = pair('ambush', ['exp_guard', 'exp_bow'], 1, swap(1, 2));
  const hit = a.log.find((e) => e.t === 'hit' && e.kind === 'assist');
  same(
    [attacks(a, 'assist'), attacks(b, 'assist'), hit?.raw, unit(a, 'exp_bow').dead, unit(b, 'exp_bow').hp],
    [['seeker'], [], 5, true, 4],
    '拉拽队尾，第二格协同收割',
  );
}
{
  const [a, b] = pair('legacy', ['exp_colossus'], 3, swap(1, 2));
  const gains = (s: BattleState) =>
    s.log
      .filter((e) => e.t === 'buff' && e.uid === unit(s, 'juggernaut').uid && Number(e.hp) > 0)
      .map((e) => [e.atk, e.hp]);
  same(
    gains(a),
    [
      [2, 1],
      [2, 1],
      [4, 5],
      [4, 5],
    ],
    '祭司和继承者各传功两次',
  );
  same(gains(b), [], '巨兽挡住吞噬，前 3 轮均未传功');
}
{
  const [a, b] = pair('revival', ['exp_guard', 'exp_bow'], 1, swap(0, 2));
  const revived = a.log.find((e) => e.t === 'revive');
  check(revived, '恶魔之门未复活队员');
  const ally = a.units[Number(revived.uid)];
  same(
    [casts(a, '夜哀'), casts(a, '影舞'), unit(a, 'darkspine').atk, ally.id, ally.hp],
    [[2], [2], 3, 'nightsorrow', 1],
    '亡语、追击、成长与复活',
  );
  check(!b.log.some((e) => e.t === 'revive' || e.t === 'cast'), '暗脊魔在前时首轮不应复活或追加法伤');
}
{
  const [a, b] = pair('pack', ['exp_centurion', 'exp_priest'], 4, (ids) => ids.push('sworn'));
  const wolf = unit(a, 'wolf1'),
    big = unit(a, 'wolf3');
  same(
    [wolf.atk, wolf.maxHp, big.atk, big.maxHp, casts(a, '狼鸦')],
    [3, 3, 4, 3, [1]],
    '两次召狼均获强化，第一只狼阵亡触发狼鸦',
  );
  check(
    !b.log.some((e) => e.t === 'summon' && e.round === 0) &&
      b.log.some((e) => e.t === 'block' && e.round === 0 && e.uid === unit(b, 'snowchaser').uid),
    '满编时开场召狼改为格挡',
  );
}
{
  const foes = ['exp_guard', 'exp_bow'];
  const [a, b] = pair('overflow', foes, 0, (ids) => ids.splice(2, 1));
  const withoutDrake = paths.find((p) => p.id === 'overflow')!.example.map((id) => (id === 'drake' ? 'sworn' : id));
  const c = play(withoutDrake, foes, 0);
  same(
    [casts(a, '塞壬'), unit(a, 'snowchaser').block, unit(a, 'exp_guard').stun, casts(b, '塞壬'), casts(c, '塞壬')],
    [[3], 1, 1, [], [2]],
    '满编冰爆、空格召狼、去掉霜龙三者的伤害分别为 3、0、2',
  );
}
console.log('四流派八种阵型通过，17 场配合与拆阵验证。');

// 固定同一星级和原始攻血，恢复真实敌招，考察同一套路面对不同敌阵时有无机会发挥。
const triggers: Record<string, (s: BattleState) => boolean> = {
  dawn: (s) => !!casts(s, '晨曦').length,
  guard: (s) =>
    s.log.some((e) => e.t === 'buff' && e.uid === unit(s, 'sworn').uid && e.hp === 1) &&
    attacks(s, 'snipe').includes('whistler'),
  rotation: (s) => attacks(s, 'combo').includes('fanblade'),
  ambush: (s) => s.log.some((e) => e.t === 'move' && e.why === 'pull') && attacks(s, 'assist').includes('seeker'),
  legacy: (s) =>
    s.log.filter((e) => e.t === 'buff' && e.uid === unit(s, 'juggernaut').uid && Number(e.hp) > 0).length === 4,
  revival: (s) =>
    !!casts(s, '影舞').length && s.log.some((e) => e.t === 'revive' && s.units[Number(e.uid)].id === 'nightsorrow'),
  pack: (s) =>
    s.log.some((e) => e.t === 'summon' && s.units[Number(e.uid)].id === 'wolf1') && !!casts(s, '狼鸦').length,
  overflow: (s) => casts(s, '塞壬').includes(3),
};
for (const p of paths) {
  let hits = 0,
    manualHits = 0,
    newWins = 0,
    lostWins = 0;
  const missing: string[] = [];
  for (const encounter of roster) {
    const s = play(
      p.example,
      encounter.enemies.map((u) => u.id),
      30,
      [...encounter.cycle],
    );
    check(s.result && !s.log.some((e) => e.t === 'chaincap'), p.name + ' 结算异常 ' + encounter.name);
    if (p.id === 'rotation') {
      const t = play(
        p.example,
        encounter.enemies.map((u) => u.id),
        30,
        [...encounter.cycle],
        true,
      );
      check(t.result && !t.log.some((e) => e.t === 'chaincap'), p.name + ' 冲锋分支异常');
      if (triggers[p.id](t)) manualHits++;
      if (s.result !== 'win' && t.result === 'win') newWins++;
      if (s.result === 'win' && t.result !== 'win') lostWins++;
    }
    if (triggers[p.id](s)) hits++;
    else missing.push(encounter.name);
  }
  if (p.id === 'rotation') console.log('骑将首轮冲锋', manualHits, '新增胜场', newWins, '失去胜场', lostWins);
  check(hits > 0, p.name + ' 未能在任何遭遇里打出配合');
  console.log(p.name + ' ' + hits + '/' + roster.length, missing.join('、'));
}

// 技术牌各替换一名同位置单位。主攻攻击值保持相同，旧远征作对照。
for (const foe of ['exp_ram', 'exp_horn']) {
  const old = play(['sworn', 'spellbinder'], [foe], 1, [null], false, false);
  const support = play(['sworn', 'spellbinder'], [foe], 1);
  const plain = play(['sworn', 'whistler'], [foe], 1);
  same(
    support.log.filter((e) => e.t === 'breakShield').map((e) => e.n),
    [3],
    foe + ' 攻击前清除临时盾',
  );
  const enemy = unit(plain, foe);
  same([enemy.hp, enemy.shield], [enemy.maxHp, 3 - (2 - enemy.armor)], foe + ' 未清盾，伤害先扣临时盾');
  same(unit(support, foe).hp, unit(old, foe).hp, foe + ' 清盾后恢复原本的生命伤害');
  check(!old.log.some((e) => e.t === 'shield' || e.t === 'breakShield'), foe + ' 旧版未加临时盾');
}
for (const foe of ['exp_centurion', 'exp_lava']) {
  const old = play(['seeker', 'sworn'], [foe], 3, [null], false, false);
  const wound = play(['warlock', 'sworn'], [foe], 3);
  const plain = play(['seeker', 'sworn'], [foe], 3);
  same(
    plain.log.filter((e) => e.t === 'heal').map((e) => [e.round, e.n]),
    [
      [1, 2],
      [2, 2],
    ],
    foe + ' 前两轮各恢复两点',
  );
  check(unit(wound, foe).wounded && !wound.log.some((e) => e.t === 'heal'), foe + ' 术士命中后阻止恢复');
  check(!old.log.some((e) => e.t === 'heal'), foe + ' 旧版未获得治疗');
}
{
  const s = play(['sworn', 'spellbinder'], ['squire'], 1);
  check(s.log.some((e) => e.t === 'hit' && e.blockUsed) && !s.log.some((e) => e.t === 'breakShield'), '破咒保留格挡');
}
console.log('13 场破咒、重伤、格挡与旧版对照通过。');
