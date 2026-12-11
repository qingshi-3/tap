// v2 完整跑团 AI 试玩与数值校准脚本：
//   用带经济/站位/英雄操作策略的 AI 跑完数十局 3 幕完整远征，输出：
//   - 各难度（普通/困难/噩梦）与各英雄（调度者/推阵者/时序者）通关率、到达幕分布
//   - 5 个正式幕末首领单场胜率（含机甲主宰二阶段触发率）
//   - 8 个精英词缀单场胜率
//   - 经济/队列发育均值（最终酒馆阶、队列等级、遗物数、英雄操作数）
// 用法：pnpm sim:run [每难度每英雄局数=4]
import {
  AFFIXES, BOSS_ENCOUNTERS, CARDS, HEROES, V2_DIFFS, V2_EVENTS,
  buyOffer, canAddToTeam, createBattle, currentNode, deployFromHand, enterNode, feedGlobalXp,
  finishNodeBattle, leaveTavernNode, maxTeamSlots, mergeSameUnit, newV2Run, pickBranchReward,
  pickCampfire, pickDiscoverReward, pickEventOption, pickRelicReward, pickTreasure, playWithHero,
  prepareBattleLaunch, refreshShop, runToEnd, selectableNodeIds, sellUnit, tavernDirectLevelUp,
  teamSlotsUsed, upgradeTavern, value,
  type AffixId, type DiffId, type Faction, type HeroId, type MapNode, type UnitSpec, type V2RunState,
} from '../src/core/v2';

const proc = (globalThis as unknown as { process: { argv: string[] } }).process;
const PER_COMBO = Math.max(1, Number(proc.argv[2] || 4));
const HERO_LIST: HeroId[] = ['dispatcher', 'pusher', 'chrono'];
const DIFF_LIST: DiffId[] = ['normal', 'hard', 'nightmare'];

const perms = <T>(a: T[]): T[][] =>
  a.length <= 1 ? [a] : a.flatMap((x, i) => perms([...a.slice(0, i), ...a.slice(i + 1)]).map((p) => [x, ...p]));

function dominantFaction(run: V2RunState): Faction | null {
  if (run.committedFaction) return run.committedFaction;
  const counts: Partial<Record<Faction, number>> = {};
  for (const u of run.team) {
    const f = CARDS[u.id].faction;
    if (f !== 'neutral') counts[f] = (counts[f] || 0) + 1;
  }
  const top = Object.entries(counts).sort((a, b) => b[1] - a[1])[0];
  return top ? (top[0] as Faction) : null;
}

function cardScore(run: V2RunState, id: string): number {
  const d = CARDS[id];
  const dom = dominantFaction(run);
  let s = d.tier * 10 + d.atk + d.hp * 0.4;
  if (dom && d.faction === dom) s += 8;
  if (d.faction === 'neutral') s += 3;
  if (run.team.some((u) => u.id === id && u.lvl < 3)) s += 16; // 同名合入极高价值
  if (d.size && d.size > 1) s += run.act >= 2 ? 12 : -5;
  return s;
}

function pickBestNode(run: V2RunState): string {
  const ids = [...selectableNodeIds(run)];
  const nodes = ids.map((id) => run.nodes.find((n) => n.id === id)!);
  const scoreNode = (n: MapNode): number => {
    if (n.kind === 'boss') return 100;
    if (n.kind === 'treasure') return 90;
    if (n.kind === 'campfire') return run.lives <= 2 ? 95 : 70;
    if (n.kind === 'tavern') return run.gold >= 6 ? 78 : 50;
    if (n.kind === 'event') return 65;
    if (n.kind === 'elite') return run.lives >= 2 && run.team.length >= 4 ? 75 : 30;
    return 55;
  };
  nodes.sort((a, b) => scoreNode(b) - scoreNode(a));
  return nodes[0].id;
}

function doPrep(run: V2RunState): void {
  // 1. 决定是否升级酒馆：队伍基本成型且钱够时升阶
  const minUnitsForUpgrade = run.tavernTier === 1 ? 3 : 4;
  if (run.tavernTier < 5 && run.gold >= run.upgradeCost && (run.team.length >= minUnitsForUpgrade || run.upgradeCost <= 2)) {
    upgradeTavern(run);
  }

  // 2. 酒馆特殊节点：优先花 5 金给核心直升 1 级
  if (run.tavernMode && !run.tavernLevelUpUsed && run.gold >= 5) {
    const bestCore = [...run.team].filter((u) => u.lvl < 3).sort((a, b) => (CARDS[b.id].tier * 2 + b.lvl) - (CARDS[a.id].tier * 2 + a.lvl))[0];
    if (bestCore) tavernDirectLevelUp(run, bestCore.uid);
  }

  // 3. 购买 & 刷新循环
  for (let pass = 0; pass < 3; pass++) {
    const offers = run.shop
      .map((o, idx) => ({ o, idx, sc: o.sold ? -999 : cardScore(run, o.id) }))
      .filter((x) => !x.o.sold && run.gold >= x.o.price)
      .sort((a, b) => b.sc - a.sc);

    for (const item of offers) {
      if (run.gold < item.o.price) continue;
      const d = CARDS[item.o.id];
      const sameOnTeam = run.team.find((u) => u.id === item.o.id && u.lvl < 3);
      if (sameOnTeam || canAddToTeam(run, item.o.id)) {
        buyOffer(run, item.idx);
        // 立刻把刚买到的同名手牌合入
        for (const h of [...run.hand]) {
          const t = run.team.find((u) => u.id === h.id && u.lvl < 3);
          if (t) mergeSameUnit(run, h.uid, t.uid);
          else if (canAddToTeam(run, h.id)) deployFromHand(run, h.uid);
        }
        continue;
      }
      // 队满了但刷到显著更高阶的核心：卖掉最弱的 1 级低阶换上
      const weakest = [...run.team]
        .filter((u) => u.lvl === 1 && CARDS[u.id].tier < d.tier && (CARDS[u.id].size || 1) >= (d.size || 1))
        .sort((a, b) => CARDS[a.id].tier - CARDS[b.id].tier)[0];
      if (weakest && run.gold + 1 >= item.o.price) {
        sellUnit(run, weakest.uid);
        if (!buyOffer(run, item.idx)) {
          for (const h of [...run.hand]) deployFromHand(run, h.uid);
        }
      }
    }

    // 尽量清空手牌：合并或上阵
    for (const h of [...run.hand]) {
      const t = run.team.find((u) => u.id === h.id && u.lvl < 3);
      if (t) { mergeSameUnit(run, h.uid, t.uid); continue; }
      if (canAddToTeam(run, h.id)) { deployFromHand(run, h.uid); continue; }
    }

    if (run.freeRefreshes > 0 || (run.gold >= 4 && teamSlotsUsed(run) < maxTeamSlots(run))) {
      if (refreshShop(run)) break;
    } else break;
  }

  // 4. 分配全局经验：优先喂给最接近升级的高阶核心
  while (run.xp > 0) {
    const cands = run.team.filter((u) => u.lvl < 3).sort((a, b) => {
      const sa = CARDS[a.id].tier * 5 + a.xp * 3 + a.lvl * 2;
      const sb = CARDS[b.id].tier * 5 + b.xp * 3 + b.lvl * 2;
      return sb - sa;
    });
    if (!cands.length) break;
    if (feedGlobalXp(run, cands[0].uid)) break;
  }

  // 5. 针对敌阵预告优化站位（最多试 24 种排列，兼顾速度与强度）
  const node = currentNode(run);
  if (!run.tavernMode && node?.enemy && run.team.length >= 2 && run.team.length <= 5) {
    const allOrders = perms(run.team.map((_, i) => i));
    const step = Math.max(1, Math.floor(allOrders.length / 24));
    let bestOrder = allOrders[0];
    let bestV = -Infinity;
    for (let i = 0; i < allOrders.length; i += step) {
      const ord = allOrders[i];
      const mine: UnitSpec[] = ord.map((k) => ({ id: run.team[k].id, lvl: run.team[k].lvl }));
      const sim = createBattle(mine, node.enemy, 17, {
        hero: run.hero, branches: run.branches.join('+'), relics: run.relics, affixes: node.affixes, runMode: true,
      });
      const v = value(runToEnd(sim));
      if (v > bestV) { bestV = v; bestOrder = ord; }
    }
    run.team = bestOrder.map((k) => run.team[k]);
  }
}

function handleReward(run: V2RunState): void {
  const top = run.rewardQueue[0];
  if (!top) return;
  if (top.kind === 'relic') {
    pickRelicReward(run, top.choices[0]);
  } else if (top.kind === 'branch') {
    pickBranchReward(run, top.choices[0]);
  } else if (top.kind === 'discover') {
    const best = [...top.choices].sort((a, b) => cardScore(run, b) - cardScore(run, a))[0];
    pickDiscoverReward(run, best);
  } else if (top.kind === 'campfire') {
    pickCampfire(run, run.lives <= 2 ? 'rest' : 'train');
  } else if (top.kind === 'treasure') {
    pickTreasure(run, run.relics.length < 4 ? 'relic' : 'xp');
  } else if (top.kind === 'event') {
    const ev = V2_EVENTS[top.eventId];
    // 流派誓约选当前主导流派
    if (top.eventId === 'faction_oath') {
      const dom = dominantFaction(run);
      const idx = Math.max(0, (['shield', 'blade', 'abyss', 'frost'] as Faction[]).indexOf(dom ?? 'shield'));
      pickEventOption(run, idx);
      return;
    }
    for (let oi = 0; oi < ev.options.length; oi++) {
      if (!pickEventOption(run, oi)) return;
    }
  }
}

interface StatBucket { runs: number; clears: number; actReach: [number, number, number]; battles: number; wins: number; heroActs: number; tierSum: number; relicSum: number }
const mkBucket = (): StatBucket => ({ runs: 0, clears: 0, actReach: [0, 0, 0], battles: 0, wins: 0, heroActs: 0, tierSum: 0, relicSum: 0 });

const byDiff: Record<DiffId, StatBucket> = { normal: mkBucket(), hard: mkBucket(), nightmare: mkBucket() };
const byHero: Record<HeroId, StatBucket> = { dispatcher: mkBucket(), pusher: mkBucket(), chrono: mkBucket() };
const bossStats: Record<string, { fights: number; wins: number; phase2: number }> = {};
const affixStats: Record<string, { fights: number; wins: number }> = {};

const t0 = Date.now();
let runSeq = 0;

for (const diff of DIFF_LIST) {
  for (const hero of HERO_LIST) {
    for (let k = 0; k < PER_COMBO; k++) {
      runSeq++;
      const run = newV2Run(hero, diff, 5000 + runSeq * 97);
      let steps = 0;
      let runHeroActs = 0;

      while (run.phase !== 'won' && run.phase !== 'lost' && steps < 220) {
        steps++;
        if (run.phase === 'map') {
          enterNode(run, pickBestNode(run));
        } else if (run.phase === 'prep') {
          doPrep(run);
          if (run.tavernMode) { leaveTavernNode(run); continue; }
          const node = currentNode(run)!;
          const launch = prepareBattleLaunch(run)!;
          const s = createBattle(launch.mine, launch.foe, launch.seed, {
            hero: launch.hero, branches: launch.branches.join('+'), regroup: launch.regroup,
            relics: launch.relics, affixes: launch.affixes, runMode: launch.runMode,
          });
          // 精英/首领允许用整局技，普通战保留整局技
          playWithHero(s, { pre: node.kind === 'elite' || node.kind === 'boss' });
          runHeroActs += s.stats.heroActions;

          if (node.kind === 'boss' && node.bossId) {
            const bs = (bossStats[node.bossId] ??= { fights: 0, wins: 0, phase2: 0 });
            bs.fights++;
            if (s.result === 'win') bs.wins++;
            if (s.bossPhase === 2) bs.phase2++;
          }
          if (node.affixes?.length) {
            for (const af of node.affixes) {
              const as = (affixStats[af] ??= { fights: 0, wins: 0 });
              as.fights++;
              if (s.result === 'win') as.wins++;
            }
          }
          finishNodeBattle(run, s.result!, s.regroup);
        } else if (run.phase === 'reward') {
          handleReward(run);
        }
      }

      for (const b of [byDiff[diff], byHero[hero]]) {
        b.runs++;
        if (run.phase === 'won') b.clears++;
        b.actReach[Math.min(2, run.act)]++;
        b.battles += run.battlesDone;
        b.wins += run.wins;
        b.heroActs += runHeroActs;
        b.tierSum += run.tavernTier;
        b.relicSum += run.relics.length;
      }
    }
  }
}

const pct = (a: number, b: number) => (b ? `${Math.round((a / b) * 100)}%` : '—');
console.log(`\n=== v2 完整跑团 AI 试玩校准报告（共 ${runSeq} 局 · 耗时 ${((Date.now() - t0) / 1000).toFixed(1)}s）===`);

console.log('\n【按难度】');
for (const d of DIFF_LIST) {
  const b = byDiff[d];
  console.log(`  ${V2_DIFFS[d].name.padEnd(4)} | 通关 ${b.clears}/${b.runs} (${pct(b.clears, b.runs).padStart(4)}) | 到达幕 [1:${b.actReach[0]} 2:${b.actReach[1]} 3:${b.actReach[2]}] | 场胜率 ${pct(b.wins, b.battles)} | 均酒馆 ${(b.tierSum / b.runs).toFixed(1)}阶 | 均遗物 ${(b.relicSum / b.runs).toFixed(1)} | 均操作 ${(b.heroActs / Math.max(1, b.battles)).toFixed(1)}/场`);
}

console.log('\n【按英雄】');
for (const h of HERO_LIST) {
  const b = byHero[h];
  console.log(`  ${HEROES[h].name.padEnd(4)} | 通关 ${b.clears}/${b.runs} (${pct(b.clears, b.runs).padStart(4)}) | 到达幕 [1:${b.actReach[0]} 2:${b.actReach[1]} 3:${b.actReach[2]}] | 场胜率 ${pct(b.wins, b.battles)} | 均操作 ${(b.heroActs / Math.max(1, b.battles)).toFixed(1)}/场`);
}

console.log('\n【5 个正式幕末首领胜率】');
for (const [id, def] of Object.entries(BOSS_ENCOUNTERS)) {
  const st = bossStats[id] ?? { fights: 0, wins: 0, phase2: 0 };
  const p2 = id === 'decepticle' ? ` · 二阶段触发 ${st.phase2}/${st.fights}` : '';
  console.log(`  第${def.act + 1}幕 ${def.name.padEnd(5)} | 玩家胜 ${st.wins}/${st.fights} (${pct(st.wins, st.fights).padStart(4)})${p2}`);
}

console.log('\n【8 个精英词缀胜率】');
for (const [id, def] of Object.entries(AFFIXES)) {
  const st = affixStats[id as AffixId] ?? { fights: 0, wins: 0 };
  console.log(`  ${def.name.padEnd(4)} | 玩家胜 ${st.wins}/${st.fights} (${pct(st.wins, st.fights).padStart(4)})`);
}
