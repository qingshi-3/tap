'use strict';
const fs = require('node:fs');
const path = require('node:path');

// Keep all display data in text nodes. The only icon markup below comes from a fixed local SVG.
module.exports = function adaptUI(dir, replace) {
  function edit(name, transform) {
    const file = path.join(dir, 'js', name + '.js');
    fs.writeFileSync(file, transform(fs.readFileSync(file, 'utf8')));
  }
  edit('frostCatalog', src => replace(src, /btn\.innerHTML = [\s\S]*?<\/small>\x60;/,
    `const cover = document.createElement('canvas');
      cover.width = 260;
      cover.height = 106;
      cover.setAttribute('aria-hidden','true');
      const label = document.createElement('strong');
      label.textContent = D.themeOf(key).short + '典藏';
      const totals = document.createElement('small');
      totals.textContent = n + ' 队员　' + (group.length - n) + ' 秘宝';
      btn.replaceChildren(cover, label, totals);`));
  edit('tutorial', src => replace(src, /this\.root\.querySelector\('\.tut-finish-reward'\)\.innerHTML = replay [^;]+;/,
    `const reward = this.root.querySelector('.tut-finish-reward');
      reward.replaceChildren();
      if (!replay) {
        const amount = document.createElement('b');
        amount.textContent = '+10 宝珠碎片';
        reward.append('首次完成奖励 ',amount);
      }`));
  edit('v14Main', src => {
    src = replace(src, "const badgeEl = slice.querySelector('.v17-sl-lock');",
      `const setBadge = (el, compact) => {
          if (unlocked) el.textContent = compact ? '✦' : (active ? '出征就绪' : '已解锁');
          else if (uInfo.isMilestone) el.textContent = compact ? uInfo.milestone.shortLabel : '🏆 ' + uInfo.milestone.label;
          else {
            const orb = new DOMParser().parseFromString(pxIcon('orb'), 'text/html').querySelector('svg');
            el.replaceChildren(orb, String(uInfo.cost));
          }
        };
        const badgeEl = slice.querySelector('.v17-sl-lock');`);
    src = replace(src, "badgeEl.innerHTML = '✦ 即将登场 · 立绘预览';", "badgeEl.textContent = '✦ 即将登场 · 立绘预览';");
    src = replace(src, /badgeEl\.innerHTML = unlocked [^;]+;/,'setBadge(badgeEl, false);');
    return replace(src, /miniLockEl\.innerHTML = isPreview [^;]+;/,
      "if (isPreview) miniLockEl.textContent = '预告';\n          else setBadge(miniLockEl, true);");
  });
};
