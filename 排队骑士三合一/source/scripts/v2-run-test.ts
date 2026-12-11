// v2 跑团端到端冒烟测试：模拟完整 3 幕跑团流程（选节点、酒馆买卖/刷新/升级/同名合入/喂经验、
// 营火/宝藏/事件、调用 v2 战斗引擎 + 遗物结算、Boss 遗物与英雄分支二选一、JSON 序列化存档恢复）。
import assert from 'node:assert/strict';
import {
  buyOffer, createBattle, deployFromHand, enterNode, feedGlobalXp, finishNodeBattle,
  leaveTavernNode, mergeSameUnit, newV2Run, pickBranchReward, pickCampfire, pickDiscoverReward,
  pickEventOption, pickRelicReward, pickTreasure, prepareBattleLaunch, refreshShop, runToEnd,
  selectableNodeIds, upgradeTavern, type HeroId,
} from '../src/core/v2';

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
    // 验证每步都可完整 JSON 序列化/反序列化
    run = JSON.parse(JSON.stringify(run));

    if (run.phase === 'map') {
      const nexts = [...selectableNodeIds(run)];
      assert.ok(nexts.length > 0, '地图阶段必须有可选节点');
      const pickId = nexts[steps % nexts.length];
      assert.equal(enterNode(run, pickId), true, `应能进入节点 ${pickId}`);
      continue;
    }

    if (run.phase === 'prep') {
      // 尽量升级酒馆
      if (run.tavernTier < 5 && run.gold >= run.upgradeCost && run.battlesDone >= run.tavernTier * 2) {
        upgradeTavern(run);
      }
      // 购买可用单位
      for (let oi = 0; oi < run.shop.length; oi++) {
        if (run.gold >= run.shop[oi].price && !run.shop[oi].sold) {
          buyOffer(run, oi);
        }
      }
      // 刷新一次再买
      if (run.gold >= 4) {
        refreshShop(run);
        for (let oi = 0; oi < run.shop.length; oi++) {
          if (run.gold >= run.shop[oi].price && !run.shop[oi].sold) buyOffer(run, oi);
        }
      }
      // 手牌优先同名合入或上阵
      for (const h of [...run.hand]) {
        const same = run.team.find((t) => t.id === h.id && t.lvl < 3);
        if (same && !mergeSameUnit(run, h.uid, same.uid)) { totalMerges++; continue; }
        deployFromHand(run, h.uid);
      }
      // 分配全局经验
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
      assert.ok(launch, '开战参数不应为空');
      const s = createBattle(launch.mine, launch.foe, launch.seed, {
        hero: launch.hero, branches: launch.branches.join('+'), regroup: launch.regroup, relics: launch.relics,
      });
      runToEnd(s);
      assert.ok(s.result, '战斗必须产生结果');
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
      else if (top.kind === 'event') { pickEventOption(run, 0) && pickEventOption(run, 2); }
      continue;
    }
  }

  assert.ok(run.phase === 'won' || run.phase === 'lost', `第 ${i + 1} 局应在 200 步内正常结束（当前 ${run.phase}）`);
  if (run.phase === 'won') clears++;
}

console.log(`v2 跑团端到端测试通过：12 局（通关 ${clears} 局）· 战斗 ${totalBattles} 场 · 遗物 ${totalRelics} 件 · 英雄分支 ${totalBranches} 次 · 同名合入 ${totalMerges} 次 · 喂经验 ${totalXpFeeds} 次`);
