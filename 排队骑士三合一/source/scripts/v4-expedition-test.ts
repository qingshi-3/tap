// V4.0（edition = 36）全量验收与多局仿真测试：
//   1. 84 张玩家卡 + 5 衍生物 + 三幕首领 + 关卡敌人的精灵独立无冲突与 2:6:2 字数金字塔核查
//   2. C(6,4) = 15 种流派轮换组合下 60 张恒定池（10/16/15/11/8，有效三四阶权重 14.5/10.4）与休战零泄漏核查
//   3. 六大底层引擎时序修补（双阶段开战、生还退阵白名单、武僧连击致死前置插队、多障碍越格、恶魔之门防循环、词缀反死局）
//   4. 三大终局首领（机甲主宰 P1→P2、沙豹与碑首拦+R3分叉破绽、噬魂双卫2格封印+保底号令窗口12伤重击）
//   5. 大小饰品（26 件 + 3 态潮汐匣 + 满员暂存队列 + 首领 8 金赏金）、自动退役【吞噬/移魂】（含 9/9 货架直放 + 传艺四规则）、授勋传艺与节点唯一成长锁
//   6. 180 局三幕远征智能 Bot 仿真审计（覆盖 6 大流派、3 位英雄、4 大战区、3 大终局首领，零崩溃零死锁）
import manifestJson from '../src/assets/units/manifest.json';
import { CARDS, V4_PLAYABLE_FACTIONS, V4_POOL } from '../src/core/v2/cards';
import { advance, createBattle, line, runToEnd, startBattle } from '../src/core/v2/engine';
import { V4_RELIC_LIST, rollRelicChoices } from '../src/core/v2/relics';
import {
  activeRunPool,
  currentNode,
  leaveTavernNode,
  oathFactionsForRun,
  pickEventOption,
  pickRelicReward,
  pickBranchReward,
  pickTreasure,
  selectableNodeIds,
  sellUnit,
  upgradeTavern,
} from '../src/core/v2/run';
import { mulberry } from '../src/core/v2/teams';
import type { Faction, UnitSpec } from '../src/core/v2/types';
import { roster as encounterRoster } from '../src/expedition/encounters';
import {
  acquire,
  campfire,
  canCastSoulTransfer,
  canHonor,
  canTeachPaladin,
  castDevourFromShop,
  castSoulTransfer,
  castSoulTransferFromShop,
  chooseTrinket,
  claimPendingRewards,
  discover,
  enter,
  grow,
  honor,
  honorCandidates,
  honorCost,
  invitation,
  invite,
  refresh,
  rewardStep,
  startExpedition,
  successors,
} from '../src/expedition/rules';
import { decodeSession, finishFight, newSession, startFight } from '../src/expedition/session';
import {
  TRINKETS,
  activeCasketId,
  needsGreaterTrinket,
  needsLesserTrinket,
  trinketOffers,
} from '../src/expedition/trinkets';
import { actions, step } from '../src/trial/game';

function check(cond: unknown, msg: string): asserts cond {
  if (!cond) throw new Error('V4 校验失败：' + msg);
}

// ==================== 1. 84 卡目录、精灵零撞图与字数金字塔 ====================
const manifest = manifestJson as {
  units: Record<string, { source: string }>;
};

check(V4_POOL.length === 84, `V4_POOL 应为 84 张，实际 ${V4_POOL.length}`);
for (const f of V4_PLAYABLE_FACTIONS) {
  const fCards = V4_POOL.filter((c) => c.faction === f);
  check(fCards.length === 12, `${f} 流派应为 12 张，实际 ${fCards.length}`);
  const dist = [1, 2, 3, 4, 5].map((t) => fCards.filter((c) => c.tier === t).length).join('/');
  check(dist === '2/3/3/2/2', `${f} 阶层分布应为 2/3/3/2/2，实际 ${dist}`);
}
const neutrals = V4_POOL.filter((c) => c.faction === 'neutral');
check(neutrals.length === 12, `中立应为 12 张，实际 ${neutrals.length}`);
const nDist = [1, 2, 3, 4, 5].map((t) => neutrals.filter((c) => c.tier === t).length).join('/');
check(nDist === '2/4/3/3/0', `中立阶层分布应为 2/4/3/3/0，实际 ${nDist}`);
check(CARDS.v4_devourer.shopWeight === 0.5, '噬魂魔仆权重 0.5');
check(CARDS.v4_scribe.shopWeight === 0.4, '移魂侍僧权重 0.4');
check(V4_RELIC_LIST.length === 28, `V4 遗物池应为 28 件，实际 ${V4_RELIC_LIST.length}`);

// 校验 84 张玩家卡 + 5 种衍生物 + V4 专属首领全部存在于 manifest.json 且零同源撞图
const v4Tokens = ['v4_wolf', 'v4_shade', 'v4_drakelet', 'v4_wisp', 'v4_stake'];
const v4ExclusiveBosses = [
  'v4_boss_wolfpunch',
  'v4_boss_boreal',
  'v4_boreal_guard',
  'v4_boreal_seer',
  'v4_kolossus_vanguard',
  'v4_boss_kolossus',
  'v4_kolossus_pyre',
  'v4_mech_chassis',
  'v4_mech_sword',
  'v4_mech_cannon',
  'v4_mech_wing',
  'v4_mech_prime',
  'v4_boss_tomb',
  'v4_boss_panther',
  'v4_soul_guard1',
  'v4_soul_guard2',
  'v4_soul_lord',
];
const seenArt = new Map<string, string>();
const seenSource = new Map<string, string>();
for (const id of [...V4_POOL.map((c) => c.id), ...v4Tokens, ...v4ExclusiveBosses]) {
  const d = CARDS[id];
  check(d && manifest.units[d.art], `${id} 缺少合法精灵 ${d?.art}`);
  const src = manifest.units[d.art].source;
  check(!seenArt.has(d.art), `精灵 key 重复：${d.art} (${seenArt.get(d.art)} vs ${id})`);
  check(!seenSource.has(src), `底层精灵同源撞图：${src} (${seenSource.get(src)} vs ${id})`);
  seenArt.set(d.art, id);
  seenSource.set(src, id);
}
for (const e of encounterRoster.flatMap((x) => x.enemies)) {
  check(manifest.units[e.art], `关卡敌人 ${e.id} 精灵 ${e.art} 缺失`);
}

// 汉字字数金字塔检查（1★ 牌面描述汉字数 ≤ 35）
let simpleCount = 0;
for (const c of V4_POOL) {
  const txt = c.lvlText ? c.lvlText(1) : c.text;
  const hanzi = (txt.match(/[\u4e00-\u9fa5]/g) ?? []).length;
  check(hanzi <= 35, `${c.name} 卡面汉字超限 (${hanzi} > 35)：${txt}`);
  if (hanzi <= 16) simpleCount++;
}
check(simpleCount >= 18, `极简锚点/胚子数量充足 (${simpleCount})`);

// ==================== 2. C(6,4)=15 全部组合数学恒定性校验 ====================
const combosSeen = new Set<string>();
for (let i = 0; i < 6; i++) {
  for (let j = i + 1; j < 6; j++) {
    const resting: Faction[] = [V4_PLAYABLE_FACTIONS[i], V4_PLAYABLE_FACTIONS[j]];
    const active: Faction[] = V4_PLAYABLE_FACTIONS.filter((f) => !resting.includes(f));
    combosSeen.add(active.join(','));
    const c = startExpedition(100 + i * 17 + j, 0);
    c.activeFactions = active;
    c.restingFactions = resting;
    c.run.activeFactions = active;
    c.run.restingFactions = resting;
    const pool = activeRunPool(c.run);
    check(pool.length === 60, `活跃池恒定 60 张，实际 ${pool.length}`);
    const tCounts = [1, 2, 3, 4, 5].map((t) => pool.filter((x) => x.tier === t).length);
    check(tCounts.join('/') === '10/16/15/11/8', `阶层恒定 10/16/15/11/8，实际 ${tCounts.join('/')}`);
    const t3Weight = pool.filter((x) => x.tier === 3).reduce((s, x) => s + (x.shopWeight ?? 1), 0);
    const t4Weight = pool.filter((x) => x.tier === 4).reduce((s, x) => s + (x.shopWeight ?? 1), 0);
    check(Math.abs(t3Weight - 14.5) < 1e-6 && Math.abs(t4Weight - 10.4) < 1e-6, '三四阶有效权重 14.5 / 10.4');
    check(pool.every((x) => !resting.includes(x.faction)), '活跃池零休战流派卡');

    // 遗物与大小饰品 100% 剔除休战流派，且三态潮汐匣全合法
    const rels = rollRelicChoices([], mulberry(42), 28, true, active);
    for (const r of rels) {
      if (r.id === 'r_bandage') check(active.includes('shield') || active.includes('magma'), '誓约绷带过滤');
      else if (V4_PLAYABLE_FACTIONS.includes(r.group as never)) check(active.includes(r.group as Faction), '休战遗物过滤');
    }
    const casket = TRINKETS[activeCasketId(active)];
    check(casket && active.includes(casket.faction), '三态潮汐匣必属开放流派');
    for (const tier of ['lesser', 'greater'] as const) {
      const offers = trinketOffers(c, tier);
      check(offers.length === 4 && new Set(offers.map((o) => o.id)).size === 4, `${tier} 饰品四选一不重复`);
      check(offers.every((o) => o.faction === 'neutral' || active.includes(o.faction)), `${tier} 饰品零休战泄漏`);
    }
  }
}
check(combosSeen.size === 15, '覆盖全部 15 种流派组合');

// ==================== 3. 六大引擎时序修补与特殊机制单测 ====================
const v4Spec = (id: string, lvl: 1 | 2 | 3 = 1, extra: Partial<UnitSpec> = {}): UnitSpec => ({
  id,
  lvl,
  scale: 1 / 0.65,
  atkScale: 1,
  ...extra,
});

// 3.1 开战双子阶段：方尖碑+霜龙 0 秒开炮；破法猎手在敌首开战获格挡之后精准消去盾挡
{
  const s = createBattle(
    [v4Spec('v4_goldob', 1), v4Spec('v4_drake', 1), v4Spec('v4_mindwarp', 1)],
    [v4Spec('v4_lionknight', 2, { scale: 2 / 0.65 })],
    7,
    { v4: true, expedition: true, runMode: true },
  );
  startBattle(s);
  const foe = line(s, 1)[0];
  check(foe.stun > 0 && foe.hp < foe.maxHp, '金焰方尖碑使开战2蓄力霜龙 0 秒冻敌开炮');
  check(foe.block === 0 && foe.wounded === true, '破法猎手子阶段 B 扒掉敌首开战格挡并挂重伤');
}

// 3.2 翠角蛮牛开战 0 秒秒破前哨兽卵（即便在雪原空位+2血下照常秒破），且后排无伤兽卵首轮末自破壳
{
  const s1 = createBattle([v4Spec('v4_egg', 2), v4Spec('v4_kujata', 1)], [v4Spec('v4_sworn', 1)], 11, {
    v4: true,
    expedition: true,
    runMode: true,
    regionId: 3,
  });
  startBattle(s1);
  check(line(s1, 0)[0].id === 'v4_drakelet' && line(s1, 0)[0].atk === 5, '2★兽卵在雪原被蛮牛 0 秒破壳出 5/5 幼龙');

  const s2 = createBattle([v4Spec('v4_sworn', 1), v4Spec('v4_egg', 1)], [v4Spec('v4_sworn', 1)], 12, {
    v4: true,
    expedition: true,
    runMode: true,
  });
  startBattle(s2);
  advance(s2);
  check(line(s2, 0)[1]?.id === 'v4_drakelet' && line(s2, 0)[1]?.atk === 3, '后排无伤兽卵首轮末自动破壳');
}

// 3.3 【生还退阵】白名单、双影剑师普攻门槛、查克里折返与击退不误触
{
  const s = createBattle(
    [v4Spec('v4_stepper', 1, { rosterUid: 1 }), v4Spec('v4_fanblade', 1, { rosterUid: 2 }), v4Spec('v4_twins', 1), v4Spec('v4_chakri', 1)],
    [v4Spec('v4_sworn', 1)],
    19,
    { v4: true, expedition: true, runMode: true, regionId: 1, trinkets: ['t_wind_chime', 't_twin_seal'] },
  );
  startBattle(s);
  advance(s); // 第 1 轮：忍徒出刀存活后换位退阵，扇刃登首
  check(s.nodeGrowth?.[1]?.atk === 2 && s.nodeGrowth?.[1]?.hp === 2, '忍徒普攻后生还退阵触发双影剑师永久 +2/+2');
  check(line(s, 0)[0].id === 'v4_fanblade' && line(s, 0)[0].combo >= 1, '扇刃补位获连击');
  // 敌方击退不计生还退阵
  const retreatsBefore = s.log.filter((e) => e.t === 'retreatAlive').length;
  const sKnock = createBattle([v4Spec('v4_sworn', 1), v4Spec('v4_fox', 1)], [v4Spec('v4_fourwinds', 1)], 21, {
    v4: true,
    expedition: true,
    runMode: true,
  });
  startBattle(sKnock);
  check(sKnock.log.filter((e) => e.t === 'retreatAlive').length === 0 && retreatsBefore === 1, '敌方击退绝不误触生还退阵');
}

// 3.4 怒拳武僧前置插队 + 狼拳三连击总伤致死预判 + 双障碍越格交锋 + 并肩战旗
{
  const s = createBattle(
    [v4Spec('v4_fox', 1), v4Spec('v4_monk', 1)],
    [v4Spec('v4_boss_wolfpunch', 1)], // 2 攻 × 3 段 = 6 伤 > 灯笼狐 3 血（单段 2 伤不致死，连击总伤致死！）
    23,
    { v4: true, expedition: true, runMode: true },
  );
  startBattle(s);
  advance(s);
  check(
    s.log.some((e) => e.t === 'insert') && line(s, 0)[0].id === 'v4_monk' && !line(s, 0)[1].dead,
    '怒拳武僧精准识别狼拳三连击总伤并在快照前插队救下 3 血灯笼狐',
  );

  // 双障碍越格交锋 + 并肩战旗
  const sObs = createBattle(
    [v4Spec('v4_goldob', 1), v4Spec('v4_stake', 1), v4Spec('v4_lionknight', 1), v4Spec('v4_akrane', 1)],
    [v4Spec('v4_sworn', 2)],
    29,
    { v4: true, expedition: true, runMode: true, trinkets: ['t_shoulder_banner'] },
  );
  startBattle(sObs);
  advance(sObs);
  check(
    sObs.log.some((e) => e.t === 'attack' && e.label === 'clash') &&
      sObs.log.some((e) => e.t === 'attack' && e.label === 'assist'),
    '前两格双障碍时 3 号位照常越格交锋且 4 号位正常触发并肩战旗协击',
  );
}

// 3.5 恶魔之门满阵自毁带挡复活（不进墓地、双倍亡语不分身）+ 冥铠剑卫复生计入友亡 + 塞壬/合巢多次溢出不吞次数
{
  const sGate = createBattle(
    [
      v4Spec('v4_nightsorrow', 1),
      v4Spec('v4_revenant', 1),
      v4Spec('v4_darkspine', 1, { rosterUid: 3 }),
      v4Spec('v4_daemongate', 2),
      v4Spec('v4_juggernaut', 1),
    ],
    [v4Spec('v4_akrane', 3)],
    31,
    { v4: true, expedition: true, runMode: true },
  );
  startBattle(sGate);
  advance(sGate);
  check(!sGate.grave[0].some((g) => g.id === 'v4_daemongate'), '恶魔之门永不进坟场');
  check(
    line(sGate, 0).filter((u) => u.id === 'v4_nightsorrow').length <= 1,
    '吞噬巨兽在场时恶魔之门绝不复制双份复活分身',
  );

  // 满阵开战 3★追猎者(2狼) + 海妖潮汐匣(2潮汐灵) = 4 次独立溢出全额触发塞壬与合巢暴龙
  const sOver = createBattle(
    [
      v4Spec('v4_lionknight', 1),
      v4Spec('v4_rex', 3), // 开战 1 次溢出 + 追猎者 2 次 + 潮汐匣 2 次 = 5 次独立溢出！
      v4Spec('v4_snowchaser', 3),
      v4Spec('v4_siren', 2),
      v4Spec('v4_sworn', 1),
    ],
    [v4Spec('v4_icegolem', 3)],
    37,
    { v4: true, expedition: true, runMode: true, trinkets: ['t_siren_casket'] },
  );
  startBattle(sOver);
  const sirenCasts = sOver.log.filter((e) => e.t === 'cast' && e.label === '塞壬').length;
  check(sOver.log.filter((e) => e.t === 'summonFail').length === 5 && sirenCasts === 5, `5 次召唤溢出 0 吞次数（实得 ${sOver.log.filter((e) => e.t === 'summonFail').length} / ${sirenCasts}）`);
  check(line(sOver, 0)[0].atk > 10, '合巢暴龙全额吸收每次溢出攻血并入 1 号位');
}

// 3.6 词缀反死局：碎甲者仍挡当次伤害并触发 blockConsumed
{
  const sShatter = createBattle(
    [v4Spec('v4_lionknight', 3), v4Spec('v4_sunriser', 2)],
    [v4Spec('v4_sworn', 1)],
    41,
    { v4: true, expedition: true, runMode: true, affixes: ['shatterer'] },
  );
  startBattle(sShatter);
  advance(sShatter);
  const lion = line(sShatter, 0)[0];
  const sun = line(sShatter, 0)[1];
  check(lion.hp === lion.maxHp && lion.block === 1 && sun.charge === 2, '碎甲者命中 3 层格挡免除当次伤害、扣 2 挡并正常给晨曦充能');
}

// ==================== 4. 三大终局首领机制精确验收 ====================
// 4.1 机甲主宰：击破 2 部件降临双格 Prime 并强化存活部件
{
  const sMech = createBattle(
    [
      v4Spec('v4_akrane', 3, { bonusAtk: 14, bonusHp: 14 }),
      v4Spec('v4_lionknight', 3),
      v4Spec('v4_needler', 3, { bonusAtk: 6, bonusHp: 8 }),
      v4Spec('v4_archon', 2),
      v4Spec('v4_azurelion', 2),
    ],
    [v4Spec('v4_mech_chassis', 1), v4Spec('v4_mech_sword', 1), v4Spec('v4_mech_cannon', 1), v4Spec('v4_mech_wing', 1)],
    43,
    { v4: true, expedition: true, runMode: true },
  );
  runToEnd(sMech);
  check(sMech.bossPhase === 2 && sMech.result === 'win', '机甲主宰二阶段 Prime 正常降临且可被破甲顺劈队击破');
}

// 4.2 沙豹与碑：古碑每轮首拦单体远程；第 3 轮前拆碑使沙豹炮击落空暴露破绽(+2易伤)并重建半血残碑
{
  const sSand = createBattle(
    [v4Spec('v4_dervish', 3, { bonusAtk: 3, bonusHp: 10 }), v4Spec('v4_talon', 2), v4Spec('v4_whistler', 2)],
    [v4Spec('v4_boss_tomb', 1), v4Spec('v4_boss_panther', 1)],
    47,
    { v4: true, expedition: true, runMode: true },
  );
  startBattle(sSand);
  check(sSand.log.some((e) => e.t === 'redirect'), '沙暴古碑拦截战爪猎手开战单体拉拽');
  for (let r = 0; r < 3 && !sSand.result; r++) advance(sSand);
  check(
    sSand.log.some((e) => e.t === 'pantherFlaw') && sSand.obeliskRebuilt === true,
    '第 3 轮前敲碎古碑使沙豹炮击落空陷入破绽并重建一次残破古碑',
  );
}

// 4.3 噬魂双卫：2 号位封印独立于沉默（首卫死即解封），次卫亡语强制保底 1 次新英雄号令窗口后再发 12 伤噬魂重击
{
  const sess = newSession(53, 1, 0); // 筑垒工匠
  const c = sess.c;
  c.run.team = [
    { uid: 1, id: 'v4_lionknight', lvl: 3, xp: 0, bonusAtk: 20, bonusHp: 15 },
    { uid: 2, id: 'v4_snowchaser', lvl: 2, xp: 0 }, // 站 2 号位：开战召狼被镇魂首卫封印！
    { uid: 3, id: 'v4_sentinel', lvl: 2, xp: 0 },
  ];
  const bossNode = c.run.nodes.find((n) => n.kind === 'boss')!;
  bossNode.bossId = 'v4_soulguards';
  bossNode.enemy = [v4Spec('v4_soul_guard1', 1), v4Spec('v4_soul_guard2', 1), v4Spec('v4_soul_lord', 1)];
  c.run.currentNodeId = bossNode.id;
  c.run.phase = 'prep';
  startFight(sess, false);
  const g = sess.game!;
  check(!line(g.s, 0).some((u) => u.id === 'v4_wolf') && line(g.s, 0)[1].sealed === true, '镇魂首卫封印起始第 2 格追猎者');
  step(g); // 第 1 轮砍死镇魂首卫
  check(line(g.s, 0).every((u) => !u.sealed) && g.s.log.some((e) => e.t === 'unseal'), '镇魂首卫阵亡立即解封第 2 格');
  step(g); // 第 2 轮砍死裂魂次卫 → 设定 nextSoulCrushRound = round + 1，停在英雄号令窗口！
  check(g.s.nextSoulCrushRound === g.s.round + 1 && g.s.phase === 'window', '次卫阵亡后必须停在英雄号令窗口供玩家应对 12 伤重击');
  // 工匠在号令窗口向 1 号位投桩无损吞掉 12 伤噬魂重击！
  const postAct = actions(g).find((a) => a.skill === 0 && a.target === g.s.lines[0][0]);
  check(postAct !== undefined, '工匠可在重击前投桩');
  step(g, postAct);
  check(g.s.log.some((e) => e.t === 'intent' && e.label === '噬魂重击') && !g.s.units[1].dead, '铁盾桩成功吞掉领主 12 伤噬魂重击保护主 C');
}

// ==================== 5. 稀有【吞噬/移魂】状态机、9/9 货架直放、传艺四规则与首领赏金 ====================
{
  const c = startExpedition(61, 0);
  const r = c.run;
  enter(c, [...selectableNodeIds(r)][0]);
  r.gold = 20;
  r.act = 1;
  c.gluttonBoxReady = true;
  c.honorDiscountAct = 1;
  r.team = [
    { uid: 1, id: 'v4_templar', lvl: 2, xp: 0 },
    { uid: 2, id: 'v4_stepper', lvl: 2, xp: 0, bonusAtk: 6, bonusHp: 8 },
    { uid: 3, id: 'v4_scribe', lvl: 1, xp: 0 },
    { uid: 4, id: 'v4_fanblade', lvl: 2, xp: 0 },
  ];
  // ① 2★ 日石圣骑授勋【传艺退役】（享受老兵勋绶减免 2 金 → 仅花 1 金！）
  check(canHonor(c) && canTeachPaladin(c, 1)?.uid === 2 && honorCost(c, 'teach') === 1, '圣骑传艺资格与老兵勋绶减免 2 金');
  check(honor(c, 1, 'teach') && r.gold === 19, '圣骑传艺退役扣 1 金');
  check(
    r.team[0].uid === 2 &&
      r.team[0].paladinMark === true &&
      r.team[0].paladinBlock === true &&
      r.team[0].bonusAtk === 8 &&
      r.team[0].bonusHp === 10,
    '后邻忍徒获得传艺印记、开战 1 挡与永久 +2/+2',
  );

  // ② 升星引荐挂起时（c.pending）全局锁定移魂/吞噬
  c.pending = 2;
  check(!canCastSoulTransfer(c, 3).ok, 'c.pending 挂起时锁定移魂防死锁');
  delete c.pending;

  // ③ 发动【移魂】（叠加贪食魔盒一次性 +4/+4 与开战格挡）：忍徒功力+传艺 100% 定向转给扇刃，侍僧自动退役退 1 金，忍徒留二星空壳！
  const tr = castSoulTransfer(c, 3);
  check(tr.ok && Number(r.gold) === 20, '移魂自动退役返还 1 金');
  const donor = r.team.find((u) => u.uid === 2)!;
  const recv = r.team.find((u) => u.uid === 4)!;
  check(
    donor.lvl === 2 && !donor.bonusAtk && !donor.bonusHp && !donor.paladinMark && !r.team.some((u) => u.id === 'v4_scribe'),
    '原老兵保留干净 2★ 空壳且场上无耗尽侍僧尸体',
  );
  check(
    recv.bonusAtk === 12 && recv.bonusHp === 14 && recv.paladinMark === true && recv.paladinBlock === true && !c.gluttonBoxReady,
    '扇刃接收 +8/+10 与贪食魔盒一次性 +4/+4、传艺印记及开战格挡',
  );
  // ④ 传艺规则 ③：若接收者已是日石圣骑（或已有传艺），攻血正常转移而传艺印记留存原老兵不蒸发！
  r.team = [
    recv,
    { uid: 5, id: 'v4_scribe', lvl: 2, xp: 0 }, // 2★ 侍僧另 +2/+2
    { uid: 6, id: 'v4_templar', lvl: 1, xp: 0 },
  ];
  const trKeep = castSoulTransfer(c, 5);
  check(trKeep.ok && recv.paladinMark === true && r.team.find((u) => u.uid === 6)!.bonusAtk === 14, '目标已具传挡时传艺印记留存原老兵');

  // ⑤ 9/9 满员时直接从商店货架施放【噬魂魔仆】（排除兽卵/侍僧/魔仆/障碍，净扣 2 金）
  r.team = [
    { uid: 10, id: 'v4_squire', lvl: 2, xp: 0, bonusAtk: 2, bonusHp: 2 }, // 2★ 1/6 + 2/2 = 3/8
    { uid: 11, id: 'v4_egg', lvl: 1, xp: 0 },
    { uid: 12, id: 'v4_goldob', lvl: 1, xp: 0 },
    { uid: 13, id: 'v4_scribe', lvl: 1, xp: 0 },
    { uid: 14, id: 'v4_akrane', lvl: 1, xp: 0 }, // 唯一合法接收者！
  ];
  r.hand = [
    { uid: 15, id: 'v4_egg', lvl: 1, xp: 0 },
    { uid: 16, id: 'v4_devourer', lvl: 1, xp: 0 },
    { uid: 17, id: 'v4_scribe', lvl: 1, xp: 0 },
    { uid: 18, id: 'v4_bonechill', lvl: 1, xp: 0 },
  ];
  r.shop = [{ id: 'v4_devourer', price: 3 }];
  const goldBefore = r.gold;
  const devRes = castDevourFromShop(c, 0, 10);
  check(devRes.ok && r.gold === goldBefore - 2, '9/9 满员货架直放吞噬净扣 2 金');
  const akrane = r.team.find((u) => u.uid === 14)!;
  check(akrane.bonusAtk === 3 && akrane.bonusHp === 8, '吞噬随机池严格排除龙卵/魔仆/侍僧/障碍，100% 落入剑圣阿克兰');

  // ⑥ 满员选购赠牌饰品进入 pendingRewards 暂存队列，腾位即领；存档读档无损恢复
  c.lesserTrinketDone = false;
  r.hand = [
    { uid: 21, id: 'v4_sworn', lvl: 1, xp: 0 },
    { uid: 22, id: 'v4_oracle', lvl: 1, xp: 0 },
    { uid: 23, id: 'v4_fox', lvl: 1, xp: 0 },
    { uid: 24, id: 'v4_stepper', lvl: 1, xp: 0 },
  ];
  r.team = [
    { uid: 25, id: 'v4_lionknight', lvl: 1, xp: 0 },
    { uid: 26, id: 'v4_warden', lvl: 1, xp: 0 },
    { uid: 27, id: 'v4_waterbear', lvl: 1, xp: 0 },
    { uid: 28, id: 'v4_sentinel', lvl: 1, xp: 0 },
    { uid: 29, id: 'v4_akrane', lvl: 1, xp: 0 },
  ];
  const offers = trinketOffers(c, 'lesser');
  const giftTrinket = offers.find((t) => t.gifts?.length);
  if (giftTrinket) {
    check(chooseTrinket(c, giftTrinket.id) === true, '满员选购附赠单位小饰品');
    check((c.pendingRewards?.length ?? 0) === giftTrinket.gifts!.length, '9/9 满员所赠单位进入暂存队列零丢失');
    sellUnit(r, 24);
    check(claimPendingRewards(c) === 1 && r.hand.length === 4, '腾出空位一键领入暂存新援');
  }
  r.phase = 'map';
  r.currentNodeId = null;
  r.layer = -1;
  const decoded = decodeSession(JSON.stringify({ version: 1, c }));
  check(decoded && decoded.c.edition === 36 && decoded.c.activeFactions?.length === 4, 'V4 存档序列化与校验恢复成功');
}

// ==================== 6. 180 局三幕远征全自动 Bot 仿真与胜率/健康度审计 ====================
let totalRuns = 0,
  wins = 0,
  act2Reached = 0,
  act3Reached = 0,
  totalBattles = 0,
  devoursUsed = 0,
  transfersUsed = 0,
  honorsUsed = 0,
  trinketsBought = 0;
const bossFaces: Record<string, { seen: number; won: number }> = {};

for (let i = 0; i < 180; i++) {
  const seed = 9000 + i * 37;
  const hero = i % 3;
  const sess = newSession(seed, hero, 0);
  const c = sess.c;
  const r = c.run;
  totalRuns++;

  for (let guard = 0; guard < 120 && r.phase !== 'won' && r.phase !== 'lost'; guard++) {
    if (r.phase === 'map') {
      if (needsLesserTrinket(c) || needsGreaterTrinket(c)) {
        const tier = needsGreaterTrinket(c) ? 'greater' : 'lesser';
        if (tier === 'greater') act3Reached++;
        else act2Reached++;
        const opts = trinketOffers(c, tier);
        const affordable = opts.find((o) => r.gold >= o.price);
        check(chooseTrinket(c, affordable ? affordable.id : null) === true, '仿真选购饰品');
        if (affordable) trinketsBought++;
        continue;
      }
      const nextIds = [...selectableNodeIds(r)];
      check(nextIds.length > 0, '地图存在可达节点');
      // 优先走精英/战斗练级拿遗物，血少走营火/酒馆
      const nodes = nextIds.map((id) => r.nodes.find((n) => n.id === id)!);
      nodes.sort((a, b) => {
        const score = (k: string) =>
          r.lives <= 1
            ? k === 'campfire' || k === 'tavern' || k === 'treasure'
              ? 5
              : 1
            : k === 'treasure'
              ? 5
              : k === 'elite'
                ? 4
                : k === 'battle'
                  ? 3
                  : 2;
        return score(b.kind) - score(a.kind);
      });
      enter(c, nodes[0].id);
      continue;
    }

    if (r.phase === 'reward') {
      const top = rewardStep(c);
      if (top.kind === 'campfire') check(campfire(c, r.lives < r.maxLives ? 'rest' : 'train'), '营火');
      else if (top.kind === 'treasure') check(pickTreasure(r, 'relic'), '宝藏');
      else if (top.kind === 'relic') check(pickRelicReward(r, top.choices[0]), '选遗物');
      else if (top.kind === 'branch') check(pickBranchReward(r, top.choices[0]), '选分支');
      else if (top.kind === 'discover') check(discover(c, top.choices[0]), '发现援军');
      else if (top.kind === 'event') {
        const oaths = oathFactionsForRun(r);
        if (top.eventId === 'faction_oath') check(oaths.every((f) => c.activeFactions!.includes(f)), '旗帜誓约零休战');
        if (pickEventOption(r, 0) !== null) {
          if (pickEventOption(r, 1) !== null) pickEventOption(r, 2);
        }
      }
      claimPendingRewards(c);
      continue;
    }

    if (r.phase === 'prep') {
      claimPendingRewards(c);
      // 喂全局经验升星
      for (const u of [...r.team]) {
        if (c.pending !== undefined) break;
        if (r.xp > 0) grow(c, u.uid, 'xp');
      }
      if (c.pending !== undefined) {
        const src = r.team.find((u) => u.uid === c.pending)!;
        const picks = invitation(c, src.id);
        invite(c, src.id, picks[0] ?? null);
      }
      // 升级酒馆
      if (r.tavernTier < Math.min(5, r.act + 3) && r.gold >= r.upgradeCost + 2) {
        upgradeTavern(r);
      }
      // 授勋（晋升或接班）
      if (canHonor(c) && honorCandidates(c).length) {
        const cand = honorCandidates(c)[0];
        const succs = successors(c);
        if (succs.length && !(cand.bonusAtk || cand.bonusHp) && r.gold >= honorCost(c, succs[0])) {
          if (honor(c, cand.uid, succs[0])) honorsUsed++;
        } else if (r.gold >= honorCost(c)) {
          if (honor(c, cand.uid)) honorsUsed++;
        }
      }
      // 偶遇移魂侍僧或噬魂魔仆时实战触发验证
      const scribeSlot = r.shop.findIndex((o) => !o.sold && o.id === 'v4_scribe');
      if (scribeSlot >= 0 && r.gold >= r.shop[scribeSlot].price) {
        const donor = r.team.find((u) => (u.bonusAtk ?? 0) > 0 && !CARDS[u.id].obstacle);
        const recv = r.team.find((u) => u !== donor && CARDS[u.id].tier >= 3 && !CARDS[u.id].obstacle);
        if (donor && recv && castSoulTransferFromShop(c, scribeSlot, donor.uid, recv.uid).ok) transfersUsed++;
      }
      const devSlot = r.shop.findIndex((o) => !o.sold && o.id === 'v4_devourer');
      if (devSlot >= 0 && r.gold >= r.shop[devSlot].price && r.team.length >= 4) {
        const weak = r.team.find((u) => CARDS[u.id].tier === 1 && u.lvl === 1 && !CARDS[u.id].obstacle);
        if (weak && castDevourFromShop(c, devSlot, weak.uid).ok) devoursUsed++;
      }
      // 招募补满队列、合星或二三幕汰换一阶白板
      for (let roundRoll = 0; roundRoll < 2; roundRoll++) {
        for (let sIdx = 0; sIdx < r.shop.length; sIdx++) {
          if (c.pending !== undefined) {
            const src = r.team.find((u) => u.uid === c.pending)!;
            invite(c, src.id, invitation(c, src.id)[0] ?? null);
          }
          const o = r.shop[sIdx];
          if (!o || o.sold || o.price > r.gold || o.id === 'v4_devourer' || o.id === 'v4_scribe') continue;
          const canMerge = [...r.team, ...r.hand].some((u) => u.id === o.id && u.lvl === 1);
          const weakRetire =
            r.team.length >= 5 && CARDS[o.id].tier >= 3
              ? r.team.find((u) => u.lvl === 1 && CARDS[u.id].tier === 1 && !(u.bonusAtk || u.bonusHp))
              : undefined;
          if (canMerge || r.team.length < 5) acquire(c, sIdx, []);
          else if (weakRetire && CARDS[o.id].size !== 2) acquire(c, sIdx, [weakRetire.uid]);
        }
        // 将手牌/场上的同名 1★ 自动合成为 2★
        for (const u of [...r.team]) {
          if (c.pending !== undefined) break;
          if (u.lvl < 3) {
            const copy = [...r.hand, ...r.team].find((x) => x.uid !== u.uid && x.id === u.id && x.lvl === 1);
            if (copy) grow(c, u.uid, copy.uid);
          }
        }
        if (c.pending !== undefined) {
          const src = r.team.find((u) => u.uid === c.pending)!;
          invite(c, src.id, invitation(c, src.id)[0] ?? null);
        }
        if (roundRoll === 0 && (r.freeRefreshes > 0 || r.gold >= 5)) refresh(c);
      }
      // 简单按前中后站位排序（前排在前，后排在后，蛮牛/先知排第 2 格）
      r.team.sort((a, b) => {
        const rank = (u: { id: string }) =>
          u.id === 'v4_kujata' || u.id === 'v4_oracle'
            ? 1
            : CARDS[u.id].pos === 'front'
              ? 0
              : CARDS[u.id].pos === 'mid'
                ? 2
                : 3;
        return rank(a) - rank(b);
      });
      if (r.tavernMode) {
        leaveTavernNode(r);
        continue;
      }
      const node = currentNode(r)!;
      startFight(sess, node.kind === 'boss' && r.regroup > 0);
      continue;
    }

    if (r.phase === 'battle') {
      const g = sess.game!;
      const node = currentNode(r)!;
      totalBattles++;
      let safety = 0;
      while (!g.s.result) {
        check(++safety <= 40, '战斗轮数未超上限');
        check(!g.s.log.some((e) => e.t === 'chaincap'), '零无限递归 chaincap');
        const legal = actions(g);
        // 简单战术干预：第一轮或残血时使用一次合法号令
        const act = g.s.round === 1 && legal.length ? legal[0] : undefined;
        step(g, act);
      }
      if (node.kind === 'boss' && r.act === 2 && node.bossId) {
        const stat = (bossFaces[node.bossId] ??= { seen: 0, won: 0 });
        if (c.attempt === 0) stat.seen++;
        if (g.s.result === 'win') stat.won++;
      }
      const prevGold = r.gold;
      const wasAct01BossWin = node.kind === 'boss' && r.act < 2 && g.s.result === 'win';
      finishFight(sess);
      if (wasAct01BossWin) {
        check(r.gold - prevGold >= 8, `一二幕首领胜利至少发 8 金赏金，实发 ${r.gold - prevGold}`);
      }
      if ((r.phase as string) === 'won') wins++;
    }
  }
}

check(act2Reached > 120 && act3Reached > 70 && wins > 30, `三幕推进节奏健康 (二幕 ${act2Reached}, 三幕 ${act3Reached}, 通关 ${wins})`);
check(Object.keys(bossFaces).length === 3, '三大终局首领全部覆盖');
console.log(
  `V4 全量验收通过：84卡 / 5衍生物 / 28遗物 / 26饰品 / 15流派组合 / 3终局首领 全部零冲突达标 · ` +
    `仿真 ${totalRuns} 局（进二幕 ${act2Reached} · 进三幕 ${act3Reached} · 通关 ${wins} · 战斗 ${totalBattles} 场 · ` +
    `饰品 ${trinketsBought} 件 · 授勋 ${honorsUsed} 次 · 吞噬 ${devoursUsed} 次 · 移魂 ${transfersUsed} 次） · ` +
    `终幕首领战绩 ${JSON.stringify(bossFaces)}`,
);
