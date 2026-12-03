# 王牌小队（目录名：午夜酒馆）

面向 TapTap 的横屏像素 H5 卡牌肉鸽，使用本地 Duelyst 单位动画素材。目录名「午夜酒馆」和代码里的酒馆 / 日蚀 / 镜湖字样是历史遗留，不代表当前的玩法和美术方向。

一局 8 章，每章「前哨战 → 首领战」，战后进商店。每回合从手牌派最多 3 名队员上出战位出手，配合 9 个流派（通用、留手、换牌、献祭、盾反、燃血、剧毒、极寒、奇运）的单位、秘宝、铭文和主将技能打 Boss。

**设计的权威来源是 `docs/`**（索引见 `docs/README.md`）；数值以 `js/content.gen.js` 和 `数据表/` 为准。

## 启动方式

在项目目录下启动本地服务即可试玩（无需构建或安装依赖，使用 `server.js` 会在每局正常结束时自动把核心数据记录写入 `data/run-logs/runs.jsonl` 并随 Git 追踪）：

```bash
cd 午夜酒馆
node server.js
```

随后在浏览器打开：<http://localhost:8091>

如仅做纯静态预览，也可继续使用 `python -m http.server 8091 --bind 127.0.0.1`（不加载本地对局记录器）。

### 打包上传包体（推荐一键纯净构建）

运行纯净构建脚本会自动生成 `dist/` 目录（剥离本地记录器、调试/录制脚本、废弃页面与未引用的大体积素材，并按需裁剪预告主将立绘，包体从 ~179MB 瘦身至 ~15MB）：

```bash
cd 午夜酒馆
node tools/build-dist.cjs
# 如需保留部分未实装预告主将，传入 ID 列表：
# node tools/build-dist.cjs --keep-previews bk_01,bk_04,exp_03,exp_12
```

随后直接以 `dist` 目录作为 TapTap H5 构建产物上传即可。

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
| `js/v14Battle.js` | 战斗画面与动画 |
| `js/content.gen.js` | 单位和秘宝数据（由 `数据表/*.xlsx` 生成） |
| `sim/` | 模拟器（复用游戏引擎，见 `sim/README.md`） |
| `tools/` | 内容表工具、素材导入、打包 |

## 改内容

1. 写补丁 `tools/content-patches/*.cjs`，运行 `node tools/edit-content.cjs <补丁>` 改 `js/content.gen.js`；
2. `node tools/content.cjs export --from-gen` 写回表格，`node tools/content.cjs build` 校验；
3. 改过的 js / css 在 `index.html` 里把 `?v=` 加 1。
