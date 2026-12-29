# 王牌小队（目录名：午夜酒馆）

[玩法整体验收 · 教学、七流派、整局对照与复测命令](docs/玩法整体验收-20261212.md)

面向 TapTap 的横屏像素 H5 卡牌肉鸽，使用本地 Duelyst 单位动画素材。目录名「午夜酒馆」和代码里的酒馆 / 日蚀 / 镜湖字样是历史遗留，不代表当前的玩法和美术方向。

一局 8 章，每章「前哨战 → 首领战」，战后进商店。每回合最多派 3 名队员，从靠近 Boss 的右侧 1 号位开始依次向左出手。通用单位与留手、换牌、献祭、燃血、剧毒、极寒、奇运 7 个主题流派搭配，配合秘宝、铭文和主将技能打 Boss。

**设计的权威来源是 `docs/`**（索引见 `docs/README.md`）；数值以 `js/content.gen.js` 和 `数据表/` 为准。

## 启动方式

在项目目录下启动本地服务即可试玩（无需构建或安装依赖，使用 `server.js` 会在每局正常结束时自动把核心数据记录写入 `data/run-logs/runs.jsonl` 并随 Git 追踪）：

```bash
cd 午夜酒馆
node server.js
```

随后在浏览器打开：<http://localhost:8091>

在本地打开[主将技能](http://127.0.0.1:8091/?preview=hero_01)、[克莱尔](http://127.0.0.1:8091/?preview=claire)或[单位攻击](http://127.0.0.1:8091/?preview=attacks)。主将链接使用 `hero_01` 至 `hero_12` 的内部 ID。单位可指定 `group=ally|outpost|boss` 与模板 ID，例如[巡逻弓手](http://127.0.0.1:8091/?preview=attacks&group=outpost&unit=o_spellblade)。工坊提供示例战局，实战和点播都通过 `V14BattleStage.playEvents` 驱动演出。

**流派典藏**　从[全卡池图鉴](http://127.0.0.1:8091/?codex=all)进入七个流派或通用典藏。107 名队员和 114 件秘宝均可鉴赏、演武，跨流派秘宝可从两侧找到。详情翻页跟随当前筛选。试试[斗笠绯刀客](http://127.0.0.1:8091/?codex=poison&card=u_poi_burst)，互换 1、3 号位再播放，可对照叠毒顺序对总伤害的影响。奇运演武固定判定顺序，方便复现。回归可运行 `node tools/check-atlas-demo.cjs` 和 `node tools/check-frost-demo.cjs`，本地服务启动后运行 `node tools/check-atlas-ui.cjs 8091`。

**极寒典藏**　打开[图鉴](http://127.0.0.1:8091/?codex=frost)查看 12 名队员与 8 件秘宝。点[寒角巨剑骑](http://127.0.0.1:8091/?codex=frost&card=t_frz_lord)的大卡播放攻击。进入[冻结演武](http://127.0.0.1:8091/?codex=frost&card=u_frz_chisel)点「开始演武」，再点 1 号和 3 号队员换位重播。演武使用独立战局，右侧先手。开发环境的[极寒样板](http://127.0.0.1:8091/?preview=frost)可轮换三组卡，点击「试开这包」查看招募揭晓。

卡面场景由 `js/frostScene.js` 和 `js/frostArt.js` 统一绘制，图鉴、招募、战斗和工坊共用。搭配演武取 `js/frostDemo.js` 调用实战引擎得到的逐位快照，呈现各位的合计伤害。运行 `node tools/check-frost-demo.cjs` 检查引擎对照，启动本地服务后运行 `node tools/check-frost-ui.cjs 8091` 检查桌面及触屏流程。后者需要 Chrome 和 `playwright-core`。

[首局与构筑](docs/首局与构筑-20261212.md)记录教学、选牌、战败提示和同种子对照。[战斗体验验收](docs/战斗体验验收-20261212.md)汇总技能、普攻、固定战局和复测命令。


如仅做纯静态预览，也可继续使用 `python -m http.server 8091 --bind 127.0.0.1`（不加载本地对局记录器）。

### 打包上传包体（推荐一键纯净构建）

运行纯净构建脚本会自动生成 `dist/` 目录（剥离本地记录器、调试/录制脚本、废弃页面与未引用的大体积素材，并按需裁剪预告主将立绘，包体从 ~179MB 瘦身至 ~15MB）：

```bash
cd 午夜酒馆
node tools/build-dist.cjs
# 如需保留部分未实装预告主将，传入 ID 列表：
# node tools/build-dist.cjs --keep-previews bk_01,bk_04,exp_03,exp_12
```

将 `dist/` 压成候选 ZIP。**每次上传提审前必做** [发布前性能、存档与新增变更检查](docs/发布前检查.md)，以实际线上包为基线。固定回归和本次专项都通过后，上传校验值一致的候选包。

## TapTap 应用

《王牌小队》已在阿芙工作室配置为横屏策略 H5 游戏，开发者 ID `488823`，应用 ID `1109595`（小程序 ID `tapmcm1xs97srfhzet`，横屏激励视频广告位 `1054323` 已生效）。[开发者后台](https://developer.taptap.cn/v3/488823/app/1109595/store/update)

## 代码结构

| 文件 | 内容 |
|---|---|
| `index.html` | 唯一入口 |
| `js/v14Main.js` | 界面与流程（战斗、商店、进化、铭文） |
| `js/v14Engine.js` | 战斗结算引擎（出手、Boss 行动、主将技能、敌人特性） |
| `js/v14Effects.js` | 数据驱动的效果系统（时机、动作、变量、修正键） |
| `js/v14Data.js` | 单位 / 秘宝 / 铭文模板、敌人池、章节配置 |
| `js/v14Meta.js` | 主将、进化、契约、局外存档 |
| `js/v14Battle.js` | 实战与工坊的战斗舞台、命中时序与界面回调 |
| `js/heroActors.js`、`js/heroChoreography.js`、`js/aegis.js` | 主将像素动作、技能特效与克莱尔冰墙 |
| `js/attackMotion.js` | 按模型、动作和射程选择普通攻击表现 |
| `js/v16PreviewStudio.js` | 本地预览工坊，提供独立样例和播放控制 |
| `js/content.gen.js` | 单位和秘宝数据（由 `数据表/*.xlsx` 生成） |
| `sim/` | 模拟器（复用游戏引擎，见 `sim/README.md`） |
| `tools/` | 内容表工具、素材导入、打包 |

## 改内容

1. 写补丁 `tools/content-patches/*.cjs`，运行 `node tools/edit-content.cjs <补丁>` 改 `js/content.gen.js`；
2. `node tools/content.cjs export --from-gen` 写回表格，`node tools/content.cjs build` 校验；
3. 改过的 js / css 在 `index.html` 里把 `?v=` 加 1。
