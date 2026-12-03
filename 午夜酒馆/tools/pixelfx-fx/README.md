# 自制像素特效（pixelfx）

游戏的特效引擎是 [pixelfx](https://github.com/patch-gg/pixelfx)（MIT，全部代码生成，没有图片）。
打包后的文件是 `js/pixelfxBundle.js`，**不要手改**，用 `tools/pixelfx-build.cjs` 重新生成。

## 目录

| 位置 | 内容 |
|---|---|
| `tools/pixelfx-effects.json` | 从库里打包进游戏的效果 id |
| `tools/pixelfx-fx/ace/*.js` | 我们自己写的效果（id 是 `ace/<文件名>`），打包时自动加入 |
| `tools/pixelfx-fx/ace/_lib.js` | 自制效果的公共部分：冰壳造型、地面霜、半透明多边形填充 |
| `js/vfxPlayer.js` 的 `PIXELFX_PRESETS` | 游戏里用的名字（`pfx_ace_*`）→ 效果 id、缩放、速度 |
| `js/v14Battle.js` 的 `playEvents` | 战斗事件 → 播哪个特效、顿帧、震屏、飘字 |

## 现有自制效果

| 游戏名 | 效果 | 触发事件 | 原点 |
|---|---|---|---|
| `pfx_ace_freeze` | 冻结：寒气收拢、冰晶炸出、冰壳封住、闪白 | `freeze` | Boss 脚下 |
| `pfx_ace_frozen` | 冻住（循环）：冰壳、扫光、闪星、细雪 | 冻结后一直播，碎冰时停 | Boss 脚下 |
| `pfx_ace_shatter` | 碎冰：裂纹、大冰片飞散、冰块落地弹跳 | `shatter` | Boss 脚下 |
| `pfx_ace_sacrifice` | 献祭：紫色祭阵、紫焰、魂火拖尾升空 | `sacrifice` / `self_exit` | 队员脚下 |
| `pfx_ace_spirit` | 剑灵：灵阵、灵剑升起、转平、残影突刺 | `spirit_summon` | 出战位脚下 |
| `pfx_ace_pity` | 必中：金骰子落定 6 点、金光炸开 | `pity` | 骰子中心 |
| `pfx_ace_breach` | 残血破绽：六角盾裂成两半 | `breach` | 护盾中心 |
| `pfx_ace_house` | 庄家：金币翻成暗面 | `house` | 金币落点 |
| `pfx_ace_soulward` | 镇魂：小钟摆动、声波荡开 | `soulward` | 钟的位置 |
| `pfx_implosion` | 库内效果「内爆」，紫色 | `self_exit`（殉爆死士） | 队员胸口 |
| `pfx_ace_sakura_slash` | 露西娅追斩：风线掠到、绯红月牙刀光（`level` 1 单刀 / 2 十字 / 3 再加横向居合）、樱花纹、花瓣飘落 | `hero_slash` | 斩中点（Boss 胸口） |
| `pfx_ace_sakura_dash` | 露西娅冲刺：绯红速度线 + 沿路掀起的樱花（`len` 冲刺距离） | `hero_slash` | 起点脚下 |
| `pfx_ace_sakura_charge` | 剑势充能：樱花绕一圈飞向左上（`ready` 时聚成樱花纹） | 有剑势的 `strike` | 斩中点 |
| `ace/sakura-gauge` | 剑势槽（界面）：像素太刀 + 樱花计数，用 `MT.vfx.mountUi` 画进 canvas | 战斗左上角 | 刀镡中心 |

露西娅的几个效果共用 `ace/_sakura.js`（花瓣、樱花纹、色阶），出手时间点在 `v14Battle.js` 的 `playSakuraSlash`。
`anchor: 'origin'` 的预设不加默认的 44px 下移，原点就是传入坐标。预览工坊「主将技能特效」页可以逐个点播、慢放（在 `v16PreviewStudio.js` 的 `HERO_SKILL_FX` 里给别的主将加条目）。

另外：冻住期间 Boss 停在当前帧、整体泛白、冰蓝描边（`v14Battle.js` 画 Boss 的地方）。

## 做一个新效果（作者的方法：写 → 渲染 → 看帧 → 改）

1. 准备一份 pixelfx 仓库（只依赖 Node，不用安装）：`git clone https://github.com/patch-gg/pixelfx`。
   先读仓库里的 `docs/AUTHORING.md`（效果的写法和质量标准）。
2. 把 `tools/pixelfx-fx/ace/` 复制到仓库的 `src/fx/ace/`，在那里写新文件。
3. 渲染看帧：在仓库目录下 `node tools/render.mjs ace/<名字> --zoom 2`，打开 `records/ace/<名字>/contact.png` 看。
   预览想看效果套在角色身上的样子，可以在 `meta` 里写 `actor: 2`（游戏里不会画这个小人）。
4. 至少改三轮。常见问题：半透明一律用 `p.blend` / `blendPoly`，不要用会出棋盘格的抖动；结束前要清空；循环要无缝。
5. 检查：`node tools/check.mjs "ace/*"`，要 0 个警告（画出画布、结束没清空、循环接缝、随机数不确定、太慢）。
6. 复制回 `tools/pixelfx-fx/ace/`，重新打包：
   ```bash
   node tools/pixelfx-build.cjs --src <pixelfx 仓库目录>
   ```
7. 在 `js/vfxPlayer.js` 加预设，在 `js/v14Battle.js` 的 `playEvents` 里按事件播放。
8. **记得把 `index.html` 里改过的 js 文件的 `?v=` 版本号加 1**，否则浏览器会用缓存的旧文件。
