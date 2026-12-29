# 王女远征队 · 构筑与耗时

打包时使用 `node tools/build-dist.cjs --tapdb-web`。本版标记为 `h5_web_1218_build`。统计时按实际发布日期调整时间范围，剔除发布前的自测数据。

## 按进阶等级比较通关率

每局以 run_id 关联。只从 run_end 取 win 和 loss，以通关局数除以两者之和。abandon 单列，教程不参与。等待复活的失败只报 chapter_result，复活重战沿用原编号。样本量用局数，同一人可有多局。下列查询按结算时间筛选。

```sql
SELECT ascension, main_theme, count(*) AS runs, sum(won) AS wins, count(*)-sum(won) AS losses, round(100.0*avg(won),2) AS win_pct
FROM (SELECT run_id, ascension, main_theme, max(case when result='win' then 1 else 0 end) AS won
FROM events WHERE time >= '2026-12-18 00:00:00' AND time < '2027-01-01 00:00:00'
AND name='run_end' AND result IN ('win','loss') AND test_build='h5_web_1218_build'
AND run_id IS NOT NULL AND main_theme IS NOT NULL
GROUP BY run_id,ascension,main_theme) t
GROUP BY ascension,main_theme ORDER BY ascension,runs DESC
```

main_theme 取最终队伍里人数最多的非通用流派。并列记 mixed，没有流派队员记 neutral。包含初始队员，早期战败可能集中在 mixed。比较时同时看战败章节和样本量。theme_counts 保留各流派人数，active_themes 是开局可选流派。主将为 hero_id。

## 查看单局

在 TapDB 的 SQL 查询中替换时间范围和局编号。

```sql
SELECT time, name, result, chapter, stage, entry_type, active_ms, fast_ms,
       chapter_ms, chapter_fast_ms, elapsed_ms, clock_partial, hero_id, main_theme,
       theme_counts, roster_count, relic_count, part_index, part_total, build_data
FROM events
WHERE time >= '2026-12-18 00:00:00' AND time < '2027-01-01 00:00:00'
AND run_id = '替换为单局编号'
ORDER BY time, part_index
```

- run_end 的 elapsed_ms 是自然耗时。active_ms 是前台有效毫秒，排除广告、后台、离局和等待复活，连续无操作超过 90 秒后暂停。fast_ms 是其中以 2× 或 4× 战斗的实际毫秒。倍速广告按 placement 区分，speed 为 2×，speed4 为 4×，完播看 ad_complete，奖励写入成功看 reward_result 的 committed。clock_partial 为真时，旧档只有部分计时，计算平均耗时应排除。
- chapter_result 的 chapter_ms 和 chapter_fast_ms 是本章截至该场战斗结束的累计值。按局和章节取最后一次战果，避免重复累加前哨、首领和复活重战。最终战败可用 run_end 补充。过关后的奖励操作可能在最后一次战果之后。
- run_build 按 run_id 和 part_index 去重，核对序号从 1 到 part_total 连续。逐段解析 build_data 的 JSON，按顺序分别合并 u 和 r，保留重复实例。合并后核对 roster_count 和 relic_count。胜利快照在最终奖励升级前采集。
- u 每行依次为队员模板、实际流派、基础等级、武器铭文、灵魂铭文。r 每行依次为秘宝编号、等级、数量。末尾空字段省略。配置中没有等级的条目留空。
