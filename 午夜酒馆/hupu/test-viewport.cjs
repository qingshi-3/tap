'use strict';

// 无需浏览器或平台凭据。按 CSS 的居中、缩放、平移及旋转顺序生成屏幕点，再验证命中。
const assert = require('node:assert/strict');
const vm = require('node:vm');
const fs = require('node:fs');
const path = require('node:path');
const source = fs.readFileSync(path.join(__dirname, 'viewport.js'), 'utf8');
const near = (a, b) => assert.ok(Math.abs(a - b) < 0.001, a + ' vs ' + b);

function verify(host, top, right, bottom, left) {
  const style = { setProperty(key, value) { this[key] = value; } };
  const classList = { toggle() {} };
  const nodes = { stage: { style, classList }, viewport: { style: {} }, 'safe-area-probe': {} };
  let reads = 0;
  const window = {
    MT: {}, visualViewport: { width: 390, height: 844 },
    getComputedStyle: () => ({ paddingTop: top, paddingRight: right, paddingBottom: bottom, paddingLeft: left })
  };
  if (host !== undefined) window.ColorboxAI = { getFullscreenSafeTop() { reads++; return host; } };
  const document = { getElementById: id => nodes[id], documentElement: { classList } };
  vm.runInNewContext(source, { window, document, navigator: { maxTouchPoints: 1 } });
  const api = window.MT.hupuViewport;
  for (const [w, h] of [[390,844], [844,390], [375,667], [768,1024], [1280,720], [430,932]]) {
    Object.assign(window.visualViewport, { width: w, height: h });
    api.fit();
    const vp = nodes.viewport.style;
    const turn = h > w;
    assert.equal(vp.transform, turn ? 'translateX(' + w + 'px) rotate(90deg)' : 'none');
    assert.equal(parseFloat(vp.width), Math.max(w,h));
    assert.equal(parseFloat(vp.height), Math.min(w,h));
    const [,dx,dy,k] = style.transform.match(/^translate\((.+)px,(.+)px\) scale\((.+)\)$/).map(Number);
    const x0 = (Math.max(w,h) - 1280*k)/2 + dx, y0 = (Math.min(w,h) - 720*k)/2 + dy;
    const safeTop = Math.max(top, host || 0);
    near(k, turn ? Math.min((h-safeTop-bottom)/1280, (w-left-right)/720)
                 : Math.min((w-left-right)/1280, (h-safeTop-bottom)/720));
    if (turn && h-bottom-1280*k >= 88) assert(x0 >= 87.999);
    const point = (u, v) => turn ? {clientX:w-y0-v*k, clientY:x0+u*k}
                                 : {clientX:x0+u*k, clientY:y0+v*k};
    const a = point(0,0), b = point(1280,720);
    const box = {
      left: Math.min(a.clientX,b.clientX), top: Math.min(a.clientY,b.clientY),
      right: Math.max(a.clientX,b.clientX), bottom: Math.max(a.clientY,b.clientY)
    };
    box.width = box.right - box.left;
    box.height = box.bottom - box.top;
    assert(box.left >= left-.001 && box.top >= safeTop-.001);
    assert(box.right <= w-right+.001 && box.bottom <= h-bottom+.001);
    const logical = api.rect({getBoundingClientRect:()=>box});
    near(logical.right - logical.left, 1280*k);
    near(logical.bottom - logical.top, 720*k);
    for (const [u,v] of [[0,0], [1280,720], [390,625], [720,416], [601.25,245.5]]) {
      const e = point(u,v);
      near((api.x(e)-logical.left)*1280/logical.width, u);
      near((api.y(e)-logical.top)*720/logical.height, v);
    }
    near(api.x(point(450,300)) - api.x(point(650,300)), -200*k);
  }
  assert.equal(reads, host === undefined ? 0 : 1);
}
verify(undefined,0,0,0,0);
verify(0,0,0,0,0);
verify(59,47,0,34,0);
verify(20,47,10,14,16);
console.log('24 组虎扑横竖屏、安全区、坐标反算及主将横滑检查通过');
