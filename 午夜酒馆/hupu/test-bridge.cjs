// node hupu/test-bridge.cjs — no browser, filesystem writes or SDK traffic
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const test = require('node:test');
const read = file => fs.readFileSync(path.join(__dirname, file), 'utf8');
const source = read('bridge.js');
const achievements = vm.runInNewContext(read('../js/v14TapBridge.js')
  .match(/const ACHIEVEMENTS = (\[[\s\S]+?\n  \]);/)[1]);
const paid = { code: 200, data: { rewarded: true } };
const state = status => ({ code: 200, data: {
  availableChanceCount: 1, tasks: [{ taskCode: 'reward', status }]
} });
const flush = () => new Promise(resolve => setImmediate(resolve));

function game({ video = () => paid, query = () => state('pending'), store = new Map() } = {}) {
  const timers = new Map(), calls = [], rewards = [], errors = [], toasts = [];
  const button = { disabled: false }, locked = { disabled: true };
  const MT = {
    HUPU_ACHIEVEMENTS: achievements,
    audio: { externalMuted: false, setExternalMute(flag) { this.externalMuted = flag; } },
    app: { toast: message => toasts.push(message) }
  };
  const window = { MT, ColorboxAI: { vatask: {
    getActivityTaskState(...args) { calls.push(['query', ...args]); return query(); },
    completeRewardVideo(...args) { calls.push(['video', ...args]); return video(); }
  } } };
  const context = vm.createContext({
    window,
    document: { querySelectorAll(selector) {
      assert.match(selector, /#btn-po-double-orbs/);
      assert.match(selector, /data-act="reroll"/);
      return [button, locked];
    } },
    localStorage: { getItem: key => store.get(key), setItem: (key, value) => store.set(key, value) },
    setTimeout(fn, delay) { timers.set(fn, delay); return fn; },
    clearTimeout(fn) { timers.delete(fn); }
  });
  vm.runInContext(source, context);
  const { bridge } = MT.V14_TAP;
  const request = (contextCheck = () => !button.disabled) => bridge.requestRewardedAd({
    title: '再领碎片', contextCheck,
    onGranted: ({ mode }) => { rewards.push(mode); button.disabled = true; },
    onCancelled: message => errors.push(message)
  });
  return { window, MT, context, bridge, button, locked, request, calls, timers, rewards, errors, toasts };
}

test('启动只查一次任务，点击同步拉起，互斥播放，恢复按钮后发奖并刷新状态', async () => {
  const video = Promise.withResolvers();
  let status = 'pending';
  const g = game({ video: () => video.promise, query: () => state(status) });
  assert.deepEqual(g.calls, []);
  await g.bridge.ready();
  await g.bridge.ready();
  assert.equal(g.bridge.getStatusSummary().adReady, true);
  const first = g.request();
  assert.deepEqual(g.calls, [['query'], ['video']]);
  assert.ok(g.button.disabled && g.locked.disabled && g.MT.audio.externalMuted && g.bridge.adBusy);
  await g.request();
  assert.match(g.errors[0], /进行中/);
  status = 'completed';
  video.resolve(paid);
  video.resolve(paid);
  await first;
  await flush();
  assert.deepEqual(g.calls, [['query'], ['video'], ['query']]);
  assert.deepEqual(g.rewards, ['hupu']);
  assert.equal(g.bridge.getStatusSummary().adReady, false);
  assert.ok(g.button.disabled && g.locked.disabled && !g.MT.audio.externalMuted && !g.bridge.adBusy);
  assert.equal(g.timers.size, 0);
});

test('模拟免广告卡，平台立即确认奖励时无需等待视频时长，只发一次', async () => {
  for (const video of [() => paid, () => Promise.resolve(paid)]) {
    const g = game({ video });
    const request = g.request();
    // VM 定时器均未推进，只等本轮 Promise 处理完毕。
    await flush();
    assert.deepEqual(g.rewards, ['hupu']);
    assert.deepEqual(g.calls, [['video'], ['query']]);
    assert.deepEqual(g.errors, []);
    assert.ok(!g.bridge.adBusy && !g.MT.audio.externalMuted && g.button.disabled);
    assert.equal(g.timers.size, 0);
    await request;
    assert.deepEqual(g.rewards, ['hupu']);
  }
});

test('模拟免广告卡，平台立即返回提示但未确认奖励时不发奖', async () => {
  for (const data of [{}, { rewarded: false }]) {
    const message = '已使用免广告卡';
    const g = game({ video: () => Promise.resolve({ code: 200, message, data }) });
    await g.request();
    assert.deepEqual(g.rewards, []);
    assert.deepEqual(g.calls, [['video']]);
    assert.deepEqual(g.errors, [message]);
    assert.ok(!g.bridge.adBusy && !g.MT.audio.externalMuted && !g.button.disabled);
    assert.equal(g.timers.size, 0);
  }
});

test('SDK 缺失、取消、失败、非标准返回、抛错或拒绝均不发奖，无自动重试', async () => {
  const missing = game();
  delete missing.window.ColorboxAI;
  await missing.bridge.ready();
  await missing.request();
  assert.match(missing.errors[0], /虎扑 App/);
  assert.deepEqual(missing.rewards, []);
  for (const video of [
    () => ({ code: 200, data: { rewarded: false }, message: '观看中断' }),
    () => ({ code: 403, data: { rewarded: true }, message: '观看中断' }),
    () => ({ code: '200', data: { rewarded: true }, message: '观看中断' }),
    () => ({ code: 200, data: { rewarded: 1 }, message: '观看中断' }),
    () => ({ code: 200, message: '观看中断' }),
    () => { throw new Error('观看中断'); },
    () => Promise.reject({ ...paid, message: '观看中断' })
  ]) {
    const g = game({ video });
    await g.request();
    assert.deepEqual(g.errors, ['观看中断']);
    assert.deepEqual(g.rewards, []);
    assert.deepEqual(g.calls, [['video']]);
    assert.ok(!g.button.disabled && g.locked.disabled && !g.MT.audio.externalMuted && !g.bridge.adBusy);
    assert.equal(g.timers.size, 0);
  }
});

test('播放中离开场景不发奖，仍刷新已完成的任务，保留原有静音', async () => {
  const g = game();
  g.MT.audio.externalMuted = true;
  await g.request(() => { throw new Error(); });
  assert.deepEqual(g.calls, []);
  let valid = true;
  const request = g.request(() => valid);
  valid = false;
  await request;
  assert.deepEqual(g.calls, [['video'], ['query']]);
  assert.deepEqual(g.rewards, []);
  assert.equal(g.errors.length, 2);
  assert.ok(g.MT.audio.externalMuted && !g.button.disabled);
});

test('超时解锁，旧请求延迟返回不会干扰下一次播放', async () => {
  const slow = Promise.withResolvers(), next = Promise.withResolvers();
  const videos = [slow.promise, next.promise];
  const g = game({ video: () => videos.shift() });
  const request = g.request();
  for (const timer of g.timers.keys()) timer();
  await request;
  assert.match(g.errors[0], /超时/);
  assert.ok(!g.bridge.adBusy && !g.button.disabled && !g.MT.audio.externalMuted);
  const retry = g.request();
  slow.resolve(paid);
  await flush();
  assert.ok(g.bridge.adBusy && g.button.disabled && g.MT.audio.externalMuted);
  assert.deepEqual(g.rewards, []);
  next.resolve(paid);
  await retry;
  assert.deepEqual(g.rewards, ['hupu']);
});

test('展示任务查询错误，旧任务结果不会覆盖成功后的刷新', async () => {
  const error = game({ query: () => ({ code: 422, message: '暂无任务' }) });
  await error.bridge.ready();
  assert.deepEqual(error.toasts, ['暂无任务']);
  const slow = Promise.withResolvers();
  const queries = [slow.promise, state('completed')];
  const g = game({ query: () => queries.shift() });
  const initial = g.bridge.ready();
  await g.request();
  await flush();
  slow.resolve(state('pending'));
  await initial;
  assert.equal(g.bridge.getStatusSummary().adReady, false);
});

test('独立本地战绩去重、排序和前十截断，成就与游戏存档接口兼容', () => {
  const store = new Map();
  const g = game({ store });
  for (let i = 0; i < 12; i++) g.bridge.submitRunScore({ runId: i, kills: 2, peakHit: i });
  g.bridge.submitRunScore({ runId: 8, kills: 3, peakHit: 20000 });
  assert.deepEqual([...store.keys()], ['hupu_queen_board_v1']);
  g.bridge.openLeaderboard(list => {
    assert.equal(list.length, 10);
    assert.equal(list.filter(x => x.runId === 8).length, 1);
    assert.equal(list[0].score, 39999);
  });
  const load = game => {
    vm.runInContext(read('../js/v14Rng.js'), game.context);
    vm.runInContext(read('../js/v14Meta.js'), game.context);
    return game.MT.V14_META.manager;
  };
  const meta = load(g);
  assert.equal(g.MT.V14_TAP.ACHIEVEMENTS.length, 12);
  const id = achievements[0].id;
  assert.ok(meta.unlockAchievement(id));
  meta.syncFromCloud(() => assert.fail('unexpected remote data'));
  const restored = load(game({ store }));
  assert.ok(restored.data.unlockedAchievements.includes(id));
  assert.equal(restored.unlockAchievement(id), null);
  assert.equal(g.bridge.canRequestReview(), false);
});
