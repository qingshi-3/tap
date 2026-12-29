# 秘宝传说：无尽之塔 · 虎扑版

这里存放虎扑的适配代码、独立依赖、测试和构建产物。[草稿资料](草稿资料.md)记录本次预览的封面、简介和复检结果。

## 两个平台怎样更新

| 平台 | 在游戏根目录运行 | 产物 |
| --- | --- | --- |
| TapTap | `node tools/build-dist.cjs` | 根目录的 `dist/` |
| 虎扑 | `npm run build --prefix hupu` | `hupu/dist/` 和 `hupu/秘宝传说：无尽之塔-虎扑.zip` |

虎扑构建读取上层的 `index.html`、`js/`、`css/`、`assets/` 和 `tools/build-dist.cjs`，复制到本目录下的临时目录，再在副本中执行裁剪、广告接入和适配。原工程的打包脚本在副本中运行，清理范围仅为副本里的 `dist/`。构建结束后删除临时目录。两个命令都只做本地构建。

平台专属改动写在本目录。玩法、平衡和原始美术共用上层源码，下一次构建虎扑时才会读取上层的新版本。更新工坊预览需要另行上传 ZIP。上层关键代码发生结构变化时，构建会报出需要复核的适配点。手改生成目录的内容会在下次构建时被覆盖。

## 本地验证

本次验证使用 Node.js 26.13.1、npm 和系统的 zip、unzip。在游戏根目录运行以下命令。

```sh
npm ci --prefix hupu --ignore-scripts
npm test --prefix hupu
npm run test:weekly --prefix hupu
npm run test:isolation --prefix hupu
npm run build --prefix hupu
npm run preview --prefix hupu
```

- `test:isolation` 在临时副本依次执行 TapTap、虎扑、TapTap 三次构建。按路径和 SHA-256 对比两次 TapTap 结果，并检查两个平台构建前后是否改写了对方的文件。
- `preview` 启动仅本机访问的随机端口。打开终端给出的地址可试玩，在地址后加 `test` 可跑模拟广告场景。测试入口使用单独的存档键，测试脚本留在本地。
- 两端发行目录各启动一个本机静态服务后，可在游戏根目录用 `node tools/check-daily-ui.cjs <TapTap端口> <虎扑端口>` 检查签到。需要可用的 Chrome 与 playwright-core。测试使用新浏览器环境，模拟两端 SDK 的完成、取消、连点、重复回调、跨日、时区回退与存档替换。
- `qa/` 存放本地验证记录和本次预览资料，已加入 Git 忽略列表。只将发行 ZIP 上传到工坊。

## 适配范围

- `bridge.js` 接入虎扑激励视频。8 个入口为签到翻倍、主将试用、流派自选、结算碎片翻倍、失败复活、无尽悬赏翻倍、货架刷新、卡包重抽。后两项在普通远征中每局各有一次机会，无尽模式每过 5 层分别补至一次。虎扑倍速直接切换。只有 SDK 返回 `code === 200` 且 `data.rewarded === true`，并且游戏场景仍有效时才发奖。
- 进度、成就、卡背、战绩使用独立的 `hupu_queen_` 本机存储键。主存档保留旧键，备份使用 hupu_queen_meta_v1_backup。个人无尽战绩按层数和进阶排序，保留前十。虎扑包移除 TapTap 广告、云存档和全服排行榜的调用。成就仍在本机解锁。
- `viewport.js` 与 `viewport.cjs` 负责横竖屏、安全区、拖动坐标与教学定位。`ui.cjs` 和 `pack-dom.cjs` 负责动态文本和开包卡面。
- `build.cjs` 将待机图以原始 PNG 字节内嵌到清单，再按文件从小到大内嵌部分攻击图，控制发行包在 500 个文件以内。仅在虎扑副本中把三张酒馆背景按原尺寸转为 WebP，并为外部脚本启用延迟执行。

## 虎扑周榜与免广告卡

- 工坊 12 月 7 日公告说明，平台管理购买、次数、跳过和收益结算。8 个入口沿用相同的奖励确认逻辑。
- 周榜通过 `ColorboxAI.cloud.request` 请求虎扑绑定的云环境。服务端使用网关注入身份，验证开局、逐章通关和结算顺序。正式结算后排名，每周保留个人最高分，同分按达到时间排序。周一北京时间 00:00 换周。展示前 50 和本人排名，可切换本机前十。
- `leaderboard/public.json` 仅存公开环境 ID 与网关域名。服务端代码位于 `leaderboard/cloudfunctions/activity_api`，迁移位于 `leaderboard/migrations/weekly.sql`。数据库和函数单独部署，游戏 ZIP 仅包含玩家端代码与资源。
- 上报失败会短暂重试，已绑定对局在本周内可恢复待发进度。开局时 SDK 缺失，或首次绑定前断网并关闭游戏时，成绩仅留在本机。
- `npm run test:weekly --prefix hupu` 用本机 PostgreSQL 测试周榜和接口。浏览器布局样例见 `leaderboard/h5/demo.html`，只用于预览。
