// 虎扑宿主可能始终给出竖屏窗口。游戏逻辑、DOM 布局和教学提示统一用横屏坐标。
(() => {
  'use strict';
  const viewport = document.getElementById('viewport');
  const stage = document.getElementById('stage');
  const probe = document.getElementById('safe-area-probe');
  const width = 1280, height = 720;
  let rotated = false, deviceWidth = 0, hostTop = 0;
  try {
    if (typeof window.ColorboxAI?.getFullscreenSafeTop === 'function') {
      const px = Number(window.ColorboxAI.getFullscreenSafeTop());
      if (Number.isFinite(px) && px > 0) hostTop = px;
    }
  } catch (_) { /* 普通浏览器及旧宿主仍可使用 CSS 安全区。 */ }

  // 物理坐标为 (屏幕宽 - 逻辑 y, 逻辑 x)。矩形与触摸点使用同一个逆变换。
  const x = event => rotated ? event.clientY : event.clientX;
  const y = event => rotated ? deviceWidth - event.clientX : event.clientY;
  function rect(element) {
    const r = element.getBoundingClientRect();
    if (!rotated) return r;
    return {
      x: r.top, y: deviceWidth - r.right,
      left: r.top, top: deviceWidth - r.right, right: r.bottom, bottom: deviceWidth - r.left,
      width: r.height, height: r.width
    };
  }

  function fit() {
    const vv = window.visualViewport;
    deviceWidth = vv?.width || window.innerWidth;
    const deviceHeight = vv?.height || window.innerHeight;
    rotated = deviceHeight > deviceWidth;
    const w = rotated ? deviceHeight : deviceWidth;
    const h = rotated ? deviceWidth : deviceHeight;
    const css = window.getComputedStyle(probe);
    const t = Math.max(parseFloat(css.paddingTop) || 0, hostTop);
    const r = parseFloat(css.paddingRight) || 0;
    const b = parseFloat(css.paddingBottom) || 0;
    const l = parseFloat(css.paddingLeft) || 0;
    const [left, right, top, bottom] = rotated ? [t, b, r, l] : [l, r, t, b];
    const scale = Math.max(0.001, Math.min((w - left - right) / width, (h - top - bottom) / height));
    const spareX = w - width * scale, spareY = h - height * scale;
    // 尽量让竖屏顶部的悬浮控件落在横屏左侧的黑边内，仅复用已有留白。
    const marginX = Math.min(spareX - right, Math.max(spareX / 2, left, rotated ? 88 : 0));
    const marginY = Math.min(spareY - bottom, Math.max(spareY / 2, top));
    Object.assign(viewport.style, {
      position: 'fixed', top: '0', left: '0', padding: '0',
      width: w + 'px', height: h + 'px', transformOrigin: '0 0',
      transform: rotated ? 'translateX(' + deviceWidth + 'px) rotate(90deg)' : 'none'
    });
    stage.style.transform = 'translate(' + (marginX - spareX / 2) + 'px,' +
      (marginY - spareY / 2) + 'px) scale(' + scale + ')';
    stage.style.setProperty('--stage-scale', scale.toFixed(4));
    // 某些挖孔屏 WebView 报告的 env() 全为 0，延用游戏的贴边按钮内缩规则。
    const touch = (navigator.maxTouchPoints > 0 || 'ontouchstart' in window) && h <= 560;
    const inset = gap => Math.min(88, Math.ceil(Math.max(0, (touch ? 46 : 0) - gap) / scale)) + 'px';
    stage.style.setProperty('--stage-safe-l', inset(marginX));
    stage.style.setProperty('--stage-safe-r', inset(spareX - marginX));
    const compact = scale < 0.78 || w < 1000 || h < 520;
    stage.classList.toggle('mobile-compact', compact);
    stage.classList.toggle('is-ultrawide', w / h >= 1.92);
    document.documentElement.classList.toggle('mobile-compact', compact);
  }

  window.MT.hupuViewport = { fit, x, y, rect };
  fit();
})();
