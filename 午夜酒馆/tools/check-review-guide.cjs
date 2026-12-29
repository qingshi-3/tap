// node tools/check-review-guide.cjs — 仅使用内存存档和模拟 TapTap 宿主。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const day = 86400000;
let now = Date.UTC(2026, 0, 1);
const storage = new Map();
function boot(requestReview) {
  const ctx = vm.createContext({
    tap: { requestReview },
    Date: class extends Date { static now() { return now; } },
    localStorage: { getItem: k => storage.get(k), setItem: (k,v) => storage.set(k,v) }
  });
  ctx.window = ctx;
  for (const name of ['v14TapBridge', 'v14Rng', 'v14Meta']) {
    vm.runInContext(fs.readFileSync(path.join(__dirname, '../js', name + '.js'), 'utf8'), ctx);
  }
  const meta = ctx.MT.V14_META.manager;
  const bridge = ctx.MT.V14_TAP.bridge;
  function clear(runId, options = {}) {
    meta.recordReviewClear({runId, chaptersCleared: 8, ...options});
    meta.save();
    meta.inviteAfterClear(runId, bridge);
  }
  return { clear, bridge, guide: meta.data.reviewGuide };
}
let calls = 0;
const show = cb => { calls++; cb.success(); };
let game = boot(show);
game.clear('tutorial', { isTutorial: true });
game.clear('incomplete', { chaptersCleared: 7 });
assert.equal(game.guide.clears, 0);
assert.equal(calls, 0);
game.clear('first');
game.clear('first');
assert.equal(calls, 1);
assert.equal(game.guide.clears, 1);
const firstSave = [...storage];
game = boot(show);
game.clear('second');
game.clear('third');
now += 30 * day - 1;
game.clear('fourth');
assert.equal(calls, 1);
now++;
game.clear('fifth');
assert.equal(calls, 2);
for (let i=0;i<5;i++) { now += 31 * day; boot(show).clear('later'+i); }
assert.equal(calls, 2);
for (const [k,v] of firstSave) storage.set(k,v);
game = boot(show);
game.clear('second');
game.clear('third');
assert.equal(calls, 2);
game.clear('fourth');
assert.equal(calls, 3);
storage.clear();
game = boot(show);
game.clear('first');
now += 31 * day;
for (const id of ['two','three','four']) game.clear(id);
assert.equal(calls, 4); // 同次启动不重复展示
storage.clear();
boot().clear('no-api');
game = boot(show);
game.bridge.adBusy = true;
game.clear('advert');
assert.equal(calls, 4);
for (const err of [{errno:1100001},{errno:1100007},{code:'REVIEW_ALREADY_EXISTS'}]) {
  storage.clear();
  boot(cb=>cb.fail(err)).clear('reviewed');
  assert.equal(boot(show).guide.done,true);
  boot(show).clear('again');
  assert.equal(calls, 4);
}
for (const fail of [cb=>cb.fail({errno:1100004}), ()=>{throw Error('offline');}]) {
  storage.clear();
  boot(fail).clear('error');
  assert.equal(boot(show).guide.invites, 0);
}
storage.clear();
boot(()=>Promise.reject({code:'SDK_NOT_INITIALIZED'})).clear('offline');
setImmediate(()=>{
  assert.equal(boot(show).guide.invites, 0);
  console.log('评价邀请通过：首通、重复结算、跨启动、30 天、追加 3 次、总上限、教程、广告、已评价和异常降级');
});
