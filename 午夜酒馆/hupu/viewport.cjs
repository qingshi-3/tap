'use strict';

const fs = require('node:fs');
const path = require('node:path');

// 只改虎扑构建的副本，保留浏览器自身的事件和 DOMRect，供 SDK 和其他脚本使用。
module.exports = function adaptViewport(dir) {
  function edit(rel, transform) {
    const file = path.join(dir, rel);
    const original = fs.readFileSync(file, 'utf8');
    const result = transform(original);
    if (result === original) throw new Error('未找到虎扑横屏适配位置 ' + rel);
    fs.writeFileSync(file, result);
  }

  edit('css/v13.css', css => css.replace(
    /@media \(orientation: portrait\) and \(max-width: 900px\)\s*\{\s*\.portrait-guard\s*\{\s*display:\s*flex;\s*\}\s*\}/,
    ''
  ));
  edit('js/v14Main.js', src => src.replace(/^    fitViewport\(\) \{[\s\S]*?^    \}/m, [
    '    fitViewport() {',
    '      window.MT.hupuViewport.fit();',
    '      this.tutorial?.refresh();',
    "      const row = $('bt-cards-row');",
    '      if (row?.childElementCount) this.layoutBattleHand(row, row.childElementCount);',
    '    }'
  ].join('\n')));

  // 触点与矩形读取必须成对转换。上游新增调用时中止构建，避免静默漏掉某个交互。
  const calls = {
    'v14Main.js': [20, 26],
    'v14Battle.js': [3, 2],
    'v15HeroMusterStage.js': [2, 0],
    'tutorial.js': [2, 0],
    'frostGallery.js': [1, 2],
    'packReveal.js': [0, 4]
  };
  for (const [name, [boxes, points]] of Object.entries(calls)) {
    edit('js/' + name, src => {
      let nBoxes = 0, nPoints = 0;
      const result = src
        .replace(/(\$\('battle-canvas'\)|\(this\.app\.stage \|\| document\.body\)|(?:this\.)?\b\w+)\.getBoundingClientRect\(\)/g,
          (_, el) => {
            nBoxes++;
            return 'window.MT.hupuViewport.rect(' + el + ')';
          })
        .replace(/\b(\w+)\.client([XY])\b/g, (_, event, axis) => {
          nPoints++;
          return 'window.MT.hupuViewport.' + axis.toLowerCase() + '(' + event + ')';
        });
      if (nBoxes !== boxes || nPoints !== points || /\.(?:getBoundingClientRect\s*\(|client[XY]\b)/.test(result)) {
        throw new Error(name + ' 屏幕坐标读取有变化，请复查横屏适配');
      }
      return result;
    });
  }
};
