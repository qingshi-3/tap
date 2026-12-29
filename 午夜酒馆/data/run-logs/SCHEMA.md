# 对局数据记录规范（`runs.jsonl` · Schema v1）

> **仅用于本地分析，禁止随正式游戏包体上传**：`index.html` 本身不引用 `js/runLogger.js`，仅在本地通过 `node server.js` 运行时动态注入。打包上传 TapTap H5 包体时，排除 `server.js`、`js/runLogger.js`、`data/run-logs/` 即可完全剥离，游戏本体零报错运行。

- **落盘文件**：`data/run-logs/runs.jsonl`（每行一条独立 JSON 对象，append-only，随 Git 一起提交追踪）
- **记录条件**：仅在一局游戏**正常结束**时写入：
  - `outcome === "victory"`：通关全部波次（默认 8 波）
  - `outcome === "defeat"`：最终战败结算（不含选择看广告复活重打的中间失败；不含主动返回首页/重开；不含教学关）
- **去重保证**：按 `runId` 幂等去重，同一局不会重复写入。
- **零视觉噪音**：不记录任何图片路径、立绘、精灵表、动画、音效或特效字段。

## 字段结构（`schemaVersion: 1`）

```jsonc
{
  "schemaVersion": 1,
  "gameVersion": "v14",
  "runId": "run_1732850000000_abcd",
  "startedAt": "2026-11-28T23:00:00.000Z",
  "endedAt": "2026-11-28T23:12:34.000Z",
  "durationSec": 754,
  "outcome": "victory", // "victory" | "defeat"

  "config": {
    "heroId": "hero_01",
    "heroName": "英雄01 · 标准",
    "isTrial": false,
    "ascension": 0,
    "activeThemes": ["discard", "shield", "poison"],
    "maxWaves": 8,
    "maxRelicSlots": 5
  },

  "summary": {
    "wavesCleared": 8,
    "finalWave": 8,
    "totalRounds": 22,
    "totalStrikes": 22,
    "totalDiscards": 9,
    "peakHit": 4820,
    "totalDirectDmg": 96500,
    "totalPoisonDmg": 1240,
    "finalGold": 14,
    "totalGoldEarned": 108,
    "totalGoldSpent": 94,
    "finalSquadHp": 82,
    "finalSquadMaxHp": 100,
    "revivesUsed": 0,
    "adsUsed": {
      "heroTrial": 0,
      "filter": 0,
      "revive": 0,
      "shopReroll": 0,
      "packReroll": 0,
      "doubleShards": 1,
      "total": 1
    }
  },

  "adEvents": [
    {
      "placement": "ad_double_shards", // "hero_trial" | "ad_filter" | "ad_revive" | "ad_shop_reroll" | "ad_pack_reroll" | "ad_double_shards"
      "phase": "payout",               // "prep" | "battle" | "shop" | "payout"
      "wave": 8,
      "round": null,
      "at": "2026-11-28T23:12:40.000Z",
      "detail": { "shardsAdded": 39, "outcome": "victory" }
    }
  ],

  "evolutions": [
    { "wave": 4, "stage": 2, "id": "evo_h01_w3", "kind": "exclusive", "name": "顺手调度" }
  ],

  "waves": [
    {
      "wave": 1,
      "bossId": "b_antiswarm",
      "bossName": "噬群巨魔",
      "bossMaxHp": 480,
      "startSquadHp": 100,
      "endSquadHp": 78,
      "bossHpLeft": 0,
      "result": "win", // "win" | "loss" | "revived"
      "roundsPlayed": 3,
      "isBerserk": false,
      "discardsUsed": 1,
      "peakHit": 240,
      "totalDirectDmg": 510,
      "totalPoisonDmg": 0,
      "goldEarned": { "base": 7, "interest": 1, "roundBonus": 1, "bloodBonus": 0, "total": 9 },
      "turns": [
        {
          "round": 1,
          "bossIntent": "heavy",
          "bossIntentDmg": 22,
          "hand": [{ "id": "st_blade", "atk": 55 }],
          "discards": [{ "count": 2, "pure": false, "cardIds": ["st_blade", "st_guard"] }],
          "deployed": [{ "id": "st_scout", "atk": 30 }, { "id": "st_blade", "atk": 55 }, null],
          "remainingHandIds": ["st_guard", "st_waiter"],
          "directDmg": 145,
          "poisonDmg": 0,
          "hits": 2,
          "endSquadHp": 78,
          "endSquadShield": 0,
          "endBossHp": 335,
          "endBossPoison": 0,
          "endBossFrost": 0
        }
      ]
    }
  ],

  "shopActions": [
    { "wave": 2, "type": "reroll", "cost": 3, "isFree": false, "isAd": false, "offers": ["r_gold_chip", "r_vuln_mult", "r_disc_scale"] },
    { "wave": 2, "type": "buy_relic", "relicId": "r_vuln_mult", "tier": "A", "theme": "core", "cost": 5 },
    { "wave": 2, "type": "sell_relic", "relicId": "r_gold_chip", "gain": 2 },
    { "wave": 2, "type": "upgrade_slot", "slotId": "slot3", "newLevel": 2, "cost": 4 },
    { "wave": 2, "type": "open_pack", "packId": "pack_hero", "cost": 4, "isAdReroll": false, "offeredIds": ["t_disc_knife", "c_veteran", "t_shd_spike", "t_poi_fang"], "pickedId": "t_disc_knife", "abandoned": false },
    { "wave": 2, "type": "open_pack", "packId": "pack_inscription", "cost": 4, "isAdReroll": false, "offeredIds": ["m_red_seal", "m_iron", "m_banish"], "pickedId": "m_red_seal", "targetHeroId": "t_disc_knife", "abandoned": false },
    { "wave": 4, "type": "hero_evo", "stage": 2, "offeredIds": ["evo_h01_w3", "gen_full_squad_mult"], "pickedId": "evo_h01_w3" }
  ],

  "finalBuild": {
    "slotLevels": { "slot1": 1, "slot2": 1, "slot3": 2, "hand": 1 },
    "deckSize": 10,
    "themeCounts": { "core": 7, "discard": 3 },
    "relics": [{ "id": "r_vuln_mult", "tier": "A", "theme": "core" }],
    "roster": [
      { "id": "t_disc_knife", "tier": "S", "theme": "discard", "baseAtk": 40, "atk": 40, "fx": { "knives": 5 }, "inscriptions": ["red_seal"] }
    ]
  }
}
```
