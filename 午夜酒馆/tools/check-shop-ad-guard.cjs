// node tools/check-shop-ad-guard.cjs <port>  （项目根目录 HTTP 服务）
// 卡包的取消、成功、独立扣次及关闭后回店由 check-reward-policy.cjs 覆盖。
'use strict';
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const { chromium } = require('playwright-core');

const url = new URL('http://127.0.0.1:' + Number(process.argv[2] || 8091) + '/');
const out = process.env.UI_SHOTS;
if (out) fs.mkdirSync(out, {recursive:true});

async function check(browser, width, height) {
  const p = await browser.newPage({viewport:{width,height}, isMobile:true, hasTouch:true});
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on('pageerror', e => errors.push(e.message));
  const shot = async name => {
    if (out) await p.screenshot({path:path.join(out, width + '-' + name + '.png')});
  };
  const ad = p.locator('#btn-shop-ad-reroll');
  const gold = p.locator('#btn-shop-reroll');
  const balance = p.locator('.camp-shelf-head #hud-gold');
  const checkBalance = async (amount, debits) => {
    assert.equal(await balance.textContent(), amount + 'G');
    assert.deepEqual(await p.evaluate(() => window.shopDebits), debits);
    const box = await balance.boundingBox();
    const button = await gold.boundingBox();
    assert(box && button, '余额和刷新按钮应同时可见');
    const gap = button.x - box.x - box.width;
    assert(gap >= 0 && gap <= button.height, '余额应紧邻金币刷新按钮左侧且无重叠');
    assert(Math.abs(box.y + box.height / 2 - button.y - button.height / 2) < button.height / 4,
      '余额和刷新按钮应在同一行');
  };
  const detail = p.locator('#shop-detail-popover');
  const setTime = ms => p.evaluate(ms => { window.shopMs = ms; }, ms);
  const wallet = () => p.evaluate(() => ({
    gold:a.run.gold, cost:a.shop.rerollCost, free:a.shop.freeRerollLeft,
    left:a.run.adShopRerollLeft, saved:a.meta.data.activeRun.adShopRerollLeft,
    pack:a.run.adPackRerollLeft, savedPack:a.meta.data.activeRun.adPackRerollLeft,
    watched:a.meta.data.totalAdsWatched
  }));
  const checkAds = async (shows, busy, label) => {
    assert.deepEqual(await p.evaluate(() => [video.shows, a.tap.adBusy]), [shows, busy], label);
  };
  const closeAd = completed => p.evaluate(completed => {
    video.close({isEnded:completed});
    video.close({isEnded:true}); // 重复回调不能改变首次结果。
  }, completed);
  const openDetail = async () => {
    await p.tap('[data-buyg="0"]');
    await detail.waitFor({state:'visible'});
  };

  try {
    await p.route('**/*', r => new URL(r.request().url()).origin === url.origin ? r.continue() : r.abort());
    await p.addInitScript(() => {
      const video = window.video = {shows:0};
      window.tap = {createRewardedVideoAd:() => ({
        onLoad(){}, onError(){}, onClose(fn){video.close = fn;},
        load:async () => {}, show:async () => {video.shows++;}
      })};
    });
    await p.goto(url.href);
    await p.waitForFunction(() => window.MT?.app);
    await p.waitForSelector('#boot-preloader', {state:'hidden'});
    await p.evaluate(() => {
      window.a = MT.app;
      a.meta.skipTutorial();
      a.meta.data.tipsOff = true;
      MT.tips.clear();
      a.startNewRun('hero_01', true);
    });
    await p.locator('#expedition-choice [data-expedition-id]').first().tap();
    await p.waitForFunction(() => a.battle && !a.busy);
    await p.waitForSelector('#hero-sortie-veil', {state:'hidden'});
    await p.evaluate(async () => {
      await document.fonts.ready;
      Object.assign(a.run, {wave:4, chapter:4, chaptersCleared:3, lastClearedStage:'boss',
        stage:'outpost', gold:99, savedShop:null, savedPack:null});
      // 只固定页面读取的单调时间。触摸、浏览器派发 click、动画帧和定时器照常运行。
      const start = performance.now();
      window.shopMs = 0;
      performance.now = () => start + window.shopMs;
      a.openShop();
      // 固定一件带关键词解释、来源提示和利息提示的长文案秘宝。
      a.shop.goodsOffers[0] = {kind:'relic', tpl:MT.V14_DATA.RELICS.find(r=>r.id==='r_frz_armor'), sold:false};
      a.renderShop();
      // 记录扣款数字写入，忽略动画结束后的清空。
      window.shopDebits = [];
      const delta = document.querySelector('#shop-gold-delta');
      new MutationObserver(() => {
        if (delta.textContent) window.shopDebits.push(delta.textContent);
      }).observe(delta, {childList:true, characterData:true, subtree:true});
    });
    await ad.waitFor({state:'visible'});
    const before = await wallet();
    assert.equal(before.left, 1);
    assert.equal(before.saved, 1);
    assert.equal(before.pack, 1);
    assert.equal(before.savedPack, 1);
    await checkBalance(before.gold, []);
    await shot('shop');
    await setTime(499);
    await ad.tap();
    await checkAds(0, false, '进店 499ms 内误触');
    await setTime(501);
    await ad.tap();
    await checkAds(1, true, '进店保护结束后单击');
    await closeAd(false);
    await checkAds(1, false, '取消后恢复输入');
    assert.deepEqual(await wallet(), before);

    await setTime(1500);
    await openDetail();
    const pop = await detail.boundingBox();
    assert(pop.y + pop.height <= (await ad.boundingBox()).y, '商品详情挡住刷新栏');
    assert(await detail.locator('.shg-bubble-desc').evaluate(el => el.scrollHeight <= el.clientHeight + 1),
      '凛冬寒甲说明应完整可见');
    await shot('detail');
    await setTime(2000);
    await ad.tap();
    await detail.waitFor({state:'hidden'});
    await checkAds(1, false, '点详情外广告只收起详情');
    await setTime(2349);
    await ad.tap();
    await checkAds(1, false, '收起后 349ms 内误触');
    await setTime(2351);
    await ad.tap();
    await checkAds(2, true, '收起保护结束后单击');
    await closeAd(false);
    assert.deepEqual(await wallet(), before);

    await setTime(3000);
    await openDetail();
    await setTime(3500);
    await p.tap('#sdp-btn-cancel');
    await detail.waitFor({state:'hidden'});
    await setTime(3800);
    // 按下时仍在保护期，抬手时已经过期。整次触摸都应被忽略。
    await p.evaluate(() => {
      document.addEventListener('pointerup', () => { window.shopMs = 3900; }, {once:true, capture:true});
    });
    await ad.tap();
    assert.equal(await p.evaluate(() => window.shopMs), 3900);
    await checkAds(2, false, '取消详情后跨过保护期的触摸');

    // 右侧契约的取消键曾与广告重叠。关闭后在原位置再点，不应拉起广告或花费金币。
    await setTime(4000);
    await p.tap('#btn-shop-contract');
    const cancel = await p.locator('#sdp-btn-cancel').boundingBox();
    const cx = Math.round(cancel.x + cancel.width / 2);
    const cy = Math.round(cancel.y + cancel.height * .8);
    await p.touchscreen.tap(cx,cy);
    await detail.waitFor({state:'hidden'});
    await setTime(4100);
    await p.touchscreen.tap(cx,cy);
    await checkAds(2, false, '契约取消键连点');
    assert(await detail.isHidden(), '连点契约取消后打开了下层详情');
    assert.deepEqual(await wallet(), before);

    await setTime(4500);
    await p.evaluate(() => { a.shop.freeRerollLeft = 1; a.renderShop(); });
    await shot('free');
    const freeAd = await ad.boundingBox();
    const freeGold = await gold.boundingBox();
    // 在免费刷新按钮偏左位置连点两次，复现文案变短后第二下落在广告上的旧问题。
    const x = Math.round(freeGold.x + freeGold.width * 0.15);
    const y = Math.round(freeGold.y + freeGold.height / 2);
    await p.touchscreen.tap(x,y);
    assert.deepEqual(await wallet(), {...before, free:0});
    await checkBalance(before.gold, []);
    await gold.tap({trial:true});
    const paidAd = await ad.boundingBox();
    const paidGold = await gold.boundingBox();
    for (const key of ['x','y','width','height']) {
      assert(Math.abs(freeAd[key] - paidAd[key]) < 1, '免费切换付费后广告按钮移动 ' + key);
      assert(Math.abs(freeGold[key] - paidGold[key]) < 1, '免费切换付费后金币按钮移动 ' + key);
    }
    await shot('paid');
    await setTime(4700);
    await p.touchscreen.tap(x,y);
    await checkAds(2, false, '原位置第二次点击误触广告');
    const paid = {...before, free:0, gold:before.gold - before.cost, cost:before.cost + 1};
    assert.deepEqual(await wallet(), paid);
    await checkBalance(paid.gold, ['-' + before.cost + 'G']);
    assert.deepEqual(await p.locator('#shop-gold-delta').evaluate(el => {
      const style = getComputedStyle(el);
      return [style.backgroundColor, style.backgroundImage, style.boxShadow];
    }), ['rgba(0, 0, 0, 0)', 'none', 'none'], '扣款飘字应透出场景，避免出现矩形底板');

    await setTime(5500);
    await ad.tap();
    await checkAds(3, true, '主动刷新货架');
    await closeAd(true);
    await checkAds(3, false, '完播后解除占用');
    assert.deepEqual(await wallet(), {...paid, left:0, saved:0, watched:paid.watched + 1});
    await checkBalance(paid.gold, ['-' + before.cost + 'G']);
    await ad.waitFor({state:'hidden'});
    await shot('complete');
    assert.deepEqual(errors, []);
    console.log('PASS shop ad guard', width, height, {freeAd, paidAd});
  } catch (error) {
    await shot('error').catch(() => {});
    console.error('Shop guard failed', width, height, errors);
    throw error;
  } finally {
    await p.close();
  }
}

(async () => {
  const browser = await chromium.launch({channel:'chrome'});
  try {
    await check(browser, 844, 390);
    await check(browser, 1280, 720);
  } finally {
    await browser.close();
  }
})().catch(error => { console.error(error); process.exitCode = 1; });
