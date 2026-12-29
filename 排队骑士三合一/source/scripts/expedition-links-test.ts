// pnpm exec vite-node scripts/expedition-links-test.ts
import { CARDS, RUN_POOL } from '../src/core/v2/cards';
import { CFG, advance, createBattle, line, startBattle } from '../src/core/v2/engine';
import { RELIC_LIST } from '../src/core/v2/relics';
import { affinity, links, relicAffinity } from '../src/expedition/links';

function check(ok: unknown, reason: string): asserts ok {
  if (!ok) throw new Error(reason);
}
const valid = (n: number) => Number.isInteger(n) && n >= 0 && n <= 3;
const pool = RUN_POOL.map((card) => card.id);
const covered = new Set<string>();
for (const link of links) {
  check(link.name && link.why && link.sources.length && link.payoffs.length, '组合缺少说明或单位');
  for (const id of [...link.sources, ...link.payoffs]) {
    check(pool.includes(id), '组合引用了卡池外单位 ' + id);
    covered.add(id);
  }
}
for (const id of pool) {
  check(covered.has(id), '遗漏 ' + id);
  check(!affinity(id, []) && !affinity(id, [id, id]), '空队、同名不加分 ' + id);
  for (const partner of pool) {
    const score = affinity(id, [partner]);
    check(valid(score) && score === affinity(partner, [id]), '双向相性 ' + id + '/' + partner);
    check(score === affinity(id, [id, partner]), '重复自身影响评分 ' + id);
  }
}
check(!affinity('lion', ['templar']), '临时护盾误判为格挡');
check(!affinity('phantom', ['panda']) && affinity('phantom', ['panda', 'whistler']) === 3, '幻影需要蓄力目标');
check(
  !affinity('siren', ['snowchaser', 'voice']) && !affinity('siren', ['gravity', 'voice', 'maiden', 'lion']),
  '留有空格时误报溢出',
);
check(!affinity('siren', ['fenrir', 'recruit', 'fox', 'squire']), '单只亡语召唤应填入本体腾出的空格');
check(affinity('siren', ['fenrir', 'juggernaut', 'voice']) === 3, '巨兽占两格并触发共鸣溢出');
check(affinity('windblade', ['panda', 'sunriser']) === 3, '换位与格挡桥接');
check(!relicAffinity('r_twin', ['seeker', 'stormkage']), '协同或狙击误算连击');
check(!relicAffinity('r_dawn', ['lion', 'maiden']), '护盾或一级治疗误算格挡');
check(!relicAffinity('r_horn', ['gravity', 'voice', 'wolfraven', 'fenrir', 'crawler']), '重力井只在有空位时出狼');
for (const relic of RELIC_LIST) {
  check(relicAffinity(relic.id, []) === 0, '空队遗物相性 ' + relic.id);
  for (let i = 0; i < pool.length; i++) {
    const ids = pool.slice(i, i + 5);
    check(valid(relicAffinity(relic.id, ids)), '遗物相性越界 ' + relic.id);
  }
}

// 固定卡面攻血，直接在远征引擎核对触发、伤害目标与时序。
function battle(ids: string[], relics: string[] = [], enemy = 'sworn') {
  const make = (id: string) => ({ id, scale: 1 / CFG.hpScale, atkScale: 1 });
  const s = createBattle(ids.map(make), [{ ...make(enemy), scale: 10 / CFG.hpScale }, make('squire')], 19, {
    expedition: true,
    relics,
  });
  startBattle(s);
  return s;
}
const turn = (s: ReturnType<typeof battle>) => advance(s, () => {});
{
  const s = battle(['panda', 'windblade', 'recruit', 'sunriser'], ['r_dawn']);
  turn(s);
  const [wind, panda] = line(s, 0);
  check(wind.id === 'windblade' && wind.block === 1 && panda.block === 1, '熊猫换位后应给新队首和后邻各一层格挡');
  turn(s);
  check(line(s, 0).every((u) => u.block) && line(s, 0)[3].charge === 1, '格挡消耗同时触发晨光圣徽和晨曦骑士');
}
{
  const s = battle(['stepper', 'phantom', 'whistler']);
  turn(s);
  check(
    s.log.some((e) => e.t === 'attack' && e.label === 'snipe'),
    '幻影换位应让队尾射手首轮完成狙击',
  );
}
{
  const s = battle(['panda', 'fanblade'], ['r_twin', 'r_scroll']);
  turn(s);
  turn(s);
  const hit = s.log.find((e) => e.t === 'hit' && e.kind === 'combo');
  check(hit && hit.raw === CARDS.fanblade.atk + 3, '补位加攻与连击遗物叠加');
}
{
  const s = battle(['gloomchaser', 'nightsorrow', 'shadowdancer'], ['r_bonebell']);
  check(s.log.filter((e) => e.t === 'cast' && e.label === '夜哀').length === 2, '战前吞噬触发骨铃');
  check(
    s.log.some((e) => e.t === 'cast' && e.label === '影舞'),
    '吞噬前排亡语应让影舞者追击',
  );
}
{
  const s = battle(['fenrir', 'voice', 'siren', 'juggernaut'], [], 'icegolem');
  turn(s);
  const wolf = line(s, 0)[0];
  check(wolf.id === 'wolf3' && wolf.atk === CARDS.wolf3.atk + 1, '第一只狼填回空位并受风之声强化');
  check(
    s.log.some((e) => e.t === 'summonFail') && s.log.some((e) => e.label === '塞壬'),
    '第二只狼满格溢出应让塞壬施法',
  );
  const cleave = battle(['fenrir', 'voice', 'siren', 'juggernaut'], [], 'akrane');
  turn(cleave);
  check(
    line(cleave, 0).filter((u) => u.id === 'wolf3').length === 2 && !cleave.log.some((e) => e.t === 'summonFail'),
    '顺劈同时击杀两人，第二只狼也有空间入场',
  );
}
{
  const s = battle(['crawler', 'fox', 'wolfraven'], ['r_tailgrave'], 'warlock');
  turn(s);
  check(line(s, 0).at(-1)?.id === 'shade' && s.log.some((e) => e.label === '灯笼狐'), '亡语召唤物进入队尾，原后邻补位');
}
{
  const s = battle(['recruit', 'seeker', 'oracle'], ['r_compass']);
  turn(s);
  const hit = s.log.find((e) => e.t === 'hit' && e.kind === 'assist');
  check(hit && hit.raw === CARDS.seeker.atk + 1, '罗盘使二号位寻刃者能获得三号位先知的光环');
}
console.log(`构筑配合验证通过，覆盖 ${covered.size} 张卡、${links.length} 条组合及 ${RELIC_LIST.length} 件遗物。`);
