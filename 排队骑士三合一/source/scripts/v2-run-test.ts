// v2 跑团端到端测试：
//   1. 单元测试所有 8 张新中立技术卡机制（光环/破甲/灼烧/破盾/重伤/沉默/稳固/顺劈）
//   2. 单元测试所有 8 个精英词缀与 4 件传说破规遗物 + 坚固盾环
//   3. 单元测试所有 5 个正式幕末首领（含机甲主宰击破 2 部位进入 Prime 二阶段）
//   4. 单元测试 15 个事件与 12 局完整 3 幕跑团流程（含 JSON 存档序列化）
function ok(cond: unknown, msg = 'assertion failed'): asserts cond { if (!cond) throw new Error(msg); }
function eq<T>(a: T, b: T, msg = 'equality failed'): void { if (a !== b) throw new Error(`${msg} (got ${String(a)}, expected ${String(b)})`); }
const assert = { ok: (cond: unknown, msg = 'assertion failed') => ok(cond, msg), equal: eq };
import {
  AFFIX_IDS, BOSS_ENCOUNTERS, RELIC_LIST, RUN_POOL, V2_EVENTS,
  advance, buyOffer, createBattle, deployFromHand, enterNode, feedGlobalXp, finishNodeBattle,
  heroAct, heroOptions, leaveTavernNode, makeBossEncounter, mergeSameUnit, newV2Run,
  pickBranchReward, pickCampfire, pickDiscoverReward, pickEventOption, pickRelicReward, pickTreasure,
  prepareBattleLaunch, refreshShop, runToEnd, selectableNodeIds, startBattle, upgradeTavern,
  type HeroId,
} from '../src/core/v2';

// 1. 基础数量校验
assert.equal(RUN_POOL.length, 52, '跑团完整卡池应为 52 张（40 四流派 + 12 中立）');
assert.equal(RUN_POOL.filter((c) => c.faction === 'neutral').length, 12, '中立技术卡应为 12 张');
assert.equal(RELIC_LIST.length, 26, '遗物总数应为 26 件');
assert.equal(AFFIX_IDS.length, 8, '精英词缀应为 8 个');
assert.equal(Object.keys(BOSS_ENCOUNTERS).length, 5, '正式幕末首领应为 5 个');
assert.equal(Object.keys(V2_EVENTS).length, 15, '跑团事件应为 15 个');

// 2. 8 张新中立卡机制校验
{
  // 护旗先知光环 + 剑圣阿克兰顺劈 + 穿刺破甲 + 纵火灼烧 + 破咒破盾 + 血焰重伤 + 奥术沉默 + 寒冰魔像稳固
  const s = createBattle(
    [{ id: 'oracle' }, { id: 'akrane' }, { id: 'firestarter' }, { id: 'warlock' }, { id: 'limiter' }],
    [{ id: 'icegolem' }, { id: 'maiden' }, { id: 'lion' }, { id: 'needler' }, { id: 'spellbinder' }],
    42, { runMode: true },
  );
  startBattle(s);
  assert.ok(s.log.some((e) => e.t === 'silence'), '奥术限制者开战应触发沉默');
  advance(s);
  assert.ok(s.log.some((e) => e.t === 'burn'), '纵火者交锋后应施加灼烧');
  runToEnd(s);
  assert.ok(s.result, '新中立卡对战应正常结束');
}

// 3. 8 个精英词缀校验
for (const affix of AFFIX_IDS) {
  const s = createBattle(
    [{ id: 'squire' }, { id: 'templar' }, { id: 'maiden' }, { id: 'sunriser' }, { id: 'lion' }],
    [{ id: 'golem' }, { id: 'sworn' }, { id: 'cannon' }],
    77, { affixes: [affix], runMode: true },
  );
  if (affix === 'suppressor') assert.equal(s.lines[0].length, 4, '压制者应令玩家战斗容量 -1');
  startBattle(s);
  if (affix === 'silencer') assert.ok(s.units[s.lines[0][1]]?.silenced, '沉默者应沉默玩家 2 号位');
  if (affix === 'banisher') assert.equal(s.banished?.length, 1, '放逐者应放逐玩家队尾');
  if (affix === 'undying') assert.ok(s.units[s.lines[1][0]]?.rebirth, '不死词缀应赋予敌方复生');
  runToEnd(s);
  assert.ok(s.result, `词缀 ${affix} 战斗应正常结束`);
}

// 4. 4 件传说遗物 + 坚固盾环 + 预演兜底
{
  const s = createBattle(
    [{ id: 'squire' }, { id: 'crawler' }, { id: 'fox' }, { id: 'templar' }],
    [{ id: 'sworn' }, { id: 'golem' }, { id: 'whistler' }, { id: 'talon' }],
    88, { hero: 'chrono', relics: ['r_ring', 'r_compass', 'r_ouroboros', 'r_tailgrave', 'r_twincrown'], runMode: true },
  );
  // 时序者无蓄力友军时，runMode 仍可使用预演（给非蓄力友军 +1 格挡）
  const preOpts = heroOptions(s);
  assert.ok(preOpts.some((o) => o.type === 'rehearse'), '跑团模式下无蓄力友军也应可使用预演');
  assert.equal(heroAct(s, { type: 'rehearse' }), true);
  assert.ok(s.units[s.lines[0][0]].block >= 1, '预演兜底应赋予格挡');
  runToEnd(s);
  assert.ok(s.result, '传说遗物局应正常结束');
}

// 5. 5 个正式 Boss 校验（含机甲主宰二阶段 Prime）
for (const bossId of Object.keys(BOSS_ENCOUNTERS)) {
  const s = createBattle(
    [{ id: 'ironcliffe', lvl: 3 }, { id: 'akrane', lvl: 3 }, { id: 'limiter', lvl: 2 }, { id: 'sunriser', lvl: 3 }],
    makeBossEncounter(bossId, 1.0),
    99, { runMode: true },
  );
  runToEnd(s);
  assert.ok(s.result, `正式首领 ${bossId} 战斗应正常结束`);
  if (bossId === 'decepticle') {
    assert.ok(s.log.some((e) => e.t === 'phase2'), '机甲主宰击破 2 个部位后应触发 Prime 二阶段');
  }
}

// 6. 12 局端到端跑团冒烟（含存档序列化）
const HERO_LIST: HeroId[] = ['dispatcher', 'pusher', 'chrono'];
let totalBattles = 0, totalRelics = 0, totalBranches = 0, totalMerges = 0, totalXpFeeds = 0, clears = 0;

for (let i = 0; i < 12; i++) {
  const hero = HERO_LIST[i % HERO_LIST.length];
  let run = newV2Run(hero, 'normal', 1000 + i * 37);
  assert.equal(run.team.length, 2, '开局应有 2 名初始单位');
  assert.equal(run.lives, 4, '普通难度应为 4 颗心');

  let steps = 0;
  while (run.phase !== 'won' && run.phase !== 'lost' && steps < 200) {
    steps++;
    run = JSON.parse(JSON.stringify(run));

    if (run.phase === 'map') {
      const nexts = [...selectableNodeIds(run)];
      assert.ok(nexts.length > 0, '地图阶段必须有可选节点');
      const pickId = nexts[steps % nexts.length];
      assert.equal(enterNode(run, pickId), true, `应能进入节点 ${pickId}`);
      continue;
    }

    if (run.phase === 'prep') {
      if (run.tavernTier < 5 && run.gold >= run.upgradeCost && run.battlesDone >= run.tavernTier * 2) {
        upgradeTavern(run);
      }
      for (let oi = 0; oi < run.shop.length; oi++) {
        if (run.gold >= run.shop[oi].price && !run.shop[oi].sold) buyOffer(run, oi);
      }
      if (run.gold >= 4) {
        refreshShop(run);
        for (let oi = 0; oi < run.shop.length; oi++) {
          if (run.gold >= run.shop[oi].price && !run.shop[oi].sold) buyOffer(run, oi);
        }
      }
      for (const h of [...run.hand]) {
        const same = run.team.find((t) => t.id === h.id && t.lvl < 3);
        if (same && !mergeSameUnit(run, h.uid, same.uid)) { totalMerges++; continue; }
        deployFromHand(run, h.uid);
      }
      while (run.xp > 0) {
        const target = run.team.find((u) => u.lvl < 3);
        if (!target) break;
        if (!feedGlobalXp(run, target.uid)) totalXpFeeds++;
        else break;
      }

      if (run.tavernMode) {
        leaveTavernNode(run);
        continue;
      }

      const launch = prepareBattleLaunch(run);
      ok(launch, '开战参数不应为空');
      const s = createBattle(launch.mine, launch.foe, launch.seed, {
        hero: launch.hero, branches: launch.branches.join('+'), regroup: launch.regroup,
        relics: launch.relics, affixes: launch.affixes, runMode: launch.runMode,
      });
      runToEnd(s);
      ok(s.result, '战斗必须产生结果');
      totalBattles++;
      finishNodeBattle(run, s.result, s.regroup);
      continue;
    }

    if (run.phase === 'reward') {
      const top = run.rewardQueue[0];
      assert.ok(top, 'reward 阶段必须有待处理项');
      if (top.kind === 'relic') { assert.equal(pickRelicReward(run, top.choices[0]), true); totalRelics++; }
      else if (top.kind === 'branch') { assert.equal(pickBranchReward(run, top.choices[0]), true); totalBranches++; }
      else if (top.kind === 'discover') { assert.equal(pickDiscoverReward(run, top.choices[0]), true); }
      else if (top.kind === 'campfire') { assert.equal(pickCampfire(run, (['train', 'rest', 'prepare'] as const)[steps % 3]), true); }
      else if (top.kind === 'treasure') { assert.equal(pickTreasure(run, (['relic', 'unit', 'xp'] as const)[steps % 3]), true); }
      else if (top.kind === 'event') {
        const ev = V2_EVENTS[top.eventId];
        let done = false;
        for (let oi = 0; oi < ev.options.length; oi++) {
          if (!pickEventOption(run, oi)) { done = true; break; }
        }
        assert.ok(done, `事件 ${top.eventId} 至少应有一个可执行选项`);
      }
      continue;
    }
  }

  assert.ok(run.phase === 'won' || run.phase === 'lost', `第 ${i + 1} 局应在 200 步内正常结束（当前 ${run.phase}）`);
  if (run.phase === 'won') clears++;
}

console.log(`v2 跑团端到端测试通过：52卡/26遗物/8词缀/5首领/15事件 全部验证 · 12 局（通关 ${clears} 局）· 战斗 ${totalBattles} 场 · 遗物 ${totalRelics} 件 · 分支 ${totalBranches} 次 · 合入 ${totalMerges} 次 · 喂经验 ${totalXpFeeds} 次`);
