# 王女远征队转场样板

这是单独的离线预览。画面来自本地版本截图，结算取景使用加速战斗。播放只依赖内嵌图片、图集和字体，无网络请求或存档写入。

在项目根目录按以下顺序重新生成。取景需要本机 Chrome 和 playwright-core，重新烘焙需要 Node 22+、sharp、ffmpeg、[PixelFX 源码](https://github.com/patch-gg/pixelfx/tree/5294518ce7c72e48b6100a744596e0acf57f2826)。若已有八张场景图可跳过取景。

```sh
# 单独终端，取景结束后停止服务
python3 -m http.server 18322 --bind 127.0.0.1 --directory pv/王女远征队-1213/dist
# 在另一终端执行
node tools/capture-transition-scenes.cjs 18322
# 仅需重新预览时可跳过以下两条，直接使用随游戏发布的 WebP
node tools/transition-demo/render.mjs /path/to/pixelfx
node tools/transition-demo/pack.mjs
node tools/transition-demo/build.mjs
```

输出到 scratch/transition-scenes/。render.mjs 验证切换帧完全不透明，pack.mjs 保留透明度并压缩到 assets/vfx/transitions/。两个平台和离线样板共用 js/sceneTransition.js 中的帧序、切换点与渲染。样板的示例首领来自截图，实战读取本局遇敌数据和待机动作。用 `node tools/check-scene-transitions.cjs 端口号` 验证本地构建。
