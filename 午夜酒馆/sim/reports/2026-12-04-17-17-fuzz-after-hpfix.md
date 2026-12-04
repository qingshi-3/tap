# fuzz 正确性冒烟 · mix 策略 · 300 局

生成时间 2026/12/4 09:17:01，种子 1~300，主将 random，流派 随机，进阶 0

## 结论：**通过**（无报错、无规则违反）

## 报错（按第一行分组）

无

## 规则违反

无

## 峰值单手伤害（极值复核用）

中位数 439 · 90% 2439 · 99% 14483 · 最高 32368

最高的 3 局（人工看：是有趣的爆发，还是坏掉了）：

| 峰值 | 策略 · 主将 · 流派 | 通过章数 | 非基础卡 | 秘宝 | 复现 |
|---|---|---|---|---|---|
| 32368 | heuristic · hero_09 · frost/dice/discard | 8 | u_dic_luckycat u_core_heart u_frz_avalanche t_frz_shatter | r_frz_mult r_frz_armor r_frz_keep r_frz_scale r_frz_mult r_frz_retrig r_frz_mult | `node sim/cli.js fuzz --runs 1 --workers 1 --seed 113` |
| 18320 | heuristic · hero_03 · discard/blood/dice | 8 | u_disc_juggler u_disc_shieldtoss u_bld_painbound t_bld_bridge t_bld_leech t_disc_knife | r_disc_mult r_bld_heal r_disc_vuln r_bld_bridge r_ghost_invite | `node sim/cli.js fuzz --runs 1 --workers 1 --seed 17` |
| 14483 | heuristic · hero_04 · poison/discard/frost | 7 | c_gold_broker u_poi_venomlord t_disc_knife c_gold_broker | r_loop_ring r_poi_mult | `node sim/cli.js fuzz --runs 1 --workers 1 --seed 29` |

## 各策略概况（只作对照，强度结论请用 run / scan）

| 策略 | 局数 | 通关率 | 平均通过章数 |
|---|---|---|---|
| chaos | 100 | 0.0% | 3.11 |
| heuristic | 100 | 2.0% | 3.83 |
| random | 100 | 0.0% | 0.62 |

耗时：总 72.9s，单局中位 1082ms、最长 7356ms；最慢一步 9ms（出手 [st_blade, st_guard, st_blade]，`node sim/cli.js fuzz --runs 1 --workers 1 --seed 146`）